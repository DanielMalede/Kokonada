// What the prototype places or draws by a physical side keeps it in Hebrew: React Native swaps left and right in a right-to-left
// app unless the subtree that resolves them says `direction: 'ltr'`. Borders resolve by the node's own direction.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness } from './__fixtures__/harness';
import { CoachMark, MiniPebble } from '../primitives';

const style = (n: any) => (StyleSheet.flatten(n.props.style) ?? {}) as Record<string, any>;
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string')[0];
/** The direction a node stands in: its own, or the nearest one above it. */
const directionAt = (node: any) => { let n = node; while (n && !(n.props.style && style(n).direction)) n = n.parent; return n ? style(n).direction : undefined; };

const mounted = async (lang: 'he' | 'en', el: React.ReactElement) => {
  const h = await harness();
  h.s().setLang(lang);
  return h.mount(el);
};

describe.each(['he', 'en'] as const)('physical sides, %s', (lang) => {
  // :170-171 `.ar.up{border-bottom:0;border-right:0}` and `.ar.dn{border-top:0;border-left:0}`, turned 45 degrees.
  it.each([
    ['up', ['borderTopWidth', 'borderLeftWidth'], ['borderBottomWidth', 'borderRightWidth']],
    ['down', ['borderBottomWidth', 'borderRightWidth'], ['borderTopWidth', 'borderLeftWidth']],
  ] as const)('the coach mark arrow that points %s has its two edges on their physical sides', async (arrow, drawn, bare) => {
    const r = await mounted(lang, <CoachMark title="t" step={1} steps={3} stepsLabel="1/3" arrow={arrow} actions={[]} />);
    const a = host(r.root, 'coach.arrow');
    for (const edge of drawn) expect(style(a)[edge]).toBeDefined();
    for (const edge of bare) expect(style(a)[edge]).toBeUndefined();
    expect(directionAt(a)).toBe('ltr');
  });

  it('a small pebble keeps a pleasant tap on its right', async () => {
    const r = await mounted(lang, <MiniPebble points={[{ valence: 1, arousal: 0 }]} />);
    const dot = host(r.root, 'mini-pebble.dot');
    expect(style(dot).left).toBeGreaterThan(Number(style(host(r.root, 'mini-pebble')).width) / 2);
    expect(directionAt(dot.parent)).toBe('ltr');
  });
});
