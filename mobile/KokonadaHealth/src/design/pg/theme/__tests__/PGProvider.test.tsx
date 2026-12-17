// The provider: the environment every component reads (theme, direction, reduced motion, font scale, width, low power).
import React from 'react';
import { Text } from 'react-native';
import { PEBBLE } from '../../tokens/pebble.generated';
import { neutralPalette } from '../../color/mood';
import { mount } from '../../__tests__/__fixtures__/render';
import { usePG, type PGEnv } from '../PGProvider';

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
  it('low power turns glass blur off', () => {
    expect(read({ lowPower: true }).blur).toBe(false);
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
