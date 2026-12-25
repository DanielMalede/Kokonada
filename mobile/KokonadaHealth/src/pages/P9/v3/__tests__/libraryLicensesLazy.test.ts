// The licences data is about 150 KB. It must be required when the licences document opens and not before: loading the
// document's own module, or anything else of the app, does not read it, so it costs the app's start nothing.
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.resolve(__dirname, '../../../..');
const MARK = 'libraryLicenses.generated';

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' || e.name === 'node_modules' ? [] : sources(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

describe('the licences data is loaded lazily', () => {
  it('no file of the app imports it statically; only the rows file names it, by a call to require', () => {
    const naming = sources(SRC).filter((f) => !f.endsWith(`${MARK}.ts`) && fs.readFileSync(f, 'utf8').includes(MARK));
    expect(naming.map((f) => path.basename(f))).toEqual(['libraryLicenseRows.ts']);
    const lines = fs.readFileSync(naming[0], 'utf8').split('\n').filter((l) => l.includes(MARK) && !l.trim().startsWith('//'));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(l).toMatch(/require\('\.\/libraryLicenses\.generated'\)/);
      expect(l).not.toMatch(/^\s*import\b/);
    }
  });

  it('loading the rows file and the document screen does not read it; the first call does, once', () => {
    let loads = 0;
    jest.isolateModules(() => {
      jest.doMock('../libraryLicenses.generated', () => {
        loads += 1;
        return jest.requireActual('../libraryLicenses.generated');
      });
      const rows = require('../libraryLicenseRows') as typeof import('../libraryLicenseRows');
      require('../DocScreen');
      expect(loads).toBe(0);
      const first = rows.licenseRows();
      expect(loads).toBe(1);
      expect(first.length).toBeGreaterThan(0);
      expect(rows.licenseRows()).toBe(first);
      expect(loads).toBe(1);
    });
    jest.dontMock('../libraryLicenses.generated');
  });
});
