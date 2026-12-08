// P11's lab scenes (B1 P11 spec §Q; X1-B, DEC-195): the sign-in page on the fake sign-in port, ids
// `pages.abyss.<face>.P11.<variant>` (sceneGroups/pages.ts). Minimal for the deferred capture session: each scene opens
// idle (unticked, the terms hint), and the harness ticks the box and presses the button by tap; the fake port then
// settles the variant's outcome after SETTLE_MS (busy holds for good on `busy`).
//
//   · The page's own words come from the catalogs through the copy port; R keys stay held, drawn as outlines (lab mode).
//   · Nothing leaves the device: the fake port makes no request; a link press is a logcat line the harness can count.

import React, { useMemo } from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { SignInPage } from '../../../../pages/P11/SignInPage';
import { P11_COPY } from '../../../../pages/P11/copy/keys';
import type { SignInOutcome } from '../../../../app/ports/signIn';
import { CATALOG_EN } from '../../../../i18n/catalog.en';
import { LabModeProvider } from '../../../v2/components';
import { createCopyPort } from '../../../v2/copy/CopyPort';
import { CopyProvider } from '../../../v2/copy/useCopy';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { DIRECTIONS, type Face } from '../../../v2/tokens/tokens.generated';
// Google's pre-approved images, the lab's one module for them (lab suites mock it with sources of the files' own size).
import { GOOGLE_IMAGES } from '../../f10/googleImages';
import type { LabFaceId } from '../../fonts';
import type { LabParams } from '../../params';
import { Probe } from '../../probe/Probe';
import { usePolicyTier } from '../../scenes/FieldScene';
import type { Scene } from '../../scenes';
import { createFakeSignInPort, type FakeSignInPort } from './fakeSignInPort';

/** How long the fake port holds busy before it settles a variant's outcome. */
export const SETTLE_MS = 1500;

/** The variants and the outcome each settles (null: busy holds). */
export const P11_VARIANTS: Readonly<Record<string, SignInOutcome | null>> = {
  busy: null,
  network: { type: 'failed', stage: 'exchange', kind: 'network' },
  server: { type: 'failed', stage: 'exchange', kind: 'server' },
  rateLimited: { type: 'failed', stage: 'exchange', kind: 'rateLimited', retryAfterSec: 900 },
  rateLimitedLater: { type: 'failed', stage: 'exchange', kind: 'rateLimited' },
  termsOutdated: { type: 'failed', stage: 'exchange', kind: 'termsOutdated' },
};

const nKeys = Object.keys(P11_COPY).filter((k) => P11_COPY[k as keyof typeof P11_COPY].class === 'N');
const COPY = createCopyPort({ spec: P11_COPY, catalogs: { en: Object.fromEntries(nKeys.map((k) => [k, CATALOG_EN[k] as string])) } });

const monotonic = () => globalThis.performance.now();

function scenePort(outcome: SignInOutcome | null): FakeSignInPort {
  const port = createFakeSignInPort({ now: monotonic });
  if (outcome !== null) {
    port.subscribe(() => {
      if (port.busy()) setTimeout(() => port.settle(outcome), SETTLE_MS);
    });
  }
  return port;
}

const labLog = (what: string) => () => console.log(`P11_LAB ${what}`);

/** `pages.abyss.<face>.P11.<variant>` -> its face and variant. */
export function p11Scene(id: string): { readonly face: Face; readonly variant: string } {
  const m = /^pages\.abyss\.(dark|light)\.P11\.([A-Za-z]+)$/.exec(id);
  if (m === null || !(m[2] in P11_VARIANTS)) throw new Error(`not a P11 scene: ${id}`);
  return { face: m[1] as Face, variant: m[2] };
}

function P11Scene({ params }: { readonly params: LabParams }) {
  const { face, variant } = p11Scene(params.scene);
  const { tier } = usePolicyTier(params.scene);
  const port = useMemo(() => scenePort(P11_VARIANTS[variant] ?? null), [variant]);
  const top = StatusBar.currentHeight ?? 0;
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: DIRECTIONS.abyss.color[face].ground.hex }]}>
      <CopyProvider port={COPY}>
        <LabModeProvider value>
          <DirectionProvider direction="abyss" face={face}>
            <SignInPage
              signIn={port}
              openLegalDoc={(doc) => labLog(`openLegalDoc ${doc}`)()}
              exit={labLog('exit')}
              googleImages={GOOGLE_IMAGES}
              tier={tier}
              insets={{ top, bottom: 0 }}
              focused
            />
          </DirectionProvider>
        </LabModeProvider>
      </CopyProvider>
    </Probe>
  );
}

/** The wordmark in Heebo Light (ui.display), the body, hint and notice in Heebo Regular, the held slots' lab tags in Heebo Medium. */
const FONTS: readonly LabFaceId[] = ['Heebo-Light', 'Heebo-Regular', 'Heebo-Medium'];

const scene: Scene = { periodMs: 1000, probes: ['stage'], fonts: FONTS, Component: P11Scene as Scene['Component'] };

export const P11_SCENE_IDS: readonly string[] = (['dark', 'light'] as const).flatMap((face) =>
  Object.keys(P11_VARIANTS).map((variant) => `pages.abyss.${face}.P11.${variant}`),
);

export const P11_SCENE = scene;

const styles = StyleSheet.create({
  stage: { flex: 1 },
});
