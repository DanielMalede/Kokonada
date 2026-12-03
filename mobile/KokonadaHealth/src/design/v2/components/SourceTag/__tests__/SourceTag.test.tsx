import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { SourceTag } from '../SourceTag.tsx';

// SourceTag (F10 G8-6; P3 §2 item 9; RB2-P3-3): one line of meta text that names the provider's state (provider.beta).
//   · The meta role (ui.caption: the type tokens have no ui.meta yet, UI-454), text.secondary, at the start; never capped.
//   · The words are the caller's (provider.beta, a G5 sentence); the tag types none. It never infers the provider: the
//     page renders it only on the Spotify adapter's view (provider !== 'none').
//   · Plain text: no role, no live region.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};

describe('SourceTag', () => {
  it.each(['latin', 'hebrew'] as const)('%s: the caller’s words in the meta role, text.secondary, never capped, no role', (script) => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="light">
          <SourceTag label="Playing through Spotify is in testing." script={script} />
        </DirectionProvider>,
      );
    });
    const text = r.root.find((n) => typeof n.type === 'string' && n.props.testID === 'sourceTag');
    const t = BASE.type.ui.caption[script];
    expect(text.props.children).toBe('Playing through Spotify is in testing.');
    expect(flat(text)).toMatchObject({ fontSize: t.size, lineHeight: t.lineHeight, color: DIRECTIONS.abyss.color.light.text.secondary.hex });
    expect([text.props.accessibilityRole, text.props.accessibilityLiveRegion, text.props.numberOfLines]).toEqual([undefined, undefined, undefined]);
    act(() => r.unmount());
  });
});
