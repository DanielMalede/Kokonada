// RA-1, RA-2 and RA-3 of the /ship resilience audit of #352 at fdcf5ff (PR352_resilience_ship_fdcf5ff, its proposed
// shadow.b3MeasuredColumn.test.tsx, kept under the lab's tests with the batch stage's other shadows). Cases 1 to 3 were
// RED at fdcf5ff; case 4 guards the content.maxWidth boundary against `>=` becoming `>` and against a dropped cap.
import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { BASE } from '../../v2/tokens/tokens.generated';
import { StateLabel } from '../f10/F10Stage';
import { BATCH_INSET_DEADLINE_MS } from '../f10batch/BatchStage';
import { batchSceneId } from '../f10batch/batchIds';
import { ProbeRegistry } from '../probe/Probe';
import { SCENES } from '../scenes';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';

jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());
jest.mock('../f10batch/spotifyLogos', () => require('./__fixtures__/spotifyLogos').spotifyLogosFixture());
jest.mock('../f10batch/windowInsets', () => require('./__fixtures__/windowInsets').windowInsetsFixture());

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const MAX = BASE.content.maxWidth;
type Tree = ReactTestRenderer.ReactTestRenderer;

async function mount(item: string) {
  const facts: SceneFacts[] = [];
  const id = batchSceneId('f10b3', 'dark', item, 'latin');
  const Scene = SCENES[id].Component;
  let tree!: Tree;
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
async function layOut(tree: Tree, width: number) {
  const views = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.onLayout === 'function' && String(n.props.testID ?? '').endsWith('.measure'));
  expect(views.length).toBeGreaterThan(0);
  await act(async () => { for (const v of views) v.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 0 } } }); });
}
const notes = (t: Tree) => t.root.findAllByType(StateLabel).map((l) => String(l.props.children));
const pageWidths = (t: Tree) => t.root.findAll((n) => typeof n.type === 'string' && /^f10b3\.k0[1-3]\.[a-z]+\.page$/.test(String(n.props.testID ?? '')))
  .map((n) => StyleSheet.flatten(n.props.style).width);

describe('RA-1: the measured column holds READY and has a deadline', () => {
  afterEach(() => jest.useRealTimers());

  it.each(['k01', 'k02', 'k03'])('%s: before its column is measured the scene says its tier is not known (READY waits)', async (item) => {
    const { tree, facts } = await mount(item);
    expect(facts.length).toBeGreaterThan(0);
    expect(facts.every((f) => f.tier === null)).toBe(true);
    await layOut(tree, 363);
    expect(facts[facts.length - 1].tier).toBe('full');
    act(() => tree.unmount());
  });

  it.each(['k01', 'k02', 'k03'])('%s: a column that never arrives is an ERROR by the deadline, never a READY over an empty body', async (item) => {
    jest.useFakeTimers();
    const { tree, facts } = await mount(item);
    await act(async () => { jest.advanceTimersByTime(BATCH_INSET_DEADLINE_MS + 1); });
    expect(facts.some((f) => typeof f.unreadable === 'string' && /column/.test(f.unreadable))).toBe(true);
    expect(facts.every((f) => f.tier === null)).toBe(true);
    act(() => tree.unmount());
  });

  it('a body that does not measure its column (k04) reports its tier as soon as the insets are known', async () => {
    const { tree, facts } = await mount('k04');
    expect(facts[facts.length - 1].tier).toBe('full');
    act(() => tree.unmount());
  });
});

describe('RA-2: the caption names the device\'s measured column', () => {
  it('k03 on a wide device: the stacked case\'s caption says 866 dp, not content.maxWidth', async () => {
    const { tree } = await mount('k03');
    await layOut(tree, 866);
    const said = notes(tree).filter((s) => s.startsWith('stacked needs a column under content.maxWidth'));
    expect(said.length).toBeGreaterThan(0);
    for (const s of said) expect(s).toContain("this device's is 866 dp");
    act(() => tree.unmount());
  });
});

describe('RA-3: the content.maxWidth boundary in the scene', () => {
  it.each([[MAX - 1, MAX - 1, 'stacks'], [MAX, MAX, 'side by side at content.maxWidth'], [MAX + 1, MAX, 'side by side at content.maxWidth']] as const)(
    'k02 at a %d dp column: pages %d dp wide, caption "%s"', async (measured, page, phrase) => {
      const { tree } = await mount('k02');
      await layOut(tree, measured);
      expect(pageWidths(tree)).toEqual([page, page]);
      expect(notes(tree).filter((s) => s.includes(phrase))).toHaveLength(2);
      act(() => tree.unmount());
    });
});
