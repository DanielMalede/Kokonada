// CeilingBar (P4 spec §2, page-specific): the set's energy range, drawn in ink with no number.
//
//   · A keyline track over the full range; the kept band floor..ceiling as a keyline band; the excluded regions
//     hatched at 45°; a cap tick at the ceiling (and at the floor when it is above 0).
//   · Positions use start/width, so the bar mirrors with the page in RTL.
//   · One a11y node: "label, low word, high word"; no value is spoken or drawn (the copy has no a11y value key yet).
//   · Fail closed: a range outside [0, 1] or a floor above the ceiling draws nothing (RA-81), never a NaN width.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, type TextScript } from '../../../design/v2/components/Text/Text.tsx';
import { useTokens, type Tokens } from '../../../design/v2/tokens/useTokens.ts';

export interface CeilingBarProps {
  readonly label: string;
  readonly lowWord: string;
  readonly highWord: string;
  readonly floor: number;
  readonly ceiling: number;
  /** receipt.legend.ceiling, on the first ceiling only; null elsewhere. */
  readonly legend?: string | null;
  readonly script: TextScript;
  readonly testID?: string;
}

const inUnit = (v: number) => Number.isFinite(v) && v >= 0 && v <= 1;
const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
/** Enough 45° strokes to fill the widest bar at the hatch pitch; the region clips the rest. */
const HATCH_STROKES = 96;

export function Hatch({ tokens, testID }: { readonly tokens: Tokens; readonly testID: string }) {
  const pitch = tokens.base.spacing['3'];
  const stroke = tokens.direction.button.keyline;
  const tall = tokens.base.spacing['8'];
  return (
    <>
      {Array.from({ length: HATCH_STROKES }, (_, i) => (
        <View
          key={i}
          testID={i === 0 ? testID : undefined}
          style={[styles.stroke, { start: i * pitch - tall / 2, top: -tall / 2, height: tall * 2, width: stroke, backgroundColor: tokens.color.text.secondary.hex }]}
        />
      ))}
    </>
  );
}

export function CeilingBar({ label, lowWord, highWord, floor, ceiling, legend = null, script, testID = 'ceilingBar' }: CeilingBarProps) {
  const tokens = useTokens();
  if (!inUnit(floor) || !inUnit(ceiling) || floor > ceiling) return null;
  const barHeight = tokens.base.spacing['4'];
  const keyline = tokens.direction.button.keyline;
  const ink = tokens.color.text.primary.hex;
  const tick = { width: keyline * 2, top: -tokens.base.spacing['1'], bottom: -tokens.base.spacing['1'], backgroundColor: ink };
  return (
    <View testID={testID} accessible accessibilityLabel={`${label}, ${lowWord}, ${highWord}`} style={styles.column}>
      <Text role="label" script={script} testID={`${testID}.label`}>{label}</Text>
      <View
        testID={`${testID}.track`}
        style={[styles.track, { height: barHeight, marginTop: tokens.base.spacing['3'], borderWidth: keyline, borderColor: tokens.color.line.control.hex }]}
      >
        {floor > 0 && (
          <View testID={`${testID}.below`} style={[styles.region, styles.regionStart, { width: pct(floor) }]}>
            <Hatch tokens={tokens} testID={`${testID}.below.hatch`} />
          </View>
        )}
        <View testID={`${testID}.band`} style={[styles.band, { start: pct(floor), width: pct(ceiling - floor), borderWidth: keyline, borderColor: ink }]} />
        {ceiling < 1 && (
          <View testID={`${testID}.above`} style={[styles.region, { start: pct(ceiling), width: pct(1 - ceiling) }]}>
            <Hatch tokens={tokens} testID={`${testID}.above.hatch`} />
          </View>
        )}
        {floor > 0 && <View testID={`${testID}.floorTick`} style={[styles.tick, tick, { start: pct(floor) }]} />}
        <View testID={`${testID}.capTick`} style={[styles.tick, tick, { start: pct(ceiling) }]} />
      </View>
      <View style={[styles.ends, { marginTop: tokens.base.spacing['2'] }]}>
        <Text role="caption" script={script} tone="secondary" testID={`${testID}.low`}>{lowWord}</Text>
        <Text role="caption" script={script} tone="secondary" testID={`${testID}.high`}>{highWord}</Text>
      </View>
      {legend !== null && (
        <View style={{ marginTop: tokens.base.spacing['2'] }}>
          <Text role="caption" script={script} tone="secondary" testID={`${testID}.legend`}>{legend}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch' },
  track: { alignSelf: 'stretch', position: 'relative', overflow: 'hidden' },
  region: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' },
  regionStart: { start: 0 },
  band: { position: 'absolute', top: 0, bottom: 0 },
  tick: { position: 'absolute' },
  stroke: { position: 'absolute', transform: [{ rotate: '45deg' }] },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
