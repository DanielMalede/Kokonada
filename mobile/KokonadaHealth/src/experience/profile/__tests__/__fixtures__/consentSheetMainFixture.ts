/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

// The consent sheet as it is on main, per face and wall state (the fixture recorded at fd68094), read for the two
// "this build's sheet is main's sheet, node for node" tests.
//
// ONE sentence of main's sheet is changed on purpose, and only that one (BE-566, MB-415; the owner's ruling of
// 22 Dec 2026): the list of what the app reads. Main's sheet listed heart rate, heart-rate variability, sleep,
// resting heart rate, six months of history and four Garmin-only types, because main asked for those permissions.
// The owner removed HRV, sleep and the history permission (DEC-212), and the Garmin-only types were never asked for,
// so the sheet now names the two the app reads and the consent POST sends the same two. The rewrite below is
// exact: it demands main's old list word for word, and swaps in exactly the new one. Every other node, prop,
// style and word of main's sheet stays pinned, and the comparison is never dropped. If main's old list is not in
// the fixture, or the new list is changed, this helper throws.
export const FIXTURE_PATH = path.resolve(__dirname, '../../../../../__tests__/fixtures/consentSheetMain.json');

const OLD_LIST = [
  '• Heart rate', '• Heart-rate variability (HRV)', '• Sleep sessions', '• Resting heart rate',
  '• Historical readings (up to ~6 months back)', '• Blood oxygen (SpO₂) — from a connected Garmin device',
  '• Respiration rate — from a connected Garmin device', '• Body Battery — from a connected Garmin device',
  '• Training Readiness — from a connected Garmin device',
].join('\n');
const NEW_LIST = ['• Heart rate', '• Resting heart rate'].join('\n');

function rewrite(node: unknown, hits: { n: number }): unknown {
  if (typeof node === 'string') {
    if (node === OLD_LIST) { hits.n += 1; return NEW_LIST; }
    return node;
  }
  if (Array.isArray(node)) return node.map((c) => rewrite(c, hits));
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node as Record<string, unknown>).map(([k, v]) => [k, rewrite(v, hits)]));
  }
  return node;
}

/** Main's faces with the one list rewritten; throws unless the old list was found once in each of the 8 trees. */
export function mainFacesWithTheTwoPermissions(): Record<string, Record<string, any>> {
  const faces = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')).faces as Record<string, Record<string, any>>;
  const hits = { n: 0 };
  const out = rewrite(faces, hits) as Record<string, Record<string, any>>;
  const trees = Object.values(faces).reduce((a, f) => a + Object.keys(f).length, 0);
  if (hits.n !== trees) throw new Error(`main's old permission list was found ${hits.n} times, expected once in each of ${trees} trees`);
  return out;
}
