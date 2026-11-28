// The Google sign-in pin check (MB-259). Google removed the legacy Sign-In APIs that
// @react-native-google-signin/google-signin's Android side calls from play-services-auth 22.0.0
// and play-services-base 18.11.0. The library takes its play-services-auth version from the root
// ext block's `googlePlayServicesAuthVersion` (android/build.gradle pins it), and the root
// build.gradle also refuses to resolve either module at or over its ceiling. This script holds
// the same rule over a written dependency report, as a lab and evidence tool (CI holds the rule
// through the Gradle guard, which googleSigninPin.test.ts pins statically):
//
//   cd android && ./gradlew :app:dependencies --configuration releaseRuntimeClasspath > deps.txt
//   node scripts/lab/googleSigninPin.mjs deps.txt        (or pipe the report on stdin)
//
// Exit codes: 0 every resolved play-services-auth and play-services-base is under its ceiling ·
// 1 a version is at or over a ceiling · 2 the report cannot prove the pin (no play-services-auth
// in it, a FAILED resolution, an unreadable version, a missing file). 2 is never a pass.

import fs from 'node:fs';

/** The first version of each module that no longer carries the legacy Sign-In APIs. */
export const CEILINGS = Object.freeze({
  'com.google.android.gms:play-services-auth': '22.0.0',
  'com.google.android.gms:play-services-base': '18.11.0',
});

const AUTH = 'com.google.android.gms:play-services-auth';
const NUMERIC = /^\d+(\.\d+)*$/;

/** Compares two dotted numeric versions; missing segments count as 0. Throws on anything else. */
export function compareVersions(a, b) {
  for (const v of [a, b]) {
    if (!NUMERIC.test(v)) throw new Error(`unreadable version "${v}"`);
  }
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const d = (i < x.length ? x[i] : 0) - (i < y.length ? y[i] : 0);
    if (d !== 0) return d;
  }
  return 0;
}

const TREE_PREFIX = /^[\s|]*[+\\]--- /;
const COORDS = /^([^:\s]+):([^:\s]+)(?::(\{[^}]*\}|\S+))?(.*)$/;

/**
 * Every external dependency line of a Gradle dependency report, as
 * { module, requested, resolved, failed, notResolved, line }. `resolved` is the version after
 * `->` when Gradle shows one, the declared version otherwise, and null for an unresolved `(n)` line.
 */
export function parseReport(text) {
  const deps = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (!TREE_PREFIX.test(raw)) return;
    const body = raw.replace(TREE_PREFIX, '').trim();
    if (body.startsWith('project ')) return;
    const m = body.match(COORDS);
    if (!m) return;
    const [, group, name, requested = null, rest] = m;
    const arrow = rest.match(/->\s*(\S+)/);
    const failed = /\bFAILED\b/.test(rest);
    const notResolved = /\(n\)/.test(rest);
    let resolved = arrow ? arrow[1] : requested;
    if (resolved && resolved.startsWith('{')) {
      resolved = resolved.replace(/^\{\s*(?:strictly|require|prefer)?\s*/, '').replace(/\s*\}$/, '');
    }
    if (failed || notResolved) resolved = null;
    deps.push({ module: `${group}:${name}`, requested, resolved, failed, notResolved, line: index + 1 });
  });
  return deps;
}

/** The pin rule over one report: { ok, violations, errors, checked }. */
export function checkReport(text) {
  const violations = [];
  const errors = [];
  const checked = [];
  for (const dep of parseReport(text)) {
    const ceiling = CEILINGS[dep.module];
    if (!ceiling) continue;
    if (dep.failed) {
      errors.push(`${dep.module} FAILED to resolve (line ${dep.line})`);
      continue;
    }
    if (dep.resolved === null) continue;
    try {
      if (compareVersions(dep.resolved, ceiling) >= 0) {
        violations.push({ module: dep.module, resolved: dep.resolved, ceiling, line: dep.line });
      }
      checked.push(dep);
    } catch (err) {
      errors.push(`${dep.module}: ${err.message} (line ${dep.line})`);
    }
  }
  if (!checked.some((d) => d.module === AUTH)) {
    errors.push(`no resolved ${AUTH} in the report: run it on releaseRuntimeClasspath of :app`);
  }
  return { ok: violations.length === 0 && errors.length === 0, violations, errors, checked };
}

function main(argv) {
  let text;
  try {
    text = argv.length > 0 ? fs.readFileSync(argv[0], 'utf8') : fs.readFileSync(0, 'utf8');
  } catch (err) {
    process.stderr.write(`googleSigninPin: cannot read the report: ${err.message}\n`);
    return 2;
  }
  const result = checkReport(text);
  for (const v of result.violations) {
    process.stderr.write(
      `googleSigninPin: ${v.module} resolves to ${v.resolved} (line ${v.line}); it must stay below ${v.ceiling}, where Google removed the legacy Sign-In APIs\n`
    );
  }
  for (const e of result.errors) process.stderr.write(`googleSigninPin: ${e}\n`);
  if (result.violations.length > 0) return 1;
  if (result.errors.length > 0) return 2;
  const seen = [...new Set(result.checked.map((d) => `${d.module}:${d.resolved}`))];
  process.stdout.write(`googleSigninPin: OK ${seen.join(', ')}\n`);
  return 0;
}

if (process.argv[1] && /googleSigninPin\.mjs$/.test(process.argv[1])) {
  process.exitCode = main(process.argv.slice(2));
}
