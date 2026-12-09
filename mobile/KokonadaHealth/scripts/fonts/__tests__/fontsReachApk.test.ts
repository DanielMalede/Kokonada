/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { BASE, DIRECTIONS } from '../../../src/design/v2/tokens/tokens.generated';
import { BUNDLED_FACES, fontFace } from '../../../src/design/v2/typeface/faces';

// Why every face fell back to Roboto on the owner's phone (build 3941e95): assets/fonts held the files and
// react-native.config.js listed them, but nothing copied them into the APK. React Native on Android loads
// fonts/<fontFamily>.ttf from the APK's assets (ReactFontManager.createAssetTypeface: "fonts/" + family + style
// extension + ".ttf"). These cases pin both halves: the Gradle step that puts the files there, and that every
// face the v2 type styles request names one of those files.

const APP = path.resolve(__dirname, '../../..');
const FONTS_DIR = path.join(APP, 'assets/fonts');
const TTFS = fs.readdirSync(FONTS_DIR).filter((f) => f.endsWith('.ttf'));
const gradle = fs.readFileSync(path.join(APP, 'android/app/build.gradle'), 'utf8').replace(/\/\/[^\n]*/g, '');

describe('the v2 faces a text style requests resolve to a shipped file', () => {
  const ui = BASE.type.ui as Record<string, { latin: { weight: number; weightActive?: number }; hebrew: { weight?: number; weightActive?: number } }>;
  const uiWeights = new Set<number>();
  for (const role of Object.values(ui)) {
    for (const script of [role.latin, role.hebrew]) {
      if (script.weight !== undefined) uiWeights.add(script.weight);
      if (script.weightActive !== undefined) uiWeights.add(script.weightActive);
    }
  }

  // title and display take their weight from the direction (Text.tsx textStyle); every other role has its own.
  for (const direction of Object.values(DIRECTIONS)) for (const role of Object.values(direction.type.ui)) uiWeights.add(role.weight);

  it('the type tokens use the weights 300, 400, 500 and 600 for UI text', () => {
    expect([...uiWeights].sort((a, b) => a - b)).toEqual([300, 400, 500, 600]);
  });

  it.each([...uiWeights])('UI text at %i: on Android the style is the file name alone, and assets/fonts holds that file', (weight) => {
    const style = fontFace(BASE.type.face.ui, weight, 'android');
    expect(style.fontWeight).toBeUndefined(); // a weight on top of a file name would ask React Native for a bold variant
    expect(TTFS).toContain(`${style.fontFamily}.ttf`);
  });

  it('the voice at 400: Bellefair-Regular, a file in assets/fonts', () => {
    const style = fontFace(BASE.type.face.voice, 400, 'android');
    expect(style).toEqual({ fontFamily: 'Bellefair-Regular' });
    expect(TTFS).toContain('Bellefair-Regular.ttf');
  });

  it('the bundled faces are exactly the .ttf files of assets/fonts', () => {
    expect(BUNDLED_FACES.map((f) => `${f.id}.ttf`).sort()).toEqual([...TTFS].sort());
  });
});

describe('android/app/build.gradle puts assets/fonts into the APK (a Gradle copy, never react-native-asset)', () => {
  it('copies only the .ttf files and the OFL texts of assets/fonts into <build>/generated/assets/kokonadaFonts/fonts', () => {
    expect(gradle).toMatch(/tasks\.register\(\s*['"]copyKokonadaFonts['"]\s*,\s*Copy\s*\)/);
    const task = gradle.slice(gradle.indexOf('copyKokonadaFonts'), gradle.indexOf('copyKokonadaFonts') + 700);
    expect(task).toContain('../../assets/fonts');
    expect(task).toMatch(/include\s+'\*\.ttf'\s*,\s*'OFL-\*\.txt'/);
    expect(gradle).toContain('generated/assets/kokonadaFonts');
  });

  it("adds the generated folder (which holds fonts/) to the main source set's assets, so the files land at assets/fonts/<File>.ttf", () => {
    expect(gradle).toContain('def kokonadaFontsRoot = layout.buildDirectory.dir("generated/assets/kokonadaFonts").get().asFile');
    expect(gradle).toContain('into("$kokonadaFontsRoot/fonts")');
    expect(gradle).toContain('android.sourceSets.main.assets.srcDir(kokonadaFontsRoot)');
  });

  it("runs before every variant's asset merge, and before preBuild and lint, whichever variant is built", () => {
    const line = String.raw`tasks.matching { it.name ==~ /^(?:merge\w*Assets|preBuild|lint\w*)$/ }.configureEach { t ->`;
    expect(gradle).toContain(line);
    expect(gradle.slice(gradle.indexOf(line) + line.length)).toMatch(/^\s*t\.dependsOn 'copyKokonadaFonts'/);
    // the pattern matches the real task names: the merge tasks of every build type and the lab, preBuild, lint
    const pattern = /^(?:merge\w*Assets|preBuild|lint\w*)$/;
    for (const name of ['mergeDebugAssets', 'mergeReleaseAssets', 'mergeLabAssets', 'preBuild', 'lintVitalAnalyzeRelease']) expect(name).toMatch(pattern);
    for (const name of ['copyKokonadaFonts', 'packageRelease']) expect(name).not.toMatch(pattern);
  });

  it('does not run react-native-asset: the iOS project files stay untouched', () => {
    expect(gradle).not.toContain('react-native-asset');
  });
});
