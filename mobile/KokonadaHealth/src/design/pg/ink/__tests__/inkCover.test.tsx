// Which sheets hide the ink (UI-1069): only one that leaves nothing of it in sight. The prototype goes on drawing behind every sheet, and the
// strip above one of 86% shows it moving (the owner's rule: the prototype's level, motion included), so such a sheet hides nothing.
import React from 'react';
import { PanResponder, View, useWindowDimensions } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { Sheet as ScreenSheet } from '../../../../app/ui/primitives';
import { Sheet } from '../../components/Sheet';
import { PGProvider } from '../../theme/PGProvider';
import { inkSignals } from '../inkSignals';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

let windowHeight = 0;
const Probe = () => { windowHeight = useWindowDimensions().height; return null; };
function mount(el: React.ReactElement, env: { widthDp?: number; fontScale?: number } = {}) {
  const wrap = (node: React.ReactElement) => <PGProvider theme="night" direction="rtl" widthDp={env.widthDp ?? 390} fontScale={env.fontScale ?? 1} reducedMotion><Probe />{node}</PGProvider>;
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(wrap(el)); });
  return {
    update: (next: React.ReactElement) => act(() => tree.update(wrap(next))),
    unmount: () => act(() => tree.unmount()),
    /** The sheet is laid out at this share of the window's height. */
    stand: (share: number) => {
      const body = tree.root.findAll((n) => n.props.testID === 'sheet-body' && typeof n.type === 'string')[0];
      act(() => body.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: windowHeight * share } } }));
    },
  };
}
const hidden = () => inkSignals.read().cover;
const full = (visible = true) => <Sheet visible={visible} onClose={() => undefined} fullScreenOnSmall><View /></Sheet>;
const SMALL_PHONE = { widthDp: 360 };

beforeEach(() => inkSignals.reset());

it('a sheet that leaves a strip above it hides nothing, however high it stands', () => {
  const s = mount(<ScreenSheet><View /></ScreenSheet>);
  for (const share of [0.5, 0.86, 0.88]) { s.stand(share); expect(hidden()).toBe(0); }
  s.unmount();
});

it('at 200% text a sheet may be as high as the screen, but the ink shows at its round corners', () => {
  const s = mount(<ScreenSheet><View /></ScreenSheet>, { fontScale: 2 });
  s.stand(1);
  expect(hidden()).toBe(0);
  s.unmount();
});

it('a sheet over the whole screen, corners and all, hides the ink up to its own height, and not from the moment it is told to close', () => {
  const s = mount(full(), SMALL_PHONE);
  expect(hidden()).toBe(0); // not laid out yet
  s.stand(1);
  expect(hidden()).toBe(windowHeight);
  s.stand(0.6); // the keyboard took the rest
  expect(hidden()).toBe(windowHeight * 0.6);
  s.stand(1);
  s.update(full(false));
  expect(hidden()).toBe(0);
  s.unmount();
});

it('pulled down by a finger it shows the ink above it again', () => {
  const create = jest.spyOn(PanResponder, 'create');
  const s = mount(full(), SMALL_PHONE);
  s.stand(1);
  const config = create.mock.calls[create.mock.calls.length - 1][0] as { onPanResponderMove: (e: unknown, g: { dy: number }) => void };
  act(() => config.onPanResponderMove({}, { dy: 40 }));
  expect(hidden()).toBe(0);
  act(() => config.onPanResponderMove({}, { dy: 0 }));
  expect(hidden()).toBe(windowHeight);
  s.unmount();
  expect(hidden()).toBe(0);
  create.mockRestore();
});
