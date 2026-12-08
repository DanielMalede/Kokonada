import React from 'react';
import { I18nManager, ScrollView, StyleSheet, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { ScreenFrame, type ScreenFrameProps } from '../ScreenFrame.tsx';

// ScreenFrame (F10 group B): a v2 page's frame on the plain ground (P1 A, P11 S.1). Edge to edge: the ground runs under
// the system bars, and the content clears the top inset; a fixed footer (the Well) clears the bottom inset, or the
// keyboard's when it is open, so it rides on the keyboard (F5). The content is a column at most content.maxWidth (560)
// wide, centred on large screens, within the layout.gutter. Scrolling content is at least the viewport tall and shows its
// indicator. The insets come from the page (the composition root measures them), as the reader's do.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const INSETS = { top: BASE.spacing['7'], bottom: BASE.spacing['8'] };

function mount(props: Omit<ScreenFrameProps, 'children'>, face: Face = 'dark') {
  const tree = (p: Omit<ScreenFrameProps, 'children'>) => (
    <DirectionProvider direction="abyss" face={face}>
      <ScreenFrame {...p}>
        <Text testID="content">content</Text>
      </ScreenFrame>
    </DirectionProvider>
  );
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const byId = (id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);
  const all = (id: string) => r.root.findAll((n) => isHost(n) && n.props.testID === id);
  return { r, byId, all, update: (p: Omit<ScreenFrameProps, 'children'>) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

describe('ScreenFrame', () => {
  it.each(['dark', 'light'] as const)('%s: the ground token, full-bleed, the content below the top inset', (face) => {
    const view = mount({ insets: INSETS }, face);
    expect(flat(view.byId('screenFrame'))).toMatchObject({ flex: 1, backgroundColor: T.color[face].ground.hex, paddingTop: INSETS.top });
    view.unmount();
  });

  it('the column: at most content.maxWidth, centred, within the gutter, as wide as it may be', () => {
    const view = mount({ insets: INSETS });
    expect(flat(view.byId('screenFrame.column'))).toMatchObject({ width: '100%', maxWidth: BASE.content.maxWidth, alignSelf: 'center', paddingHorizontal: T.layout.gutter });
    expect(view.byId('screenFrame.column').findAll((n) => n.props.testID === 'content').length).toBeGreaterThan(0);
    view.unmount();
  });

  it('without a footer, the content clears the bottom inset itself', () => {
    const view = mount({ insets: INSETS });
    expect(flat(view.byId('screenFrame.column')).paddingBottom).toBe(INSETS.bottom);
    expect(view.all('screenFrame.footer')).toEqual([]);
    view.unmount();
  });

  it('a fixed footer in the same column clears the bottom inset, or the keyboard’s when it is open, and grows nothing else', () => {
    const footer = <Text testID="well">well</Text>;
    const view = mount({ insets: INSETS, footer });
    const col = () => flat(view.byId('screenFrame.footer'));
    expect(col()).toMatchObject({ width: '100%', maxWidth: BASE.content.maxWidth, alignSelf: 'center', paddingHorizontal: T.layout.gutter, paddingBottom: INSETS.bottom });
    expect(flat(view.byId('screenFrame.column')).paddingBottom).toBeUndefined();
    const ime = BASE.spacing['12'] * 4;
    view.update({ insets: { ...INSETS, keyboard: ime }, footer });
    expect(col().paddingBottom).toBe(ime);
    view.update({ insets: { ...INSETS, keyboard: BASE.spacing['3'] }, footer });
    expect(col().paddingBottom).toBe(INSETS.bottom);
    view.unmount();
  });

  it('scrolling: the content at least the viewport tall, the indicator shown, taps reaching the fields while the keyboard is up', () => {
    const view = mount({ insets: INSETS, scroll: true });
    const scroll = view.r.root.find((n) => n.props.testID === 'screenFrame.scroll' && n.props.contentContainerStyle !== undefined);
    expect([StyleSheet.flatten(scroll.props.contentContainerStyle).flexGrow, scroll.props.showsVerticalScrollIndicator, scroll.props.keyboardShouldPersistTaps]).toEqual([1, true, 'handled']);
    expect(flat(view.byId('screenFrame.column')).flexGrow).toBe(1);
    view.unmount();
  });

  it('no insets is zero insets, never a guess', () => {
    const view = mount({});
    expect(flat(view.byId('screenFrame')).paddingTop).toBe(0);
    expect(flat(view.byId('screenFrame.column')).paddingBottom).toBe(0);
    view.unmount();
  });

  it('mirrors with the page: no side is named, no direction set', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const view = mount({ insets: INSETS, footer: <Text>well</Text>, scroll: true });
      for (const n of view.r.root.findAll(isHost)) {
        const s = flat(n);
        expect([n.props.testID, s.direction, s.left, s.right, s.marginLeft, s.marginRight, s.paddingLeft, s.paddingRight]).toEqual([n.props.testID, undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
      }
      view.unmount();
      jest.restoreAllMocks();
    }
  });

  // Page lanes (P5's ScrollCue, P7's TopBar hairline once scrolled): the frame's ScrollView is the page's to observe.
  it('scroll with onScroll: each scroll event reaches the caller, throttled to one per frame (16 ms)', () => {
    const onScroll = jest.fn();
    const view = mount({ scroll: true, onScroll });
    const scroller = view.r.root.find((n) => !isHost(n) && n.props.testID === 'screenFrame.scroll');
    expect(scroller.props.scrollEventThrottle).toBe(16);
    const event = { nativeEvent: { contentOffset: { x: 0, y: 40 } } };
    act(() => scroller.props.onScroll(event));
    expect(onScroll).toHaveBeenCalledWith(event);
    view.unmount();
  });

  it('scroll with scrollRef: the ref holds the frame’s ScrollView, so a page can scroll it (to the top, to a field)', () => {
    const ref = React.createRef<React.ComponentRef<typeof ScrollView>>();
    const view = mount({ scroll: true, scrollRef: ref });
    expect(ref.current).not.toBeNull();
    expect(ref.current).toBe(view.r.root.find((n) => !isHost(n) && n.props.testID === 'screenFrame.scroll' && n.type === ScrollView).instance);
    view.unmount();
    expect(ref.current).toBeNull();
  });

  it('without onScroll: no handler and no throttle, as before', () => {
    const view = mount({ scroll: true });
    const scroller = view.r.root.find((n) => !isHost(n) && n.props.testID === 'screenFrame.scroll');
    expect([scroller.props.onScroll, scroller.props.scrollEventThrottle]).toEqual([undefined, undefined]);
    view.unmount();
  });
});
