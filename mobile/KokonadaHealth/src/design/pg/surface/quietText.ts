// Where a screen's text stands, for the ink's quiet bands (UI-714). The bands hold their dimming under a title and a footer of
// the usual size (inkModel.ts); at large text, or on a short phone, the text reaches further, so it says where it ends and where
// it starts, and the bands go with it. The surface gives the context only then: on a phone of the usual height at 100% text it is
// null, nothing is measured and nothing moves. A module of its own, with no Skia in it: PGText reads it, on the crash screen too.
import { createContext, useContext, useEffect, useId, useState } from 'react';
import type { LayoutChangeEvent, Text } from 'react-native';
import { useSurfaceFrame } from './surfaceFrame';

/** In dp of the surface: where the top text ends, where the bottom text starts. */
export type QuietEdges = { top?: number; bottom?: number };
type TextNode = React.ComponentRef<typeof Text>;
export type QuietTextSink = {
  /** What this text stands at; null once it has left. */
  tell(id: string, edges: QuietEdges | null): void;
  /** Where a title ends on the surface; not called for a heading that starts under the top band. */
  titleEnd(node: TextNode, end: (y: number) => void): void;
};
export const QuietTextContext = createContext<QuietTextSink | null>(null);

/** A screen that knows its own geometry says it (the board). */
export function useQuietText({ top, bottom }: QuietEdges): void {
  const sink = useContext(QuietTextContext);
  const id = useId();
  useEffect(() => {
    if (!sink || (top === undefined && bottom === undefined)) return undefined;
    sink.tell(id, { top, bottom });
    return () => sink.tell(id, null);
  }, [sink, id, top, bottom]);
}

/** For a footer pinned to the surface's bottom edge: its onLayout, while anyone asks. */
export function useQuietFoot(present: boolean): ((e: LayoutChangeEvent) => void) | undefined {
  const asked = useContext(QuietTextContext) !== null;
  const frame = useSurfaceFrame();
  const [height, setHeight] = useState<number | null>(null);
  useQuietText({ bottom: present && height !== null && frame ? frame.height - height : undefined });
  return asked ? (e) => setHeight(Math.round(e.nativeEvent.layout.height)) : undefined;
}

/** For a heading: called with its node whenever it is laid out, while anyone asks. */
export function useQuietTitle(isTitle: boolean): ((node: TextNode | null) => void) | undefined {
  const sink = useContext(QuietTextContext);
  const id = useId();
  useEffect(() => (sink && isTitle ? () => sink.tell(id, null) : undefined), [sink, isTitle, id]);
  return sink && isTitle ? (node) => { if (node) sink.titleEnd(node, (y) => sink.tell(id, { top: Math.round(y) })); } : undefined;
}
