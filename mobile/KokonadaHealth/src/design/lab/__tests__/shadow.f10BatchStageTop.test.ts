// RA-2 (#348 at 70785ed, PR348_resilience_ship_70785ed): the batch stage says which top inset it laid out with, 0
// included, so the harness can refuse a 0 on an edge-to-edge window (#345's RA-2 insetProblem, the harness half, which
// lands with #345). The insets come through the lab's own context (f10batch/windowInsets.tsx, RA-1), as the provider
// gives them once the native view has reported. Since #345's harness half (merged into #352), READY carries it in px
// (stageTopPx, LabRoot's readyStageFacts), as the F10 stage's does, so the harness holds it to the window.
import React from 'react';
import { PixelRatio } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { BatchStage } from '../f10batch/BatchStage';
import { batchSceneId } from '../f10batch/batchIds';
import { WindowInsetsContext } from '../f10batch/windowInsets';
import { ProbeRegistry } from '../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const h = React.createElement;

describe('shadow: the batch stage reports its top inset (RA-2, UI-522)', () => {
  it.each([[48.76], [0]])('top %p reaches the facts with the tier', async (top) => {
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        h(ProbeRegistry, { onMeasure: () => {} },
          h(SceneFactsContext.Provider, { value: (f: SceneFacts) => { facts.push(f); } },
            h(LabMotionPortsContext.Provider, { value: PORTS },
              h(WindowInsetsContext.Provider, { value: { top, bottom: 0 } },
                h(BatchStage, { sceneId: batchSceneId('f10b3', 'dark', 'k06', 'latin'), body: () => null }))))));
    });
    expect(facts[facts.length - 1]).toEqual({ tier: 'full', stageTopPx: top * PixelRatio.get() });
    act(() => tree.unmount());
  });
});
