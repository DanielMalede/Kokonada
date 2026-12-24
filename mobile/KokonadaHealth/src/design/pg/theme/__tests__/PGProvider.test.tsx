// The provider: the environment every component reads (theme, direction, reduced motion, font scale, width, low power).
import React from 'react';
import { Dimensions, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { PEBBLE } from '../../tokens/pebble.generated';
import { neutralPalette } from '../../color/mood';
import { mount } from '../../__tests__/__fixtures__/render';
import { SystemInsetsContext } from '../../../v2/insets/systemInsets';
import type { PowerSaveSource as MotionPowerSaveSource } from '../../../v2/motion/ports';
import { PGProvider, createPowerSaveSignal, usePG, type PGEnv, type PowerSaveSource } from '../PGProvider';

function Probe({ onEnv }: { onEnv: (env: PGEnv) => void }) {
  onEnv(usePG());
  return <Text>probe</Text>;
}
const read = (props: Parameters<typeof mount>[1]) => {
  let env!: PGEnv;
  mount(<Probe onEnv={(e) => { env = e; }} />, props);
  return env;
};

describe('PGProvider / usePG', () => {
  it('resolves night tokens, rtl, from the props', () => {
    const env = read({ theme: 'night', direction: 'rtl' });
    expect(env.theme).toBe('night');
    expect(env.t).toBe(PEBBLE.themes.night);
    expect(env.isRTL).toBe(true);
    expect(env.direction).toBe('rtl');
  });
  it('resolves day tokens, ltr', () => {
    const env = read({ theme: 'day', direction: 'ltr' });
    expect(env.t).toBe(PEBBLE.themes.day);
    expect(env.isRTL).toBe(false);
  });
  it('reduced motion turns the whole plan to its reduced form', () => {
    expect(read({ reducedMotion: true }).motion.press.scale).toBe(1);
    expect(read({ reducedMotion: false }).motion.press.scale).toBe(PEBBLE.motion.press.scale);
  });
  it('the font scale and width are what the provider is given', () => {
    const env = read({ fontScale: 2, widthDp: 360 });
    expect(env.fontScale).toBe(2);
    expect(env.widthDp).toBe(360);
    expect(env.stackPairs).toBe(true);
  });
  it('a normal screen at normal text does not stack pairs', () => {
    expect(read({ fontScale: 1, widthDp: 390 }).stackPairs).toBe(false);
  });
  it('battery saver keeps the glass blur (prototype:585: the background moves slower, no more)', () => {
    expect(read({ lowPower: true }).blur).toBe(true);
    expect(read({ lowPower: false }).blur).toBe(true);
  });
  it('a blur-off request turns glass blur off even when power is fine', () => {
    expect(read({ blur: false }).blur).toBe(false);
  });
  it('without a mood the palette is the neutral one', () => {
    expect(read({ theme: 'night' }).palette).toEqual(neutralPalette('night'));
  });
  it('a screen-size class: 360 wide is small', () => {
    expect(read({ widthDp: 360 }).small).toBe(true);
    expect(read({ widthDp: 390 }).small).toBe(false);
  });
});

describe('B10 battery saver is read from the OS, not only from a prop', () => {
  it('a power-save source that says on turns lowPower on and keeps the blur, and follows every change', async () => {
    const signal = createPowerSaveSignal(false);
    let env!: PGEnv;
    mount(<Probe onEnv={(e) => { env = e; }} />, { powerSave: signal.source });
    await act(async () => undefined);
    expect(env.lowPower).toBe(false);
    expect(env.blur).toBe(true);
    await act(async () => { signal.set(true); });
    expect(env.lowPower).toBe(true);
    expect(env.blur).toBe(true);
    await act(async () => { signal.set(false); });
    expect(env.lowPower).toBe(false);
    expect(env.blur).toBe(true);
  });
  it('a source that has not answered counts as battery saver off (blur is the default look); a refused read keeps it off', async () => {
    let env!: PGEnv;
    const refusing = { read: () => Promise.reject(new Error('no')), subscribe: () => () => undefined };
    mount(<Probe onEnv={(e) => { env = e; }} />, { powerSave: refusing });
    await act(async () => undefined);
    expect(env.lowPower).toBe(false);
  });
  it('the lowPower prop still wins over the source', async () => {
    const signal = createPowerSaveSignal(false);
    let env!: PGEnv;
    mount(<Probe onEnv={(e) => { env = e; }} />, { powerSave: signal.source, lowPower: true });
    await act(async () => undefined);
    expect(env.lowPower).toBe(true);
    expect(env.blur).toBe(true);
  });
  it('unsubscribes on unmount', async () => {
    const off = jest.fn();
    const source = { read: () => Promise.resolve(false), subscribe: () => off };
    let m!: ReturnType<typeof mount>;
    m = mount(<Probe onEnv={() => undefined} />, { powerSave: source });
    await act(async () => undefined);
    act(() => m.tree.unmount());
    expect(off).toHaveBeenCalled();
  });
});

describe('B10 the font scale is the window\'s, live', () => {
  const setScale = (fontScale: number) => act(() => { Dimensions.set({ window: { width: 390, height: 844, scale: 2.75, fontScale }, screen: { width: 390, height: 844, scale: 2.75, fontScale } }); });
  it('follows a change of the system text size without a remount', () => {
    setScale(1);
    let env!: PGEnv;
    mount(<Probe onEnv={(e) => { env = e; }} />, { fontScale: undefined });
    expect(env.fontScale).toBe(1);
    setScale(2);
    expect(env.fontScale).toBe(2);
    expect(env.stackPairs).toBe(true);
  });
});

describe('B8 safe-area insets', () => {
  it('default to zero, and come from the app\'s one inset adapter when it is there', () => {
    expect(read({}).insets).toEqual({ top: 0, bottom: 0, start: 0, end: 0 });
    let env!: PGEnv;
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<SystemInsetsContext.Provider value={{ top: 30, bottom: 24, start: 0, end: 0, keyboard: 0 }}><PGProvider theme="night" direction="rtl" reducedMotion={false} fontScale={1} widthDp={390}><Probe onEnv={(e) => { env = e; }} /></PGProvider></SystemInsetsContext.Provider>); });
    act(() => tree.unmount());
    expect(env.insets).toEqual({ top: 30, bottom: 24, start: 0, end: 0 });
  });
  it('a prop wins', () => {
    expect(read({ insets: { top: 1, bottom: 2, start: 3, end: 4 } }).insets).toEqual({ top: 1, bottom: 2, start: 3, end: 4 });
  });
});

// The layer holds its own PowerSaveSource (T-25 keeps it out of design/v2/motion). It must stay the same shape as the motion
// ports' one, so a native adapter written for either serves both: assignable each way, checked by the compiler.
describe('PowerSaveSource is the motion ports\' shape', () => {
  it('is assignable both ways', () => {
    const mine: PowerSaveSource = createPowerSaveSignal().source;
    const theirs: MotionPowerSaveSource = mine;
    const back: PowerSaveSource = theirs;
    expect(back).toBe(mine);
  });
});
