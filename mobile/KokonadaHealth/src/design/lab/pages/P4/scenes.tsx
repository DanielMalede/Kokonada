// P4's lab scenes (B2 P4 charter §1 lab; spec §7): the receipt over a synthetic fixture, one scene per state, face and
// script, ids `pages.abyss.<face>.P4.<state>.<script>`. Minimal on purpose (the deferred capture session needs them):
// the face on the ground, v2's direction, the lab mode on (held slots show their outline), the page under the window's
// insets, one probe (the stage), and READY facts once the insets are known. The Hebrew scene reads the Hebrew catalog
// directly: the copy port has no he locale until the cutover (D4-B).

import React, { useLayoutEffect, useContext, useMemo } from 'react';
import { I18nManager, PixelRatio, StyleSheet } from 'react-native';
import type { HealthStatePort } from '../../../../app/ports/healthState';
import { CATALOG_EN } from '../../../../i18n/catalog.en';
import { CATALOG_HE } from '../../../../i18n/catalog.he';
import { ReceiptPage } from '../../../../pages/P4/ReceiptPage';
import type { ReceiptNKey } from '../../../../pages/P4/copy/keys';
import { createFakeReceiptSource } from '../../../../pages/P4/model/receiptSource';
import { LabModeProvider } from '../../../v2/components';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../../v2/tokens/tokens.generated';
import { SPOTIFY_LOGOS } from '../../f10batch/spotifyLogos';
import { WindowInsetsProvider, useWindowInsets } from '../../f10batch/windowInsets';
import { LAB_FACES, type LabFaceId } from '../../fonts';
import { Probe } from '../../probe/Probe';
import type { Scene, SceneProps } from '../../scenes';
import { SceneFactsContext, usePolicyTier } from '../../scenes/FieldScene';
import { LAB_WHY_KEYS, P4_FIXTURES, P4_STATES, type P4State } from './fixtures';

type Script = 'latin' | 'hebrew';
const FACES: readonly Face[] = ['dark', 'light'];
const SCRIPTS: readonly Script[] = ['latin', 'hebrew'];
const LAB_TAG = 'RESERVED · not final';

export const p4SceneId = (face: Face, state: P4State, script: Script) => `pages.abyss.${face}.P4.${state}.${script}`;

function parse(id: string): { face: Face; state: P4State; script: Script } {
  const [, , face, , state, script] = id.split('.');
  if (!FACES.includes(face as Face) || !(P4_STATES as string[]).includes(state) || !SCRIPTS.includes(script as Script)) {
    throw new Error(`not a P4 scene id: ${id}`);
  }
  return { face: face as Face, state: state as P4State, script: script as Script };
}

function healthFake(grant: P4Fixture['grant']): HealthStatePort {
  const view = { verdict: 'unknown' as const, closedReason: null, reading: 'absent' as const, grant, owedWithdrawal: false };
  return { view: () => view, subscribe: () => () => undefined, openHcPermissions: async () => true };
}
type P4Fixture = (typeof P4_FIXTURES)[P4State];

function P4Stage({ sceneId }: { readonly sceneId: string }) {
  const { face, state, script } = parse(sceneId);
  const { observed, unreadable } = usePolicyTier(sceneId);
  const facts = useContext(SceneFactsContext);
  const insets = useWindowInsets();
  useLayoutEffect(() => {
    if (unreadable !== null) facts?.({ tier: null, unreadable });
    else if (insets !== null) facts?.({ tier: observed, stageTopPx: insets.top * PixelRatio.get() });
    else facts?.({ tier: null });
  }, [facts, observed, unreadable, insets]);
  const fixture = P4_FIXTURES[state];
  const ports = useMemo(
    () => ({ source: createFakeReceiptSource(fixture.view), healthState: healthFake(fixture.grant), spotifyLogos: SPOTIFY_LOGOS }),
    [fixture],
  );
  const catalog = script === 'hebrew' ? CATALOG_HE : CATALOG_EN;
  const copy = (key: ReceiptNKey) => catalog[key] ?? key;
  const rtl = script === 'hebrew' || I18nManager.isRTL;
  return (
    <Probe id="stage" style={[styles.stage, rtl ? styles.rtl : styles.ltr, { backgroundColor: DIRECTIONS.abyss.color[face].ground.hex }]}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          {insets === null ? null : (
            <ReceiptPage
              trackId="lab-1"
              ports={ports}
              copy={copy}
              script={script}
              onClose={() => undefined}
              topInset={insets.top}
              bottomInset={insets.bottom + BASE.spacing['11']}
              whyKeys={LAB_WHY_KEYS}
              labTag={LAB_TAG}
            />
          )}
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

function P4Scene({ params }: SceneProps) {
  return React.createElement(WindowInsetsProvider, null, React.createElement(P4Stage, { sceneId: params.scene }));
}

const FONTS = Object.keys(LAB_FACES) as readonly LabFaceId[];

export const P4_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  FACES.flatMap((face) => P4_STATES.flatMap((state) => SCRIPTS.map((script) => [
    p4SceneId(face, state, script),
    { periodMs: BASE.field.clock.T, probes: ['stage'], fonts: FONTS, Component: P4Scene },
  ]))),
);

const styles = StyleSheet.create({
  stage: { flex: 1 },
  rtl: { direction: 'rtl' },
  ltr: { direction: 'ltr' },
});
