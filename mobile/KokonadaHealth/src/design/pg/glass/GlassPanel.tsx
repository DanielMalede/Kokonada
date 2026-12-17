// A glass panel: a tile, the tab bar, a sheet, a dialog. It registers its rectangle with the surface's glass registry, so
// the ink canvas can draw the blurred backdrop behind it, and carries the border and children itself. When blur is off it
// is a plain View with the fallback fill (T-20).
import React, { createContext, useContext, useEffect, useId, useRef } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { rgbaString } from '../color/colour';
import { glassLook } from '../components/glassStyle';
import { usePG } from '../theme/PGProvider';
import { glassSpec, type GlassRect, type GlassUsage } from './glassModel';

export type GlassSink = { set(id: string, rect: GlassRect): void; remove(id: string): void; origin(): { x: number; y: number } };
export const GlassSinkContext = createContext<GlassSink | null>(null);

export type GlassPanelProps = {
  usage: GlassUsage;
  radius: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
};

export function GlassPanel({ usage, radius, style, testID, children }: GlassPanelProps) {
  const env = usePG();
  const spec = glassSpec(env, usage);
  const sink = useContext(GlassSinkContext);
  const id = useId();
  const ref = useRef<View>(null);

  useEffect(() => () => sink?.remove(id), [sink, id]);

  const onLayout = (e: LayoutChangeEvent) => {
    if (!sink || spec.kind !== 'blur') return;
    const { width, height } = e.nativeEvent.layout;
    const node = ref.current;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x, y) => {
        const o = sink.origin();
        sink.set(id, { x: x - o.x, y: y - o.y, width, height, radius, usage });
      });
    }
  };

  // In blur mode the canvas draws the fill; the View draws only the border and its children. Without blur, the fallback fill.
  const look = glassLook(env, radius);
  return (
    <View
      ref={ref}
      testID={testID}
      onLayout={onLayout}
      style={[
        look,
        spec.kind === 'blur' ? { backgroundColor: 'transparent' } : null,
        env.theme === 'night' ? shadowFor(env.t.glass.shadow) : null,
        styles.clip,
        style,
      ]}
    >
      {children}
    </View>
  );
}

function shadowFor(s: { color: { hex: string; alpha?: number }; offsetX: number; offsetY: number; blur: number }): ViewStyle {
  return { shadowColor: rgbaString({ hex: s.color.hex }), shadowOpacity: s.color.alpha ?? 1, shadowOffset: { width: s.offsetX, height: s.offsetY }, shadowRadius: s.blur / 2 };
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
