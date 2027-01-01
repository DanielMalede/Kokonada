// UI-1151 (row 37), prototype L626 and L632: every section of a document stands under a hairline, the first one too; "אודות" has no row of its own for
// the fonts (the licences row names them and the licences page carries their notices).
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { accountMount } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { AboutScreen } from '../AboutScreen';
import { DocScreen } from '../DocScreen';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');
const hosts = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

describe('the documents and "אודות", small looks', () => {
  it.each(['privacy', 'terms', 'a11y'] as const)('%s: its first section has the hairline over it like the others', async (id) => {
    const h = await accountMount();
    h.s().openDoc(id);
    const r = await h.mount(<DocScreen />);
    const sections = hosts(r.root, 'doc-section');
    expect(sections.length).toBeGreaterThan(0);
    for (const s of sections) expect(StyleSheet.flatten(s.props.style).borderTopWidth).toBeGreaterThan(0);
  });

  it('the licences page: the fonts section, the first, has it too', async () => {
    const h = await accountMount();
    h.s().openDoc('licenses');
    const r = await h.mount(<DocScreen />);
    const first = hosts(r.root, 'doc-section')[0];
    expect(StyleSheet.flatten(first.props.style).borderTopWidth).toBeGreaterThan(0);
  });

  it('"אודות" has no row for the fonts, and the licences row still names them', async () => {
    const h = await accountMount();
    const r = await h.mount(<AboutScreen />);
    const lines = r.root.findAllByType(Text).map((n) => ([] as unknown[]).concat(n.props.children).join(''));
    expect(lines).toContain(he('about.licenses.sub')); // the lines are read whole: the licences line has the word "גופנים" in it
    expect(lines).not.toContain('גופנים');
    expect(lines.filter((l) => /Bellefair/.test(l))).toHaveLength(1);
    expect(texts(r.root)).toContain(he('about.licenses.sub'));
    expect(he('about.licenses.sub')).toMatch(/Heebo/);
  });
});
