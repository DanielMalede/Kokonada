// UI-528 T3: the window is edge to edge on every supported API (26 to 36), with the designer's conditions
// on the system bars held in the native config. A static guard over the files Android reads: it proves the
// configuration, not the device (the emulator captures on API 30, 34 and 36 do that).
//
// - edgeToEdgeEnabled=true reaches RN as BuildConfig.IS_EDGE_TO_EDGE_ENABLED, and ReactActivityDelegate
//   calls window.enableEdgeToEdge() (transparent bars, the three-button scrim from the theme's
//   enforceNavigationBarContrast, which defaults to true).
// - The bar icons follow the face: the light face takes dark icons (windowLightStatusBar and, from API 27,
//   windowLightNavigationBar), and since configChanges includes uiMode, MainActivity re-applies them on a
//   live light/dark switch.

import * as fs from 'fs';
import * as path from 'path';

const ANDROID = path.join(__dirname, '..', '..', 'android');
const RES = path.join(ANDROID, 'app', 'src', 'main', 'res');
const read = (...p: string[]) => fs.readFileSync(path.join(...p), 'utf8');

const valuesDirs = fs.readdirSync(RES).filter((d) => /^values(-|$)/.test(d));
const allValuesXml = valuesDirs.flatMap((d) =>
  fs.readdirSync(path.join(RES, d)).filter((f) => f.endsWith('.xml')).map((f) => ({ file: `${d}/${f}`, text: read(RES, d, f) })),
);

/** The `AppTheme` style of a values directory: its parent and its items, by name. */
function appTheme(dir: string): { parent: string; items: Record<string, string> } {
  const xml = read(RES, dir, 'styles.xml');
  const m = xml.match(/<style\s+name="AppTheme"\s+parent="([^"]+)"\s*>([\s\S]*?)<\/style>/);
  if (!m) { throw new Error(`no AppTheme in ${dir}/styles.xml`); }
  const items: Record<string, string> = {};
  for (const it of m[2].matchAll(/<item\s+name="([^"]+)"(?:\s+[^>]*)?>([^<]*)<\/item>/g)) {
    items[it[1]] = it[2].trim();
  }
  return { parent: m[1], items };
}

describe('edge to edge on every supported API (UI-528)', () => {
  it('gradle.properties turns edge to edge on for the whole app', () => {
    const props = read(ANDROID, 'gradle.properties');
    const active = props.split(/\r?\n/).filter((l) => /^\s*edgeToEdgeEnabled\s*=/.test(l));
    expect(active).toEqual(['edgeToEdgeEnabled=true']);
  });

  it('no theme opts out of the enforcement', () => {
    for (const { file, text } of allValuesXml) {
      expect({ file, optOut: /windowOptOutEdgeToEdgeEnforcement/.test(text) }).toEqual({ file, optOut: false });
    }
  });

  it('no theme ever turns the navigation-bar contrast scrim off (three-button navigation keeps it)', () => {
    for (const { file, text } of allValuesXml) {
      expect({ file, off: /enforceNavigationBarContrast"\s*>\s*false/.test(text) }).toEqual({ file, off: false });
    }
    const activity = read(ANDROID, 'app', 'src', 'main', 'java', 'com', 'kokonadahealth', 'MainActivity.kt');
    expect(activity).not.toMatch(/isNavigationBarContrastEnforced\s*=\s*false/);
  });

  describe('the bar icons follow the face', () => {
    const variants = [
      { dir: 'values', light: true, nav: false },
      { dir: 'values-night', light: false, nav: false },
      { dir: 'values-v27', light: true, nav: true },
      { dir: 'values-night-v27', light: false, nav: true },
    ];

    it.each(variants)('$dir: windowLightStatusBar is $light', ({ dir, light }) => {
      expect(appTheme(dir).items['android:windowLightStatusBar']).toBe(String(light));
    });

    it.each(variants.filter((v) => v.nav))('$dir: windowLightNavigationBar is $light (API 27+)', ({ dir, light }) => {
      expect(appTheme(dir).items['android:windowLightNavigationBar']).toBe(String(light));
    });

    it('windowLightNavigationBar sits only in the -v27 directories (the attribute is API 27; minSdk is 26)', () => {
      for (const { file, text } of allValuesXml) {
        const dir = file.split('/')[0];
        if (!/-v27$/.test(dir)) { expect({ file, nav: /windowLightNavigationBar/.test(text) }).toEqual({ file, nav: false }); }
      }
    });

    it('every AppTheme variant keeps the base theme and its items, so the variants differ only in the bars', () => {
      const base = appTheme('values');
      for (const { dir } of variants) {
        const v = appTheme(dir);
        expect(v.parent).toBe(base.parent);
        expect(v.items['android:editTextBackground']).toBe(base.items['android:editTextBackground']);
      }
    });

    it('MainActivity re-applies both icon appearances on a live uiMode change (configChanges keeps the activity)', () => {
      const manifest = read(ANDROID, 'app', 'src', 'main', 'AndroidManifest.xml');
      const mainActivity = manifest.match(/<activity\s[^>]*android:name="\.MainActivity"[^>]*>/)?.[0] ?? '';
      expect(mainActivity).toMatch(/android:configChanges="[^"]*uiMode/);

      const activity = read(ANDROID, 'app', 'src', 'main', 'java', 'com', 'kokonadahealth', 'MainActivity.kt');
      const body = activity.match(/override fun onConfigurationChanged\([\s\S]*$/)?.[0] ?? '';
      expect(body).toMatch(/super\.onConfigurationChanged\(/);
      expect(body).toMatch(/UI_MODE_NIGHT_MASK/);
      expect(body).toMatch(/isAppearanceLightStatusBars\s*=/);
      expect(body).toMatch(/isAppearanceLightNavigationBars\s*=/);
    });
  });
});
