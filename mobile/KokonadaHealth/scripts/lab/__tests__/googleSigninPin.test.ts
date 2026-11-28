/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  CEILINGS,
  checkReport,
  compareVersions,
  parseReport,
} from '../googleSigninPin.mjs';

// The Google sign-in pin (MB-259). Google removed the legacy Sign-In APIs from
// play-services-auth 22.0.0 and play-services-base 18.11.0; the sign-in library reads
// `googlePlayServicesAuthVersion` from the root ext block. The checker reads a
// `./gradlew :app:dependencies` report and fails on a resolved version at or over either
// ceiling, so the rule is held in CI without running Gradle.

const APP = path.resolve(__dirname, '../../..');
const SCRIPT = path.join(APP, 'scripts/lab/googleSigninPin.mjs');
const FIXTURES = path.join(__dirname, '__fixtures__/googleSigninPin');
const report = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');

function run(args: string[], input?: string) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', input });
}

describe('compareVersions', () => {
  it('orders numeric segments numerically, not as text', () => {
    expect(compareVersions('18.11.0', '18.5.0')).toBeGreaterThan(0);
    expect(compareVersions('18.10.9', '18.11.0')).toBeLessThan(0);
    expect(compareVersions('22.0.0', '22.0.0')).toBe(0);
    expect(compareVersions('22', '21.4.0')).toBeGreaterThan(0);
    expect(compareVersions('18.11', '18.11.0')).toBe(0);
  });

  it('throws on a version it cannot read, so an unreadable version never passes', () => {
    expect(() => compareVersions('latest.release', '22.0.0')).toThrow(/version/);
  });
});

describe('parseReport', () => {
  it('reads the resolved version: after the arrow when present, the declared one otherwise', () => {
    const deps = parseReport(report('pinned.txt'));
    const auth = deps.filter((d) => d.module === 'com.google.android.gms:play-services-auth');
    const base = deps.filter((d) => d.module === 'com.google.android.gms:play-services-base');
    expect(auth.map((d) => d.resolved)).toEqual(['21.4.0', '21.4.0']);
    expect(base.map((d) => d.resolved)).toEqual(['18.5.0', '18.5.0', '18.5.0']);
  });

  it('does not take a sibling module (play-services-auth-base) for play-services-auth', () => {
    const modules = parseReport(report('pinned.txt')).map((d) => d.module);
    expect(modules).toContain('com.google.android.gms:play-services-auth-base');
    expect(modules).toContain('com.google.android.gms:play-services-auth-api-phone');
  });
});

describe('checkReport', () => {
  it('passes the pinned report: auth 21.4.0, base 18.5.0', () => {
    const result = checkReport(report('pinned.txt'));
    expect(result.errors).toEqual([]);
    expect(result.violations).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('fails a planted play-services-auth 22.0.0', () => {
    const result = checkReport(report('auth-22.txt'));
    expect(result.ok).toBe(false);
    expect(result.violations.map((v: { resolved: string }) => v.resolved)).toContain('22.0.0');
    expect(result.violations[0].module).toBe('com.google.android.gms:play-services-auth');
  });

  it('fails a planted play-services-base 18.11.0 and passes 18.10.9 just under it', () => {
    const over = checkReport(report('base-18.11.txt'));
    expect(over.ok).toBe(false);
    expect(over.violations.every((v: { module: string }) => v.module.endsWith(':play-services-base'))).toBe(true);
    expect(checkReport(report('base-18.10.txt')).ok).toBe(true);
  });

  it('never passes a report with no play-services-auth in it (an empty or wrong configuration)', () => {
    const result = checkReport(report('no-auth.txt'));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toMatch(/play-services-auth/);
  });

  it('never passes a report where play-services-auth FAILED to resolve', () => {
    const result = checkReport(report('auth-failed.txt'));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toMatch(/FAILED/);
  });

  it('pins the ceilings to Google\'s removal versions', () => {
    expect(CEILINGS).toEqual({
      'com.google.android.gms:play-services-auth': '22.0.0',
      'com.google.android.gms:play-services-base': '18.11.0',
    });
  });
});

// Real reports: `./gradlew :app:dependencies --configuration releaseRuntimeClasspath` on React
// Native 0.88.1 (main at 40526c8 plus the MB-259 pin), trimmed to the tree. The planted one is the
// same tree with an init script that makes :app ask for play-services-auth 22.0.0, run before
// the root build.gradle guard existed (with the guard, Gradle itself refuses to resolve it).
describe('real Gradle reports', () => {
  it('passes the real release classpath: play-services-auth 21.4.0, play-services-base 18.5.0', () => {
    const result = checkReport(report('real-release-rn0881.txt'));
    expect(result.errors).toEqual([]);
    expect(result.violations).toEqual([]);
    const seen = new Set(result.checked.map((d: { module: string; resolved: string }) => `${d.module}:${d.resolved}`));
    expect([...seen].sort()).toEqual([
      'com.google.android.gms:play-services-auth:21.4.0',
      'com.google.android.gms:play-services-base:18.5.0',
    ]);
  });

  it('fails the real release classpath with a planted play-services-auth 22.0.0', () => {
    const result = checkReport(report('real-release-auth22-planted.txt'));
    expect(result.ok).toBe(false);
    expect(result.violations.map((v: { resolved: string }) => v.resolved)).toEqual(['22.0.0', '22.0.0']);
  });
});

describe('the CLI', () => {
  it('exits 0 on the pinned report', () => {
    const r = run([path.join(FIXTURES, 'pinned.txt')]);
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });

  it('exits 1 on the planted 22.0.0 report and names the module', () => {
    const r = run([path.join(FIXTURES, 'auth-22.txt')]);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/play-services-auth.*22\.0\.0/);
  });

  it('reads the report from stdin when no file is given', () => {
    expect(run([], report('base-18.11.txt')).status).toBe(1);
    expect(run([], report('pinned.txt')).status).toBe(0);
  });

  it('exits 2, never 0, when the report cannot prove the pin', () => {
    expect(run([path.join(FIXTURES, 'no-auth.txt')]).status).toBe(2);
    expect(run([path.join(FIXTURES, 'does-not-exist.txt')]).status).toBe(2);
  });
});
