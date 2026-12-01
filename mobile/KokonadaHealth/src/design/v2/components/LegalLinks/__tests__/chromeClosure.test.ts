/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { closure, offences, relTo, scan, type Bans } from '../../__tests__/__fixtures__/importClosure.ts';

// The chrome-and-legal lane is presentational, as the controls lane is (controlsClosure.test.ts; F10 R2, R5): every word,
// key lookup and handler is the caller's. So nothing the fifteen entries reach may open a URL (Linking, or a call named
// openURL), draw a spinner, read a copy catalog or a legal module (legalCopy.ts, legalLinks.ts: QA-080). Three more pins:
//   · the legal group (LegalLinks, AiDisclosure) holds no sentence of its own: no string literal with a space in it, so
//     no copy that could name a law, a condition or a health claim enters through them (T11);
//   · the Avatar reaches no Image: never a photo (charter §3, RA-125);
//   · the Google button reaches no spinner and draws only the image it is given (P11 §I).
// One walk over all fifteen, with planted sources that must fail it.

const V2 = path.resolve(__dirname, '../../..');
const rel = relTo(V2);
const ENTRIES = [
  'NavBar/NavBar.tsx', 'NavItem/NavItem.tsx', 'TopBar/TopBar.tsx', 'Avatar/Avatar.tsx', 'ConnectionBanner/ConnectionBanner.tsx', 'StatusMark/StatusMark.tsx',
  'ErrorState/ErrorState.tsx', 'LegalLinks/LegalLinks.tsx', 'VoiceText/VoiceText.tsx', 'AiDisclosure/AiDisclosure.tsx', 'PagerDots/PagerDots.tsx', 'Sheet/Sheet.tsx',
  'EmotionListSheet/EmotionListSheet.tsx', 'GoogleSignInButton/GoogleSignInButton.tsx', 'AppleSignInSlot/AppleSignInSlot.tsx',
];

const BANS: Bans = {
  modules: [/(^|\/)copy(\/|$)/, /(^|\/)i18n(\/|$)/, /(^|\/)locales?(\/|$)/, /(^|\/)legal(\/|$)/, /legalLinks|legalCopy|CopyPort|useCopy/],
  rnNames: new Set(['Linking', 'ActivityIndicator', 'RefreshControl']),
  identifiers: new Set(['Linking', 'openURL', 'useCopy', 'createCopyPort', 'PRIVACY_POLICY_URL', 'TERMS_OF_USE_URL', 'PRIVACY_POLICY_LABEL', 'TERMS_OF_USE_LABEL']),
};

/** The text in a source that reads as words: any string or template piece with a space in it (scan collects JSX text too). */
const sentencesIn = (source: string, file: string) => scan(source, file).strings.filter((s) => /\s/.test(s.trim()));
const sentences = (file: string) => sentencesIn(fs.readFileSync(file, 'utf8'), file);
/** Every non-empty JSX text in a source: in the legal group even one word is copy of its own (#329 RA-5). */
function jsxTexts(source: string, file: string): string[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isJsxText(n) && n.text.trim() !== '') out.push(n.text.trim());
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
/** What the Avatar's closure may never reach: an image of any kind (#329 RA-6). */
const IMAGE_IDS = new Set(['Image', 'ImageBackground', 'FastImage']);
const imageOffences = (s: ReturnType<typeof scan>) => [
  ...s.identifiers.filter((n) => IMAGE_IDS.has(n)).map((n) => `identifier ${n}`),
  ...s.modules.filter((m) => !m.startsWith('.') && /image/i.test(m)).map((m) => `module ${m}`),
];

const q2 = (s: string) => String.fromCharCode(39) + s + String.fromCharCode(39);

describe('the chrome-and-legal lane’s closure is presentational (F10 R2, R5)', () => {
  const files = closure(V2, ...ENTRIES.map((e) => path.join(V2, 'components', e)));

  it('the walk sees the real closure: every entry, the controls they compose, the icon set and the tokens', () => {
    expect([...files.keys()].map(rel)).toEqual(expect.arrayContaining([
      ...ENTRIES.map((e) => `components/${e}`),
      'components/Icon/iconSet.ts', 'components/Button/Button.tsx', 'components/Link/Link.tsx', 'components/ReservedSlot/ReservedSlot.tsx', 'tokens/useTokens.ts',
    ]));
    expect([...files.values()].flatMap((s) => s.rnNames)).toEqual(expect.arrayContaining(['Pressable', 'Image', 'Modal', 'Animated']));
  });

  it('no file in it names Linking, openURL, a spinner, a copy catalog or a legal module', () => {
    const found = [...files.entries()].flatMap(([file, s]) => offences(s, BANS).map((o) => `${rel(file)}: ${o}`));
    expect(found).toEqual([]);
  });

  it('the legal group types no words: no text with a space and no JSX text in LegalLinks or AiDisclosure', () => {
    for (const e of ['LegalLinks/LegalLinks.tsx', 'AiDisclosure/AiDisclosure.tsx']) {
      const file = path.join(V2, 'components', e);
      const source = fs.readFileSync(file, 'utf8');
      expect([e, sentences(file), jsxTexts(source, file)]).toEqual([e, [], []]);
    }
  });

  it.each([
    ['JSX text of one word', "import { Text } from 'react-native';\nexport const L = () => <Text>" + 'Privacy' + '</Text>;', 'jsx'],
    ['a template with a substitution', 'export const l = (x: string) => `Read the ${x} ' + 'terms`;', 'sentence'],
    ['a spaced string', 'export const l = ' + q2('An example sentence') + ';', 'sentence'],
  ])('flags a planted legal component with %s', (_label, source, kind) => {
    const file = path.join(V2, 'components', 'LegalLinks', 'planted.tsx');
    expect((kind === 'jsx' ? jsxTexts(source, file) : sentencesIn(source, file)).length).toBeGreaterThan(0);
  });

  it('the Avatar reaches no image of any kind: never a photo (no Image, ImageBackground, FastImage, no image package)', () => {
    const avatar = closure(V2, path.join(V2, 'components', 'Avatar', 'Avatar.tsx'));
    expect([...avatar.values()].flatMap(imageOffences)).toEqual([]);
    expect([...avatar.values()].flatMap((s) => s.identifiers)).not.toContain('uri');
  });

  it.each([
    ['ImageBackground', "import { ImageBackground } from 'react-native';", 'identifier ImageBackground'],
    ['RN.Image through a namespace', "import * as RN from 'react-native';\nexport const A = () => <RN.Image />;", 'identifier Image'],
    ['an image package', "import FI from 'react-native-fast-" + "image';", 'module react-native-fast-image'],
  ])('flags a planted Avatar that reaches %s', (_label, source, offence) => {
    expect(imageOffences(scan(source, path.join(V2, 'components', 'Avatar', 'planted.tsx')))).toContain(offence);
  });

  const q = String.fromCharCode(39);
  const from = (what: string, spec: string) => 'import ' + what + ' from ' + q + spec + q + ';';
  it.each([
    ['Linking', from('{ Linking }', 'react-native'), 'react-native Linking'],
    ['a spinner', from('{ ActivityIndicator }', 'react-native'), 'react-native ActivityIndicator'],
    ['openURL by any route', 'export const go = (u: string) => (globalThis as any).' + 'open' + 'URL(u);', 'identifier openURL'],
    ['the legal copy', from('{ x }', '../../../../legal/' + 'legalCopy'), 'module ../../../../legal/legalCopy'],
    ['a bound legal label', 'export const l = ' + 'PRIVACY_POLICY' + '_LABEL;', 'identifier PRIVACY_POLICY_LABEL'],
  ])('flags a planted file that reaches %s', (_label, source, offence) => {
    expect(offences(scan(source, path.join(V2, 'components', 'LegalLinks', 'planted.tsx')), BANS)).toContain(offence);
  });

  it('flags a planted legal component that types a sentence of its own', () => {
    const planted = 'export const line = ' + q + 'An ' + 'example sentence' + q + ';';
    expect(scan(planted, path.join(V2, 'components', 'AiDisclosure', 'planted.tsx')).strings.filter((s) => /\s/.test(s))).toHaveLength(1);
  });
});
