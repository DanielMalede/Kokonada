// P14's test harness (not a test): the providers P1's AppRoot gives a P14 route — the direction, the copy port over
// P14's spec and the real catalog, the system insets, the lab mode and P14's ports — with stateful fakes behind them.

import React, { type ComponentType, type ReactElement } from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { createAboutPortFake, type AboutPortFake } from '../../../../app/adapters/aboutAdapter';
import type { MotionPorts } from '../../../../design/v2/motion/ports';
import { LabModeProvider } from '../../../../design/v2/components/ReservedSlot/labMode';
import { createCopyPort } from '../../../../design/v2/copy/CopyPort';
import { createDraftCopyPort } from '../../../../app/testBuildCopy';
import { CopyProvider } from '../../../../design/v2/copy/useCopy';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { DirectionProvider } from '../../../../design/v2/tokens/DirectionProvider';
import { CATALOG_EN } from '../../../../i18n/catalog.en';
import { AboutPortsProvider } from '../../AboutPage';
import { P14_COPY_SPEC, p14Catalog } from '../../copy/keys';

export const INSETS = { top: 24, bottom: 16, start: 0, end: 0, keyboard: 0 };

/** A motion source that answers once and never changes: reduced motion off, battery saver off. */
const still = { read: () => Promise.resolve(false), subscribe: () => () => {} };
export const MOTION: MotionPorts = { reduceMotion: still, powerSave: still };

export const copyPort = () => createCopyPort({ spec: P14_COPY_SPEC, catalogs: { en: p14Catalog(CATALOG_EN) }, mode: 'strict' });

/** A navigation fake that records every call. */
export function fakeNavigation() {
  const calls: string[] = [];
  return {
    calls,
    goBack: () => {
      calls.push('back');
    },
    navigate: (name: string) => {
      calls.push(`navigate:${name}`);
    },
  };
}

export interface MountOptions {
  readonly port?: AboutPortFake;
  readonly lab?: boolean;
  /** P12's mark, as the composition root injects it. */
  readonly Mark?: ComponentType<{ readonly size: number }>;
  /** Draft words laid over the held keys, as the test build's overlay does. */
  readonly draft?: Readonly<Record<string, string>>;
}

export function mountP14(element: ReactElement, options: MountOptions = {}) {
  const port = options.port ?? createAboutPortFake();
  const copy = options.draft === undefined ? copyPort() : createDraftCopyPort(copyPort(), options.draft);
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <LabModeProvider value={options.lab ?? false}>
          <CopyProvider port={copy}>
            <SystemInsetsContext.Provider value={INSETS}>
              <AboutPortsProvider ports={{ about: port, motion: MOTION, Mark: options.Mark }}>{element}</AboutPortsProvider>
            </SystemInsetsContext.Provider>
          </CopyProvider>
        </LabModeProvider>
      </DirectionProvider>,
    );
  });
  const isHost = (n: ReactTestRenderer.ReactTestInstance) => typeof n.type === 'string';
  const byId = (id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);
  const allById = (id: string) => r.root.findAll((n) => isHost(n) && n.props.testID === id);
  const texts = () => r.root.findAll((n) => (n.type as unknown) === 'Text').map((n) => n.props.children).flat().filter((c) => typeof c === 'string') as string[];
  /** The pressable a testID names (its composite, which holds onPress), pressed. */
  const press = (id: string) => {
    const found = r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function');
    if (found.length === 0) throw new Error(`no pressable ${id}`);
    return found[0].props.onPress();
  };
  return { r, port, copy, byId, allById, texts, press, unmount: () => act(() => r.unmount()) };
}
