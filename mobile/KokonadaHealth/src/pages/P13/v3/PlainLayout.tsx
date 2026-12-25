// The prototype's PLAIN layout (prototype:885) for the screens of the app that still stand: the update-required and the
// server-down screens. The pebble is the surface's (placement [195, 300, 84, 1]); this draws the text block over it: a title,
// a scroll of lines, and below it the buttons. See plainMetrics.ts for the measures. The crash screen has its own copy of this
// shape because it must not depend on the primitives.
import React, { useContext } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Txt } from '../../../app/ui/primitives';
import { GlassScrollView } from '../../../design/pg/glass/GlassScrollView';
import { EnterView } from '../../../design/pg/motion/Enter';
import { useSurfaceFrame } from '../../../design/pg/surface/surfaceFrame';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { PLAIN, blockTop, plainBox } from './plainMetrics';

export type PlainFrame = { width: number; height: number };

/** The type of the block's three kinds of line, at the reference's measures (line heights are the prototype's own ratios). */
export const PLAIN_LINE = {
  title: { lineHeight: PLAIN.title.line },
  body: { lineHeight: PLAIN.body.line },
  small: { lineHeight: PLAIN.small.line },
} as const;

export function PlainLayout({ id, title, children, actions, frame }: { id: string; title: string; children: React.ReactNode; actions: React.ReactNode; frame?: PlainFrame }) {
  const window = useWindowDimensions();
  const surface = useSurfaceFrame();
  const insets = useContext(SystemInsetsContext); // null without the provider: the block still draws, with the prototype's own margin
  // A frame given by a test or a caller is the whole truth; otherwise the surface's own frame plus the navigation bar's inset.
  const { height, bottom } = frame ? { height: frame.height, bottom: PLAIN.bottom } : plainBox(window, surface, insets?.bottom ?? null);
  return (
    <EnterView testID={id}>
      <View testID={`${id}-block`} style={{ position: 'absolute', top: blockTop(height), bottom, left: PLAIN.inset, right: PLAIN.inset }}>
        <GlassScrollView style={{ flex: 1 }} fadeBottom={PLAIN.fadeBottom}
          contentContainerStyle={{ paddingTop: PLAIN.scrollPadTop, paddingBottom: PLAIN.scrollTail, gap: PLAIN.scrollGap }}>
          <Txt v="voiceM" style={PLAIN_LINE.title}>{title}</Txt>
          {children}
        </GlassScrollView>
        <View testID={`${id}-actions`} style={{ gap: PLAIN.actionsGap, marginTop: PLAIN.blockGap }}>{actions}</View>
      </View>
    </EnterView>
  );
}
