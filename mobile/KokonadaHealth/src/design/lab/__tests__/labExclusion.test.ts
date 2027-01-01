/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import {
  barePackages, importClosure, labClosureViolations, labImporters, labModules, labPackageViolations, LAB_SHARED_MODULES, LAB_B1_MODULES, LAB_PG_MODULES, LAB_PACKAGES,
  moduleSpecifiers, packageViolationsInSource,
} from '../../../../scripts/lab/importGraph.mjs';

// MB-084 · QA-077 · Apple 2.3.1(a) with 2.2 · Play Deceptive Behavior. The Design Lab must be
// ABSENT from every build that can be uploaded, not merely unreachable in it. That is decided by
// structure: the release entry (index.js) never imports the lab, and the lab has its own entry
// (index.lab.js), its own Android build type and its own package. These static checks pin the JS
// half; scripts/lab/assertLabExcluded.mjs proves it again on a real Metro + Hermes release bundle.

const APP = path.resolve(__dirname, '../../../..');
const rel = (f: string) => path.relative(APP, f).split(path.sep).join('/');

describe('the import scan sees every way a module reaches another', () => {
  // A form the scan misses is an edge it cannot see, and a missed edge is a false green.
  it.each([
    ['import ... from', "import { a } from './m';", './m'],
    ['a side-effect import', "import './m';", './m'],
    ['export ... from', "export { a } from './m';", './m'],
    ['export * from', "export * from './m';", './m'],
    ['import type', "import type { A } from './m';", './m'],
    ['require()', "const m = require('./m');", './m'],
    ['a dynamic import()', "const m = import('./m');", './m'],
    ['import x = require()', "import m = require('./m');", './m'],
    ['an import type node', "type T = typeof import('./m');", './m'],
  ])('%s', (_form, source, spec) => {
    expect(moduleSpecifiers(source, 'f.ts')).toEqual([spec]);
  });

  it('a quote in JSX text does not hide a require() that follows it', () => {
    const source = "const A = () => <Text>Don't stop</Text>;\nconst m = require('./m');";
    expect(moduleSpecifiers(source, 'f.tsx')).toEqual(['./m']);
  });
});

describe('the release entry never reaches the Design Lab (MB-084)', () => {
  const closure = importClosure(path.join(APP, 'index.js')).map(rel);

  it('the closure follows the real app (a scan that finds nothing must fail, not pass)', () => {
    expect(closure).toContain('App.tsx');
    expect(closure).toContain('src/navigation/AppFlow.tsx');
    expect(closure.length).toBeGreaterThan(100);
  });

  it('the import closure of index.js holds no module under src/design/lab/ and not index.lab.js', () => {
    expect(labModules(APP, closure.map((f) => path.join(APP, f)))).toEqual([]);
  });

  it('a planted import of the lab is found: the check bites', () => {
    const planted = importClosure(path.join(APP, 'scripts/lab/__fixtures__/sentinelEntry.js'));
    expect(labModules(APP, planted)).toEqual(['src/design/lab/sentinel.ts']);
  });
});

describe('the release entry is index.js on both platforms (MF-4)', () => {
  // The RN Gradle plugin takes ENTRY_FILE (refused in build.gradle), then react.entryFile, then
  // index.android.js if it exists, then index.js; react-native-xcode.sh takes ENTRY_FILE, then
  // index.ios.js, then index.js. So the entry is named explicitly, and the platform files must not exist.
  it('neither index.android.js nor index.ios.js exists: either would take precedence over index.js', () => {
    expect(fs.existsSync(path.join(APP, 'index.android.js'))).toBe(false);
    expect(fs.existsSync(path.join(APP, 'index.ios.js'))).toBe(false);
  });

  it('the react {} block names index.js as the entry file', () => {
    const gradle = fs.readFileSync(path.join(APP, 'android/app/build.gradle'), 'utf8');
    expect(gradle).toMatch(/^ {4}entryFile = file\("\.\.\/\.\.\/index\.js"\)$/m);
  });

  it('the lab README says what the iOS bundle phase really does', () => {
    const readme = fs.readFileSync(path.join(APP, 'scripts/lab/README.md'), 'utf8').replace(/\s+/g, ' ');
    expect(readme).toContain('There is no lab target on iOS. The Xcode bundle phase refuses any entry but `index.js`: it runs `ios/scripts/bundle-react-native.sh` through React Native\'s `with-environment.sh`, which sources `ios/.xcode.env` and `ios/.xcode.env.local` first, and that script stops the build if `ENTRY_FILE` is set to anything other than `index.js` or an `index.ios.js` exists, before `react-native-xcode.sh` runs (MB-093, pinned by `scripts/ios/__tests__/bundlePhase.test.ts`). It also stops the build if any of `EXTRA_PACKAGER_ARGS`, `CLI_PATH`, `BUNDLE_COMMAND`, `BUNDLE_CONFIG`, `CONFIG_JSON`, `CONFIG_CMD`, `NODE_ARGS` or `BUNDLE_NAME` is set, if `PROJECT_ROOT` is not this app\'s root, or if `SKIP_BUNDLING` is set outside Debug. These refusals are not exhaustive (`NODE_BINARY` and `HERMES_CLI_PATH` are set legitimately and left alone), so scan the `.ipa` before every App Store Connect upload all the same: the scan reads the archive itself, whatever built it.');
    expect(readme).not.toContain('Until the bundle-phase guard lands');
    expect(readme).not.toContain('the Xcode project builds `index.js` only');
  });
});

describe('the lab reaches only what F-4 allows (deny by default)', () => {
  // The lab may import itself, the v2 foundations it exercises, and one shared domain module (the
  // circumplex geometry, with its own closure). Anything else is a violation, so nothing from the
  // app (health config, legal copy, a screen) can ride into the lab, and the build route's premises
  // hold: no config.ts overlay (F-2 step 5) and no Spotify autolinking fix (F-2 step 9).
  const closure = importClosure(path.join(APP, 'index.lab.js'));
  const closureRel = closure.map(rel);

  it('the closure of index.lab.js has no module outside the lab, v2 and the shared allow-list', () => {
    expect(closureRel).toContain('src/design/lab/LabRoot.tsx');
    expect(closureRel).toContain('src/design/v2/clock/fieldClock.ts');
    expect(labClosureViolations(APP, closure)).toEqual([]);
  });

  it('never reaches src/health/config.ts, the premise for building the lab with no config overlay', () => {
    expect(closureRel).not.toContain('src/health/config.ts');
  });

  it('imports only the allowed packages, and never the Spotify module', () => {
    expect(barePackages(closure)).toContain('react-native'); // the package scan sees the real imports
    expect(labPackageViolations(closure)).toEqual([]);
    expect(barePackages(closure)).not.toContain('@kokonada/spotify-remote');
  });

  it('catches a planted module and a planted package', () => {
    const planted = ['src/health/config.ts', 'src/legal/legalCopy.ts', 'src/design/v2/x.ts', 'src/experience/wheel/wheelGeometry.ts']
      .map((f) => path.join(APP, f));
    expect(labClosureViolations(APP, planted)).toEqual(['src/health/config.ts', 'src/legal/legalCopy.ts']);
    const source = "import { SpotifyRemote } from '@kokonada/spotify-remote';\n"
      + "import { initialize } from 'react-native-health-connect/lib/x';\nimport { View } from 'react-native';\n";
    expect(packageViolationsInSource(source, 'planted.ts')).toEqual(['@kokonada/spotify-remote', 'react-native-health-connect']);
  });

  // F10 G8 (F6): the lab mounts v2's typeface provider for a scene that draws Skia text, with the app's own face sources
  // (src/design/v2FaceSources.ts), whose closure is the five bundled font files; v2 itself is allowed by the v2 rule.
  it('the shared allow-list is exactly the closures of wheelGeometry and of the v2 face sources, outside v2, so its growth fails visibly', () => {
    const outsideV2 = (f: string) => !f.startsWith('src/design/v2/');
    const closures = ['src/experience/wheel/wheelGeometry.ts', 'src/design/v2FaceSources.ts'].flatMap((f) => importClosure(path.join(APP, f)).map(rel));
    expect([...new Set(closures)].filter(outsideV2).sort()).toEqual([...LAB_SHARED_MODULES].sort());
    expect(LAB_SHARED_MODULES).toEqual(expect.arrayContaining(['src/design/v2FaceSources.ts', 'assets/fonts/Heebo-Regular.ttf', 'assets/fonts/Bellefair-Regular.ttf']));
  });
});

// F-4 widened for B1 (P1 charter §0.2 (Y, P0); X1-B, DEC-195): before any B1 lab capture the lab may also reach the batch
// pages, the two copy catalogs, the legal links, the auth error codes, the type-only app ports, the pre-approved Google
// sign-in images, and P1's navigation packages. Each class is pinned by name and each sits beside a planted file of the
// same neighbourhood that stays denied: the health config, the legal copy and the bundled legal documents, the adapters,
// the auth session, a third catalog, a test file under a page, any other brand image, and the health, Bluetooth, auth and
// Spotify packages.
describe('F-4 for B1: each allowed class, each beside a planted denial', () => {
  const at = (files: string[]) => labClosureViolations(APP, files.map((f) => path.join(APP, f)));

  it.each([
    ['a batch page', 'src/pages/P1/navigation/contract.ts', 'src/pages/P1/navigation/__tests__/contract.test.ts'],
    ['a page lab-adjacent folder at any depth', 'src/pages/P10/model/stepModel.ts', 'src/pages.ts'],
    ['the English catalog', 'src/i18n/catalog.en.ts', 'src/i18n/catalog.fr.ts'],
    ['the Hebrew catalog', 'src/i18n/catalog.he.ts', 'src/i18n/__tests__/catalogs.test.ts'],
    ['the legal links', 'src/legal/legalLinks.ts', 'src/legal/legalCopy.ts'],
    ['the legal links, never the bundled documents', 'src/legal/legalLinks.ts', 'src/legal/documents/privacy.en.ts'],
    ['the auth error codes', 'src/auth/authErrors.ts', 'src/auth/authSession.ts'],
    ['a type-only app port', 'src/app/ports/shell.ts', 'src/app/adapters/shellAdapter.ts'],
    // RA-2 (#335 audit at 958c8fb): never a test, a mock or a fixture beside a page or a port.
    ['a page, never a test beside it', 'src/pages/P1/navigation/contract.ts', 'src/pages/P1/navigation/contract.test.ts'],
    ['a page, never its mocks', 'src/pages/P1/navigation/contract.ts', 'src/pages/P1/__mocks__/contract.ts'],
    ['a port, never a test beside it', 'src/app/ports/shell.ts', 'src/app/ports/shell.test.ts'],
    ['a type-only app port, never a port test', 'src/app/ports/signIn.ts', 'src/app/ports/__tests__/ports.test.ts'],
    ['a pre-approved Google image', 'assets/brand/google/google_signin_pill_dark@3x.png', 'assets/brand/spotify/logo.png'],
    ['a pre-approved Google image, never another file there', 'assets/brand/google/google_signin_pill_light.png', 'assets/brand/google/README.md'],
    // B2's G8 (UI-451): the two Spotify Full Logo files AttributionSlot's manifest pins, by exact name, and nothing else there.
    ['the white Spotify manifest logo', 'assets/brand/spotify/Spotify_Full_Logo_RGB_White.png', 'assets/brand/spotify/Spotify_Icon_RGB_Green.png'],
    ['the black Spotify manifest logo', 'assets/brand/spotify/Spotify_Full_Logo_RGB_Black.png', 'assets/brand/spotify/Spotify_Full_Logo_RGB_Black@2x.png'],
    ['a Spotify manifest logo, never another brand folder', 'assets/brand/spotify/Spotify_Full_Logo_RGB_White.png', 'assets/brand/apple/Spotify_Full_Logo_RGB_White.png'],
    // RA-3: the copies the pages draw, scaled per density, by exact name; the icon pack's own files stay out.
    ['a scaled Spotify logo', 'assets/brand/spotify/screen/Spotify_Full_Logo_RGB_White@3x.png', 'assets/brand/spotify/screen/Spotify_Full_Logo_RGB_Green.png'],
    ['a scaled Spotify icon', 'assets/brand/spotify/screen/Spotify_Primary_Logo_RGB_Black.png', 'assets/brand/spotify/icon/Spotify_Primary_Logo_RGB_Black.png'],
  ])('%s is allowed, and its planted neighbour is not', (_label, allowed, planted) => {
    expect(at([allowed])).toEqual([]);
    expect(at([allowed, planted])).toEqual([planted]);
  });

  it('the health config stays denied whatever else is allowed (the lab build premise)', () => {
    expect(at(['src/health/config.ts', ...LAB_B1_MODULES.exact])).toEqual(['src/health/config.ts']);
  });

  it('the exact B1 modules are the files that exist, so a rename fails here, not silently', () => {
    for (const f of LAB_B1_MODULES.exact) expect(fs.existsSync(path.join(APP, f))).toBe(true);
    expect([...LAB_B1_MODULES.exact].sort()).toEqual(['src/auth/authErrors.ts', 'src/i18n/catalog.en.ts', 'src/i18n/catalog.he.ts', 'src/legal/legalLinks.ts']);
  });

  it('each exact module reaches nothing outside v2 and the allowed classes (its closure is clean)', () => {
    const closure = LAB_B1_MODULES.exact.flatMap((f: string) => importClosure(path.join(APP, f)));
    expect(labClosureViolations(APP, closure)).toEqual([]);
    expect(labPackageViolations(closure)).toEqual([]);
  });

  it("P1's navigation packages are allowed; health, Bluetooth, auth and Spotify stay planted denials", () => {
    const source = [
      "import { NavigationContainer } from '@react-navigation/native';",
      "import { createNativeStackNavigator } from '@react-navigation/native-stack';",
      "import { enableScreens } from 'react-native-screens';",
      "import { initialize } from 'react-native-health-connect';",
      "import { BleManager } from 'react-native-ble-plx';",
      "import { GoogleSignin } from '@react-native-google-signin/google-signin';",
      "import { SpotifyRemote } from '@kokonada/spotify-remote';",
      "import { x } from 'react-navigation-shim';",
    ].join('\n');
    expect(packageViolationsInSource(source, 'planted.ts')).toEqual([
      'react-native-health-connect', 'react-native-ble-plx', '@react-native-google-signin/google-signin', '@kokonada/spotify-remote', 'react-navigation-shim',
    ]);
    expect(LAB_PACKAGES).toEqual(expect.arrayContaining(['@react-navigation/*', 'react-native-screens']));
  });

  // UI-522: the F10 stage reads the window's insets as they arrive (StatusBar.currentHeight is 0 on some launches), so
  // the safe-area package joins the list, and the list is pinned whole: nothing else joins it unseen.
  it('allows the safe-area insets package (UI-522) and nothing else beyond the pinned list', () => {
    expect(packageViolationsInSource("import { SafeAreaProvider } from 'react-native-safe-area-context';", 'planted.ts')).toEqual([]);
    expect([...LAB_PACKAGES]).toEqual([
      'react', 'react-native', 'react-native-reanimated', '@shopify/react-native-skia', '@react-navigation/*', 'react-native-screens',
      'react-native-safe-area-context',
    ]);
  });
});

describe('nothing outside the lab imports it', () => {
  // The lab may be reached only from inside itself, from its own entry, and from its own tooling
  // (scripts/lab, which holds the planted fixture above). v2 is "outside" like every other folder:
  // the foundations never depend on the lab that exercises them.
  const ALLOWED = (f: string) => f.startsWith('src/design/lab/') || f === 'index.lab.js' || f.startsWith('scripts/lab/');

  it('every import edge into the lab starts inside the lab, its entry or its tooling', () => {
    const edges = labImporters(APP).map(({ from, to }: { from: string; to: string }) => ({ from: rel(from), to: rel(to) }));
    expect(edges.filter((e: { from: string }) => !ALLOWED(e.from))).toEqual([]);
  });

  it('the edge scan sees the planted importer (an edge scan that finds nothing must fail, not pass)', () => {
    const edges = labImporters(APP).map(({ from }: { from: string }) => rel(from));
    expect(edges).toContain('scripts/lab/__fixtures__/sentinelEntry.js');
  });
});

describe('the lab has its own entry and its own Android activity', () => {
  const ACTIVITY = path.join(APP, 'android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt');

  it('index.lab.js reaches the sentinel, so the lab bundle carries it (the positive control needs it)', () => {
    expect(labModules(APP, importClosure(path.join(APP, 'index.lab.js')))).toContain('src/design/lab/sentinel.ts');
  });

  it('index.lab.js registers exactly the component the lab activity launches, never the real app', () => {
    const entry = fs.readFileSync(path.join(APP, 'index.lab.js'), 'utf8');
    const registered = [...entry.matchAll(/registerComponent\(\s*'([^']+)'/g)].map((m) => m[1]);
    const launched = fs.readFileSync(ACTIVITY, 'utf8').match(/getMainComponentName\(\): String = "([^"]+)"/)?.[1];
    expect(registered).toEqual([launched]);
    expect(launched).not.toBe(JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8')).name);
  });

  it('the lab is release-equivalent but debug-signed, with the shared debug keystore when the lab scripts pass it', () => {
    const gradle = fs.readFileSync(path.join(APP, 'android/app/build.gradle'), 'utf8').replace(/\/\/[^\n]*/g, '');
    const lab = gradle.slice(gradle.indexOf('        lab {'), gradle.indexOf('        lab {') + 600);
    expect(lab).toContain('initWith release');
    expect(lab).toContain('signingConfig signingConfigs.debug');
    expect(lab).not.toMatch(/debuggable\s+true/);
    const debugSigning = gradle.slice(gradle.indexOf('signingConfigs {'), gradle.indexOf('        release {', gradle.indexOf('signingConfigs {')));
    expect(debugSigning).toContain(`storeFile file(project.findProperty('kokonadaDebugKeystore') ?: 'debug.keystore')`);
  });

  it('the app has no product flavors, so the lab refusals keyed on exact task names (bundleLab, mergeLabAssets) stay exact', () => {
    const gradle = fs.readFileSync(path.join(APP, 'android/app/build.gradle'), 'utf8').replace(/\/\/[^\n]*/g, '');
    expect(gradle).not.toMatch(/\bproductFlavors\b|\bflavorDimensions\b/);
  });

  it('lab Android code lives only in the lab source set, and no Gradle file points another source set at it', () => {
    const ANDROID = path.join(APP, 'android');
    const SKIP = new Set(['build', '.gradle', '.cxx', '.idea']);
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(full); } else if (/\.(kt|java|xml|gradle|kts|properties|pro)$/.test(e.name)) files.push(full);
      }
    };
    walk(ANDROID);
    expect(files.map(rel)).toContain('android/app/src/main/AndroidManifest.xml'); // the walk sees the real tree
    const naming = files.filter((f) => /DesignLabActivity|kokonadahealth[./]lab\b/.test(fs.readFileSync(f, 'utf8'))).map(rel);
    expect(naming.filter((f) => !f.startsWith('android/app/src/lab/'))).toEqual([]);
    expect(naming).toContain('android/app/src/lab/AndroidManifest.xml');
    const gradle = files.filter((f) => /\.(gradle|kts)$/.test(f)).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n'));
    expect(gradle.filter((line) => /srcDirs?\b/.test(line) && /\blab\b/.test(line))).toEqual([]);
  });
});

// Pebble & Glass (build-plan track 1): the gallery scene draws src/design/pg, so the lab may reach its source files, and
// nothing beside them: not its tests, fixtures or mocks, not a sibling folder with a similar name, not the rest of src/design.
describe('F-4 for Pebble & Glass: src/design/pg, never its tests', () => {
  const at = (files: string[]) => labClosureViolations(APP, files.map((f) => path.join(APP, f)));

  it('admits the non-test source files of src/design/pg, at any depth', () => {
    expect(at(['src/design/pg/index.ts', 'src/design/pg/components/Buttons.tsx', 'src/design/pg/tokens/pebble.generated.ts'])).toEqual([]);
  });

  it('admits the glyph masks PGGlyph draws', () => {
    expect(at(['assets/glyphs/back.png', 'assets/glyphs/dir-up@3x.png'])).toEqual([]);
  });

  it.each([
    'src/design/pg/__tests__/barrel.test.ts',
    'src/design/pg/components/__tests__/buttons.test.tsx',
    'src/design/pg/__tests__/__fixtures__/render.tsx',
    'src/design/pg/__tests__/__fixtures__/skiaMock.js',
    'src/design/pg/components/Buttons.test.tsx',
    'assets/back.png',
    'assets/glyphs/deeper/back.png',
    'assets/glyphs/back.svg',
    'scripts/icons/glyphs.json',
    'src/design/pg/components/back.png',
    'src/design/pg/cover.png',
    'src/design/pgx/Other.ts',
    'src/design/pg.ts',
    'src/design/haptics.ts',
    'src/design/tokens.ts',
    'src/health/config.ts',
  ])('still denies %s', (file) => {
    expect(at([file])).toEqual([file]);
  });

  it('the pg modules are two classes, named once: ts and tsx under src/design/pg/, and the glyph masks', () => {
    expect(LAB_PG_MODULES.classes).toHaveLength(2);
    expect(LAB_PG_MODULES.classes.map((re: RegExp) => re.source.split('(?:')[0].split('[^')[0])).toEqual(['^src\\/design\\/pg\\/', '^assets\\/glyphs\\/']);
  });

  it('the closure of the pg barrel stays inside pg, v2 and the lab allow-lists (nothing of the app leaks in through it)', () => {
    const closure = importClosure(path.join(APP, 'src/design/pg/index.ts'));
    expect(labClosureViolations(APP, closure)).toEqual([]);
  });
});
