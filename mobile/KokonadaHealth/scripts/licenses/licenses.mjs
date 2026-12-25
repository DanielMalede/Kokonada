// The open-source licences list (compliance F8; the licences document of the app, prototype V.doc). Generates
// src/pages/P9/v3/libraryLicenses.generated.ts from what ships: the production dependency tree of package-lock.json
// read against the installed packages' licence files, plus the Android libraries Gradle links (androidLibraries.mjs).
// Deterministic: sorted, line endings normalised, one licence text kept once per distinct text. Nothing is typed by hand
// and no licence is guessed: a package with no licence file is listed with the id its package.json declares and no text;
// one with neither is listed as "unknown" and named in the generator's report.
//
// The pure part (the CLI is generateLicenses.mjs).

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ANDROID_ALIASES, ANDROID_LIBRARIES, ANDROID_NOT_ARTIFACTS } from './androidLibraries.mjs';
import { BUILD_ONLY } from './buildOnly.mjs';

const lf = (s) => s.replace(/\r\n/g, '\n');
const read = (p) => lf(fs.readFileSync(p, 'utf8'));
const LICENSE_FILE = /^(licen[cs]e|copying)([-._].*)?$/i;
const NOTICE_FILE = /^notice([-._].*)?$/i;

// Our own code is not a third-party library. The Apple prebuilt Skia packages are iOS and tvOS and macOS binaries: the
// Android app does not contain them (iOS is frozen).
const NOT_THIRD_PARTY = /^(@kokonada\/|eslint-plugin-kokonada$)/;
const NOT_ANDROID_APP = /^react-native-skia-apple-/;

const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** `fromName`: the package that asks for `name` (null for the app itself). */
export const isBuildOnly = (name, fromName = null) =>
  BUILD_ONLY.some((r) => r.match.test(name) && (!r.from || (fromName !== null && r.from.test(fromName)))) || NOT_ANDROID_APP.test(name);

/** The lock path of `name` as `from` would resolve it (Node's walk up the node_modules folders), or null. */
function resolveLockPath(lock, from, name) {
  let base = from;
  for (;;) {
    const p = `${base ? `${base}/` : ''}node_modules/${name}`;
    if (lock.packages[p]) return p;
    if (!base) return null;
    const i = base.lastIndexOf('/node_modules/');
    base = i < 0 ? '' : base.slice(0, i);
  }
}

/** Every lock path of the production tree: package.json `dependencies`, walked through `dependencies` and `optionalDependencies`. */
export function shippedLockPaths(appRoot) {
  const lock = JSON.parse(fs.readFileSync(path.join(appRoot, 'package-lock.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  const seen = new Set();
  const queue = [];
  const push = (from, name) => {
    if (isBuildOnly(name, from ? nameOf(from) : null)) return;
    const p = resolveLockPath(lock, from, name);
    if (p) queue.push(p);
  };
  for (const name of Object.keys(pkg.dependencies ?? {})) push('', name);
  while (queue.length) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    seen.add(p);
    const entry = lock.packages[p];
    if (entry.link) { queue.push(entry.resolved); continue; }
    for (const d of Object.keys({ ...entry.dependencies, ...entry.optionalDependencies })) push(p, d);
  }
  return { lock, paths: [...seen].sort(compare) };
}

const nameOf = (lockPath) => lockPath.replace(/^.*node_modules\//, '');

function licenseId(entry, pkgJson) {
  const raw = entry.license ?? pkgJson?.license ?? pkgJson?.licenses ?? null;
  if (!raw) return 'unknown';
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) return raw.map((l) => (typeof l === 'string' ? l : l.type)).filter(Boolean).join(' OR ') || 'unknown';
  return raw.type ?? 'unknown';
}

/** The licence and notice files at the package root, in name order, as one text; '' when it has none. */
export function licenseTextOf(dir) {
  if (!fs.existsSync(dir)) return '';
  const files = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile());
  const pick = (re) => files.filter((f) => re.test(f)).sort(compare);
  const parts = [...pick(LICENSE_FILE), ...pick(NOTICE_FILE)].map((f) => read(path.join(dir, f)).trim());
  return parts.join('\n\n---\n\n');
}

/** The first line that names a copyright holder, or ''. */
export function copyrightOf(text) {
  for (const line of text.split('\n')) {
    const l = line.trim();
    if (l.length > 0 && l.length <= 200 && /^(copyright\b|\(c\)\s|©)/i.test(l)) return l;
  }
  return '';
}

function jsLibraries(appRoot) {
  const { lock, paths } = shippedLockPaths(appRoot);
  const out = [];
  for (const p of paths) {
    const entry = lock.packages[p];
    if (entry.link) continue; // the link's target is listed itself, and ours are not third-party
    const name = entry.name ?? nameOf(p);
    if (NOT_THIRD_PARTY.test(name) || p.startsWith('modules/')) continue;
    const dir = path.join(appRoot, p);
    const pkgJsonPath = path.join(dir, 'package.json');
    const pkgJson = fs.existsSync(pkgJsonPath) ? JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8')) : null;
    const text = licenseTextOf(dir);
    out.push({
      name, version: entry.version ?? pkgJson?.version ?? 'unknown', license: licenseId(entry, pkgJson),
      copyright: copyrightOf(text), text: text || null, platform: 'js',
    });
  }
  return out;
}

function androidLibraries(appRoot, lock) {
  const rn = lock.packages['node_modules/react-native'].version;
  const sources = {
    apache: read(path.join(appRoot, 'scripts/licenses/texts/Apache-2.0.txt')).trim(),
    'react-native': read(path.join(appRoot, 'node_modules/react-native/LICENSE')).trim(),
  };
  return ANDROID_LIBRARIES.map((l) => {
    const text = l.text ? sources[l.text] : null;
    return {
      name: l.name, version: l.version === '@react-native' ? rn : (l.version ?? ''), license: l.license,
      copyright: text ? copyrightOf(text) : '', text, platform: 'android',
    };
  });
}

/** { texts: { id: text }, libraries: [{ name, version, license, copyright, text: id | null, platform }] }, sorted. */
export function buildLicenseData(appRoot) {
  const { lock } = shippedLockPaths(appRoot);
  const seen = new Set();
  const all = [...jsLibraries(appRoot), ...androidLibraries(appRoot, lock)].filter((l) => {
    const k = `${l.platform}|${l.name}|${l.version}`; // one package at two lock paths, one version: one line
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const texts = {};
  const libraries = all.map((l) => {
    let id = null;
    if (l.text) { id = sha(l.text); texts[id] = l.text; }
    return { name: l.name, version: l.version, license: l.license, copyright: l.copyright, text: id, platform: l.platform };
  });
  libraries.sort((a, b) => compare(a.name.toLowerCase(), b.name.toLowerCase()) || compare(a.name, b.name) || compare(a.version, b.version) || compare(a.platform, b.platform));
  const sortedTexts = Object.fromEntries(Object.entries(texts).sort(([a], [b]) => compare(a, b)));
  return { texts: sortedTexts, libraries };
}

/** The text of the JSON file. */
export function licensesJson(appRoot) {
  const { texts, libraries } = buildLicenseData(appRoot);
  const lines = libraries.map((l) => `  ${JSON.stringify(l)}`).join(',\n');
  const tx = Object.entries(texts).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  return `{\n"generatedBy": "scripts/licenses/generateLicenses.mjs from package-lock.json, the installed packages and scripts/licenses/androidLibraries.mjs. Do not edit.",\n"texts": {\n${tx}\n},\n"libraries": [\n${lines}\n]\n}\n`;
}

/**
 * The file the app imports: the same data as a TypeScript module (the design-system lint admits no .json under src/, and
 * fontNotices.generated.ts is the precedent). Only the licences document requires it, and only when it opens.
 */
export function licensesModule(appRoot) {
  const json = licensesJson(appRoot).trimEnd();
  return `// GENERATED by scripts/licenses/generateLicenses.mjs. Do not edit.
// The libraries inside the app with their licences (package-lock.json, the installed packages and scripts/licenses/androidLibraries.mjs).
// About 150 KB: it is required only when the licences document opens (libraryLicenseRows.ts), never at start.

export interface LibraryLicense {
  name: string;
  version: string;
  license: string;
  copyright: string;
  text: string | null;
  platform: 'js' | 'android';
}

export interface LibraryLicenses {
  generatedBy: string;
  texts: Record<string, string>;
  libraries: LibraryLicense[];
}

export const LIBRARY_LICENSES: LibraryLicenses = ${json};
`;
}

/** The coordinates (group:artifact, literal version or null, file) a shipped build file declares. */
export function declaredCoordinates(appRoot) {
  const { paths, lock } = shippedLockPaths(appRoot);
  const files = [path.join(appRoot, 'android/app/build.gradle')];
  for (const p of paths) {
    const entry = lock.packages[p];
    const dir = entry.link ? path.join(appRoot, entry.resolved) : path.join(appRoot, p);
    const g = path.join(dir, 'android/build.gradle');
    if (fs.existsSync(g)) files.push(g);
  }
  const re = /^\s*(?:implementation|api|compileOnly|runtimeOnly)\b\s*\(?\s*(['"])([\w.-]+):([\w.-]+)(?::([^'"@$]+))?(?:@aar)?\1/gm;
  const out = [];
  for (const f of [...new Set(files)].sort(compare)) {
    for (const m of read(f).matchAll(re)) {
      const key = `${m[2]}:${m[3]}`;
      if (ANDROID_NOT_ARTIFACTS.has(m[2])) continue;
      out.push({ key: ANDROID_ALIASES[key] ?? key, version: m[4] && /^[\d]/.test(m[4]) && m[4] !== '+' ? m[4] : null, file: path.relative(appRoot, f).split(path.sep).join('/') });
    }
  }
  return out;
}

/**
 * What is wrong with a licences file (parsed JSON), as sentences; [] when it is complete and current: every shipped
 * library present at its locked version, no library that no longer ships, every Android coordinate the build files
 * declare listed (a literal version equal), and every text a library points at present and used.
 */
export function verifyLicenses(appRoot, data) {
  const problems = [];
  const { lock, paths } = shippedLockPaths(appRoot);
  const have = new Map(data.libraries.filter((l) => l.platform === 'js').map((l) => [`${l.name}@${l.version}`, l]));
  const want = new Set();
  for (const p of paths) {
    const entry = lock.packages[p];
    const name = entry.name ?? nameOf(p);
    if (entry.link || NOT_THIRD_PARTY.test(name) || p.startsWith('modules/')) continue;
    const id = `${name}@${entry.version}`;
    want.add(id);
    if (!have.has(id)) {
      const other = data.libraries.find((l) => l.platform === 'js' && l.name === name);
      problems.push(other ? `${name}: the list has ${other.version}, the lock ships ${entry.version}` : `${name}@${entry.version} ships and is not in the list`);
    }
  }
  for (const id of have.keys()) if (!want.has(id)) problems.push(`${id} is in the list and no longer ships`);
  const android = new Map(data.libraries.filter((l) => l.platform === 'android').map((l) => [l.name, l]));
  for (const c of declaredCoordinates(appRoot)) {
    const l = android.get(c.key);
    if (!l) problems.push(`${c.key} is declared in ${c.file} and is not in the list`);
    else if (c.version && l.version && c.version !== l.version) problems.push(`${c.key}: ${c.file} declares ${c.version}, the list has ${l.version}`);
  }
  const used = new Set();
  for (const l of data.libraries) {
    if (l.text) { used.add(l.text); if (!(l.text in data.texts)) problems.push(`${l.name}: its text ${l.text} is not in the file`); }
  }
  for (const k of Object.keys(data.texts)) if (!used.has(k)) problems.push(`the text ${k} is used by no library`);
  return problems;
}
