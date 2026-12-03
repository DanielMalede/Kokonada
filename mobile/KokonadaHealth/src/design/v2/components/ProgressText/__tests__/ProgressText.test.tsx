import React from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { ProgressText, type ProgressTextProps } from '../ProgressText.tsx';

// ProgressText (F10 group E): the words that stand for a wait, never a spinner (R5). From mount its line is reserved at
// opacity 0 and hidden from TalkBack, so nothing jumps when it shows (UI-432); for feedback.progressDelay (400 ms) a quick
// answer draws and says nothing (P1 §1 boot.ending; P11 busy: "after 400 ms, never before"); then the caller's words in
// ui.body, text.secondary, fade in over motion.respond (motion.fadeReduced at the still tier, P1 §4) and are announced
// politely once. Centred by default (boot.ending), or at the start (P11's status slot). The inline mode (the banner, the
// designer's 1k) has no delay, no fade and no announcement: its host's entry fade carries the words, the page speaks.

jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const RNView = require('react-native').View;
  const timings: Array<{ toValue: number; config: { duration: number } }> = [];
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    useSharedValue: (initial: number) => {
      const ref = useRef(null as null | { value: number });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useAnimatedStyle: (updater: () => Record<string, unknown>) => {
      const live = {};
      for (const key of Object.keys(updater())) Object.defineProperty(live, key, { enumerable: true, get: () => updater()[key] });
      return live;
    },
    withTiming: (toValue: number, config: { duration: number }) => {
      timings.push({ toValue, config });
      return toValue;
    },
    Easing: { bezier: () => (t: number) => t },
    __timings: timings,
  };
});
const timings = (): Array<{ toValue: number; config: { duration: number } }> => jest.requireMock('react-native-reanimated').__timings;

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const announce = AccessibilityInfo.announceForAccessibility as unknown as jest.Mock;

function mount(props: ProgressTextProps, face: Face = 'dark') {
  const tree = (p: ProgressTextProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <ProgressText {...p} />
    </DirectionProvider>
  );
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const all = (id: string) => r.root.findAll((n) => isHost(n) && n.props.testID === id);
  const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));
  return { r, all, advance, update: (p: ProgressTextProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

beforeEach(() => {
  jest.useFakeTimers();
  timings().splice(0);
  announce.mockClear();
});
afterEach(() => jest.useRealTimers());

describe('ProgressText', () => {
  it('UI-432: from mount the line is reserved at opacity 0 and hidden from TalkBack, saying nothing until feedback.progressDelay; then shown and spoken once', () => {
    const view = mount({ label: 'Signing in…', script: 'latin', tier: 'full' });
    const fade = () => view.all('progressText.fade')[0];
    const hidden = () => [flat(fade()).opacity, fade().props.importantForAccessibility, fade().props.accessibilityElementsHidden];
    expect(view.all('progressText')[0].props.children).toBe('Signing in…');
    expect(hidden()).toEqual([0, 'no-hide-descendants', true]);
    view.advance(BASE.feedback.progressDelay - 1);
    expect([hidden(), announce.mock.calls.length]).toEqual([[0, 'no-hide-descendants', true], 0]);
    view.advance(1);
    expect(hidden()).toEqual([1, 'auto', false]);
    expect(announce.mock.calls).toEqual([['Signing in…']]);
    view.advance(BASE.feedback.progressDelay * 10);
    expect(announce).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('a wait that ends before the delay draws nothing and says nothing (unmounted in time)', () => {
    const view = mount({ label: 'Signing in…', script: 'latin', tier: 'full' });
    view.advance(BASE.feedback.progressDelay / 2);
    view.unmount();
    act(() => jest.advanceTimersByTime(BASE.feedback.progressDelay));
    expect(announce).not.toHaveBeenCalled();
  });

  it.each(['dark', 'light'] as const)('%s: ui.body in its own file, text.secondary, centred by default or at the start, never capped', (face) => {
    for (const [align, want] of [[undefined, 'center'], ['start', 'left']] as const) {
      const view = mount({ label: 'מתחברים…', script: 'hebrew', tier: 'full', align }, face);
      view.advance(BASE.feedback.progressDelay);
      const [text] = view.all('progressText');
      const t = BASE.type.ui.body.hebrew;
      expect(flat(text)).toMatchObject({ ...fontFace(BASE.type.face.ui, t.weight), fontSize: t.size, lineHeight: t.lineHeight, color: T.color[face].text.secondary.hex, textAlign: want });
      expect([text.props.numberOfLines, text.props.adjustsFontSizeToFit]).toEqual([undefined, undefined]);
      view.unmount();
    }
  });

  it('fades in over motion.respond, or motion.fadeReduced at the still tier', () => {
    for (const [tier, duration] of [['full', BASE.motion.respond.duration], ['low', BASE.motion.respond.duration], ['still', BASE.motion.fadeReduced.duration]] as const) {
      timings().splice(0);
      const view = mount({ label: 'Signing in…', script: 'latin', tier });
      expect([timings(), flat(view.all('progressText.fade')[0]).opacity]).toEqual([[], 0]);
      view.advance(BASE.feedback.progressDelay);
      expect([tier, timings().map((t) => [t.toValue, t.config.duration])]).toEqual([tier, [[1, duration]]]);
      expect(flat(view.all('progressText.fade')[0]).opacity).toBe(1);
      view.unmount();
    }
  });

  it('new words while shown are shown and spoken once; it is never a spinner and never the alert role', () => {
    const view = mount({ label: 'Reconnecting…', script: 'latin', tier: 'full' });
    view.advance(BASE.feedback.progressDelay);
    view.update({ label: 'Still trying…', script: 'latin', tier: 'full' });
    expect(view.all('progressText')[0].props.children).toBe('Still trying…');
    expect(announce.mock.calls).toEqual([['Reconnecting…'], ['Still trying…']]);
    for (const n of view.r.root.findAll(isHost)) {
      expect(['ActivityIndicator', 'RefreshControl']).not.toContain(String(n.type));
      expect([n.props.accessibilityRole, n.props.accessibilityLiveRegion]).toEqual([undefined, undefined]);
    }
    view.unmount();
  });

  it.each(['full', 'still'] as const)('inline (1k, %s): shown from the first frame at full opacity, never faded, never announced, even as its words change', (tier) => {
    const view = mount({ label: 'Reconnecting…', script: 'latin', tier, align: 'start', inline: true });
    const fade = () => view.all('progressText.fade')[0];
    expect([flat(fade()).opacity, fade().props.importantForAccessibility, fade().props.accessibilityElementsHidden]).toEqual([1, 'auto', false]);
    expect(view.all('progressText')[0].props.children).toBe('Reconnecting…');
    view.advance(BASE.feedback.progressDelay * 10);
    view.update({ label: 'Still trying…', script: 'latin', tier, align: 'start', inline: true });
    view.advance(BASE.feedback.progressDelay * 10);
    expect(view.all('progressText')[0].props.children).toBe('Still trying…');
    expect([timings(), announce.mock.calls]).toEqual([[], []]);
    view.unmount();
  });
});
