/// <reference types="node" />
// A PNG reader for the attribution manifest's test (test-only): the file's own size and the bounds of its visible pixels
// (alpha above 0), read from the bytes through zlib and the five PNG row filters. Only what Spotify's logo files are:
// 8-bit RGBA, not interlaced; anything else throws, so the test never measures a file it cannot read.

import * as zlib from 'zlib';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PngAlpha {
  readonly width: number;
  readonly height: number;
  /** alpha(x, y), 0 to 255. */
  readonly alpha: (x: number, y: number) => number;
}

export function readPng(bytes: Buffer): PngAlpha {
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('not a PNG');
  let at = 8;
  let header: { width: number; height: number; depth: number; colour: number; interlace: number } | null = null;
  const data: Buffer[] = [];
  while (at < bytes.length) {
    const length = bytes.readUInt32BE(at);
    const type = bytes.toString('ascii', at + 4, at + 8);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], colour: body[9], interlace: body[12] };
    if (type === 'IDAT') data.push(body);
    at += 12 + length;
  }
  if (header === null) throw new Error('no IHDR');
  if (header.depth !== 8 || header.colour !== 6 || header.interlace !== 0) throw new Error('only 8-bit RGBA, not interlaced');
  const { width, height } = header;
  const raw = zlib.inflateSync(Buffer.concat(data));
  const bpp = 4;
  const stride = width * bpp;
  const pixels = Buffer.alloc(height * stride);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const row = Buffer.alloc(stride);
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? row[i - bpp] : 0;
      const up = previous[i];
      const corner = i >= bpp ? previous[i - bpp] : 0;
      let v = line[i];
      if (filter === 1) v += left;
      else if (filter === 2) v += up;
      else if (filter === 3) v += Math.floor((left + up) / 2);
      else if (filter === 4) {
        const p = left + up - corner;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - corner);
        v += pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      } else if (filter !== 0) throw new Error(`unknown filter ${filter}`);
      row[i] = v % 256;
    }
    row.copy(pixels, y * stride);
    previous = row;
  }
  return { width, height, alpha: (x, y) => pixels[y * stride + x * bpp + 3] };
}

/** The bounds of the pixels with alpha above 0 inside the columns [x0, x1). */
export function visibleBounds(png: PngAlpha, x0 = 0, x1 = png.width): Rect {
  let left = Infinity;
  let top = Infinity;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < png.height; y++) {
    for (let x = x0; x < x1; x++) {
      if (png.alpha(x, y) > 0) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < 0) throw new Error('nothing visible');
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** The icon of a full logo: the visible run of columns from the mark's start to the first fully clear column. */
export function iconBounds(png: PngAlpha): Rect {
  const mark = visibleBounds(png);
  const clear = (x: number) => {
    for (let y = 0; y < png.height; y++) if (png.alpha(x, y) > 0) return false;
    return true;
  };
  let end = mark.x;
  while (end < png.width && !clear(end)) end++;
  return visibleBounds(png, mark.x, end);
}
