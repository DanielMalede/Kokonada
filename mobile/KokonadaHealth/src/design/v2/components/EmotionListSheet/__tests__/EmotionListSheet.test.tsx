import React from 'react';
import { AccessibilityInfo, BackHandler, StyleSheet } from 'react-native';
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

  it('back closes the sheet first (RA-153): its handler calls onClose and consumes the press', () => {
    const handlers: (() => boolean | null | undefined)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, h) => {
      handlers.push(h as () => boolean);
      return { remove: () => handlers.splice(handlers.indexOf(h as () => boolean), 1) };
    });
    const onClose = jest.fn();
    const view = mount(OPEN({ onClose }));
    expect(handlers).toHaveLength(1);
    expect(handlers[0]()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(handlers).toHaveLength(0);
  });

  it('closed: nothing drawn', () => {
    const view = mount(OPEN({ visible: false }));
    expect(view.r.toJSON()).toBeNull();
    view.unmount();
  });
});
