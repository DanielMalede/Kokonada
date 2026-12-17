// T-24 (freshness), T-07 (no haptic names) and the shape of the generated module.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { generatePebbleModule, sha256 } from '../../../../../scripts/brand/pebbleTokens.mjs';
import { PEBBLE, PEBBLE_SOURCE_SHA256 } from '../pebble.generated';

const APP_ROOT = path.resolve(__dirname, '../../../../..');
const TOKENS_FILE = path.resolve(APP_ROOT, '../../design-tokens/pebble.tokens.json');
const MODULE_FILE = path.resolve(__dirname, '../pebble.generated.ts');
const json = fs.readFileSync(TOKENS_FILE, 'utf8');

describe('T-24 freshness: the generated module is built from the current JSON', () => {
  it('its source hash is the SHA-256 of design-tokens/pebble.tokens.json', () => {
    expect(PEBBLE_SOURCE_SHA256).toBe(createHash('sha256').update(json).digest('hex'));
    expect(sha256(json)).toBe(PEBBLE_SOURCE_SHA256);
  });

  it('the committed module is byte-identical to what the generator writes now', () => {
    expect(fs.readFileSync(MODULE_FILE, 'utf8')).toBe(generatePebbleModule(json));
  });

  it('a one-character change in the JSON changes the hash and the module (the check would fail)', () => {
    const changed = json.replace('"1.0.0-contract"', '"1.0.1-contract"');
    expect(changed).not.toBe(json);
    expect(sha256(changed)).not.toBe(PEBBLE_SOURCE_SHA256);
    expect(generatePebbleModule(changed)).not.toBe(generatePebbleModule(json));
  });
});

describe('the generated module is plain values', () => {
  const walk = (node: unknown, visit: (key: string, value: unknown, at: string) => void, at = ''): void => {
    if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        visit(key, value, at ? `${at}.${key}` : key);
        walk(value, visit, at ? `${at}.${key}` : key);
      }
    }
  };

  it('carries no $-keys: values only, the sources stay in the JSON', () => {
    const dollars: string[] = [];
    walk(PEBBLE, (key, _v, at) => { if (key.startsWith('$')) dollars.push(at); });
    expect(dollars).toEqual([]);
  });

  it('night and day have the same keys, down to the colour leaves (a colour may omit alpha; a fill may add a base)', () => {
    const isColour = (n: object) => 'hex' in n || 'gradient' in n || 'ref' in n || 'color' in n;
    const keys = (node: unknown, at = ''): string[] => (node && typeof node === 'object' && !Array.isArray(node) && !isColour(node)
      ? Object.entries(node as Record<string, unknown>).flatMap(([k, v]) => keys(v, at ? `${at}.${k}` : k))
      : [at]);
    expect(keys(PEBBLE.themes.night).sort()).toEqual(keys(PEBBLE.themes.day).sort());
  });
});

describe('T-07 no vibration: the token module names no haptic', () => {
  it('has no haptic or vibration key anywhere, and exports none', () => {
    const hits: string[] = [];
    const walk = (node: unknown, at: string): void => {
      if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          if (/haptic|^vibrat/i.test(key)) hits.push(`${at}.${key}`);
          walk(value, `${at}.${key}`);
        }
      }
    };
    walk(PEBBLE, 'PEBBLE');
    expect(hits).toEqual([]);
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- the export list is the subject
    const exported = Object.keys(require('../pebble.generated'));
    expect(exported.filter((k) => /haptic|^vibrat/i.test(k))).toEqual([]);
  });

  it('the contract says the motion group is silent, as a boolean the module keeps', () => {
    expect(PEBBLE.motion.noVibrationNoSound).toBe(true);
  });
});
