// Test-renderer helpers for the v3 screens. `Pressable` is a React.memo, so findAllByType(Pressable) never
// matches: the rendered instance is the inner function named "Pressable". Not a test file (under __fixtures__).
import * as RN from 'react-native';
import { StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import type React from 'react';

// React Native's components are lazy getters that load on first access, inside the first test's render and
// against its timeout; touch them while this module loads instead.
export const warmed = [RN.View, RN.Text, RN.Pressable, RN.ScrollView, RN.StyleSheet, RN.ActivityIndicator].length;

export type R = ReactTestRenderer.ReactTestRenderer;
export type Node = ReactTestRenderer.ReactTestInstance;

const mounted: R[] = [];

/** Every tree is unmounted after its test, so effect cleanups (timers, subscriptions) run inside the test. */
afterEach(async () => {
  const all = mounted.splice(0);
  await ReactTestRenderer.act(async () => { all.forEach((r) => r.unmount()); });
});

export async function render(el: React.ReactElement): Promise<R> {
  let r!: R;
  await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(el); });
  mounted.push(r);
  return r;
}

export const act = (fn: () => unknown) => ReactTestRenderer.act(async () => { await fn(); });

export const isPressable = (n: Node) => typeof n.type === 'function' && (n.type as { name?: string }).name === 'Pressable';
export const pressables = (root: Node) => root.findAll(isPressable);
export const byTestId = (root: Node, id: string) => root.findAll((n) => isPressable(n) && n.props.testID === id);

export const flat = (n: Node) => StyleSheet.flatten(typeof n.props.style === 'function' ? n.props.style({ pressed: false }) : n.props.style) ?? {};

const textOf = (n: Node): string => n.findAllByType(Text).length
  ? ([] as unknown[]).concat(n.props.children).map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join('')
  : '';
export const texts = (root: Node) => root.findAllByType(Text).map(textOf).join(' | ');

/** The pressable whose own text (or accessibility label) is `label`. */
export function button(root: Node, label: string): Node {
  const all = pressables(root).filter((p) => p.props.accessibilityLabel === label || p.findAllByType(Text).some((t) => textOf(t) === label));
  if (all.length !== 1) throw new Error(`expected one button "${label}", found ${all.length}; have: ${pressables(root).map((p) => p.props.accessibilityLabel).join(', ')}`);
  return all[0];
}

export async function press(root: Node, label: string) {
  const b = button(root, label);
  if (b.props.disabled) throw new Error(`button "${label}" is disabled`);
  await act(() => b.props.onPress?.());
}
