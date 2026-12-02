import React from 'react';
import { StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { Button } from '../../Button/Button.tsx';
import { EmptyState, type EmptyStateProps } from '../EmptyState.tsx';

// EmptyState (F10; P3 §3 foreign, notInstalled, needsSignIn, noProvider, nothing playing; P7 §3 no source): a page's
// honest "nothing here", with at most one way on.
//   · An optional title in ui.title, text.primary, a header; spacing 3 (8); the body in ui.body, text.secondary; both
//     centred and never capped. Every word is the caller's.
//   · Then spacing 7 (24) and either the caller's action (a Button, secondary unless the caller asks another variant) or
//     the caller's reserved place (P7: a reservedPlace in B2, an inert outline in the lab, nothing in app builds), never
//     both; or nothing.
//   · No glyph, no illustration, no live region, no alert.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const C = DIRECTIONS.abyss.color.dark;

function mount(props: Partial<EmptyStateProps>) {
  const all: EmptyStateProps = { body: 'Nothing is playing.', script: 'latin', tier: 'full', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <EmptyState {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `emptyState${sub}`);
  const has = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `emptyState${sub}`).length > 0;
  return { r, byId, has, unmount: () => act(() => r.unmount()) };
}

describe('EmptyState', () => {
  it('the title (a header) in ui.title, text.primary, 8 over the body in ui.body, text.secondary, both centred and never capped', () => {
    const view = mount({ title: 'Nothing playing' });
    const title = view.byId('.title');
    const body = view.byId('.body');
    expect([title.props.children, title.props.accessibilityRole, body.props.children]).toEqual(['Nothing playing', 'header', 'Nothing is playing.']);
    expect(flat(title)).toMatchObject({ fontSize: BASE.type.ui.title.latin.size, color: C.text.primary.hex, textAlign: 'center' });
    expect(flat(body)).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: C.text.secondary.hex, textAlign: 'center', marginTop: BASE.spacing['3'] });
    for (const n of [title, body]) expect([n.props.numberOfLines, n.props.accessibilityLiveRegion]).toEqual([undefined, undefined]);
    view.unmount();
  });

  it('no title: the body alone, with no gap above it', () => {
    const view = mount({});
    expect(view.has('.title')).toBe(false);
    expect(flat(view.byId('.body')).marginTop).toBe(0);
    view.unmount();
  });

  it('an action: a secondary Button 24 under the body, the caller’s label and handler; another variant when asked', () => {
    const onPress = jest.fn();
    const view = mount({ action: { label: 'Go to Session', onPress } });
    const button = view.r.root.findByType(Button);
    expect([button.props.label, button.props.variant, button.props.onPress]).toEqual(['Go to Session', 'secondary', onPress]);
    expect(flat(view.byId('.action'))).toMatchObject({ marginTop: BASE.spacing['7'] });
    view.unmount();
    const ink = mount({ action: { label: 'More like this', onPress, variant: 'ink' } });
    expect(ink.r.root.findByType(Button).props.variant).toBe('ink');
    ink.unmount();
  });

  it('a reserved place instead of an action: the caller’s node, 24 under the body, and no Button', () => {
    const view = mount({ reserved: <View testID="the.reservedPlace" /> });
    expect(view.r.root.findAllByType(Button)).toHaveLength(0);
    expect(view.r.root.findAll((n) => n.props.testID === 'the.reservedPlace').length).toBeGreaterThan(0);
    expect(flat(view.byId('.action'))).toMatchObject({ marginTop: BASE.spacing['7'] });
    view.unmount();
  });

  it('neither: nothing under the body', () => {
    const view = mount({});
    expect(view.has('.action')).toBe(false);
    view.unmount();
  });
});
