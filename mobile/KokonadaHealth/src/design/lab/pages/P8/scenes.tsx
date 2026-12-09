// P8's lab scenes (spec §8 G11e; charter §8): ids `pages.abyss.<face>.P8.<state>`, registered in sceneGroups/pages.ts.
// Each mounts the real ArchivePage over the stateful fake archive port, in the face its id names, with the copy
// catalog's own words (en). Minimal for the deferred capture session: populated (all four quadrants and a heart row),
// the skeleton (a page 1 that never answers), empty, the first-load error, and a refresh that fails with rows.
// The stage is the one probe; the scene reports the motion tier it observed, as the F10 stages do.

import React, { useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ArchivePorts } from '../../../../app/ports/archive.ts';
import type { ConnectionView } from '../../../../app/ports/shell.ts';
import { CATALOG_EN } from '../../../../i18n/catalog.en.ts';
import { ArchivePage } from '../../../../pages/P8/ArchivePage.tsx';
import { ARCHIVE_COPY, ARCHIVE_DRAFT_COPY } from '../../../../pages/P8/copy/keys.ts';
import { TEST_BUILD_DRAFT_EN } from '../../../../i18n/testBuildDraft.en.ts';
import { createCopyPort, type Catalog } from '../../../v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../v2/copy/useCopy.ts';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../v2/tokens/tokens.generated.ts';
import { Probe } from '../../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, usePolicyTier } from '../../scenes/FieldScene';
import type { Scene, SceneProps } from '../../scenes';
import { F10_SCENE_FONTS, F10_SCENE_PROBES } from '../../sceneGroups/f10';
import { createFakeArchivePort, fakeRow, type FakeWireRow } from './fakeArchivePort.ts';

export const P8_STATES = ['populated', 'skeleton', 'empty', 'error', 'refreshFailed'] as const;
export type P8State = (typeof P8_STATES)[number];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A fixed lab clock: Tuesday 8 December 2026, 14:00 local. */
const NOW = new Date(2026, 11, 8, 14, 0).getTime();

const SAMPLE: FakeWireRow[] = [
  fakeRow('lab01', NOW - 1 * HOUR, { taps: [{ x: 0.6, y: 0.5 }] }),
  fakeRow('lab02', NOW - 3 * HOUR, { taps: [{ x: -0.6, y: 0.5 }, { x: -0.3, y: 0.7 }] }),
  fakeRow('lab03', NOW - DAY, { source: 'live', taps: [] }),
  fakeRow('lab04', NOW - DAY - 2 * HOUR, { taps: [{ x: -0.5, y: -0.6 }, { x: 0.5, y: -0.6 }, { x: 0.05, y: 0.05 }] }),
  fakeRow('lab05', NOW - 3 * DAY, { source: 'live', erased: true, taps: [] }),
  fakeRow('lab06', NOW - 9 * DAY, { taps: [] }),
  fakeRow('lab07', NOW - 400 * DAY, { taps: [{ x: 0.7, y: -0.4 }] }),
];

const EN: Catalog = {
  ...Object.fromEntries(Object.keys(ARCHIVE_COPY).map(k => [k, CATALOG_EN[k]])),
  // TEST BUILD draft key (the end marker); the catalogs do not carry it yet.
  ...Object.fromEntries(Object.keys(ARCHIVE_DRAFT_COPY).map(k => [k, TEST_BUILD_DRAFT_EN[k]])),
};
const LAB_COPY = createCopyPort({ spec: { ...ARCHIVE_COPY, ...ARCHIVE_DRAFT_COPY }, catalogs: { en: EN }, mode: 'release' });
const UP: ConnectionView = { status: 'up' };
const NOOP = () => {};

function portFor(state: P8State) {
  const port = createFakeArchivePort(state === 'empty' ? [] : SAMPLE);
  if (state === 'skeleton') port.holding = true;
  if (state === 'error') port.failing = true;
  return port;
}

function P8Scene({ params }: SceneProps) {
  const [, , face, , state] = params.scene.split('.') as [string, string, Face, string, P8State];
  const { observed, unreadable } = usePolicyTier(params.scene);
  const facts = useContext(SceneFactsContext);
  const motion = useContext(LabMotionPortsContext);
  useLayoutEffect(() => {
    facts?.(unreadable !== null ? { tier: null, unreadable } : { tier: observed });
  }, [facts, observed, unreadable]);
  const port = useMemo(() => portFor(state), [state]);
  const [focused, setFocused] = useState(true);
  // refreshFailed: page 1 lands, then the server fails and the screen is refocused.
  useEffect(() => {
    if (state !== 'refreshFailed') return undefined;
    const t1 = setTimeout(() => { port.failing = true; setFocused(false); }, 300);
    const t2 = setTimeout(() => setFocused(true), 400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [port, state]);
  const ports = useMemo<ArchivePorts | null>(() => (motion === null ? null : {
    archive: port,
    navigation: { beginAgain: NOOP, openSession: NOOP },
    connection: { view: () => UP, subscribe: () => NOOP, reconnect: NOOP },
    motion,
    now: () => NOW,
  }), [motion, port]);
  if (ports === null) return null;
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: DIRECTIONS.abyss.color[face].ground.hex }]}>
      <DirectionProvider direction="abyss" face={face}>
        <CopyProvider port={LAB_COPY}>
          <View style={[styles.stage, { paddingTop: BASE.spacing['8'] }]}>
            <ArchivePage ports={ports} focused={focused} />
          </View>
        </CopyProvider>
      </DirectionProvider>
    </Probe>
  );
}

const styles = StyleSheet.create({ stage: { flex: 1 } });

/** `pages.abyss.<face>.P8.<state>` for both faces and every state. */
export const P8_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  (['dark', 'light'] as const).flatMap(face => P8_STATES.map(state => [
    `pages.abyss.${face}.P8.${state}`,
    { periodMs: BASE.field.clock.T, probes: F10_SCENE_PROBES, fonts: F10_SCENE_FONTS, Component: P8Scene },
  ])),
);
