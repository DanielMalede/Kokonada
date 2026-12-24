// P12 splash (DEC-217, A-02, rule R-09): until the app is ready, never under 600 ms, never over 1500 ms; a legal
// surface, so the pebble is never mood-tinted (rule R-07).
import React from 'react';
import { render, act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { Dimensions, StyleSheet, Text } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { protoY } from '../entryKit';
import { UiProvider } from '../../../../app/ui/primitives';
import BootSplash from 'react-native-bootsplash';
import { SplashScreen } from '../SplashScreen';
import { isNeutralScreen } from '../../../../design/pg/surface/screens';
import { surfaceScreenOf } from '../../../../navigation/v3/surface';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const mount = (ready: boolean, onDone: jest.Mock) => render(<UiProvider theme="night" lang="he"><SplashScreen ready={ready} onDone={onDone} /></UiProvider>);

describe('P12 splash', () => {
  it('ready at once: leaves at 600 ms, not before', async () => {
    const onDone = jest.fn();
    await mount(true, onDone);
    await act(() => { jest.advanceTimersByTime(599); });
    expect(onDone).not.toHaveBeenCalled();
    await act(() => { jest.advanceTimersByTime(1); });
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ reason: 'ready' }));
  });

  it('never ready: leaves at 1500 ms', async () => {
    const onDone = jest.fn();
    await mount(false, onDone);
    await act(() => { jest.advanceTimersByTime(1499); });
    expect(onDone).not.toHaveBeenCalled();
    await act(() => { jest.advanceTimersByTime(1); });
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ reason: 'max' }));
  });

  it('ready later: leaves as soon as it is ready, once', async () => {
    const onDone = jest.fn();
    const r = await mount(false, onDone);
    await act(() => { jest.advanceTimersByTime(900); });
    await act(() => { r.update(<UiProvider theme="night" lang="he"><SplashScreen ready onDone={onDone} /></UiProvider>); });
    expect(onDone).toHaveBeenCalledTimes(1);
    await act(() => { jest.advanceTimersByTime(2000); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  // The hand-over (UI-703): the system splash (the same pebble on the same ground) stays until this screen has laid out its
  // first frame, then fades out once; before that the ground would show alone, or the pebble twice.
  it('hands over from the system splash only after its own first layout, once', async () => {
    (BootSplash.hide as jest.Mock).mockClear();
    const r = await mount(false, jest.fn());
    expect(BootSplash.hide).not.toHaveBeenCalled();
    const frame = r.root.findAll((n) => n.props.testID === 'splash')[0];
    await act(() => { frame.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 750, height: 1334 } } }); });
    await act(() => { frame.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 750, height: 1334 } } }); });
    expect(BootSplash.hide).toHaveBeenCalledTimes(1);
    expect(BootSplash.hide).toHaveBeenCalledWith({ fade: true });
  });

  it('a neutral pebble and the tagline: the surface draws the pebble, neutral on the splash; the screen draws none', async () => {
    const r = await mount(false, jest.fn());
    expect(r.root.findAll((n) => n.props.testID === 'pebble')).toHaveLength(0);
    expect(isNeutralScreen(surfaceScreenOf('splash'))).toBe(true);
    expect(texts(r.root)).toContain('נושמים פעם אחת, ואז ממשיכים');
  });

  // Prototype V.splash (L454): a centred block at top:548 of 844 holding "Kokonada" (Bellefair 40px, letter-spacing .01em,
  // line 58) and the tagline (16px, text.2, 4px under it). Reference render he-dark/splash.json: wordmark y 554, tagline y 609.
  describe('the prototype splash: wordmark over tagline, at its place', () => {
    const textNode = (r: { root: ReactTestInstance }, label: string) =>
      r.root.findAllByType(Text).find((n) => ([] as unknown[]).concat(n.props.children).join('') === label)!;
    const styleOf = (n: ReactTestInstance) => StyleSheet.flatten(n.props.style);

    it('draws the wordmark in the voice face at 40, above the 16 px tagline', async () => {
      const r = await mount(false, jest.fn());
      const style = styleOf(textNode(r, 'Kokonada'));
      expect(style.fontSize).toBe(40);
      expect(String(style.fontFamily)).toMatch(/Bellefair/);
      expect(style.letterSpacing).toBeCloseTo(0.4, 5);
      const order = r.root.findAllByType(Text).map((n) => ([] as unknown[]).concat(n.props.children).join(''));
      expect(order.indexOf('Kokonada')).toBeLessThan(order.indexOf('נושמים פעם אחת, ואז ממשיכים'));
      expect(styleOf(textNode(r, 'נושמים פעם אחת, ואז ממשיכים')).fontSize).toBe(16);
    });

    it('the block starts at 548/844 of the window height, as the surface scales the pebble', async () => {
      const r = await mount(false, jest.fn());
      const frame = r.root.findAll((n) => n.props.testID === 'splash')[0];
      expect(styleOf(frame).paddingTop).toBe(protoY(548, Dimensions.get('window').height));
    });

    it('English: the same wordmark over the English tagline', async () => {
      const r = await render(<UiProvider theme="night" lang="en"><SplashScreen ready={false} onDone={jest.fn()} /></UiProvider>);
      expect(texts(r.root)).toContain('Kokonada');
      expect(texts(r.root)).toContain('One breath, then on we go');
    });

    it('by day the wordmark is in the day ink', async () => {
      const r = await render(<UiProvider theme="day" lang="he"><SplashScreen ready={false} onDone={jest.fn()} /></UiProvider>);
      expect(String(styleOf(textNode(r, 'Kokonada')).color).toLowerCase()).toMatch(/0e1b25|rgba?\(14, 27, 37/);
    });
  });
});
