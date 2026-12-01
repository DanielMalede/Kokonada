// NowPlayingStrip (F10 G8-6; P2 spec §8; F-STRIP A, CA-B2-04, CA-B2-05; compliance X2, X3; CMP-013, QA-128, RA-92, MB-070):
// what is playing, credited to Spotify, with a way to P3 and a way to that track in Spotify. P1's strip slot draws it on
// every main-group screen; StripBinding (P3's page slice) feeds it from PlaybackPort and decides when it is absent
// (foreign, nothing loaded) and what the second line says (the artist, strip.paused, strip.disconnected, …).
//
//   · An opaque plate in color.<face>.ground, the full width, padding spacing 3 (8): no hairline, no card, no radius, so
//     the logo never sits on the field (X2).
//   · Row 1, at least row.min (56): CoverArt at 48 (cover.strip is planned; target.min stands in, UI-454), spacing 4
//     (12), then TrackMeta's strip variant. The whole row is one button named by the caller (strip.a11y with its state,
//     strip.hint) that opens P3, single-flight (RA-92): onOpen returns the push, and until it settles, resolved or
//     rejected, further presses do nothing.
//   · Row 2, at least target.min (48): AttributionSlot .s at the start and LinkBack at the end. The LinkBack is the
//     caller's: null until the install probe answers and again while it re-probes on foreground (MB-070).
//   · The strip appears, changes and leaves in one frame: nothing in it animates. b2Closure.test.ts holds its closure to no
//     Animated and no Reanimated; press feedback is the focus ring. RTL mirrors the order, never the art or the logo.

import React, { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { AttributionSlot, type AttributionLogos } from '../AttributionSlot/AttributionSlot.tsx';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { CoverArt, type CoverSource } from '../CoverArt/CoverArt.tsx';
import { LinkBack } from '../LinkBack/LinkBack.tsx';
import type { TextScript } from '../Text/Text.tsx';
import { TrackMeta } from '../TrackMeta/TrackMeta.tsx';

export interface NowPlayingStripProps {
  readonly cover: CoverSource;
  /** playing.cover.a11y, or coverRetrying.a11y. */
  readonly coverLabel: string;
  readonly title: string | null;
  /** The artist, or the state's line (strip.paused, strip.disconnected, strip.endOfSet, strip.coverFailed). */
  readonly secondLine: string | null;
  readonly fallback: { readonly title: string; readonly artist: string };
  readonly script: TextScript;
  /** strip.a11y with its state: the full strings the ellipsis cuts. */
  readonly accessibilityLabel: string;
  /** strip.hint. */
  readonly accessibilityHint: string;
  /** Pushes P3.playing; settles when the push has landed. */
  readonly onOpen: () => Promise<unknown>;
  readonly attribution: { readonly logos: AttributionLogos; readonly label: string };
  readonly linkBack: { readonly label: string | null; readonly onPress: () => void; readonly hint?: string };
  readonly testID?: string;
}

export function NowPlayingStrip(props: NowPlayingStripProps) {
  const { cover, coverLabel, title, secondLine, fallback, script, accessibilityLabel, accessibilityHint, onOpen, attribution, linkBack, testID = 'strip' } = props;
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  const inFlight = useRef(false);
  const open = () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const release = () => {
      inFlight.current = false;
    };
    onOpen().then(release, release);
  };
  return (
    <View testID={testID} style={[styles.plate, { backgroundColor: tokens.color.ground.hex, padding: tokens.base.spacing['3'] }]}>
      <Pressable
        testID={`${testID}.open`}
        onPress={open}
        onFocus={onFocus}
        onBlur={onBlur}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={[styles.row, { minHeight: tokens.base.row.min }]}
      >
        <CoverArt cover={cover} side={tokens.base.target.min} accessibilityLabel={coverLabel} testID={`${testID}.cover`} />
        <View testID={`${testID}.meta`} style={[styles.meta, { marginStart: tokens.base.spacing['4'] }]}>
          <TrackMeta title={title} artist={secondLine} fallback={fallback} script={script} variant="strip" testID={`${testID}.trackMeta`} />
        </View>
        <FocusRing visible={focused} radius={tokens.direction.radius.xs} testID={`${testID}.focusRing`} />
      </Pressable>
      <View testID={`${testID}.credit`} style={[styles.credit, { minHeight: tokens.base.target.min }]}>
        <AttributionSlot size="s" logos={attribution.logos} label={attribution.label} testID={`${testID}.attribution`} />
        <LinkBack label={linkBack.label} script={script} onPress={linkBack.onPress} accessibilityHint={linkBack.hint} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center' },
  meta: { flex: 1 },
  credit: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
