import React from 'react';
import * as RN from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { Animated, AccessibilityInfo, Dimensions, Linking, StyleSheet } from 'react-native';

jest.setTimeout(20000); // cold-require headroom for CI (same rationale as ProfileScreen, #84)

// The orchestrator is the native-heavy playback graph — mock it to pure spies so the
// reskin's transport wiring can be asserted without touching socket/spotify-remote.
jest.mock('../playbackServices', () => ({
  orchestrator: {
    skipPrev: jest.fn(), skipNext: jest.fn(), togglePlayPause: jest.fn(),
    getQueueTracks: jest.fn(() => []), jumpToId: jest.fn(),
  },
  player: { connect: jest.fn() },
}));

// SpotifyAttribution pulls the native link-back graph — stub it to a marker (with a link-back node)
// so the NP-ATTR placement can be asserted here; the real mark is covered in SpotifyAttribution.test.
// The stub records the props it receives, so what Now Playing asks it to link to is observable.
const mockAttributionProps: Array<{ contentUri: string | null }> = [];
jest.mock('../../player/SpotifyAttribution', () => {
  const React2 = require('react');
  const { View, Text } = require('react-native');
  return {
    SpotifyAttribution: (props: { contentUri: string | null }) => {
      mockAttributionProps.push(props);
      return React2.createElement(View, { testID: 'spotify-attribution' },
        React2.createElement(Text, {
          testID: 'spotify-attribution-linkback', accessibilityRole: 'button', accessibilityLabel: 'GET SPOTIFY FREE',
        }, 'GET SPOTIFY FREE'));
    },
  };
});

// DEC-099: Up Next is gated off until P3. This file reads the REAL shipped gate by default; only the
// blocks that pin Up Next's P3 behaviour force it on (mockUpNextOverride), so re-enabling stays a
// one-line change with those pins intact. The shipped (off) state is pinned in 'hidden until P3'.
let mockUpNextOverride: boolean | undefined;
jest.mock('../upNextGate', () => {
  const actual = jest.requireActual('../upNextGate');
  return { get UP_NEXT_ENABLED() { return mockUpNextOverride ?? actual.UP_NEXT_ENABLED; } };
});
const forceUpNextOnForP3 = () => {
  beforeEach(() => { mockUpNextOverride = true; });
  afterEach(() => { mockUpNextOverride = undefined; });
};

import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SystemInsetsRoot } from '../../../app/SystemInsetsRoot';
import { NowPlayingScreen } from '../NowPlayingScreen';
import { orchestrator } from '../playbackServices';
import { nowPlayingStore } from '../nowPlayingStore';
import { playerStatusStore } from '../../player/playerStatusStore';
import { PlaybackQueue } from '../playbackQueue';
import { colors, motion, space, type as typography, type ThemeName } from '../../../design/tokens';
import { contrastRatio, AA_NORMAL } from '../../../design/contrast';

const skipPrev = orchestrator.skipPrev as jest.Mock;
const skipNext = orchestrator.skipNext as jest.Mock;
const togglePlayPause = orchestrator.togglePlayPause as jest.Mock;

const TRACK = { id: 't1', uri: 'spotify:track:1', title: 'Deep Current', artist: 'Bioluma', receipt: null, recordingKey: null };

// The standard primary CTA wears the INK fill (accent.ctaFill + content.onCtaFill), NOT the aurora
// violet. POSITIVE colour claims are pinned per FACE (see the describe.each below); only the
// NEGATIVE sets stay theme-spanning, because excluding a hue in BOTH faces is strictly stronger
// than excluding it in one. glowInk/onAccent stay live tokens (they feed the Generate hero's
// gradient), so their ABSENCE from a standard CTA has to be asserted, never inferred.
const GLOW_INKS = [colors.light.accent.glowInk, colors.dark.accent.glowInk];
const ON_ACCENTS = [colors.light.content.onAccent, colors.dark.content.onAccent];
const FACES: ThemeName[] = ['light', 'dark'];
// Forcing the face, correctly. jest.spyOn CANNOT do it here: @react-native/jest-preset already
// installs react-native's useColorScheme as a jest.fn(() => 'light'), and jest-mock's spyOn returns
// an EXISTING mock untouched WITHOUT registering a restore (jest-mock/build/index.js — the whole
// spy branch is guarded by `if (!this.isMockFunction(original))`). So mockReturnValue mutates the
// preset's shared mock permanently and jest.restoreAllMocks() is a no-op against it, leaking the
// last face into every later test in the file. Capture the preset's own implementation and put it
// back by hand.
const colorSchemeMock = RN.useColorScheme as unknown as jest.Mock;
const PRESET_COLOR_SCHEME = colorSchemeMock.getMockImplementation();
const forceFace = (scheme: ThemeName) => colorSchemeMock.mockImplementation(() => scheme);
const releaseFace = () => colorSchemeMock.mockImplementation(PRESET_COLOR_SCHEME);
const flattenStyle = (node: any): Record<string, any> => {
  const s = node?.props?.style;
  return Array.isArray(s) ? Object.assign({}, ...s.flat(Infinity).filter(Boolean)) : (s ?? {});
};
const firstText = (node: any) => node.findAll((n: any) => typeof n.type === 'string' && n.type === 'Text')[0];

function texts(node: any, acc: string[] = []): string[] {
  if (node == null) return acc;
  if (typeof node === 'string') { acc.push(node); return acc; }
  if (Array.isArray(node)) { node.forEach((n) => texts(n, acc)); return acc; }
  if (node.children) texts(node.children, acc);
  return acc;
}
const byLabel = (tree: ReactTestRenderer.ReactTestRenderer, label: string) =>
  tree.root.findAll((n) => n.props.accessibilityLabel === label)[0];

// Teardown discipline, per FILE rather than per call site. A failed assertion aborts the test body,
// so a trailing tree.unmount() never runs — and a leaked tree keeps its Animated work running into
// the NEXT test's window, failing that one too and hiding the real cause behind a cascade. Every
// render registers here and is swept unconditionally, pass or fail.
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => {
  for (const t of mounted.splice(0)) await ReactTestRenderer.act(async () => { t.unmount(); });
});

// The app shell's SafeAreaProvider (the screen reads its side insets, RA-5); zero insets unless a case sets them.
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
async function render(metrics: typeof METRICS = METRICS) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<SafeAreaProvider initialMetrics={metrics}><SystemInsetsRoot><NowPlayingScreen /></SystemInsetsRoot></SafeAreaProvider>); });
  // Flush useMotion's async reduce-motion probe + any resulting re-render deterministically.
  await ReactTestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); });
  mounted.push(tree);
  return tree;
}

beforeEach(() => {
  jest.clearAllMocks();
  (AccessibilityInfo.isReduceMotionEnabled as jest.Mock) = jest.fn().mockResolvedValue(false);
  nowPlayingStore.getState().set({ track: null, isPlaying: false });
  nowPlayingStore.getState().setCover(null, null); // cover is decoupled from the track — reset it too
});
afterEach(() => {
  nowPlayingStore.getState().set({ track: null, isPlaying: false });
  nowPlayingStore.getState().setCover(null, null);
});

// RA-5 (PR349_resilience_ship_90a2acb, UI-560): edge to edge on every API, so a landscape three-button
// navigation bar sits on a side edge; the screen clears it on both sides.
describe('NowPlayingScreen — side insets (RA-5)', () => {
  it('the screen root pads each side by space.xl plus the inset on that side', async () => {
    const tree = await render({ ...METRICS, insets: { top: 0, left: 20, right: 48, bottom: 0 } });
    try {
      const root = tree.root.findAll((n) => n.props?.testID === 'now-playing-screen')[0];
      expect(root).toBeDefined();
      const st = Object.assign({}, ...[root.props.style].flat(Infinity).filter(Boolean));
      // RA-14: logical sides from the port (LTR here, so start is left); never a physical Left/Right.
      expect([st.paddingStart, st.paddingEnd]).toEqual([space.xl + 20, space.xl + 48]);
      expect([st.paddingLeft, st.paddingRight]).toEqual([undefined, undefined]);
    } finally {
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    }
  });
});

describe('NowPlayingScreen (Wave 2.8 reskin — playback contract preserved)', () => {
  // ── FACE-FORCED colour pins ──────────────────────────────────────────────────────────────────
  // @react-native/jest-preset REPLACES react-native's useColorScheme with jest.fn(() => 'light'),
  // so an unforced render always resolves the LIGHT face — the shipping DARK face was never
  // rendered here at all. Asserting set-membership across a union of both faces therefore waved a
  // CROSS-FACE pairing through: hard-coding one face's ctaFill under the other face's label
  // measures ~1.08:1 (an invisible control) with every assertion still green. Forcing the scheme
  // runs the REAL useTheme → resolveScheme path in BOTH faces, pins each value EXACTLY, and
  // measures the rendered pair, so the class dies whichever call site is edited next.
  describe.each(FACES)('the play/pause transport, rendered on the %s face', (scheme) => {
    const C = colors[scheme];
    beforeEach(() => { forceFace(scheme); });
    afterEach(() => { releaseFace(); });

    it('is THIS face’s ink fill under THIS face’s glyph ink, never the aurora violet', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      const tree = await render();
      const btn = byLabel(tree, 'Pause');
      const s = flattenStyle(btn);
      const glyph = flattenStyle(firstText(btn));
      expect(s.backgroundColor).toBe(C.accent.ctaFill);
      expect(glyph.color).toBe(C.content.onCtaFill);
      expect(contrastRatio(glyph.color, s.backgroundColor)).toBeGreaterThanOrEqual(AA_NORMAL);
      expect(GLOW_INKS).not.toContain(s.backgroundColor);
      expect(ON_ACCENTS).not.toContain(glyph.color);
      // The try/finally this replaced guarded ONE call site; the file-level sweep above guards
      // every render in the file, which is where the leak actually had to be closed.
    });
  });

  it('renders the current track title + artist when a track is present', async () => {
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    const tree = await render();
    const all = texts(tree.toJSON()).join(' ');
    expect(all).toContain('Deep Current');
    expect(all).toContain('Bioluma');
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('renders the REAL album cover Image from the resolved coverUri (App Remote SDK, not the queue)', async () => {
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    nowPlayingStore.getState().setCover('file:///cover/live.jpg', TRACK.uri); // paired with the track on screen
    const tree = await render();
    const img = tree.root.findAll((n) => n.props.testID === 'now-playing-cover')[0];
    expect(img).toBeTruthy();
    expect(img.props.source).toEqual({ uri: 'file:///cover/live.jpg' });
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('L2: falls back to the ♪ placeholder when the cover Image fails to load, then re-attempts on a new coverUri', async () => {
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    nowPlayingStore.getState().setCover('file:///cover/broken.jpg', TRACK.uri);
    const tree = await render();
    let img = tree.root.findAll((n) => n.props.testID === 'now-playing-cover')[0];
    expect(img).toBeTruthy();

    // Simulate a decode failure on the resolved cover file.
    await ReactTestRenderer.act(async () => { img.props.onError(); });
    expect(tree.root.findAll((n) => n.props.testID === 'now-playing-cover')).toHaveLength(0);
    expect(texts(tree.toJSON()).join(' ')).toContain('♪'); // degraded to the token placeholder

    // A NEW track resolves a fresh cover → the failed flag resets and the Image re-attempts.
    await ReactTestRenderer.act(async () => {
      nowPlayingStore.getState().set({ track: { ...TRACK, id: 't2' }, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/fresh.jpg', TRACK.uri);
    });
    img = tree.root.findAll((n) => n.props.testID === 'now-playing-cover')[0];
    expect(img).toBeTruthy();
    expect(img.props.source).toEqual({ uri: 'file:///cover/fresh.jpg' });
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('B1: a coverUri with NO track (foreign playback at boot, empty queue) shows the placeholder and does NOT crash', async () => {
    // The cover is set on its own channel (resolver) decoupled from the track, so
    // coverUri!=null && track==null is reachable — Spotify already playing a foreign song
    // at boot with an empty queue. The cover's a11y label reads track.title, so rendering
    // the <Image> here would null-deref. Gate the cover on track metadata.
    nowPlayingStore.getState().set({ track: null, isPlaying: false });
    nowPlayingStore.getState().setCover('file:///cover/foreign.jpg', 'spotify:track:FOREIGN');
    const tree = await render();
    expect(tree.root.findAll((n) => n.props.testID === 'now-playing-cover')).toHaveLength(0);
    const all = texts(tree.toJSON()).join(' ');
    expect(all).toContain('♪');                    // placeholder shown, no crash
    expect(all).toContain('Nothing playing yet');  // empty state intact
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('falls back to the token placeholder (no Image) when coverUri is null', async () => {
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    nowPlayingStore.getState().setCover(null, null);
    const tree = await render();
    expect(tree.root.findAll((n) => n.props.testID === 'now-playing-cover')).toHaveLength(0);
    expect(texts(tree.toJSON()).join(' ')).toContain('♪'); // placeholder glyph still shown
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // HX-4 M3 (Policy II.4): the cover sits beside a link-back to track.uri, so it must be THAT
  // item's cover. App Remote's image is decoupled from our track; it is shown only while the track
  // URI it was reported with equals track.uri — otherwise the placeholder.
  describe('the cover belongs to the linked item (HX-4 M3)', () => {
    const coverIds = (tree: ReactTestRenderer.ReactTestRenderer) =>
      tree.root.findAll((n) => n.props.testID === 'now-playing-cover');

    it('hides the cover when App Remote reports a DIFFERENT track (a song played inside Spotify)', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: false });
      nowPlayingStore.getState().setCover('file:///cover/foreign.jpg', 'spotify:track:FOREIGN');
      const tree = await render();
      expect(coverIds(tree)).toHaveLength(0);
      expect(texts(tree.toJSON()).join(' ')).toContain('♪');
      expect(texts(tree.toJSON()).join(' ')).toContain('Deep Current'); // our metadata stays, with no foreign art
    });

    it('shows the cover again once App Remote reports the track on screen', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/foreign.jpg', 'spotify:track:FOREIGN');
      const tree = await render();
      expect(coverIds(tree)).toHaveLength(0);
      await ReactTestRenderer.act(async () => { nowPlayingStore.getState().setCover('file:///cover/ours.jpg', TRACK.uri); });
      expect(coverIds(tree)[0].props.source).toEqual({ uri: 'file:///cover/ours.jpg' });
    });

    it('a move to the next track hides the previous track\'s cover until the new track\'s own cover arrives', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/first.jpg', TRACK.uri);
      const tree = await render();
      expect(coverIds(tree).length).toBeGreaterThan(0);
      const NEXT = { ...TRACK, id: 't2', uri: 'spotify:track:4iV5W9uYEdYUVa79Axb7Rh', title: 'Second Light' };
      await ReactTestRenderer.act(async () => { nowPlayingStore.getState().set({ track: NEXT, isPlaying: true }); });
      expect(coverIds(tree)).toHaveLength(0); // the first track's art never sits beside the second's link
      await ReactTestRenderer.act(async () => { nowPlayingStore.getState().setCover('file:///cover/second.jpg', NEXT.uri); });
      expect(coverIds(tree)[0].props.source).toEqual({ uri: 'file:///cover/second.jpg' });
    });

    it('a failed cover gets a fresh attempt when the SAME file is re-paired with the next track (same album)', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/album.jpg', TRACK.uri);
      const tree = await render();
      await ReactTestRenderer.act(async () => { coverIds(tree)[0].props.onError(); });
      expect(coverIds(tree)).toHaveLength(0); // degraded to the placeholder for track 1
      const NEXT = { ...TRACK, id: 't2', uri: 'spotify:track:4iV5W9uYEdYUVa79Axb7Rh', title: 'Second Light' };
      await ReactTestRenderer.act(async () => {
        nowPlayingStore.getState().set({ track: NEXT, isPlaying: true });
        nowPlayingStore.getState().setCover('file:///cover/album.jpg', NEXT.uri); // same file, new pairing
      });
      expect(coverIds(tree)[0]?.props.source).toEqual({ uri: 'file:///cover/album.jpg' }); // re-attempted
    });

    it('a track with no URI never matches a cover paired with no track (null never equals null here)', async () => {
      nowPlayingStore.getState().set({ track: { ...TRACK, uri: null }, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/unpaired.jpg', null);
      const tree = await render();
      expect(coverIds(tree)).toHaveLength(0);
    });
  });

  it('renders the mix-receipt (label + detail) when the track carries one', async () => {
    nowPlayingStore.getState().set({
      track: { ...TRACK, receipt: { label: 'New discovery', detail: 'Matched to your mood · 128 BPM' } },
      isPlaying: true,
    });
    const tree = await render();
    const all = texts(tree.toJSON()).join(' ');
    expect(all).toContain('New discovery');
    expect(all).toContain('Matched to your mood');
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('shows no receipt row when the track has no receipt', async () => {
    nowPlayingStore.getState().set({ track: { ...TRACK, receipt: null }, isPlaying: true });
    const tree = await render();
    expect(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt')).toHaveLength(0);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('renders an empty state when there is no track (contract 4)', async () => {
    const tree = await render();
    const all = texts(tree.toJSON()).join(' ');
    expect(all).toContain('Nothing playing yet');
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('transport wiring: prev/next/play-pause call the exact orchestrator methods (contract 2)', async () => {
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    const tree = await render();
    await ReactTestRenderer.act(async () => { byLabel(tree, 'Previous').props.onPress(); });
    await ReactTestRenderer.act(async () => { byLabel(tree, 'Pause').props.onPress(); });
    await ReactTestRenderer.act(async () => { byLabel(tree, 'Next').props.onPress(); });
    expect(skipPrev).toHaveBeenCalledTimes(1);
    expect(togglePlayPause).toHaveBeenCalledTimes(1);
    expect(skipNext).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('play/pause is disabled when there is no track (contract 3)', async () => {
    const tree = await render(); // no track
    const btn = byLabel(tree, 'Play');
    expect(btn.props.disabled).toBe(true);
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true });
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('play/pause is enabled when a track is present', async () => {
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: false });
    const tree = await render();
    const btn = byLabel(tree, 'Play');
    expect(btn.props.disabled).toBeFalsy();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('subscribes to nowPlayingStore and unsubscribes on unmount (contract 1 — S10-1 no-leak)', async () => {
    let subs = 0; let unsubs = 0;
    const real = nowPlayingStore.subscribe.bind(nowPlayingStore);
    const spy = jest.spyOn(nowPlayingStore, 'subscribe').mockImplementation((cb: any) => {
      subs++; const u = real(cb); return () => { unsubs++; u(); };
    });
    const tree = await render();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
    spy.mockRestore();
    expect(subs).toBeGreaterThan(0);
    expect(unsubs).toBe(subs);
  });

  it('a live store update re-renders the now-playing track', async () => {
    const tree = await render(); // starts empty
    await ReactTestRenderer.act(async () => { nowPlayingStore.getState().set({ track: TRACK, isPlaying: true }); });
    expect(texts(tree.toJSON()).join(' ')).toContain('Deep Current');
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('transport controls expose button roles + labels, and play/pause reflects playing state', async () => {
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    const tree = await render();
    expect(byLabel(tree, 'Previous')).toBeTruthy();
    expect(byLabel(tree, 'Next')).toBeTruthy();
    // playing → the control offers Pause
    const pause = byLabel(tree, 'Pause');
    expect(pause).toBeTruthy();
    expect(pause.props.accessibilityRole).toBe('button');
    expect(byLabel(tree, 'Play')).toBeFalsy();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('reduced-motion stills the ambient breath (loop is torn down, never left running)', async () => {
    (AccessibilityInfo.isReduceMotionEnabled as jest.Mock) = jest.fn().mockResolvedValue(true);
    const loopHandle = { start: jest.fn(), stop: jest.fn() };
    const loopSpy = jest.spyOn(Animated, 'loop').mockReturnValue(loopHandle as any);
    const tree = await render();
    expect(loopHandle.stop).toHaveBeenCalled(); // reduce-motion resolved → breath stilled
    loopSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('runs the ambient breath when reduced-motion is OFF (the still is not vacuous)', async () => {
    const loopHandle = { start: jest.fn(), stop: jest.fn() };
    const loopSpy = jest.spyOn(Animated, 'loop').mockReturnValue(loopHandle as any);
    const tree = await render();
    expect(loopHandle.start).toHaveBeenCalled();
    expect(loopHandle.stop).not.toHaveBeenCalled();
    loopSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // H1 (CONFIRMED HIGH): a fixed 300dp cover with no height bound overflows the non-scrolling
  // flex container on short/landscape/split-screen viewports and occludes the transport row.
  const artStyle = (tree: ReactTestRenderer.ReactTestRenderer) =>
    StyleSheet.flatten(tree.root.findAll((n) => n.props.testID === 'now-playing-art')[0].props.style) as any;

  it('bounds the hero art on a short portrait viewport so the transport row is never occluded (H1)', async () => {
    const dimSpy = jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 360, height: 640, scale: 2, fontScale: 2 } as any);
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    const tree = await render();
    const s = artStyle(tree);
    expect(s.height).toBeLessThan(300);              // shrunk below the fixed maximum
    expect(s.height).toBeLessThanOrEqual(640 * 0.42); // held within the vertical budget
    expect(s.flexShrink).toBe(1);                     // and can give way further if space is tight
    expect(typeof s.maxHeight).toBe('number');
    expect(s.maxHeight).toBeLessThan(300);
    dimSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('bounds the hero art in landscape / split-screen (height-bound, transport stays reachable) (H1)', async () => {
    const dimSpy = jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 640, height: 360, scale: 2, fontScale: 2 } as any);
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    const tree = await render();
    const s = artStyle(tree);
    expect(s.height).toBeLessThan(200);   // bound by viewport HEIGHT (not the 592 width, not the 300 cap)
    dimSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('caps the hero art at the design maximum on a large viewport (no regression)', async () => {
    const dimSpy = jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 1200, height: 2000, scale: 3, fontScale: 1 } as any);
    nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
    const tree = await render();
    expect(artStyle(tree).height).toBe(300); // capped at ART_SIZE
    dimSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // ── DEC-099 (owner ruling; HX-4 M4): Up Next is hidden until P3 — no entry is drawn and the sheet
  // can never open. These run against the REAL shipped gate.
  describe('Up Next is hidden until P3 (DEC-099)', () => {
    it.each([
      ['with a track playing', TRACK],
      ['with nothing playing', null],
    ])('draws no Up next entry %s — no button, no label, no chevron', async (_label, track) => {
      nowPlayingStore.getState().set({ track, isPlaying: !!track });
      const tree = await render();
      expect(byLabel(tree, 'Up next')).toBeUndefined();
      const all = texts(tree.toJSON()).join(' ');
      expect(all).not.toContain('Up next');
      expect(all).not.toContain('⌃');
    });

    it('the sheet never opens: firing every control on the screen leaves no sheet, and the queue is never read', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      const tree = await render();
      const pressables = tree.root.findAll((n) => typeof n.props.onPress === 'function');
      expect(pressables.length).toBeGreaterThan(0); // the transport is there to press — not a vacuous sweep
      for (const p of pressables) await ReactTestRenderer.act(async () => { p.props.onPress(); });
      await ReactTestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); });
      expect(tree.root.findAll((n) => n.props.testID === 'upnext-sheet')).toHaveLength(0);
      expect(tree.root.findAll((n) => n.props.testID === 'upnext-scrim')).toHaveLength(0);
      expect(orchestrator.getQueueTracks as jest.Mock).not.toHaveBeenCalled();
    });
  });

  // ── §2.a tail: the low-emphasis "Up next" trigger opening the Up-Next sheet ──
  // P3 behaviour, pinned with the gate forced on (DEC-099 hides it in the shipped build).
  describe('Up next sheet trigger (§2.a tail — shipped hierarchy preserved)', () => {
    forceUpNextOnForP3();
    it('renders a low-emphasis "Up next" button beneath the transport with a ≥44pt tap target', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      const tree = await render();
      const trigger = byLabel(tree, 'Up next');
      expect(trigger).toBeTruthy();
      expect(trigger.props.accessibilityRole).toBe('button');
      expect(StyleSheet.flatten(trigger.props.style).minHeight).toBeGreaterThanOrEqual(44);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('is easy to tap: a generous hitSlop, a larger readable label (≥ subheading), and more room below the transport', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      const tree = await render();
      const trigger = byLabel(tree, 'Up next');
      // generous hitSlop so the low-emphasis affordance is comfortably tappable
      expect(trigger.props.hitSlop).toBeDefined();
      // more breathing room below the transport (was space.lg — too cramped)
      expect(StyleSheet.flatten(trigger.props.style).marginTop).toBeGreaterThanOrEqual(space.xl);
      // the "Up next" label is at least subheading-sized (was footnote — too small to read/tap)
      const labelNode = tree.root.findAll(
        (n) => Array.isArray(n.children) && n.children[0] === 'Up next'
          && (StyleSheet.flatten(n.props.style) as any)?.fontSize != null,
      )[0];
      expect(labelNode).toBeTruthy();
      expect((StyleSheet.flatten(labelNode.props.style) as any).fontSize).toBeGreaterThanOrEqual(typography.size.subheading);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('does not disturb the shipped now-playing-receipt node (Task 3 owns it)', async () => {
      nowPlayingStore.getState().set({ track: { ...TRACK, receipt: { label: 'Familiar favorite' } }, isPlaying: true });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt').length).toBeGreaterThan(0);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('keeps the Up-Next sheet closed by default', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.testID === 'upnext-sheet')).toHaveLength(0);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('tapping "Up next" opens the sheet (reads the live queue through the orchestrator)', async () => {
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      const tree = await render();
      await ReactTestRenderer.act(async () => { byLabel(tree, 'Up next').props.onPress(); });
      await ReactTestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); });
      expect(tree.root.findAll((n) => n.props.testID === 'upnext-sheet').length).toBeGreaterThan(0);
      expect(orchestrator.getQueueTracks as jest.Mock).toHaveBeenCalled();
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });
  });

  // ── NP-ATTR (compliance C1/C2): Spotify attribution + link-back on the Now Playing surface ──
  describe('Spotify attribution on Now Playing (NP-ATTR)', () => {
    it('renders the Spotify attribution mark + link-back on the surface, as its own element distinct from the receipt', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', detail: 'Matched to your mood · 128 BPM' } },
        isPlaying: true,
      });
      const tree = await render();
      // the attribution mark is present on the surface…
      expect(tree.root.findAll((n) => n.props.testID === 'spotify-attribution').length).toBeGreaterThan(0);
      // …with the link-back affordance…
      expect(tree.root.findAll((n) => n.props.testID === 'spotify-attribution-linkback').length).toBeGreaterThan(0);
      // …and it is NOT merged into / a descendant of the receipt node (nothing implies Spotify authored the pick).
      const receipt = tree.root.findAll((n) => n.props.testID === 'now-playing-receipt')[0];
      expect(receipt).toBeTruthy();
      expect(receipt.findAll((n) => n.props.testID === 'spotify-attribution')).toHaveLength(0);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('reorder (Daniel): attribution sits between the meta and the receipt — it precedes the receipt in the tree', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', detail: 'Matched to your mood · 128 BPM' } },
        isPlaying: true,
      });
      const tree = await render();
      // DFS tree order: attribution must come BEFORE the receipt (art → meta → attribution → receipt → transport).
      // (findAll yields each RN View twice — the JS component + its host instance — so collapse runs.)
      const order = tree.root
        .findAll((n) => n.props.testID === 'now-playing-attribution' || n.props.testID === 'now-playing-receipt')
        .map((n) => n.props.testID)
        .filter((id, i, a) => id !== a[i - 1]);
      expect(order).toEqual(['now-playing-attribution', 'now-playing-receipt']);
      // still its own element — not folded into the receipt — and the album art is untouched.
      const receipt = tree.root.findAll((n) => n.props.testID === 'now-playing-receipt')[0];
      expect(receipt.findAll((n) => n.props.testID === 'now-playing-attribution')).toHaveLength(0);
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-art').length).toBeGreaterThan(0);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    // HX-4 (CMP-008, Policy II.4): the link-back targets the EXACT track on screen.
    it('hands the attribution the playing track\'s own URI (track.uri) as its contentUri', async () => {
      mockAttributionProps.length = 0;
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      await render();
      expect(mockAttributionProps.length).toBeGreaterThan(0);
      expect(mockAttributionProps[mockAttributionProps.length - 1].contentUri).toBe(TRACK.uri);
    });

    it('re-targets the link-back when the track changes — never the previous track\'s URI', async () => {
      mockAttributionProps.length = 0;
      nowPlayingStore.getState().set({ track: TRACK, isPlaying: true });
      await render();
      const NEXT = { ...TRACK, id: 't2', uri: 'spotify:track:4iV5W9uYEdYUVa79Axb7Rh', title: 'Second Light' };
      await ReactTestRenderer.act(async () => { nowPlayingStore.getState().set({ track: NEXT, isPlaying: true }); });
      expect(mockAttributionProps[mockAttributionProps.length - 1].contentUri).toBe(NEXT.uri);
    });
  });

  // ── DEC-193 (Spotify Developer Policy II.4.2: metadata and cover art "must be accompanied by a link
  // back to the applicable album, content or playlist on the Spotify Service"): the title and the cover
  // each link to the item's own open.spotify.com page, for Spotify content only. The real link-back
  // wiring runs (spotifyLinkBack → spotifyContentLink → Linking.openURL); only the OS boundary is read.
  describe('the title and the cover link to the item\'s Spotify page (DEC-193)', () => {
    const ID = '11dFghVXANMlKmJXsNCbNl';
    const SPOTIFY_TRACK = { ...TRACK, uri: `spotify:track:${ID}` };
    const PAGE = `https://open.spotify.com/track/${ID}`;
    const node = (tree: ReactTestRenderer.ReactTestRenderer, id: string) =>
      tree.root.findAll((n) => n.props.testID === id)[0];
    const press = async (n: any) => {
      await ReactTestRenderer.act(async () => { n.props.onPress(); });
      await ReactTestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); });
    };
    // The preset's Linking.openURL is already a jest.fn, so spyOn returns it and registers no restore
    // (see forceFace above): put it back to the preset's bare jest.fn() by hand after each test.
    let openURL: jest.SpyInstance;
    beforeEach(() => { openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any); });
    afterEach(() => { openURL.mockReset(); });

    it('the title is a link to the track\'s open.spotify.com page, named for the track and Spotify', async () => {
      nowPlayingStore.getState().set({ track: SPOTIFY_TRACK, isPlaying: true });
      const tree = await render();
      const link = node(tree, 'now-playing-title-link');
      expect(link).toBeTruthy();
      expect(link.props.accessibilityRole).toBe('link');
      expect(link.props.accessibilityLabel).toContain('Deep Current');
      expect(link.props.accessibilityLabel).toContain('Spotify');
      expect(link.findAll((n) => n.props.children === 'Deep Current').length).toBeGreaterThan(0); // it IS the title
      await press(link);
      expect(openURL.mock.calls).toEqual([[PAGE]]);
    });

    it('the cover is a link to the same page, named for the track and Spotify', async () => {
      nowPlayingStore.getState().set({ track: SPOTIFY_TRACK, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/live.jpg', SPOTIFY_TRACK.uri);
      const tree = await render();
      const link = node(tree, 'now-playing-cover-link');
      expect(link).toBeTruthy();
      expect(link.props.accessibilityRole).toBe('link');
      expect(link.props.accessibilityLabel).toContain('Deep Current');
      expect(link.props.accessibilityLabel).toContain('Spotify');
      expect(link.findAll((n) => n.props.testID === 'now-playing-cover').length).toBeGreaterThan(0); // it IS the cover
      await press(link);
      expect(openURL.mock.calls).toEqual([[PAGE]]);
    });

    it('no cover art, no cover link: the ♪ placeholder is not a link, while the title still is', async () => {
      nowPlayingStore.getState().set({ track: SPOTIFY_TRACK, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/foreign.jpg', 'spotify:track:FOREIGN'); // not this track's
      const tree = await render();
      expect(node(tree, 'now-playing-cover-link')).toBeUndefined();
      expect(texts(tree.toJSON()).join(' ')).toContain('♪');
      expect(node(tree, 'now-playing-title-link')).toBeTruthy();
    });

    it.each([
      ['a track with no URI', null],
      ['a non-Spotify URI', 'youtube:abc'],
      ['an unlinkable Spotify URI', 'spotify:episode:512ojhOuo1ktJprKbVcKyQ'],
    ])('%s: no title link and no cover link, the title stays a plain header, and nothing opens', async (_label, uri) => {
      const item = { ...TRACK, uri };
      nowPlayingStore.getState().set({ track: item, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/any.jpg', uri); // paired with the item on screen
      const tree = await render();
      expect(node(tree, 'now-playing-title-link')).toBeUndefined();
      expect(node(tree, 'now-playing-cover-link')).toBeUndefined();
      expect(tree.root.findAll((n) => n.props.accessibilityRole === 'link')).toHaveLength(0);
      const title = tree.root.findAll((n) => n.props.children === 'Deep Current' && n.props.accessibilityRole === 'header');
      expect(title.length).toBeGreaterThan(0);
      for (const p of tree.root.findAll((n) => typeof n.props.onPress === 'function')) await press(p);
      expect(openURL).not.toHaveBeenCalled();
    });

    it('nothing playing: "Nothing playing yet" is not a link', async () => {
      const tree = await render();
      expect(node(tree, 'now-playing-title-link')).toBeUndefined();
      expect(tree.root.findAll((n) => n.props.accessibilityRole === 'link')).toHaveLength(0);
    });

    it('after a track change both links open the NEW track\'s page, never the previous one', async () => {
      nowPlayingStore.getState().set({ track: SPOTIFY_TRACK, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/first.jpg', SPOTIFY_TRACK.uri);
      const tree = await render();
      const NEXT = { ...TRACK, id: 't2', uri: 'spotify:track:4iV5W9uYEdYUVa79Axb7Rh', title: 'Second Light' };
      await ReactTestRenderer.act(async () => {
        nowPlayingStore.getState().set({ track: NEXT, isPlaying: true });
        nowPlayingStore.getState().setCover('file:///cover/second.jpg', NEXT.uri);
      });
      expect(node(tree, 'now-playing-title-link').props.accessibilityLabel).toContain('Second Light');
      await press(node(tree, 'now-playing-title-link'));
      await press(node(tree, 'now-playing-cover-link'));
      expect(openURL.mock.calls).toEqual([
        ['https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh'],
        ['https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh'],
      ]);
    });

    it('never throws into the UI when the page cannot open', async () => {
      openURL.mockRejectedValue(new Error('No Activity found to handle Intent'));
      nowPlayingStore.getState().set({ track: SPOTIFY_TRACK, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/live.jpg', SPOTIFY_TRACK.uri);
      const tree = await render();
      await press(node(tree, 'now-playing-title-link'));
      await press(node(tree, 'now-playing-cover-link'));
      expect(openURL).toHaveBeenCalledTimes(2);
    });

    // Nothing changes but the touch target: the title keeps its exact text style and line cap, and the
    // link gives it a 48 dp target from its own bounds (hitSlop is invisible to TalkBack and
    // Accessibility Scanner); the cover link fills the art box and the image keeps its own style.
    it('only the touch target changes: the title keeps its style, the cover link fills the art box', async () => {
      nowPlayingStore.getState().set({ track: SPOTIFY_TRACK, isPlaying: true });
      nowPlayingStore.getState().setCover('file:///cover/live.jpg', SPOTIFY_TRACK.uri);
      const tree = await render();
      const titleLink = node(tree, 'now-playing-title-link');
      expect(StyleSheet.flatten(titleLink.props.style).minHeight).toBeGreaterThanOrEqual(48);
      const titleText = titleLink.findAll((n) => n.props.children === 'Deep Current' && n.props.accessibilityRole === 'header')[0];
      expect(titleText.props.numberOfLines).toBe(2);
      expect(StyleSheet.flatten(titleText.props.style)).toEqual({
        fontSize: typography.size.title, fontWeight: typography.weight.bold, letterSpacing: typography.tracking.heading,
        color: colors.light.content.primary, textAlign: 'center',
      });
      const coverLink = node(tree, 'now-playing-cover-link');
      expect(StyleSheet.flatten(coverLink.props.style)).toMatchObject({ width: '100%', height: '100%' });
      const cover = node(tree, 'now-playing-cover');
      expect(cover.props.resizeMode).toBe('cover');
      expect(StyleSheet.flatten(cover.props.style)).toMatchObject({ width: '100%', height: '100%' });
    });
  });

  // ── §2.a: the "why this discovery" receipt — three branches, one node, no error state ──
  describe('why this discovery receipt (§2.a — three branches, one node)', () => {
    const receiptStyle = (tree: ReactTestRenderer.ReactTestRenderer) =>
      StyleSheet.flatten(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt')[0].props.style) as any;

    it('Familiar favorite (recordingKey null) → the quiet pill exactly as shipped: no accent, no discovery treatment', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'Familiar favorite', detail: 'A song you already love' }, recordingKey: null },
        isPlaying: true,
      });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt').length).toBeGreaterThan(0);
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-discovery')).toHaveLength(0);
      expect(receiptStyle(tree).borderColor).toBe(colors.light.surface.hairline); // hairline, never an accent
      const all = texts(tree.toJSON()).join(' ');
      expect(all).toContain('Familiar favorite');
      expect(all).toContain('A song you already love');
      expect(all).not.toContain('✦');
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('Discovery, no caption → graceful quiet-pill fallback "New discovery" + detail, no accent, no error', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', detail: 'Matched to your calm · 96 BPM' }, recordingKey: 'youtube:xyz' },
        isPlaying: true,
      });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt').length).toBeGreaterThan(0);
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-discovery')).toHaveLength(0);
      expect(receiptStyle(tree).borderColor).toBe(colors.light.surface.hairline); // no accent, no apology
      const all = texts(tree.toJSON()).join(' ');
      expect(all).toContain('New discovery');
      expect(all).toContain('Matched to your calm');
      expect(all).not.toContain('✦');
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('reduced motion → the discovery reveal is an instant swap (no transform), content identical', async () => {
      (AccessibilityInfo.isReduceMotionEnabled as jest.Mock) = jest.fn().mockResolvedValue(true);
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', caption: 'A slow jam your calm needed.' }, recordingKey: 'youtube:abc' },
        isPlaying: true,
      });
      const tree = await render();
      expect(receiptStyle(tree).transform).toBeUndefined(); // no rise/translate under reduced motion
      const all = texts(tree.toJSON()).join(' ');
      expect(all).toContain('New discovery');
      expect(all).toContain('A slow jam your calm needed.'); // content is identical, just no motion
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('with motion ON the discovery reveal applies an animated transform (the instant-swap assertion is not vacuous)', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', caption: 'A slow jam your calm needed.' }, recordingKey: 'youtube:abc' },
        isPlaying: true,
      });
      const tree = await render();
      expect(Array.isArray(receiptStyle(tree).transform)).toBe(true); // discoveryReveal fade+rise present
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('integration: a sanitized QueueTrack (receipt.caption + recordingKey) reaches the screen and renders the enriched branch', async () => {
      const q = new PlaybackQueue();
      q.load([{
        id: 't9', uri: 'spotify:track:9', title: 'Deep Current', artist: 'Bioluma', recordingKey: 'youtube:abc',
        receipt: { label: 'New discovery', detail: 'Matched to your calm', caption: 'A slow jam your calm needed.' },
      }]);
      const cur = q.current();
      expect(cur?.receipt?.caption).toBe('A slow jam your calm needed.'); // sanitizeReceipt kept it
      expect(cur?.recordingKey).toBe('youtube:abc');
      nowPlayingStore.getState().set({ track: cur, isPlaying: true });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-discovery').length).toBeGreaterThan(0);
      const all = texts(tree.toJSON()).join(' ');
      expect(all).toContain('A slow jam your calm needed.');
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('A11Y-1: the quiet familiar pill is also a single accessibility element (accessible=true)', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'Familiar favorite', detail: 'A song you already love' }, recordingKey: null },
        isPlaying: true,
      });
      const tree = await render();
      const pill = tree.root.findAll((n) => n.props.testID === 'now-playing-receipt' && typeof n.props.accessibilityLabel === 'string')[0];
      expect(pill).toBeTruthy();
      expect(pill.props.accessible).toBe(true);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    // ── M2 (resilience): branch-determinism for the CAPTION arm — a FAMILIAR track carrying a stray
    // caption stays quiet. Pins the recordingKey requirement in the gate so a mutation that drops it
    // (e.g. `!!caption`) can't leak the enriched treatment onto a familiar favorite. The receipt is
    // set directly (bypassing sanitizeReceipt).
    it('M2: a familiar track (recordingKey null) with a stray caption renders the quiet pill, not the discovery treatment', async () => {
      const STRAY_CAPTION = 'A slow jam your calm did not know it needed.';
      nowPlayingStore.getState().set({
        track: {
          ...TRACK,
          recordingKey: null,
          receipt: { label: 'Familiar favorite', detail: 'A song you already love', caption: STRAY_CAPTION },
        },
        isPlaying: true,
      });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt').length).toBeGreaterThan(0);
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-discovery')).toHaveLength(0);
      expect(receiptStyle(tree).borderColor).toBe(colors.light.surface.hairline); // hairline, never an accent
      const all = texts(tree.toJSON()).join(' ');
      expect(all).toContain('Familiar favorite');
      expect(all).not.toContain('✦');                 // no discovery shape signal
      expect(all).not.toContain(STRAY_CAPTION);        // the stray caption text never surfaces
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

  });

  // ── discovery caption (LLM "why this discovery") — the witty one-liner enriched treatment ──
  // The backend emits receipt.caption for a discovery track; the client renders the enriched
  // caption treatment when the caption is present, else the quiet "New discovery" pill.
  describe('discovery caption (LLM one-liner — the enriched "why this discovery" treatment)', () => {
    const receiptStyle = (tree: ReactTestRenderer.ReactTestRenderer) =>
      StyleSheet.flatten(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt')[0].props.style) as any;
    const CAPTION = "A slow jam your calm didn't know it needed.";
    // The single leaf Text whose entire content is the caption string (accent-tinted one-liner).
    const captionNode = (tree: ReactTestRenderer.ReactTestRenderer) =>
      tree.root.findAll((n) => n.props.children === CAPTION)[0];

    it('Discovery + caption → the enriched treatment renders the caption (✦ + accent outline)', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', detail: 'Matched to your calm · 96 BPM', caption: CAPTION }, recordingKey: 'youtube:abc' },
        isPlaying: true,
      });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-discovery').length).toBeGreaterThan(0);
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt').length).toBeGreaterThan(0);
      const all = texts(tree.toJSON()).join(' ');
      expect(all).toContain('New discovery');
      expect(all).toContain(CAPTION);                  // the witty one-liner is the emotional payload
      expect(all).toContain('✦');                      // the SHAPE signal — colour is never alone
      expect(all).toContain('Matched to your calm');   // the de-emphasized detail line stays
      // soft colored outline in the session accent (calm/dark default), not the hairline.
      expect(receiptStyle(tree).borderColor).toBe(colors.light.emotionAccent.calm.ink);
      // the caption line itself is tinted in the session accent ink (the witty one-liner).
      expect(StyleSheet.flatten(captionNode(tree).props.style).color).toBe(colors.light.emotionAccent.calm.ink);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('a11y (detail-parity): a caption receipt is one element labelled "Why this track: New discovery. {caption} {detail}"', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', detail: 'Matched to your calm · 96 BPM', caption: CAPTION }, recordingKey: 'youtube:abc' },
        isPlaying: true,
      });
      const tree = await render();
      // A screen-reader user must hear the SAME detail a sighted user reads: the de-emphasized detail
      // <Text> renders in this branch, so the a11y label appends it too.
      const node = byLabel(tree, `Why this track: New discovery. ${CAPTION} Matched to your calm · 96 BPM`);
      expect(node).toBeTruthy();
      expect(node.props.accessible).toBe(true);
      expect(node.props.accessibilityRole).toBe('text');
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('discovery with no caption → the quiet "New discovery" pill, no ✦, no accent', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', detail: 'Matched to your calm · 96 BPM' }, recordingKey: 'youtube:xyz' },
        isPlaying: true,
      });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.testID === 'now-playing-discovery')).toHaveLength(0);
      expect(receiptStyle(tree).borderColor).toBe(colors.light.surface.hairline);
      const all = texts(tree.toJSON()).join(' ');
      expect(all).toContain('New discovery');
      expect(all).not.toContain('✦');
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('reduced motion → the reveal is an instant swap (no transform) yet the caption still renders', async () => {
      (AccessibilityInfo.isReduceMotionEnabled as jest.Mock) = jest.fn().mockResolvedValue(true);
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', caption: CAPTION }, recordingKey: 'youtube:abc' },
        isPlaying: true,
      });
      const tree = await render();
      expect(receiptStyle(tree).transform).toBeUndefined(); // no rise/translate under reduced motion
      expect(texts(tree.toJSON()).join(' ')).toContain(CAPTION); // content identical, just no motion
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('a long caption is capped to 2 lines with tail-truncation (no overflow past the treatment)', async () => {
      const LONG = 'A slow smoky late-night jam your calm did not even know it was quietly missing tonight.';
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', caption: LONG }, recordingKey: 'youtube:abc' },
        isPlaying: true,
      });
      const tree = await render();
      const node = tree.root.findAll((n) => n.props.children === LONG)[0];
      expect(node).toBeTruthy();
      expect(node.props.numberOfLines).toBe(2);          // wraps to at most two lines…
      expect(node.props.ellipsizeMode).toBe('tail');     // …then tail-truncates rather than overflowing
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    // ── L1 (defense-in-depth): render the TRIMMED caption. sanitizeReceipt already trims on the real
    // path, so this only matters for a FUTURE non-sanitized write — but the rendered leaf must never
    // carry a stray leading/trailing space that would shift the accent line. Constructed directly.
    it('L1: a caption carrying leading/trailing whitespace (bypassing sanitize) renders the TRIMMED value', async () => {
      const PADDED = '   Smooth enough to lower your heart rate.   ';
      const TRIMMED = 'Smooth enough to lower your heart rate.';
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', caption: PADDED }, recordingKey: 'youtube:abc' },
        isPlaying: true,
      });
      const tree = await render();
      expect(tree.root.findAll((n) => n.props.children === TRIMMED).length).toBeGreaterThan(0); // trimmed leaf present
      expect(tree.root.findAll((n) => n.props.children === PADDED)).toHaveLength(0);            // never the padded raw
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    // ── L2 (input-hardening): a caption with emoji / RTL script / an embedded newline / a very long
    // unbroken word renders without throwing and stays bounded (2 lines, tail-truncated).
    it('L2: an emoji / RTL / embedded-newline / long-unbroken-word caption renders bounded and never throws', async () => {
      const WILD = 'שלום 😌🎧 first\nsecond superlongunbrokenwordthatcannotwrapnicelyatallonanarrowpill';
      let tree!: ReactTestRenderer.ReactTestRenderer;
      await expect((async () => {
        nowPlayingStore.getState().set({
          track: { ...TRACK, receipt: { label: 'New discovery', caption: WILD }, recordingKey: 'youtube:abc' },
          isPlaying: true,
        });
        tree = await render();
      })()).resolves.not.toThrow();
      const node = tree.root.findAll((n) => n.props.children === WILD)[0];
      expect(node).toBeTruthy();                          // the caption leaf is present
      expect(node.props.numberOfLines).toBe(2);           // stays bounded to two lines…
      expect(node.props.ellipsizeMode).toBe('tail');      // …then tail-truncates rather than overflowing
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    // ── designer polish: the 2-line accent caption carries an EXPLICIT calm lineHeight from the type
    // tokens (footnote size × the calm `leading.normal` multiplier), not the tighter platform default.
    it('designer: the caption uses an explicit calm lineHeight sourced from the type tokens', async () => {
      nowPlayingStore.getState().set({
        track: { ...TRACK, receipt: { label: 'New discovery', caption: CAPTION }, recordingKey: 'youtube:abc' },
        isPlaying: true,
      });
      const tree = await render();
      const style = StyleSheet.flatten(captionNode(tree).props.style) as any;
      expect(style.lineHeight).toBe(typography.size.footnote * typography.leading.normal);
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });
  });

  // ── M1 (resilience): the discoveryReveal lifecycle — cancel-on-change + cleanup-on-unmount ──
  describe('discovery reveal lifecycle (M1 — cancel-on-change + no leak on unmount)', () => {
    const DISCOVERY = {
      ...TRACK,
      recordingKey: 'youtube:abc',
      receipt: { label: 'New discovery', detail: 'Matched to your calm · 96 BPM', caption: 'A slow jam your calm needed.' },
    };
    // Fake ONLY the reveal timing (duration === motion.duration.slow); the ambient aura timings keep
    // their real behavior so the aura loop is undisturbed. Handles are captured in creation order.
    function spyRevealTiming() {
      const realTiming: (...a: any[]) => any = (Animated.timing as any).bind(Animated);
      const handles: Array<{ start: jest.Mock; stop: jest.Mock; reset: jest.Mock }> = [];
      const spy = jest.spyOn(Animated, 'timing').mockImplementation((value: any, cfg: any) => {
        if (cfg && cfg.duration === motion.duration.slow) {
          const h = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() };
          handles.push(h);
          return h as any;
        }
        return realTiming(value, cfg); // aura timings keep real behavior
      });
      return { spy, handles };
    }

    it('M1(a): a discovery→discovery skip (new track.id) cancels the in-flight reveal (.stop) and starts a fresh reveal timing', async () => {
      const { spy, handles } = spyRevealTiming();
      nowPlayingStore.getState().set({ track: DISCOVERY, isPlaying: true });
      const tree = await render();
      expect(handles).toHaveLength(1);                    // reveal #1 minted on mount…
      expect(handles[0].start).toHaveBeenCalledTimes(1);  // …and started
      expect(handles[0].stop).not.toHaveBeenCalled();
      await ReactTestRenderer.act(async () => {
        nowPlayingStore.getState().set({ track: { ...DISCOVERY, id: 't-next' }, isPlaying: true });
      });
      await ReactTestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); });
      expect(handles[0].stop).toHaveBeenCalledTimes(1);   // prior reveal cancelled on change…
      expect(handles).toHaveLength(2);                    // …a fresh timing was created…
      expect(handles[1].start).toHaveBeenCalledTimes(1);  // …and started (no stacking, no stutter)
      spy.mockRestore();
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });

    it('M1(b): unmounting mid-reveal stops the animation (no leaked timer / setState-after-unmount)', async () => {
      const { spy, handles } = spyRevealTiming();
      nowPlayingStore.getState().set({ track: DISCOVERY, isPlaying: true });
      const tree = await render();
      expect(handles).toHaveLength(1);
      expect(handles[0].stop).not.toHaveBeenCalled();
      await ReactTestRenderer.act(async () => { tree.unmount(); });
      expect(handles[0].stop).toHaveBeenCalledTimes(1);   // effect cleanup tore the reveal down
      spy.mockRestore();
    });

    // The reveal opacity value bound into the enriched receipt's animated style (revealStyle.opacity).
    const revealValue = (tree: ReactTestRenderer.ReactTestRenderer) =>
      StyleSheet.flatten(tree.root.findAll((n) => n.props.testID === 'now-playing-receipt')[0].props.style).opacity as any;

    it('L1: mints a FRESH 0-value per track id (reset-before-paint) so a discovery→discovery skip never flashes the prior end-state', async () => {
      const { spy } = spyRevealTiming(); // inert reveal timing → the value never advances off 0 on its own
      nowPlayingStore.getState().set({ track: DISCOVERY, isPlaying: true });
      const tree = await render();
      const v1 = revealValue(tree);
      expect(v1.__getValue()).toBe(0);                    // painted at 0 on entry, not the prior end-state
      await ReactTestRenderer.act(async () => {
        nowPlayingStore.getState().set({ track: { ...DISCOVERY, id: 't-next' }, isPlaying: true });
      });
      await ReactTestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); });
      const v2 = revealValue(tree);
      expect(v2).not.toBe(v1);                            // a fresh value per track id (useMemo), not a shared ref
      expect(v2.__getValue()).toBe(0);                    // and the fresh value is ALREADY at 0 before paint
      spy.mockRestore();
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });
  });

  // ── L2: the connection subscribe effect must re-read live status on mount ──
  // Observed through the Up Next sheet, so pinned with the gate forced on (P3 behaviour; DEC-099).
  describe('L2: live connection status is re-synced on mount', () => {
    forceUpNextOnForP3();
    it('re-reads playerStatusStore on effect-commit so a transition after the initial render is not dropped', async () => {
      // getState() is disconnected for the useState initializer, then connected by effect-commit time —
      // the mount re-read must catch up. Old code (subscribe-only) would strand on disconnected.
      let calls = 0;
      const real = playerStatusStore.getState.bind(playerStatusStore);
      const spy = jest.spyOn(playerStatusStore, 'getState').mockImplementation(() => {
        calls += 1;
        return { ...real(), status: calls <= 1 ? 'disconnected' : 'connected' } as any;
      });
      const tree = await render(); // no track → no soft note unless we are stranded on 'disconnected'
      await ReactTestRenderer.act(async () => { byLabel(tree, 'Up next').props.onPress(); });
      await ReactTestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); });
      expect(texts(tree.toJSON()).join(' ')).not.toContain('Reconnecting'); // caught the → connected transition
      spy.mockRestore();
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    });
  });
});
