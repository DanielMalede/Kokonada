// Test helpers for the Pebble & Glass components: mount in a PGProvider, sweep every mount after each test, flatten styles.
import React from 'react';
import { StyleSheet, type StyleProp } from 'react-native';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { PGProvider, type PGProviderProps } from '../../theme/PGProvider';

const mounted: ReactTestRenderer[] = [];
// every mount is unmounted whether the test passed or not
afterEach(() => {
  for (const tree of mounted.splice(0)) act(() => tree.unmount());
});

export type Mounted = { tree: ReactTestRenderer; root: ReactTestInstance };

/** A fixed phone: night, Hebrew, normal text, 390dp wide, motion on. A test overrides what it is about. */
export const DEFAULT_ENV: Omit<PGProviderProps, 'children'> = { theme: 'night', direction: 'rtl', reducedMotion: false, fontScale: 1, widthDp: 390 };

export function mount(element: React.ReactElement, env: Omit<PGProviderProps, 'children'> = {}): Mounted {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<PGProvider {...DEFAULT_ENV} {...env}>{element}</PGProvider>);
  });
  mounted.push(tree);
  return { tree, root: tree.root };
}

export function rerender(m: Mounted, element: React.ReactElement, env: Omit<PGProviderProps, 'children'> = {}): void {
  act(() => m.tree.update(<PGProvider {...DEFAULT_ENV} {...env}>{element}</PGProvider>));
}

/** The flattened style of an instance. */
export const flat = (style: StyleProp<unknown>): Record<string, unknown> => (StyleSheet.flatten(style as never) ?? {}) as Record<string, unknown>;

/** Every host (View/Text) instance carrying a testID. */
export function byTestId(root: ReactTestInstance, id: string): ReactTestInstance {
  const hits = root.findAll((n) => n.props?.testID === id && typeof n.type === 'string');
  if (hits.length === 0) throw new Error(`no host with testID ${id}`);
  return hits[0];
}

/** The opacity a host is drawn at now, animated or plain. */
export function opacityOf(root: ReactTestInstance, id: string): number {
  const o = flat(byTestId(root, id).props.style).opacity;
  return typeof o === 'number' ? o : (o as { __getValue(): number }).__getValue();
}

/** All text rendered under an instance, joined. */
export function textOf(node: ReactTestInstance): string {
  return node
    .findAll((n) => (n.type as unknown) === 'Text')
    .map((n) => (Array.isArray(n.props.children) ? n.props.children.join('') : String(n.props.children ?? '')))
    .join('');
}

type TypeLike = { displayName?: string; name?: string } | string;
const isPressable = (n: ReactTestInstance) => {
  const t = n.type as unknown as TypeLike;
  return typeof t !== 'string' && (t.displayName === 'Pressable' || t.name === 'Pressable');
};

/** Every React Native Pressable under `root` (the composite carrying onPress, onPressIn and the style the component gave it). */
export const findPressables = (root: ReactTestInstance): ReactTestInstance[] => root.findAll(isPressable);
export const findPressable = (root: ReactTestInstance): ReactTestInstance => {
  const all = findPressables(root);
  if (all.length !== 1) throw new Error(`expected one Pressable, found ${all.length}`);
  return all[0];
};
