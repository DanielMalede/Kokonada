// P10's lab scenes (B1 P10 charter §11; X1-B, DEC-195): the real OnboardingPage over lab fakes, for the deferred
// capture session. Ids `pages.abyss.<face>.P10.<state>`: `step1` (the page at rest) and `consent` (the lab-only reserved
// consent place, inert, marked "RESERVED · not final"). Synthetic only: the fakes keep the points on the page, the
// haptics and the seen-write go nowhere, and the screen is focused and in the foreground.

import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { LabModeProvider } from '../../../v2/components/ReservedSlot/labMode';
import { createCopyPort } from '../../../v2/copy/CopyPort';
import { CopyProvider } from '../../../v2/copy/useCopy';
import type { MotionPorts } from '../../../v2/motion/ports';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { BASE, type Face } from '../../../v2/tokens/tokens.generated';
import { CATALOG_EN } from '../../../../i18n/catalog.en';
import { ScreenFocusContext } from '../../../../pages/P1/navigation/useScreenFocus';
import { P10_COPY_SPEC } from '../../../../pages/P10/copy/keys';
import { OnboardingPage, OnboardingPortsContext, type OnboardingPagePorts } from '../../../../pages/P10/OnboardingPage';
import { Probe } from '../../probe/Probe';
import type { Scene, SceneProps } from '../../scenes';
import { LabMotionPortsContext } from '../../scenes/FieldScene';

const N_KEYS = (Object.keys(P10_COPY_SPEC) as Array<keyof typeof P10_COPY_SPEC>).filter((k) => P10_COPY_SPEC[k].class === 'N');
const PORT = createCopyPort({ spec: P10_COPY_SPEC, catalogs: { en: Object.fromEntries(N_KEYS.map((k) => [k, CATALOG_EN[k]])) } });
const FOCUSED = { get: () => true, subscribe: () => () => {} };
const ANSWERED = { read: () => Promise.resolve(false), subscribe: () => () => {} };
const DEFAULT_MOTION: MotionPorts = { reduceMotion: ANSWERED, powerSave: ANSWERED };

const P10_STATES = ['step1', 'consent'] as const;
type P10State = (typeof P10_STATES)[number];

function p10Scene(face: Face, state: P10State) {
  return function P10Scene(_props: SceneProps) {
    const motion = React.useContext(LabMotionPortsContext) ?? DEFAULT_MOTION;
    const ports = useMemo<OnboardingPagePorts>(() => ({
      onboarding: { haptics: { fire: () => {} }, flags: { markOnboardingSeen: () => Promise.resolve({ ok: true }) } },
      motion,
      lifecycle: { active: () => true, subscribe: () => () => {} },
    }), [motion]);
    return (
      <Probe id="stage" style={styles.stage}>
        <LabModeProvider value>
          <DirectionProvider direction="abyss" face={face}>
            <CopyProvider port={PORT}>
              <ScreenFocusContext.Provider value={FOCUSED}>
                <OnboardingPortsContext.Provider value={ports}>
                  <OnboardingPage labConsentPlace={state === 'consent'} />
                </OnboardingPortsContext.Provider>
              </ScreenFocusContext.Provider>
            </CopyProvider>
          </DirectionProvider>
        </LabModeProvider>
      </Probe>
    );
  };
}

/** P10's scenes, one per face and state, for sceneGroups/pages.ts. */
export const P10_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  (['dark', 'light'] as const).flatMap((face) => P10_STATES.map((state) => [
    `pages.abyss.${face}.P10.${state}`,
    { periodMs: BASE.field.clock.T, probes: ['stage'], typefaces: true, fonts: ['Heebo-Regular', 'Heebo-SemiBold', 'Bellefair-Regular'], Component: p10Scene(face, state) } satisfies Scene,
  ])),
);

const styles = StyleSheet.create({ stage: { flex: 1 } });
