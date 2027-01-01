// RA-11 (the licences): the page is a virtualised list, and the plates behind its glass follow it on the UI thread as in any other list.
import React from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { mount, rerender } from '../../../../design/pg/__tests__/__fixtures__/render';
import { GlassPanel } from '../../../../design/pg/glass/GlassPanel';
import { GlassScrollView } from '../../../../design/pg/glass/GlassScrollView';
import { box, display, layoutOf, plates, scrollTo } from '../../../../design/pg/glass/__tests__/__fixtures__/layout';
import { ScreenSurface } from '../../../../design/pg/surface/ScreenSurface';
import { PageList } from '../kit';

jest.mock('@shopify/react-native-skia', () => require('../../../../design/pg/__tests__/__fixtures__/skiaMock').skiaMock());
jest.mock('react-native-reanimated', () => require('../../../../design/pg/glass/__tests__/__fixtures__/scrollFake').reanimatedWithScroll());

const DATA = Array.from({ length: 200 }, (_, i) => `r${i}`);
const header = <GlassPanel usage="tiles" radius={20} testID="card"><View /></GlassPanel>;
function open() {
  const d = display();
  const el = <ScreenSurface screen="vault" frame={d.frame}><PageList data={DATA} keyExtractor={(x) => x} renderItem={({ item }) => <View testID={item} />} header={header} /></ScreenSurface>;
  const m = mount(el, { blur: true });
  layoutOf(m)({ 'page-list': [null, box(0, 34, 390, 760)], 'page-list.content': ['page-list', box(0, 0, 390, 6000)], card: ['page-list.content', box(20, 200, 350, 90)] });
  d.run();
  return { m, d, el };
}

it('the plate of a card goes with the list as it scrolls, though no view is laid out anew', () => {
  const { m, d } = open();
  expect(plates(m)).toEqual([{ x: 20, y: 234, width: 350, height: 90 }]);
  scrollTo(m, 'page-list', 130);
  d.run();
  expect(plates(m)).toEqual([{ x: 20, y: 104, width: 350, height: 90 }]);
});

it('the list still hears its own scroll, with the time of each event, and keeps one scroll through a new drawing', () => {
  const { m, el } = open();
  const list = m.root.findByType(FlatList).instance as unknown as { _listRef: { _onScroll: unknown; _scrollMetrics: { offset: number; timestamp: number; velocity: number } } };
  const view = m.root.findByType(GlassScrollView).findByType(ScrollView).instance;
  expect(view).toBeTruthy();
  const now = jest.spyOn(Date, 'now').mockReturnValue(5000);
  scrollTo(m, 'page-list', 100);
  now.mockReturnValue(5050);
  scrollTo(m, 'page-list', 200);
  now.mockRestore();
  expect(list._listRef._scrollMetrics).toMatchObject({ offset: 200, velocity: 2 });
  rerender(m, el, { blur: true });
  expect(m.root.findByType(GlassScrollView).findByType(ScrollView).instance === view).toBe(true);
});
