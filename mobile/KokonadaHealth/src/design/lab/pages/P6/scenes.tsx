// P6's lab scenes (B3 P6 charter §1 PAGE SLICE; spec §10 G11e), minimal for the deferred capture session: ConnectPage on
// P6's stateful fakes, on the scene's face, in the lab mode (held R slots draw their outline), under one probe, the stage.
// Ids `pages.abyss.<face>.P6.<mode>.<state>` (sceneGroups/pages.ts). More states join as the capture session needs them.

import React, { useMemo } from 'react';
import { View } from 'react-native';
import { LabModeProvider } from '../../../v2/components/ReservedSlot/labMode.tsx';
import { createCopyPort } from '../../../v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../v2/copy/useCopy.ts';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider.tsx';
import { BASE, type Face } from '../../../v2/tokens/tokens.generated.ts';
import { CATALOG_EN } from '../../../../i18n/catalog.en.ts';
import { TEST_BUILD_DRAFT_EN } from '../../../../i18n/testBuildDraft.en.ts';
import { ConnectPage, type ConnectMode } from '../../../../pages/P6/ConnectPage.tsx';
import { P6_COPY_SPEC, P6_NEUTRAL_KEYS } from '../../../../pages/P6/copy/keys.ts';
import { Probe } from '../../probe/Probe';
import type { Scene, SceneProps } from '../../scenes';
import { F10_SCENE_FONTS } from '../../sceneGroups/f10';
import { createFakeConnect, type FakeConnectOptions } from './fakes.ts';

// "Last signal {time}": the age words are the test build's draft key body.age (testBuildDraft.{en,he}.ts).
const TIME_KEYS = ['body.age'] as const;
const P6_EN = {
  ...Object.fromEntries(P6_NEUTRAL_KEYS.map((k) => [k, CATALOG_EN[k]])),
  ...Object.fromEntries(TIME_KEYS.map((k) => [k, TEST_BUILD_DRAFT_EN[k]])),
};
const PORT = createCopyPort({
  spec: { ...P6_COPY_SPEC, ...Object.fromEntries(TIME_KEYS.map((k) => [k, { class: 'N' as const }])) },
  catalogs: { en: P6_EN },
});

const LINKED = { garmin: { linked: false }, spotifyConnected: true, youtubeConnected: false };

/** The states, by the id's tail. */
const STATES: Readonly<Record<string, { readonly mode: ConnectMode; readonly fake: FakeConnectOptions }>> = {
  'connect.firstRun': { mode: 'connect', fake: {} },
  'integrations.allOff': { mode: 'integrations', fake: {} },
  'integrations.allLinked': {
    mode: 'integrations',
    fake: { grant: 'all', status: LINKED, strap: { state: 'receiving', label: 'Polar H10', lastSignalAt: 1 } },
  },
  'integrations.unreachable': { mode: 'integrations', fake: { connection: { status: 'down', cause: 'network', retryAfterMs: null } } },
};

function parse(id: string): { face: Face; state: string } {
  const [, , face, , ...rest] = id.split('.');
  return { face: face as Face, state: rest.join('.') };
}

function P6Scene({ params }: SceneProps) {
  const { face, state } = parse(params.scene);
  const spec = STATES[state];
  const fake = useMemo(() => createFakeConnect(spec.fake), [spec]);
  return (
    <Probe id="stage" style={{ flex: 1 }}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <CopyProvider port={PORT}>
            <View style={{ flex: 1 }}>
              <ConnectPage
                mode={spec.mode}
                integrations={fake.integrations}
                extras={fake.extras}
                consent={fake.consent}
                connection={fake.connection}
                links={fake.links}
                motion={fake.motion}
                incoming={fake.incoming}
                onResolve={() => undefined}
                onBack={() => undefined}
              />
            </View>
          </CopyProvider>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

const FACES: readonly Face[] = ['dark', 'light'];

export const P6_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  FACES.flatMap((face) => Object.keys(STATES).map((state) => [
    `pages.abyss.${face}.P6.${state}`,
    { periodMs: BASE.field.clock.T, probes: ['stage'], fonts: F10_SCENE_FONTS, Component: P6Scene },
  ])),
);
