// P9's lab scenes (B3 P9 spec §8 G11e; P5 §0.3: every lab state on stateful fakes), ids
// `pages.abyss.<face>.P9.<state>`. Minimal: one scene per state a still launch can show from the fake world alone,
// the page as built, with the lab's own sample identity; R keys draw as held outlines (LabModeProvider). The
// Dialog states (P9-04, -11, -19, -23) need a press and are owed to the deferred capture session.

import React, { useContext, useLayoutEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LabModeProvider } from '../../../v2/components';
import { createCopyPort } from '../../../v2/copy/CopyPort';
import { CopyProvider } from '../../../v2/copy/useCopy';
import { useMotionPolicy } from '../../../v2/motion/useMotionPolicy';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../../v2/tokens/tokens.generated';
import { CATALOG_EN } from '../../../../i18n/catalog.en';
import { N_KEYS, P9_COPY_SPEC } from '../../../../pages/P9/copy/keys';
import { YouPage } from '../../../../pages/P9/YouPage';
import { LAB_FACES, type LabFaceId } from '../../fonts';
import { Probe } from '../../probe/Probe';
import type { Scene, SceneProps } from '../../scenes';
import { LabMotionPortsContext, SceneFactsContext } from '../../scenes/FieldScene';
import { FAKE_MOTION, fakeYouPorts, p9World, type P9World } from './fakes';

/** Each state, as the world that draws it (§8 G11e numbering). */
export const P9_LAB_STATES: Readonly<Record<string, () => Partial<P9World>>> = {
  consentOn: () => ({}),
  consentOff: () => ({ grant: 'none', hcGrant: 'none' }),
  stale: () => ({ grant: 'stale' }),
  unknown: () => ({ grant: 'unknown' }),
  owedWithdrawing: () => ({ owed: true, settleAnswer: 'blocked' }),
  identityFailed: () => ({ identityRead: 'failed' }),
  identityPending: () => ({ identityRead: 'hang' }),
  unreachable: () => ({ connection: { status: 'down', cause: 'network', retryAfterMs: null } }),
  livingBackgroundOff: () => ({ livingBackground: false }),
};

const COPY = createCopyPort({ spec: P9_COPY_SPEC, catalogs: { en: Object.fromEntries(N_KEYS.map((k) => [k, CATALOG_EN[k]])) } });

function P9Scene({ params }: SceneProps) {
  const [, , face, , state] = params.scene.split('.');
  const motion = useContext(LabMotionPortsContext) ?? FAKE_MOTION;
  const ports = useMemo(() => ({ ...fakeYouPorts(p9World(P9_LAB_STATES[state]?.() ?? {})), motion }), [state, motion]);
  const tier = useMotionPolicy(motion);
  const facts = useContext(SceneFactsContext);
  useLayoutEffect(() => { facts?.({ tier }); }, [facts, tier]);
  const f = face as Face;
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: DIRECTIONS.abyss.color[f].ground.hex }]}>
      <CopyProvider port={COPY}>
        <DirectionProvider direction="abyss" face={f}>
          <LabModeProvider value>
            <View style={styles.stage}>
              <YouPage ports={ports} focused />
            </View>
          </LabModeProvider>
        </DirectionProvider>
      </CopyProvider>
    </Probe>
  );
}

const styles = StyleSheet.create({ stage: { flex: 1 } });

const SCENE: Scene = { periodMs: BASE.field.clock.T, probes: ['stage'], fonts: Object.keys(LAB_FACES) as readonly LabFaceId[], Component: P9Scene };

/** One scene per state and face. */
export const P9_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  (['dark', 'light'] as const).flatMap((face) => Object.keys(P9_LAB_STATES).map((state) => [`pages.abyss.${face}.P9.${state}`, SCENE])),
);
