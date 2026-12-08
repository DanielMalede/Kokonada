import React from 'react';
import { PixelRatio, StatusBar, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { BASE, DIRECTIONS } from '../../v2/tokens/tokens.generated';
import { BatchStage, BATCH_INSET_DEADLINE_MS, type BatchBodyProps } from '../f10batch/BatchStage';
import { batchSceneId } from '../f10batch/batchIds';
import { useWindowInsets, WindowInsetsProvider, type WindowInsets } from '../f10batch/windowInsets';
import { ProbeRegistry } from '../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';
// FieldScene reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load (__fixtures__/skiaHeadless.ts).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

// The B2 and B3 stage (f10batch/BatchStage.tsx): B1's stage, for the batch groups' ids, with the window's insets read as
// they arrive (UI-522's lesson: StatusBar.currentHeight may be exported as 0 for the whole process), top and bottom, since
// the Dialog draws under both system bars and takes both from its caller. READY waits for them; past a bounded wait the
// stage says they cannot be known, which LabRoot sends as an ERROR: never a capture of the wrong layout.
//
// The real provider (RA-1 of PR348_resilience_ship_70785ed): WindowInsetsProvider is mounted as the scene mounts it, and
// the native view's insets event is fired on its host node, as Android sends it. Nothing here feeds a context by hand.

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const ID = batchSceneId('f10b3', 'dark', 'k06', 'hebrew');
type Tree = ReactTestRenderer.ReactTestRenderer;

function stage(facts: SceneFacts[], seen: BatchBodyProps[] = []) {
  const Body = (p: BatchBodyProps) => { seen.push(p); return null; };
  return (
    <ProbeRegistry onMeasure={() => {}}>
      <SceneFactsContext.Provider value={(f) => facts.push(f)}>
        <LabMotionPortsContext.Provider value={PORTS}>
          <WindowInsetsProvider>
            <BatchStage sceneId={ID} body={Body} />
          </WindowInsetsProvider>
        </LabMotionPortsContext.Provider>
      </SceneFactsContext.Provider>
    </ProbeRegistry>
  );
}
/** The native view reports the window's insets, as Android does once they attach. */
async function report(tree: Tree, top: number, bottom = 0) {
  const host = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.onInsetsChange === 'function');
  expect(host).toHaveLength(1);
  await act(async () => {
    host[0].props.onInsetsChange({ nativeEvent: { insets: { top, bottom, left: 0, right: 0 }, frame: { x: 0, y: 0, width: 412, height: 915 } } });
  });
}
async function mount(facts: SceneFacts[], seen: BatchBodyProps[] = []) {
  let tree!: Tree;
  await act(async () => { tree = ReactTestRenderer.create(stage(facts, seen)); });
  return tree;
}
const column = (tree: Tree) =>
  StyleSheet.flatten(tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'f10b3.k06.column')[0].props.style);

describe('the batch stage\'s insets', () => {
  const realHeight = StatusBar.currentHeight;
  afterEach(() => {
    (StatusBar as { currentHeight?: number | null }).currentHeight = realHeight;
    jest.useRealTimers();
  });

  it('pads by the window\'s top inset, never by StatusBar.currentHeight, and hands the body its face, script, tier and both insets', async () => {
    (StatusBar as { currentHeight?: number | null }).currentHeight = 0;
    const facts: SceneFacts[] = [];
    const seen: BatchBodyProps[] = [];
    const tree = await mount(facts, seen);
    await report(tree, 48.76, 24);
    expect(column(tree).paddingTop).toBe(48.76 + BASE.spacing['5']);
    expect(column(tree).paddingHorizontal).toBe(DIRECTIONS.abyss.layout.gutter);
    expect(facts[facts.length - 1]).toEqual({ tier: 'full', stageTopPx: 48.76 * PixelRatio.get() });
    const last = seen[seen.length - 1];
    expect([last.face, last.script, last.tier, last.insets]).toEqual(['dark', 'hebrew', 'full', { top: 48.76, bottom: 24 }]);
    act(() => tree.unmount());
  });

  it('titles the stage with the item and its component, in Latin', async () => {
    const tree = await mount([]);
    const title = tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'f10b3.k06.title')[0];
    expect(title.props.children).toBe('K06 · Dialog');
    act(() => tree.unmount());
  });

  it('mounts at once, holds READY and draws no body while no inset was reported, then reports once the insets arrive', async () => {
    const facts: SceneFacts[] = [];
    const seen: BatchBodyProps[] = [];
    const tree = await mount(facts, seen);
    expect(tree.root.findAll((n) => typeof n.type === 'string' && n.props.nativeID === 'probe-stage')).toHaveLength(1);
    expect(facts.length).toBeGreaterThan(0);
    expect(facts.every((f) => f.tier === null && f.unreadable === undefined)).toBe(true);
    expect(seen).toEqual([]);
    await report(tree, 48.76, 24);
    expect(facts[facts.length - 1]).toEqual({ tier: 'full', stageTopPx: 48.76 * PixelRatio.get() });
    expect(seen.length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('uses a reported 0 as is (a window below the bars, API 30 and 34), and says so', async () => {
    (StatusBar as { currentHeight?: number | null }).currentHeight = 63;
    const facts: SceneFacts[] = [];
    const tree = await mount(facts);
    await report(tree, 0, 0);
    expect(facts[facts.length - 1]).toEqual({ tier: 'full', stageTopPx: 0 * PixelRatio.get() });
    expect(column(tree).paddingTop).toBe(BASE.spacing['5']);
    act(() => tree.unmount());
  });

  it('follows a later change of the insets (a rotation, a bar shown)', async () => {
    const facts: SceneFacts[] = [];
    const tree = await mount(facts);
    await report(tree, 48.76, 24);
    await report(tree, 24, 0);
    expect(facts[facts.length - 1]).toEqual({ tier: 'full', stageTopPx: 24 * PixelRatio.get() });
    expect(column(tree).paddingTop).toBe(24 + BASE.spacing['5']);
    act(() => tree.unmount());
  });

  it('after a bounded wait with no insets, says it cannot know them (an ERROR, never a READY over the wrong layout)', async () => {
    jest.useFakeTimers();
    const facts: SceneFacts[] = [];
    const tree = await mount(facts);
    expect(facts[facts.length - 1]).toEqual({ tier: null });
    await act(async () => { jest.advanceTimersByTime(BATCH_INSET_DEADLINE_MS - 1); });
    expect(facts[facts.length - 1]).toEqual({ tier: null });
    await act(async () => { jest.advanceTimersByTime(1); });
    expect(facts[facts.length - 1]).toEqual({ tier: null, unreadable: expect.stringMatching(/window insets/) });
    expect(BATCH_INSET_DEADLINE_MS).toBeLessThan(30000);
    act(() => tree.unmount());
  });

  it('useWindowInsets is null until the native view reports, then its top and bottom', async () => {
    const seen: (WindowInsets | null)[] = [];
    const Read = () => { seen.push(useWindowInsets()); return null; };
    let tree!: Tree;
    await act(async () => { tree = ReactTestRenderer.create(<WindowInsetsProvider><Read /></WindowInsetsProvider>); });
    await report(tree, 31, 17);
    expect([seen[0], seen[seen.length - 1]]).toEqual([null, { top: 31, bottom: 17 }]);
    act(() => tree.unmount());
  });
});
