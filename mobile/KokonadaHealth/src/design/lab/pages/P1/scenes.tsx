// P1's lab scenes (B1 P1 spec §10; minimal: the age ask, its notices and the blocked state, per face).
// Each draws on the stage probe, on the fake ports, with the lab mode on (R slots show their outlines).
// Ids: pages.abyss.<face>.P1.<state>.

import React, { useLayoutEffect, useContext } from 'react';
import { StyleSheet } from 'react-native';
import { Probe } from '../../probe/Probe';
import { SceneFactsContext, usePolicyTier } from '../../scenes/FieldScene';
import { StageInsetsProvider, useStageInsets } from '../../f10/stageInsets';
import { LAB_FACES, type LabFaceId } from '../../fonts';
import type { Scene, SceneProps } from '../../scenes';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { DIRECTIONS, BASE, type Face } from '../../../v2/tokens/tokens.generated';
import { LabModeProvider } from '../../../v2/components/ReservedSlot/labMode';
import { CopyProvider } from '../../../v2/copy/useCopy';
import { SystemInsetsContext } from '../../../v2/insets/systemInsets';
import { createAppCopyPort } from '../../../../pages/P1/copy/appCopy';
import { ShellContext } from '../../../../pages/P1/navigation/shellContext';
import { ScreenFocusContext } from '../../../../pages/P1/navigation/useScreenFocus';
import { AgePage } from '../../../../pages/P1/age/AgePage';
import { AgeBlockedPage } from '../../../../pages/P1/age/AgeBlockedPage';
import type { AgeNotice } from '../../../../pages/P1/navigation/contract';
import { createLabShellPorts } from './fakePorts';
import { SAMPLE_ADDRESS } from './sampleLegalDoc';

const COPY = createAppCopyPort({ mode: 'release' });
const PORTS = createLabShellPorts();
const FOCUSED = { get: () => true, subscribe: () => () => {} };
const FONTS = Object.keys(LAB_FACES) as readonly LabFaceId[];

type State = { kind: 'ask'; notice: AgeNotice } | { kind: 'blocked' };
const STATES: Record<string, State> = {
  'age.ask': { kind: 'ask', notice: 'none' },
  'age.sessionEnded': { kind: 'ask', notice: 'sessionEnded' },
  'age.signInIncomplete': { kind: 'ask', notice: 'signInIncomplete' },
  'age.blocked': { kind: 'blocked' },
};

const parse = (id: string): { face: Face; state: State } => {
  const parts = id.split('.');
  return { face: parts[2] === 'light' ? 'light' : 'dark', state: STATES[parts.slice(4).join('.')] ?? STATES['age.ask'] };
};

function Stage({ sceneId }: { sceneId: string }) {
  const { face, state } = parse(sceneId);
  const { tier, observed, unreadable } = usePolicyTier(sceneId);
  const facts = useContext(SceneFactsContext);
  const insets = useStageInsets();
  useLayoutEffect(() => {
    if (unreadable !== null) facts?.({ tier: null, unreadable });
    else if (insets) facts?.({ tier: observed });
    else facts?.({ tier: null });
  }, [facts, observed, unreadable, insets]);
  return (
    <Probe id="stage" style={[styles.fill, { backgroundColor: DIRECTIONS.abyss.color[face].ground.hex }]}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <CopyProvider port={COPY}>
            <SystemInsetsContext.Provider value={{ top: insets?.top ?? 0, bottom: insets?.bottom ?? 0, start: 0, end: 0, keyboard: 0 }}>
              <ShellContext.Provider value={{ ports: PORTS, tier, language: 'en', script: 'latin', privacy: { url: SAMPLE_ADDRESS, label: 'Privacy policy' }, privacyContact: 'mailto:privacy@example.org', openURL: async () => {} }}>
                <ScreenFocusContext.Provider value={FOCUSED}>
                  {state.kind === 'ask' ? <AgePage notice={state.notice} /> : <AgeBlockedPage />}
                </ScreenFocusContext.Provider>
              </ShellContext.Provider>
            </SystemInsetsContext.Provider>
          </CopyProvider>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

function P1Scene({ params }: SceneProps) {
  return <StageInsetsProvider><Stage sceneId={params.scene} /></StageInsetsProvider>;
}

export const P1_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  (['dark', 'light'] as const).flatMap((face) => Object.keys(STATES).map((state) => [
    `pages.abyss.${face}.P1.${state}`,
    { periodMs: BASE.field.clock.T, probes: ['stage'], fonts: FONTS, Component: P1Scene },
  ])),
);

const styles = StyleSheet.create({ fill: { flex: 1 } });
