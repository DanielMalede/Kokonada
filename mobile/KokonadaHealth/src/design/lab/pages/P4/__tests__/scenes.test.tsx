import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ProbeRegistry } from '../../../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../../../scenes/FieldScene';
import { P4_SCENES, p4SceneId } from '../scenes';
import { P4_STATES } from '../fixtures';
import { PAGES_SCENES } from '../../../sceneGroups/pages';

jest.mock('@shopify/react-native-skia', () => require('../../../__tests__/__fixtures__/skiaHeadless').skiaHeadless());
jest.mock('../../../f10batch/spotifyLogos', () => require('../../../__tests__/__fixtures__/spotifyLogos').spotifyLogosFixture());
jest.mock('../../../f10batch/windowInsets', () => require('../../../__tests__/__fixtures__/windowInsets').windowInsetsFixture());

// P4's lab scenes (charter §1 lab; spec §7): one per fixture state, both faces, both scripts, ids
// `pages.abyss.<face>.P4.<state>.<script>`, registered in PAGES_SCENES. Each draws the page over the fixture and reports
// READY facts once the window's insets are known.

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };

async function mount(id: string) {
  const facts: SceneFacts[] = [];
  const Scene = P4_SCENES[id].Component;
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ProbeRegistry onMeasure={() => {}}>
        <SceneFactsContext.Provider value={(f) => facts.push(f)}>
          <LabMotionPortsContext.Provider value={PORTS}>
            <Scene clock={{ t: { value: 0 } } as never} t={0} params={{ run: 'r', scene: id, clock: 'fixed', t: 0, stepMs: 0, frames: 1 }} />
          </LabMotionPortsContext.Provider>
        </SceneFactsContext.Provider>
      </ProbeRegistry>,
    );
  });
  return { tree, facts };
}

describe('P4 lab scenes', () => {
  it('one scene per state, face and script, all in PAGES_SCENES', () => {
    for (const face of ['dark', 'light'] as const) {
      for (const state of P4_STATES) {
        for (const script of ['latin', 'hebrew'] as const) {
          const id = p4SceneId(face, state, script);
          expect([id, id in P4_SCENES, id in PAGES_SCENES]).toEqual([id, true, true]);
        }
      }
    }
  });

  it.each(['full', 'readings', 'stale', 'malformed'] as const)('%s renders the page and reports a tier', async (state) => {
    const { tree, facts } = await mount(p4SceneId('dark', state, 'latin'));
    expect(tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'receipt').length).toBe(1);
    expect(facts.some((f) => f.tier !== null)).toBe(true);
  });

  it('the Hebrew scene draws the Hebrew catalog', async () => {
    const { tree } = await mount(p4SceneId('light', 'full', 'hebrew'));
    const words = tree.root.findAll((n) => (n.type as unknown) === 'Text').flatMap((n) => [].concat(n.props.children)).filter((c) => typeof c === 'string');
    expect(words).toContain('למה המוזיקה הזו');
  });
});
