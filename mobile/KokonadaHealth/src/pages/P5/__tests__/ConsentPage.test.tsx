// P5's page over the real consent adapter and the stateful fake server (spec §4): what the owner sees in the test
// build (preview_only with the draft text, no pair, Close → unavailable, 0 grant POSTs), and the flow with capture
// approved as the lab runs it.

import React from 'react';
import { BackHandler, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { createCopyPort, type CopySpec } from '../../../design/v2/copy/CopyPort';
import { CopyProvider } from '../../../design/v2/copy/useCopy';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider';
import { CATALOG_EN } from '../../../i18n/catalog.en';
import { createFakeConsentAdapter, createFakeConsentServer, type FakeRecord } from './__fixtures__/fakeConsentServer';
import type { ConsentOutcome } from '../../../app/ports/consent';
import { ConsentPage, type ConsentPageDeps } from '../ConsentPage';
import { N_KEYS } from '../copy/keys';
import type { RegulatedSource } from '../documentModel';

type Node = ReactTestRenderer.ReactTestInstance;

const SPEC: CopySpec = Object.fromEntries(N_KEYS.map((k) => [k, { class: 'N' as const }]));
const COPY = createCopyPort({ spec: SPEC, catalogs: { en: Object.fromEntries(N_KEYS.map((k) => [k, CATALOG_EN[k]!])) }, mode: 'strict' });
const SIGNAL = { read: async () => false, subscribe: () => () => {} };

function lifecycle() {
  let active = true;
  const subs = new Set<() => void>();
  return {
    port: { active: () => active, subscribe: (f: () => void) => { subs.add(f); return () => void subs.delete(f); } },
    set(v: boolean) { active = v; subs.forEach((f) => f()); },
  };
}

async function open(o: { captureApproved: boolean; records?: FakeRecord[]; source?: RegulatedSource; bundled?: boolean }) {
  const server = createFakeConsentServer({ records: o.records });
  const adapter = createFakeConsentAdapter({ server, captureApproved: o.captureApproved });
  const life = lifecycle();
  const opened: string[] = [];
  let outcome: ConsentOutcome | null = null;
  void adapter.port.request({ intent: 'connectHealth', origin: 'person' }).then((x) => { outcome = x; });
  await act(async () => { await new Promise((r) => setImmediate(r)); });
  const deps: ConsentPageDeps = {
    modal: adapter.modal,
    lifecycle: life.port,
    links: { openLegalDoc: (d) => void opened.push(d), resolveLegalDoc: () => (o.bundled ? ({} as never) : null) },
    motion: { reduceMotion: SIGNAL, powerSave: SIGNAL },
    language: 'en',
    regulatedSource: o.source ?? 'draft',
    ackHoldMs: 1600,
  };
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <CopyProvider port={COPY}>
          <ConsentPage {...deps} />
        </CopyProvider>
      </DirectionProvider>,
    );
  });
  return { r, server, life, opened, outcome: () => outcome };
}

const byId = (r: ReactTestRenderer.ReactTestRenderer, id: string) => r.root.findAll((n: Node) => n.props.testID === id && typeof n.type === 'string');
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll((n: Node) => (n.type as unknown) === 'Text').map((n) => [].concat(n.props.children).filter((c) => typeof c === 'string').join(''));
const press = async (r: ReactTestRenderer.ReactTestRenderer, id: string) => {
  const [n] = r.root.findAll((x: Node) => x.props.testID === id && typeof x.props.onPress === 'function');
  if (!n) throw new Error(`no pressable ${id}`);
  await act(async () => { n.props.onPress(); await new Promise((res) => setImmediate(res)); });
};

describe('ConsentPage: the test build (capture not approved)', () => {
  it('preview_only shows the draft title, the notice and the marker, with Close and no pair', async () => {
    const { r } = await open({ captureApproved: false });
    const all = texts(r);
    expect(all).toContain('Let Kokonada use your health data?');
    expect(all).toContain('Proposed text · not in force');
    expect(all.some((t) => t.startsWith('You can\'t give this permission'))).toBe(true);
    expect(byId(r, 'consentPair')).toHaveLength(0);
    expect(all).not.toContain('Agree');
  });

  it('the preview never draws a placeholder bracket or the "You chose to set up" framing (opened from P9 or P6 alike)', async () => {
    const { r } = await open({ captureApproved: false });
    const all = texts(r).join('\n');
    expect(all).not.toMatch(/[⟦⟧]/);
    expect(all).not.toContain('You chose to set up Health Connect');
  });

  it('the ScrollView is full-bleed: the scrollbar sits on the screen edge, the text padded by contentContainerStyle', async () => {
    const { r } = await open({ captureApproved: false });
    const scroll = r.root.findAll((n: Node) => n.props.testID === 'p5.scroll' && n.props.contentContainerStyle !== undefined)[0];
    const style = StyleSheet.flatten(scroll.props.style);
    const content = StyleSheet.flatten(scroll.props.contentContainerStyle);
    expect(style.marginHorizontal).toBe(-24);
    expect(content.paddingHorizontal).toBe(24);
  });

  it('the ScrollCue shows at rest when the content continues below the fold, and hides when it fits', async () => {
    const { r } = await open({ captureApproved: false });
    const cue = () => r.root.findAll((n: Node) => n.props.testID === 'p5.scrollCue' && typeof n.props.visible === 'boolean')[0].props.visible as boolean;
    const scroll = r.root.findAll((n: Node) => n.props.testID === 'p5.scroll' && typeof n.props.onContentSizeChange === 'function')[0];
    expect(cue()).toBe(false);
    act(() => { scroll.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 500 } } }); });
    act(() => { scroll.props.onContentSizeChange(360, 1400); });
    expect(cue()).toBe(true);
    act(() => { scroll.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 900 }, layoutMeasurement: { width: 360, height: 500 }, contentSize: { width: 360, height: 1400 } } }); });
    expect(cue()).toBe(false);
    act(() => { scroll.props.onContentSizeChange(360, 400); });
    expect(cue()).toBe(false);
  });

  it('Close settles unavailable with 0 grant POSTs', async () => {
    const { r, server, outcome } = await open({ captureApproved: false });
    await press(r, 'p5.close');
    expect(outcome()).toBe('unavailable');
    expect(server.state.calls.grant).toBe(0);
  });

  it('the system back settles unavailable too', async () => {
    const spy = jest.spyOn(BackHandler, 'addEventListener');
    const { outcome } = await open({ captureApproved: false });
    const handler = spy.mock.calls[spy.mock.calls.length - 1]![1] as () => boolean;
    await act(async () => { expect(handler()).toBe(true); await new Promise((res) => setImmediate(res)); });
    expect(outcome()).toBe('unavailable');
    spy.mockRestore();
  });

  it('the privacy link renders once its document is bundled, and opens it in the app', async () => {
    const held = await open({ captureApproved: false });
    expect(byId(held.r, 'p5.privacyLink')).toHaveLength(0);
    const bundled = await open({ captureApproved: false, bundled: true });
    await press(bundled.r, 'p5.privacyLink');
    expect(bundled.opened).toEqual(['privacy']);
  });

  it('held source: the R keys are reserved slots, never words', async () => {
    const { r } = await open({ captureApproved: false, source: 'held' });
    expect(texts(r)).not.toContain('Let Kokonada use your health data?');
    expect(byId(r, 'reservedSlot.consent.title.first').length).toBeGreaterThan(0);
  });
});

describe('ConsentPage: capture approved (the lab flow)', () => {
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['setImmediate'] }));
  afterEach(() => jest.useRealTimers());

  it('Decline first, then Agree; Agree records one grant, shows the ack, then proceeds after the hold', async () => {
    const { r, server, outcome } = await open({ captureApproved: true });
    const labels = r.root.findAll((n: Node) => typeof n.type === 'string' && (n.props.testID === 'consentPair.decline.label' || n.props.testID === 'consentPair.agree.label'));
    expect(labels.map((n) => n.props.children)).toEqual(['Don\'t agree', 'Agree']);
    // a double press in one frame (RA-102): one POST
    const [agree] = r.root.findAll((x: Node) => x.props.testID === 'consentPair.agree' && typeof x.props.onPress === 'function');
    await act(async () => { agree!.props.onPress(); agree!.props.onPress(); await new Promise((res) => setImmediate(res)); });
    expect(server.state.calls.grant).toBe(1);
    expect(texts(r)).toContain('Saved. Next, Health Connect asks what to share.');
    await act(async () => { jest.advanceTimersByTime(1600); });
    expect(outcome()).toBe('proceed');
  });

  it('an ack hold that ends in the background delivers proceed at the next active (RA-102d)', async () => {
    const { r, life, outcome } = await open({ captureApproved: true });
    await press(r, 'consentPair.agree');
    act(() => life.set(false));
    await act(async () => { jest.advanceTimersByTime(1600); });
    expect(outcome()).toBeNull();
    await act(async () => { life.set(true); await new Promise((res) => setImmediate(res)); });
    expect(outcome()).toBe('proceed');
  });

  it('an ambiguous submit shows the submit error above Decline + Try again; Try again sends no grant', async () => {
    const { r, server } = await open({ captureApproved: true });
    server.state.down = true;
    await press(r, 'consentPair.agree');
    await act(async () => { await new Promise((res) => setImmediate(res)); });
    expect(texts(r).some((t) => t.startsWith('Kokonada couldn\'t confirm your choice.'))).toBe(true);
    expect(r.root.findAll((n: Node) => typeof n.type === 'string' && n.props.testID === 'consentPair.agree.label').map((n) => n.props.children)).toEqual(['Try again']);
    server.state.down = false;
    const before = server.state.calls.grant;
    await press(r, 'consentPair.agree');
    expect(server.state.calls.grant).toBe(before);
    expect(texts(r)).toContain('Let Kokonada use your health data?');
  });

  it('Decline from a question settles declined with no network write', async () => {
    const { r, server, outcome } = await open({ captureApproved: true });
    await press(r, 'consentPair.decline');
    expect(outcome()).toBe('declined');
    expect(server.state.calls.grant + server.state.calls.compensate).toBe(0);
  });

  it('a current grant never presents: the page renders nothing', async () => {
    const { r, outcome } = await open({ captureApproved: true, records: [{ kind: 'grant', version: 1 }] });
    expect(outcome()).toBe('proceed');
    expect(r.toJSON()).toBeNull();
  });
});
