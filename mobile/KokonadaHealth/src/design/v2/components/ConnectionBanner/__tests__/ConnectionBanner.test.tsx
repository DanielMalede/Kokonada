import React from 'react';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { ConnectionBanner, type ConnectionBannerProps } from '../ConnectionBanner.tsx';

// ConnectionBanner (F10 group E; P1 §2 notice slot, §3 down / reconnecting / backOnline, §6): the connection's notice.
//
//   · In the notice slot, as wide as the column, at least row.min (56) tall, ink only (DSN-020): notice.surface in its
//     notice.border keyline at notice.radius, padded by notice.padding. Never a state colour, an alert role or a live
//     region: the page's Announcer speaks each transition (P1 §6).
//   · down: InlineNotice's anatomy at every font scale (the designer's 1b): the notice glyph (icon.s, text.secondary),
//     notice.iconGap, the text column (title, then body), then spacing.3 and an action row under the text with "Try
//     again", a button of at least 48, at its end (P1 §3; RTL puts the glyph on the right and the action on the left).
//   · reconnecting: ProgressText inline at the start (1k: no delay, fade or announcement of its own), no action.
//     backOnline: the caller's words, no action.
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
      paddingTop: T.notice.padding.vertical, // RA-9: the bottom is the down state's own (the UI-new11 block)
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

  it.each([1, 1.5, 2])('down at font %s (1b): InlineNotice’s anatomy, never the action beside the words: glyph, notice.iconGap, the text column, then spacing.3 and an action row with Try again at its end', (scale) => {
    const window = Dimensions.get('window');
    jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, fontScale: scale });
    const view = mount({ ...DOWN(), script: 'hebrew' });
    // The nearest host nodes under a node: a composite child (StatusMark, Text, Button) stands for the host it renders.
    const hosts = (n: Node): Node[] => (n.children as Node[]).filter((c) => typeof c !== 'string').flatMap((c) => (isHost(c) ? [c] : hosts(c)));
    const kids = (sub: string) => hosts(view.byId(sub)).map((k) => k.props.testID);
    expect(kids('.row')).toEqual(['connectionBanner.glyph', 'connectionBanner.column']);
    expect(flat(view.byId('.column'))).toMatchObject({ flex: 1, marginStart: T.notice.iconGap });
    expect(kids('.column')).toEqual(['connectionBanner.title', 'connectionBanner.body', 'connectionBanner.actions']);
    expect(flat(view.byId('.actions'))).toMatchObject({ marginTop: BASE.spacing['3'], flexDirection: 'row', justifyContent: 'flex-end' });
    expect(view.byId('.actions').findAll((n) => isHost(n) && n.props.testID === 'connectionBanner.retry')).toHaveLength(1);
    expect(flat(view.byId('.glyph')).marginTop).toBe(Math.max(0, (BASE.type.ui.body.hebrew.lineHeight * scale - BASE.icon.s) / 2));
    view.unmount();
  });

  it('reconnecting (1k): ProgressText inline at the start, its words on the first frame, with no delay, no fade and no announcement of its own; no glyph and no action', () => {
    jest.useFakeTimers();
    const announce = AccessibilityInfo.announceForAccessibility as unknown as jest.Mock;
    announce.mockClear();
    const view = mount({ state: 'reconnecting', label: 'RECONNECTING', script: 'latin', tier: 'full' });
    const words = view.byId('.progress');
    expect([words.props.children, flat(words).textAlign]).toEqual(['RECONNECTING', 'left']);
    expect(flat(view.byId('.progress.fade')).opacity).toBe(1);
    act(() => jest.advanceTimersByTime(BASE.feedback.progressDelay * 10));
    expect(announce).not.toHaveBeenCalled();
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
    const states: ConnectionBannerProps[] = [
      DOWN(),
      { state: 'reconnecting', label: 'RECONNECTING', script: 'latin', tier: 'full' },
      { state: 'backOnline', label: 'BACK', script: 'latin', tier: 'full' },
    ];
    for (const props of states) {
      const view = mount(props);
      const found = view.r.root.findAll((n) => isHost(n) && (n.props.accessibilityRole === 'alert' || n.props.accessibilityLiveRegion !== undefined));
      expect(found).toEqual([]);
      view.unmount();
    }
  });
});

// UI-new11 (the designer's G8 round 1 of #345, H05): the down state's Try-again target is target.min tall while its label's
// line is shorter, so the space under the glyphs was about 14 dp more than the padding above. RA-9 (#345's delta audit at
// f3b3705): the slack is taken from the box's own bottom padding, never by a negative margin on a child, so the 48 dp
// target stays inside its row, its column and the banner (where Android delivers a touch).
describe('ConnectionBanner: the down state balanced, its target inside its parents (UI-new11, RA-9)', () => {
  it.each(['latin', 'hebrew'] as const)('%s: the box\'s bottom padding is max(0, padding.vertical - slack/2), and no child has a margin below', (script) => {
    const view = mount({ ...DOWN(), script });
    const slack = Math.max(0, BASE.target.min - BASE.type.ui.label[script].lineHeight * fontScale);
    const pad = DIRECTIONS.abyss.notice.padding.vertical;
    expect(flat(view.byId('')).paddingBottom).toBe(Math.max(0, pad - slack / 2));
    expect(flat(view.byId('')).paddingTop).toBe(pad);
    expect(flat(view.byId('.actions')).marginBottom ?? 0).toBe(0);
    view.unmount();
  });
  it('the words states keep the symmetric padding', () => {
    const view = mount({ state: 'backOnline', label: 'BACK', script: 'latin', tier: 'full' });
    const pad = DIRECTIONS.abyss.notice.padding.vertical;
    expect([flat(view.byId('')).paddingTop, flat(view.byId('')).paddingBottom]).toEqual([pad, pad]);
    view.unmount();
  });
});
