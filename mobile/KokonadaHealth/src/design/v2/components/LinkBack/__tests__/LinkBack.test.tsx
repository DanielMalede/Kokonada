import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { Icon } from '../../Icon/Icon.tsx';
import { LRI, PDI } from '../../LegalReader/legalDocument.ts';
import { LinkBack, type LinkBackProps } from '../LinkBack.tsx';

// LinkBack (F10 G8-6; P3 §3 "LinkBack", P2 spec §8 row 2; DEC-193, MB-070): the way to the exact item in Spotify.
//   · ui.label (500), text.primary, underlined, with a trailing link-out glyph; a target of at least 48 each way.
//   · Its label is the caller's locked one (OPEN SPOTIFY, GET SPOTIFY FREE: never translated), LTR-isolated so a Hebrew
//     page never reorders it; the accessible name is the bare label.
//   · It renders only after the install probe: a null label (the probe has not answered) draws nothing, never a guess,
//     so the wrong label never flashes.
//   · Presentational: the caller's handler opens the item's URI or the store listing; it opens nothing itself and holds
//     no address (b2Closure.test.ts). Keyboard or D-pad focus draws the focus ring.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: Partial<LinkBackProps> = {}, face: Face = 'dark') {
  const all: LinkBackProps = { label: 'OPEN SPOTIFY', script: 'latin', onPress: jest.fn(), ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <LinkBack {...all} />
      </DirectionProvider>,
    );
  });
  const id = all.testID ?? 'linkBack';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  return { r, all, byId, pressable, unmount: () => act(() => r.unmount()) };
}

describe('LinkBack', () => {
  it.each(['latin', 'hebrew'] as const)('%s page: ui.label (500) in text.primary, underlined, the locked label LTR-isolated and never capped', (script) => {
    const view = mount({ script, label: 'GET SPOTIFY FREE' });
    const t = BASE.type.ui.label[script];
    const label = view.byId('.label');
    expect(label.props.children).toBe(`${LRI}GET SPOTIFY FREE${PDI}`);
    expect(flat(label)).toMatchObject({ ...fontFace(BASE.type.face.ui, 500), fontSize: t.size, lineHeight: t.lineHeight, color: T.color.dark.text.primary.hex, textDecorationLine: 'underline' });
    for (const prop of ['numberOfLines', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier']) expect([prop, label.props[prop]]).toEqual([prop, undefined]);
    view.unmount();
  });

  it('the trailing link-out glyph, after the label, in text.primary, hidden from TalkBack', () => {
    const view = mount();
    const row = view.byId('.row');
    const kids = row.children as Node[];
    expect((kids[0] as Node).props.testID).toBe('linkBack.label');
    const glyph = view.r.root.findByType(Icon);
    expect([glyph.props.name, glyph.props.tone]).toEqual(['link-out', 'primary']);
    view.unmount();
  });

  it('the link role named by the bare label, the caller’s hint, a target of at least 48 each way', () => {
    const view = mount({ accessibilityHint: 'Opens Spotify' });
    const root = view.byId('');
    expect([root.props.accessibilityRole, root.props.accessibilityLabel, root.props.accessibilityHint]).toEqual(['link', 'OPEN SPOTIFY', 'Opens Spotify']);
    expect(flat(root)).toMatchObject({ minHeight: BASE.target.min, minWidth: BASE.target.min });
    view.unmount();
  });

  it('a press is the caller’s, once per press', () => {
    const view = mount();
    act(() => view.pressable().props.onPress());
    expect(view.all.onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('before the install probe answers (label null) it draws nothing at all, never a guessed label', () => {
    const view = mount({ label: null });
    expect(view.r.toJSON()).toBeNull();
    view.unmount();
  });

  it('keyboard or D-pad focus draws the focus ring; blur removes it', () => {
    const view = mount();
    expect(view.r.root.findAll((n) => isHost(n) && n.props.testID === 'linkBack.focusRing')).toHaveLength(0);
    act(() => view.pressable().props.onFocus());
    expect(view.byId('.focusRing')).toBeTruthy();
    act(() => view.pressable().props.onBlur());
    expect(view.r.root.findAll((n) => isHost(n) && n.props.testID === 'linkBack.focusRing')).toHaveLength(0);
    view.unmount();
  });
});
