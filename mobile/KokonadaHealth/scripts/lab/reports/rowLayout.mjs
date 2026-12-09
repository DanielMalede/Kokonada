// The row-layout report (RA-4, #345's /ship audit at beb3b51; UI-522): a capture can settle on a frame laid out wrong, and
// the harness's checks never see it. At bbfca0f three rows of passed runs had the whole scene 128 px high, under the status
// bar, with both settle grabs agreeing. This report reads every kept frame of a set of runs and holds each to its own shot:
//   · the ground: the frame's top-left pixel is the ground its face draws (the mode of that face's frames);
//   · the title: the first band of ink is the stage's title, on the start side its direction names (the left in LTR,
//     the right in RTL), and its top is its group's (one device, the same window and font scale): an anchor given
//     absolutely (RA-10: the CLI derives it from two or more schema-3 rows, which insetProblem held to their window, and
//     RA-12: names the runs it came from, so a group anchored only by its own runs shows as selfAnchored), or else the
//     group's own mode, and never a group of one frame or a tie, which are reported unjudged.
// A frame that fails any is named with its run, never counted as verified. It reads only the frames; it judges no pixel
// of the scene itself.
//
//   node scripts/lab/reports/rowLayout.mjs --out <report.json> <capture folder> [<capture folder> ...]
// Exit codes: 0 every frame holds · 1 a frame does not · 2 the report could not run.

import fs from 'node:fs';
import path from 'node:path';
import { decodePng } from '../lib/png.mjs';

/** How far, in px, a title's top may sit from its group's (anti-aliasing and the rounding of a font scale). */
export const TITLE_TOP_TOLERANCE_PX = 3;
/** How far, in px, from its start edge a title's ink must begin (the gutter is 24 dp, 63 px at density 420). */
export const TITLE_START_PX = 80;
/** The least colour distance (sum over the channels) that is ink, not ground. */
export const INK_DISTANCE = 30;

/** The first band of ink in a decoded frame: its top, height and horizontal extent, and the ground it sits on. */
export function inkBand(img) {
  const at = (x, y) => { const i = (y * img.width + x) * 4; return [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2]]; };
  const ground = at(5, 5);
  const ink = (x, y) => { const p = at(x, y); return Math.abs(p[0] - ground[0]) + Math.abs(p[1] - ground[1]) + Math.abs(p[2] - ground[2]) > INK_DISTANCE; };
  const rowHasInk = (y) => { for (let x = 0; x < img.width; x++) if (ink(x, y)) return true; return false; };
  let top = -1;
  for (let y = 0; y < img.height; y++) if (rowHasInk(y)) { top = y; break; }
  if (top < 0) return { ground, top: null, height: 0, minX: null, maxX: null };
  let bottom = top;
  while (bottom + 1 < img.height && rowHasInk(bottom + 1)) bottom += 1;
  let minX = img.width;
  let maxX = -1;
  for (let y = top; y <= bottom; y++) for (let x = 0; x < img.width; x++) if (ink(x, y)) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  return { ground, top, height: bottom - top + 1, minX, maxX };
}

const mode = (values) => {
  const count = new Map();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0];
};

/** The single most common value, or undefined when none is, or when two share the top count (a tie is never settled). */
const strictMode = (values) => {
  const count = new Map();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0 || (ranked.length > 1 && ranked[0][1] === ranked[1][1])) return undefined;
  return ranked[0][0];
};

/**
 * Every frame's problems, judged against the others of its set.
 * @param {Array<{ id: string, face: 'dark'|'light', rtl: boolean, group: string, img: { width: number, height: number, rgba: Uint8Array } }>} frames
 *   group: the frames whose titles share a top (the same window and font scale).
 * @param {{ expectedTop?: Record<string, number> }} [options] expectedTop: each group's title top, given absolutely (RA-10).
 * @returns {{ groundByFace: Record<string, string>, topByGroup: Record<string, number|null>, frames: Array<{ id: string, ok: boolean, problems: string[], band: object }> }}
 */
export function rowLayoutProblems(frames, { expectedTop = {} } = {}) {
  const bands = frames.map((f) => ({ f, band: inkBand(f.img) }));
  const groundByFace = {};
  for (const face of new Set(frames.map((f) => f.face))) groundByFace[face] = mode(bands.filter((b) => b.f.face === face).map((b) => b.band.ground.join(',')));
  const topByGroup = {};
  const unjudged = {};
  for (const group of new Set(frames.map((f) => f.group))) {
    const tops = bands.filter((b) => b.f.group === group && b.band.top !== null).map((b) => b.band.top);
    if (Object.prototype.hasOwnProperty.call(expectedTop, group)) topByGroup[group] = expectedTop[group];
    else if (tops.length < 2) { topByGroup[group] = null; unjudged[group] = 'unjudged: a group of one frame has nothing to be judged against'; }
    else {
      const m = strictMode(tops);
      topByGroup[group] = m ?? null;
      if (m === undefined) unjudged[group] = 'unjudged: the group\'s title tops tie, and no anchor was given';
    }
  }
  return {
    groundByFace,
    topByGroup,
    frames: bands.map(({ f, band }) => {
      const problems = [];
      if (band.ground.join(',') !== groundByFace[f.face]) problems.push(`the ground ${band.ground.join(',')} is not the ${f.face} face's ${groundByFace[f.face]}`);
      if (band.top === null) problems.push('the frame has no ink: no title');
      else {
        const want = topByGroup[f.group];
        if (unjudged[f.group]) problems.push(unjudged[f.group]);
        else if (want !== null && Math.abs(band.top - want) > TITLE_TOP_TOLERANCE_PX) problems.push(`the title's top ${band.top} px is not ${want} px, where the other frames of ${f.group} have it`);
        const startOk = f.rtl ? band.maxX >= f.img.width - TITLE_START_PX : band.minX <= TITLE_START_PX;
        if (!startOk) problems.push(`the title's ink ${band.minX}-${band.maxX} px is not at the ${f.rtl ? 'right' : 'left'} (its direction's start)`);
      }
      return { id: f.id, ok: problems.length === 0, problems, band };
    }),
  };
}

/** The scale an F10 shot id names: 1x, 2x, or 1p5x for 1.5. */
const scaleOf = (shot) => /-(\d(?:p\d)?)x(?:-[a-z0-9]+)?$/.exec(shot)?.[1] ?? 'unknown';

/**
 * The group a row's title top is shared by (RA-12): one device (its build fingerprint and density, the row's own or else
 * its manifest's), one window and one font scale. Different system images draw a font's line at different heights.
 */
export function groupKey(row, manifestDevice = undefined) {
  const device = row.device ?? manifestDevice ?? {};
  return `${device.fingerprint ?? 'unknown-device'}@${device.density ?? '?'} ${row.window ?? 'edgeToEdge'} ${scaleOf(row.shot)}`;
}

/**
 * Each group's anchor from its schema-3 frames of passed runs (RA-10, RA-12): their strict mode, only when at least two
 * of them agree on it, with the sorted runs they came from. A group with fewer than two, or a tie, has no anchor.
 * @param {Array<{ group: string, schema3?: boolean, run?: string, img: object }>} frames
 * @returns {Record<string, { top: number, runs: string[] }>}
 */
export function anchorsFrom(frames) {
  const anchors = {};
  for (const group of new Set(frames.map((f) => f.group))) {
    const own = frames.filter((f) => f.group === group && f.schema3).map((f) => ({ run: f.run, top: inkBand(f.img).top })).filter((x) => x.top !== null);
    if (own.length < 2) continue;
    const top = strictMode(own.map((x) => x.top));
    if (top === undefined) continue;
    anchors[group] = { top, runs: [...new Set(own.map((x) => x.run))].sort() };
  }
  return anchors;
}

/**
 * Where each anchor came from, for the report (RA-12): selfAnchored when every run the group judges is one of the runs
 * its anchor came from, so nothing outside those runs vouches for the top.
 */
export function anchorSources(anchors, frames) {
  const out = {};
  for (const [group, a] of Object.entries(anchors)) {
    const judged = new Set(frames.filter((f) => f.group === group).map((f) => f.run));
    out[group] = { ...a, selfAnchored: [...judged].every((r) => a.runs.includes(r)) };
  }
  return out;
}

/** Every manifest under the folders, and every row of each, with the frame it kept. */
export function collectRows(folders) {
  const rows = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (name === 'manifest.json') {
        const m = JSON.parse(fs.readFileSync(full, 'utf8'));
        for (const row of m.rows ?? []) rows.push({ dir, manifest: full, device: m.device, passedRun: m.outcome === 'passed', row });
      }
    }
  };
  for (const f of folders) walk(f);
  return rows;
}

async function main(argv) {
  // RA-10: --out is required, named, and checked before a frame is read.
  const at = argv.indexOf('--out');
  const out = at >= 0 ? argv[at + 1] : undefined;
  const folders = argv.filter((a, i) => i !== at && i !== at + 1);
  if (at < 0 || !out || out.startsWith('--') || folders.length === 0) { console.error('usage: rowLayout.mjs --out <report.json> <capture folder> [...] (--out is required)'); return 2; }
  const rows = collectRows(folders);
  const frames = [];
  for (const r of rows) {
    const img = await decodePng(fs.readFileSync(path.join(r.dir, r.row.file)));
    const face = r.row.expect?.face ?? (/-d-/.test(r.row.shot) ? 'dark' : 'light');
    frames.push({ id: `${r.manifest}#${r.row.shot}.${r.row.repeat}`, face, rtl: r.row.isRTL === true, group: groupKey(r.row, r.device), run: r.manifest, img, schema3: r.row.schemaVersion === 3 && r.passedRun });
  }
  // RA-10, RA-12: each group is anchored by two or more of its schema-3 rows of passed runs, which insetProblem held to
  // their window, and the report names the runs each anchor came from; a group with no anchor falls back to its own
  // strict mode (never a group of one, never a tie).
  const anchors = anchorsFrom(frames);
  const expectedTop = Object.fromEntries(Object.entries(anchors).map(([g, a]) => [g, a.top]));
  const report = rowLayoutProblems(frames, { expectedTop });
  const byId = new Map(report.frames.map((f) => [f.id, f]));
  const result = {
    folders, groundByFace: report.groundByFace, topByGroup: report.topByGroup, anchorByGroup: anchorSources(anchors, frames),
    rows: rows.map((r) => {
      const f = byId.get(`${r.manifest}#${r.row.shot}.${r.row.repeat}`);
      return { manifest: r.manifest, shot: r.row.shot, repeat: r.row.repeat, file: r.row.file, sha256: r.row.sha256, passedRun: r.passedRun, ok: f.ok, problems: f.problems };
    }),
  };
  fs.writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
  const bad = result.rows.filter((r) => !r.ok);
  for (const r of bad) console.log(`${r.manifest} ${r.shot}: ${r.problems.join('; ')}`);
  console.log(`${result.rows.length} rows, ${result.rows.length - bad.length} hold`);
  return bad.length ? 1 : 0;
}

if (process.argv[1] && /rowLayout\.mjs$/.test(process.argv[1])) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 2; });
}
