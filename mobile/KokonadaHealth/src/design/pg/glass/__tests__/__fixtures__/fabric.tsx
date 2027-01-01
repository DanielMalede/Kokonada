// measureLayout as Fabric answers it (React Native's LayoutableShadowNode.cpp, computeRelativeLayoutMetrics): a node is placed only against a
// view it lies in; against any other, a sibling of its parent included, onFail is called and nothing else (F-15: a fake that answered for
// any two nodes kept every sheet's test green while the phone never placed one).
import React from 'react';
import { View } from 'react-native';
import { GlassSinkContext, type GlassSink, type HostNode } from '../../GlassPanel';

type Fiber = { return: Fiber | null; stateNode: unknown };
type Ok = (x: number, y: number, width: number, height: number) => void;

/** Whether `node` lies in `rel`: read from React's own tree, so it holds in the commit that mounts the node too. */
export function liesIn(rel: unknown, node: unknown): boolean {
  if (!rel) return false;
  for (let f = (node as { _reactInternals?: Fiber })._reactInternals ?? null; f; f = f.return) if (f.stateNode === rel) return true;
  return false;
}

/** Gives a mounted host view its place: answered against a view it lies in, refused against any other. `asked` hears of every question. */
export function placedAt(node: unknown, box: readonly number[], asked?: (rel: unknown) => void): void {
  (node as { measureLayout: unknown }).measureLayout = (rel: unknown, ok: Ok, fail: () => void) => {
    asked?.(rel);
    if (!liesIn(rel, node)) { fail(); return; }
    ok(box[0], box[1], box[2], box[3]);
  };
}

/** What an overlay pictures in these tests. It holds no overlay, as on the phone. One object: a new one would be a new screen to picture. */
export const PICTURED = { name: 'the screen behind the overlays' } as unknown as HostNode;

/** A surface as ScreenSurface shapes it: a root view that holds everything, and a pictured view that does not hold the overlays. */
export function surfaceWith(over: Partial<GlassSink> = {}) {
  const root = React.createRef<HostNode>();
  const sink: GlassSink = { set: () => true, remove: () => undefined, origin: () => ({ x: 0, y: 0 }), root: () => root.current, backdrop: () => PICTURED, ...over };
  const Surface = ({ children }: { children?: React.ReactNode }) => <GlassSinkContext.Provider value={sink}><View ref={root} testID="surface-root">{children}</View></GlassSinkContext.Provider>;
  return { sink, Surface, root };
}
