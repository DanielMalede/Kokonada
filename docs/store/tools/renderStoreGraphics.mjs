// renderStoreGraphics — DRAFT Google Play graphics from P12's interim mark (markGeometry.ts) and the Abyss tokens:
//   · icon-512.DRAFT.png            512 x 512, 32-bit RGBA, opaque dark ground (Play applies its own mask);
//   · feature-1024x500.dark.DRAFT.png and feature-1024x500.light.DRAFT.png, 24-bit RGB, no alpha.
// DRAFT: the mark is interim (MARK_INTERIM) and the name and mark wait on trademark clearance (CMP-137). Not for upload.
//
// Deterministic by construction: pure Node (zlib, no native module, no font), a fixed 4x4 supersample per pixel, fixed
// zlib level, and no timestamp chunk. Running it twice gives byte-identical files; it prints each file's size and sha256.
//
// Run from the repo root: `node docs/store/tools/renderStoreGraphics.mjs` (Node 24: type stripping imports the .ts).

import { promises as fs } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  ADAPTIVE_LENS_DP,
  ADAPTIVE_VIEWPORT_DP,
  MARK_INTERIM,
  SPLASH_GROUND_ROLE,
  markColors,
  markDiscs,
  tokenHex,
} from '../../../mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts';
import { DIRECTIONS } from '../../../mobile/KokonadaHealth/src/design/v2/tokens/tokens.generated.ts';

const OUT = path.join(process.cwd(), 'mobile/KokonadaHealth/assets/store');
const SS = 4; // supersamples per axis
const DRAFT_NOTE = 'DRAFT - test build only; interim mark; trademark clearance pending (CMP-137); not for upload';

const rgb = (hex) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};

/** Paints the discs over a ground; coverage per disc from a fixed supersample grid; later discs over earlier ones. */
function paint(width, height, groundHex, discs, fills) {
  const ground = rgb(groundHex);
  const px = new Float64Array(width * height * 3);
  for (let i = 0; i < width * height; i++) px.set(ground, i * 3);
  for (const d of discs) {
    const col = rgb(fills[d.role]);
    const x0 = Math.max(0, Math.floor(d.cx - d.r)), x1 = Math.min(width - 1, Math.ceil(d.cx + d.r));
    const y0 = Math.max(0, Math.floor(d.cy - d.r)), y1 = Math.min(height - 1, Math.ceil(d.cy + d.r));
    const r2 = d.r * d.r;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let hit = 0;
        for (let sy = 0; sy < SS; sy++) {
          for (let sx = 0; sx < SS; sx++) {
            const dx = x + (sx + 0.5) / SS - d.cx, dy = y + (sy + 0.5) / SS - d.cy;
            if (dx * dx + dy * dy <= r2) hit++;
          }
        }
        if (!hit) continue;
        const a = hit / (SS * SS), o = (y * width + x) * 3;
        for (let c = 0; c < 3; c++) px[o + c] = px[o + c] * (1 - a) + col[c] * a;
      }
    }
  }
  return px;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** A PNG from linear 0-255 RGB floats; alpha=true writes RGBA with alpha 255 (Play's icon wants 32-bit). */
export function encodePng(width, height, px, { alpha }) {
  const ch = alpha ? 4 : 3;
  const raw = Buffer.alloc((width * ch + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * ch + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3, o = row + 1 + x * ch;
      for (let c = 0; c < 3; c++) raw[o + c] = Math.round(px[i + c]);
      if (alpha) raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('tEXt', Buffer.from(`Comment\0${DRAFT_NOTE}`, 'latin1')),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Every graphic: name -> { width, height, png }. */
export function graphics(color = DIRECTIONS.abyss.color) {
  const out = {};
  // Icon: the launcher's proportions (a 60 lens on the 108 layer), dark treatment, as the adaptive foreground draws it.
  const iconLens = (512 * ADAPTIVE_LENS_DP) / ADAPTIVE_VIEWPORT_DP;
  const dark = markColors(color.dark, 'dark');
  const darkGround = tokenHex(color.dark, SPLASH_GROUND_ROLE);
  out['icon-512.DRAFT.png'] = {
    width: 512, height: 512,
    png: encodePng(512, 512, paint(512, 512, darkGround, markDiscs(iconLens, 512), dark), { alpha: true }),
  };
  // Feature graphic: the mark alone, centred, a 200 px lens (well inside Play's crop-safe centre), one per face.
  for (const face of ['dark', 'light']) {
    const fills = markColors(color[face], face);
    const ground = tokenHex(color[face], SPLASH_GROUND_ROLE);
    const discs = markDiscs(200, 200).map((d) => ({ ...d, cx: d.cx + (1024 - 200) / 2, cy: d.cy + (500 - 200) / 2 }));
    out[`feature-1024x500.${face}.DRAFT.png`] = {
      width: 1024, height: 500,
      png: encodePng(1024, 500, paint(1024, 500, ground, discs, fills), { alpha: false }),
    };
  }
  return out;
}

async function main() {
  if (!MARK_INTERIM) console.warn('note: the mark is no longer interim; re-check the DRAFT status of these files');
  await fs.mkdir(OUT, { recursive: true });
  for (const [name, g] of Object.entries(graphics())) {
    await fs.writeFile(path.join(OUT, name), g.png);
    const sha = createHash('sha256').update(g.png).digest('hex');
    console.log(`${name}  ${g.width}x${g.height}  ${g.png.length} bytes  sha256 ${sha}`);
  }
}

if ((process.argv[1] || '').replace(/\\/g, '/').endsWith('docs/store/tools/renderStoreGraphics.mjs')) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
