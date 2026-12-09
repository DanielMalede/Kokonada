/// <reference types="node" />
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { checkApkFonts, fontsOfApk } from '../assertApkFonts.mjs';

// The check the APK build runs against the built APK (compliance ruling 2026-12-09, C2): the APK must carry exactly the
// .ttf files of assets/fonts, which are the families FONT_NOTICES names, at assets/fonts/<File>.ttf where React Native
// looks them up, byte for byte. Every case plants a real zip (stored and deflated entries) and runs the real reader.

const APP = path.resolve(__dirname, '../../..');
const SCRIPT = path.join(APP, 'scripts/fonts/assertApkFonts.mjs');

function zip(entries: Array<{ name: string; data: Buffer; deflate?: boolean }>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const body = e.deflate ? zlib.deflateRawSync(e.data) : e.data;
    const crc = zlib.crc32(e.data);
    const method = e.deflate ? 8 : 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(e.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(e.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, body);
    centrals.push(central, name);
    offset += local.length + name.length + body.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

const FONTS_DIR = path.join(APP, 'assets/fonts');
const TTFS = fs.readdirSync(FONTS_DIR).filter((f) => f.endsWith('.ttf')).sort();
const OFLS = fs.readdirSync(FONTS_DIR).filter((f) => /^OFL-.*\.txt$/.test(f)).sort();
const bytes = (f: string) => fs.readFileSync(path.join(FONTS_DIR, f));

/** The entries a correct APK holds for fonts, plus unrelated ones. */
const goodEntries = () => [
  { name: 'AndroidManifest.xml', data: Buffer.from('manifest') },
  { name: 'classes.dex', data: Buffer.from('dex'), deflate: true },
  ...TTFS.map((f) => ({ name: `assets/fonts/${f}`, data: bytes(f), deflate: true })),
  ...OFLS.map((f) => ({ name: `assets/fonts/${f}`, data: bytes(f), deflate: true })),
];

let tmp: string;
beforeAll(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'apk-fonts-')); });
afterAll(() => { fs.rmSync(tmp, { recursive: true, force: true }); });
const apk = (name: string, entries: ReturnType<typeof goodEntries>) => {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, zip(entries));
  return file;
};

describe('checkApkFonts: the APK carries exactly the shipped faces (C2)', () => {
  it('the source of truth is the five v2 faces and their two licences', () => {
    expect(TTFS).toEqual(['Bellefair-Regular.ttf', 'Heebo-Light.ttf', 'Heebo-Medium.ttf', 'Heebo-Regular.ttf', 'Heebo-SemiBold.ttf']);
    expect(OFLS).toEqual(['OFL-Bellefair.txt', 'OFL-Heebo.txt']);
  });

  it('passes an APK with exactly those files, byte for byte', () => {
    const problems = checkApkFonts({ apkPath: apk('good.apk', goodEntries()), appRoot: APP });
    expect(problems).toEqual([]);
  });

  it('lists only assets/fonts/*.ttf of the archive', () => {
    expect(fontsOfApk(apk('list.apk', goodEntries()))).toEqual(TTFS);
  });

  it('fails when a font is missing from the APK (the bug that made every face fall back to Roboto)', () => {
    const entries = goodEntries().filter((e) => !e.name.endsWith('Heebo-Medium.ttf'));
    expect(checkApkFonts({ apkPath: apk('missing.apk', entries), appRoot: APP }).join('\n')).toMatch(/Heebo-Medium[.]ttf.*missing/i);
  });

  it('fails when the APK has no font at all', () => {
    const entries = goodEntries().filter((e) => !e.name.startsWith('assets/fonts/'));
    const problems = checkApkFonts({ apkPath: apk('none.apk', entries), appRoot: APP });
    expect(problems.length).toBeGreaterThanOrEqual(5);
  });

  it('fails when the APK carries a font that is not in assets/fonts (an extra, unlicensed face)', () => {
    const entries = [...goodEntries(), { name: `assets/fonts/Roboto-Regular${'.ttf'}`, data: Buffer.from('x') }];
    expect(checkApkFonts({ apkPath: apk('extra.apk', entries), appRoot: APP }).join('\n')).toMatch(/Roboto-Regular[.]ttf.*not in assets\/fonts/i);
  });

  it('fails when a font sits at the wrong path, where React Native would not find it', () => {
    const entries = goodEntries().map((e) => (e.name.endsWith('Heebo-Light.ttf') ? { ...e, name: 'res/raw/Heebo-Light.ttf' } : e));
    const problems = checkApkFonts({ apkPath: apk('wrongpath.apk', entries), appRoot: APP }).join('\n');
    expect(problems).toMatch(/Heebo-Light[.]ttf.*missing/i);
  });

  it('fails when a font file is not the shipped bytes (modified, truncated)', () => {
    const entries = goodEntries().map((e) => (e.name.endsWith('Bellefair-Regular.ttf') ? { ...e, data: Buffer.from('not a font') } : e));
    expect(checkApkFonts({ apkPath: apk('bytes.apk', entries), appRoot: APP }).join('\n')).toMatch(/Bellefair-Regular[.]ttf.*differs/i);
  });

  it('fails when a family has no licence text beside it in the APK (OFL: the text travels with the font)', () => {
    const entries = goodEntries().filter((e) => !e.name.endsWith('OFL-Heebo.txt'));
    expect(checkApkFonts({ apkPath: apk('nolicence.apk', entries), appRoot: APP }).join('\n')).toMatch(/OFL-Heebo[.]txt.*missing/i);
  });

  it('fails when the shipped set and the families of FONT_NOTICES disagree', () => {
    const root = fs.mkdtempSync(path.join(tmp, 'root-'));
    fs.mkdirSync(path.join(root, 'assets/fonts'), { recursive: true });
    fs.mkdirSync(path.join(root, 'src/pages/P14/licences'), { recursive: true });
    for (const f of [...TTFS, ...OFLS]) fs.copyFileSync(path.join(FONTS_DIR, f), path.join(root, 'assets/fonts', f));
    // A notices file that names only Heebo while Bellefair is shipped.
    fs.writeFileSync(
      path.join(root, 'src/pages/P14/licences/notices.generated.ts'),
      'export const FONT_NOTICES: readonly PackageNotice[] = [\n  { name: "Heebo", version: "3.100", licence: "OFL-1.1", text: 0, curated: false },\n];\n',
    );
    const problems = checkApkFonts({ apkPath: apk('notices.apk', goodEntries()), appRoot: root }).join('\n');
    expect(problems).toMatch(/Bellefair.*FONT_NOTICES/);
  });

  it('refuses a file that is not a readable zip: never reported clean', () => {
    const bad = path.join(tmp, 'bad.apk');
    fs.writeFileSync(bad, 'PK\u0003\u0004 truncated');
    expect(() => checkApkFonts({ apkPath: bad, appRoot: APP })).toThrow(/zip/i);
  });
});

describe('node scripts/fonts/assertApkFonts.mjs <apk>', () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: APP, encoding: 'utf8' });

  it('exits 0 on a good APK and says what it found', () => {
    const r = run(apk('cli-good.apk', goodEntries()));
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/5 font/);
  });

  it('exits 1 on a bad APK and names the problem', () => {
    const r = run(apk('cli-bad.apk', goodEntries().filter((e) => !e.name.endsWith('Heebo-Light.ttf'))));
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/Heebo-Light/);
  });

  it('exits 2 when it cannot run (no argument, a missing file): never a pass', () => {
    expect(run().status).toBe(2);
    expect(run(path.join(tmp, 'nope.apk')).status).toBe(2);
  });
});
