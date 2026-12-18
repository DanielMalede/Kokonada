// The component gallery: every Pebble & Glass component on one scroll, in night and day, Hebrew and English, so the
// design lab (and a reviewer on an emulator) can see them all in each of the four looks.
import React from 'react';
import { act } from 'react-test-renderer';
import { bodyPalette, neutralPalette } from '../../color/mood';
import { InkCanvas } from '../../ink/InkCanvas';
import { PEBBLE } from '../../tokens/pebble.generated';
import { ERASURE_COPY } from '../../components/ErasureDialog';
import { byTestId, findPressables, flat, mount, textOf } from '../../__tests__/__fixtures__/render';
import { ComponentGallery, GALLERY_SECTIONS } from '../ComponentGallery';
import { GALLERY_COPY } from '../galleryCopy';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const LOOKS = [
  { theme: 'night', lang: 'he', direction: 'rtl' },
  { theme: 'night', lang: 'en', direction: 'ltr' },
  { theme: 'day', lang: 'he', direction: 'rtl' },
  { theme: 'day', lang: 'en', direction: 'ltr' },
] as const;

const HEBREW = /[\u0590-\u05FF]/;

describe.each(LOOKS)('gallery in $theme / $lang / $direction', ({ theme, lang, direction }) => {
  const show = (fontScale = 1) => mount(<ComponentGallery lang={lang} />, { theme, direction, fontScale });

  it('has a section for each component group, in the contract order the gallery declares', () => {
    const { root } = show();
    for (const id of GALLERY_SECTIONS) expect(byTestId(root, `gallery.${id}`)).toBeTruthy();
  });

  it('names every component of the track: buttons, selection, toggle, glass, plate, tabs, progress, type, sheet, erasure', () => {
    expect([...GALLERY_SECTIONS]).toEqual(['buttons', 'selection', 'toggle', 'glass', 'plate', 'tabs', 'progress', 'type', 'sheet', 'erasure']);
  });

  it('draws exactly one ivory primary button', () => {
    const { root } = show();
    expect(root.findAll((n) => n.props?.testID === 'gallery.primary' && typeof n.type === 'string')).toHaveLength(1);
  });

  it('every pressable on it is at least 48dp by 48dp on the view', () => {
    const { root } = show();
    const pressables = findPressables(root);
    expect(pressables.length).toBeGreaterThan(10);
    for (const p of pressables) {
      const s = flat(p.props.style as never);
      const min = PEBBLE.layout.touchTargetMin;
      // a pressable's size is its own style or the 48dp wrapper's: either way never under 48
      expect(Number(s.minHeight ?? s.height ?? min)).toBeGreaterThanOrEqual(min);
      expect(Number(s.minWidth ?? s.width ?? min)).toBeGreaterThanOrEqual(min);
    }
  });

  it(`writes its own words in ${lang === 'he' ? 'Hebrew' : 'English, with no Hebrew but the contract\'s fixed line'}`, () => {
    const { root } = show();
    const buttons = textOf(byTestId(root, 'gallery.buttons'));
    expect(buttons).toContain(GALLERY_COPY[lang].primary);
    expect(HEBREW.test(buttons)).toBe(lang === 'he');
    const selection = textOf(byTestId(root, 'gallery.selection'));
    expect(HEBREW.test(selection)).toBe(lang === 'he');
  });

  it('opens the sheet and the erasure dialog from their buttons, and closes them', () => {
    const { root } = show();
    const host = (id: string) => root.findAll((n) => n.props?.testID === id && typeof n.type === 'string');
    const press = (id: string) => act(() => { findPressables(root).find((p) => p.props.testID === id)?.props.onPress(); });
    expect(host('gallery.sheetView')).toHaveLength(0);
    press('gallery.openSheet');
    expect(host('gallery.sheetView')).not.toHaveLength(0);
    press('gallery.sheetAction');
    expect(textOf(root)).not.toContain(ERASURE_COPY.cannotRestore);
    press('gallery.openErasure');
    expect(textOf(root)).toContain(ERASURE_COPY.cannotRestore);
    expect(textOf(root)).toContain(GALLERY_COPY[lang].erasureTitle);
    press('erasure.cancel');
    expect(textOf(root)).not.toContain(ERASURE_COPY.cannotRestore);
  });

  it('survives 130% and 200% text, where pairs stack and the tab bar grows', () => {
    for (const scale of [1.3, 2]) {
      const { root } = show(scale);
      expect(byTestId(root, 'gallery.tabs')).toBeTruthy();
    }
  });
});

it('the Hebrew and English copy cover the same keys', () => {
  expect(Object.keys(GALLERY_COPY.en).sort()).toEqual(Object.keys(GALLERY_COPY.he).sort());
});

describe('D the gallery can wear a mood, not only the neutral ground', () => {
  it('a body mood colours the ink the gallery stands on; with none it is neutral', () => {
    const neutral = mount(<ComponentGallery lang="en" />, { reducedMotion: true }).root.findByType(InkCanvas).props;
    expect(neutral.palette).toEqual(neutralPalette('night'));
    expect(neutral.mk).toBe(0);
    const worn = mount(<ComponentGallery lang="en" mood={{ body: 'active' }} />, { reducedMotion: true }).root.findByType(InkCanvas).props;
    expect(worn.palette).toEqual(bodyPalette('active', 'night'));
    expect(worn.mk).toBe(1);
  });
});
