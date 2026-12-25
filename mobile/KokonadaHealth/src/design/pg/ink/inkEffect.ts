// The ink shader's runtime effect, compiled once per process, and the render of one frame of it. Anything that keeps the
// effect from compiling gives the fallback (the blob model of inkModel.ts), and that answer is kept, so a broken shader is
// not compiled again on every frame.
import { AlphaType, ColorType, Skia, type SkImage, type SkImageFilter, type SkPaint, type SkRuntimeEffect, type SkSurface, type TileMode } from '@shopify/react-native-skia';
import { INK_CELLS, INK_SKSL, INK_UNIFORM_FLOATS } from './inkShader';

/** The part of Skia the field needs: the real Skia, or a test's. */
export interface InkSkia {
  readonly RuntimeEffect: { Make(source: string): SkRuntimeEffect | null };
  readonly Surface: { Make(width: number, height: number): SkSurface | null; MakeOffscreen(width: number, height: number): SkSurface | null };
  readonly ImageFilter: { MakeBlur(sigmaX: number, sigmaY: number, mode: TileMode, input: SkImageFilter | null): SkImageFilter };
  Paint(): SkPaint;
}

export type InkEffect = { readonly status: 'ready'; readonly effect: SkRuntimeEffect } | { readonly status: 'fallback'; readonly reason: string };

function make(skia: InkSkia, source: string): InkEffect {
  let effect: SkRuntimeEffect | null;
  try {
    effect = skia.RuntimeEffect.Make(source);
  } catch (error) {
    return { status: 'fallback', reason: `the ink shader did not compile: ${error instanceof Error ? error.message : String(error)}` };
  }
  if (!effect) return { status: 'fallback', reason: 'the ink shader did not compile' };
  const floats = effect.getUniformFloatCount();
  if (floats !== INK_UNIFORM_FLOATS) return { status: 'fallback', reason: `the ink shader declares ${floats} uniform floats, the packer writes ${INK_UNIFORM_FLOATS}` };
  return { status: 'ready', effect };
}

/** The effect for `source`: made on the first call, the same answer on every call after. */
export function createInkEffect(skia: InkSkia, source: string = INK_SKSL): () => InkEffect {
  let made: InkEffect | null = null;
  return () => {
    if (made === null) made = make(skia, source);
    return made;
  };
}

/** Where the one offscreen surface lives between frames: a shared value on the UI thread, which only the draw touches. */
export type SurfaceHolder = { value: SkSurface | null };

/** BlendMode.Src: the draw replaces the surface's pixels instead of blending over the last frame (pinned in inkShader.skia.test.ts). */
const BLEND_SRC = 1;

/** The prototype's blur of the drawn-up field, in dp (:401). */
const FIELD_BLUR_DP = 6;
/** TileMode.Clamp (pinned in inkShader.skia.test.ts). */
const TILE_CLAMP = 0;

/** That blur in cells of a field drawn up to width by height dp. */
export function cellBlur(skia: InkSkia, width: number, height: number): SkImageFilter {
  return skia.ImageFilter.MakeBlur((FIELD_BLUR_DP * INK_CELLS.width) / width, (FIELD_BLUR_DP * INK_CELLS.height) / height, TILE_CLAMP, null);
}

/** What Worklets calls the UI runtime in `__RUNTIME_KIND`, which it sets there before any worklet runs (react-native-worklets, runtimeKind.ts). */
const UI_RUNTIME = 2;

/** Whether this code runs on the UI thread. The first run of a derived value does not: it is made while the component renders. */
export function onUIThread(): boolean {
  'worklet';
  return (globalThis as { __RUNTIME_KIND?: number }).__RUNTIME_KIND === UI_RUNTIME;
}

/** Paints one frame over whatever the surface holds. What it makes it releases: each shader counts for 1 MiB with the collector. */
function paintField(skia: InkSkia, effect: SkRuntimeEffect, surface: SkSurface, uniforms: readonly number[], soften?: SkImageFilter): void {
  'worklet';
  const paint = skia.Paint();
  const shader = effect.makeShader([...uniforms]);
  paint.setDither(false);
  paint.setBlendMode(BLEND_SRC);
  paint.setShader(shader);
  if (soften) paint.setImageFilter(soften);
  surface.getCanvas().drawPaint(paint);
  surface.flush();
  paint.dispose();
  shader.dispose();
}

function draw(skia: InkSkia, effect: SkRuntimeEffect, uniforms: readonly number[], width: number, height: number, held?: SurfaceHolder, soften?: SkImageFilter): SkSurface | null {
  'worklet';
  // One surface serves every frame (made on the first draw, on the thread that draws); without a holder, one per call.
  let surface = held ? held.value : null;
  if (surface === null) {
    surface = skia.Surface.MakeOffscreen(width, height);
    if (surface === null) return null;
    if (held) held.value = surface;
  }
  paintField(skia, effect, surface, uniforms, soften);
  return surface;
}

/** The last pictures, newest last. Changed in place and never assigned again, so nothing that reads the holder wakes. */
export type DrawnHolder = { readonly value: SkImage[] };
/** A picture is released only once three newer ones exist: a React render reads the one on screen from the JS thread, a moment later. */
const PICTURES_KEPT = 3;

/**
 * One frame of the field as a width by height image, or null when no target can be made. Only for the UI thread: Skia's GPU
 * context on Android is one per thread, a surface belongs to the thread that made it, and the canvas draws on the UI thread
 * (OpenGLContext.h; Skia's own ReanimatedRecorder.ts asks for the same).
 */
export function renderInkImage(skia: InkSkia, effect: SkRuntimeEffect, uniforms: readonly number[], width: number, height: number, held?: SurfaceHolder, soften?: SkImageFilter, drawn?: DrawnHolder): SkImage | null {
  'worklet';
  const surface = draw(skia, effect, uniforms, width, height, held, soften);
  if (surface === null) return null;
  const image = surface.makeImageSnapshot();
  if (drawn) {
    drawn.value.push(image);
    if (drawn.value.length > PICTURES_KEPT) drawn.value.shift()?.dispose();
  }
  return image;
}

/** The same frame drawn in memory, with no GPU: a picture any thread may draw, for the moment before the UI thread's first. */
export function renderInkStill(skia: InkSkia, effect: SkRuntimeEffect, uniforms: readonly number[], width: number, height: number, soften?: SkImageFilter): SkImage | null {
  'worklet';
  const surface = skia.Surface.Make(width, height);
  if (surface === null) return null;
  paintField(skia, effect, surface, uniforms, soften);
  const image = surface.makeImageSnapshot();
  surface.dispose();
  return image;
}

/** The same frame as premultiplied RGBA bytes (a test's way to read it). */
export function renderInkPixels(skia: InkSkia, effect: SkRuntimeEffect, uniforms: readonly number[], width: number, height: number, held?: SurfaceHolder, soften?: SkImageFilter): Uint8Array | null {
  const surface = draw(skia, effect, uniforms, width, height, held, soften);
  if (surface === null) return null;
  return surface.makeImageSnapshot().readPixels(0, 0, { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Premul }) as Uint8Array;
}

let shared: (() => InkEffect) | null = null;

/** The app's one ink effect, on the real Skia: made on first use, the same answer after. */
export function inkEffect(): InkEffect {
  if (shared === null) shared = createInkEffect(Skia as unknown as InkSkia);
  return shared();
}
