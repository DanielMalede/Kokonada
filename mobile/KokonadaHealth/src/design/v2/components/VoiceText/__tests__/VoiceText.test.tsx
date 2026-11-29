import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { BUNDLED_FACES, fontFace } from '../../../typeface/faces.ts';
import { VoiceText, type VoiceTextProps } from '../VoiceText.tsx';

// VoiceText (F10 group C): the voice, Bellefair, only at the voice roles and never below type.voice.minSize (the
// designer's inventory: "VoiceText (≥24 only)"). P10 §1 item 3: the step line, voice.m, text.primary, centred; P11 S.1:
// the tagline, voice.m, centred. Never capped (P10 §5, QA-013); its words are the caller's.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const VOICE = BUNDLED_FACES.find((f) => f.family === BASE.type.face.voice)!;

function mount(props: VoiceTextProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <VoiceText {...props} />
      </DirectionProvider>,
    );
  });
  const node = r.root.find((n) => isHost(n) && n.props.testID === (props.testID ?? 'voiceText'));
  return { node, unmount: () => act(() => r.unmount()) };
}

describe('VoiceText', () => {
  it.each(['latin', 'hebrew'] as const)('voice.m in %s: the bundled voice face, the token size, line height and tracking, in text.primary', (script) => {
    const view = mount({ children: 'Place a point for how you feel right now.', script });
    const t = BASE.type.voice.m[script];
    expect(flat(view.node)).toMatchObject({ ...fontFace(BASE.type.face.voice, VOICE.weight), fontSize: t.size, lineHeight: t.lineHeight, letterSpacing: t.tracking * t.size, color: T.color.dark.text.primary.hex });
    expect(view.node.props.children).toBe('Place a point for how you feel right now.');
    view.unmount();
  });

  it('voice.l is the direction’s', () => {
    const view = mount({ children: 'x', script: 'latin', size: 'l' });
    const t = T.type.voice.l.latin;
    expect(flat(view.node)).toMatchObject({ fontSize: t.size, lineHeight: t.lineHeight, letterSpacing: t.tracking * t.size });
    view.unmount();
  });

  it('every voice role it can set is at least type.voice.minSize, in both scripts', () => {
    for (const script of ['latin', 'hebrew'] as const) {
      expect(BASE.type.voice.m[script].size).toBeGreaterThanOrEqual(BASE.type.voice.minSize);
      expect(T.type.voice.l[script].size).toBeGreaterThanOrEqual(BASE.type.voice.minSize);
    }
  });

  it.each(['dark', 'light'] as const)('%s: centred by default, at the start when asked, the ink asked for', (face) => {
    const centred = mount({ children: 'x', script: 'latin' }, face);
    expect(flat(centred.node).textAlign).toBe('center');
    centred.unmount();
    const start = mount({ children: 'x', script: 'latin', align: 'start', tone: 'secondary' }, face);
    expect(flat(start.node)).toMatchObject({ textAlign: 'left', color: T.color[face].text.secondary.hex });
    start.unmount();
  });

  it('never capped, scaled down or ellipsised, and plain text (no role, no live region)', () => {
    const view = mount({ children: 'x', script: 'hebrew' });
    for (const p of ['numberOfLines', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier', 'ellipsizeMode', 'accessibilityRole', 'accessibilityLiveRegion']) {
      expect([p, view.node.props[p]]).toEqual([p, undefined]);
    }
    view.unmount();
  });
});
