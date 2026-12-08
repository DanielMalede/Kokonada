// P14's lab scenes (B3 P14 spec §8 G11e; DEC-195 X1-B): the About page and the licence list, in both faces, on stateful
// fakes (LAB_PORT: nothing opens), in lab mode, so each held R slot draws its outline
// at its budget and the Garmin line shows (P14-09). Ids `pages.abyss.<face>.P14.<scene>`; registered in
// sceneGroups/pages.ts. Minimal by design (the capture session is deferred): no READY facts of their own.

import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import type { AboutPort } from '../../../../app/ports/about';
import { LabModeProvider } from '../../../v2/components/ReservedSlot/labMode';
import { createCopyPort } from '../../../v2/copy/CopyPort';
import { CopyProvider } from '../../../v2/copy/useCopy';
import { SystemInsetsContext } from '../../../v2/insets/systemInsets';
import type { MotionPorts } from '../../../v2/motion/ports';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { BASE } from '../../../v2/tokens/tokens.generated';
import { CATALOG_EN } from '../../../../i18n/catalog.en';
import { AboutPage, AboutPortsProvider } from '../../../../pages/P14/AboutPage';
import { P14_COPY_SPEC, p14Catalog } from '../../../../pages/P14/copy/keys';
import { LicencesView } from '../../../../pages/P14/licences/LicencesView';
import { Probe } from '../../probe/Probe';
import { useWindowInsets, WindowInsetsProvider } from '../../f10batch/windowInsets';
import type { Scene, SceneProps } from '../../scenes';
import { F10_SCENE_FONTS, F10_SCENE_PROBES } from '../../sceneGroups/f10';

type Face = 'dark' | 'light';
const still = { read: () => Promise.resolve(false), subscribe: () => () => {} };
const MOTION: MotionPorts = { reduceMotion: still, powerSave: still };
const NAV = { goBack: () => {}, navigate: () => {} };

/**
 * The lab's about port: nothing opens, no document is bundled, no web page is hosted. The lab reaches neither
 * src/app/adapters nor appVersion.ts (labExclusion.test.ts), so the version here is the lab's own.
 */
const LAB_PORT: AboutPort = {
  version: () => ({ name: '1.0', code: 1, commit: 'lab0000' }),
  contactAddress: 'privacy@kokonada.com',
  openMail: () => Promise.resolve({ ok: true }),
  webDeletionUrl: null,
  openWebDeletion: () => Promise.resolve({ ok: false }),
  legalDocBundled: () => false,
  openLegalDoc: () => {},
  garminSurface: () => false,
};

function Stage({ face, children }: { readonly face: Face; readonly children: React.ReactNode }) {
  const w = useWindowInsets();
  const insets = { top: w?.top ?? 0, bottom: w?.bottom ?? 0, start: 0, end: 0, keyboard: 0 };
  const copy = useMemo(() => createCopyPort({ spec: P14_COPY_SPEC, catalogs: { en: p14Catalog(CATALOG_EN) } }), []);
  const ports = useMemo(() => ({ about: LAB_PORT, motion: MOTION }), []);
  return (
    <Probe id="stage" style={styles.fill}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <CopyProvider port={copy}>
            <SystemInsetsContext.Provider value={insets}>
              <AboutPortsProvider ports={ports}>{children}</AboutPortsProvider>
            </SystemInsetsContext.Provider>
          </CopyProvider>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

const faceOf = (scene: string): Face => (scene.split('.')[2] === 'light' ? 'light' : 'dark');

function AboutScene({ params }: SceneProps) {
  return (
    <WindowInsetsProvider>
      <Stage face={faceOf(params.scene)}>
        <AboutPage navigation={NAV} />
      </Stage>
    </WindowInsetsProvider>
  );
}

function LicencesScene({ params }: SceneProps) {
  return (
    <WindowInsetsProvider>
      <Stage face={faceOf(params.scene)}>
        <LicencesView navigation={NAV} />
      </Stage>
    </WindowInsetsProvider>
  );
}

const scene = (Component: Scene['Component']): Scene => ({ periodMs: BASE.field.clock.T, probes: F10_SCENE_PROBES, fonts: F10_SCENE_FONTS, Component });

export const P14_SCENES: Readonly<Record<string, Scene>> = {
  'pages.abyss.dark.P14.about': scene(AboutScene),
  'pages.abyss.light.P14.about': scene(AboutScene),
  'pages.abyss.dark.P14.licences': scene(LicencesScene),
  'pages.abyss.light.P14.licences': scene(LicencesScene),
};

const styles = StyleSheet.create({ fill: { flex: 1 } });
