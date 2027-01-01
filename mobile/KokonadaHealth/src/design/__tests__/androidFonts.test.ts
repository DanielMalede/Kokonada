// The Android side of the bundled faces (tester build): the tokens name two families, Heebo (UI) and Bellefair (voice), with the
// weights the type scale uses, and a text style names them as fontFamily 'Heebo' plus a fontWeight (src/app/theme/pebble.ts) or as
// one face per file ('Heebo-Medium', src/design/v2/typeface/faces.ts). React Native on Android resolves the first through a
// font-family resource it is handed (ReactFontManager.addCustomFont) and the second through fonts/<name>.ttf in the APK's assets.
// These checks read the source files, because a device is the only thing that draws; they fail when a family, a weight or a
// file is missing between the tokens, the font-family XML, the Gradle step that stages the files, and MainApplication.

import fs from 'fs';
import path from 'path';

import { BUNDLED_FACES } from '../v2/typeface/faces';
import { PEBBLE } from '../pg/tokens/pebble.generated';

const APP = path.resolve(__dirname, '../../..');
const FONTS = path.join(APP, 'assets/fonts');
const RES_FONT = path.join(APP, 'android/app/src/main/res/font');
const GRADLE = path.join(APP, 'android/app/build.gradle');
const MAIN_APPLICATION = path.join(APP, 'android/app/src/main/java/com/kokonadahealth/MainApplication.kt');

const read = (f: string) => fs.readFileSync(f, 'utf8');
const stripLineComments = (s: string) => s.replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/[^\n]*/g, '');

/** Android's name for a font file: lowercase letters, digits and underscores, no extension. */
const resourceName = (file: string) => file.replace(/\.[^.]+$/, '').toLowerCase().replace(/-/g, '_');
const STYLE_WEIGHT: Readonly<Record<string, number>> = { Thin: 100, ExtraLight: 200, Light: 300, Regular: 400, Medium: 500, SemiBold: 600, Bold: 700 };
const weightOfFile = (file: string) => STYLE_WEIGHT[file.replace(/\.[^.]+$/, '').split('-').pop() as string];
const familyOfFile = (file: string) => file.split('-')[0];

/** The weights the Pebble tokens draw each family at: the scale's own, and the 600 the UI steps carry for selected states (OPEN-17). */
function tokenWeights(): Record<string, number[]> {
  const out: Record<string, Set<number>> = {};
  for (const step of Object.values(PEBBLE.typography.scale)) {
    const s = (out[step.family] ??= new Set<number>());
    for (const w of step.weights as readonly number[]) s.add(w);
  }
  (out[PEBBLE.typography.families.ui] ??= new Set<number>()).add(PEBBLE.typography.extra.weight600);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort((a, b) => a - b)]));
}
const bundledWeights = (family: string) => BUNDLED_FACES.filter((f) => f.family === family).map((f) => f.weight as number).sort((a, b) => a - b);
const FAMILIES = [PEBBLE.typography.families.ui, PEBBLE.typography.families.voice];

type Entry = { file: string; weight: number; style: string; appWeight: number; appStyle: string; appFont: string };
/** The <font> entries of a font-family XML, the framework attributes beside the support ones (a family needs both on API 26-27). */
function entriesOf(xml: string): Entry[] {
  return [...xml.matchAll(/<font\b([^>]*?)\/>/gs)].map((m) => {
    const attr = (name: string) => m[1].match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? '';
    return {
      file: attr('android:font').replace('@font/', ''),
      weight: Number(attr('android:fontWeight')),
      style: attr('android:fontStyle'),
      appFont: attr('app:font').replace('@font/', ''),
      appWeight: Number(attr('app:fontWeight')),
      appStyle: attr('app:fontStyle'),
    };
  });
}

const FONT_FILES = fs.readdirSync(FONTS).filter((f) => /\.ttf$/i.test(f));

describe('the font-family XML names every weight the tokens draw, with files the build stages', () => {
  it('the scan sees the real folders', () => {
    expect(FONT_FILES.length).toBe(BUNDLED_FACES.length);
    expect(tokenWeights()['Heebo']).toEqual([400, 500, 600]); // the v2 display step adds 300, which BUNDLED_FACES holds
    expect(tokenWeights()['Bellefair']).toEqual([400]);
  });

  it.each(FAMILIES)('%s: the bundled weights (the v2 faces) cover every weight the Pebble tokens use', (family) => {
    expect(bundledWeights(family)).toEqual(expect.arrayContaining(tokenWeights()[family]));
  });

  it.each(FAMILIES)('res/font/%s: one XML per family, named in lowercase', (family) => {
    const xml = path.join(RES_FONT, `${family.toLowerCase()}.xml`);
    expect(fs.existsSync(xml)).toBe(true);
    expect(path.basename(xml)).toMatch(/^[a-z][a-z0-9_]*\.xml$/);
  });

  it.each(FAMILIES)('%s: the XML lists exactly the weights the bundled faces cut (all the tokens use), each once, normal style, framework and support attributes equal', (family) => {
    const entries = entriesOf(read(path.join(RES_FONT, `${family.toLowerCase()}.xml`)));
    expect(entries.map((e) => e.weight).sort((a, b) => a - b)).toEqual(bundledWeights(family));
    for (const e of entries) {
      expect(e.style).toBe('normal');
      expect(e.appStyle).toBe('normal');
      expect(e.appWeight).toBe(e.weight);
      expect(e.appFont).toBe(e.file);
    }
  });

  it.each(FAMILIES)('%s: each entry names a bundled file of that family and weight, under an Android-legal name', (family) => {
    const entries = entriesOf(read(path.join(RES_FONT, `${family.toLowerCase()}.xml`)));
    for (const e of entries) {
      expect(e.file).toMatch(/^[a-z][a-z0-9_]*$/);
      const source = FONT_FILES.find((f) => resourceName(f) === e.file);
      expect(source).toBeDefined();
      expect(familyOfFile(source as string)).toBe(family);
      expect(weightOfFile(source as string)).toBe(e.weight);
    }
  });

  it('every bundled face is in a family XML, so none is staged for nothing', () => {
    const used = new Set(FAMILIES.flatMap((f) => entriesOf(read(path.join(RES_FONT, `${f.toLowerCase()}.xml`))).map((e) => e.file)));
    expect([...used].sort()).toEqual(BUNDLED_FACES.map((f) => resourceName(f.id)).sort());
  });

  it('no font file is tracked under android/: the files are staged from assets/fonts at build time, byte for byte (fontLicence.test.ts pins that folder)', () => {
    const walk = (d: string): string[] => fs.existsSync(d)
      ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'build' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]))
      : [];
    const tracked = walk(path.join(APP, 'android/app/src/main')).filter((f) => /\.(ttf|otf)$/i.test(f));
    expect(tracked).toEqual([]);
  });
});

describe('build.gradle stages the files of assets/fonts for the APK', () => {
  const gradle = stripLineComments(read(GRADLE));

  it('copies the fonts into res/font under their Android names (lowercase, underscores) and into assets/fonts under their own', () => {
    expect(gradle).toMatch(/\.\.\/\.\.\/assets\/fonts/);
    expect(gradle).toContain('into "font"');
    expect(gradle).toContain('into "fonts"');
    expect(gradle).toMatch(/toLowerCase\(\)\.replace\('-', '_'\)/);
  });

  it('stages the families\' OFL texts beside the faces in the APK, so the licence travels with the font', () => {
    expect(gradle).toContain('OFL-*.txt');
    for (const family of FAMILIES) expect(fs.existsSync(path.join(FONTS, `OFL-${family}.txt`))).toBe(true);
  });

  it('hands the staged folders to the main source set', () => {
    expect(gradle).toMatch(/sourceSets\s*\{[\s\S]*main\s*\{[\s\S]*res\.srcDir[\s\S]*assets\.srcDir/);
  });

  // The Android plugin takes a source folder as a path and drops any task a file collection is built by, so a staging task
  // wired only through srcDir never runs (found by running :app:compileDebugKotlin: the staging tasks were absent from the graph).
  it('runs both staging tasks before any variant builds its resources or assets, by a task dependency of its own', () => {
    expect(gradle).toMatch(/name == 'preBuild'[\s\S]*?dependsOn\(stageFontRes, stageFontAssets\)/);
  });
});

describe('MainApplication registers each family the tokens name', () => {
  const kt = stripLineComments(read(MAIN_APPLICATION));

  it('imports the maintained ReactFontManager, not the deprecated views.text one', () => {
    expect(kt).toContain('import com.facebook.react.common.assets.ReactFontManager');
    expect(kt).not.toContain('com.facebook.react.views.text.ReactFontManager');
  });

  it.each(FAMILIES)('%s: addCustomFont(this, "<family>", R.font.<lowercase>)', (family) => {
    expect(kt).toContain(`.addCustomFont(this, "${family}", R.font.${family.toLowerCase()})`);
  });

  it('registers before React Native loads, so the first Text finds the family', () => {
    const at = (needle: string) => kt.indexOf(needle);
    expect(at('addCustomFont')).toBeGreaterThan(-1);
    expect(at('addCustomFont')).toBeLessThan(at('loadReactNative(this)'));
  });
});
