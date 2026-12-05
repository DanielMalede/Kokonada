// No `/// <reference types="node" />` here, unlike the tests under src/: from this root folder it loads
// @types/node's globals ahead of React Native's, and the project's fetch calls then fail their AbortSignal
// overloads (scripts/tsc's full-project ratchet). The node types still reach this file through the program.
import * as fs from 'fs';
import * as path from 'path';

// UI-600 (UI-573, UI-529). React Native 0.88 draws an underline (ReactUnderlineSpan) as a CanvasEffectSpan, and
// only on ReactTextView.onDraw's laid-out branch. When Android drops a TextView's layout (onConfigurationChanged on
// a dark-mode switch, a rotation or a resize, and some setters), the next draw takes RN's fallback `super.onDraw`,
// which draws no effect span and clips to the view's box: the underline is gone. The app's own text view rebuilds
// the dropped layout before RN picks its branch. Jest cannot run Kotlin, so this pins the Kotlin source, with
// comments stripped first (a name that survives only in a comment proves nothing), and trips when the installed
// React Native changes the code the workaround depends on.

const APP = path.resolve(__dirname, '..');
const KOTLIN = path.join(APP, 'android/app/src/main/java/com/kokonadahealth');
const RN = path.join(APP, 'node_modules/react-native');
const RN_TEXT = path.join(RN, 'ReactAndroid/src/main/java/com/facebook/react/views/text');

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const readIfPresent = (file: string): string => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

const NEW_FILES = [
  'KokonadaTextView.kt',
  'KokonadaTextViewManager.kt',
  'KokonadaTextPackage.kt',
  'KokonadaSelectableTextViewManager.kt',
  'UnderlineSpanNormalizer.kt',
].map((name) => path.join(KOTLIN, 'text', name));
const [viewFile, managerFile, packageFile, selectableFile, normalizerFile] = NEW_FILES;
const view = stripComments(readIfPresent(viewFile));
const manager = stripComments(readIfPresent(managerFile));
const pkg = stripComments(readIfPresent(packageFile));
const selectable = stripComments(readIfPresent(selectableFile));
const normalizer = stripComments(readIfPresent(normalizerFile));
const mainApplication = stripComments(fs.readFileSync(path.join(KOTLIN, 'MainApplication.kt'), 'utf8'));

// The body of the first `fun <name>(` in `code`, by brace matching.
const functionBody = (code: string, name: string): string => {
  const start = code.search(new RegExp(`fun ${name}\\(`));
  if (start < 0) return '';
  const open = code.indexOf('{', start);
  if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < code.length; i += 1) {
    if (code[i] === '{') depth += 1;
    if (code[i] === '}') depth -= 1;
    if (depth === 0) return code.slice(open + 1, i);
  }
  return '';
};

describe('the app text view is registered as RCTText ahead of React Native (assertion 1)', () => {
  it('the five new Kotlin files exist in com.kokonadahealth.text', () => {
    for (const file of NEW_FILES) expect(fs.existsSync(file)).toBe(true);
    for (const code of [view, manager, pkg, selectable, normalizer]) expect(code).toMatch(/^\s*package com\.kokonadahealth\.text\s*$/m);
  });

  it('MainApplication puts KokonadaTextPackage first in the package list', () => {
    expect(mainApplication).toContain('import com.kokonadahealth.text.KokonadaTextPackage');
    const apply = mainApplication.slice(mainApplication.indexOf('PackageList(this).packages'));
    expect(apply).toMatch(/^PackageList\(this\)\.packages\.apply\s*\{\s*add\(0, KokonadaTextPackage\(\)\)/);
    expect(mainApplication.match(/KokonadaTextPackage\(\)/g)).toHaveLength(1);
  });
});

describe('KokonadaTextPackage answers RCTText, or RCTSelectableText alone while the prepared-layout flag is on (assertion 2, RA-3)', () => {
  it('is a ReactPackage resolved lazily by name (ViewManagerOnDemandReactPackage)', () => {
    expect(pkg).toMatch(/class KokonadaTextPackage\s*:\s*ReactPackage\s*,\s*ViewManagerOnDemandReactPackage\s*\{/);
    expect(pkg).toContain('import com.facebook.react.ViewManagerOnDemandReactPackage');
  });

  it('creates nothing eagerly (the eager map skips on-demand packages, and a later package would win it)', () => {
    expect(pkg).toMatch(/override fun createViewManagers\([^)]*\)\s*:\s*List<ViewManager<in Nothing, in Nothing>>\s*=\s*emptyList\(\)/);
  });

  // With the flag off, RN's Text and selectable Text both mount RCTText (TextNativeComponent.js). With it on, RCTText
  // becomes RN's PreparedLayoutTextView (a ViewGroup: no TextView layout to drop), but selectable Text moves to
  // RCTSelectableText, still a ReactTextView with the defect; every legal surface is selectable.
  it('names and creates RCTText while enablePreparedTextLayout() is off, and RCTSelectableText alone while it is on', () => {
    const create = functionBody(pkg, 'createViewManager');
    expect(pkg).toMatch(/private const val RCT_TEXT = "RCTText"/);
    expect(pkg).toMatch(
      /override fun getViewManagerNames\([^)]*\)\s*:\s*Collection<String>\s*=\s*if \(preparedTextLayout\(\)\) listOf\(KokonadaSelectableTextViewManager\.REACT_CLASS\) else listOf\(RCT_TEXT\)/,
    );
    expect(pkg.match(/"RCTText"/g)).toHaveLength(1);
    expect(create).toMatch(/viewManagerName == RCT_TEXT && !preparedTextLayout\(\)\s*->\s*KokonadaTextViewManager\(\)/);
    expect(create).toMatch(
      /viewManagerName == KokonadaSelectableTextViewManager\.REACT_CLASS && preparedTextLayout\(\)\s*->\s*KokonadaSelectableTextViewManager\(\)/,
    );
    expect(create).toMatch(/else\s*->\s*null/);
    expect(create.match(/->/g)).toHaveLength(3);
    expect(pkg).toMatch(/fun preparedTextLayout\(\)[^=]*=\s*ReactNativeFeatureFlags\.enablePreparedTextLayout\(\)/);
    expect(pkg).toContain('import com.facebook.react.internal.featureflags.ReactNativeFeatureFlags');
  });

  it('the manager subclasses ReactTextViewManager built with the underline normalizer, and overrides createViewInstance alone', () => {
    expect(manager).toMatch(/class KokonadaTextViewManager\s*:\s*ReactTextViewManager\(UnderlineSpanNormalizer\)/);
    expect(manager.match(/\boverride\b/g)).toHaveLength(1);
    expect(manager).toMatch(
      /override fun createViewInstance\(context: ThemedReactContext\): ReactTextView\s*=\s*KokonadaTextView\(context\)/,
    );
  });

  // RN's SelectableTextViewManager is final, so it cannot be subclassed: the app's manager is what it is, a
  // ReactTextViewManager renamed RCTSelectableText (the tripwire below pins that RN's adds nothing else).
  it('the selectable manager is a ReactTextViewManager built with the underline normalizer, named RCTSelectableText, that creates KokonadaTextView', () => {
    expect(selectable).toMatch(/class KokonadaSelectableTextViewManager\s*:\s*ReactTextViewManager\(UnderlineSpanNormalizer\)/);
    expect(selectable).toMatch(/const val REACT_CLASS: String = "RCTSelectableText"/);
    expect(selectable.match(/\boverride\b/g)).toHaveLength(2);
    expect(selectable).toMatch(/override fun getName\(\): String = REACT_CLASS/);
    expect(selectable).toMatch(
      /override fun createViewInstance\(context: ThemedReactContext\): ReactTextView\s*=\s*KokonadaTextView\(context\)/,
    );
  });
});

describe('KokonadaTextView rebuilds a dropped layout before RN picks its draw branch (assertion 3)', () => {
  const onDraw = functionBody(view, 'onDraw');

  it('subclasses ReactTextView and overrides onDraw', () => {
    expect(view).toMatch(/class KokonadaTextView\(context: Context\)\s*:\s*ReactTextView\(context\)/);
    expect(view).toMatch(/override fun onDraw\(canvas: Canvas\)/);
  });

  it('only when the layout is gone, the text is set and the view has a size', () => {
    expect(onDraw).toMatch(/if \(layout == null && spanned != null && width > 0 && height > 0\) \{/);
  });

  it('forceLayout, then measure at EXACTLY its own size, then layout at its own bounds, then super.onDraw', () => {
    const at = (needle: string | RegExp): number => onDraw.search(needle);
    const force = at(/forceLayout\(\)/);
    const measure = at(
      /measure\(\s*MeasureSpec\.makeMeasureSpec\(width, MeasureSpec\.EXACTLY\),\s*MeasureSpec\.makeMeasureSpec\(height, MeasureSpec\.EXACTLY\),?\s*\)/,
    );
    const layout = at(/layout\(left, top, right, bottom\)/);
    const draw = at(/super\.onDraw\(canvas\)/);
    expect(force).toBeGreaterThan(-1);
    expect(measure).toBeGreaterThan(force);
    expect(layout).toBeGreaterThan(measure);
    expect(draw).toBeGreaterThan(layout);
    expect(onDraw.match(/super\.onDraw\(canvas\)/g)).toHaveLength(1);
  });

  // RA-5: TextView.onPreDraw also runs bringTextIntoView. measure itself may register the pre-draw listener (movable
  // or overflowing text), as Fabric's mount does; that part is not a difference.
  it('never rebuilds through TextView.onPreDraw (it would also scroll the text into view)', () => {
    expect(view).not.toMatch(/onPreDraw\(/);
  });
});

describe('the installed React Native still has the gap the workaround fills (assertion 4, a tripwire)', () => {
  it('react-native is 0.88.x: an upgrade re-checks whether the fallback still drops the effect spans', () => {
    const { version } = JSON.parse(fs.readFileSync(path.join(RN, 'package.json'), 'utf8')) as { version: string };
    expect(version).toMatch(/^0\.88\./);
  });

  it("ReactTextView.onDraw's layout-null branch is still a bare super.onDraw(canvas), with no effect-span pass", () => {
    const java = stripComments(fs.readFileSync(path.join(RN_TEXT, 'ReactTextView.java'), 'utf8'));
    const onDraw = java.slice(java.indexOf('protected void onDraw(Canvas canvas)'), java.indexOf('shouldDrawLayoutWithoutTextViewClip() {'));
    expect(onDraw).toMatch(
      /Layout layout = getLayout\(\);\s*if \(layout != null\) \{[\s\S]*drawTextEffects[\s\S]*\}\s*else\s*\{\s*super\.onDraw\(canvas\);\s*\}\s*\}\s*else\s*\{\s*super\.onDraw\(canvas\);\s*\}/,
    );
  });

  it('what the subclass depends on is still open and named as pinned', () => {
    const java = fs.readFileSync(path.join(RN_TEXT, 'ReactTextView.java'), 'utf8');
    const kt = fs.readFileSync(path.join(RN_TEXT, 'ReactTextViewManager.kt'), 'utf8');
    expect(java).toMatch(/public class ReactTextView extends AppCompatTextView/);
    expect(java).toMatch(/public @Nullable Spannable getSpanned\(\)/);
    expect(kt).toMatch(/public open class ReactTextViewManager/);
    expect(kt).toMatch(/public override fun createViewInstance\(context: ThemedReactContext\): ReactTextView/);
    expect(kt).toMatch(/public const val REACT_CLASS: String = "RCTText"/);
    expect(kt).toMatch(/public open fun getName\(\)|override fun getName\(\): String = REACT_CLASS/);
  });

  it("RN's SelectableTextViewManager is still a ReactTextViewManager that only renames itself RCTSelectableText", () => {
    const kt = stripComments(fs.readFileSync(path.join(RN_TEXT, 'SelectableTextViewManager.kt'), 'utf8'));
    expect(kt).toMatch(/public class SelectableTextViewManager[\s\S]*?:\s*ReactTextViewManager\(reactTextViewManagerCallback\)\s*\{/);
    expect(kt.match(/\boverride\b/g)).toHaveLength(1);
    expect(kt).toMatch(/override fun getName\(\): String = REACT_CLASS/);
    expect(kt).toMatch(/public const val REACT_CLASS: String = "RCTSelectableText"/);
  });
});

// UI-601 (RA-7), fix B1. RN 0.88 draws an underline (ReactUnderlineSpan) itself, in TextDecorationStyle.kt's
// drawSpannedDecoration: the first line runs from the text's start to the line's RIGHT edge and the last line from the
// line's LEFT edge to the text's end. In right-to-left text both are zero-length, so a Hebrew link that wraps draws no
// underline on its first or last line. Android's own UnderlineSpan is drawn per run by Layout.draw, in either direction
// and on RN's fallback draw path too. The normalizer swaps one for the other as RN builds each Spannable.
describe('UnderlineSpanNormalizer swaps RN underline spans for Android UnderlineSpan (UI-601, B1)', () => {
  const post = functionBody(normalizer, 'onPostProcessSpannable');

  it('is a stateless ReactTextViewManagerCallback object', () => {
    expect(normalizer).toMatch(/^\s*object UnderlineSpanNormalizer\s*:\s*ReactTextViewManagerCallback\s*\{/m);
    expect(normalizer).toContain('import com.facebook.react.views.text.ReactTextViewManagerCallback');
    expect(normalizer).toMatch(/override fun onPostProcessSpannable\(text: Spannable\)/);
    expect(normalizer).not.toMatch(/\b(var|lateinit)\b/);
  });

  it("matches RN's internal underline span by its fully qualified class name", () => {
    expect(normalizer).toMatch(
      /const val RN_UNDERLINE_SPAN: String = "com\.facebook\.react\.views\.text\.internal\.span\.ReactUnderlineSpan"/,
    );
    expect(post).toMatch(/text\.getSpans\(0, text\.length, CanvasEffectSpan::class\.java\)/);
    expect(post).toMatch(/\.javaClass\.name\s*(!=|==)\s*RN_UNDERLINE_SPAN/);
  });

  it('reads start, end and flags first, removes the RN span, then sets an UnderlineSpan over the same range and flags', () => {
    const at = (re: RegExp): number => post.search(re);
    const start = at(/val start = text\.getSpanStart\(span\)/);
    const end = at(/val end = text\.getSpanEnd\(span\)/);
    const flags = at(/val flags = text\.getSpanFlags\(span\)/);
    const remove = at(/text\.removeSpan\(span\)/);
    const set = at(/text\.setSpan\(UnderlineSpan\(\), start, end, flags\)/);
    for (const i of [start, end, flags]) {
      expect(i).toBeGreaterThan(-1);
      expect(remove).toBeGreaterThan(i);
    }
    expect(set).toBeGreaterThan(remove);
    expect(normalizer).toContain('import android.text.style.UnderlineSpan');
    expect(post.match(/setSpan\(/g)).toHaveLength(1);
    expect(post.match(/removeSpan\(/g)).toHaveLength(1);
  });
});

describe('the installed React Native still has the RTL underline gap B1 fills (UI-601 tripwires)', () => {
  const RN_SPAN = path.join(RN_TEXT, 'internal/span');

  it("TextDecorationStyle.kt still runs the first line to getLineRight and the last from getLineLeft (left-to-right only); drop the swap when this changes", () => {
    const kt = stripComments(fs.readFileSync(path.join(RN_TEXT, 'TextDecorationStyle.kt'), 'utf8'));
    expect(kt).toMatch(
      /val rawX1 =\s*if \(line == startLine\) layout\.getPrimaryHorizontal\(clampedStart\)\s*else layout\.getLineLeft\(line\)\s*val rawX2 =\s*if \(line == endLine\) layout\.getPrimaryHorizontal\(clampedEnd\) else layout\.getLineRight\(line\)/,
    );
  });

  it('ReactUnderlineSpan is still the internal CanvasEffectSpan at the class name the normalizer matches', () => {
    const kt = stripComments(readIfPresent(path.join(RN_SPAN, 'ReactUnderlineSpan.kt')));
    expect(kt).toMatch(/^\s*package com\.facebook\.react\.views\.text\.internal\.span\s*$/m);
    expect(kt).toMatch(/internal class ReactUnderlineSpan\([\s\S]*?\)\s*:\s*CanvasEffectSpan\(\), ReactSpan \{/);
    expect(readIfPresent(path.join(RN_SPAN, 'CanvasEffectSpan.kt'))).toMatch(/public abstract class CanvasEffectSpan\b/);
  });

  it('RN builds every Text underline as a ReactUnderlineSpan, and calls the callback on both spannable builders', () => {
    const kt = stripComments(fs.readFileSync(path.join(RN_TEXT, 'TextLayoutManager.kt'), 'utf8'));
    expect(kt.match(/ReactUnderlineSpan\(/g)).toHaveLength(2);
    expect(kt).not.toMatch(/\bUnderlineSpan\(\)/);
    expect(functionBody(kt, 'createSpannableFromAttributedString').match(/reactTextViewManagerCallback\?\.onPostProcessSpannable\(/g)).toHaveLength(2);
  });

  it("the view's spannable takes the constructor callback, and measurement takes the manager, which delegates to it", () => {
    const kt = stripComments(fs.readFileSync(path.join(RN_TEXT, 'ReactTextViewManager.kt'), 'utf8'));
    expect(kt).toMatch(/public constructor\(\s*protected var reactTextViewManagerCallback: ReactTextViewManagerCallback\? = null,?\s*\)/);
    expect(functionBody(kt, 'getReactTextUpdate')).toMatch(
      /TextLayoutManager\.getOrCreateSpannableForText\([\s\S]*?reactTextViewManagerCallback,[\s\S]*?\)\s*view\.setSpanned\(spanned\)/,
    );
    expect(kt).toMatch(/override fun onPostProcessSpannable\(text: Spannable\) \{\s*reactTextViewManagerCallback\?\.onPostProcessSpannable\(text\)\s*\}/);
    const fabric = stripComments(fs.readFileSync(path.join(RN, 'ReactAndroid/src/main/java/com/facebook/react/fabric/FabricUIManager.java'), 'utf8'));
    expect(fabric.match(/textViewManager instanceof ReactTextViewManagerCallback\s*\?\s*\(ReactTextViewManagerCallback\) textViewManager/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

// Android's UnderlineSpan draws in the text colour, solid. RN's span would honour textDecorationColor and
// textDecorationStyle; the swap drops both, so the app must not use them.
describe('no app source sets textDecorationColor or textDecorationStyle (UI-601 guard)', () => {
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '__tests__' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (/\.(ts|tsx|js|jsx)$/.test(e.name)) out.push(p);
    }
    return out;
  };

  it('src holds neither property', () => {
    const files = walk(path.join(APP, 'src'));
    expect(files.length).toBeGreaterThan(100);
    const hits = files.filter((f) => /textDecoration(Color|Style)/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(APP, f).split(path.sep).join('/'))).toEqual([]);
  });
});

// UI-624, fix F1. With targetSdk 35 or higher, TextView defaults useBoundsForWidth to true and breaks lines by glyph
// bounds, while RN measures by advances (its buildLayout never sets the flag). A label whose ink just overhangs its
// advances, laid out again after a configuration change, wraps inside a box RN sized for one line ("A sample link"
// drew "A sample"). Proven at T0 on API 36: with `am compat disable 63938206` the label stays one line.
describe('KokonadaTextView breaks lines by advances, as RN measured (UI-624, F1)', () => {
  it('turns useBoundsForWidth off on API 35 and up, in init', () => {
    const init = view.slice(view.search(/\binit\s*\{/));
    expect(view.search(/\binit\s*\{/)).toBeGreaterThan(-1);
    expect(init).toMatch(
      /^init\s*\{\s*if \(Build\.VERSION\.SDK_INT >= (Build\.VERSION_CODES\.VANILLA_ICE_CREAM|35)\) useBoundsForWidth = false\s*\}/,
    );
    expect(view).toContain('import android.os.Build');
  });

  it("RN's buildLayout still never sets useBoundsForWidth, and its reflection handle stays unused", () => {
    const kt = stripComments(fs.readFileSync(path.join(RN_TEXT, 'TextLayoutManager.kt'), 'utf8'));
    const build = functionBody(kt, 'buildLayout');
    expect(build).toMatch(/StaticLayout\.Builder\.obtain\(/);
    expect(build).not.toMatch(/UseBoundsForWidth/);
    expect(kt.match(/setUseBoundsForWidthMethod/g)).toHaveLength(1);
    const java = stripComments(fs.readFileSync(path.join(RN_TEXT, 'ReactTextView.java'), 'utf8'));
    expect(java).not.toMatch(/UseBoundsForWidth/);
  });

  it('the app targets SDK 35 or higher, where the TextView default is on (otherwise the switch is moot)', () => {
    const gradle = fs.readFileSync(path.join(APP, 'android/build.gradle'), 'utf8');
    const m = gradle.match(/targetSdkVersion = (\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m?.[1])).toBeGreaterThanOrEqual(35);
  });
});

describe('no logging in the new Kotlin (assertion 5, trigger T1)', () => {
  it.each(NEW_FILES.map((file) => [path.basename(file), file]))('%s calls no Log, FLog or println', (_name, file) => {
    const code = stripComments(readIfPresent(file));
    expect(code.length).toBeGreaterThan(0);
    expect(code).not.toMatch(/\bF?Log\.|\bprintln\(|android\.util\.Log\b/);
  });
});
