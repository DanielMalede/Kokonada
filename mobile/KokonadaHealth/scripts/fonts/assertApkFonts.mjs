// The font check for a built APK (compliance ruling 2026-12-09, C2; CMP-117).
//
//   node scripts/fonts/assertApkFonts.mjs <path-to.apk> [--root <app root>]
//
// The v2 faces reach the device only as files in the APK's assets: React Native on Android loads
// fonts/<fontFamily>.ttf from there, and a family it cannot find is drawn in Roboto without a word. The build copies
// assets/fonts into the APK (android/app/build.gradle, copyKokonadaFonts); this proves the built archive holds
//   · exactly the .ttf files of assets/fonts at assets/fonts/<File>.ttf, no more and no fewer, byte for byte;
//   · exactly the families FONT_NOTICES names (the P14 licences list), each with its OFL-<Family>.txt beside it.
//
// Exit codes: 0 the APK matches · 1 it does not · 2 the check could not run (no argument, no file, not a zip).
// 2 is never a pass.

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readZipEntries } from '../lab/lib/zip.mjs';

const FONTS_IN_APK = 'assets/fonts/';
const NOTICES = 'src/pages/P14/licences/notices.generated.ts';
const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The families FONT_NOTICES names, read from the committed notices module. */
function noticeFamilies(appRoot) {
  const text = fs.readFileSync(path.join(appRoot, NOTICES), 'utf8');
  const block = text.match(/export const FONT_NOTICES[^=]*=\s*\[([\s\S]*?)\n\];/);
  if (!block) throw new Error(`${NOTICES} declares no FONT_NOTICES`);
  return [...block[1].matchAll(/name:\s*"([^"]+)"/g)].map((m) => m[1]).sort(byCodePoint);
}

/** The entries of the archive that sit directly in assets/fonts/. */
function fontEntries(apkPath) {
  return readZipEntries(fs.readFileSync(apkPath)).filter((e) => e.name.startsWith(FONTS_IN_APK) && !e.name.slice(FONTS_IN_APK.length).includes('/'));
}

/** The .ttf file names the APK holds in assets/fonts/, sorted. */
export function fontsOfApk(apkPath) {
  return fontEntries(apkPath).map((e) => e.name.slice(FONTS_IN_APK.length)).filter((n) => /\.ttf$/i.test(n)).sort(byCodePoint);
}

/** [] when the APK carries exactly the shipped faces and licences; otherwise one sentence per problem. Throws when the archive is unreadable. */
export function checkApkFonts({ apkPath, appRoot = process.cwd() }) {
  const dir = path.join(appRoot, 'assets/fonts');
  const shipped = fs.readdirSync(dir).filter((f) => /\.ttf$/i.test(f)).sort(byCodePoint);
  const licences = fs.readdirSync(dir).filter((f) => /^OFL-.*\.txt$/.test(f)).sort(byCodePoint);
  const inApk = new Map(fontEntries(apkPath).map((e) => [e.name.slice(FONTS_IN_APK.length), e.data]));
  const problems = [];

  for (const f of shipped) {
    if (!inApk.has(f)) problems.push(`${f} is missing from the APK's ${FONTS_IN_APK} (React Native would draw that face in Roboto)`);
    else if (sha256(inApk.get(f)) !== sha256(fs.readFileSync(path.join(dir, f)))) problems.push(`${f} in the APK differs from assets/fonts/${f}`);
  }
  for (const f of [...inApk.keys()].filter((n) => /\.ttf$/i.test(n))) {
    if (!shipped.includes(f)) problems.push(`${f} is in the APK but not in assets/fonts (no licence text covers it)`);
  }

  const families = noticeFamilies(appRoot);
  const shippedFamilies = [...new Set(shipped.map((f) => f.split('-')[0]))].sort(byCodePoint);
  for (const fam of shippedFamilies) if (!families.includes(fam)) problems.push(`${fam} is shipped but FONT_NOTICES does not name it`);
  for (const fam of families) if (!shippedFamilies.includes(fam)) problems.push(`${fam} is in FONT_NOTICES but no ${fam}-*.ttf is shipped`);

  for (const f of licences) {
    if (!inApk.has(f)) problems.push(`${f} is missing from the APK's ${FONTS_IN_APK} (the OFL text travels with the font)`);
    else if (sha256(inApk.get(f)) !== sha256(fs.readFileSync(path.join(dir, f)))) problems.push(`${f} in the APK differs from assets/fonts/${f}`);
  }
  for (const fam of shippedFamilies) if (!licences.includes(`OFL-${fam}.txt`)) problems.push(`assets/fonts holds no OFL-${fam}.txt for ${fam}`);
  return problems;
}

function main(argv) {
  const args = [...argv];
  const at = args.indexOf('--root');
  const appRoot = at >= 0 ? path.resolve(args.splice(at, 2)[1] ?? '') : path.resolve(path.dirname(process.argv[1]), '../..');
  const [apkPath] = args;
  if (!apkPath) {
    console.error('usage: node scripts/fonts/assertApkFonts.mjs <path-to.apk> [--root <app root>]');
    return 2;
  }
  try {
    if (!fs.existsSync(apkPath)) throw new Error(`no such file: ${apkPath}`);
    const problems = checkApkFonts({ apkPath, appRoot });
    if (problems.length > 0) {
      console.error(`assertApkFonts: ${problems.length} problem(s) in ${apkPath}:\n  ${problems.join('\n  ')}`);
      return 1;
    }
    const found = fontsOfApk(apkPath);
    console.log(`assertApkFonts: ${found.length} font(s) in ${apkPath}, exactly the assets/fonts set: ${found.join(', ')}`);
    return 0;
  } catch (e) {
    console.error(`assertApkFonts: could not run: ${e instanceof Error ? e.message : e}`);
    return 2;
  }
}

if (process.argv[1] && /assertApkFonts\.mjs$/.test(process.argv[1])) process.exitCode = main(process.argv.slice(2));
