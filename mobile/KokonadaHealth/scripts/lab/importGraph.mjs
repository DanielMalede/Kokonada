// The static import graph of the app's JS/TS, as Metro would follow it, for the Design Lab
// exclusion checks (MB-084).
//
//   · Only RELATIVE specifiers are followed. A bare specifier is a package under node_modules,
//     which is not app code and cannot import the lab.
//   · Every file is parsed by the TypeScript compiler (a real parser, so a quote inside JSX text
//     cannot hide an import from a regex), and every form that reaches a module counts:
//     import/export ... from, import 'x', import type, require('x'), import('x'), import x = require('x').
//   · A specifier resolves across EVERY platform the app builds for (android, ios, native, plain),
//     so a module reachable only on iOS still counts.
//
// Over-including is the safe direction for an exclusion check: an edge that does not exist can
// only make it stricter, while a missed edge would be a false green.

import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const PLATFORMS = ['android', 'ios', 'native'];
const EXTENSIONS = ['tsx', 'ts', 'jsx', 'js', 'mjs', 'cjs', 'json'];
const PARSED = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
// Dependencies and build outputs are never app source. The native project folders are skipped too,
// but only outside src/: a JS folder that happens to be called `android` inside src/ is app code.
const SKIP_ALWAYS = new Set(['node_modules', 'build', '.gradle', '.cxx', 'coverage', '.bundle', 'Pods', '.git']);
const NATIVE_DIRS = new Set(['android', 'ios']);

const isFile = (p) => {
  try { return fs.statSync(p).isFile(); } catch { return false; }
};

const kindOf = (file) => ({
  '.tsx': ts.ScriptKind.TSX, '.ts': ts.ScriptKind.TS, '.jsx': ts.ScriptKind.JSX,
}[path.extname(file)] ?? ts.ScriptKind.JS);

/** Every module specifier a source file names, in source order. */
export function moduleSpecifiers(source, fileName) {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kindOf(fileName));
  const out = [];
  const literal = (node) => (node && ts.isStringLiteralLike(node) ? node.text : null);
  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      out.push(literal(node.moduleSpecifier));
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      out.push(literal(node.moduleReference.expression));
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const isRequire = ts.isIdentifier(callee) && callee.text === 'require';
      const isDynamicImport = callee.kind === ts.SyntaxKind.ImportKeyword;
      if ((isRequire || isDynamicImport) && node.arguments.length > 0) out.push(literal(node.arguments[0]));
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      out.push(literal(node.argument.literal));
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out.filter((s) => typeof s === 'string');
}

/** Every file a relative specifier can resolve to, on any platform. Empty for a bare specifier. */
export function resolveRelative(fromFile, spec) {
  if (!spec.startsWith('./') && !spec.startsWith('../') && spec !== '.' && spec !== '..') return [];
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [base];
  for (const stem of [base, path.join(base, 'index')]) {
    for (const ext of EXTENSIONS) {
      for (const platform of PLATFORMS) candidates.push(`${stem}.${platform}.${ext}`);
      candidates.push(`${stem}.${ext}`);
    }
  }
  return [...new Set(candidates.filter(isFile))];
}

/** The files a source file imports, resolved. */
export function importsOf(file) {
  if (!PARSED.has(path.extname(file))) return [];
  const source = fs.readFileSync(file, 'utf8');
  return [...new Set(moduleSpecifiers(source, file).flatMap((spec) => resolveRelative(file, spec)))];
}

/** Every file reachable from `entry` through relative imports, `entry` included. Absolute, sorted. */
export function importClosure(entry) {
  const seen = new Set([path.resolve(entry)]);
  const queue = [path.resolve(entry)];
  while (queue.length) {
    for (const next of importsOf(queue.shift())) {
      if (!seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return [...seen].sort();
}

const toPosix = (appRoot, file) => path.relative(appRoot, file).split(path.sep).join('/');

/** Whether an app-relative posix path is Design Lab code: anything under src/design/lab/, or its entry. */
export const isLabPath = (relPosix) => relPosix.startsWith('src/design/lab/') || relPosix === 'index.lab.js';

/** The lab files among `files` (absolute), as app-relative posix paths. */
export function labModules(appRoot, files) {
  return files.map((f) => toPosix(appRoot, f)).filter(isLabPath).sort();
}

// ---- what the lab may import (F-4: deny by default) -----------------------------------------

/**
 * The only app modules outside the lab and v2 that the lab may reach: the circumplex geometry and
 * its own closure (wheelGeometry imports laneCommit, which imports nothing), and the v2 face sources
 * the typeface provider is mounted with (F6), whose closure outside v2 is the five bundled font
 * files. labExclusion.test.ts pins this list to those closures, so it cannot grow quietly.
 */
export const LAB_SHARED_MODULES = [
  'src/experience/wheel/wheelGeometry.ts', 'src/state/hot/laneCommit.ts',
  'src/design/v2FaceSources.ts',
  'assets/fonts/Heebo-Light.ttf', 'assets/fonts/Heebo-Regular.ttf', 'assets/fonts/Heebo-Medium.ttf',
  'assets/fonts/Heebo-SemiBold.ttf', 'assets/fonts/Bellefair-Regular.ttf',
];

/**
 * F-4 widened for batch B1 (P1 charter §0.2 (Y, P0); X1-B, DEC-195): what the B1 pages' lab scenes need, each class by
 * name. `exact`: the two copy catalogs, the legal links and the auth error codes (each closure stays inside v2 and these,
 * labExclusion.test.ts). `classes`: the batch pages (never a test file under them), the type-only app ports (one level,
 * never their tests; the adapters stay out), and the six pre-approved Google sign-in images (no other brand file). For B2's
 * G8 (UI-451: AttributionSlot and the strip, P3-21's attribution bounds) the two Spotify Full Logo files AttributionSlot's
 * manifest pins join them, by exact name: no other file of that folder. The
 * health config, the legal copy, the bundled legal documents and the auth session stay denied, each beside a planted
 * control in labExclusion.test.ts.
 */
export const LAB_B1_MODULES = Object.freeze({
  exact: Object.freeze(['src/i18n/catalog.en.ts', 'src/i18n/catalog.he.ts', 'src/legal/legalLinks.ts', 'src/auth/authErrors.ts']),
  classes: Object.freeze([
    /^src\/pages\/(?:[^/]+\/)+[^/]+\.(?:ts|tsx)$/,
    /^src\/app\/ports\/[^/]+\.ts$/,
    /^assets\/brand\/google\/google_signin_pill_(?:light|dark)(?:@[23]x)?\.png$/,
    /^assets\/brand\/spotify\/Spotify_Full_Logo_RGB_(?:White|Black)\.png$/,
    // RA-3: the copies the pages draw, scaled per density, by exact name (the manifest's SPOTIFY_SCREEN_COPIES).
    /^assets\/brand\/spotify\/screen\/Spotify_(?:Full|Primary)_Logo_RGB_(?:White|Black)(?:@[234]x)?\.png$/,
  ]),
});

/**
 * Pebble & Glass (build-plan track 1): the lab's gallery scene draws src/design/pg, so the lab may reach its source files:
 * .ts and .tsx at any depth under it, never a test, a mock or a fixture (LAB_NEVER), and the glyph masks its own PGGlyph
 * draws, the .png files directly in assets/glyphs/. Nothing else of src/design joins it, and no other image.
 * labExclusion.test.ts pins the class beside planted denials and checks the barrel's closure stays inside the allow-lists.
 */
export const LAB_PG_MODULES = Object.freeze({
  classes: Object.freeze([
    /^src\/design\/pg\/(?:[^/]+\/)*[^/]+\.(?:ts|tsx)$/,
    /^assets\/glyphs\/[^/]+\.png$/,
  ]),
});

/**
 * What no class lets in (RA-2, the #335 audit at 958c8fb): a test, a mock or a fixture folder at any depth, and a test or
 * spec file, so a page or a port never carries its tests into the lab.
 */
export const LAB_NEVER = Object.freeze([/(^|\/)(__tests__|__mocks__|__fixtures__)\//, /\.(test|spec)\.tsx?$/]);

const isB1Module = (f) => LAB_B1_MODULES.exact.includes(f)
  || (LAB_B1_MODULES.classes.some((re) => re.test(f)) && !LAB_NEVER.some((re) => re.test(f)));

const isPgModule = (f) => LAB_PG_MODULES.classes.some((re) => re.test(f)) && !LAB_NEVER.some((re) => re.test(f));

/**
 * The only packages the lab may import. Health, Bluetooth, auth and Spotify are not among them. `@scope/*` allows that
 * scope (P1's `@react-navigation/*`, F-4 for B1), never a package that merely starts with its name.
 * react-native-safe-area-context reads the window's insets for the F10 stage (UI-522); it holds no user data.
 */
export const LAB_PACKAGES = [
  'react', 'react-native', 'react-native-reanimated', '@shopify/react-native-skia', '@react-navigation/*', 'react-native-screens',
  'react-native-safe-area-context',
];

const packageAllowed = (pkg) => LAB_PACKAGES.some((p) => (p.endsWith('/*') ? pkg.startsWith(p.slice(0, -1)) : pkg === p));

/** The app modules among `files` (absolute) that the lab may not reach, as app-relative posix paths. */
export function labClosureViolations(appRoot, files) {
  return files
    .map((f) => toPosix(appRoot, f))
    .filter((f) => !isLabPath(f) && !f.startsWith('src/design/v2/') && !LAB_SHARED_MODULES.includes(f) && !isB1Module(f) && !isPgModule(f))
    .sort();
}

/** The package a bare specifier names: `@scope/name` for a scoped one, else its first segment. */
const packageOf = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
const isBare = (spec) => !spec.startsWith('.') && !spec.startsWith('/');

/** The packages a source names that are not on LAB_PACKAGES, in source order. */
export function packageViolationsInSource(source, fileName) {
  return moduleSpecifiers(source, fileName).filter(isBare).map(packageOf).filter((p) => !packageAllowed(p));
}

/** Every package the files (absolute) import, sorted and unique. */
export function barePackages(files) {
  const all = files.filter((f) => PARSED.has(path.extname(f)))
    .flatMap((f) => moduleSpecifiers(fs.readFileSync(f, 'utf8'), f).filter(isBare).map(packageOf));
  return [...new Set(all)].sort();
}

/** Every import of a package that is not on LAB_PACKAGES: [{ file, package }] (absolute file). */
export function labPackageViolations(files) {
  return files.filter((f) => PARSED.has(path.extname(f)))
    .flatMap((f) => packageViolationsInSource(fs.readFileSync(f, 'utf8'), f).map((p) => ({ file: f, package: p })));
}

/** Every parseable source file under the app root, outside dependencies and native build trees. */
export function appSources(appRoot) {
  const out = [];
  const skip = (full, name) =>
    SKIP_ALWAYS.has(name) || (NATIVE_DIRS.has(name) && !toPosix(appRoot, full).startsWith('src/'));
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (!skip(full, entry.name)) walk(full); }
      else if (PARSED.has(path.extname(entry.name))) out.push(full);
    }
  };
  walk(appRoot);
  return out.sort();
}

/** Every import edge that lands in the lab, from any app source file: [{ from, to }] (absolute). */
export function labImporters(appRoot) {
  const edges = [];
  for (const from of appSources(appRoot)) {
    for (const to of importsOf(from)) {
      if (isLabPath(toPosix(appRoot, to))) edges.push({ from, to });
    }
  }
  return edges;
}
