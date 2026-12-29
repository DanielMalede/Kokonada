// A page with the layout semantics of Fabric, for tests of where the canvas draws the glass: frames relative to a parent, measureLayout
// answered from the newest commit at once, and an onLayout only for the views whose own frame changed. The test file mocks Skia and Reanimated.
import { ScrollView } from 'react-native';
import { act } from 'react-test-renderer';
import type { Mounted } from '../../../__tests__/__fixtures__/render';
import { InkCanvas } from '../../../ink/InkCanvas';
import type { FrameScheduler } from '../../../surface/ScreenSurface';
import { placeTile, type GlassRect } from '../../glassModel';

type Frame = { x: number; y: number; width: number; height: number };
/** Every view's frame in its parent, by testID: [parent, frame]. */
export type Layout = Record<string, [string | null, Frame]>;
export const box = (x: number, y: number, width: number, height: number): Frame => ({ x, y, width, height });

/** The frames of the display: held back while the window is stopped (React Native's timers stop with it), run on its return. */
export function display() {
  let queued: Array<() => void> = [];
  let stopped = false;
  const frame: FrameScheduler = { request: (cb) => { queued.push(cb); return cb; }, cancel: (h) => { queued = queued.filter((cb) => cb !== h); } };
  const run = () => {
    let frames = 0;
    while (!stopped && queued.length > 0) {
      frames += 1;
      if (frames > 20) throw new Error('the glass never comes to rest');
      const now = queued;
      queued = [];
      act(() => now.forEach((cb) => cb()));
    }
    return frames;
  };
  return { frame, run, stop: () => { stopped = true; }, start: () => { stopped = false; return run(); } };
}

/** Commits a layout as Fabric does: measureLayout answers from the newest one at once, onLayout goes to the views whose own frame changed. */
export function layoutOf(m: Mounted) {
  let now: Layout = {};
  const at = (id: string): Frame => {
    const [parent, own] = now[id];
    if (parent === null) return own;
    const over = at(parent);
    return { ...own, x: over.x + own.x, y: over.y + own.y };
  };
  const nodeOf = (id: string) => m.root.findAll((n) => n.props?.testID === id && n.instance && typeof n.instance.measureLayout === 'function')[0]?.instance;
  const nameOf = (node: unknown) => Object.keys(now).find((id) => nodeOf(id) === node);
  let measured = 0;
  /** The commit: from here measureLayout answers with the new layout. No event has been sent yet. */
  const commit = (next: Layout) => {
    now = next;
    for (const id of Object.keys(next)) {
      const node = nodeOf(id);
      if (node) node.measureLayout = (rel: unknown, ok: (...a: number[]) => void) => {
        measured += 1;
        const base = nameOf(rel);
        const from = base ? at(base) : box(0, 0, 0, 0);
        const own = at(id);
        ok(own.x - from.x, own.y - from.y, own.width, own.height);
      };
    }
  };
  const lay = (next: Layout) => {
    const before = now;
    commit(next);
    act(() => {
      for (const [id, [, own]] of Object.entries(next)) {
        if (JSON.stringify(before[id]?.[1]) === JSON.stringify(own)) continue;
        const host = m.root.findAll((n) => n.props?.testID === id && typeof n.type === 'string')[0];
        host?.props.onLayout?.({ nativeEvent: { layout: own } });
        if (id === 'content') m.root.findAllByType(ScrollView)[0].props.onContentSizeChange?.(own.width, own.height);
      }
    });
  };
  return Object.assign(lay, { commit, measured: () => measured });
}

/** The end of the task a commit ran in: on a phone every commit has one of its own. */
export const nextTask = () => act(async () => { await new Promise<void>((ok) => { setTimeout(() => ok(), 0); }); });

/** Where the canvas draws each tile, top to bottom. */
export const plates = (m: Mounted, scrolled = 0) => (m.root.findByType(InkCanvas).props.glass as GlassRect[]).map((r) => { const p = placeTile(r, r.link ? scrolled : 0); return p && { x: p.x, y: p.y, width: p.width, height: p.height }; }).sort((a, b) => a!.y - b!.y);
