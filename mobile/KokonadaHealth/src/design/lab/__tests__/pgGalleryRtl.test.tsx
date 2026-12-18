import React from 'react';
import { I18nManager, PixelRatio } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { PG_SCENES, pgGallerySceneId } from '../sceneGroups/pg';
import { flat } from './__fixtures__/yogaRtl';
import { ProbeRegistry } from '../probe/Probe';

jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

// The Pebble & Glass gallery (build-plan track 1) under the device's direction, Hebrew under RTL and English under LTR, in
// both faces. labScenesRtl.test.tsx cannot lay the gallery out on the lab's Yoga model (the model refuses what it cannot
// measure: text, padding, gaps, percentages, which every component here uses), so its body is stubbed there and the stage it
// sits on is framed; this file holds the gallery's own body to the rule that matters: each node that names a direction names
// the device's, and a node placed by its left or right edge is one of the few that mirror on purpose (the toggle's thumb,
// which sits on the start side when off and moves to the end side when on).

const isHost = (n: ReactTestRenderer.ReactTestInstance) => typeof n.type === 'string';

function mount(id: string, rtl: boolean) {
  jest.replaceProperty(I18nManager, 'isRTL', rtl);
  let r!: ReactTestRenderer.ReactTestRenderer;
  const Scene = PG_SCENES[id].Component;
  act(() => {
    r = ReactTestRenderer.create(
      <ProbeRegistry onMeasure={() => {}}>
        <Scene clock={{ t: { value: 0 } } as never} t={0} params={{ run: 'r', scene: id, clock: 'fixed', t: 0, stepMs: 0, frames: 1 }} />
      </ProbeRegistry>,
      { createNodeMock: () => ({}) },
    );
  });
  return r;
}

beforeEach(() => {
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
});
afterEach(() => jest.restoreAllMocks());

const CASES = [
  ['he', 'dark', true], ['he', 'light', true], ['en', 'dark', false], ['en', 'light', false],
] as const;

describe.each(CASES)('the gallery in %s, %s face, isRTL %s', (lang, face, rtl) => {
  const id = pgGallerySceneId(face, lang);

  it('every node that names a direction names the device\'s', () => {
    const r = mount(id, rtl);
    const want = rtl ? 'rtl' : 'ltr';
    const named = r.root.findAll((n) => isHost(n) && flat(n.props.style).direction !== undefined && flat(n.props.style).direction !== 'inherit');
    expect(named.length).toBeGreaterThan(0);
    // under RTL the deliberate exceptions are the ones that are physical, and say so: a bar fills from the left, the plate's board
    // is measured from the left of a touch (A3), and the tab icons are drawn left to right (none is directional)
    const wrong = named.filter((n) => flat(n.props.style).direction !== want).map((n) => String(n.props.testID ?? n.props.accessibilityRole ?? n.type));
    expect(wrong.sort()).toEqual(rtl ? ['gallery.plateView.board', 'gallery.progressBar', 'gallery.tabBar.archive.icon', 'gallery.tabBar.home.icon', 'gallery.tabBar.you.icon'] : []);
    act(() => r.unmount());
  });

  it('the nodes placed by one edge are the toggle thumb, the plate\'s dots (the board is physical) and the parts of an icon (its box is left to right), and the thumb is placed by the logical start', () => {
    const r = mount(id, rtl);
    const byEdge = r.root.findAll((n) => {
      if (!isHost(n)) return false;
      const s = flat(n.props.style);
      const physical = (s.left !== undefined) !== (s.right !== undefined);
      const logical = (s.start !== undefined) !== (s.end !== undefined);
      return s.position === 'absolute' && (physical || logical);
    });
    const names = [...new Set(byEdge.map((n) => String(n.props.testID ?? n.type)))].sort();
    expect(names.filter((n) => !n.startsWith('gallery.plateView.dot.') && !/\.icon\.part\./.test(n))).toEqual(['gallery.toggle.thumb']);
    // the thumb names no physical side at all: its start is resolved by the device's direction
    expect(byEdge.filter((n) => n.props.testID === 'gallery.toggle.thumb').every((n) => flat(n.props.style).left === undefined && flat(n.props.style).right === undefined)).toBe(true);
    act(() => r.unmount());
  });

  it('draws the gallery\'s words in the id\'s language', () => {
    const r = mount(id, rtl);
    const texts = r.root.findAll((n) => (n.type as unknown) === 'Text').map((n) => [n.props.children].flat().join('')).join(' ');
    expect(/[\u0590-\u05FF]/.test(texts)).toBe(lang === 'he');
    expect(texts).toContain(lang === 'he' ? 'גלריית רכיבים' : 'Component gallery');
    act(() => r.unmount());
  });
});

it('the toggle thumb rests on opposite physical sides under RTL and LTR', () => {
  const thumb = (rtl: boolean) => {
    const r = mount(pgGallerySceneId('dark', rtl ? 'he' : 'en'), rtl);
    const t = r.root.findAll((n) => isHost(n) && n.props.testID === 'gallery.toggle.thumb');
    const s = flat(t[0].props.style);
    act(() => r.unmount());
    return s;
  };
  const he = thumb(true);
  const en = thumb(false);
  expect([he.start, he.transform]).not.toEqual([en.start, en.transform]);
});
