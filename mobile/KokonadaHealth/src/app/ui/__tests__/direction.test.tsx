// One direction source (designer review of #378, must-fix 3): the app's own language sets the layout direction of the v3
// root (Hebrew right to left, English left to right, whatever the phone's language), and text aligns to the logical start
// of that direction: textAlign 'left', which a right-to-left layout draws at the right edge. Never a hard-coded 'right'
// for Hebrew, which Android swaps back to the left under a right-to-left layout. Text is track 1's PGText.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act } from './__fixtures__/rt';
import { harness } from './__fixtures__/harness';
import { PGText } from '../../../design/pg/components/PGText';
import { Notice, Txt } from '../primitives';
import { CheckRow } from '../forms';
import { PebbleRoot } from '../../../navigation/v3/PebbleRoot';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

describe('one direction source', () => {
  it('the root lays out in the app language\'s direction', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    expect(StyleSheet.flatten(host(r.root, 'v3-root')[0].props.style).direction).toBe('rtl');
    await act(() => h.s().setLang('en'));
    expect(StyleSheet.flatten(host(r.root, 'v3-root')[0].props.style).direction).toBe('ltr');
  });

  it('Txt is track 1\'s PGText, aligned to the logical start in both languages', async () => {
    const h = await harness();
    const r = await h.mount(<><Txt testID="t">שלום</Txt><Notice text="הודעה" /></>);
    expect(r.root.findAllByType(PGText).length).toBeGreaterThanOrEqual(1);
    const t = host(r.root, 't')[0];
    expect(t.type).toBe('Text');
    expect(StyleSheet.flatten(t.props.style).textAlign).toBe('left');
    expect(StyleSheet.flatten(t.props.style).writingDirection).toBe('rtl');
    for (const n of r.root.findAllByType(Text)) expect(StyleSheet.flatten(n.props.style).textAlign).not.toBe('right');
    await act(() => h.s().setLang('en'));
    expect(StyleSheet.flatten(host(r.root, 't')[0].props.style).writingDirection).toBe('ltr');
  });

  it('a check row starts its label at the logical start (no right-to-left flip by hand)', async () => {
    const h = await harness();
    const r = await h.mount(<CheckRow label="גם לשכוח" checked onChange={() => {}} />);
    const aligned = r.root.findAll((n: any) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.alignItems === 'flex-end');
    expect(aligned).toHaveLength(0);
  });
});

describe('the transport row', () => {
  it('is left to right in Hebrew: previous, play, next', async () => {
    const { PlayingScreen } = require('../../../pages/P3/v3/PlayingScreen');
    const h = await harness();
    await act(() => h.toPlaying());
    const r = await h.mount(<PlayingScreen />);
    expect(StyleSheet.flatten(host(r.root, 'transport-row')[0].props.style).direction).toBe('ltr');
  });
});
