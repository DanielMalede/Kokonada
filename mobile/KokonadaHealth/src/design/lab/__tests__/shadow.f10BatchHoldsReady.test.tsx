// D352-3 (the designer's G8 round 1 on #352 at 74d42ec): the busy Dialog holds the height it had while not busy, which a
// still launch can only show if the Dialog first opens not busy and then goes busy. k11b does that, and its READY waits
// until it has: a body that sets `holdsReady` holds the stage's one facts call at `tier: null` until it calls release(),
// and past BATCH_INSET_DEADLINE_MS says it never got there (an ERROR), never a READY over the wrong state.
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as V2 from '../../v2/components';
import { BatchStage, BATCH_INSET_DEADLINE_MS, type BatchBody, type BatchBodyProps } from '../f10batch/BatchStage';
import { B3_WORDS, K11B_SWITCH_MS } from '../f10batch/B3Scenes';
import { batchSceneId } from '../f10batch/batchIds';
import { ProbeRegistry } from '../probe/Probe';
import { SCENES } from '../scenes';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';

jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());
jest.mock('../f10batch/spotifyLogos', () => require('./__fixtures__/spotifyLogos').spotifyLogosFixture());
jest.mock('../f10batch/windowInsets', () => require('./__fixtures__/windowInsets').windowInsetsFixture());

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
type Tree = ReactTestRenderer.ReactTestRenderer;

function frame(children: React.ReactNode, facts: SceneFacts[]) {
  return (
    <ProbeRegistry onMeasure={() => {}}>
      <SceneFactsContext.Provider value={(f) => facts.push(f)}>
        <LabMotionPortsContext.Provider value={PORTS}>{children}</LabMotionPortsContext.Provider>
      </SceneFactsContext.Provider>
    </ProbeRegistry>
  );
}

async function mountScene(id: string) {
  const facts: SceneFacts[] = [];
  const Scene = SCENES[id].Component;
  let tree!: Tree;
  await act(async () => {
    tree = ReactTestRenderer.create(frame(<Scene clock={{ t: { value: 0 } } as never} t={0} params={{ run: 'r', scene: id, clock: 'fixed', t: 0, stepMs: 0, frames: 1 }} />, facts));
  });
  return { tree, facts };
}

afterEach(() => jest.useRealTimers());

describe('k11b: the Dialog opens not busy, then goes busy, and READY waits for it', () => {
  it.each(['latin', 'hebrew'] as const)('%s: not busy and holding READY first; after K11B_SWITCH_MS busy, and the tier is reported', async (script) => {
    jest.useFakeTimers();
    const { tree, facts } = await mountScene(batchSceneId('f10b3', 'dark', 'k11b', script));
    const dialog = () => tree.root.findAllByType(V2.Dialog as React.ElementType)[0].props;
    expect(dialog().busy).toBeUndefined();
    expect(facts.every((f) => f.tier === null)).toBe(true);
    await act(async () => { jest.advanceTimersByTime(K11B_SWITCH_MS); });
    expect(dialog().busy).toBe(B3_WORDS[script].busy);
    expect(facts[facts.length - 1].tier).toBe('full');
    act(() => tree.unmount());
  });

  it('switches only after the Dialog\'s open fade and its guard (the panel has laid out not busy by then)', () => {
    expect(K11B_SWITCH_MS).toBeGreaterThanOrEqual(V2.DIALOG_GUARD_MS * 2);
  });
});

describe('the stage holds READY for a body that holds it, with a deadline', () => {
  const ID = batchSceneId('f10b3', 'dark', 'k11b', 'latin');

  it('a body that never releases is an ERROR by the deadline, never a READY', async () => {
    jest.useFakeTimers();
    const facts: SceneFacts[] = [];
    const Never: BatchBody = Object.assign((_p: BatchBodyProps) => null, { holdsReady: true });
    let tree!: Tree;
    await act(async () => { tree = ReactTestRenderer.create(frame(<BatchStage sceneId={ID} body={Never} />, facts)); });
    await act(async () => { jest.advanceTimersByTime(BATCH_INSET_DEADLINE_MS + 1); });
    expect(facts.some((f) => typeof f.unreadable === 'string' && /never reached/.test(f.unreadable))).toBe(true);
    expect(facts.every((f) => f.tier === null)).toBe(true);
    act(() => tree.unmount());
  });

  it('a body that releases at once reports its tier, as any other body', async () => {
    const facts: SceneFacts[] = [];
    function Now({ release }: BatchBodyProps) {
      React.useEffect(() => release?.(), [release]);
      return null;
    }
    const Body: BatchBody = Object.assign(Now, { holdsReady: true });
    let tree!: Tree;
    await act(async () => { tree = ReactTestRenderer.create(frame(<BatchStage sceneId={ID} body={Body} />, facts)); });
    expect(facts[facts.length - 1].tier).toBe('full');
    act(() => tree.unmount());
  });
});
