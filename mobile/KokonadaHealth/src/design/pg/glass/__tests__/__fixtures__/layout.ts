// A page with the layout semantics of Fabric, for tests of where the canvas draws the glass: frames relative to a parent, measureLayout
// answered from the newest commit at once, and an onLayout only for the views whose own frame changed. The test file mocks Skia and Reanimated.
import { ScrollView } from 'react-native';
import { act } from 'react-test-renderer';
import type { Mounted } from '../../../__tests__/__fixtures__/render';
import { InkCanvas } from '../../../ink/InkCanvas';
import type { FrameScheduler } from '../../../surface/ScreenSurface';
import { placeTile, type GlassRect } from '../../glassModel';
import { liesIn } from './fabric';

/** What scrollFake.ts names the view around a list's content: the list's own testID and this. */
const CONTENT = '.content';
const listOf = (m: Mounted, id: string) => m.root.findAllByType(ScrollView).filter((n) => n.props.testID === id)[0];
/** A list scrolls to an offset, as Android says it. No view has a new layout, and measureLayout answers as before (DOM.cpp: includeTransform false). */
export const scrollTo = (m: Mounted, id: string, y: number) => act(() => listOf(m, id).props.onScroll({ nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: 2000 }, layoutMeasurement: { width: 390, height: 700 }, zoomScale: 1 } }));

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

/** What a `mounting` commit put on the host views' shared prototype, taken off after every test. */
const undo: Array<() => void> = [];
afterEach(() => { for (const back of undo.splice(0)) back(); });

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
  const answer = (node: unknown, id: string, rel: unknown, ok: (...a: number[]) => void, fail: () => void) => {
    measured += 1;
    if (!liesIn(rel, node)) { fail(); return; }
    const base = nameOf(rel) ?? (rel as { props?: { testID?: string } } | null)?.props?.testID;
    const from = base && now[base] ? at(base) : box(0, 0, 0, 0);
    const own = at(id);
    ok(own.x - from.x, own.y - from.y, own.width, own.height);
  };
  /**
   * The commit: from here measureLayout answers with the new layout. No event has been sent yet. `mounting`: the views of the next render
   * are not mounted yet, so every host view answers by its testID, as Fabric's newly mounted views do in their first layout effects.
   */
  // Every kind of host view seen on the page (a View, a ScrollView), each with a prototype of its own.
  const protos = new Set<{ measureLayout?: unknown }>();
  const commit = (next: Layout, how: { mounting?: boolean } = {}) => {
    now = next;
    for (const n of m.root.findAll((x) => x.instance && typeof x.instance.measureLayout === 'function')) protos.add(Object.getPrototypeOf(n.instance));
    if (how.mounting) {
      for (const proto of protos) {
        const was = proto.measureLayout as ((...a: unknown[]) => void) | undefined;
        proto.measureLayout = function measureLayout(this: { props?: { testID?: string } }, rel: unknown, ok: (...a: number[]) => void, fail: () => void) {
          const id = this.props?.testID;
          if (id && now[id]) answer(this, id, rel, ok, fail); else was?.call(this, rel, ok, fail);
        };
        undo.push(() => { proto.measureLayout = was; });
      }
    }
    for (const id of Object.keys(next)) {
      const node = nodeOf(id);
      if (node) node.measureLayout = (rel: unknown, ok: (...a: number[]) => void, fail: () => void) => answer(node, id, rel, ok, fail);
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
        else if (id.endsWith(CONTENT)) listOf(m, id.slice(0, -CONTENT.length)).props.onContentSizeChange?.(own.width, own.height);
      }
    });
  };
  return Object.assign(lay, { commit, measured: () => measured });
}

/** The end of the task a commit ran in: on a phone every commit has one of its own. */
export const nextTask = () => act(async () => { await new Promise<void>((ok) => { setTimeout(() => ok(), 0); }); });

/** Where the canvas draws each tile, top to bottom: each at the offset its own list is at now, or at the one given. */
export const plates = (m: Mounted, scrolled?: number) => (m.root.findByType(InkCanvas).props.glass as GlassRect[]).map((r) => { const p = placeTile(r, r.link ? scrolled ?? r.link.offset.value : 0); return p && { x: p.x, y: p.y, width: p.width, height: p.height }; }).sort((a, b) => a!.y - b!.y);
