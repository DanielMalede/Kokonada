import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { createCopyPort } from '../../../design/v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../design/v2/copy/useCopy.ts';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { createFakeBodyPort, fullBodyView, type FakeBodyPort } from '../../../design/lab/pages/P7/fakeBodyPort.ts';
import { BodyPage } from '../BodyPage.tsx';
import { P7_COPY_SPEC, p7CatalogEn } from '../copy/keys.ts';

// BodyPage (spec §2, §3): a ledger of readings drawn from the BodyPort, every state from a fake port.

type Node = ReactTestRenderer.ReactTestInstance;
const NOW = Date.UTC(2026, 11, 8, 9, 0, 0);
const isHost = (n: Node) => typeof n.type === 'string';
const copyPort = createCopyPort({ spec: P7_COPY_SPEC, catalogs: { en: p7CatalogEn() }, mode: 'strict' });

function mount(port: FakeBodyPort, focused = true) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (f: boolean) => (
    <DirectionProvider direction="abyss" face="dark">
      <CopyProvider port={copyPort}>
        <BodyPage port={port} tier="still" focused={f} now={() => NOW} />
      </CopyProvider>
    </DirectionProvider>
  );
  act(() => { r = ReactTestRenderer.create(tree(focused)); });
  const ids = () => r.root.findAll((n) => isHost(n) && typeof n.props.testID === 'string').map((n) => n.props.testID as string);
  const has = (id: string) => ids().includes(id);
  const byId = (id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);
  const press = (id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function')[0].props.onPress();
  const texts = () => r.root.findAll((n) => (n.type as unknown) === 'Text').map((n) => [n.props.children].flat().join(''));
  return { r, ids, has, byId, press, texts, refocus: (f: boolean) => act(() => r.update(tree(f))), unmount: () => act(() => r.unmount()) };
}

describe('BodyPage', () => {
  it('full: headline (held), the heart and sleep rows with values, manage HC, refresh, legal', () => {
    const v = mount(createFakeBodyPort(fullBodyView(NOW)));
    for (const id of ['body.headline', 'body.row.now', 'body.row.resting', 'body.row.hrv', 'body.row.deep', 'body.row.light', 'body.row.rem', 'body.manageHc', 'body.refresh', 'body.ai', 'body.medical']) {
      expect({ id, shown: v.has(id) }).toEqual({ id, shown: true });
    }
    expect(v.has('body.row.resting.value.value')).toBe(true);
    expect(v.has('body.consent')).toBe(false);
    v.unmount();
  });

  it('no percent anywhere, and no number without a current grant', () => {
    const port = createFakeBodyPort(fullBodyView(NOW));
    const v = mount(port);
    expect(v.texts().filter((t) => /\d+\s?%/.test(t))).toEqual([]);
    act(() => port.set({ grant: 'none' }));
    expect(v.texts().filter((t) => /\d/.test(t))).toEqual([]);
    expect([v.has('body.consent'), v.has('body.headline'), v.has('body.row.resting')]).toEqual([true, false, false]);
    v.unmount();
  });

  it('stale grant: the consent state, no action', () => {
    const v = mount(createFakeBodyPort({ ...fullBodyView(NOW), grant: 'stale' }));
    expect(v.has('body.consent')).toBe(true);
    expect(v.r.root.findAll((n) => isHost(n) && n.props.accessibilityRole === 'button')).toHaveLength(0);
    v.unmount();
  });

  it('no source: the mood-only empty state with no Garmin prompt', () => {
    const empty = { ...fullBodyView(NOW), restingHr: null, hrv: null, liveHr: null, hcLinked: false, sleep: { deep: null, light: null, rem: null, night: null, at: null } };
    const v = mount(createFakeBodyPort(empty));
    expect([v.has('body.noSource'), v.has('body.row.resting')]).toEqual([true, false]);
    v.unmount();
  });

  it('a network error keeps the rows and shows the notice with retry, which refreshes', () => {
    const port = createFakeBodyPort({ ...fullBodyView(NOW), error: { kind: 'network', retryAfterMs: null } });
    const v = mount(port);
    expect([v.has('body.notice'), v.has('body.row.resting.value.value')]).toEqual([true, true]);
    const before = port.refreshes.length;
    act(() => { v.press('body.notice.action.0'); });
    expect(port.refreshes.length).toBe(before + 1);
    v.unmount();
  });

  it('focus refreshes once per focus; the Refresh button refreshes', () => {
    const port = createFakeBodyPort(fullBodyView(NOW));
    const v = mount(port, false);
    expect(port.refreshes).toEqual([]);
    v.refocus(true);
    expect(port.refreshes).toEqual(['focus']);
    act(() => { v.press('body.refresh'); });
    expect(port.refreshes).toEqual(['focus', 'button']);
    v.unmount();
  });

  it('refreshing hides the button; the data stays', () => {
    const v = mount(createFakeBodyPort({ ...fullBodyView(NOW), refreshing: true }));
    expect([v.has('body.refresh'), v.has('body.row.resting.value.value')]).toEqual([false, true]);
    v.unmount();
  });

  it('insufficient access shows the partial notice; manage HC opens Health Connect', async () => {
    const port = createFakeBodyPort({ ...fullBodyView(NOW), access: 'partial' });
    const v = mount(port);
    expect(v.texts()).toContain('Some readings aren\'t shared with Kokonada.');
    await act(async () => { v.press('body.manageHc'); });
    expect(port.hcOpens).toBe(1);
    v.unmount();
  });

  it('no affect: no headline', () => {
    const v = mount(createFakeBodyPort({ ...fullBodyView(NOW), affect: null }));
    expect(v.has('body.headline')).toBe(false);
    v.unmount();
  });
});

// Round 2: once the port returns text for the held and pending keys (the test build's draft overlay, later the approved
// copy), the page draws the words instead of held slots: units, sources, empty sentences, the headline, the consent title.
describe('BodyPage with every key worded', () => {
  const ARGS: Readonly<Record<string, string>> = {
    'body.age': '{minutes} min ago',
    'body.checked': 'Checked {minutes} min ago',
    'body.lastUpdated': 'Last updated {minutes} min ago',
    'body.state.readAs': 'Read as {word}',
    'body.headline.meta': '{confidence} · {age}',
    'body.sleep.night': 'Night of {date}',
  };
  const keys = Object.keys(P7_COPY_SPEC);
  const worded = createCopyPort({
    spec: Object.fromEntries(keys.map((k) => [k, { class: 'N' as const }])),
    catalogs: { en: Object.fromEntries(keys.map((k) => [k, ARGS[k] ?? `[${k}]`])) },
    mode: 'strict',
  });
  function mountWorded(port: FakeBodyPort) {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <CopyProvider port={worded}>
            <BodyPage port={port} tier="still" focused={false} now={() => NOW} />
          </CopyProvider>
        </DirectionProvider>,
      );
    });
    const texts = () => r.root.findAll((n) => (n.type as unknown) === 'Text').map((n) => [n.props.children].flat().join(''));
    const has = (id: string) => r.root.findAll((n) => isHost(n) && n.props.testID === id).length > 0;
    return { r, texts, has, unmount: () => act(() => r.unmount()) };
  }
  const strip = (t: string) => t.replace(/[\u2066-\u2069]/g, '');

  it('full: units, sources, the live mark, the headline word and its confidence, ages', () => {
    const v = mountWorded(createFakeBodyPort(fullBodyView(NOW)));
    const t = v.texts().map(strip);
    for (const want of ['[body.unit.bpm]', '[body.unit.ms]', '[body.unit.min]', '[body.source.sensor]', '[body.source.healthConnectFrom]', '[body.live]',
      'Read as [state.word.rest.mid]', '[body.confidence.high] · 5 min ago', 'Checked 1 min ago']) {
      expect({ want, shown: t.includes(want) }).toEqual({ want, shown: true });
    }
    expect(t.some((x) => /^Night of .*2026/.test(x) && !/T\d|Z$/.test(x))).toBe(true);
    expect([v.has('body.headline.held'), v.has('body.headline.confidence.held')]).toEqual([false, false]);
    v.unmount();
  });

  it('honest-empty rows say their sentence', () => {
    const v = mountWorded(createFakeBodyPort({ ...fullBodyView(NOW), liveHr: null, restingHr: null }));
    expect(v.texts()).toEqual(expect.arrayContaining(['[body.empty.now]', '[body.empty.resting]']));
    v.unmount();
  });

  it.each([['none', '[body.consent.required.title]'], ['stale', '[body.consent.stale.title]']] as const)('grant %s: the consent title as words', (grant, title) => {
    const v = mountWorded(createFakeBodyPort({ ...fullBodyView(NOW), grant }));
    expect(v.texts()).toContain(title);
    expect(v.has('body.consent.title.held')).toBe(false);
    v.unmount();
  });

  it('no source: the empty state with its title and body', () => {
    const v = mountWorded(createFakeBodyPort({ ...fullBodyView(NOW), restingHr: null, hrv: null, liveHr: null, hcLinked: false, sleep: { deep: null, light: null, rem: null, night: null, at: null } }));
    expect(v.texts()).toEqual(expect.arrayContaining(['[body.empty.noSource.title]', '[body.empty.noSource.body]']));
    v.unmount();
  });

  it('insufficient access: the notice and the place kept for its P6 action', () => {
    const v = mountWorded(createFakeBodyPort({ ...fullBodyView(NOW), access: 'partial' }));
    expect(v.has('body.access')).toBe(true);
    expect(v.r.root.findAll((n) => n.props.testID === 'body.access.action').length).toBeGreaterThan(0);
    v.unmount();
  });

  it('the headline fallback for an off-list read', () => {
    const v = mountWorded(createFakeBodyPort({ ...fullBodyView(NOW), affect: { domain: 'emotional', band: 'mid', confidence: 0.5 } }));
    // The neutral line stands alone: "Read as Current state" read as a claim about a state nobody named.
    const t = v.texts().map(strip);
    expect(t).toContain('[state.fallback]');
    expect(t.filter((x) => x.includes('state.fallback') && x !== '[state.fallback]')).toEqual([]);
    v.unmount();
  });
});
