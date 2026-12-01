import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, type Face } from '../../../tokens/tokens.generated.ts';
import { LegalLinks, type LegalLinksProps } from '../LegalLinks.tsx';

// LegalLinks (F10 group F; P1 A.1 item 6, P11 S.1 item 3): the row of legal documents, each a Link (ui.body, text.primary,
// underlined, a row of at least 48), side by side 24 apart and wrapping. It carries no copy of its own: the labels are
// the bound PRIVACY_POLICY_LABEL / TERMS_OF_USE_LABEL the caller passes, the hint is the caller's legal.reader.hint, and a
// press hands the document's name to the caller's opener (ShellPorts.links.openLegalDoc), never a URL.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';

function mount(props: LegalLinksProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <LegalLinks {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'legalLinks';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const press = (sub: string) => act(() => r.root.find((n) => !isHost(n) && n.props.testID === `${id}${sub}` && typeof n.props.onPress === 'function').props.onPress());
  const links = () => r.root.findAll((n) => isHost(n) && n.props.accessibilityRole === 'link');
  return { byId, press, links, unmount: () => act(() => r.unmount()) };
}

const PRIVACY = { doc: 'privacy', label: 'PRIVACY-LABEL' } as const;
const TERMS = { doc: 'terms', label: 'TERMS-LABEL' } as const;

describe('LegalLinks', () => {
  it('one Link per document, in the caller’s order, each labelled with the caller’s bound label', () => {
    const view = mount({ items: [PRIVACY, TERMS], onOpen: jest.fn(), hint: 'READER-HINT', script: 'latin' });
    expect(view.links()).toHaveLength(2);
    expect(view.byId('.privacy.label').props.children).toBe('PRIVACY-LABEL');
    expect(view.byId('.terms.label').props.children).toBe('TERMS-LABEL');
    view.unmount();
  });

  it('a press hands the document’s name to the caller’s opener, once, and nothing else', () => {
    const onOpen = jest.fn();
    const view = mount({ items: [PRIVACY, TERMS], onOpen, hint: 'READER-HINT', script: 'latin' });
    view.press('.terms');
    view.press('.privacy');
    expect(onOpen.mock.calls).toEqual([['terms'], ['privacy']]);
    view.unmount();
  });

  it('every link carries the caller’s hint (legal.reader.hint), never one of its own', () => {
    const view = mount({ items: [PRIVACY, TERMS], onOpen: jest.fn(), hint: 'READER-HINT', script: 'hebrew' });
    expect(view.links().map((n) => n.props.accessibilityHint)).toEqual(['READER-HINT', 'READER-HINT']);
    view.unmount();
  });

  it('side by side, 24 apart, wrapping when they do not fit; each row at least target.min', () => {
    const view = mount({ items: [PRIVACY, TERMS], onOpen: jest.fn(), hint: 'h', script: 'latin' });
    expect(flat(view.byId(''))).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', columnGap: BASE.spacing['7'] });
    for (const n of view.links()) expect(flat(n).minHeight).toBe(BASE.target.min);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: one item is a single link (the age page’s privacy row)', (face) => {
    const view = mount({ items: [PRIVACY], onOpen: jest.fn(), hint: 'h', script: 'latin' }, face);
    expect(view.links()).toHaveLength(1);
    view.unmount();
  });

  it('the pair is typed privacy then terms: two links to one document never compile (#329 RA-9)', () => {
    const ok: LegalLinksProps['items'][] = [[PRIVACY], [PRIVACY, TERMS]];
    // @ts-expect-error the same document twice: a duplicate key and two links to one document
    const twice: LegalLinksProps['items'] = [PRIVACY, PRIVACY];
    // @ts-expect-error terms before privacy
    const swapped: LegalLinksProps['items'] = [TERMS, PRIVACY];
    // @ts-expect-error terms alone: the one-link row is the age page's privacy link
    const termsOnly: LegalLinksProps['items'] = [TERMS];
    expect([ok.length, twice.length, swapped.length, termsOnly.length]).toEqual([2, 2, 2, 1]);
  });
});
