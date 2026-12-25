// An area that scrolls inside a sheet fades over its last 24dp while there is more of it below (.scroll.morebelow :207, MORECUE :1420):
// the year list, the body of the consent and of the screen-off question. The fade is Android's own fading edge of the list itself, so
// there is no view over it that a touch or TalkBack could meet, and the frosted glass behind the list stays as it is.
import React from 'react';
import { ScrollView, Text } from 'react-native';
import { act } from 'react-test-renderer';
import { flat, mount, type Mounted } from '../../__tests__/__fixtures__/render';
import { InnerScroll, SheetFrame } from '../layers';

const list = (m: Mounted) => m.root.findByType(ScrollView).props;
const hosts = (m: Mounted, id: string) => m.root.findAll((n) => n.props?.testID === id && typeof n.type === 'string');
const fill = (m: Mounted, content: number) => act(() => { list(m).onLayout({ nativeEvent: { layout: { height: 340 } } }); list(m).onContentSizeChange(300, content); });
const scrollTo = (m: Mounted, y: number) => act(() => list(m).onScroll({ nativeEvent: { contentOffset: { x: 0, y } } }));
const SHOWN = { start: 0, end: 24 };
const NONE = { start: 0, end: 0 };

const LISTS = [
  ['a list of its own', <InnerScroll key="i"><Text>1990</Text></InnerScroll>],
  ['the body of a sheet over its buttons', <SheetFrame key="s" fadeBody actionsTestID="bar" actions={<Text>לאשר</Text>}><Text>גוף</Text></SheetFrame>],
] as const;

describe.each(LISTS)('%s', (_name, el) => {
  it('fades while there is more below, and no longer at its end', () => {
    const m = mount(el);
    expect(list(m).fadingEdgeLength).toEqual(NONE);
    fill(m, 1000);
    expect(list(m).fadingEdgeLength).toEqual(SHOWN);
    scrollTo(m, 1000 - 340 - 3);
    expect(list(m).fadingEdgeLength).toEqual(NONE);
    scrollTo(m, 100);
    expect(list(m).fadingEdgeLength).toEqual(SHOWN);
  });
  it('does not fade when all of it fits', () => {
    const m = mount(el);
    fill(m, 340);
    expect(list(m).fadingEdgeLength).toEqual(NONE);
  });
});

it('adds no view over a list: nothing there to touch or to read', () => {
  const m = mount(LISTS[0][1]);
  const views = () => m.root.findAll((n) => typeof n.type === 'string').length;
  const before = views();
  fill(m, 1000);
  expect(views()).toBe(before);
});

it('a caller still hears its own layout, and holds the list by its ref', () => {
  const onLayout = jest.fn();
  const ref = React.createRef<React.ComponentRef<typeof ScrollView>>();
  const m = mount(<InnerScroll ref={ref} onLayout={onLayout}><Text>1990</Text></InnerScroll>);
  fill(m, 1000);
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(typeof ref.current?.scrollTo).toBe('function');
});

it('under a body that fades the buttons stand clear of it: a hairline over them (:207 "+*") in place of the shade, untouched and unread', () => {
  const m = mount(LISTS[1][1]);
  const bar = () => flat(hosts(m, 'bar')[0].props.style);
  expect(bar()).toMatchObject({ marginTop: 12, paddingTop: 0 });
  expect(bar().experimental_backgroundImage).toBeUndefined();
  expect(hosts(m, 'more-below')).toHaveLength(0);
  fill(m, 1000);
  const [line] = hosts(m, 'more-below');
  expect(line.props).toMatchObject({ pointerEvents: 'none', importantForAccessibility: 'no-hide-descendants' });
  expect(flat(line.props.style)).toMatchObject({ height: 1 });
  expect(flat(line.props.style).experimental_backgroundImage).toBeUndefined();
});

it('any other sheet keeps the shade of its bar, and its body does not fade', () => {
  const m = mount(<SheetFrame actions={<Text>לאשר</Text>}><Text>גוף</Text></SheetFrame>);
  fill(m, 1000);
  expect(list(m).fadingEdgeLength).toBeUndefined();
  expect(flat(hosts(m, 'more-below')[0].props.style).experimental_backgroundImage).toBeDefined();
});
