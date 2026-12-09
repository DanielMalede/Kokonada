/// <reference types="node" />
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { collectFonts, collectNotices, generateNotices, LICENCE_TEMPLATES, renderNotices, sourcesOfMap } from '../generateNotices.mjs';

// C-P14-1 (B3 P14 charter §2, §8; RA-122, QA-163): the open-source notices, generated from the lockfile's production
// closure and the licence files the installed packages ship, sorted and byte-identical on every run. A package with no
// licence text fails the run unless the curated list names its holder. These cases plant real trees on disk (a
// package-lock.json and node_modules/<pkg>/{package.json,LICENSE}) and run the generator over them; the last case runs
// it over the real app and holds the committed notices.generated.ts to its output.

const APP = path.resolve(__dirname, '../../..');
const COMMITTED = path.join(APP, 'src/pages/P14/licences/notices.generated.ts');

interface Planted {
  readonly version: string;
  readonly license?: string;
  readonly author?: string;
  readonly files?: Readonly<Record<string, string>>;
  readonly lock?: Readonly<Record<string, unknown>>;
  /** Listed in the lockfile, never installed. */
  readonly absent?: boolean;
}

function plant(packages: Readonly<Record<string, Planted>>, order?: readonly string[]): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p14-notices-'));
  const lockPackages: Record<string, unknown> = { '': { name: 'app', version: '1.0.0' } };
  for (const key of order ?? Object.keys(packages)) {
    const p = packages[key];
    lockPackages[key] = { version: p.version, ...(p.lock ?? {}) };
    if (p.absent) continue;
    const dir = path.join(root, key);
    fs.mkdirSync(dir, { recursive: true });
    const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, version: p.version, license: p.license, author: p.author }));
    for (const [file, text] of Object.entries(p.files ?? {})) fs.writeFileSync(path.join(dir, file), text);
  }
  fs.writeFileSync(path.join(root, 'package-lock.json'), JSON.stringify({ name: 'app', lockfileVersion: 3, packages: lockPackages }));
  return root;
}

const MIT_A = 'MIT License\r\n\r\nCopyright (c) 2020 Alpha Author   \r\n\r\nPermission is hereby granted.\r\n';
const BASE: Record<string, Planted> = {
  'node_modules/zeta': { version: '2.0.0', license: 'ISC', files: { LICENSE: 'ISC License\n\nCopyright (c) Zeta\n' } },
  'node_modules/alpha': { version: '1.2.3', license: 'MIT', files: { 'LICENSE.md': MIT_A } },
  'node_modules/@scope/beta': { version: '0.1.0', license: 'Apache-2.0', files: { 'license.txt': 'Apache beta text' } },
  'node_modules/stream-like': { version: '1.0.0', license: 'Unlicense', files: { UNLICENSE: 'This is free and unencumbered software.' } },
  'node_modules/devtool': { version: '9.9.9', license: 'MIT', lock: { dev: true } },
  'node_modules/host-binary': { version: '1.0.0', license: 'LGPL-3.0', lock: { os: ['win32'], cpu: ['x64'], optional: true } },
  'node_modules/missing-optional': { version: '1.0.0', lock: { optional: true }, absent: true },
  'node_modules/@kokonada/local': { version: '1.0.0', lock: { link: true } },
};

describe('collectNotices over a planted tree', () => {
  it('takes the production closure, sorted by name, with each licence file normalised (LF, no trailing blanks)', () => {
    const notices = collectNotices({ root: plant(BASE) });
    expect(notices.map((n) => `${n.name}@${n.version} ${n.licence}`)).toEqual([
      '@scope/beta@0.1.0 Apache-2.0',
      'alpha@1.2.3 MIT',
      'stream-like@1.0.0 Unlicense',
      'zeta@2.0.0 ISC',
    ]);
    expect(notices.find((n) => n.name === 'alpha')?.text).toBe('MIT License\n\nCopyright (c) 2020 Alpha Author\n\nPermission is hereby granted.');
  });

  it('leaves out dev packages, host-only binaries (os or cpu), absent optional ones and linked local packages', () => {
    const names = collectNotices({ root: plant(BASE) }).map((n) => n.name);
    for (const left of ['devtool', 'host-binary', 'missing-optional', '@kokonada/local']) expect(names).not.toContain(left);
  });

  it('a nested copy at the same version is one notice; a nested copy at another version is its own', () => {
    const root = plant({
      ...BASE,
      'node_modules/zeta/node_modules/alpha': { version: '1.2.3', license: 'MIT', files: { LICENSE: MIT_A } },
      'node_modules/zeta/node_modules/inner': { version: '3.0.0', license: 'MIT', files: { LICENSE: 'inner' } },
      'node_modules/inner': { version: '4.0.0', license: 'MIT', files: { LICENSE: 'inner four' } },
    });
    const ids = collectNotices({ root }).map((n) => `${n.name}@${n.version}`);
    expect(ids.filter((id) => id === 'alpha@1.2.3')).toHaveLength(1);
    expect(ids).toEqual(expect.arrayContaining(['inner@3.0.0', 'inner@4.0.0']));
  });

  it('a planted package with no licence text fails the run, naming it', () => {
    const root = plant({ ...BASE, 'node_modules/silent': { version: '1.0.0', license: 'MIT' } });
    expect(() => collectNotices({ root })).toThrow(/silent@1\.0\.0.*no licence text/);
  });

  it('a production package the lockfile lists but nobody installed fails the run (lock and install drifted)', () => {
    const root = plant({ ...BASE, 'node_modules/gone': { version: '1.0.0', license: 'MIT', absent: true } });
    expect(() => collectNotices({ root })).toThrow(/gone.*not installed/);
  });

  it('the curated list supplies the text from the SPDX template and the named holder, and says so', () => {
    const root = plant({ ...BASE, 'node_modules/silent': { version: '1.0.0', license: 'MIT' } });
    const notices = collectNotices({ root, curated: { silent: { holder: 'Silent Holder', why: 'the package ships no LICENSE file' } } });
    const silent = notices.find((n) => n.name === 'silent');
    expect(silent?.source).toBe('curated');
    expect(silent?.text.startsWith('MIT License\n\nCopyright (c) Silent Holder\n\nPermission is hereby granted')).toBe(true);
  });

  it('a curated holder for a licence with no template still fails, never a guessed text', () => {
    const root = plant({ ...BASE, 'node_modules/odd': { version: '1.0.0', license: 'WTFPL' } });
    expect(() => collectNotices({ root, curated: { odd: { holder: 'Odd', why: 'test' } } })).toThrow(/odd@1\.0\.0.*WTFPL/);
  });

  it('a source map narrows the list to the packages the bundle really holds', () => {
    const root = plant(BASE);
    const sources = ['/app/index.js', '/app/node_modules/alpha/index.js', 'webpack:///node_modules/@scope/beta/lib/x.js'];
    expect(collectNotices({ root, sources }).map((n) => n.name)).toEqual(['@scope/beta', 'alpha']);
  });
});

describe('sourcesOfMap: Metro writes an indexed source map (ROWS_OWED #81)', () => {
  const alphaSources = ['/app/index.js', '/app/node_modules/alpha/index.js'];
  const betaSources = ['webpack:///node_modules/@scope/beta/lib/x.js'];

  it('reads the top-level `sources` of a plain map', () => {
    expect(sourcesOfMap({ version: 3, sources: alphaSources })).toEqual(alphaSources);
  });

  it('reads every section\'s `sources` of an indexed map (`sections`), in order', () => {
    const indexed = { version: 3, sections: [{ offset: { line: 0, column: 0 }, map: { sources: alphaSources } }, { offset: { line: 9, column: 0 }, map: { sources: betaSources } }] };
    expect(sourcesOfMap(indexed)).toEqual([...alphaSources, ...betaSources]);
  });

  it('narrows the notices to the packages an indexed map lists (not silently all of them)', () => {
    const root = plant(BASE);
    const indexed = { sections: [{ offset: { line: 0, column: 0 }, map: { sources: alphaSources } }, { offset: { line: 5, column: 0 }, map: { sources: betaSources } }] };
    const all = collectNotices({ root }).map((n) => n.name);
    const narrowed = collectNotices({ root, sources: sourcesOfMap(indexed) }).map((n) => n.name);
    expect(all.length).toBeGreaterThan(narrowed.length);
    expect(narrowed).toEqual(['@scope/beta', 'alpha']);
  });

  it('refuses a map with neither `sources` nor `sections`, or one that lists nothing, instead of keeping every package', () => {
    expect(() => sourcesOfMap({ version: 3 })).toThrow(/sources/);
    expect(() => sourcesOfMap({ sections: [] })).toThrow(/lists no sources/);
    expect(() => sourcesOfMap({ sources: [] })).toThrow(/lists no sources/);
    expect(() => sourcesOfMap(null)).toThrow(/sources/);
  });
});

describe('collectFonts: the bundled faces and their per-family OFL texts (CMP-117, CMP-120)', () => {
  function fonts(files: Readonly<Record<string, string>>): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p14-fonts-'));
    fs.mkdirSync(path.join(root, 'assets/fonts'), { recursive: true });
    for (const [file, text] of Object.entries(files)) fs.writeFileSync(path.join(root, 'assets/fonts', file), text);
    return root;
  }
  const OFL = 'Copyright 2014 The Heebo Project Authors\r\n\r\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.\r\n';

  it('one notice per family, from its own OFL file, sorted', () => {
    const root = fonts({ 'Heebo-Regular.ttf': 'x', 'Heebo-Medium.ttf': 'x', 'Bellefair-Regular.ttf': 'x', 'OFL-Heebo.txt': OFL, 'OFL-Bellefair.txt': 'Copyright 2015 Bellefair\n' });
    const out = collectFonts({ root });
    expect(out.map((f) => `${f.name}@${f.version} ${f.licence}`)).toEqual(['Bellefair@1.003 OFL-1.1', 'Heebo@3.100 OFL-1.1']);
    expect(out[1].text).toBe('Copyright 2014 The Heebo Project Authors\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.');
  });

  it('a bundled face with no OFL text of its own fails the run', () => {
    const root = fonts({ 'Heebo-Regular.ttf': 'x', 'Bellefair-Regular.ttf': 'x', 'OFL-Bellefair.txt': 'b' });
    expect(() => collectFonts({ root })).toThrow(/Heebo.*OFL-Heebo[.]txt/);
  });

  it('a face the list does not know (a planted face) fails the run, never a silent extra', () => {
    // The planted face's file name is assembled here, so fontLicence.test.ts (HX-8) does not read it as a font the app loads.
    const planted = ['PlantedFace-Medium', 'ttf'].join('.');
    const root = fonts({ 'Heebo-Regular.ttf': 'x', [planted]: 'x', 'OFL-Heebo.txt': OFL, 'OFL-Bellefair.txt': 'b' });
    expect(() => collectFonts({ root })).toThrow(/PlantedFace-Medium[.]ttf/);
  });

  it('the real app names Heebo and Bellefair only', () => {
    expect(collectFonts({ root: APP }).map((f) => f.name)).toEqual(['Bellefair', 'Heebo']);
  });
});

describe('the rendered module', () => {
  it('two runs are byte-identical, whatever order the lockfile lists its packages in', () => {
    const a = generateNotices({ root: plant(BASE) });
    const b = generateNotices({ root: plant(BASE) });
    const c = generateNotices({ root: plant(BASE, Object.keys(BASE).reverse()) });
    expect(b).toBe(a);
    expect(c).toBe(a);
  });

  it('stores each distinct text once, ends with one newline, and holds no CR', () => {
    const root = plant({ ...BASE, 'node_modules/twin': { version: '1.0.0', license: 'MIT', files: { LICENSE: MIT_A } } });
    const out = renderNotices(collectNotices({ root }));
    expect(out.split('Permission is hereby granted.').length - 1).toBe(1);
    expect(out.endsWith('\n') && !out.endsWith('\n\n')).toBe(true);
    expect(out).not.toContain('\r');
    expect(out).toContain('export const PACKAGE_NOTICES');
    expect(out).toContain('export const LICENCE_TEMPLATES');
    expect(out).toContain('export const FONT_NOTICES');
  });

  it('carries the canonical texts the native list cites (Apache-2.0 in full, BSD-3-Clause, MIT)', () => {
    expect(LICENCE_TEMPLATES['Apache-2.0']).toMatch(/^Apache License\nVersion 2\.0, January 2004/);
    expect(LICENCE_TEMPLATES['Apache-2.0']).toContain('END OF TERMS AND CONDITIONS');
    expect(LICENCE_TEMPLATES['Apache-2.0'].length).toBeGreaterThan(9000);
    expect(LICENCE_TEMPLATES['BSD-3-Clause']).toContain('Neither the name of the copyright holder');
    expect(LICENCE_TEMPLATES.MIT).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
  });
});

describe('the real app', () => {
  it('generates over the installed tree without a failure, and the committed notices.generated.ts is its output', () => {
    const out = generateNotices({ root: APP });
    expect(fs.readFileSync(COMMITTED, 'utf8').replace(/\r\n/g, '\n')).toBe(out);
  });
});
