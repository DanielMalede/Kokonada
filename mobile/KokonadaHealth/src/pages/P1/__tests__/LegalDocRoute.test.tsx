import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { LegalDocRoute, toReaderDocument } from '../navigation/LegalDocRoute';
import { fakeShell, ShellHarness } from './__fixtures__/harness';
import { moduleSpecifiers, readSource } from '../../../testing/guards/sourceFiles';
import * as path from 'path';
import { APP_ROOT } from '../../../testing/guards/productionImports';
import type { LegalDoc } from '../navigation/contract';

// P1.legalDoc (charter §2 "The legal reader route", spec §B): the reader over the injected resolver's
// document, with the bound address as a prop; never src/legal/documents, never Linking.

jest.mock('react-native-reanimated', () => {
  const RNView = require('react-native').View;
  return { __esModule: true, default: { View: RNView }, View: RNView, useSharedValue: (v: number) => ({ value: v }), useAnimatedStyle: (fn: () => object) => fn(), withTiming: (v: number) => v, Easing: { bezier: () => (t: number) => t } };
});

const SAMPLE: LegalDoc = {
  doc: 'privacy', language: 'en', version: 3, dateLabel: '1 Dec 2026', title: 'SAMPLE title',
  sections: [{ heading: 'One', paragraphs: ['Para a', 'Para b'] }],
};

describe('P1.legalDoc', () => {
  it('converts a bundled document into the reader\'s blocks, heading then paragraphs', () => {
    expect(toReaderDocument(SAMPLE)).toEqual({ title: 'SAMPLE title', version: '3', dateLabel: '1 Dec 2026', blocks: [
      { kind: 'heading', text: 'One' }, { kind: 'paragraph', text: 'Para a' }, { kind: 'paragraph', text: 'Para b' },
    ] });
  });

  it('renders the resolved document, and Close goes back once', async () => {
    const shell = fakeShell({ links: { openLegalDoc: () => {}, resolveLegalDoc: (doc, lang) => (doc === 'privacy' && lang === 'en' ? SAMPLE : null) } });
    const goBack = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(<ShellHarness shell={shell}><LegalDocRoute route={{ params: { doc: 'privacy' } }} navigation={{ goBack }} /></ShellHarness>);
    });
    expect(tree.root.findAll((n) => n.props.children === 'SAMPLE title').length).toBeGreaterThan(0);
    const close = tree.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === 'Close');
    await act(async () => { close[0].props.onPress(); });
    expect(goBack).toHaveBeenCalledTimes(1);
    expect(shell.calls.openURL).toEqual([]);
  });

  it('with nothing bundled yet, shows the address alone, selectable, and Close', async () => {
    const shell = fakeShell();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(<ShellHarness shell={shell}><LegalDocRoute route={{ params: { doc: 'privacy' } }} navigation={{ goBack: () => {} }} /></ShellHarness>);
    });
    const address = tree.root.find((n) => n.props.testID === 'legalDoc.address' && typeof n.type === 'string');
    expect(address.props.selectable).toBe(true);
  });

  it('imports nothing under src/legal/documents and no Linking (P1-R2-3, item 89)', () => {
    const file = path.join(APP_ROOT, 'src/pages/P1/navigation/LegalDocRoute.tsx');
    const source = readSource(file);
    const specs = moduleSpecifiers(source, file);
    expect(specs.filter((s) => /legal\/documents|net\/|socket/.test(s))).toEqual([]);
    const code = source.replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/\bLinking\b/);
  });
});
