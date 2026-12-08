import React from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { ErrorState, type ErrorStateProps } from '../ErrorState.tsx';

// ErrorState (F10 group E; P1 §3 pageError.tab / .modal / .pushed / rootError, §4, §6): a page that could not draw.
//
//   · The notice glyph (icon.m 24, text.secondary), 16, then the title in ui.title, centred, a header that takes TalkBack's
//     focus when it mounts. Actions at the bottom: "Try again" (ink) always, and "Close" (text) on a modal or pushed page.
//   · Catalog copy only: its words are the caller's, and it has no prop for an error or its message (RA-24, QA-121).
//   · It fades in over motion.respond, or 150 ms at the still tier. Ink only: no state colour, no alert role.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: ErrorStateProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <ErrorState {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'errorState';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const press = (sub: string) => act(() => r.root.find((n) => !isHost(n) && n.props.testID === `${id}${sub}` && typeof n.props.onPress === 'function').props.onPress());
  return { r, byId, all, press, unmount: () => act(() => r.unmount()) };
}

const TAB: ErrorStateProps = { title: 'TITLE', retry: { label: 'RETRY', onPress: () => undefined }, script: 'latin', tier: 'full' };

afterEach(() => jest.restoreAllMocks());

describe('ErrorState', () => {
  it.each(['dark', 'light'] as const)('%s: the glyph at icon.m in text.secondary, 16, then the title in ui.title, centred, a header', (face) => {
    const view = mount(TAB, face);
    expect(flat(view.byId('.glyph.icon'))).toMatchObject({ width: BASE.icon.m, height: BASE.icon.m });
    expect(flat(view.byId('.glyph.icon.part.0')).borderColor).toBe(T.color[face].text.secondary.hex);
    const title = view.byId('.title');
    expect(title.props.children).toBe('TITLE');
    expect(title.props.accessibilityRole).toBe('header');
    expect(flat(title)).toMatchObject({ textAlign: 'center', fontSize: BASE.type.ui.title.latin.size, color: T.color[face].text.primary.hex });
    expect(flat(view.byId('.titleBox')).marginTop).toBe(BASE.spacing['5']);
    view.unmount();
  });

  it('TalkBack’s focus moves to the title once, when it mounts (P1 §6)', () => {
    // The preset's AccessibilityInfo.sendAccessibilityEvent is already a jest.fn (QA-112: never spyOn a preset mock), so
    // read its calls, cleared of the earlier tests' first.
    const send = AccessibilityInfo.sendAccessibilityEvent as unknown as jest.Mock;
    send.mockClear();
    const view = mount(TAB);
    expect(send.mock.calls.map((c) => c[1])).toEqual(['focus']);
    view.unmount();
  });

  it('a tab’s error: Try again only, an ink Button at the bottom that calls the caller', () => {
    const onPress = jest.fn();
    const view = mount({ ...TAB, retry: { label: 'RETRY', onPress } });
    expect(view.byId('.retry.label').props.children).toBe('RETRY');
    expect(flat(view.byId('.retry')).backgroundColor).toBe(T.color.dark.text.primary.hex);
    expect(view.all('.close')).toEqual([]);
    view.press('.retry');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('a modal or pushed page’s: Try again (ink), then Close (a text Button), each calling its own handler', () => {
    const retry = jest.fn();
    const close = jest.fn();
    const view = mount({ ...TAB, retry: { label: 'RETRY', onPress: retry }, close: { label: 'CLOSE', onPress: close } });
    expect(view.byId('.close.label').props.children).toBe('CLOSE');
    expect(flat(view.byId('.close')).backgroundColor).toBeUndefined();
    view.press('.close');
    expect([retry.mock.calls.length, close.mock.calls.length]).toEqual([0, 1]);
    view.unmount();
  });

  it('ruling 4 (UI-412): Try again 56, then spacing.3, then Close 56, a text Button at its own width (P1 §6 Targets: "error buttons 56")', () => {
    const view = mount({ ...TAB, close: { label: 'CLOSE', onPress: () => undefined } });
    expect([flat(view.byId('.retry')).minHeight, flat(view.byId('.close')).minHeight]).toEqual([56, 56]);
    expect(flat(view.byId('.close'))).toMatchObject({ minHeight: BASE.cta.height, alignSelf: 'flex-start' });
    expect(flat(view.byId('.actions')).rowGap).toBe(BASE.spacing['3']);
    view.unmount();
  });

  it('it fills the content: the message centred in the space, the actions at the bottom, inside the gutter', () => {
    const view = mount(TAB);
    expect(flat(view.byId(''))).toMatchObject({ flex: 1, paddingHorizontal: T.layout.gutter });
    expect(flat(view.byId('.message'))).toMatchObject({ flex: 1, justifyContent: 'center', alignItems: 'center' });
    expect(flat(view.byId('.actions')).rowGap).toBe(BASE.spacing['3']);
    view.unmount();
  });

  it.each([
    ['full', BASE.motion.respond.duration],
    ['still', BASE.motion.fadeReduced.duration],
  ] as const)('at the %s tier it fades in over %d ms', (tier, duration) => {
    const timing = jest.spyOn(Animated, 'timing');
    const view = mount({ ...TAB, tier });
    expect(timing.mock.calls.map((c) => [(c[1] as { toValue: number }).toValue, (c[1] as { duration: number }).duration])).toEqual([[1, duration]]);
    view.unmount();
  });

  it('no alert role and no live region anywhere in it', () => {
    const view = mount({ ...TAB, close: { label: 'CLOSE', onPress: () => undefined } });
    const roles = view.r.root.findAll((n) => isHost(n)).map((n) => [n.props.accessibilityRole, n.props.accessibilityLiveRegion]);
    expect(roles.filter(([role, live]) => role === 'alert' || live !== undefined)).toEqual([]);
    view.unmount();
  });
});

// UI-new3 (the designer's G8 round 1 of #345, H07): Close is centred under the centred stack, through the text Button's own
// align, since a parent's alignItems never moves a child that sets its own alignSelf.
describe('ErrorState: Close is centred (UI-new3)', () => {
  it('passes align center to the text Button', () => {
    const view = mount({ ...TAB, close: { label: 'CLOSE', onPress: () => undefined } });
    const close = view.r.root.find((n) => !isHost(n) && n.props.testID === 'errorState.close' && n.props.variant === 'text');
    expect(close.props.align).toBe('center');
    expect(flat(view.byId('.close.box')).alignSelf).toBe('center');
    view.unmount();
  });
});
