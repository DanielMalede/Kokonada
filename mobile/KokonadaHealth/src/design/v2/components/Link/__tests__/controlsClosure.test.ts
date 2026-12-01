/// <reference types="node" />
import * as path from 'path';
import { closure, offences, relTo, scan, type Bans } from '../../__tests__/__fixtures__/importClosure.ts';

// The controls lane is presentational (F10 R2): every label and handler is the caller's, so nothing the controls reach may
// open a URL (Linking, or a call named openURL), read a copy catalog or a legal module. One walk over all twelve entries,
// with planted sources that must fail it, as InlineNotice's closure test does. It lives with Link, the control that most invites a URL.

const V2 = path.resolve(__dirname, '../../..');
const rel = relTo(V2);
const ENTRIES = ['Icon/Icon.tsx', 'Text/Text.tsx', 'Heading/Heading.tsx', 'Link/Link.tsx', 'Button/Button.tsx', 'IconButton/IconButton.tsx', 'Checkbox/Checkbox.tsx',
  'TextField/TextField.tsx', 'ProgressText/ProgressText.tsx', 'Announcer/Announcer.tsx', 'ScreenFrame/ScreenFrame.tsx', 'ReservedSlot/ReservedSlot.tsx'];

const BANS: Bans = {
  modules: [/(^|\/)copy(\/|$)/, /(^|\/)i18n(\/|$)/, /(^|\/)locales?(\/|$)/, /(^|\/)legal(\/|$)/, /legalLinks|legalCopy|CopyPort|useCopy/],
  rnNames: new Set(['Linking', 'ActivityIndicator', 'RefreshControl']),
  identifiers: new Set(['Linking', 'openURL', 'openLegalDoc', 'useCopy', 'createCopyPort', 'PRIVACY_POLICY_URL', 'TERMS_OF_USE_URL']),
};

describe('the controls lane’s closure is presentational (F10 R2, R5)', () => {
  const files = closure(V2, ...ENTRIES.map((e) => path.join(V2, 'components', e)));

  it('the walk sees the real closure: every entry, the icon set, the tokens and the faces', () => {
    expect([...files.keys()].map(rel)).toEqual(expect.arrayContaining([...ENTRIES.map((e) => `components/${e}`), 'components/Icon/iconSet.ts', 'tokens/useTokens.ts', 'typeface/faces.ts']));
    expect([...files.values()].flatMap((s) => s.rnNames)).toEqual(expect.arrayContaining(['Pressable', 'TextInput', 'View', 'AccessibilityInfo']));
  });

  it('no file in it names Linking, a spinner, a copy catalog or a legal module', () => {
    const found = [...files.entries()].flatMap(([file, s]) => offences(s, BANS).map((o) => `${rel(file)}: ${o}`));
    expect(found).toEqual([]);
  });

  const q = String.fromCharCode(39);
  const from = (what: string, spec: string) => 'import ' + what + ' from ' + q + spec + q + ';';
  it.each([
    ['Linking', from('{ Linking }', 'react-native'), 'react-native Linking'],
    ['a spinner', from('{ ActivityIndicator }', 'react-native'), 'react-native ActivityIndicator'],
    ['openURL by any route', 'export const go = (u: string) => (globalThis as any).' + 'open' + 'URL(u);', 'identifier openURL'],
    ['the copy port', from('{ useCopy }', '../../copy/' + 'useCopy.ts'), 'module ../../copy/useCopy.ts'],
    ['the app’s legal links', from('{ PRIVACY_POLICY_URL }', '../../../../' + 'legal/legalLinks'), 'module ../../../../legal/legalLinks'],
  ])('flags a planted file that reaches %s', (_label, source, offence) => {
    expect(offences(scan(source, path.join(V2, 'components', 'Link', 'planted.tsx')), BANS)).toContain(offence);
  });
});
