// mobile/KokonadaHealth/src/__tests__/shadow.connectionBannerScales.test.tsx
// RA-13 (#345 at 1845467): the banner's own nodes never take a negative padding or margin at any font scale, and the words
// states stay symmetric. D352-1 (the designer's G8 round 1 of #352): the label's line is the platform's, not
// token × font scale (Android 14 and later scale it non-linearly), so the down state's slack comes from the ui.label strut
// as it was laid out. Every state runs at 1, 1.5 and 2 with a line the platform could draw there (non-linear, and one
// taller than the target), and the down state's bottom padding is held to max(0, padding.vertical - (target.min - line)/2).
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Dimensions, StyleSheet } from 'react-native';
import { ConnectionBanner } from '../design/v2/components';
import { DirectionProvider } from '../design/v2/tokens/DirectionProvider';
import { BASE } from '../design/v2/tokens/tokens.generated';

afterEach(() => jest.restoreAllMocks());
const OWN = ['connectionBanner', 'connectionBanner.row', 'connectionBanner.column', 'connectionBanner.actions', 'connectionBanner.retry', 'connectionBanner.retry.box'];
const KEYS = ['padding', 'paddingTop', 'paddingBottom', 'paddingVertical', 'margin', 'marginTop', 'marginBottom', 'marginVertical'];
// the label's line as the platform might lay it out at each scale (Android 14+ is non-linear), and one taller than 48
const LINE: Record<'latin' | 'hebrew', Record<number, number>> = { latin: { 1: 20, 1.5: 26, 2: 30, 3: 60 }, hebrew: { 1: 22, 1.5: 28, 2: 33, 3: 64 } };
const cases = [1, 1.5, 2, 3].flatMap((scale) => (['latin', 'hebrew'] as const).flatMap((script) =>
  (['down', 'reconnecting', 'backOnline'] as const).map((state) => [scale, script, state] as const)));

describe('shadow: ConnectionBanner padding at every font scale (RA-13, D352-1)', () => {
  it.each(cases)('font %s, %s, %s', (scale, script, state) => {
    const window = Dimensions.get('window');
    jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, fontScale: scale });
    const props: any = state === 'down'
      ? { state, title: 't', body: 'b', retry: { label: 'Retry', onPress: () => {} } }
      : { state, label: 'w' };
    let tree!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      tree = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark"><ConnectionBanner {...props} script={script} tier="full" /></DirectionProvider>,
      );
    });
    const line = LINE[script][scale];
    if (state === 'down') {
      const strut = tree.root.find((n) => typeof n.type === 'string' && n.props.testID === 'connectionBanner.labelLine');
      act(() => strut.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 0, height: line } } }));
    }
    const hosts = tree.root.findAll((n) => typeof n.type === 'string' && OWN.includes(n.props.testID));
    expect(hosts.length).toBeGreaterThan(0);
    for (const n of hosts) {
      const s = (StyleSheet.flatten(n.props.style) ?? {}) as Record<string, unknown>;
      for (const k of KEYS) if (typeof s[k] === 'number') expect([n.props.testID, k, (s[k] as number) >= 0]).toEqual([n.props.testID, k, true]);
    }
    const box = StyleSheet.flatten(tree.root.find((n) => typeof n.type === 'string' && n.props.testID === 'connectionBanner').props.style) as Record<string, number>;
    expect(box.paddingBottom).toBeGreaterThanOrEqual(0);
    if (state !== 'down') expect(box.paddingBottom).toBe(box.paddingTop);
    else expect(box.paddingBottom).toBe(Math.max(0, box.paddingTop - Math.max(0, BASE.target.min - line) / 2));
    act(() => tree.unmount());
  });
});
