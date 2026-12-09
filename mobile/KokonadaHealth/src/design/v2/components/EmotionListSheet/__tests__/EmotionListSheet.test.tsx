import React from 'react';
import { AccessibilityInfo, Modal, ScrollView, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { EmotionListSheet, type EmotionListItem, type EmotionListSheetProps } from '../EmotionListSheet.tsx';

// EmotionListSheet (F10 group A; P10 §1 "The list", §2 List, §5, §7; DEC-195 FY-6; RA-128, RA-153): the list of every place
// on the plate, the only path PlateEntry opens, in a Sheet.
//
//   · The title (list.title) is a header that takes TalkBack's focus when the sheet opens; then one row per place, each a
//     button of at least row.min (56) in ui.body, text.primary, named by its label; then Close (list.close), a text Button.
//   · A row hands its point to the caller's onPlace, the same callback and cap a tap uses (RA-128); nothing is sent or
//     kept here. Close and back call onClose; back closes the sheet before anything else (RA-153).
//   · Every word and every point is the caller's (P2's list.* keys).

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

const ITEMS: readonly EmotionListItem[] = [
  { key: 'a', label: 'ITEM-A', point: { x: 0.5, y: 0.5 } },
  { key: 'b', label: 'ITEM-B', point: { x: -0.5, y: -0.25 } },
];

function mount(props: EmotionListSheetProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <EmotionListSheet {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'emotionList';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const press = (sub: string) => act(() => r.root.find((n) => !isHost(n) && n.props.testID === `${id}${sub}` && typeof n.props.onPress === 'function').props.onPress());
  return { r, byId, press, unmount: () => act(() => r.unmount()) };
}

const OPEN = (over: Partial<EmotionListSheetProps> = {}): EmotionListSheetProps => ({
  visible: true,
  title: 'LIST-TITLE',
  closeLabel: 'LIST-CLOSE',
  items: ITEMS,
  onPlace: () => undefined,
  onClose: () => undefined,
  script: 'latin',
  tier: 'full',
  ...over,
});

afterEach(() => jest.restoreAllMocks());

describe('EmotionListSheet', () => {
  it('the title is a header that takes TalkBack’s focus when it opens', () => {
    // The preset's AccessibilityInfo.sendAccessibilityEvent is already a jest.fn (QA-112: never spyOn a preset mock), so
    // read its calls, cleared of the earlier tests' first.
    const send = AccessibilityInfo.sendAccessibilityEvent as unknown as jest.Mock;
    send.mockClear();
    const view = mount(OPEN());
    const title = view.byId('.title');
    expect([title.props.children, title.props.accessibilityRole]).toEqual(['LIST-TITLE', 'header']);
    // The focus waits for Android to show the Modal's window (RA-12); the jest mock never fires onShow, so fire it here.
    expect(send.mock.calls.map((c) => c[1])).toEqual([]);
    act(() => view.r.root.findByType(Modal).props.onShow());
    expect(send.mock.calls.map((c) => c[1])).toEqual(['focus']);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: one row per place, a button of at least row.min in ui.body, text.primary, named by its label', (face) => {
    const view = mount(OPEN(), face);
    for (const item of ITEMS) {
      const row = view.byId(`.item.${item.key}`);
      expect([row.props.accessibilityRole, row.props.accessibilityLabel, flat(row).minHeight]).toEqual(['button', item.label, BASE.row.min]);
      expect(flat(view.byId(`.item.${item.key}.label`))).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: T.color[face].text.primary.hex });
    }
    view.unmount();
  });

  it('a row hands its point to onPlace, nothing else; the sheet stays for the caller to close', () => {
    const onPlace = jest.fn();
    const onClose = jest.fn();
    const view = mount(OPEN({ onPlace, onClose }));
    view.press('.item.b');
    view.press('.item.a');
    expect(onPlace.mock.calls).toEqual([[ITEMS[1].point], [ITEMS[0].point]]);
    expect(onClose).not.toHaveBeenCalled();
    view.unmount();
  });

  it('Close is a text Button with the caller’s label that calls onClose', () => {
    const onClose = jest.fn();
    const view = mount(OPEN({ onClose }));
    expect(view.byId('.close.label').props.children).toBe('LIST-CLOSE');
    view.press('.close');
    expect(onClose).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('back closes the sheet first (RA-153): the sheet’s Modal takes the back request and calls onClose', () => {
    const onClose = jest.fn();
    const view = mount(OPEN({ onClose }));
    act(() => view.r.root.findByType(Modal).props.onRequestClose());
    expect(onClose).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('reopened during its fade-out, the title takes TalkBack’s focus again (#329 RA-8)', () => {
    const send = AccessibilityInfo.sendAccessibilityEvent as unknown as jest.Mock;
    let r!: ReactTestRenderer.ReactTestRenderer;
    const tree = (visible: boolean) => (
      <DirectionProvider direction="abyss" face="dark">
        <EmotionListSheet {...OPEN({ visible })} />
      </DirectionProvider>
    );
    act(() => {
      r = ReactTestRenderer.create(tree(true));
    });
    act(() => r.root.findByType(Modal).props.onShow()); // the window is shown (RA-12); it stays up through the fade-out
    act(() => r.update(tree(false))); // still mounted: the native-driver fade-out never ends under jest
    send.mockClear();
    act(() => r.update(tree(true)));
    expect(send.mock.calls.map((c) => c[1])).toEqual(['focus']);
    act(() => r.unmount());
  });

  it('closed: nothing drawn', () => {
    const view = mount(OPEN({ visible: false }));
    expect(view.r.toJSON()).toBeNull();
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: keyboard or D-pad focus on a row draws the focus ring, blur removes it; the list leaves room for it (D329-1, WCAG 2.4.7)', (face) => {
    const view = mount(OPEN(), face);
    const row = () => view.r.root.find((n) => !isHost(n) && n.props.testID === 'emotionList.item.a' && typeof n.props.onFocus === 'function');
    act(() => row().props.onFocus());
    expect(flat(view.byId('.item.a.focusRing'))).toMatchObject({ borderWidth: BASE.focus.width, borderColor: T.color[face].focus.hex });
    act(() => row().props.onBlur());
    expect(view.r.root.findAll((n) => isHost(n) && n.props.testID === 'emotionList.item.a.focusRing')).toEqual([]);
    const out = BASE.focus.offset + BASE.focus.width;
    const list = view.r.root.findByType(ScrollView);
    expect(StyleSheet.flatten(list.props.style).marginHorizontal).toBe(-out);
    expect(StyleSheet.flatten(list.props.contentContainerStyle)).toMatchObject({ paddingHorizontal: out, paddingVertical: out });
    view.unmount();
  });

  // P10 §5: focus back to the plate node once the sheet no longer covers it, so the page needs the Sheet's onClosed.
  it('onClosed: fires once after the close fade has unmounted the sheet’s window, never while it is open', () => {
    jest.useFakeTimers();
    try {
      const onClosed = jest.fn();
      const tree = (visible: boolean) => (
        <DirectionProvider direction="abyss" face="dark">
          <EmotionListSheet {...OPEN({ visible, onClosed })} />
        </DirectionProvider>
      );
      let r!: ReactTestRenderer.ReactTestRenderer;
      act(() => {
        r = ReactTestRenderer.create(tree(true));
      });
      act(() => jest.advanceTimersByTime(BASE.motion.respond.duration + 50));
      expect(onClosed).not.toHaveBeenCalled();
      act(() => r.update(tree(false)));
      act(() => jest.advanceTimersByTime(BASE.motion.respond.duration + 50));
      expect(r.root.findAllByType(Modal)).toEqual([]);
      expect(onClosed).toHaveBeenCalledTimes(1);
      act(() => jest.advanceTimersByTime(5000));
      expect(onClosed).toHaveBeenCalledTimes(1);
      act(() => r.unmount());
    } finally {
      jest.useRealTimers();
    }
  });
});
