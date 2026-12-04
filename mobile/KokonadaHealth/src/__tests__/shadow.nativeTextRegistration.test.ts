/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

// UI-600, the /ship resilience audit of #350 at 800267a (RA-3, RA-4). The app's RCTText fix rests on React Native
// mechanics that a 0.88.x patch could change without touching the version or onDraw: the bridgeless resolver keeps
// the first on-demand answer in package order, the core packages come ahead of the app's, ReactTextView.onLayout is
// empty, and selectable Text rides RCTText only while enablePreparedTextLayout is off. Each is pinned here against
// the installed sources, comments stripped first.

const APP = path.resolve(__dirname, '../..');
const RN = path.join(APP, 'node_modules/react-native');
const RA = path.join(RN, 'ReactAndroid/src/main/java/com/facebook/react');
const KT = path.join(APP, 'android/app/src/main/java/com/kokonadahealth');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const read = (f: string): string => (fs.existsSync(f) ? strip(fs.readFileSync(f, 'utf8')) : '');
const walk = (dir: string, out: string[] = []): string[] => {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'build' || e.name === '__tests__' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(kt|java|ts|tsx|js)$/.test(e.name)) out.push(p);
  }
  return out;
};

describe('RCTText registration mechanics the fix relies on (RA-4)', () => {
  it('the bridgeless resolver keeps the first on-demand answer, in package order', () => {
    const k = read(path.join(RA, 'runtime/ReactInstance.kt'));
    expect(k).toMatch(
      /fun getLazyViewManager\(viewManagerName: String\)[\s\S]*?for \(reactPackage in reactPackages\) \{\s*if \(reactPackage is ViewManagerOnDemandReactPackage\) \{\s*val viewManager = reactPackage\.createViewManager\(context, viewManagerName\)\s*if \(viewManager != null\) \{[\s\S]*?return viewManager/,
    );
    expect(k).toMatch(/reactPackages\.add\(\s*CoreReactPackage\([\s\S]*?reactPackages\.addAll\(delegate\.reactPackages\)/);
  });

  it('ReactTextView.onLayout is still empty, so layout() at the same bounds does nothing else', () => {
    const j = read(path.join(RA, 'views/text/ReactTextView.java'));
    expect(j).toMatch(
      /protected void onLayout\(\s*boolean changed,\s*int textViewLeft,\s*int textViewTop,\s*int textViewRight,\s*int textViewBottom\)\s*\{\s*\}/,
    );
  });
});

describe('the prepared-layout flag stays off, or selectable text loses the fix (RA-3)', () => {
  it('RN defaults enablePreparedTextLayout to false', () => {
    const d = read(path.join(RA, 'internal/featureflags/ReactNativeFeatureFlagsDefaults.kt'));
    expect(d).toMatch(/override fun enablePreparedTextLayout\(\): Boolean = false/);
  });

  it('no app source overrides feature flags or names the flag outside KokonadaTextPackage', () => {
    const files = [...walk(path.join(APP, 'android/app/src')), ...walk(path.join(APP, 'src')), path.join(APP, 'index.js')];
    const hits = files
      .filter((f) => fs.existsSync(f))
      .filter((f) => /enablePreparedTextLayout|ReactNativeFeatureFlags\.override|dangerouslyForceOverride/.test(strip(fs.readFileSync(f, 'utf8'))))
      .map((f) => path.relative(APP, f).split(path.sep).join('/'));
    expect(hits).toEqual(['android/app/src/main/java/com/kokonadahealth/text/KokonadaTextPackage.kt']);
  });

  it('selectable Text rides RCTText while the flag is off', () => {
    const js = strip(fs.readFileSync(path.join(RN, 'Libraries/Text/TextNativeComponent.js'), 'utf8'));
    expect(js).toMatch(/export const NativeSelectableText[^=]*=\s*enablePreparedTextLayout\(\)\s*\?[\s\S]*?'RCTSelectableText'[\s\S]*?:\s*NativeText;/);
  });

  // RA-3, option (a): with the flag on, RCTText becomes PreparedLayoutTextView (no TextView layout to drop), but
  // selectable Text mounts RCTSelectableText, still a ReactTextView with the defect.
  it('while the flag is on, the package also answers RCTSelectableText with the app view', () => {
    const pkg = read(path.join(KT, 'text/KokonadaTextPackage.kt'));
    const selectable = read(path.join(KT, 'text/KokonadaSelectableTextViewManager.kt'));
    expect(pkg).toMatch(/if \(preparedTextLayout\(\)\) listOf\(KokonadaSelectableTextViewManager\.REACT_CLASS\)/);
    expect(pkg).toMatch(/KokonadaSelectableTextViewManager\.REACT_CLASS && preparedTextLayout\(\)\s*->\s*KokonadaSelectableTextViewManager\(\)/);
    expect(selectable).toMatch(/const val REACT_CLASS: String = "RCTSelectableText"/);
    expect(selectable).toMatch(/KokonadaTextView\(context\)/);
  });
});
