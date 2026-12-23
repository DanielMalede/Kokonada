// P12 splash (DEC-217, A-02, rule R-09): until the app is ready, never under 600 ms, never over 1500 ms; a legal
// surface, so the pebble is never mood-tinted (rule R-07).
import React from 'react';
import { render, act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { UiProvider } from '../../../../app/ui/primitives';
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

  it('a neutral pebble and the tagline: the surface draws the pebble, neutral on the splash; the screen draws none', async () => {
    const r = await mount(false, jest.fn());
    expect(r.root.findAll((n) => n.props.testID === 'pebble')).toHaveLength(0);
    expect(isNeutralScreen(surfaceScreenOf('splash'))).toBe(true);
    expect(texts(r.root)).toContain('נושמים פעם אחת, ואז ממשיכים');
  });
});
