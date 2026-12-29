/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import { spawnSync } from 'child_process';
import { appSources, importsOf } from '../../lab/importGraph.mjs';

// MB-661: the playlist probe's two developer-menu entries are in no release bundle: Metro's own transform of index.js with dev
// false collects no dependency on src/app/playlistProbe.ts, with dev true it does, and no other module of the app imports it.

const APP = path.resolve(__dirname, '../../..');
const PROBE = './src/app/playlistProbe.ts';
const INDEX = fs.readFileSync(path.join(APP, 'index.js'), 'utf8');

function metroDeps(source: string, dev: boolean): string[] {
  const r = spawnSync(process.execPath, [path.join(APP, 'scripts/jest/metroDeps.mjs'), APP, 'index.js', String(dev)], {
    cwd: APP, input: source, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`metroDeps.mjs failed (${r.status}): ${r.stderr}`);
  return JSON.parse(r.stdout) as string[];
}

it('the debug bundle holds the probe, the release bundle does not, and an unguarded require is caught', () => {
  expect(metroDeps(INDEX, true)).toContain(PROBE);
  const release = metroDeps(INDEX, false);
  expect(release).toContain('./App');
  expect(release).not.toContain(PROBE);
  expect(metroDeps(`${INDEX}\nrequire('${PROBE}');\n`, false)).toContain(PROBE);
});

it('index.js is its only way in', () => {
  const file = path.join(APP, 'src/app/playlistProbe.ts');
  const importers = appSources(APP).filter((f: string) => !f.includes('__tests__') && importsOf(f).some((to: string) => path.resolve(to) === file));
  expect(importers.map((f: string) => path.relative(APP, f).split(path.sep).join('/'))).toEqual(['index.js']);
});
