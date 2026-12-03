// RA-1 (#348 at 70785ed, PR348_resilience_ship_70785ed): the batch stage's UI-522 deadline must fire under the REAL
// window-insets provider (f10batch/windowInsets.tsx). f10batch/windowInsets is deliberately NOT mocked here: the native
// view never reports under Jest, which is the state the deadline exists for.
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { BATCH_INSET_DEADLINE_MS } from '../design/lab/f10batch/BatchStage';
import { batchSceneId } from '../design/lab/f10batch/batchIds';
import { ProbeRegistry } from '../design/lab/probe/Probe';
import { SCENES } from '../design/lab/scenes';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../design/lab/scenes/FieldScene';
jest.mock('@shopify/react-native-skia', () => require('../design/lab/__tests__/__fixtures__/skiaHeadless').skiaHeadless());
jest.mock('../design/lab/f10batch/spotifyLogos', () => require('../design/lab/__tests__/__fixtures__/spotifyLogos').spotifyLogosFixture());

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const h = React.createElement;

describe.each([['f10b3', 'k06'], ['f10b2', 'm01']] as const)('shadow: the %s stage under the real insets provider (RA-1, UI-522)', (group, item) => {
  afterEach(() => jest.useRealTimers());

  it('reports that the insets never arrived, by the deadline, when the native provider never reports', async () => {
    jest.useFakeTimers();
    const id = batchSceneId(group, 'dark', item, 'latin');
    const Scene = SCENES[id].Component as React.ComponentType<Record<string, unknown>>;
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        h(ProbeRegistry, { onMeasure: () => {} },
          h(SceneFactsContext.Provider, { value: (f: SceneFacts) => { facts.push(f); } },
            h(LabMotionPortsContext.Provider, { value: PORTS },
              h(Scene, { clock: { t: { value: 0 } }, t: 0, params: { run: 'r', scene: id, clock: 'fixed', t: 0, stepMs: 0, frames: 1 } })))));
    });
    await act(async () => { jest.advanceTimersByTime(BATCH_INSET_DEADLINE_MS + 1); });
    expect(facts[facts.length - 1]).toEqual({ tier: null, unreadable: expect.stringMatching(/window insets never arrived/) });
    act(() => tree.unmount());
  });
});
