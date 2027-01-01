// UI-714: the board and the shared page frames tell the ink where their text stands, so on a short phone or at large text the quiet
// bands reach it. The sink here keeps what it is told, as the surface's own does.
import React from 'react';
import { Text } from 'react-native';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ScreenFrame } from '../../../../app/ui/primitives';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { QuietTextContext, type QuietEdges, type QuietTextSink } from '../../../../design/pg/surface/quietText';
import { placementFor } from '../../../../design/pg/surface/screens';
import { EntryFrame } from '../../../P12/v3/entryKit';
import { PageScroll } from '../../../P9/v3/kit';
import { SessionScreen } from '../SessionScreen';

const FRAME: SurfaceFrame = { width: 360, height: 640, place: placementFor('session', 360, 640) };

async function mountOn(el: React.ReactElement) {
  const told = new Map<string, QuietEdges>();
  const sink: QuietTextSink = { tell(id, edges) { if (edges) told.set(id, edges); else told.delete(id); }, titleEnd: () => undefined };
  const h = await harness();
  h.s().go('session');
  const r = await h.mount(<QuietTextContext.Provider value={sink}><SurfaceFrameContext.Provider value={FRAME}>{el}</SurfaceFrameContext.Provider></QuietTextContext.Provider>);
  const bottoms = () => [...told.values()].flatMap((e) => (e.bottom === undefined ? [] : [e.bottom]));
  const tops = () => [...told.values()].flatMap((e) => (e.top === undefined ? [] : [e.top]));
  return { h, r, tops, bottoms };
}
/** The view itself: the fixtures' byTestId finds only what can be pressed. */
const viewOf = (r: any, id: string) => r.root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string')[0];
const lay = (r: any, id: string, y: number, height: number) => act(() => viewOf(r, id).props.onLayout({ nativeEvent: { layout: { x: 0, y, width: 300, height } } }));

it('the board: where its head ends, and where its button starts once there is one', async () => {
  const { h, r, tops, bottoms } = await mountOn(<SessionScreen />);
  await lay(r, 'board-head', 86, 158);
  expect(tops()).toEqual([244]);
  expect(bottoms()).toEqual([]);
  await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
  await lay(r, 'screen-footer', 0, 84);
  // 100 from the bottom edge (over the tab bar), 84 high.
  expect(bottoms()).toEqual([640 - 100 - 84]);
});

it.each([
  ['the shared frame', <ScreenFrame footer={<Text>x</Text>}><Text>y</Text></ScreenFrame>],
  ['an account page', <PageScroll footer={<Text>x</Text>}><Text>y</Text></PageScroll>],
  ['an entry page', <EntryFrame testID="entry" footer={<Text>x</Text>}><Text>y</Text></EntryFrame>],
])('%s: where its pinned footer starts', async (_name, el) => {
  const { r, bottoms } = await mountOn(el);
  expect(bottoms()).toEqual([]);
  await lay(r, 'screen-footer', 340, 300);
  expect(bottoms()).toEqual([340]);
});
