'use strict';

// Seams SM-5 / SM-7 — the vocabularies are frozen in two places (docs/contracts/README.md § Vocabularies):
// backend/app/contracts/wire.js (runtime) and mobile/KokonadaHealth/src/net/wire.ts (union types). This reads the
// real TypeScript source and holds every union equal to its runtime list, so the two cannot drift apart.

const fs = require('fs');
const path = require('path');
const { VOCAB } = require('../app/contracts/wire');

const WIRE_TS = path.join(__dirname, '..', '..', 'mobile', 'KokonadaHealth', 'src', 'net', 'wire.ts');

// `export type Name = 'a' | 'b' | 20 | Other;` — single-line string/number unions and references to other
// such unions. Anything else in the file is ignored.
function parseUnions(src) {
  const raw = {};
  const re = /^export type (\w+) =\s*([^;{}()<>[\]]+);/gm;
  let m;
  while ((m = re.exec(src))) raw[m[1]] = m[2].split('|').map((p) => p.trim()).filter(Boolean);
  const resolve = (name, seen = new Set()) => {
    if (seen.has(name)) throw new Error(`cycle at ${name}`);
    seen.add(name);
    return raw[name].flatMap((part) => {
      if (/^'[^']*'$/.test(part)) return [part.slice(1, -1)];
      if (/^-?\d+(\.\d+)?$/.test(part)) return [Number(part)];
      if (raw[part]) return resolve(part, new Set(seen));
      throw new Error(`${name}: cannot read union member ${part}`);
    });
  };
  return { has: (n) => Object.prototype.hasOwnProperty.call(raw, n), resolve };
}

const pascal = (s) => s[0].toUpperCase() + s.slice(1);

describe('SM-5/SM-7 vocabulary parity: contracts/wire.js ⇔ src/net/wire.ts', () => {
  const unions = parseUnions(fs.readFileSync(WIRE_TS, 'utf8'));

  it.each(Object.keys(VOCAB))('%s has the same members, in the same order, on both sides', (name) => {
    const ts = pascal(name);
    expect([ts, unions.has(ts)]).toEqual([ts, true]);
    expect(unions.resolve(ts)).toEqual([...VOCAB[name]]);
  });

  it('the parser reads what it should (a self-check, so the parity above cannot pass vacuously)', () => {
    const probe = parseUnions("export type A = 'x' | 'y';\nexport type B = 20 | 40;\nexport type C = A | 'z';\n");
    expect(probe.resolve('A')).toEqual(['x', 'y']);
    expect(probe.resolve('B')).toEqual([20, 40]);
    expect(probe.resolve('C')).toEqual(['x', 'y', 'z']);
    expect(() => parseUnions("export type D = string | 'x';").resolve('D')).toThrow(/cannot read/);
  });
});

describe('variety on the wire (docs/contracts H-01, H-02, S-02)', () => {
  const src = fs.readFileSync(WIRE_TS, 'utf8');
  const block = (re) => (src.match(re) || [''])[0];

  it('is an OPTIONAL field of the draft and of the plan: an older server sends neither, and the phone then hides the control', () => {
    expect(block(/export type NextPlan = \{[\s\S]*?\n\};/)).toMatch(/persistent: \{[^}]*\bvariety\?: Variety;/);
    expect(block(/export type PlanSnapshot = \{[\s\S]*?\n\};/)).toMatch(/\bvariety\?: Variety;/);
  });

  it('the five steps run from the closest to the most varied, as the prototype draws them', () => {
    expect(VOCAB.variety).toEqual(['very_close', 'close', 'middle', 'varied', 'very_varied']);
  });
});
