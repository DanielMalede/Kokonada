/// <reference types="node" />
import React from 'react';
import { Dimensions } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';

// P2's page over fake ports (charter §3-§5, spec §2-§3). The real FieldView, Plate, PlateTouch, Well and CommitCTA
// render; only the UI thread, the canvas and the field effect are faked (as the lab's HeroScene test fakes them).
jest.mock('react-native-reanimated', () => {
  const { useEffect, useRef } = require('react');
  return {
    View: require('react-native').View,
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withTiming: (to: unknown) => to,
    useSharedValue: (initial: unknown) => {
      const ref = useRef(null as null | { value: unknown });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useDerivedValue: (fn: () => unknown) => ({ get value() { return fn(); } }),
    runOnJS: (fn: (...args: unknown[]) => void) => (...args: unknown[]) => fn(...args),
    useFrameCallback: () => {
      const ref = useRef({ isActive: false, callbackId: -1, setActive(a: boolean) { ref.current.isActive = a; } });
      useEffect(() => undefined, []);
      return ref.current;
    },
  };
});
jest.mock('@shopify/react-native-skia', () => require('../../../design/lab/__tests__/__fixtures__/skiaHeadless').skiaHeadless());
jest.mock('../../../design/v2/field/effect.ts', () => ({
  fieldEffect: () => ({ status: 'ready', effect: { name: 'effect' }, blueNoise: {}, blueNoiseShader: { name: 'noise' } }),
}));

import { Plate } from '../../../design/v2/components/Plate/Plate';
import { RimLabels } from '../../../design/v2/components/RimLabels/RimLabels';
import { PlateTouch } from '../../../design/v2/components/PlateTouch/PlateTouch';
import { CommitCTA } from '../../../design/v2/components/CommitCTA/CommitCTA';
import { createCopyPort } from '../../../design/v2/copy/CopyPort';
import { CopyProvider } from '../../../design/v2/copy/useCopy';
import { FieldView } from '../../../design/v2/field/FieldView';
import type { MotionPorts } from '../../../design/v2/motion/ports';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { CATALOG_EN } from '../../../i18n/catalog.en';
import { createFakeHealthState, createFakeSessionPort } from '../../../design/lab/pages/P2/fakeAdapters';
import type { PlaybackAvailability, PlaybackPort } from '../../../app/ports/playback';
import { ChromeRectsContext } from '../../P1/navigation/useChromeRects';
import { ScreenFocusContext } from '../../P1/navigation/useScreenFocus';
import { P2_COPY_SPEC, P2_NEUTRAL_KEYS } from '../copy/keys';
import { SessionPage, type SessionPagePorts } from '../SessionPage';
import { ROUTES } from '../route';

// P10 reads 'bead.latest.label' off its spec; the test build's draft port answers it for P2 too (E2E #95).
const PORT = createCopyPort({
  spec: { ...P2_COPY_SPEC, 'bead.latest.label': { class: 'N' } },
  catalogs: { en: { ...Object.fromEntries(P2_NEUTRAL_KEYS.map((k) => [k, CATALOG_EN[k]])), 'bead.latest.label': 'Latest point' } },
  mode: 'strict',
});
const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const MOTION: MotionPorts = { reduceMotion: answered(false), powerSave: answered(false) };

function fakePlayback(initial: PlaybackAvailability = 'ready') {
  let availability = initial;
  const ls = new Set<() => void>();
  const calls: string[] = [];
  const port: PlaybackPort = {
    availability: () => availability,
    nowPlaying: () => null,
    subscribe: (l) => { ls.add(l); return () => { ls.delete(l); }; },
    toggle: () => calls.push('toggle'),
    next: () => calls.push('next'),
    previous: () => calls.push('previous'),
    retryCover: () => calls.push('retryCover'),
    reconnect: () => calls.push('reconnect'),
    signIn: () => calls.push('signIn'),
    openStoreListing: () => calls.push('openStoreListing'),
    openInProvider: () => calls.push('openInProvider'),
    moreLikeThis: { available: false, request: async () => ({ kind: 'failed', reason: 'generic' }) },
  };
  return { port, calls, set(a: PlaybackAvailability) { availability = a; ls.forEach((l) => l()); } };
}

function source<T>(value: T) {
  let v = value;
  const ls = new Set<() => void>();
  return { get: () => v, subscribe: (l: () => void) => { ls.add(l); return () => { ls.delete(l); }; }, set(next: T) { v = next; ls.forEach((l) => l()); } };
}

async function mount(over: { taps?: { x: number; y: number }[]; availability?: PlaybackAvailability; grant?: 'current' | 'none' | 'unknown' } = {}) {
  const session = createFakeSessionPort({ taps: over.taps ?? [] });
  const health = createFakeHealthState({ verdict: 'closed', closedReason: 'noOptIn', reading: 'absent', grant: over.grant ?? 'none' });
  const playback = fakePlayback(over.availability ?? 'ready');
  const focus = source(true);
  let active = true;
  const lifeLs = new Set<() => void>();
  const opened: string[] = [];
  const ports: SessionPagePorts = {
    session,
    healthState: health,
    playback: playback.port,
    motion: MOTION,
    lifecycle: { active: () => active, subscribe: (l) => { lifeLs.add(l); return () => { lifeLs.delete(l); }; } },
    online: () => true,
    openIntegrations: () => opened.push('P6.integrations'),
  };
  const chrome = { get: () => null, subscribe: () => () => {} };
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <SystemInsetsContext.Provider value={{ top: 24, bottom: 24, left: 0, right: 0 } as never}>
        <DirectionProvider direction="abyss" face="dark">
          <CopyProvider port={PORT}>
            <ScreenFocusContext.Provider value={focus}>
              <ChromeRectsContext.Provider value={chrome}>
                <SessionPage ports={ports} />
              </ChromeRectsContext.Provider>
            </ScreenFocusContext.Provider>
          </CopyProvider>
        </DirectionProvider>
      </SystemInsetsContext.Provider>,
    );
  });
  const byId = (id: string) => r.root.findAll((n) => n.props.testID === id);
  const texts = () => r.root.findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string').map((n) => n.props.children as string);
  const field = () => r.root.findByType(FieldView).props;
  return {
    r, session, health, playback, focus, opened, byId, texts, field,
    setActive(a: boolean) { active = a; act(() => { lifeLs.forEach((l) => l()); }); },
  };
}

// The first mount transforms the whole field graph; under a loaded machine that can pass jest's 5 s default.
jest.setTimeout(30_000);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('SessionPage', () => {
  it('at open: the field, the plate and the held AI line, and nothing else (DEC-032)', async () => {
    const p = await mount();
    expect(p.byId('hero.aiLine').length).toBeGreaterThan(0);
    expect(p.byId('hero.aiLine.held').length).toBeGreaterThan(0);
    expect(p.r.root.findAllByType(CommitCTA)).toHaveLength(0);
    expect(p.byId('hero.options')).toHaveLength(0);
    const f = p.field();
    expect(f.stress).toBe(0);
    expect(f.confidence).toBeNull();
    expect(f.genesis).toBe(false);
    expect(f.active).toBe(true);
    expect(f.quietPresence).toHaveLength(6);
    expect(f.layout.quietRects).toHaveLength(6);
  });

  it('blur and the background stop the field explicitly (RA-59)', async () => {
    const p = await mount();
    act(() => p.focus.set(false));
    expect(p.field().active).toBe(false);
    act(() => p.focus.set(true));
    p.setActive(false);
    expect(p.field().active).toBe(false);
  });

  it('with points: the CTA and Options; a press commits exactly once through SessionPort', async () => {
    const p = await mount({ taps: [{ x: 0.5, y: 0.5 }] });
    const cta = p.r.root.findByType(CommitCTA);
    expect(cta.props.label).toBe('Tune the music');
    expect(p.byId('hero.options').length).toBeGreaterThan(0);
    await act(async () => { cta.props.onCommit(); });
    expect(p.session.wire.map((w) => w.event)).toEqual(['emotion_update', 'request_playlist']);
    expect(p.r.root.findByType(CommitCTA).props.busy).toBe(true);
    expect(p.field().genesis).toBe(true);
  });

  it('the Genesis line arrives after the progress delay, then a failure line from a closed key', async () => {
    const p = await mount({ taps: [{ x: 0.5, y: 0.5 }] });
    act(() => p.session.setGeneration({ phase: 'pending', progress: null }));
    expect(p.texts()).not.toContain('Tuning to this moment…');
    act(() => { jest.advanceTimersByTime(400); });
    expect(p.texts()).toContain('Tuning to this moment…');
    act(() => p.session.setGeneration({ phase: 'failed', failure: { source: 'client', kind: 'abandoned' } }));
    expect(p.texts()).toContain('The music took too long. Try again.');
    expect(p.byId('hero.failure').length).toBeGreaterThan(0);
    act(() => p.session.place({ x: -0.5, y: 0.5 }));
    expect(p.texts()).not.toContain('The music took too long. Try again.');
  });

  it('noProvider with points: the provider notice, its one action going to Connections (RA-57)', async () => {
    const p = await mount({ taps: [{ x: 0.5, y: 0.5 }], availability: 'noProvider' });
    expect(p.r.root.findAllByType(CommitCTA)).toHaveLength(0);
    expect(p.byId('hero.notice.provider').length).toBeGreaterThan(0);
    expect(p.texts()).toContain('No music service is connected.');
    const action = p.r.root.findAll((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && String(n.props.testID ?? '').startsWith('hero.notice.provider'));
    act(() => action[0].props.onPress());
    expect(p.opened).toEqual(['P6.integrations']);
  });

  it('notInstalled: the store action is a link-back (underlined link role, link-out glyph, 48 dp), the playback port\'s, in the locked label (B2 designer)', async () => {
    const p = await mount({ taps: [{ x: 0.5, y: 0.5 }], availability: 'notInstalled' });
    const link = p.byId('hero.notice.provider.linkBack').find((n) => n.props.accessibilityRole === 'link' && typeof n.props.onPress === 'function');
    expect(link).toBeDefined();
    expect(link!.props.accessibilityLabel).toBe('GET SPOTIFY FREE');
    expect(link!.props.style[1].minHeight).toBeGreaterThanOrEqual(48);
    expect(p.byId('hero.notice.provider.linkBack.glyph').length).toBeGreaterThan(0);
    expect(p.r.root.findAll((n) => n.props.accessibilityRole === 'button' && String(n.props.testID ?? '').startsWith('hero.notice.provider'))).toHaveLength(0);
    act(() => link!.props.onPress());
    expect(p.playback.calls).toEqual(['openStoreListing']);
  });

  it('Options: activities always; no note row without a current grant (OD-10)', async () => {
    const p = await mount({ taps: [{ x: 0.5, y: 0.5 }] });
    act(() => p.r.root.findAll((n) => n.props.testID === 'hero.options' && typeof n.props.onPress === 'function')[0].props.onPress());
    expect(p.texts()).toContain('What you\'re doing');
    expect(p.texts()).toContain('Winding down');
    expect(p.byId('p2.options.note')).toHaveLength(0);
  });

  it('Options with a current grant shows the note row', async () => {
    const p = await mount({ taps: [{ x: 0.5, y: 0.5 }], grant: 'current' });
    act(() => p.r.root.findAll((n) => n.props.testID === 'hero.options' && typeof n.props.onPress === 'function')[0].props.onPress());
    expect(p.byId('p2.options.note').length).toBeGreaterThan(0);
  });

  it('the latest point node is labelled (E2E #95: it was empty on P2, P10 labels it)', async () => {
    const p = await mount({ taps: [{ x: 0.5, y: 0.5 }] });
    const node = p.byId('hero.plate.bead.latest.a11y').find((n) => typeof n.type === 'string');
    expect(node?.props.accessibilityLabel).toBe('Latest point');
  });

  describe('large type (B2 designer 078/088)', () => {
    const setScale = (fontScale: number) => Dimensions.set({ window: { width: 360, height: 800, scale: 3, fontScale }, screen: { width: 360, height: 800, scale: 3, fontScale } });
    afterEach(() => { act(() => setScale(1)); });

    it('the field, the plate and the rim take the real font scale, not 1', async () => {
      setScale(2);
      const p = await mount({ taps: [{ x: 0.5, y: 0.5 }] });
      expect(p.field().layout.fontScale).toBe(2);
      expect(p.r.root.findByType(Plate).props.fontScale).toBe(2);
      expect(p.r.root.findByType(RimLabels).props.fontScale).toBe(2);
    });

    it('at 1.0 they still take 1', async () => {
      setScale(1);
      const p = await mount();
      expect(p.field().layout.fontScale).toBe(1);
      expect(p.r.root.findByType(Plate).props.fontScale).toBe(1);
    });

    it('the AI line scrolls inside a ceiling, and the quiet rect is its laid-out height', async () => {
      setScale(2);
      const p = await mount({ taps: [{ x: 0.5, y: 0.5 }] });
      const scroll = p.byId('hero.aiLine.scroll').find((n) => typeof (n.props.style as { maxHeight?: number } | undefined)?.maxHeight === 'number');
      const ceiling = (scroll!.props.style as { maxHeight: number }).maxHeight;
      expect(ceiling).toBeGreaterThanOrEqual(80);
      const before = p.field().layout.quietRects[1].height;
      act(() => { p.byId('hero.aiLine.box').find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 312, height: ceiling - 4 } } }); });
      expect(p.field().layout.quietRects[1].height).toBe(ceiling - 4);
      expect(p.field().layout.quietRects[1].height).not.toBe(before);
      act(() => { p.byId('hero.aiLine.box').find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 312, height: ceiling + 500 } } }); });
      expect(p.field().layout.quietRects[1].height).toBe(ceiling);
    });
  });

  describe('a swipe over the plate is no tap (shared PlateTouch places a drag at its release; P10 E2E #87)', () => {
    const at = (x: number, y: number) => ({ nativeEvent: { pageX: x, pageY: y } });
    const watcher = (p: Awaited<ReturnType<typeof mount>>) => p.byId('p2.plateBox').flatMap((n) => n.findAll((m) => typeof m.props.onStartShouldSetResponderCapture === 'function'))[0];
    const place = (p: Awaited<ReturnType<typeof mount>>) => act(() => p.r.root.findByType(PlateTouch).props.onPlace({ x: 0.2, y: 0.2 }));

    it('a touch that stays inside the slop places, and the watcher never takes the touch', async () => {
      const p = await mount();
      const w = watcher(p);
      expect(w.props.onStartShouldSetResponderCapture(at(100, 100))).toBe(false);
      expect(w.props.onMoveShouldSetResponderCapture(at(103, 104))).toBe(false);
      place(p);
      expect(p.session.taps()).toHaveLength(1);
    });

    it('a touch that travelled past the slop places nothing; the next touch places again', async () => {
      const p = await mount();
      const w = watcher(p);
      w.props.onStartShouldSetResponderCapture(at(100, 300));
      expect(w.props.onMoveShouldSetResponderCapture(at(100, 200))).toBe(false);
      place(p);
      expect(p.session.taps()).toHaveLength(0);
      w.props.onStartShouldSetResponderCapture(at(100, 300));
      place(p);
      expect(p.session.taps()).toHaveLength(1);
    });
  });

  it('the Well grows with the label at large type: its box has a minHeight, never a fixed height (P10 lane finding)', async () => {
    const p = await mount({ taps: [{ x: 0.5, y: 0.5 }] });
    const style = p.byId('hero.well').find((n) => typeof n.type === 'string')!.props.style as Array<Record<string, unknown>>;
    const flat = Object.assign({}, ...style);
    expect(flat.minHeight).toBeGreaterThan(0);
    expect(flat.height).toBeUndefined();
  });

  it('declares its route: P2.session, a field tab, with its regulated keys derived', () => {
    expect(ROUTES).toHaveLength(1);
    expect(ROUTES[0]).toMatchObject({ name: 'P2.session', group: 'tabs', tab: 'session', field: true });
    expect(ROUTES[0].regulatedKeys).toContain('legal.aiDisclosure.short');
    expect(ROUTES[0].regulatedKeys).not.toContain('session.commit');
  });
});
