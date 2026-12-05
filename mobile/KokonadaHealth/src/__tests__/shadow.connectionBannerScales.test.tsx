// mobile/KokonadaHealth/src/__tests__/shadow.connectionBannerScales.test.tsx
// RA-13 (#345 at 1845467): the banner's own nodes never take a negative padding or margin at any font scale, and the words
// states stay symmetric. The RA-9 pins ran at jest's one default font scale, where the clamp and the unclamped value never
// meet: at font 1 the down state's bottom padding is clamped (12 - 28 / 2 is -2 at Latin, 12 - 26 / 2 is -1 at Hebrew),
// at 1.5 and 2 it is not (3 and 8 at Latin). So every state runs at 1, 1.5 and 2, and the down state's bottom padding is held to the formula
// max(0, padding.vertical - slack / 2) at each, which proves the scale reached the component.
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Dimensions, StyleSheet } from 'react-native';
import { ConnectionBanner } from '../design/v2/components';
import { DirectionProvider } from '../design/v2/tokens/DirectionProvider';
import { BASE } from '../design/v2/tokens/tokens.generated';

afterEach(() => jest.restoreAllMocks());
const OWN = ['connectionBanner', 'connectionBanner.row', 'connectionBanner.column', 'connectionBanner.actions', 'connectionBanner.retry', 'connectionBanner.retry.box'];
const KEYS = ['padding', 'paddingTop', 'paddingBottom', 'paddingVertical', 'margin', 'marginTop', 'marginBottom', 'marginVertical'];
const cases = [1, 1.5, 2].flatMap((scale) => (['latin', 'hebrew'] as const).flatMap((script) =>
  (['down', 'reconnecting', 'backOnline'] as const).map((state) => [scale, script, state] as const)));

describe('shadow: ConnectionBanner padding at every font scale (RA-13)', () => {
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
    const hosts = tree.root.findAll((n) => typeof n.type === 'string' && OWN.includes(n.props.testID));
    expect(hosts.length).toBeGreaterThan(0);
    for (const n of hosts) {
      const s = (StyleSheet.flatten(n.props.style) ?? {}) as Record<string, unknown>;
      for (const k of KEYS) if (typeof s[k] === 'number') expect([n.props.testID, k, (s[k] as number) >= 0]).toEqual([n.props.testID, k, true]);
    }
    const box = StyleSheet.flatten(tree.root.find((n) => typeof n.type === 'string' && n.props.testID === 'connectionBanner').props.style) as Record<string, number>;
    expect(box.paddingBottom).toBeGreaterThanOrEqual(0);
    if (state !== 'down') expect(box.paddingBottom).toBe(box.paddingTop);
    else {
      const pad = box.paddingTop;
      const slack = Math.max(0, BASE.target.min - BASE.type.ui.label[script].lineHeight * scale);
      expect(box.paddingBottom).toBe(Math.max(0, pad - slack / 2));
    }
    act(() => tree.unmount());
  });
});
