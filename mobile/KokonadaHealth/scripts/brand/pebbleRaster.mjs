// pebbleRaster: draws the app's pebble at rest into RGBA pixels and encodes them as a PNG, with no native module (the system
// splash image and the launcher-icon candidates need no sharp). The drawing is the prototype's pebble() (prototype.html L412-416):
// an ellipse of radius R by 0.97R turned 0.2 rad, filled with a radial gradient from a bright focus (up and to the start by
// 0.3R and 0.35R) to the rim, and a 1 dp edge line; the dark gradient by night, the light one by day. The colours are the neutral
// palette of an entry screen (themes.<theme>.neutralPalette), the one the app's splash wears. The glow around it is not drawn:
// the system splash masks the image to its 160 dp circle, and the app fades its own glow in.
import { deflateSync } from 'node:zlib';
import { PEBBLE } from '../../src/design/pg/tokens/pebble.generated.ts';

/** The system splash image (dev-spec "אייקון ומסך הפתיחה של המערכת"; prototype SCN splash [195, 422, 80]). */
export const SPLASH = { canvasDp: 240, pebbleDp: 160 };

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const WHITE = [255, 255, 255];

/** The neutral palette of a face as [r, g, b] triples. */
export function neutral(theme) {
  const n = PEBBLE.themes[theme].neutralPalette;
  return { p: hex(n.p.hex), s: hex(n.s.hex), a: hex(n.a.hex) };
}

/** The gradient stops of pebble() for a face: [offset, [r, g, b], alpha]. */
export function stops(theme) {
  const c = neutral(theme);
  if (theme === 'day') {
    return [[0, WHITE, 0.97], [0.55, mix(c.a, WHITE, 0.55), 0.95], [1, mix(c.p, WHITE, 0.35), 0.95]];
  }
  return [[0, mix(c.a, WHITE, 0.15), 0.95], [0.5, c.p.map((q) => Math.round(q * 0.82)), 0.93], [1, c.s.map((q) => Math.round(q * 0.45)), 0.96]];
}

/** The two-circle gradient of canvas createRadialGradient(fx, fy, r0, cx, cy, r1) at a point: the largest t whose circle holds it. */
function gradientT(px, py, f, c, r0, r1) {
  const dx = c.x - f.x, dy = c.y - f.y, dr = r1 - r0;
  const ex = px - f.x, ey = py - f.y;
  const a = dx * dx + dy * dy - dr * dr;
  const b = ex * dx + ey * dy + r0 * dr;
  const cc = ex * ex + ey * ey - r0 * r0;
  let t;
  if (Math.abs(a) < 1e-9) t = cc / (2 * b);
  else {
    const disc = b * b - a * cc;
    if (disc < 0) return 1;
    const sq = Math.sqrt(disc);
    const t1 = (b + sq) / a, t2 = (b - sq) / a;
    t = Math.max(t1, t2);
    if (r0 + t * dr < 0) t = Math.min(t1, t2);
  }
  return Math.min(1, Math.max(0, t));
}

function colourAt(st, t) {
  for (let i = 1; i < st.length; i += 1) {
    if (t <= st[i][0]) {
      const [o0, c0, a0] = st[i - 1], [o1, c1, a1] = st[i];
      const k = o1 === o0 ? 0 : (t - o0) / (o1 - o0);
      return { rgb: c0.map((v, j) => v + (c1[j] - v) * k), a: a0 + (a1 - a0) * k };
    }
  }
  const last = st[st.length - 1];
  return { rgb: last[1], a: last[2] };
}

/**
 * The pebble in a square canvas of canvasDp, pebbleDp across, at `scale` pixels per dp; transparent outside it. `samples` by `samples` (4 by 4) sample a pixel, premultiplied while averaging.
 */
export function pebbleRgba({ theme, canvasDp, pebbleDp, scale, dx = 0, dy = 0, samples = 4 }) {
  const size = Math.round(canvasDp * scale);
  const R = (pebbleDp / 2) * scale;
  const cx = size / 2 + dx * scale, cy = size / 2 + dy * scale;
  const focus = { x: cx - R * 0.3, y: cy - R * 0.35 };
  const centre = { x: cx, y: cy };
  const st = stops(theme);
  const edge = theme === 'day' ? 0.9 : 0.18;
  const cos = Math.cos(0.2), sin = Math.sin(0.2);
  const data = new Uint8Array(size * size * 4);
  const N = samples;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let ar = 0, ag = 0, ab = 0, aa = 0;
      for (let j = 0; j < N; j += 1) {
        for (let i = 0; i < N; i += 1) {
          const sx = x + (i + 0.5) / N, sy = y + (j + 0.5) / N;
          const ox = sx - cx, oy = sy - cy;
          const u = ox * cos + oy * sin, v = -ox * sin + oy * cos; // into the ellipse's own axes
          const d = Math.sqrt((u / R) ** 2 + (v / (R * 0.97)) ** 2);
          const dist = (d - 1) * R; // outside positive, in px
          const half = 0.5 * scale; // the 1 dp edge line, centred on the path
          if (dist > half) continue;
          const t = gradientT(sx, sy, focus, centre, R * 0.1, R);
          let { rgb, a } = colourAt(st, t);
          if (Math.abs(dist) <= half) { // the edge line over the fill
            rgb = mix(rgb.map(Math.round), WHITE, edge);
            a = a + edge * (1 - a);
          }
          ar += rgb[0] * a; ag += rgb[1] * a; ab += rgb[2] * a; aa += a;
        }
      }
      const o = (y * size + x) * 4;
      const n = N * N;
      const alpha = aa / n;
      if (alpha > 0) {
        data[o] = Math.round(ar / aa); data[o + 1] = Math.round(ag / aa); data[o + 2] = Math.round(ab / aa);
        data[o + 3] = Math.round(alpha * 255);
      }
    }
  }
  return { width: size, height: size, data };
}

let crcTable;
function crc32(buf) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'ascii');
  Buffer.from(body).copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}

/** An 8-bit RGBA PNG of the image. */
export function encodePng({ width, height, data }) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
