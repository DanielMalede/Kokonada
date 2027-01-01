import { inflateSync } from 'node:zlib';
import { pebbleRgba, encodePng, SPLASH } from '../pebbleRaster.mjs';

// The system splash hands over to the app's own splash with no jump (prototype L388: splash scene [195, 422, 80]; dev-spec
// "אייקון ומסך הפתיחה של המערכת"): the pebble is 160 dp across, centred in a 240 dp canvas, in the colours of the app's pebble
// at rest (prototype L412-416: the dark and light gradients of pebble(), with the neutral palette of an entry screen).

const px = (img: { width: number; data: Uint8Array }, x: number, y: number) => {
  const i = (Math.round(y) * img.width + Math.round(x)) * 4;
  return { r: img.data[i], g: img.data[i + 1], b: img.data[i + 2], a: img.data[i + 3] };
};

describe('splash pebble raster (prototype splash scene: 160 dp pebble in a 240 dp canvas)', () => {
  it('is 240 dp square at every density, the pebble 160 dp across and centred', () => {
    expect(SPLASH.canvasDp).toBe(240);
    expect(SPLASH.pebbleDp).toBe(160);
    for (const [scale, size] of [[1, 240], [1.5, 360], [2, 480], [3, 720], [4, 960]] as const) {
      const img = pebbleRgba({ theme: 'night', canvasDp: 240, pebbleDp: 160, scale, samples: 1 });
      expect(img.width).toBe(size);
      expect(img.height).toBe(size);
    }
  });

  it('leaves the canvas outside the pebble transparent and the pebble opaque, so the system ground shows around it', () => {
    const img = pebbleRgba({ theme: 'night', canvasDp: 240, pebbleDp: 160, scale: 1, samples: 2 });
    expect(px(img, 4, 4).a).toBe(0);
    expect(px(img, 120, 20).a).toBe(0); // 20 dp from the top: outside r80 (the pebble's top is at 40)
    expect(px(img, 120, 120).a).toBeGreaterThan(220);
    expect(px(img, 120, 45).a).toBeGreaterThan(200); // just inside the pebble's top edge
  });

  it('night is the dark pebble (a dim body, a lit core) and day the light one (a white core)', () => {
    const night = pebbleRgba({ theme: 'night', canvasDp: 240, pebbleDp: 160, scale: 1, samples: 2 });
    const day = pebbleRgba({ theme: 'day', canvasDp: 240, pebbleDp: 160, scale: 1, samples: 2 });
    const lit = px(night, 100, 96); // up and to the start of the centre: the gradient's bright focus
    const rim = px(night, 120, 190);
    expect(lit.r + lit.g + lit.b).toBeGreaterThan(rim.r + rim.g + rim.b);
    const core = px(day, 100, 96);
    expect(core.r).toBeGreaterThan(235);
    expect(core.g).toBeGreaterThan(235);
    expect(core.b).toBeGreaterThan(235);
  });

  it('encodes a real PNG (signature, IHDR size, an RGBA body that inflates to the right length)', () => {
    const img = pebbleRgba({ theme: 'night', canvasDp: 240, pebbleDp: 160, scale: 1, samples: 2 });
    const png: Buffer = encodePng(img);
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(png.readUInt32BE(16)).toBe(240);
    expect(png.readUInt32BE(20)).toBe(240);
    expect(png[24]).toBe(8); // bit depth
    expect(png[25]).toBe(6); // colour type RGBA
    const idat: Buffer[] = [];
    let o = 8;
    while (o < png.length) {
      const len = png.readUInt32BE(o);
      const type = png.toString('ascii', o + 4, o + 8);
      if (type === 'IDAT') idat.push(png.subarray(o + 8, o + 8 + len));
      o += 12 + len;
    }
    expect(inflateSync(Buffer.concat(idat)).length).toBe(240 * (240 * 4 + 1));
  });
});
