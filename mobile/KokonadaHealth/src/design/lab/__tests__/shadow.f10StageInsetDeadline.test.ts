// mobile/KokonadaHealth/src/design/lab/__tests__/shadow.f10StageInsetDeadline.test.ts (inside the lab: only the lab may import it)
// RA-1 (#345 at beb3b51): the UI-522 deadline must fire under the REAL inset provider, not only under a hand-fed context.
// react-native-safe-area-context's provider renders nothing until the native view reports insets, so a stage under it was
// never mounted without insets and its deadline could not fire; the stage provider is now the library's listener (it
// always renders its children) holding the insets in the stage's own context. Under Jest the native view never reports.
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { F10Stage, F10_INSET_DEADLINE_MS } from '../f10/F10Stage';
import { f10SceneId } from '../f10/f10Ids';
import { StageInsetsProvider } from '../f10/stageInsets';
import { ProbeRegistry } from '../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const Body = () => null;
const h = React.createElement;

describe('shadow: the F10 stage under the real inset provider (RA-1, UI-522)', () => {
  afterEach(() => jest.useRealTimers());

  it('reports an unreadable fact by the deadline when the native provider never reports insets', async () => {
    jest.useFakeTimers();
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        h(ProbeRegistry, { onMeasure: () => {} },
          h(SceneFactsContext.Provider, { value: (f: SceneFacts) => { facts.push(f); } },
            h(LabMotionPortsContext.Provider, { value: PORTS },
              h(StageInsetsProvider, null,
                h(F10Stage, { sceneId: f10SceneId('dark', 'c02', 'latin'), body: Body }))))));
    });
    await act(async () => { jest.advanceTimersByTime(F10_INSET_DEADLINE_MS + 1); });
    expect(facts[facts.length - 1]).toEqual({ tier: null, unreadable: expect.stringMatching(/top window inset/) });
    act(() => tree.unmount());
  });
});
