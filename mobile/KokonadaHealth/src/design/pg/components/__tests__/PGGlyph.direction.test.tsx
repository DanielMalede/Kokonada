// A change of language turns a mounted glyph over. React Native answers a `transform` that was taken away (`undefined` where an array stood) by handing null
// to processTransform, whose development check calls forEach on it: the app crashed in RCTImageView under PGGlyph. So the transform is an array in both
// directions, and React Native's own prop diff is run over what is rendered, since jest never makes the native update itself.
import React from 'react';
import { StyleSheet } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { PGProvider } from '../../theme/PGProvider';
import { DirectionGlyph, PGGlyph, DIRECTION_NAMES, GLYPH_NAMES } from '../PGGlyph';

// React Native ships no types for these two: required, not imported.
const { diff } = require('react-native/Libraries/ReactNative/ReactFabricPublicInstance/ReactNativeAttributePayload') as { diff: (a: object, b: object, attributes: object) => unknown };
const loaded = require('react-native/Libraries/StyleSheet/processTransform') as { default?: (t: unknown) => unknown };
const transformed = (loaded.default ?? loaded) as (t: unknown) => unknown;
const ATTRIBUTES = { style: { transform: { process: transformed }, width: true, height: true, tintColor: true, opacity: true } };

const all = (direction: 'rtl' | 'ltr') => (
  <PGProvider direction={direction}>
    {GLYPH_NAMES.map((n) => <PGGlyph key={n} name={n} testID={n} />)}
    {DIRECTION_NAMES.map((n) => <DirectionGlyph key={n} name={n} testID={`dir-${n}`} />)}
  </PGProvider>
);
const styles = (tree: renderer.ReactTestRenderer) => Object.fromEntries(tree.root.findAll((n) => typeof n.type === 'string' && !!n.props.testID)
  .map((n) => [n.props.testID as string, StyleSheet.flatten(n.props.style) as { transform?: unknown }]));

it.each([['rtl', 'ltr'], ['ltr', 'rtl']] as const)('%s to %s and back: every glyph keeps an array for its transform, and the native update goes through', (from, to) => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(all(from)); });
  let before = styles(tree);
  expect(Object.keys(before)).toHaveLength(GLYPH_NAMES.length + DIRECTION_NAMES.length);
  for (const direction of [to, from]) {
    act(() => { tree.update(all(direction)); });
    const after = styles(tree);
    for (const [id, style] of Object.entries(after)) {
      expect(() => diff({ style: before[id] }, { style }, ATTRIBUTES)).not.toThrow();
      expect([id, Array.isArray(style.transform)]).toEqual([id, true]);
      expect(() => transformed(style.transform)).not.toThrow();
    }
    before = after;
  }
});

it('the mirrored ones are still the directional ones, and only in the direction they were not drawn for', () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(all('ltr')); });
  const ltr = styles(tree);
  expect(ltr.back.transform).toEqual([{ scaleX: -1 }]);
  expect(ltr.play.transform).toEqual([{ scaleX: 1 }]);
  act(() => { tree.update(all('rtl')); });
  expect(styles(tree).back.transform).toEqual([{ scaleX: 1 }]);
  expect(styles(tree)['dir-up'].transform).toEqual([{ scaleX: 1 }]);
});
