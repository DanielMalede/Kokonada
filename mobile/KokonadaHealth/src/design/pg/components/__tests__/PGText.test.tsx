// T-12 on the real component: every Text carries its step's face, size, scaling flags and the theme's text colour.
import React from 'react';
import { Text } from 'react-native';
import { rgbaString } from '../../color/colour';
import { PEBBLE } from '../../tokens/pebble.generated';
import { STEPS, fontStyleFor, lineHeightFor, sizeSp } from '../../type/typeScale';
import { flat, mount } from '../../__tests__/__fixtures__/render';
import { PGText } from '../PGText';

const host = (root: ReturnType<typeof mount>['root']) => root.findByType(Text);

describe('PGText', () => {
  it.each(STEPS)('%s: face, size, line height from the scale; scaling on', (step) => {
    const { root } = mount(<PGText step={step}>שלום</PGText>, { theme: 'night' });
    const text = host(root);
    const style = flat(text.props.style);
    expect(style.fontFamily).toBe(fontStyleFor(step).style.fontFamily);
    expect(style.fontSize).toBe(sizeSp(step, 1));
    expect(style.lineHeight).toBeCloseTo(lineHeightFor(step, 1), 5);
    expect(text.props.allowFontScaling).toBe(true);
  });

  it('Bellefair is used only for the voice steps, and the voice steps are 24sp or larger', () => {
    for (const step of STEPS) {
      const { root } = mount(<PGText step={step}>x</PGText>);
      const size = flat(host(root).props.style).fontSize as number;
      const family = fontStyleFor(step).family;
      if (family === PEBBLE.typography.families.voice) expect(size).toBeGreaterThanOrEqual(PEBBLE.typography.rules.minVoiceSizeSp);
    }
  });

  it('maxFontSizeMultiplier is set only on voice.m and voice.l', () => {
    for (const step of STEPS) {
      const { root } = mount(<PGText step={step}>x</PGText>);
      const has = host(root).props.maxFontSizeMultiplier !== undefined;
      expect(has).toBe(step === 'voice.m' || step === 'voice.l');
    }
  });

  it('the colour is the theme text level, night and day', () => {
    for (const theme of ['night', 'day'] as const) {
      for (const tone of [1, 2, 3] as const) {
        const { root } = mount(<PGText step="body" tone={tone}>x</PGText>, { theme });
        expect(flat(host(root).props.style).color).toBe(rgbaString(PEBBLE.themes[theme].text[tone]));
      }
    }
  });

  it('all text uses tabular figures, as the prototype\'s .app does (:109), unless it says not to', () => {
    expect(flat(host(mount(<PGText step="body">72</PGText>).root).props.style).fontVariant).toEqual(['tabular-nums']);
    expect(flat(host(mount(<PGText step="body" numeric={false}>72</PGText>).root).props.style).fontVariant).toBeUndefined();
  });

  it('weight 600 is available on body, and refused on a voice step', () => {
    const six = PEBBLE.typography.extra.weight600;
    expect(() => mount(<PGText step="body" weight={six}>x</PGText>)).not.toThrow();
    expect(() => mount(<PGText step="voice.m" weight={six}>x</PGText>)).toThrow();
  });

  it('writes in the direction of the page', () => {
    expect(flat(host(mount(<PGText step="body">x</PGText>, { direction: 'rtl' }).root).props.style).writingDirection).toBe('rtl');
    expect(flat(host(mount(<PGText step="body">x</PGText>, { direction: 'ltr' }).root).props.style).writingDirection).toBe('ltr');
  });

  it('never sets allowFontScaling to false, even when asked', () => {
    const { root } = mount(<PGText step="body" {...({ allowFontScaling: false } as object)}>x</PGText>);
    expect(host(root).props.allowFontScaling).toBe(true);
  });
});

describe('D the night text shadow', () => {
  it('night text carries the contract shadow, so ink under it cannot swallow it', () => {
    const s = PEBBLE.elevation.textShadowNight;
    const style = flat(host(mount(<PGText step="body">x</PGText>, { theme: 'night' }).root).props.style);
    expect(style.textShadowColor).toBe(rgbaString(s.color));
    expect(style.textShadowOffset).toEqual({ width: s.offsetX, height: s.offsetY });
    expect(style.textShadowRadius).toBe(s.blur / 2);
  });
  it('day text has none', () => {
    const style = flat(host(mount(<PGText step="body">x</PGText>, { theme: 'day' }).root).props.style);
    expect(style.textShadowColor).toBeUndefined();
    expect(style.textShadowRadius).toBeUndefined();
  });
});

// UI-1174: what the jest renderer can see is the mark in front of the text; that Android then lays the line out right to left,
// with nothing drawn for the mark, only the phone shows.
describe('PGText: a Hebrew line that starts with a Latin word', () => {
  const RLM = '\u200F';
  const kids = (root: ReturnType<typeof mount>['root']) => ([] as unknown[]).concat(host(root).props.children);
  it('right to left: the line gets the mark in front, its words untouched', () => {
    const { root } = mount(<PGText step="label">· Kokonada בוחרת</PGText>, { direction: 'rtl' });
    expect(kids(root)).toEqual([`${RLM}· Kokonada בוחרת`]);
  });
  it('RA-A28: a line its caller sets left to right (a song and its artist) gets no mark', () => {
    const { root } = mount(<PGText step="label" style={{ writingDirection: 'ltr' }}>Slow Water — עידן</PGText>, { direction: 'rtl' });
    expect(host(root).props.children).toBe('Slow Water — עידן');
  });
  it('a line that starts in Hebrew, a Latin-only line, and a left-to-right app are left as they are', () => {
    expect(host(mount(<PGText step="label">בוקר טוב.</PGText>, { direction: 'rtl' }).root).props.children).toBe('בוקר טוב.');
    expect(host(mount(<PGText step="label">Slow Water</PGText>, { direction: 'rtl' }).root).props.children).toBe('Slow Water');
    expect(host(mount(<PGText step="label">Spotify מחוברת</PGText>, { direction: 'ltr' }).root).props.children).toBe('Spotify מחוברת');
  });
});
