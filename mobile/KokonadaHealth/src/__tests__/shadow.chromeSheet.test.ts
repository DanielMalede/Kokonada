import React from 'react';
import { Modal, ScrollView, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../design/v2/tokens/DirectionProvider.tsx';
import { BASE } from '../design/v2/tokens/tokens.generated.ts';
import { EmotionListSheet, type EmotionListSheetProps } from '../design/v2/components/EmotionListSheet/EmotionListSheet.tsx';
import { Sheet } from '../design/v2/components/Sheet/Sheet.tsx';
import { AiDisclosure, type AiDisclosureProps } from '../design/v2/components/AiDisclosure/AiDisclosure.tsx';
import { scan } from '../design/v2/components/__tests__/__fixtures__/importClosure.ts';

// The shadow pins of #329's /ship resilience audit at 4447730 (PR329_resilience_audit_4447730.md): RA-1 (S1) the list
// scrolls instead of overflowing the top, RA-2 a closing sheet is inert, RA-3 the sheet is its own Android window, RA-4 the
// AI line never collapses, RA-5 the legal group's no-words guard sees JSX text and template pieces.

type Node = ReactTestRenderer.ReactTestInstance;
const isHost = (n: Node) => typeof n.type === 'string';
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const wrap = (el: React.ReactElement) => React.createElement(DirectionProvider, { direction: 'abyss', face: 'dark' }, el);
function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(wrap(el));
  });
  return r;
}
const host = (r: ReactTestRenderer.ReactTestRenderer, id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);

const ITEMS = Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, label: `ITEM-${i}`, point: { x: 0, y: 0 } }));
const LIST: EmotionListSheetProps = {
  visible: true, title: 'T', closeLabel: 'C', items: ITEMS, onPlace: () => undefined, onClose: () => undefined, script: 'latin', tier: 'full',
};

afterEach(() => jest.restoreAllMocks());

describe('RA-1: the list scrolls when it does not fit, never overflows the top of the screen', () => {
  it('the panel can shrink below its content, the ScrollView takes the shrink, and the layer clears the top inset', () => {
    const r = render(React.createElement(EmotionListSheet, { ...LIST, topInset: BASE.spacing['7'] }));
    expect(flat(host(r, 'emotionList.sheet.panel')).flexShrink).toBe(1);
    expect(StyleSheet.flatten(r.root.findByType(ScrollView).props.style).flexShrink).toBe(1);
    expect(flat(host(r, 'emotionList.sheet')).paddingTop).toBe(BASE.spacing['7']);
    act(() => r.unmount());
  });
});

describe('RA-2: a closing sheet is inert', () => {
  it('during the fade-out the layer takes no touch and leaves the accessibility tree; open, it is live', () => {
    const el = (visible: boolean) => React.createElement(Sheet, { visible, onClose: jest.fn(), tier: 'full' }, null);
    const r = render(el(true));
    expect([host(r, 'sheet').props.pointerEvents, host(r, 'sheet').props.importantForAccessibility]).toEqual(['auto', 'auto']);
    act(() => r.update(wrap(el(false))));
    const layer = host(r, 'sheet'); // still mounted: the native-driver fade never ends under jest
    expect([layer.props.pointerEvents, layer.props.importantForAccessibility]).toEqual(['none', 'no-hide-descendants']);
    act(() => r.unmount());
  });
});

describe('RA-3: on Android the sheet is its own window, so TalkBack cannot swipe into the page beneath', () => {
  it('the layer is hosted in a transparent Modal that covers the system bars, and its back request closes the sheet', () => {
    const onClose = jest.fn();
    const r = render(React.createElement(Sheet, { visible: true, onClose, tier: 'full' }, null));
    const modal = r.root.findByType(Modal);
    expect([modal.props.visible, modal.props.transparent, modal.props.animationType, modal.props.statusBarTranslucent, modal.props.navigationBarTranslucent]).toEqual([true, true, 'none', true, true]);
    expect(modal.findAll((n) => isHost(n) && n.props.testID === 'sheet.panel')).toHaveLength(1);
    act(() => modal.props.onRequestClose());
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });
});

describe('RA-4: the AI line never collapses', () => {
  it.each([
    ['undefined', undefined],
    ['whitespace', '   '],
  ])('a lookup answering %s is still held', (_l, answer) => {
    const copy = (() => answer) as unknown as AiDisclosureProps['copy'];
    const r = render(React.createElement(AiDisclosure, { copy, script: 'latin' }));
    expect(r.root.findAll((n) => isHost(n) && n.props.testID === 'aiDisclosure.held')).toHaveLength(1);
    expect(r.root.findAll((n) => isHost(n) && n.props.testID === 'aiDisclosure.text')).toEqual([]);
    act(() => r.unmount());
  });
});

describe('RA-5: the legal group’s no-words guard sees every way words enter', () => {
  const words = (src: string) => scan(src, 'components/LegalLinks/planted.tsx').strings.filter((s) => s.trim() !== '');
  it.each([
    ['JSX text', "import { Text } from 'react-native';\nexport const L = () => <Text>Privacy</Text>;", 'Privacy'],
    ['template head', 'export const l = (x: string) => `Read the ${x}`;', 'Read the '],
    ['template middle and tail', 'export const l = (x: string, y: string) => `${x} of the ${y} terms`;', ' terms'],
  ])('collects a planted %s', (_l, src, text) => {
    expect(words(src)).toContain(text);
  });
});
