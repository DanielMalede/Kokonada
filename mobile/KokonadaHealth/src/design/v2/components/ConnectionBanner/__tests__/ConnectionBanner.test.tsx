import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { ConnectionBanner, type ConnectionBannerProps } from '../ConnectionBanner.tsx';

// ConnectionBanner (F10 group E; P1 §2 notice slot, §3 down / reconnecting / backOnline, §6): the connection's notice.
//
//   · In the notice slot, as wide as the column, at least row.min (56) tall, ink only (DSN-020): notice.surface in its
//     notice.border keyline at notice.radius, padded by notice.padding. Never a state colour, an alert role or a live
//     region: the page's Announcer speaks each transition (P1 §6).
//   · down: the notice glyph (icon.s, text.secondary) at the start, the title and body, and "Try again", a button of at
//     least 48 at the end (P1 §3; RTL puts the glyph on the right and the action on the left by mirroring).
//   · reconnecting: ProgressText at the start, no action. backOnline: the caller's words, no action.
//   · Presentational: the hold, the caps and which state shows are the page's (connectionDisplay.ts).

// ProgressText fades through reanimated; the shared setup's mock has no Easing, so this file carries ProgressText's own
// minimal one (a shared value, a live style, and a timing that lands at once).
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const RNView = require('react-native').View;
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    useSharedValue: (initial: number) => {
      const ref = useRef(null as null | { value: number });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
    withTiming: (toValue: number) => toValue,
    Easing: { bezier: () => (t: number) => t },
  };
});

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const { fontScale } = Dimensions.get('window');

function mount(props: ConnectionBannerProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <ConnectionBanner {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'connectionBanner';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const press = (sub: string) => act(() => r.root.find((n) => !isHost(n) && n.props.testID === `${id}${sub}` && typeof n.props.onPress === 'function').props.onPress());
  return { r, byId, all, press, unmount: () => act(() => r.unmount()) };
}

const DOWN = (onPress = () => undefined): ConnectionBannerProps => ({ state: 'down', title: 'TITLE', body: 'BODY', retry: { label: 'RETRY', onPress }, script: 'latin', tier: 'full' });

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('ConnectionBanner', () => {
  it.each(['dark', 'light'] as const)('%s: ink only, in the notice tokens, at least row.min tall, as wide as the column', (face) => {
    const view = mount(DOWN(), face);
    expect(flat(view.byId(''))).toMatchObject({
      alignSelf: 'stretch',
      minHeight: BASE.row.min,
      backgroundColor: T.color[face].notice.surface.hex,
      borderColor: T.color[face].notice.border.hex,
      borderWidth: T.notice.border,
      borderRadius: T.notice.radius,
      paddingHorizontal: T.notice.padding.horizontal,
      paddingVertical: T.notice.padding.vertical,
    });
    view.unmount();
  });

  it('down: the glyph at icon.s aligned to the first line, the title and body, and Try again at the end', () => {
    const onPress = jest.fn();
    const view = mount(DOWN(onPress));
    expect(flat(view.byId('.glyph.icon'))).toMatchObject({ width: BASE.icon.s, height: BASE.icon.s });
    expect(flat(view.byId('.glyph')).marginTop).toBe(Math.max(0, (BASE.type.ui.body.latin.lineHeight * fontScale - BASE.icon.s) / 2));
    expect([view.byId('.title').props.children, view.byId('.body').props.children]).toEqual(['TITLE', 'BODY']);
    expect(flat(view.byId('.title')).color).toBe(T.color.dark.text.primary.hex);
    expect(view.byId('.retry').props.accessibilityRole).toBe('button');
    expect(flat(view.byId('.retry')).minHeight).toBe(BASE.target.min);
    expect(flat(view.byId('.row')).flexDirection).toBe('row');
    view.press('.retry');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('reconnecting: ProgressText at the start, with no glyph and no action', () => {
    jest.useFakeTimers();
    const view = mount({ state: 'reconnecting', label: 'RECONNECTING', script: 'latin', tier: 'still' });
    act(() => jest.advanceTimersByTime(BASE.feedback.progressDelay));
    const words = view.byId('.progress');
    expect([words.props.children, flat(words).textAlign]).toEqual(['RECONNECTING', 'left']);
    expect([view.all('.glyph'), view.all('.retry')]).toEqual([[], []]);
    view.unmount();
  });

  it('backOnline: the caller’s words only, no action', () => {
    const view = mount({ state: 'backOnline', label: 'BACK', script: 'hebrew', tier: 'full' });
    expect(view.byId('.title').props.children).toBe('BACK');
    expect([view.all('.retry'), view.all('.body')]).toEqual([[], []]);
    view.unmount();
  });

  it('never an alert role or a live region, in any state', () => {
    for (const props of [DOWN(), { state: 'backOnline', label: 'BACK', script: 'latin', tier: 'full' } as const]) {
      const view = mount(props);
      const found = view.r.root.findAll((n) => isHost(n) && (n.props.accessibilityRole === 'alert' || n.props.accessibilityLiveRegion !== undefined));
      expect(found).toEqual([]);
      view.unmount();
    }
  });
});
