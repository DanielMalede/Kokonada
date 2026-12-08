// P3's lab scenes (charter §1, the lab files): the Playing page over the stateful fake port, synthetic data only
// (compliance X6, CMP-037), one scene per face and state the deferred capture session needs first. Ids are
// `pages.abyss.<face>.P3.<state>`; sceneGroups/pages.ts registers them.

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LabModeProvider } from '../../../v2/components';
import { createCopyPort, type CopySpec } from '../../../v2/copy/CopyPort';
import { CopyProvider } from '../../../v2/copy/useCopy';
import { SystemInsetsContext } from '../../../v2/insets/systemInsets';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { BASE, type Face } from '../../../v2/tokens/tokens.generated';
import { CATALOG_EN } from '../../../../i18n/catalog.en';
import { PlayingView, type PlayingNav } from '../../../../pages/P3/PlayingPage';
import { SPOTIFY_LOGOS } from '../../f10batch/spotifyLogos';
import { StageInsetsProvider, useStageInsets } from '../../f10/stageInsets';
import { LAB_FACES, type LabFaceId } from '../../fonts';
import { Probe } from '../../probe/Probe';
import type { Scene, SceneProps } from '../../scenes';
import { createFakePlaybackPort, SYNTHETIC_VIEW, type FakePlaybackState } from './fakePlaybackPort';

/** The states, by the id's last segment (spec §8 capture list: P3-01, -02, -06, -07, -08, -04b). */
export const P3_STATES: Readonly<Record<string, Partial<FakePlaybackState>>> = {
  playing: {},
  paused: { view: { ...SYNTHETIC_VIEW, isPlaying: false } },
  disconnected: { availability: 'disconnected' },
  notInstalled: { installed: false },
  nothing: { view: null },
  coverFailed: { view: { ...SYNTHETIC_VIEW, isPlaying: false, coverFailed: { uri: 'synthetic', reason: 'fetchFailed' } } },
};

const spec: CopySpec = Object.fromEntries(Object.keys(CATALOG_EN).map((k) => [k, { class: 'N' as const }]));
/** Every bundled face, as the F10 scenes name them: READY waits on each. */
const P3_FONTS = Object.keys(LAB_FACES) as readonly LabFaceId[];
const NAV: PlayingNav = { back: () => undefined, toSession: () => undefined, toIntegrations: () => undefined, toReceipt: () => undefined };

/** `pages.abyss.<face>.P3.<state>` → face and state. */
export function p3Scene(id: string): { face: Face; state: string } {
  const [, , face, , state] = id.split('.');
  return { face: face as Face, state };
}

function P3Body({ sceneId }: { sceneId: string }) {
  const { face, state } = p3Scene(sceneId);
  const port = useMemo(() => createFakePlaybackPort(P3_STATES[state] ?? {}), [state]);
  const copy = useMemo(() => createCopyPort({ spec, catalogs: { en: CATALOG_EN } }), []);
  const stage = useStageInsets();
  const insets = { top: stage?.top ?? BASE.spacing['0'], bottom: stage?.bottom ?? BASE.spacing['0'], start: 0, end: 0, keyboard: 0 };
  return (
    <Probe id="stage" style={styles.fill}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <CopyProvider port={copy}>
            <SystemInsetsContext.Provider value={insets}>
              <View style={styles.fill}>
                <PlayingView port={port} nav={NAV} tier="still" focused active={false} logos={SPOTIFY_LOGOS} now={() => 0} />
              </View>
            </SystemInsetsContext.Provider>
          </CopyProvider>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

function P3SceneComponent({ params }: SceneProps) {
  return (
    <StageInsetsProvider>
      <P3Body sceneId={params.scene} />
    </StageInsetsProvider>
  );
}

export const P3_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  (['dark', 'light'] as const).flatMap((face) => Object.keys(P3_STATES).map((state) => [
    `pages.abyss.${face}.P3.${state}`,
    { periodMs: BASE.field.clock.T, probes: ['stage'], fonts: P3_FONTS, Component: P3SceneComponent },
  ])),
);

const styles = StyleSheet.create({ fill: { flex: 1 } });
