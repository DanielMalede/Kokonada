// LOOK-3 on the body page (prototype V.body, L550-L554, L700, L799): the number takes the pebble's ink, the head and the pebble stay fixed
// while the block under them scrolls, the refresh answer is a toast (the failure a line under the title), and the number is not read again
// while the app is away.
import React from 'react';
import * as RN from 'react-native';
import { StyleSheet, Text } from 'react-native';
import { act, press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';
import { INK, WHITE } from '../../../../design/pg/components/paint';
import { appActivity } from '../../../../design/pg/ink/useAppActive';
import { SW } from '../../../../design/pg/__tests__/__fixtures__/swatches';
import { fontStyleFor } from '../../../../design/pg/type/typeScale';
import { BODY_BLOCK_GAP, BODY_INSET_DIFF, BODY_RISE } from '../metrics';
import { LIVE_EVERY_MS, READ_EVERY_MS, pebbleNumberInk, syncSourceOf } from '../BodyScreen';
import { pebbleInk } from '../../../../design/pg/components/pebbleInk';
import { BODY_WORDS, bodyPalette } from '../../../../design/pg/color/mood';
import type { ThemeName } from '../../../../app/theme/pebble';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
const byId = (root: Node, id: string) => root.findAll((n) => n.props.testID === id);
const host = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

async function open(h: Awaited<ReturnType<typeof harness>>, theme?: ThemeName) {
  h.s().go('body');
  const r = await h.mount(<PebbleRoot />, { theme });
  await flush();
  return r;
}

// React Native's jest setup reports a font scale of 2, which is the "whole page scrolls as one" case; the fixed head is drawn at 1.
// The scale is set where the platform reads it (Dimensions.get, which useWindowDimensions calls): a spy on the hook itself does not reach
// the copy of react-native that "import * as RN" makes, so the page kept reading 2.
const WINDOWS: Record<number, { width: number; height: number; scale: number; fontScale: number }> = {
  1: { width: 390, height: 844, scale: 2, fontScale: 1 },
  2: { width: 390, height: 844, scale: 2, fontScale: 2 },
};
let fontScale = 1;
beforeEach(() => {
  fontScale = 1;
  const real = RN.Dimensions.get.bind(RN.Dimensions);
  jest.spyOn(RN.Dimensions, 'get').mockImplementation(((k: 'window' | 'screen') => (k === 'window' ? WINDOWS[fontScale] : real(k))) as never);
});
afterEach(() => { jest.restoreAllMocks(); });

const LIGHT = { p: SW.WHITE, s: SW.WHITE, a: SW.WHITE };
const DEEP = { p: SW.NAVY, s: SW.NAVY, a: SW.SLATE };

describe('body: the number on the pebble takes the pebble\'s ink (L552, L700)', () => {
  it('by day on a light coloured pebble the number is the dark ink with no shadow', () => {
    expect(pebbleNumberInk(LIGHT, 'day', 1)).toEqual({ color: INK, shadow: false });
  });

  it('on a deep coloured pebble it is white with the shadow, by day and by night', () => {
    expect(pebbleNumberInk(DEEP, 'night', 1)).toEqual({ color: WHITE, shadow: true });
  });

  it('on the clear pebble (no colour yet) it takes the screen\'s own text colour: none given, and none of the pebble\'s shadow', () => {
    expect(pebbleNumberInk(LIGHT, 'day', 0.2)).toEqual({ color: undefined, shadow: false });
    expect(pebbleNumberInk(DEEP, 'night', 0.2)).toEqual({ color: undefined, shadow: false });
  });
});

describe('body: the head and the pebble stay fixed, the rest scrolls (L550-L554)', () => {
  it('the title, the status, the number and its caption are outside the scroll; the tiles are inside it', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: { bpm: 58, source: 'health_connect', at: iso(3_600_000) } };
    h.store.setState({ liveHr: { bpm: 72, at: Date.now() - 2_000 } });
    const r = await open(h);
    const scroll = byId(r.root, 'body-scroll')[0];
    expect(scroll).toBeTruthy();
    for (const id of ['body-title-row', 'body-status', 'pebble-bpm', 'pebble-caption']) {
      expect(byId(r.root, id).length).toBeGreaterThan(0);
      expect(byId(scroll, id)).toHaveLength(0);
    }
    expect(byId(scroll, 'tile-sources').length).toBeGreaterThan(0);
    expect(byId(scroll, 'tile-resting').length).toBeGreaterThan(0);
  });

  it('the title row stands at y 46: the head rises 12 over the frame\'s 58 (finding 33)', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    const head = host(r.root, 'body-head')[0];
    expect(StyleSheet.flatten(head.props.style)).toMatchObject({ marginTop: -BODY_RISE });
    expect(byId(head, 'body-title-row').length).toBeGreaterThan(0);
  });

  it('the block under the pebble is 18 from the sides (the head is 22) and its tiles stand 10 apart (L554)', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    const scroll = byId(r.root, 'body-scroll')[0];
    expect(StyleSheet.flatten(scroll.props.style)).toMatchObject({ marginHorizontal: -BODY_INSET_DIFF });
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toMatchObject({ gap: BODY_BLOCK_GAP });
    expect(BODY_BLOCK_GAP).toBe(10);
  });

  it('at 200% text the head would leave the block no room: the whole page scrolls as one, the title still at 46', async () => {
    fontScale = 2;
    const h = await harness({ granted: true });
    const r = await open(h);
    expect(byId(r.root, 'body-scroll')).toHaveLength(0);
    expect(byId(r.root, 'screen-scroll').length).toBeGreaterThan(0);
    expect(StyleSheet.flatten(host(r.root, 'body-head')[0].props.style)).toMatchObject({ marginTop: -BODY_RISE });
    expect(byId(r.root, 'tile-sources').length).toBeGreaterThan(0);
  });

  it('without consent the title stands at the same place and the explanation is what scrolls', async () => {
    const h = await harness();
    const r = await open(h);
    expect(StyleSheet.flatten(host(r.root, 'body-head')[0].props.style)).toMatchObject({ marginTop: -BODY_RISE });
    expect(texts(byId(r.root, 'body-scroll')[0])).toContain(he('bodyScr.emptyTitle'));
  });
});

describe('body: the refresh answer (L799)', () => {
  it('a refresh that works says "updated" in a toast, not in a line under the tiles', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    await press(r.root, he('bodyScr.refresh'));
    await flush();
    expect(h.s().toast?.key).toBe('bodyScr.updatedDone');
    expect(texts(byId(r.root, 'body-scroll')[0])).not.toContain(he('bodyScr.updatedDone'));
  });

  it('a refresh that fails says so in the status line under the title, and keeps what was shown', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    const r = await open(h);
    h.srv.failPulse = true;
    await press(r.root, he('bodyScr.refresh'));
    await flush();
    expect(texts(host(r.root, 'body-status')[0])).toContain(he('bodyScr.error'));
    expect(texts(byId(r.root, 'body-scroll')[0])).not.toContain(he('bodyScr.error'));
    expect(texts(r.root)).toContain(he('body.steady'));
    expect(h.s().toast?.key).not.toBe('bodyScr.updatedDone');
  });
});

describe('body: the number is not read while the app is away', () => {
  const bpmOf = (r: { root: Node }) => host(r.root, 'pebble-bpm').map((n) => ([] as unknown[]).concat(n.props.children).join('')).join('');

  it('the 5 second timer stops in the background and the number is read once when the app comes back', async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    const listeners = new Set<(active: boolean) => void>();
    const away = jest.spyOn(appActivity, 'isActive').mockReturnValue(true);
    const sub = jest.spyOn(appActivity, 'subscribe').mockImplementation((l) => { listeners.add(l); return () => { listeners.delete(l); }; });
    try {
      const h = await harness({ granted: true });
      h.store.setState({ liveHr: { bpm: 72, at: Date.now() } });
      const r = await open(h);
      expect(bpmOf(r)).toBe('72');
      await act(async () => { listeners.forEach((l) => l(false)); });
      h.store.setState({ liveHr: { bpm: 80, at: Date.now() } });
      await act(async () => { jest.advanceTimersByTime(20_000); });
      expect(bpmOf(r)).toBe('72');
      await act(async () => { listeners.forEach((l) => l(true)); });
      expect(bpmOf(r)).toBe('80');
    } finally {
      away.mockRestore();
      sub.mockRestore();
      jest.useRealTimers();
    }
  });
});

describe('body: how often the number is drawn again (UI-1155, prototype L883 `hrT>1.6`)', () => {
  const bpmOf = (r: { root: Node }) => host(r.root, 'pebble-bpm').map((n) => ([] as unknown[]).concat(n.props.children).join('')).join('');
  const clock = () => jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });

  it('a live number turns every 1.6 seconds: not at 1.5, at 1.6', async () => {
    clock();
    try {
      const h = await harness({ granted: true });
      h.store.setState({ liveHr: { bpm: 72, at: Date.now() } });
      const r = await open(h);
      expect(bpmOf(r)).toBe('72');
      h.store.setState({ liveHr: { bpm: 80, at: Date.now() } });
      await act(async () => { jest.advanceTimersByTime(LIVE_EVERY_MS - 100); });
      expect(bpmOf(r)).toBe('72');
      await act(async () => { jest.advanceTimersByTime(100); });
      expect(bpmOf(r)).toBe('80');
    } finally {
      jest.useRealTimers();
    }
  });

  it('a reading that is not live (from Health Connect, minutes old) stays on the slow timer', async () => {
    clock();
    try {
      const h = await harness({ granted: true });
      h.store.setState({ liveHr: { bpm: 70, at: Date.now() - 3 * 60_000, source: 'health_connect' } });
      const r = await open(h);
      expect(bpmOf(r)).toBe('70');
      h.store.setState({ liveHr: { bpm: 75, at: Date.now() - 3 * 60_000, source: 'health_connect' } });
      await act(async () => { jest.advanceTimersByTime(LIVE_EVERY_MS * 2); });
      expect(bpmOf(r)).toBe('70');
      await act(async () => { jest.advanceTimersByTime(READ_EVERY_MS); });
      expect(bpmOf(r)).toBe('75');
    } finally {
      jest.useRealTimers();
    }
  });

  it('the number is not a live region, nor is anything around it: a screen reader is not told each time it turns', async () => {
    const h = await harness({ granted: true });
    h.store.setState({ liveHr: { bpm: 72, at: Date.now() } });
    const r = await open(h);
    const number = r.root.findAll((n) => n.props.testID === 'pebble-bpm' && typeof n.type === 'string')[0];
    expect(number).toBeTruthy();
    for (let n: Node | null = number; n; n = n.parent) expect(n.props.accessibilityLiveRegion ?? 'none').toBe('none');
  });
});

describe('body: the confidence word', () => {
  it('is drawn on the 500 face, not the 600 face with a weight put over it (finding 25)', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    const r = await open(h);
    const word = r.root.findAllByType(Text).find((n) => ([] as unknown[]).concat(n.props.children).join('') === he('bodyScr.conf.mid'));
    expect(word).toBeTruthy();
    expect(StyleSheet.flatten(word!.props.style)).toMatchObject(fontStyleFor('label', 500).style);
  });
});

// The real surface: PebbleRoot's ScreenSurface paints the body word's palette and hands it down; the number reads it from there.
describe('body: the number\'s ink on the real surface, day and night (L552, L700)', () => {
  const themes: ThemeName[] = ['day', 'night'];
  const colourOf = (root: Node, id: string) => StyleSheet.flatten(host(root, id)[0].props.style).color;
  const cases = themes.flatMap((theme) => BODY_WORDS.map((word) => [theme, word] as const));

  it.each(cases)('%s, the word "%s": the number wears the ink the shared rule gives that pebble', async (theme, word) => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: word, estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    h.store.setState({ liveHr: { bpm: 72, at: Date.now() - 2_000 } });
    const r = await open(h, theme);
    const ink = pebbleInk(bodyPalette(word, theme), theme === 'day', true);
    expect(ink).toBeDefined();
    expect(colourOf(r.root, 'pebble-bpm')).toBe(ink);
  });

  it('the rule is not the same for every pebble: dark ink and white both occur across the words and the two themes', () => {
    const inks = new Set(themes.flatMap((theme) => BODY_WORDS.map((word) => pebbleInk(bodyPalette(word, theme), theme === 'day', true))));
    expect(inks.size).toBeGreaterThan(1);
  });

  it.each(themes)('%s, with no body word the pebble is clear and the number takes the title\'s own text colour', async (theme) => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: null, estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    h.store.setState({ liveHr: { bpm: 72, at: Date.now() - 2_000 } });
    const r = await open(h, theme);
    const title = r.root.findAllByType(Text).find((n) => ([] as unknown[]).concat(n.props.children).join('') === he('bodyScr.title'));
    expect(title).toBeTruthy();
    expect(colourOf(r.root, 'pebble-bpm')).toBe(StyleSheet.flatten(title!.props.style).color);
  });
});

describe('body: "syncing with" names the source the store knows (L551, UI-1026)', () => {
  const rest = (source: 'garmin_connect' | 'health_connect') => ({ bpm: 58, source, at: iso(3_600_000) });

  it('the source is Garmin Connect when the resting heart rate came from it, else Health Connect when it is connected or was the reading\'s source, else none', () => {
    expect(syncSourceOf({ body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null }, restingHr: rest('garmin_connect') }, true)).toBe('garmin_connect');
    expect(syncSourceOf({ body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null }, restingHr: null }, true)).toBe('health_connect');
    expect(syncSourceOf({ body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: null }, restingHr: null }, false)).toBe('health_connect');
    expect(syncSourceOf({ body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null }, restingHr: null }, false)).toBeNull();
    expect(syncSourceOf(null, false)).toBeNull();
  });

  it.each([
    ['garmin_connect', 'bodyScr.source.garmin_connect'],
    ['health_connect', 'bodyScr.source.health_connect'],
  ] as const)('a refresh over a reading from %s says "מסנכרן עם <name>…" in the status line', async (source, nameKey) => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(60_000) }, restingHr: rest(source) };
    const r = await open(h);
    await act(async () => { h.store.setState({ pulse: { ...h.s().pulse, state: 'loading' } } as never); });
    expect(texts(host(r.root, 'body-status')[0])).toContain(he('bodyScr.syncing.with', { source: he(nameKey) }));
  });

  it('with no source known the line stays "מסנכרן…"', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    const r = await open(h);
    await act(async () => { h.store.setState({ pulse: { ...h.s().pulse, state: 'loading' } } as never); });
    expect(texts(host(r.root, 'body-status')[0])).toBe(he('bodyScr.syncing'));
  });
});

describe('body: what a screen reader hears (A11Y-12, A11Y-13)', () => {
  const live = (n: Node) => n.findAll((x) => x.props.accessibilityLiveRegion === 'polite');

  it('the age that counts up ("updated 3 minutes ago") is not a live region; a change of state ("now, from the strap") is', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(3 * 60_000) }, restingHr: null };
    const aged = await open(h);
    expect(texts(host(aged.root, 'body-status')[0])).toContain(he('bodyScr.updated', { when: he('bodyScr.age.min', { n: 3 }) }));
    expect(live(host(aged.root, 'body-status')[0])).toHaveLength(0);

    const h2 = await harness({ granted: true });
    h2.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: iso(5_000) }, restingHr: null };
    const fresh = await open(h2);
    expect(texts(host(fresh.root, 'body-status')[0])).toContain(he('bodyScr.live'));
    expect(live(host(fresh.root, 'body-status')[0]).length).toBeGreaterThan(0);
  });

  it('a failed refresh and "syncing" are live; the sources tile reads its title and its sentence, not only "מקורות"', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(3 * 60_000) }, restingHr: null };
    const r = await open(h);
    h.srv.failPulse = true;
    await press(r.root, he('bodyScr.refresh'));
    await flush();
    expect(live(host(r.root, 'body-status')[0]).length).toBeGreaterThan(0);
    const tile = r.root.findAll((n) => typeof n.type === 'function' && n.props.testID === 'tile-sources' && n.props.accessibilityLabel)[0];
    expect(tile).toBeTruthy();
    expect(tile.props.accessibilityLabel).toContain(he('bodyScr.sources.one'));
    expect(tile.props.accessibilityLabel).toContain(he('bodyScr.sources.sub'));
  });
});

describe('body: what the history import says (L551, UI-1026b)', () => {
  const importing = async (hcImport: 'idle' | 'run' | 'part' | 'd30') => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(3 * 60_000) }, restingHr: null };
    const r = await open(h);
    await act(async () => { h.store.setState({ hcImport } as never); });
    return texts(host(r.root, 'body-status')[0]);
  };

  it('part: "part of the history has not arrived yet"; d30: "Health Connect gives only 30 days back here"', async () => {
    expect(await importing('part')).toContain(he('bodyScr.import.part'));
    expect(await importing('d30')).toContain(he('bodyScr.import.d30'));
  });

  it('run: the plain "syncing with Health Connect" line, with no number of days (the history permission is gone)', async () => {
    const line = await importing('run');
    expect(line).toContain(he('bodyScr.syncing.with', { source: he('bodyScr.source.health_connect') }));
    expect(line).not.toMatch(/90/);
  });

  it('idle: the usual line, nothing about an import', async () => {
    const line = await importing('idle');
    expect(line).toContain(he('bodyScr.updated', { when: he('bodyScr.age.min', { n: 3 }) }));
    expect(line).not.toContain(he('bodyScr.import.part'));
    expect(line).not.toContain(he('bodyScr.import.d30'));
  });
});
