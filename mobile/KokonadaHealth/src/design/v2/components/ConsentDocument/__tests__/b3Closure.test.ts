/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { offences, relTo, scan, type Bans, type Scan } from '../../__tests__/__fixtures__/importClosure.ts';

// The B3 lane (PR-F10-B3) is presentational, as the B1 and B2 lanes are: every word, key lookup and handler is the
// caller's. One walk over its six components, each check with planted sources that must fail it.
//   · Nothing it reaches opens a URL, draws a spinner, reads a copy catalog or a legal module, persists anything, asks for
//     an OS permission, reaches a health or BLE library, or plays a haptic (no haptics anywhere in B3, P5 §0.8).
//   · The consent surfaces and the Dialog type no words (T11): no text with a space and no JSX text in ConsentChoicePair,
//     ConsentDocument or Dialog. Their words come from the page's keys.
//   · Nothing preselects or nudges (DEC-074, QA-138; items 112, 119, 145): ConsentChoicePair names no selected, checked,
//     default or first-focus state, and no tint.
//   · The Dialog is hosted in a React Native Modal and nothing in it is iOS-only: it names Modal and onShow, and never
//     accessibilityViewIsModal or Platform.
//   · The static ones never animate (R5, P8 §2): Skeleton's, MarkChip's and MomentMark's closures reach no Animated and no
//     Reanimated.
//   · The lane stays inside src/design/v2 (isolation.test.ts): MomentMark places its beads with the hero group's own reading
//     of a tap, never by importing wheelGeometry, so the walk reaches no file outside v2.

const SRC = path.resolve(__dirname, '../../../../..');
const V2 = path.join(SRC, 'design', 'v2');
const COMPONENTS = path.join(V2, 'components');
const rel = relTo(SRC);
const ENTRIES = [
  'ConsentChoicePair/ConsentChoicePair.tsx', 'ConsentDocument/ConsentDocument.tsx', 'Dialog/Dialog.tsx', 'MarkChip/MarkChip.tsx', 'MomentMark/MomentMark.tsx', 'Skeleton/Skeleton.tsx',
];
const entry = (e: string) => path.join(COMPONENTS, e);

/** The closure walk, resolving a specifier without its extension as Metro does (wheelGeometry names its import bare). */
function walk(...entries: string[]): Map<string, Scan> {
  const seen = new Map<string, Scan>();
  const queue = [...entries];
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    const s = scan(fs.readFileSync(file, 'utf8'), file);
    seen.set(file, s);
    for (const spec of s.modules) {
      if (!spec.startsWith('.')) continue;
      const base = path.resolve(path.dirname(file), spec);
      const target = [base, `${base}.ts`, `${base}.tsx`].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
      if (target === undefined) throw new Error(`${rel(file)} names ${spec}, which does not exist`);
      queue.push(target);
    }
  }
  return seen;
}

const BANS: Bans = {
  modules: [
    /(^|\/)copy(\/|$)/, /(^|\/)i18n(\/|$)/, /(^|\/)locales?(\/|$)/, /(^|\/)legal(\/|$)/, /legalLinks|legalCopy|CopyPort|useCopy/,
    /async-storage|mmkv|encrypted-storage|keychain|sqlite|react-native-fs/i, /react-native-ble-plx|react-native-health-connect/, /(^|\/)(state|app|health|playback)\//,
    /haptic/i,
  ],
  rnNames: new Set(['Linking', 'ActivityIndicator', 'RefreshControl', 'PermissionsAndroid', 'AsyncStorage', 'Vibration']),
  identifiers: new Set(['Linking', 'openURL', 'useCopy', 'createCopyPort', 'PermissionsAndroid', 'AsyncStorage', 'Vibration']),
};

// A word beside a space, untrimmed, so a template's literal piece ('Delete ' before a substitution) counts too.
const sentences = (source: string, file: string) => scan(source, file).strings.filter((s) => /\S\s|\s\S/.test(s));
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
const words = (source: string, file: string) => [...sentences(source, file), ...jsxTexts(source, file)];

/** A state that would preselect or lean one choice (DEC-074, QA-138). */
const NUDGE = new Set(['selected', 'checked', 'defaultChecked', 'defaultValue', 'preselected', 'hasTVPreferredFocus', 'autoFocus', 'tint', 'accent']);
const nudges = (s: Scan) => s.identifiers.filter((n) => NUDGE.has(n));
/** Anything iOS-only, or a platform branch, in the Dialog. */
const iosOnly = (s: Scan) => [...s.identifiers.filter((n) => n === 'accessibilityViewIsModal'), ...s.rnNames.filter((n) => n === 'Platform').map((n) => `react-native ${n}`)];
/** What never animates may not reach these. */
const motion = (s: Scan) => [...s.rnNames.filter((n) => n === 'Animated').map((n) => `react-native ${n}`), ...s.modules.filter((m) => /reanimated|(^|\/)moti(\/|$)|lottie/i.test(m)).map((m) => `module ${m}`)];

const q = String.fromCharCode(39);
const from = (what: string, spec: string) => 'import ' + what + ' from ' + q + spec + q + ';';
const planted = (dir: string) => path.join(COMPONENTS, dir, 'planted.tsx');
const read = (e: string) => fs.readFileSync(entry(e), 'utf8');

describe('the B3 lane’s closure is presentational', () => {
  const files = walk(...ENTRIES.map(entry));
  const outside = [...files.keys()].map(rel).filter((f) => !f.startsWith('design/v2/'));

  it('the walk sees the real closure: every entry, the parts they compose, the reader’s spacing, the bead’s colour and the tokens', () => {
    expect([...files.keys()].map(rel)).toEqual(expect.arrayContaining([
      ...ENTRIES.map((e) => `design/v2/components/${e}`),
      'design/v2/components/Button/FocusRing.tsx', 'design/v2/components/LegalReader/readerSpace.ts', 'design/v2/components/ProgressText/ProgressText.tsx',
      'design/v2/components/Bead/beadModel.ts', 'design/v2/components/Icon/iconSet.ts', 'design/v2/tokens/useTokens.ts',
    ]));
    expect([...files.values()].flatMap((s) => s.rnNames)).toEqual(expect.arrayContaining(['Modal', 'Pressable', 'ScrollView', 'Image']));
  });

  it('it reaches no file outside src/design/v2', () => {
    expect(outside).toEqual([]);
  });

  it('no file in it opens a URL, draws a spinner, reads copy or legal modules, persists, asks a permission, reaches health code or plays a haptic', () => {
    const found = [...files.entries()].flatMap(([file, s]) => offences(s, BANS).map((o) => `${rel(file)}: ${o}`));
    expect(found).toEqual([]);
  });

  it.each(['ConsentChoicePair/ConsentChoicePair.tsx', 'ConsentDocument/ConsentDocument.tsx', 'Dialog/Dialog.tsx'])('%s types no words: no text with a space and no JSX text (T11)', (e) => {
    expect(words(read(e), entry(e))).toEqual([]);
  });

  it('ConsentChoicePair names no selected, checked, default, first-focus or tinted state', () => {
    const e = 'ConsentChoicePair/ConsentChoicePair.tsx';
    expect(nudges(scan(read(e), entry(e)))).toEqual([]);
  });

  it('the Dialog is hosted in a Modal, focuses on its onShow, and names nothing iOS-only', () => {
    const s = scan(read('Dialog/Dialog.tsx'), entry('Dialog/Dialog.tsx'));
    expect(s.rnNames).toEqual(expect.arrayContaining(['Modal']));
    expect(s.identifiers).toEqual(expect.arrayContaining(['onShow', 'onRequestClose', 'persistentScrollbar']));
    expect(iosOnly(s)).toEqual([]);
  });

  it.each(['Skeleton/Skeleton.tsx', 'MarkChip/MarkChip.tsx', 'MomentMark/MomentMark.tsx'])('%s never animates: its closure reaches no Animated and no Reanimated', (e) => {
    const own = walk(entry(e));
    expect([...own.entries()].flatMap(([file, s]) => motion(s).map((m) => `${rel(file)}: ${m}`))).toEqual([]);
  });

  it.each([
    ['Linking', from('{ Linking }', 'react-native'), 'react-native Linking'],
    ['a spinner', from('{ ActivityIndicator }', 'react-native'), 'react-native ActivityIndicator'],
    ['openURL by any route', 'export const go = (u: string) => (globalThis as any).' + 'open' + 'URL(u);', 'identifier openURL'],
    ['storage', from('AS', '@react-native-async-' + 'storage/async-storage'), 'module @react-native-async-storage/async-storage'],
    ['a permission', from('{ PermissionsAndroid }', 'react-native'), 'react-native PermissionsAndroid'],
    ['the health lane', from('{ x }', '../../../../health/' + 'healthLane'), 'module ../../../../health/healthLane'],
    ['the legal copy', from('{ x }', '../../../../legal/' + 'legalCopy'), 'module ../../../../legal/legalCopy'],
    ['a copy catalog', from('{ x }', '../../copy/' + 'catalog'), 'module ../../copy/catalog'],
    ['a vibration', from('{ Vibration }', 'react-native'), 'react-native Vibration'],
    ['a haptic module', from('{ h }', '../../../' + 'haptics'), 'module ../../../haptics'],
  ])('flags a planted file that reaches %s', (_label, source, offence) => {
    expect(offences(scan(source, planted('Dialog')), BANS)).toContain(offence);
  });

  it.each([
    ['JSX text of one word', "import { Text } from 'react-native';\nexport const L = () => <Text>" + 'Agree' + '</Text>;'],
    ['a spaced string', 'export const l = ' + q + 'I ' + 'agree' + q + ';'],
    ['a template with words', 'export const l = (n: number) => `' + 'Delete ' + '${n} readings`;'],
  ])('flags a planted consent surface with %s', (_label, source) => {
    expect(words(source, planted('ConsentChoicePair')).length).toBeGreaterThan(0);
  });

  it.each([
    ['a selected state', 'export const s = { ' + 'selected' + ': true };'],
    ['a first focus', "import { Pressable } from 'react-native';\nexport const P = () => <Pressable " + 'hasTVPreferredFocus' + ' />;'],
    ['a tint', 'export const t = (c: { tint: string }) => c.' + 'tint' + ';'],
  ])('flags a planted ConsentChoicePair with %s', (_label, source) => {
    expect(nudges(scan(source, planted('ConsentChoicePair'))).length).toBeGreaterThan(0);
  });

  it.each([
    ['accessibilityViewIsModal', "import { View } from 'react-native';\nexport const V = () => <View " + 'accessibilityViewIsModal' + ' />;'],
    ['a Platform branch', from('{ Platform }', 'react-native') + '\nexport const ios = Platform.OS;'],
  ])('flags a planted Dialog with %s', (_label, source) => {
    expect(iosOnly(scan(source, planted('Dialog'))).length).toBeGreaterThan(0);
  });

  it.each([
    ['Animated', from('{ Animated }', 'react-native'), 'react-native Animated'],
    ['Reanimated', from('A', 'react-native-' + 'reanimated'), 'module react-native-reanimated'],
    ['Moti', from('{ MotiView }', 'mo' + 'ti'), 'module moti'],
  ])('flags a planted static part that reaches %s', (_label, source, found) => {
    expect(motion(scan(source, planted('Skeleton')))).toContain(found);
  });

  it('flags a planted file that reaches the app’s state', () => {
    expect(offences(scan(from('{ clampToDisc }', '../../../../state/hot/' + 'laneCommit'), planted('MomentMark')), BANS)).toContain('module ../../../../state/hot/laneCommit');
  });

  it('the walk resolves a bare specifier to its file', () => {
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'b3walk-'));
    const a = path.join(dir, 'a.ts');
    fs.writeFileSync(a, from('{ x }', './b'));
    fs.writeFileSync(path.join(dir, 'b.ts'), 'export const x = 1;');
    expect([...walk(a).keys()].map((f) => path.basename(f))).toEqual(['a.ts', 'b.ts']);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
