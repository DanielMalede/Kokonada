// P5's lab scenes (spec §11 G11e, `consent: fake`; X1-B: lab files live here, never under src/pages). Minimal: each scene
// draws the real ConsentPage over the stateful port-level fake (fakeConsentPort.ts; the lab cannot reach the adapters), in one
// state a still launch can reach, under the face its id names, in the lab mode (held slots show their outlines).
//
//   · preview: capture off, no grant, the TEST BUILD ONLY draft words (what the owner sees in the test build);
//   · held: the same state with every R key a heldCopy slot (the batch mode);
//   · required: capture on (lab only), the question with the pair, draft words;
//   · checkError: the status read fails.
// The manifest records `consent: fake` and `consentText: proposed` (spec §0.1). No scene taps Agree (item 114).

import React, { useContext, useEffect, useLayoutEffect, useState } from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import { LabModeProvider } from '../../../v2/components';
import { createCopyPort, type CopySpec } from '../../../v2/copy/CopyPort';
import { CopyProvider } from '../../../v2/copy/useCopy';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../../v2/tokens/tokens.generated';
import { CATALOG_EN } from '../../../../i18n/catalog.en';
import { ConsentPage } from '../../../../pages/P5/ConsentPage';
import { N_KEYS } from '../../../../pages/P5/copy/keys';
import type { RegulatedSource } from '../../../../pages/P5/documentModel';
import { Probe } from '../../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, usePolicyTier } from '../../scenes/FieldScene';
import type { Scene, SceneProps } from '../../scenes';
import { useWindowInsets, WindowInsetsProvider } from '../../f10batch/windowInsets';
import { F10_SCENE_FONTS, F10_SCENE_PROBES } from '../../sceneGroups/f10';
import { createFakeConsentPort, type FakeConsentPort } from './fakeConsentPort';

type P5LabState = 'preview' | 'held' | 'required' | 'checkError';

const STATES: Readonly<Record<P5LabState, { readonly captureApproved: boolean; readonly source: RegulatedSource; readonly down: boolean }>> = {
  preview: { captureApproved: false, source: 'draft', down: false },
  held: { captureApproved: false, source: 'held', down: false },
  required: { captureApproved: true, source: 'draft', down: false },
  checkError: { captureApproved: true, source: 'draft', down: true },
};

const COPY = createCopyPort({
  spec: Object.fromEntries(N_KEYS.map((k) => [k, { class: 'N' as const }])) as CopySpec,
  catalogs: { en: Object.fromEntries(N_KEYS.map((k) => [k, CATALOG_EN[k]!])) },
});
const ALWAYS_ACTIVE = { active: () => true, subscribe: () => () => {} };
const NO_DOC = { openLegalDoc: () => {}, resolveLegalDoc: () => null };

export const p5SceneId = (face: Face, state: P5LabState) => `pages.abyss.${face}.P5.${state}`;

function parse(id: string): { face: Face; state: P5LabState } {
  const [, , face, , state] = id.split('.');
  if ((face !== 'dark' && face !== 'light') || !(state! in STATES)) throw new Error(`"${id}" is not a P5 lab scene`);
  return { face, state: state as P5LabState };
}

function P5Stage({ sceneId }: { readonly sceneId: string }) {
  const { face, state } = parse(sceneId);
  const cfg = STATES[state];
  const { observed, unreadable } = usePolicyTier(sceneId);
  const motion = useContext(LabMotionPortsContext)!;
  const facts = useContext(SceneFactsContext);
  const insets = useWindowInsets();
  const [fake, setFake] = useState<FakeConsentPort | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const f = createFakeConsentPort({ captureApproved: cfg.captureApproved });
    f.state.down = cfg.down;
    setFake(f);
    void f.open('connectHealth').then(setShown);
  }, [cfg.captureApproved, cfg.down]);
  useLayoutEffect(() => {
    if (unreadable !== null) facts?.({ tier: null, unreadable });
    else if (!shown || insets === null) facts?.({ tier: null });
    else facts?.({ tier: observed, stageTopPx: insets.top * PixelRatio.get() });
  }, [facts, observed, unreadable, shown, insets]);
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: DIRECTIONS.abyss.color[face].ground.hex }]}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <CopyProvider port={COPY}>
            {fake !== null && shown && insets !== null && (
              <ConsentPage
                modal={fake.modal}
                lifecycle={ALWAYS_ACTIVE}
                links={NO_DOC}
                motion={motion}
                language="en"
                regulatedSource={cfg.source}
                insets={{ top: insets.top, bottom: insets.bottom }}
              />
            )}
          </CopyProvider>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

function P5Scene({ params }: SceneProps) {
  return (
    <WindowInsetsProvider>
      <P5Stage sceneId={params.scene} />
    </WindowInsetsProvider>
  );
}

const scene = (): Scene => ({ periodMs: BASE.field.clock.T, probes: F10_SCENE_PROBES, fonts: F10_SCENE_FONTS, Component: P5Scene });

/**
 * The scenes by id, both faces. Not yet in sceneGroups/pages.ts: the harness has no surface rule for `pages.*` ids
 * (scripts/lab/capture.mjs SURFACES, capturePlans.test.ts FIELDLESS), so registering them reds capturePlans.test.ts.
 * The integrator adds `...P5_LAB_SCENES` to PAGES_SCENES with that rule (P5 draws without the field).
 */
export const P5_LAB_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  (['dark', 'light'] as const).flatMap((face) => (Object.keys(STATES) as P5LabState[]).map((st) => [p5SceneId(face, st), scene()])),
);

const styles = StyleSheet.create({ stage: { flex: 1 } });
