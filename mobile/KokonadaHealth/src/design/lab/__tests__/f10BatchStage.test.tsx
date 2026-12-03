import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';
import { BASE, DIRECTIONS } from '../../v2/tokens/tokens.generated';
import { BatchStage, BATCH_INSET_DEADLINE_MS, type BatchBodyProps } from '../f10batch/BatchStage';
import { batchSceneId } from '../f10batch/batchIds';
import { useWindowInsets } from '../f10batch/windowInsets';
import { ProbeRegistry } from '../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';
// FieldScene reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load (__fixtures__/skiaHeadless.ts).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

// The B2 and B3 stage (f10batch/BatchStage.tsx): B1's stage, for the batch groups' ids, with the window's insets read as
// they arrive (UI-522's lesson: StatusBar.currentHeight may be exported as 0 for the whole process), top and bottom, since
// the Dialog draws under both system bars and takes both from its caller. READY waits for them; past a bounded wait the
// stage says they cannot be known, which LabRoot sends as an ERROR: never a capture of the wrong layout.

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const insets = (top: number, bottom = 0): EdgeInsets => ({ top, bottom, left: 0, right: 0 });
const ID = batchSceneId('f10b3', 'dark', 'k06', 'hebrew');

function stage(value: EdgeInsets | null, facts: SceneFacts[], seen: BatchBodyProps[] = []) {
  const Body = (p: BatchBodyProps) => { seen.push(p); return null; };
  return (
    <ProbeRegistry onMeasure={() => {}}>
      <SceneFactsContext.Provider value={(f) => facts.push(f)}>
        <LabMotionPortsContext.Provider value={PORTS}>
          <SafeAreaInsetsContext.Provider value={value}>
            <BatchStage sceneId={ID} body={Body} />
          </SafeAreaInsetsContext.Provider>
        </LabMotionPortsContext.Provider>
      </SceneFactsContext.Provider>
    </ProbeRegistry>
  );
}
const column = (tree: ReactTestRenderer.ReactTestRenderer) =>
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
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(insets(48.76, 24), facts, seen)); });
    expect(column(tree).paddingTop).toBe(48.76 + BASE.spacing['5']);
    expect(column(tree).paddingHorizontal).toBe(DIRECTIONS.abyss.layout.gutter);
    expect(facts[facts.length - 1]).toEqual({ tier: 'full' });
    const last = seen[seen.length - 1];
    expect([last.face, last.script, last.tier, last.insets]).toEqual(['dark', 'hebrew', 'full', { top: 48.76, bottom: 24 }]);
    act(() => tree.unmount());
  });

  it('titles the stage with the item and its component, in Latin', async () => {
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(insets(30), facts)); });
    const title = tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'f10b3.k06.title')[0];
    expect(title.props.children).toBe('K06 · Dialog');
    act(() => tree.unmount());
  });

  it('holds READY and draws no body while no inset was reported, then reports the tier once the insets arrive', async () => {
    const facts: SceneFacts[] = [];
    const seen: BatchBodyProps[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(null, facts, seen)); });
    expect(facts.length).toBeGreaterThan(0);
    expect(facts.every((f) => f.tier === null && f.unreadable === undefined)).toBe(true);
    expect(seen).toEqual([]);
    await act(async () => { tree.update(stage(insets(48.76, 24), facts, seen)); });
    expect(facts[facts.length - 1]).toEqual({ tier: 'full' });
    expect(seen.length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('uses a reported 0 as is (a window below the bars, API 30 and 34)', async () => {
    (StatusBar as { currentHeight?: number | null }).currentHeight = 63;
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(insets(0, 0), facts)); });
    expect(facts[facts.length - 1]).toEqual({ tier: 'full' });
    expect(column(tree).paddingTop).toBe(BASE.spacing['5']);
    act(() => tree.unmount());
  });

  it('after a bounded wait with no insets, says it cannot know them (an ERROR, never a READY over the wrong layout)', async () => {
    jest.useFakeTimers();
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(null, facts)); });
    expect(facts[facts.length - 1]).toEqual({ tier: null });
    await act(async () => { jest.advanceTimersByTime(BATCH_INSET_DEADLINE_MS - 1); });
    expect(facts[facts.length - 1]).toEqual({ tier: null });
    await act(async () => { jest.advanceTimersByTime(1); });
    expect(facts[facts.length - 1]).toEqual({ tier: null, unreadable: expect.stringMatching(/window insets/) });
    expect(BATCH_INSET_DEADLINE_MS).toBeLessThan(30000);
    act(() => tree.unmount());
  });

  it('useWindowInsets reads the top and bottom insets the provider gives, and null where none were given', () => {
    const seen: ({ top: number; bottom: number } | null)[] = [];
    const Read = () => { seen.push(useWindowInsets()); return null; };
    act(() => { ReactTestRenderer.create(<Read />); });
    act(() => { ReactTestRenderer.create(<SafeAreaInsetsContext.Provider value={insets(31, 17)}><Read /></SafeAreaInsetsContext.Provider>); });
    expect(seen).toEqual([null, { top: 31, bottom: 17 }]);
  });
});
