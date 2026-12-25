// The v3 root on track 1's Pebble & Glass surface: the ink field and the pebble draw behind every v3 screen, the surface
// kind follows src/design/pg/surface/screens.ts (neutral on entry, legal and lock screens), and the palette comes from the
// store's real state (the user's taps, the body word) through ScreenSurface's useMoodPalette. No heart-rate number reaches it.
import React from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { ScreenSurface } from '../../../design/pg/surface/ScreenSurface';
import { InkCanvas } from '../../../design/pg/ink/InkCanvas';
import { isNeutralScreen, placementFor, SCREENS } from '../../../design/pg/surface/screens';
import { moodPalette, neutralPalette, bodyPalette } from '../../../design/pg/color/mood';
import { usePG } from '../../../design/pg/theme/PGProvider';
import type { Screen } from '../../../state/v3/appStore';
import { PebbleRoot } from '../PebbleRoot';
import { surfaceMoodOf, surfaceScreenOf } from '../surface';

// Reduced motion: a palette change is the next frame, so the test reads where the surface lands, not a transition.
beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true); });
afterEach(() => { jest.restoreAllMocks(); });

const ALL: Screen[] = ['splash', 'onb', 'session', 'genesis', 'playing', 'archive', 'you', 'learned', 'consent', 'about',
  'connect', 'receipt', 'music', 'body', 'hcentry', 'notif', 'signin', 'email', 'age', 'blocked', 'vault', 'lock', 'applock',
  'doc', 'delpend', 'remote', 'termsno'];

describe('the surface screen of each v3 screen', () => {
  it('every store screen maps to a screen the contract places', () => {
    for (const s of ALL) expect(SCREENS).toContain(surfaceScreenOf(s));
  });

  it('entry, legal and lock screens are neutral; the board, playing, archive and body wear the mood', () => {
    for (const s of ['splash', 'onb', 'consent', 'connect', 'signin', 'email', 'age', 'blocked', 'vault', 'lock', 'applock', 'doc', 'delpend', 'about', 'notif'] as Screen[]) {
      expect([s, isNeutralScreen(surfaceScreenOf(s))]).toEqual([s, true]);
    }
    for (const s of ['session', 'genesis', 'playing', 'archive', 'body', 'you', 'learned', 'receipt', 'music'] as Screen[]) {
      expect([s, isNeutralScreen(surfaceScreenOf(s))]).toEqual([s, false]);
    }
  });

  it('a screen the contract has no placement for falls back to a neutral one, never to a mood-coloured one', () => {
    for (const s of ['hcentry', 'remote', 'termsno'] as Screen[]) expect([s, isNeutralScreen(surfaceScreenOf(s))]).toEqual([s, true]);
  });
});

describe('the surface mood from the store', () => {
  it('no tap and no body: no point and no body word', () => {
    expect(surfaceMoodOf({ screen: 'session', taps: [], bodyState: null, afterMode: false, pulseWord: null })).toEqual({ point: null, body: null, recency: 0.65 });
  });

  it('the taps mean the point (valence right, arousal up), clamped to the board', () => {
    const m = surfaceMoodOf({ screen: 'session', taps: [{ x: 0.5, y: 0.2 }, { x: 0.1, y: -0.4 }], bodyState: null, afterMode: false, pulseWord: null });
    expect(m.point?.valence).toBeCloseTo(0.3, 10);
    expect(m.point?.arousal).toBeCloseTo(-0.1, 10);
  });

  it('a body word colours the field before a tap and is fresher (0.85) while live; "and now?" (afterMode) hides it', () => {
    expect(surfaceMoodOf({ screen: 'session', taps: [], bodyState: 'brisk', afterMode: false, pulseWord: null })).toEqual({ point: null, body: 'brisk', recency: 0.85 });
    expect(surfaceMoodOf({ screen: 'session', taps: [], bodyState: 'brisk', afterMode: true, pulseWord: null }).body).toBeNull();
  });

  it('the body screen wears the reading it shows, not the board', () => {
    expect(surfaceMoodOf({ screen: 'body', taps: [], bodyState: null, afterMode: false, pulseWord: 'slowed' }).body).toBe('slowed');
    expect(surfaceMoodOf({ screen: 'body', taps: [], bodyState: 'quiet', afterMode: false, pulseWord: null }).body).toBeNull();
  });

  it('carries no heart-rate number: only a point, a body word and a recency', () => {
    const m = surfaceMoodOf({ screen: 'session', taps: [{ x: 0.2, y: 0.2 }], bodyState: 'active', afterMode: false, pulseWord: null });
    expect(Object.keys(m).sort()).toEqual(['body', 'point', 'recency']);
  });
});

describe('the v3 root draws the Pebble & Glass surface', () => {
  const canvas = (r: { root: { findByType: (t: typeof InkCanvas) => { props: Record<string, unknown> } } }) => r.root.findByType(InkCanvas).props;

  it('renders one ScreenSurface around the current screen, with the ink canvas behind it', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(r.root.findAllByType(ScreenSurface)).toHaveLength(1);
    expect(r.root.findByType(ScreenSurface).props.screen).toBe('session');
    expect(r.root.findAllByType(InkCanvas)).toHaveLength(1);
    // the board's pebble is drawn by the surface (session: radius 124 in the 390 by 844 frame)
    expect(canvas(r).pebble).not.toBeNull();
  });

  it('a mood tap changes the palette of the field; clearing the taps keeps the last mood\'s colour', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(canvas(r).mk).toBe(0);
    expect(canvas(r).palette).toEqual(neutralPalette('night'));
    await act(() => h.s().tapPlate({ x: 0.75, y: 0.25 }));
    await flush();
    expect(canvas(r).mk).toBe(1);
    expect(canvas(r).palette).toEqual(moodPalette(0.75, 0.25, 0.65, 'night'));
    await act(() => h.s().clear());
    await flush();
    // UI-1001 (LOOK-1 finding 3): this pinned mk 0, the colour draining to a clear lens. The prototype's clear keeps hasMood and
    // sets S.lastMood (:790), and moodNow reads it (:376): the colour stays on the last mood.
    expect(canvas(r).mk).toBe(1);
    expect(canvas(r).palette).toEqual(moodPalette(0.75, 0.25, 0.65, 'night'));
  });

  it('a neutral screen gets the neutral palette whatever the taps', async () => {
    const h = await harness();
    h.s().go('session');
    h.s().tapPlate({ x: 0.6, y: 0.6 }); // inside the board's circle
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(canvas(r).mk).toBe(1);
    await act(() => h.s().go('doc'));
    await flush();
    expect(r.root.findByType(ScreenSurface).props.screen).toBe('document');
    expect(canvas(r).mk).toBe(0);
  });

  it('while the export sheet is open the pebble goes clear, and its colour comes back after it (UI-1149, prototype L393: S.sheet!==\'exp\')', async () => {
    const h = await harness();
    h.s().go('session');
    h.s().tapPlate({ x: 0.6, y: 0.6 });
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(canvas(r).mk).toBe(1);
    await act(() => h.store.setState({ sheet: { kind: 'exp' } }));
    await flush();
    expect(canvas(r).mk).toBe(0);
    await act(() => h.store.setState({ sheet: { kind: 'support' } })); // any other sheet leaves the colour
    await flush();
    expect(canvas(r).mk).toBe(1);
  });

  it('the body word colours the board before a tap', async () => {
    const h = await harness({ granted: true });
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await act(() => h.store.setState({ bodyState: 'quiet' }));
    await flush();
    expect(canvas(r).mk).toBe(1);
    expect(canvas(r).palette).toEqual(bodyPalette('quiet', 'night'));
  });

  it('no screen paints the ground over the field: the ink shows through the splash and the screen frame', async () => {
    const h = await harness({ boot: false });
    const r = await h.mount(<PebbleRoot />);
    const content = () => r.root.findAll((n) => n.props.testID === 'screenSurface.content' && typeof n.type === 'string')[0];
    const grounded = () => content().findAll((n) => typeof n.type === 'string' && /^#030C15$/i.test(String(StyleSheet.flatten(n.props.style)?.backgroundColor ?? '')));
    expect(h.s().screen).toBe('splash');
    expect(grounded()).toHaveLength(0);
    await act(() => h.store.setState({ screen: 'session', ready: true }));
    await flush();
    expect(grounded()).toHaveLength(0);
  });

  it('screens and sheets no longer draw a pebble of their own (no double pebble)', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    // One canvas draws the pebble, on every screen that has one and under a sheet. (The old id 'pebble' is on no component any more.)
    for (const screen of ['session', 'archive', 'body', 'you'] as const) {
      await act(() => h.s().go(screen));
      await flush();
      expect([screen, r.root.findAllByType(InkCanvas).length]).toEqual([screen, 1]);
    }
    await act(() => h.s().go('session'));
    await act(() => h.s().openSheet({ kind: 'pick' }));
    await flush();
    expect(r.root.findAll((n) => n.props.testID === 'pick-sheet').length).toBeGreaterThan(0);
    expect(r.root.findAllByType(InkCanvas)).toHaveLength(1);
  });

  it('the surface follows the language: Hebrew right to left, English left to right', async () => {
    const h = await harness();
    const seen: string[] = [];
    function Probe() { seen.push(usePG().direction); return null; }
    await h.mount(<Probe />);
    expect(seen[seen.length - 1]).toBe('rtl');
    await act(() => h.s().setLang('en'));
    expect(seen[seen.length - 1]).toBe('ltr');
  });
});

// MB-507: on the owner's phone the Playing screen showed the board's pebble over its controls. The JS side was proved right on
// the phone (the surface's own log: playing, target r 0, glided to r 0) and the canvas was what stood still; this pins the JS
// contract with motion on, through the real store: once the glide ends, the canvas is told the placement of the screen.
describe('MB-507 with motion on, each screen ends its glide on its own placement', () => {
  const placed = (r: { root: { findByType(t: unknown): { props: { pebble?: unknown } } } }) => r.root.findByType(InkCanvas).props.pebble as { cx: number; cy: number; r: number } | null;
  it.each(['playing', 'archive', 'body', 'you', 'genesis', 'session'] as Screen[])('board, then %s', async (to) => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => h.store.setState({ screen: to }));
    await act(() => new Promise((res) => setTimeout(res, 900)));
    const want = placementFor(surfaceScreenOf(to), r.root.findByType(ScreenSurface).findByType(InkCanvas).props.width as number, r.root.findByType(ScreenSurface).findByType(InkCanvas).props.height as number);
    const got = placed(r);
    if (want.r <= 3) expect(got).toBeNull();
    else expect({ cx: Math.round(got!.cx), cy: Math.round(got!.cy), r: Math.round(got!.r) }).toEqual({ cx: Math.round(want.cx), cy: Math.round(want.cy), r: Math.round(want.r) });
  });
});
