// MG-403, MG-404: the rim words and the line under the pebble's word are tracked .04em; the line under the word is at .92.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SessionScreen } from '../SessionScreen';
import { WORD_TRACKING, WORD_SUB_OPACITY } from '../boardWords';

const FRAME: SurfaceFrame = { width: 390, height: 844, place: { cx: 195, cy: 400, r: 124, opacity: 1 } };
const styleOf = (n: any) => StyleSheet.flatten(n.props.style) ?? {};

describe('the board\'s small words', () => {
  it('the rim words are tracked .04em', async () => {
    const h = await harness();
    const r = await h.mount(<SurfaceFrameContext.Provider value={FRAME}><SessionScreen /></SurfaceFrameContext.Provider>);
    const rim = r.root.findAll((n: any) => n.props.testID === 'rim-up' && typeof n.type === 'string')[0];
    const txt = rim.findAll((n: any) => typeof n.type === 'string' && styleOf(n).letterSpacing !== undefined);
    expect(txt.length).toBeGreaterThan(0);
    expect(styleOf(txt[0]).letterSpacing).toBeCloseTo(WORD_TRACKING);
  });
  it('the line under the word in the pebble: .04em and .92', async () => {
    const h = await harness();
    const r = await h.mount(<SurfaceFrameContext.Provider value={FRAME}><SessionScreen /></SurfaceFrameContext.Provider>);
    await act(() => h.store.setState({ taps: [{ x: 0.5, y: 0.5, at: 1 } as any] }));
    const word = r.root.findAll((n: any) => n.props.testID === 'pebble-word' && typeof n.type === 'string')[0];
    const sub = word.findAll((n: any) => typeof n.type === 'string' && styleOf(n).opacity === WORD_SUB_OPACITY);
    expect(sub.length).toBeGreaterThan(0);
    expect(styleOf(sub[0]).letterSpacing).toBeCloseTo(WORD_TRACKING);
  });
});
