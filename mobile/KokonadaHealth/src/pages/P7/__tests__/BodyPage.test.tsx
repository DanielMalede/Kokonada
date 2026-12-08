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
