/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

// UI-627, RA-8 (#350 /ship audit at cece4bf): the app's KokonadaSelectableTextViewManager copies RN's final
// SelectableTextViewManager by hand. Pin RN's whole class body and its construction site, so any added member,
// init block, prop or callback breaks this file instead of silently diverging. The app copy differs from RN's in two
// deliberate ways only: it creates KokonadaTextView, and it is built with UnderlineSpanNormalizer (UI-601).
const APP = path.resolve(__dirname, '../..');
const RA = path.join(APP, 'node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const read = (f: string): string => (fs.existsSync(f) ? strip(fs.readFileSync(f, 'utf8')) : '');

describe("RN's RCTSelectableText manager is still exactly a renamed ReactTextViewManager (RA-8)", () => {
  it('its class body holds getName and the REACT_CLASS constant, and nothing else', () => {
    const kt = read(path.join(RA, 'views/text/SelectableTextViewManager.kt'));
    const at = kt.indexOf('public class SelectableTextViewManager');
    expect(at).toBeGreaterThan(-1);
    expect(kt.slice(at)).toMatch(
      /^public class SelectableTextViewManager\s*@JvmOverloads\s*public constructor\(reactTextViewManagerCallback: ReactTextViewManagerCallback\? = null\) :\s*ReactTextViewManager\(reactTextViewManagerCallback\) \{\s*override fun getName\(\): String = REACT_CLASS\s*public companion object \{\s*public const val REACT_CLASS: String = "RCTSelectableText"\s*\}\s*\}\s*$/,
    );
  });

  it('MainReactPackage builds it with no callback, so the only callback on the app copy is the one it adds', () => {
    const k = read(path.join(RA, 'shell/MainReactPackage.kt'));
    const calls = k.match(/SelectableTextViewManager\([^)]*\)/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((c) => c === 'SelectableTextViewManager()')).toBe(true);
  });
});
