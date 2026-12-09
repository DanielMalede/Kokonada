import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { createCopyPort } from '../../../design/v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../design/v2/copy/useCopy.ts';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { TEST_BUILD_DRAFT_EN } from '../../../i18n/testBuildDraft.en.ts';
import { createFakeBodyPort, fullBodyView, type FakeBodyPort } from '../../../design/lab/pages/P7/fakeBodyPort.ts';
import { AGE_TICK_MS, BodyPage, REFRESH_FEEDBACK_MS } from '../BodyPage.tsx';
import { P7_COPY_SPEC, p7CatalogEn } from '../copy/keys.ts';

// E2E #90 on real wording (the test build's own draft copy, not stand-ins): ages in the right unit, the night as a date,
// "Last night" only for a night that is last night, the neutral headline alone, "Checked" for when the app looked, and a
// Refresh that is seen to happen.

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW0 = Date.UTC(2026, 11, 9, 12, 0, 0);
const keys = Object.keys(P7_COPY_SPEC);
const catalog = { ...p7CatalogEn(), ...TEST_BUILD_DRAFT_EN };
const port0 = createCopyPort({ spec: Object.fromEntries(Object.keys(catalog).map((k) => [k, { class: 'N' as const }])), catalogs: { en: catalog }, mode: 'strict' });
const strip = (t: string) => t.replace(/[\u2066-\u2069]/g, '');

function mount(port: FakeBodyPort, opts: { focused?: boolean; clock?: { now: number } } = {}) {
  const clock = opts.clock ?? { now: NOW0 };
  const now = () => clock.now;
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (f: boolean) => (
    <DirectionProvider direction="abyss" face="dark">
      <CopyProvider port={port0}>
        <BodyPage port={port} tier="still" focused={f} now={now} />
      </CopyProvider>
    </DirectionProvider>
  );
  act(() => { r = ReactTestRenderer.create(tree(opts.focused ?? false)); });
  const texts = () => r.root.findAll((n) => (n.type as unknown) === 'Text').map((n) => strip([n.props.children].flat().join('')));
  const has = (id: string) => r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id).length > 0;
  const press = (id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function')[0].props.onPress();
  return { r, texts, has, press, refocus: (f: boolean) => act(() => r.update(tree(f))), unmount: () => act(() => r.unmount()) };
}

const view = (over: Parameters<typeof createFakeBodyPort>[0]) => createFakeBodyPort(over);
const base = fullBodyView(NOW0);

describe('P7 ages and labels (E2E #90)', () => {
  it('draft copy exists for every key the page asks for', () => {
    expect(keys.filter((k) => /^body\.(age|lastUpdated|checked)/.test(k) && !(k in catalog))).toEqual([]);
  });

  it('never draws a minutes count past an hour: hours, days, then a date', () => {
    const resting = (ms: number) => {
      const v = mount(view({ ...base, vitalsAt: NOW0 - ms }));
      const t = v.texts();
      v.unmount();
      return t;
    };
    expect(resting(7_035 * MIN)).toContain('Last updated 4 days ago');
    expect(resting(5 * HOUR)).toContain('5 hours ago');
    expect(resting(95 * DAY).some((x) => /^Last updated on .*2026/.test(x))).toBe(true);
    expect(resting(95 * DAY).some((x) => /\d{3,} minutes/.test(x))).toBe(false);
  });

  it('a stale reading says "Last updated N days ago" with the right plural', () => {
    const v = mount(view({ ...base, vitalsAt: NOW0 - 3 * DAY }));
    expect(v.texts()).toContain('Last updated 3 days ago');
    v.unmount();
    const w = mount(view({ ...base, vitalsAt: NOW0 - 30 * HOUR }));
    expect(w.texts()).toContain('Last updated 30 hours ago');
    w.unmount();
  });

  it('the night is a date, never an ISO string, and its section says "Last night" only for last night', () => {
    const old = mount(view({ ...base, sleep: { ...base.sleep, night: '2026-10-01T00:00:00.000Z', at: NOW0 - 68 * DAY } }));
    const t = old.texts();
    expect(t.some((x) => /^Night of .*2026/.test(x))).toBe(true);
    expect(t.some((x) => /T00:00|000Z/.test(x))).toBe(false);
    expect(t).not.toContain('Last night');
    expect(t).toContain('Latest sleep');
    old.unmount();
    const fresh = mount(view({ ...base, sleep: { ...base.sleep, night: '2026-12-08T00:00:00.000Z', at: NOW0 - 3 * HOUR } }));
    expect(fresh.texts()).toContain('Last night');
    expect(fresh.texts()).not.toContain('Latest sleep');
    fresh.unmount();
    const none = mount(view({ ...base, sleep: { ...base.sleep, night: null } }));
    expect(none.texts()).not.toContain('Last night');
    none.unmount();
  });

  it('an off-list headline is the neutral line alone, not "Read as Current state"', () => {
    const v = mount(view({ ...base, affect: { domain: 'emotional', band: 'mid', confidence: 0.5 } }));
    const t = v.texts();
    expect(t).toContain('Current state');
    expect(t.some((x) => /Read as Current state/.test(x))).toBe(false);
    v.unmount();
    const ok = mount(view(base));
    expect(ok.texts()).toContain('Read as Rested');
    ok.unmount();
  });

  it('the footer says when the app checked, not when the data is from', () => {
    const v = mount(view({ ...base, updatedAt: NOW0 - 1_000 }));
    expect(v.texts()).toContain('Checked just now');
    expect(v.texts().some((x) => /Updated/.test(x))).toBe(false);
    v.unmount();
  });

  describe('the clock', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('re-reads the ages each minute while focused, and not at all while it is not', () => {
      const clock = { now: NOW0 };
      const p = view({ ...base, updatedAt: NOW0 });
      const v = mount(p, { focused: true, clock });
      expect(v.texts()).toContain('Checked just now');
      clock.now += 3 * MIN;
      act(() => { jest.advanceTimersByTime(AGE_TICK_MS); });
      expect(v.texts()).toContain('Checked 3 minutes ago');
      v.refocus(false);
      clock.now += 5 * MIN;
      act(() => { jest.advanceTimersByTime(10 * AGE_TICK_MS); });
      expect(v.texts()).toContain('Checked 3 minutes ago');
      v.refocus(true);
      expect(v.texts()).toContain('Checked 8 minutes ago');
      v.unmount();
    });
  });

  describe('Refresh', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('is seen to happen: progress shows for a beat even when the answer is instant, then the check time stands', () => {
      const p = view({ ...base, updatedAt: NOW0 - 5 * MIN });
      const v = mount(p);
      expect(v.texts()).toContain('Checked 5 minutes ago');
      act(() => { v.press('body.refresh'); });
      expect(p.refreshes).toEqual(['button']);
      expect(v.has('body.refreshing')).toBe(true);
      expect(v.has('body.refresh')).toBe(false);
      act(() => { p.set({ updatedAt: NOW0 }); jest.advanceTimersByTime(REFRESH_FEEDBACK_MS); });
      expect(v.has('body.refreshing')).toBe(false);
      expect(v.texts()).toContain('Checked just now');
      v.unmount();
    });
  });
});

describe('P7 value and unit (designer B2 P1)', () => {
  it('sit in a left-to-right box, so a right-to-left page never shows "bpm 51"', () => {
    const v = mount(view(base));
    const box = v.r.root.find((n) => typeof n.type === 'string' && n.props.testID === 'body.row.resting.ltr');
    expect(box.props.style).toEqual({ direction: 'ltr' });
    v.unmount();
  });

  it('says where a reading came from, from the payload, and nothing when the payload does not say', () => {
    const from = mount(view({ ...base, vitalsFromHc: true }));
    expect(from.texts()).toContain('from Health Connect');
    from.unmount();
    const none = mount(view({ ...base, vitalsFromHc: false }));
    expect(none.texts()).not.toContain('from Health Connect');
    none.unmount();
  });
});
