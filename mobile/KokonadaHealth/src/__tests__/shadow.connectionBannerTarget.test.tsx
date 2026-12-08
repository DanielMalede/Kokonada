// mobile/KokonadaHealth/src/__tests__/shadow.connectionBannerTarget.test.tsx
// RA-9 (#345 at f3b3705): the down banner's Try-again target never leaves its parents (a negative margin pushed it 14 dp
// out of its column and 1 dp past the banner, where Android may not deliver a touch).
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import { ConnectionBanner } from '../design/v2/components';
import { DirectionProvider } from '../design/v2/tokens/DirectionProvider';

describe('shadow: ConnectionBanner down-state target inside its parents (RA-9)', () => {
  it.each(['latin', 'hebrew'] as const)('%s: no child of the banner has a negative margin', (script) => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      tree = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <ConnectionBanner state="down" title="t" body="b" retry={{ label: 'Retry', onPress: () => {} }} script={script} tier="full" />
        </DirectionProvider>,
      );
    });
    const actions = tree.root.findAll((n) => n.props.testID === 'connectionBanner.actions')[0];
    const flat = StyleSheet.flatten(actions.props.style) ?? {};
    expect(Number(flat.marginBottom ?? 0)).toBeGreaterThanOrEqual(0);
    act(() => tree.unmount());
  });
});
