// P12's lab scenes (spec §12 P12-06; charter §9 "from the lab: BrandMark"): BrandMark alone, labelled, centred on the
// face's ground, under an LTR and an RTL parent. The mark's own root is ltr, so the two directions must capture
// pixel-identical (X-LTR); font scale 1.0 and 2.0 are the device's setting, which the mark ignores. Ids
// `pages.abyss.<face>.P12.brandMark.<ltr|rtl>`, registered in sceneGroups/pages.ts. The splash and the launcher icon are
// captured from the real app variant, never here (RA-14).

import React, { useContext, useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { BrandMark } from '../../../v2/components/BrandMark/BrandMark';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../../v2/tokens/tokens.generated';
import { Probe } from '../../probe/Probe';
import type { Scene, SceneProps } from '../../scenes';
import { SceneFactsContext, usePolicyTier } from '../../scenes/FieldScene';

export type P12Direction = 'ltr' | 'rtl';
const FACES: readonly Face[] = ['dark', 'light'];
const DIRS: readonly P12Direction[] = ['ltr', 'rtl'];

export const p12SceneId = (face: Face, dir: P12Direction) => `pages.abyss.${face}.P12.brandMark.${dir}`;

function parse(id: string): { face: Face; dir: P12Direction } {
  for (const face of FACES) for (const dir of DIRS) if (p12SceneId(face, dir) === id) return { face, dir };
  throw new Error(`"${id}" is not a P12 lab scene`);
}

/** The lab's own words: the mark's accessible name, as brand.mark.a11y holds it. */
const LAB_MARK_LABEL = 'Kokonada';

function P12BrandMarkScene({ params }: SceneProps) {
  const { face, dir } = parse(params.scene);
  const { observed, unreadable } = usePolicyTier(params.scene);
  const facts = useContext(SceneFactsContext);
  useLayoutEffect(() => {
    facts?.(unreadable === null ? { tier: observed } : { tier: null, unreadable });
  }, [facts, observed, unreadable]);
  return (
    <Probe id="stage" style={styles.fill}>
      <DirectionProvider direction="abyss" face={face}>
        <View testID="p12.stage" style={[styles.fill, styles.centre, { backgroundColor: DIRECTIONS.abyss.color[face].ground.hex, direction: dir }]}>
          <BrandMark label={LAB_MARK_LABEL} testID="p12.brandMark" />
        </View>
      </DirectionProvider>
    </Probe>
  );
}

export const P12_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  FACES.flatMap((face) => DIRS.map((dir) => [p12SceneId(face, dir), { periodMs: BASE.field.clock.T, probes: ['stage'], Component: P12BrandMarkScene }])),
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
});
