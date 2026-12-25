// The open-source licences list (compliance F8): it is generated from what ships, so it can neither miss a library
// nor name a wrong version. A library added to the lock, a version bumped, an Android coordinate added to a build file
// goes red here until `node scripts/licenses/generateLicenses.mjs` (or androidLibraries.mjs) says so.
import fs from 'node:fs';
import path from 'node:path';
import { BUILD_ONLY } from '../buildOnly.mjs';
import { ANDROID_LIBRARIES } from '../androidLibraries.mjs';
import { buildLicenseData, declaredCoordinates, licensesModule, shippedLockPaths, verifyLicenses } from '../licenses.mjs';
import { STRINGS } from '../../../src/i18n/v3/strings';

const APP_ROOT = path.resolve(__dirname, '../../..');
const FILE = path.join(APP_ROOT, 'src/pages/P9/v3/libraryLicenses.generated.ts');
const committed = fs.readFileSync(FILE, 'utf8');
const data = JSON.parse(committed.slice(committed.indexOf('LIBRARY_LICENSES: LibraryLicenses = ') + 'LIBRARY_LICENSES: LibraryLicenses = '.length, committed.lastIndexOf(';\n'))) as {
  texts: Record<string, string>;
  libraries: Array<{ name: string; version: string; license: string; copyright: string; text: string | null; platform: 'js' | 'android' }>;
};
const lock = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'package-lock.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'package.json'), 'utf8'));

describe('the committed licences file', () => {
  it('is what the generator makes from the lock and the installed packages now', () => {
    expect(committed).toBe(licensesModule(APP_ROOT));
  });

  it('has nothing wrong with it: every shipped library, at its version, every Android coordinate, every text', () => {
    expect(verifyLicenses(APP_ROOT, data)).toEqual([]);
  });

  it('lists every direct dependency of the app at the version the lock ships', () => {
    for (const name of Object.keys(pkg.dependencies)) {
      if (name.startsWith('@kokonada/')) continue; // our own module
      const locked = lock.packages[`node_modules/${name}`].version;
      expect(data.libraries.find((l) => l.platform === 'js' && l.name === name)?.version).toBe(locked);
    }
  });

  it('is sorted and lists no library twice', () => {
    const keys = data.libraries.map((l) => `${l.platform}|${l.name}|${l.version}`);
    expect(new Set(keys).size).toBe(keys.length);
    const names = data.libraries.map((l) => l.name.toLowerCase());
    expect(names).toEqual([...names].sort());
  });

  it('keeps each distinct licence text once, under the hash of the text, and every library points at one that exists', () => {
    const bodies = Object.values(data.texts);
    expect(new Set(bodies).size).toBe(bodies.length);
    for (const l of data.libraries) if (l.text) expect(data.texts[l.text]).toBeDefined();
  });

  it('names a licence for every library: none is "unknown"', () => {
    expect(data.libraries.filter((l) => !l.license || l.license === 'unknown').map((l) => l.name)).toEqual([]);
  });

  it('shows nothing that starts with "[": no placeholder in a name, an id, a copyright line or a text', () => {
    const shown = [
      ...data.libraries.flatMap((l) => [l.name, l.version, l.license, l.copyright]),
      ...Object.values(data.texts),
    ];
    expect(shown.filter((s) => s.trim().startsWith('['))).toEqual([]);
  });

  it('carries the standard Apache-2.0 text for the Android libraries that name it', () => {
    const apache = Object.values(data.texts).find((t) => t.startsWith('Apache License\n'));
    expect(apache).toContain('TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION');
    expect(data.libraries.filter((l) => l.license === 'Apache-2.0' && l.platform === 'android').every((l) => data.texts[l.text!] === apache)).toBe(true);
  });

  it('has no CRLF anywhere: a Windows checkout and CI make the same file', () => {
    expect(committed).not.toContain('\r');
  });
});

describe('the check itself', () => {
  it('goes red for a shipped library missing from the file', () => {
    const without = { ...data, libraries: data.libraries.filter((l) => l.name !== 'zustand') };
    expect(verifyLicenses(APP_ROOT, without).join('\n')).toMatch(/zustand@.* ships and is not in the list/);
  });

  it('goes red for a version that differs', () => {
    const bumped = { ...data, libraries: data.libraries.map((l) => (l.name === 'zustand' ? { ...l, version: '0.0.1' } : l)) };
    expect(verifyLicenses(APP_ROOT, bumped).join('\n')).toMatch(/zustand: the list has 0\.0\.1, the lock ships/);
  });

  it('goes red for a library that no longer ships', () => {
    const extra = { ...data, libraries: [...data.libraries, { ...data.libraries[0], name: 'left-pad', version: '1.0.0' }] };
    expect(verifyLicenses(APP_ROOT, extra).join('\n')).toMatch(/left-pad@1\.0\.0 is in the list and no longer ships/);
  });

  it('goes red for an Android coordinate a build file declares that the list lacks, or a literal version that differs', () => {
    const noWork = { ...data, libraries: data.libraries.filter((l) => l.name !== 'androidx.work:work-runtime-ktx') };
    expect(verifyLicenses(APP_ROOT, noWork).join('\n')).toMatch(/androidx\.work:work-runtime-ktx is declared in android\/app\/build\.gradle/);
    const old = { ...data, libraries: data.libraries.map((l) => (l.name === 'androidx.biometric:biometric' ? { ...l, version: '1.0.0' } : l)) };
    expect(verifyLicenses(APP_ROOT, old).join('\n')).toMatch(/androidx\.biometric:biometric: .* declares 1\.1\.0, the list has 1\.0\.0/);
  });

  it('goes red for a text a library points at that is not in the file, and for an orphan text', () => {
    const dangling = { ...data, libraries: data.libraries.map((l, i) => (i === 0 ? { ...l, text: 'deadbeef00' } : l)) };
    expect(verifyLicenses(APP_ROOT, dangling).join('\n')).toMatch(/its text deadbeef00 is not in the file/);
    const orphan = { ...data, texts: { ...data.texts, aaaaaaaaaa: 'x' } };
    expect(verifyLicenses(APP_ROOT, orphan).join('\n')).toMatch(/the text aaaaaaaaaa is used by no library/);
  });
});

describe('what the list leaves out is reviewed', () => {
  it('every build-only rule matches something in the lock, so the list cannot rot', () => {
    const names = Object.keys(lock.packages).filter(Boolean).map((k: string) => k.replace(/^.*node_modules\//, ''));
    for (const rule of BUILD_ONLY) {
      expect(typeof rule.reason).toBe('string');
      expect(rule.reason.length).toBeGreaterThan(20);
      if (rule.from) {
        const asker = names.filter((n: string) => rule.from!.test(n));
        expect(asker.length).toBeGreaterThan(0);
      } else {
        expect(names.some((n: string) => rule.match.test(n))).toBe(true);
      }
    }
  });

  it('the production tree reaches no build-only package', () => {
    const { paths } = shippedLockPaths(APP_ROOT);
    const names = paths.map((p: string) => p.replace(/^.*node_modules\//, ''));
    for (const rule of BUILD_ONLY) {
      if (rule.from) continue;
      expect(names.filter((n: string) => rule.match.test(n))).toEqual([]);
    }
  });

  it('every Android coordinate the shipped build files declare is on the checked list', () => {
    const listed = new Set(ANDROID_LIBRARIES.map((l: { name: string }) => l.name));
    const declared = declaredCoordinates(APP_ROOT);
    expect(declared.length).toBeGreaterThan(10);
    expect(declared.filter((c: { key: string }) => !listed.has(c.key))).toEqual([]);
  });

  it('is deterministic: generating twice makes the same data', () => {
    expect(JSON.stringify(buildLicenseData(APP_ROOT))).toBe(JSON.stringify(buildLicenseData(APP_ROOT)));
  });
});

describe('the words around the list', () => {
  const keys = Object.keys(STRINGS).filter((k) => /^(doc\.s\.(libs|fonts)|doc\.licenses|about\.licenses)/.test(k));

  it('no shown string of the licences document or its entry row is a bracketed placeholder', () => {
    expect(keys.length).toBeGreaterThan(4);
    for (const k of keys) {
      const v = (STRINGS as Record<string, { he: string; en: string }>)[k];
      expect(`${k}: ${v.he}`).not.toMatch(/: \s*\[/);
      expect(`${k}: ${v.en}`).not.toMatch(/: \s*\[/);
    }
  });
});
