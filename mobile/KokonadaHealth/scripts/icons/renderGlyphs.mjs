// Draws the prototype's line icons (scripts/icons/glyphs.json: the paths of its I table, on their 24 grid,
// stroke 1.6 with round caps and joins) as white PNG masks at 1x to 4x (assets/glyphs/), which PGGlyph tints. There is no SVG renderer in the
// app, and strokes built from views show their joints in a translucent ink. Run from mobile/KokonadaHealth:
//   node scripts/icons/renderGlyphs.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CanvasKitInit = require('canvaskit-wasm/bin/canvaskit.js');
const DIR = path.resolve('scripts/icons');
const OUT = path.resolve('assets/glyphs');
const GRID = 24;
const STROKE = 1.6;
const SCALES = [1, 2, 3, 4];

const CK = await CanvasKitInit({ locateFile: (f) => require.resolve(`canvaskit-wasm/bin/${f}`) });
const glyphs = JSON.parse(fs.readFileSync(path.join(DIR, 'glyphs.json'), 'utf8'));
for (const [name, g] of Object.entries(glyphs)) {
  for (const k of SCALES) {
    const surface = CK.MakeSurface(GRID * k, GRID * k);
    const canvas = surface.getCanvas();
    canvas.clear(CK.TRANSPARENT);
    canvas.scale(k, k);
    const paint = new CK.Paint();
    paint.setAntiAlias(true);
    paint.setColor(CK.WHITE);
    paint.setStrokeWidth(STROKE);
    paint.setStrokeCap(CK.StrokeCap.Round);
    paint.setStrokeJoin(CK.StrokeJoin.Round);
    for (const kind of ['stroke', 'fill']) {
      paint.setStyle(kind === 'stroke' ? CK.PaintStyle.Stroke : CK.PaintStyle.Fill);
      for (const d of g[kind] ?? []) {
        const p = CK.Path.MakeFromSVGString(d);
        if (!p) throw new Error(`${name}: ${d}`);
        canvas.drawPath(p, paint);
      }
    }
    surface.flush();
    const png = surface.makeImageSnapshot().encodeToBytes();
    fs.writeFileSync(path.join(OUT, `${name}${k === 1 ? '' : `@${k}x`}.png`), png);
  }
}
// The lines of a set's direction (DGLY :1246): a 300 by 70 drawing, stroke 14, fitted into 40 by 24 as the browser fits it.
const DIR_BOX = { w: 40, h: 24, vw: 300, vh: 70, stroke: 14 };
const directions = JSON.parse(fs.readFileSync(path.join(DIR, 'directions.json'), 'utf8'));
for (const [name, d] of Object.entries(directions)) {
  for (const k of SCALES) {
    const surface = CK.MakeSurface(DIR_BOX.w * k, DIR_BOX.h * k);
    const canvas = surface.getCanvas();
    const fit = Math.min(DIR_BOX.w / DIR_BOX.vw, DIR_BOX.h / DIR_BOX.vh);
    canvas.clear(CK.TRANSPARENT);
    canvas.scale(k, k);
    canvas.translate((DIR_BOX.w - DIR_BOX.vw * fit) / 2, (DIR_BOX.h - DIR_BOX.vh * fit) / 2);
    canvas.scale(fit, fit);
    const paint = new CK.Paint();
    paint.setAntiAlias(true);
    paint.setColor(CK.WHITE);
    paint.setStyle(CK.PaintStyle.Stroke);
    paint.setStrokeWidth(DIR_BOX.stroke);
    paint.setStrokeCap(CK.StrokeCap.Round);
    if (d.dash) paint.setPathEffect(CK.PathEffect.MakeDash(d.dash, 0));
    canvas.drawPath(CK.Path.MakeFromSVGString(d.path), paint);
    surface.flush();
    fs.writeFileSync(path.join(OUT, `dir-${name}${k === 1 ? '' : `@${k}x`}.png`), surface.makeImageSnapshot().encodeToBytes());
  }
}
console.log(`${Object.keys(glyphs).length} glyphs at ${SCALES.length} sizes`);
