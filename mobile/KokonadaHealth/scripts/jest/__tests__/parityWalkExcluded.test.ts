/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import { spawnSync } from 'child_process';
import { appSources, importsOf, resolveRelative } from '../../lab/importGraph.mjs';

// The parity walk (scripts/lab/parity/) mounts the app's screens over the tests' fakes, so it and those fakes must be ABSENT
// from every release bundle. The same two facts as the field preview's (devPreviewExcluded.test.ts): index.js is its only way
// in, and index.js reaches it only inside `if (__DEV__)`, which Metro folds away before it collects dependencies.

const APP = path.resolve(__dirname, '../../..');
const WALK = 'scripts/lab/parity/';
const rel = (f: string) => path.relative(APP, f).split(path.sep).join('/');
const INDEX = fs.readFileSync(path.join(APP, 'index.js'), 'utf8');

function metroDeps(source: string, dev: boolean): string[] {
  const r = spawnSync(process.execPath, [path.join(APP, 'scripts/jest/metroDeps.mjs'), APP, 'index.js', String(dev)], {
    cwd: APP, input: source, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`metroDeps.mjs failed (${r.status}): ${r.stderr}`);
  return JSON.parse(r.stdout) as string[];
}
const intoWalk = (specs: string[]) =>
  specs.flatMap((s) => resolveRelative(path.join(APP, 'index.js'), s)).map(rel).filter((f) => f.startsWith(WALK));

it('the debug transform of index.js depends on the walk, the release one on nothing under it, and a planted unguarded one is caught', () => {
  expect(intoWalk(metroDeps(INDEX, true))).toEqual([`${WALK}devRoot.tsx`]);
  const release = metroDeps(INDEX, false);
  expect(release).toContain('./App');
  expect(intoWalk(release)).toEqual([]);
  expect(intoWalk(metroDeps(`${INDEX}\nrequire('./scripts/lab/parity/devRoot.tsx');\n`, false))).toEqual([`${WALK}devRoot.tsx`]);
});

it('no two files of the walk share a name: Metro takes "./x" for x.json before x.ts, and jest does not', () => {
  const names = fs.readdirSync(path.join(APP, WALK), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name.replace(/\.\w+$/, ''));
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});

describe('who imports what', () => {
  const edges = appSources(APP).flatMap((from: string) => importsOf(from).map((to: string) => ({ from: rel(from), to: rel(to) })));
  const test = (f: string) => /(^|\/)__tests__\//.test(f);

  it('no module outside the walk imports it but index.js', () => {
    expect([...new Set(edges.filter((e) => e.to.startsWith(WALK) && !e.from.startsWith(WALK)).map((e) => e.from))]).toEqual(['index.js']);
  });

  it('no module that ships imports the tests\' fakes: only tests and the walk do', () => {
    const users = edges.filter((e) => e.to.includes('/__fixtures__/') && !test(e.from)).map((e) => e.from);
    expect(users.length).toBeGreaterThan(0); // the walk's world does, so the scan sees them
    expect(users.filter((f) => !f.startsWith('scripts/'))).toEqual([]); // scripts/ is tooling: what of it a bundle holds is the test above
  });

  it('the walk imports nothing that reaches the real services: no bootstrap, no session, no secure store, no socket', () => {
    const real = /^src\/(appBootstrap|prodBootstrap|auth\/|platform\/|storage\/secureStore|health\/|net\/(socket|http|apiClient))/;
    const own = edges.filter((e) => e.from.startsWith(WALK) && !test(e.from) && real.test(e.to));
    expect(own).toEqual([]);
  });
});
