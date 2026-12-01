/// <reference types="node" />
// Test-only: reads the DT-10 icon sources (design-tokens/icons/*.svg) into the shapes the Icon draws. It knows only the
// subset the set is authored in, on its own grid with one stroke: <line>, <polyline>, a stroked <circle> (a ring), a
// filled <circle> with stroke="none" (a dot), and a <path> that is one upper semicircle ("M x y A r r 0 0 1 x' y", the
// two ends level and 2r apart). Anything else is an Error naming the file, so a source the renderer cannot draw fails
// the parity test instead of drawing something else.

import * as fs from 'fs';
import * as path from 'path';
import type { IconShape, IconSource } from '../../iconSet.ts';

const num = (file: string, what: string, v: string | undefined): number => {
  const n = v === undefined ? NaN : Number(v);
  if (!Number.isFinite(n)) throw new Error(`${file}: ${what} is not a number (${String(v)})`);
  return n;
};

const attrs = (tag: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-zA-Z][a-zA-Z0-9:-]*)="([^"]*)"/g)) out[m[1]] = m[2];
  return out;
};

const pairs = (file: string, list: string): (readonly [number, number])[] => {
  const n = list.trim().split(/[\s,]+/).map((v) => num(file, 'a point', v));
  if (n.length < 4 || n.length % 2 !== 0) throw new Error(`${file}: a polyline needs two or more points`);
  const out: (readonly [number, number])[] = [];
  for (let i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]]);
  return out;
};

export interface ParsedSvg {
  readonly source: IconSource;
  /** The root's stroke-width, which must be the icon.stroke token. */
  readonly strokeWidth: number;
}

export function parseIconSvg(file: string, text: string): ParsedSvg {
  const root = /<svg\b([^>]*)>/.exec(text);
  if (!root) throw new Error(`${file}: no <svg> root`);
  const a = attrs(root[1]);
  const box = (a.viewBox ?? '').split(/\s+/).map(Number);
  if (box.length !== 4 || box[0] !== 0 || box[1] !== 0 || box[2] !== box[3]) throw new Error(`${file}: the viewBox is not a square grid from 0 0`);
  for (const [k, want] of [['fill', 'none'], ['stroke', 'currentColor'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']] as const) {
    if (a[k] !== want) throw new Error(`${file}: the root's ${k} is ${String(a[k])}, not ${want}`);
  }
  const shapes: IconShape[] = [];
  const body = text.slice(root.index + root[0].length, text.lastIndexOf('</svg>'));
  const leftover = body.replace(/<(line|polyline|circle|path)\b[^>]*\/>/g, '').trim();
  if (leftover !== '') throw new Error(`${file}: outside the subset: ${leftover.slice(0, 60)}`);
  for (const m of body.matchAll(/<(line|polyline|circle|path)\b([^>]*)\/>/g)) {
    const el = m[1];
    const e = attrs(m[2]);
    if (el === 'line') {
      shapes.push({ kind: 'line', from: [num(file, 'x1', e.x1), num(file, 'y1', e.y1)], to: [num(file, 'x2', e.x2), num(file, 'y2', e.y2)] });
    } else if (el === 'polyline') {
      shapes.push({ kind: 'polyline', points: pairs(file, e.points ?? '') });
    } else if (el === 'circle') {
      const centre = [num(file, 'cx', e.cx), num(file, 'cy', e.cy)] as const;
      const r = num(file, 'r', e.r);
      if (e.fill === 'currentColor' && e.stroke === 'none') shapes.push({ kind: 'dot', centre, r });
      else if (e.fill === undefined && e.stroke === undefined) shapes.push({ kind: 'ring', centre, r });
      else throw new Error(`${file}: a circle is either stroked (no fill, no stroke) or a dot (fill currentColor, stroke none)`);
    } else {
      const d = /^M\s*(\S+)[\s,]+(\S+)\s*A\s*(\S+)[\s,]+(\S+)[\s,]+0[\s,]+0[\s,]+1[\s,]+(\S+)[\s,]+(\S+)$/.exec((e.d ?? '').trim());
      if (!d) throw new Error(`${file}: a path is only one upper semicircle, "M x y A r r 0 0 1 x' y"`);
      const [x1, y1, rx, ry, x2, y2] = d.slice(1).map((v) => num(file, 'a path value', v));
      if (rx !== ry || y1 !== y2 || x2 - x1 !== 2 * rx) throw new Error(`${file}: the arc is not an upper semicircle`);
      shapes.push({ kind: 'arc', centre: [x1 + rx, y1], r: rx });
    }
  }
  if (shapes.length === 0) throw new Error(`${file}: no shape`);
  return { source: { grid: box[2], mirrorInRtl: a['data-mirror-rtl'] === 'true', shapes }, strokeWidth: num(file, 'stroke-width', a['stroke-width']) };
}

/** The repo's design-tokens/icons folder. */
export const ICON_SOURCE_DIR = path.resolve(__dirname, '../../../../../../../../../design-tokens/icons');

/** Every .svg in the folder, by icon name (the file name without .svg). */
export function readIconSources(dir: string = ICON_SOURCE_DIR): Record<string, ParsedSvg> {
  const out: Record<string, ParsedSvg> = {};
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).sort()) {
    out[name.slice(0, -'.svg'.length)] = parseIconSvg(name, fs.readFileSync(path.join(dir, name), 'utf8'));
  }
  return out;
}
