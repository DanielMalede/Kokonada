/// <reference types="node" />
// The picture itself, drawn by real Skia (CanvasKit) and held to the prototype: the fixture is what the prototype's own
// data-share code (docs/build-plan/prototype.html, L705-710) drew in Edge, unchanged, sampled every 16 px of its 400 x 712
// canvas. The text boxes were measured on the prototype's card (.scard, L665-668) drawn there at the picture's scale.
import * as fs from 'fs';
import * as path from 'path';
import { Appearance, Image } from 'react-native';
import { AlphaType, ColorType, Skia, type SkData } from '@shopify/react-native-skia';
import { BUNDLED_FACES } from '../../../v2/typeface/faces';
import { loadTypefaces, type FaceSources } from '../../../v2/typeface/typefaces';
import { renderShareCard, SHARE_CARD_SIZE } from '../renderShareCard';
import { shareCardModel, type ShareCard } from '../shareCardModel';
import { PROTOTYPE_SHARE as PROTO } from './__fixtures__/prototypeShare';

// Metro turns a font file into a number; here a face's number is its place in the list, and its file is read from assets/fonts.
jest.mock('../../../v2FaceSources', () => {
  const { BUNDLED_FACES: faces } = require('../../../v2/typeface/faces');
  return { V2_FACE_SOURCES: Object.fromEntries(faces.map((f: { id: string }, i: number) => [f.id, i + 1])) };
});

const FONTS = path.resolve(__dirname, '../../../../../assets/fonts');
const SOURCES = Object.fromEntries(BUNDLED_FACES.map((f) => [f.id, `${f.id}.ttf`])) as FaceSources<string>;
const loadFonts = () => loadTypefaces({ Skia }, SOURCES, async (file): Promise<SkData> => Skia.Data.fromBytes(new Uint8Array(fs.readFileSync(path.join(FONTS, file)))));

// A 1080 x 1920 picture on CanvasKit's CPU surface takes seconds; the phone draws it natively.
jest.setTimeout(120_000);

// Skia's jest environment loads CanvasKit in its own realm, and its gradient factories read the colours with instanceof
// Float32Array / Array, which arrays made in the test's realm fail; on the device JSI takes them as they are. So, at
// CanvasKit's own door and nowhere else, the colours are re-homed into one flat Float32Array of CanvasKit's realm, every
// value unchanged (as rim.skia.test.ts does), and a text style's list of shadows into an Array of it.
type Factory = (...args: unknown[]) => unknown;
type TextStyleOf = new (style: { shadows?: unknown[] }) => object;
beforeAll(() => {
  const ck = (globalThis as unknown as { CanvasKit: { HEAPF32: Float32Array; Shader: Record<string, Factory>; TextStyle: TextStyleOf } }).CanvasKit;
  const Home = ck.HEAPF32.constructor as Float32ArrayConstructor;
  const door = (name: string, colours: number) => {
    const make = ck.Shader[name].bind(ck.Shader);
    ck.Shader[name] = (...args) => make(...args.map((a, i) => (i === colours && Array.isArray(a) ? Home.from((a as Float32Array[]).flatMap((c) => Array.from(c))) : a)));
  };
  door('MakeRadialGradient', 2);
  door('MakeTwoPointConicalGradient', 4);
  const HomeArray = (Home as unknown as { constructor: (body: string) => () => ArrayConstructor }).constructor('return Array')();
  const Style = ck.TextStyle;
  ck.TextStyle = function TextStyle(style: { shadows?: unknown[] }) {
    return new Style({ ...style, shadows: style.shadows && HomeArray.from(style.shadows) });
  } as unknown as TextStyleOf;
});

const [W, H] = [1080, 1920];
type Rgb = readonly [number, number, number];
type Picture = { readonly at: (x: number, y: number) => Rgb; readonly px: Uint8Array };

const tapsOf = (taps: readonly (readonly [number, number])[]) => taps.map(([x, y]) => ({ x, y }));
const cardOf = (extra: Partial<ShareCard> = {}, taps = PROTO.cards[0].taps): ShareCard =>
  shareCardModel({ taps: tapsOf(taps), word: null, dateText: null, lang: 'he', ...extra })!;

function decode(base64: string): Picture {
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(base64))!;
  expect([image.width(), image.height()]).toEqual([W, H]);
  const px = image.readPixels(0, 0, { width: W, height: H, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul }) as Uint8Array;
  image.dispose();
  return { px, at: (x, y) => { const i = 4 * (Math.round(y) * W + Math.round(x)); return [px[i], px[i + 1], px[i + 2]]; } };
}
/** Each different card is drawn once. */
const drawn = new Map<string, { png: string; picture: Picture }>();
async function draw(card: ShareCard): Promise<{ png: string; picture: Picture }> {
  const key = JSON.stringify(card);
  if (!drawn.has(key)) {
    const png = await renderShareCard(card, { loadFonts });
    expect(png).not.toBeNull();
    drawn.set(key, { png: png!, picture: decode(png!) });
  }
  return drawn.get(key)!;
}
const DATE = '10 בדצמבר 2026 · 12:40';
const delta = (a: Rgb, b: Rgb) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

/** The box of the near-white pixels of a horizontal band: where its text is drawn. */
function ink(p: Picture, y0: number, y1: number) {
  const box = { left: W, right: -1, top: H, bottom: -1 };
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < W; x++) {
      if (Math.min(...p.at(x, y)) <= 200) continue;
      box.left = Math.min(box.left, x); box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y);
    }
  }
  return box.right < 0 ? null : box;
}
const near = (a: ReturnType<typeof ink>, b: NonNullable<ReturnType<typeof ink>>, by: number) => {
  expect(a).not.toBeNull();
  for (const k of ['left', 'right', 'top', 'bottom'] as const) expect([k, Math.abs(a![k] - b[k]) <= by, a![k]]).toEqual([k, true, a![k]]);
};
/** Every row two pictures differ in. */
function changedRows(a: Picture, b: Picture): number[] {
  const rows = new Set<number>();
  for (let i = 0; i < a.px.length; i++) if (a.px[i] !== b.px[i]) rows.add(Math.floor(i / 4 / W));
  return [...rows];
}

describe('the picture of a moment', () => {
  it('is 1080 by 1920', async () => {
    expect(SHARE_CARD_SIZE).toEqual({ width: W, height: H });
    await draw(cardOf());
  });

  it.each(PROTO.cards.map((c) => [c.name, c] as const))('the ground, glow and pebble pixels match the prototype formula: %s', async (_name, proto) => {
    const { picture } = await draw(cardOf({}, proto.taps));
    const want = Buffer.from(proto.rgb, 'base64');
    const pebble = { x: PROTO.width / 2, y: PROTO.height * 0.46, r: PROTO.width * 0.24 };
    const dots = proto.taps.map(([x, y]) => ({ x: pebble.x + x * pebble.r * 0.7, y: pebble.y - y * pebble.r * 0.7 }));
    let i = 0; let worst = 0; let sum = 0; let compared = 0; let inPebble = 0;
    for (let y = PROTO.first; y < PROTO.height; y += PROTO.step) {
      for (let x = PROTO.first; x < PROTO.width; x += PROTO.step, i += 3) {
        // The product name is text over the canvas; an edge's own pixels depend on where the sample falls on it.
        if (y > 620 && x > 110 && x < 290) continue;
        const fromCentre = Math.hypot(x - pebble.x, y - pebble.y);
        if (Math.abs(fromCentre - pebble.r) < 3 || dots.some((d) => Math.abs(Math.hypot(x - d.x, y - d.y) - 5) < 2)) continue;
        const d = delta(picture.at(((x + 0.5) * W) / PROTO.width - 0.5, ((y + 0.5) * H) / PROTO.height - 0.5), [want[i], want[i + 1], want[i + 2]]);
        worst = Math.max(worst, d); sum += d; compared += 1;
        if (fromCentre < pebble.r) inPebble += 1;
      }
    }
    // Every sample of the fixture was visited, so an empty loop can never pass.
    expect(i).toBe(want.length);
    expect(compared).toBeGreaterThan(900);
    expect(inPebble).toBeGreaterThan(80);
    // Out of 255: four glows added in 8 bits round up to a level each, one way in Skia here and another in Edge.
    expect({ worst, close: worst <= 4 }).toEqual({ worst, close: true });
    expect(sum / compared).toBeLessThan(2);
  });

  it('one dot per tap at its place', async () => {
    const { taps } = PROTO.cards[1]; // three points, all in the upper half
    const { picture } = await draw(cardOf({}, taps));
    const r = W * 0.24;
    for (const [x, y] of taps) {
      const [cx, cy] = [W / 2 + x * r * 0.7, H * 0.46 - y * r * 0.7];
      expect(Math.min(...picture.at(cx, cy))).toBeGreaterThan(240);
      expect(Math.min(...picture.at(cx + 11, cy))).toBeGreaterThan(240);
      expect(Math.min(...picture.at(cx + 17, cy))).toBeLessThan(235);
    }
    // A tap high on the plate is drawn high: nothing white at its mirror image.
    expect(Math.min(...picture.at(W / 2 - 0.3 * r * 0.7, H * 0.46 + 0.75 * r * 0.7))).toBeLessThan(235);
  });

  it('word and date change only their own bands', async () => {
    const rows = changedRows((await draw(cardOf())).picture, (await draw(cardOf({ word: 'רוגע', dateText: DATE }))).picture);
    const inDate = (y: number) => y > 100 && y < 400;
    const inWord = (y: number) => y > 1280 && y < 1630;
    expect(rows.some(inDate)).toBe(true);
    expect(rows.some(inWord)).toBe(true);
    expect(rows.filter((y) => !inDate(y) && !inWord(y))).toEqual([]);
  });

  it('sets the date, the word and the name where the prototype does, right to left with its digits', async () => {
    const { picture } = await draw(cardOf({ word: 'רוגע', dateText: DATE }));
    near(ink(picture, 150, 350), { left: 149, right: 926, top: 228, bottom: 273 }, 6);
    near(ink(picture, 1300, 1540), { left: 424, right: 645, top: 1406, bottom: 1492 }, 6);
    near(ink(picture, 1640, 1880), { left: 331, right: 745, top: 1698, bottom: 1764 }, 6);
  });

  it('the longest words stay inside the picture on one line, and bring no date with them', async () => {
    for (const [word, lang] of [['חוסר מנוחה', 'he'], ['Restlessness', 'en']] as const) {
      const { picture } = await draw(cardOf({ word, lang }));
      expect(ink(picture, 150, 350)).toBeNull();
      const box = ink(picture, 1300, 1540)!;
      expect(box.left).toBeGreaterThan(40);
      expect(box.right).toBeLessThan(W - 40);
      expect(box.bottom - box.top).toBeLessThan(174); // the size of the type: a second line would double it
    }
  });

  it('draws only what the card may hold, whoever calls it: own words, a pulse or a name in its texts are left off, and no point means no picture', async () => {
    const plain = (await draw(cardOf())).png;
    const handed: ShareCard = { taps: tapsOf(PROTO.cards[0].taps), word: 'דופק 92', dateText: 'Dana', lang: 'he' };
    expect((await renderShareCard(handed, { loadFonts })) === plain).toBe(true);
    await expect(renderShareCard({ ...handed, taps: [] }, { loadFonts })).resolves.toBeNull();
  });

  it('is the same in day and night themes', async () => {
    const scheme = jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('light');
    const day = await renderShareCard(cardOf(), { loadFonts });
    scheme.mockReturnValue('dark');
    const night = await renderShareCard(cardOf(), { loadFonts });
    scheme.mockRestore();
    expect(night).not.toBeNull();
    expect(day).toBe(night);
  });
});

describe('the fonts of the app', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it('are read from the bundled files: again after a failed read, and once for every later picture', async () => {
    jest.spyOn(Image, 'resolveAssetSource').mockImplementation((s) => ({ uri: `${BUNDLED_FACES[(s as number) - 1].id}.ttf`, width: 0, height: 0, scale: 1 }));
    const read = jest.spyOn(Skia.Data, 'fromURI').mockRejectedValueOnce(new Error('no file'));
    read.mockImplementation(async (uri) => Skia.Data.fromBytes(new Uint8Array(fs.readFileSync(path.join(FONTS, uri)))));
    await expect(renderShareCard(cardOf())).resolves.toBeNull();
    expect(await renderShareCard(cardOf())).toBe((await draw(cardOf())).png);
    const reads = read.mock.calls.length;
    await renderShareCard(cardOf());
    expect(read.mock.calls.length).toBe(reads);
  });
});

describe('a picture that cannot be drawn', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it('a null surface returns null', async () => {
    jest.spyOn(Skia.Surface, 'Make').mockReturnValue(null);
    await expect(renderShareCard(cardOf(), { loadFonts })).resolves.toBeNull();
  });

  it('a font failure returns null, and the next try loads the fonts again', async () => {
    const flaky = jest.fn().mockRejectedValueOnce(new Error('no file')).mockImplementation(loadFonts);
    await expect(renderShareCard(cardOf(), { loadFonts: flaky })).resolves.toBeNull();
    await expect(renderShareCard(cardOf(), { loadFonts: flaky })).resolves.toEqual(expect.any(String));
    expect(flaky).toHaveBeenCalledTimes(2);
  });

  it('a throw while drawing returns null, and the surface is freed', async () => {
    const make = Skia.Surface.Make.bind(Skia.Surface);
    let disposed = 0;
    jest.spyOn(Skia.Surface, 'Make').mockImplementation((w, h) => {
      const surface = make(w, h)!;
      const dispose = surface.dispose.bind(surface);
      surface.dispose = () => { disposed += 1; dispose(); };
      return surface;
    });
    jest.spyOn(Skia.Shader, 'MakeTwoPointConicalGradient').mockImplementation(() => { throw new Error('x'); });
    await expect(renderShareCard(cardOf(), { loadFonts })).resolves.toBeNull();
    expect(disposed).toBe(1);
  });
});
