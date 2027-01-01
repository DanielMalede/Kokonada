// A list whose glass tiles stay glued to it. A tile in it is measured once, in the list's own content, and the ink canvas
// follows the list's offset on the UI thread (GlassScrollLink): no JavaScript and no new measurement runs while it moves.
// It also fades its content out at its edges, as the prototype's masks do (prototype:99-103), with Android's own fading edge.
import React, { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type ScrollViewProps, type View } from 'react-native';
import Animated, { runOnJS, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { GlassSinkContext, GlassScrollHostContext, placeOnSurface, type GlassScrollHost, type HostNode } from './GlassPanel';

export type GlassScrollViewProps = ScrollViewProps & {
  /** The height in dp over which content fades out under the top edge, once the list is scrolled. */
  fadeTop?: number;
  /** The height in dp over which content fades out above the bottom edge, always (over a tab bar, a mini player). */
  fadeBottom?: number;
};

/** The prototype calls a list scrolled past 4 (prototype:1130). */
const SCROLLED_PAST = 4;
/** The blur ends halfway into a fade, where the tile over it is half gone. */
const FADE_HALF = 0.5;

export const GlassScrollView = React.forwardRef<ScrollView, GlassScrollViewProps>(function GlassScrollView({ fadeTop = 0, fadeBottom = 0, onScroll, onLayout, onContentSizeChange, children, ...props }, forwarded) {
  const sink = React.useContext(GlassSinkContext);
  const id = useId();
  const offset = useSharedValue(0);
  const past = useSharedValue(false);
  const [scrolled, setScrolled] = useState(false);
  const node = useRef<ScrollView | null>(null);
  const content = useRef<View>(null);
  const box = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const listeners = useRef(new Set<() => void>()).current;

  const setNode = useCallback((next: ScrollView | null) => {
    node.current = next;
    if (typeof forwarded === 'function') forwarded(next);
    else if (forwarded) forwarded.current = next;
  }, [forwarded]);

  const host = useMemo<GlassScrollHost>(() => ({
    link: { id, offset, toJSON: () => id },
    content: () => content.current as HostNode | null,
    box: () => (box.current ? { ...box.current, height: box.current.height - fadeBottom * FADE_HALF } : null),
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  }), [id, offset, fadeBottom, listeners]);

  const size = useRef<{ width: number; height: number } | null>(null);
  const place = useCallback(() => {
    const view = node.current as unknown as HostNode | null;
    // Against the surface's view measureLayout gives the size: the list can find its place in the commit that mounted it (T-5).
    const known = size.current ?? (sink?.root?.() ? { width: 0, height: 0 } : null);
    if (!sink || !view || !known) return;
    placeOnSurface(view, sink, known, (rect) => {
      box.current = rect;
      listeners.forEach((l) => l());
    });
  }, [sink, listeners]);
  // In the layout effects, as its tiles (GlassPanel): placed and listening before the commit that mounted it is over.
  useLayoutEffect(() => { place(); return sink?.onMoved?.(place); }, [sink, place]);
  const layout = (e: LayoutChangeEvent) => {
    onLayout?.(e);
    size.current = e.nativeEvent.layout;
    place();
    sink?.moved?.();
  };
  // A part of the list grew or shrank by itself: the tiles after it moved.
  const grew = (width: number, height: number) => {
    onContentSizeChange?.(width, height);
    sink?.moved?.();
  };

  // With its time: a virtualised list works out its speed from it.
  const tell = useCallback((nativeEvent: NativeScrollEvent) => onScroll?.({ nativeEvent, timeStamp: Date.now() } as NativeSyntheticEvent<NativeScrollEvent>), [onScroll]);
  const heard = onScroll !== undefined;
  const handler = useAnimatedScrollHandler((e) => {
    'worklet';
    offset.value = e.contentOffset.y;
    const now = e.contentOffset.y > SCROLLED_PAST;
    if (now !== past.value) {
      past.value = now;
      runOnJS(setScrolled)(now);
    }
    if (heard) runOnJS(tell)(e as unknown as NativeScrollEvent);
  });

  const fades = fadeTop > 0 || fadeBottom > 0;
  return (
    <GlassScrollHostContext.Provider value={host}>
      <Animated.ScrollView
        {...props}
        ref={setNode as never}
        innerViewRef={content as never}
        onLayout={layout}
        onContentSizeChange={grew}
        onScroll={handler}
        scrollEventThrottle={1}
        {...(fades ? { fadingEdgeLength: { start: scrolled ? fadeTop : 0, end: fadeBottom } } : null)}
      >
        {children}
      </Animated.ScrollView>
    </GlassScrollHostContext.Provider>
  );
});
