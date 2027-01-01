/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

// UI-1134 W-11, W-12: the words the phone itself shows. The app is called "Kokonada" in the launcher, in recents and on the locked
// notification (QuietNotice reads app_name); the Health Connect privacy page has Hebrew. Static: what is drawn is in the device list.
const RES = path.resolve(__dirname, '../../../android/app/src/main/res');
const MAIN = path.resolve(__dirname, '../../../android/app/src/main');
const read = (p: string) => fs.readFileSync(p, 'utf8');
const names = (xml: string) => [...xml.matchAll(/<string\s+name="(\w+)"([^>]*)>/g)].map((m) => ({ name: m[1], translatable: !/translatable="false"/.test(m[2]) }));
const value = (xml: string, name: string) => xml.match(new RegExp(`<string\\s+name="${name}"[^>]*>([^<]*)</string>`))?.[1];

describe('W-11: the label is the app\'s name', () => {
  it('app_name is "Kokonada", and the launcher and the activity both use it', () => {
    expect(value(read(path.join(RES, 'values/strings.xml')), 'app_name')).toBe('Kokonada');
    const manifest = read(path.join(MAIN, 'AndroidManifest.xml'));
    const labels = [...manifest.matchAll(/android:label="([^"]+)"/g)].map((m) => m[1]);
    expect(labels.length).toBeGreaterThan(0);
    expect([...new Set(labels)]).toEqual(['@string/app_name']);
  });

  it('the locked notification takes its title from the same label', () => {
    expect(read(path.join(MAIN, 'java/com/kokonadahealth/background/QuietNotice.kt'))).toContain('getString(R.string.app_name)');
  });

  it('the React component the activity starts keeps its own name (it is not the label)', () => {
    expect(read(path.join(MAIN, 'java/com/kokonadahealth/MainActivity.kt'))).toContain('getMainComponentName(): String = "KokonadaHealth"');
  });
});

describe('W-12: every sentence of the native screens has Hebrew', () => {
  const base = read(path.join(RES, 'values/strings.xml'));
  const he = read(path.join(RES, 'values-iw/strings.xml'));

  it('every translatable string of values/ is in values-iw/ (the name of the app is the same in both)', () => {
    const missing = names(base).filter((s) => s.translatable && s.name !== 'app_name').map((s) => s.name).filter((n) => !value(he, n));
    expect(missing).toEqual([]);
  });

  it('values-iw/ holds nothing values/ does not, and never the privacy address (no language may point at another page)', () => {
    const extra = names(he).map((s) => s.name).filter((n) => !names(base).some((b) => b.name === n));
    expect(extra).toEqual([]);
    expect(he).not.toContain('privacy_policy_url');
  });

  it('each of the three is Hebrew text', () => {
    for (const n of ['privacy_policy_label', 'privacy_policy_unavailable', 'privacy_policy_open_in_browser']) {
      expect([n, /[א-ת]/.test(value(he, n) ?? '')]).toEqual([n, true]);
    }
  });
});
