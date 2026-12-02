/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { closure, offences, relTo, scan, type Bans, type Scan } from '../../__tests__/__fixtures__/importClosure.ts';

// The B2 lane (PR-F10-B2) is presentational, as the controls and chrome lanes are: every word, key lookup, address and
// handler is the caller's. One walk over its fifteen components, each check with planted sources that must fail it.
//   · Nothing it reaches opens a URL (Linking, openURL), draws a spinner, reads a copy catalog or a legal module, persists
//     anything (compliance X7, RA-87: no storage module), asks for an OS permission or reaches a health or BLE library
//     (P2 charter §0.4).
//   · It holds no address: no string that starts a URI (spotify:, https:, http:, market:, intent:), so LinkBack, CoverArt
//     and the strip open only what the adapter hands them, with no query string or referrer of their own (ruling 111).
//   · It names no listening event (H-B2-1, CA-B2-17): no playback_event, no track_skipped.
//   · The strip, the cover and the logo never animate (CMP-013, QA-128): their closures reach no Animated and no Reanimated.
//   · MedicalDisclaimer types no words: no text with a space and no JSX text (T11), as LegalLinks and AiDisclosure.
//   · A Spotify logo is drawn only by AttributionSlot: no other file under src/design/v2 names a logo file.

const V2 = path.resolve(__dirname, '../../..');
const rel = relTo(V2);
const ENTRIES = [
  'CoverArt/CoverArt.tsx', 'AttributionSlot/AttributionSlot.tsx', 'LinkBack/LinkBack.tsx', 'TrackMeta/TrackMeta.tsx', 'TrackRow/TrackRow.tsx', 'Transport/Transport.tsx',
  'ProgressTrack/ProgressTrack.tsx', 'SourceTag/SourceTag.tsx', 'NowPlayingStrip/NowPlayingStrip.tsx', 'MedicalDisclaimer/MedicalDisclaimer.tsx', 'NumberText/NumberText.tsx',
  'EmptyState/EmptyState.tsx', 'Toggle/Toggle.tsx', 'RadioGroup/RadioGroup.tsx', 'ListRow/ListRow.tsx',
];

const BANS: Bans = {
  modules: [
    /(^|\/)copy(\/|$)/, /(^|\/)i18n(\/|$)/, /(^|\/)locales?(\/|$)/, /(^|\/)legal(\/|$)/, /legalLinks|legalCopy|CopyPort|useCopy/,
    /async-storage|mmkv|encrypted-storage|keychain|sqlite|react-native-fs/i, /react-native-ble-plx|react-native-health-connect/, /(^|\/)(state|app|health|playback)\//,
  ],
  rnNames: new Set(['Linking', 'ActivityIndicator', 'RefreshControl', 'PermissionsAndroid', 'AsyncStorage']),
  identifiers: new Set(['Linking', 'openURL', 'useCopy', 'createCopyPort', 'PermissionsAndroid', 'AsyncStorage']),
};

/** A string that starts a URI the lane could open by itself. */
const ADDRESS = /^(spotify|https?|market|intent):/i;
const addresses = (s: Scan) => s.strings.filter((t) => ADDRESS.test(t.trim()));
/** A listening event's name (H-B2-1). */
const EVENTS = /playback_event|track_skipped/;
const events = (s: Scan) => [...s.strings, ...s.identifiers].filter((t) => EVENTS.test(t));
/** What never animates may not reach these. */
const motion = (s: Scan) => [...s.rnNames.filter((n) => n === 'Animated').map((n) => `react-native ${n}`), ...s.modules.filter((m) => /reanimated|moti|lottie/i.test(m)).map((m) => `module ${m}`)];
/** A Spotify logo file named anywhere. */
const LOGO = /Spotify_[A-Za-z_]*Logo|assets\/brand\/spotify/;

const sentencesIn = (source: string, file: string) => scan(source, file).strings.filter((s) => /\s/.test(s.trim()));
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

function v2Sources(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__') v2Sources(full, out);
    } else if (/\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

const q = String.fromCharCode(39);
const from = (what: string, spec: string) => 'import ' + what + ' from ' + q + spec + q + ';';
const planted = (dir: string) => path.join(V2, 'components', dir, 'planted.tsx');

describe('the B2 lane’s closure is presentational', () => {
  const files = closure(V2, ...ENTRIES.map((e) => path.join(V2, 'components', e)));

  it('the walk sees the real closure: every entry, the parts they compose, the icon set and the tokens', () => {
    expect([...files.keys()].map(rel)).toEqual(expect.arrayContaining([
      ...ENTRIES.map((e) => `components/${e}`),
      'components/AttributionSlot/manifest.ts', 'components/Icon/iconSet.ts', 'components/Button/Button.tsx', 'components/ReservedSlot/ReservedSlot.tsx', 'tokens/useTokens.ts',
    ]));
    expect([...files.values()].flatMap((s) => s.rnNames)).toEqual(expect.arrayContaining(['Pressable', 'Image', 'Animated']));
    expect([...files.values()].flatMap((s) => s.strings)).toEqual(expect.arrayContaining(['link-out', 'Spotify_Full_Logo_RGB_White.png']));
  });

  it('no file in it opens a URL, draws a spinner, reads copy or legal modules, persists, asks a permission or reaches health code', () => {
    const found = [...files.entries()].flatMap(([file, s]) => offences(s, BANS).map((o) => `${rel(file)}: ${o}`));
    expect(found).toEqual([]);
  });

  it('no file in it holds an address of its own', () => {
    expect([...files.entries()].flatMap(([file, s]) => addresses(s).map((a) => `${rel(file)}: ${a}`))).toEqual([]);
  });

  it('no file in it names a listening event', () => {
    expect([...files.entries()].flatMap(([file, s]) => events(s).map((a) => `${rel(file)}: ${a}`))).toEqual([]);
  });

  it.each(['NowPlayingStrip/NowPlayingStrip.tsx', 'CoverArt/CoverArt.tsx', 'AttributionSlot/AttributionSlot.tsx'])('%s never animates: its closure reaches no Animated and no Reanimated', (entry) => {
    const own = closure(V2, path.join(V2, 'components', entry));
    expect([...own.entries()].flatMap(([file, s]) => motion(s).map((m) => `${rel(file)}: ${m}`))).toEqual([]);
  });

  it('MedicalDisclaimer types no words: no text with a space and no JSX text', () => {
    const file = path.join(V2, 'components', 'MedicalDisclaimer', 'MedicalDisclaimer.tsx');
    const source = fs.readFileSync(file, 'utf8');
    expect([sentencesIn(source, file), jsxTexts(source, file)]).toEqual([[], []]);
  });

  it('only AttributionSlot’s manifest names a Spotify logo file, anywhere under src/design/v2 outside the tests', () => {
    const naming = v2Sources(V2).filter((f) => LOGO.test(fs.readFileSync(f, 'utf8'))).map(rel);
    expect(naming).toEqual(['components/AttributionSlot/manifest.ts']);
  });

  it.each([
    ['Linking', from('{ Linking }', 'react-native'), 'react-native Linking'],
    ['a spinner', from('{ ActivityIndicator }', 'react-native'), 'react-native ActivityIndicator'],
    ['openURL by any route', 'export const go = (u: string) => (globalThis as any).' + 'open' + 'URL(u);', 'identifier openURL'],
    ['storage', from('AS', '@react-native-async-' + 'storage/async-storage'), 'module @react-native-async-storage/async-storage'],
    ['a permission', from('{ PermissionsAndroid }', 'react-native'), 'react-native PermissionsAndroid'],
    ['the health lane', from('{ x }', '../../../../health/' + 'healthLane'), 'module ../../../../health/healthLane'],
    ['the legal copy', from('{ x }', '../../../../legal/' + 'legalCopy'), 'module ../../../../legal/legalCopy'],
  ])('flags a planted file that reaches %s', (_label, source, offence) => {
    expect(offences(scan(source, planted('LinkBack')), BANS)).toContain(offence);
  });

  it.each([
    ['a track URI', 'export const u = ' + q + 'spotify' + ':track:1' + q + ';'],
    ['a web page with a query', 'export const u = `' + 'https' + '://open.spotify.com/track/${1}?si=x`;'],
    ['the store listing', 'export const u = ' + q + 'market' + '://details?id=com.spotify.music' + q + ';'],
  ])('flags a planted address: %s', (_label, source) => {
    expect(addresses(scan(source, planted('LinkBack'))).length).toBe(1);
  });

  it('flags a planted listening event', () => {
    expect(events(scan('export const e = ' + q + 'playback' + '_event' + q + ';', planted('Transport')))).toHaveLength(1);
  });

  it.each([
    ['Animated', from('{ Animated }', 'react-native'), 'react-native Animated'],
    ['Reanimated', from('A', 'react-native-' + 'reanimated'), 'module react-native-reanimated'],
  ])('flags a planted strip part that reaches %s', (_label, source, found) => {
    expect(motion(scan(source, planted('NowPlayingStrip')))).toContain(found);
  });

  it.each([
    ['JSX text of one word', "import { Text } from 'react-native';\nexport const L = () => <Text>" + 'Consult' + '</Text>;', 'jsx'],
    ['a spaced string', 'export const l = ' + q + 'Not a ' + 'medical device' + q + ';', 'sentence'],
  ])('flags a planted MedicalDisclaimer with %s', (_label, source, kind) => {
    const file = planted('MedicalDisclaimer');
    expect((kind === 'jsx' ? jsxTexts(source, file) : sentencesIn(source, file)).length).toBeGreaterThan(0);
  });

  it('flags a planted file that names a logo', () => {
    expect(LOGO.test('const logo = ' + q + 'Spotify_' + 'Full_Logo_RGB_Green.png' + q)).toBe(true);
    expect(LOGO.test(from('L', '../../../../../assets/brand/' + 'spotify/x.png'))).toBe(true);
  });
});
