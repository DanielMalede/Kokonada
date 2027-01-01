// A weight is a file of its own (look review, finding 4). React Native's Android opens fonts/<fontFamily>.ttf by its name alone, so a
// `fontWeight` in a style drew 500 and 600 in the regular file. Both ways of asking, the prop and the style, must name the same file,
// the app must hold it, and no weight may be left on the text for Android to thicken it with a second time.
import React from 'react';
import fs from 'fs';
import path from 'path';
import { Platform, StyleSheet, Text } from 'react-native';
import { UiProvider, Txt } from '../../../../app/ui/primitives';
import { flat, mount } from '../../__tests__/__fixtures__/render';
import { PGText } from '../PGText';

const FONTS = path.join(__dirname, '../../../../../assets/fonts');
const SCRIPTS = [['Hebrew', 'שורת כותרת', 'rtl'], ['Latin', 'A row title', 'ltr']] as const;
const FILES = [[400, 'Heebo-Regular'], [500, 'Heebo-Medium'], [600, 'Heebo-SemiBold']] as const;
const HEEBO = ['caption', 'label', 'body', 'title'] as const;
const style = (el: React.ReactElement, direction: 'rtl' | 'ltr' = 'rtl') => flat(mount(el, { direction }).root.findByType(Text).props.style);

const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { (Platform as { OS: string }).OS = os; });

describe('the weight of a text chooses its font file', () => {
  it.each(SCRIPTS.flatMap(([script, words, direction]) => FILES.map(([weight, file]) => [script, weight, file, words, direction] as const)))('%s at %s is drawn from %s, by the prop and by the style', (_script, weight, file, words, direction) => {
    expect(fs.existsSync(path.join(FONTS, `${file}.ttf`))).toBe(true);
    for (const step of HEEBO) {
      const byProp = style(<PGText step={step} weight={weight}>{words}</PGText>, direction);
      const byStyle = style(<PGText step={step} style={{ fontWeight: `${weight}` }}>{words}</PGText>, direction);
      expect([byProp.fontFamily, byStyle.fontFamily]).toEqual([file, file]);
      expect([byProp.fontWeight, byStyle.fontWeight]).toEqual([undefined, undefined]);
    }
  });

  it('Txt says the same by its props and by a style, however deep the style is', () => {
    const sheet = StyleSheet.create({ m: { fontWeight: '500' } });
    const txt = (el: React.ReactElement) => style(<UiProvider theme="night" lang="he">{el}</UiProvider>);
    for (const [el, file] of [
      [<Txt key="a" medium>שלום</Txt>, 'Heebo-Medium'], [<Txt key="b" style={[null, [sheet.m]]}>שלום</Txt>, 'Heebo-Medium'],
      [<Txt key="c" bold>שלום</Txt>, 'Heebo-SemiBold'], [<Txt key="d" style={{ fontWeight: '600' }}>שלום</Txt>, 'Heebo-SemiBold'],
      [<Txt key="e" caps>Spotify</Txt>, 'Heebo-SemiBold'], [<Txt key="f">שלום</Txt>, 'Heebo-Regular'],
    ] as const) {
      const s = txt(el);
      expect([s.fontFamily, s.fontWeight]).toEqual([file, undefined]);
    }
  });

  it('a style wins over the prop, as in any style, and keeps everything else it says', () => {
    const [letterSpacing, lineHeight] = [0.6, 20];
    const s = style(<PGText step="caption" weight={400} style={{ fontWeight: '600', letterSpacing, lineHeight }}>היום</PGText>);
    expect(s).toMatchObject({ fontFamily: 'Heebo-SemiBold', letterSpacing, lineHeight });
  });

  it('a weight the app has no file of takes the nearest one it has, never a missing file and never a throw', () => {
    const family = (step: 'body' | 'voice.s', fontWeight: '300' | '700' | '900' | 'bold' | 'normal') => style(<PGText step={step} style={{ fontWeight }}>שלום</PGText>).fontFamily;
    expect([family('body', '300'), family('body', 'normal'), family('body', '700'), family('body', 'bold'), family('body', '900')]).toEqual(['Heebo-Regular', 'Heebo-Regular', 'Heebo-SemiBold', 'Heebo-SemiBold', 'Heebo-SemiBold']);
    expect(family('voice.s', 'bold')).toBe('Bellefair-Regular');
  });

  it('a text that names its own face, as the drawing of an Android sheet does, keeps it', () => {
    expect(style(<PGText step="body" style={{ fontFamily: 'sans-serif-medium', fontWeight: 'normal' }}>אישור</PGText>)).toMatchObject({ fontFamily: 'sans-serif-medium', fontWeight: 'normal' });
  });
});
