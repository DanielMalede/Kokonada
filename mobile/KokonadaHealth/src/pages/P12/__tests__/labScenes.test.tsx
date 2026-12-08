import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { P12_SCENES, p12SceneId } from '../../../design/lab/pages/P12/scenes';
import { ProbeRegistry } from '../../../design/lab/probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../../../design/lab/scenes/FieldScene';
import { BASE, DIRECTIONS } from '../../../design/v2/tokens/tokens.generated';
// FieldScene's module reaches the field, whose image module reads Skia's FilterMode on load (the lab's headless stub).
jest.mock('@shopify/react-native-skia', () => require('../../../design/lab/__tests__/__fixtures__/skiaHeadless').skiaHeadless());

// P12's lab scene (spec §12 P12-06; charter §9 "from the lab: BrandMark"): BrandMark only, on the face's ground, alone
// (labelled) and beside nothing else, under an LTR and an RTL parent (X-LTR: the two must be pixel-identical; the mark's
// own root is ltr). Ids `pages.abyss.<face>.P12.brandMark.<ltr|rtl>`. The splash and icon captures come from the real app
// variant, never the lab (RA-14).

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const ports = { reduceMotion: answered(false), powerSave: answered(false) };
type Node = ReactTestRenderer.ReactTestInstance;
const isHost = (n: Node) => typeof n.type === 'string';
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};

async function mount(id: string) {
  const facts: SceneFacts[] = [];
  const Scene = P12_SCENES[id].Component;
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ProbeRegistry onMeasure={() => {}}>
        <SceneFactsContext.Provider value={(f) => facts.push(f)}>
          <LabMotionPortsContext.Provider value={ports}>
            <Scene clock={{ t: { value: 0 } } as never} t={0} params={{ run: 'r', scene: id, clock: 'fixed', t: 0, stepMs: 0, frames: 1 }} />
          </LabMotionPortsContext.Provider>
        </SceneFactsContext.Provider>
      </ProbeRegistry>,
    );
  });
  const byId = (id2: string) => tree.root.find((n) => isHost(n) && n.props.testID === id2);
  return { tree, facts, byId };
}

describe('P12 lab scenes', () => {
  it('one scene per face and direction, under the pages group prefix, on the field period, with the stage probe', () => {
    expect(Object.keys(P12_SCENES).sort()).toEqual([
      'pages.abyss.dark.P12.brandMark.ltr',
      'pages.abyss.dark.P12.brandMark.rtl',
      'pages.abyss.light.P12.brandMark.ltr',
      'pages.abyss.light.P12.brandMark.rtl',
    ]);
    expect(p12SceneId('light', 'rtl')).toBe('pages.abyss.light.P12.brandMark.rtl');
    for (const s of Object.values(P12_SCENES)) {
      expect(s.periodMs).toBe(BASE.field.clock.T);
      expect(s.probes).toEqual(['stage']);
      expect(s.fonts).toBeUndefined();
    }
  });

  it.each([
    ['dark', 'ltr'],
    ['dark', 'rtl'],
    ['light', 'ltr'],
    ['light', 'rtl'],
  ] as const)('%s %s: the labelled 80 dp mark on the face’s ground, with the parent direction, and the tier reported', async (face, dir) => {
    const view = await mount(p12SceneId(face, dir));
    expect(flat(view.byId('p12.stage'))).toMatchObject({ backgroundColor: DIRECTIONS.abyss.color[face].ground.hex, direction: dir });
    const mark = view.byId('p12.brandMark');
    expect(mark.props).toMatchObject({ accessibilityLabel: 'Kokonada', accessibilityRole: 'image' });
    expect(flat(mark)).toMatchObject({ width: BASE.brand.mark.page, height: BASE.brand.mark.page, direction: 'ltr' });
    expect(view.facts.at(-1)).toEqual({ tier: 'full' });
    act(() => view.tree.unmount());
  });
});
