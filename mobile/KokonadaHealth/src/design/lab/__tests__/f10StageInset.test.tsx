import React from 'react';
import { PixelRatio, StatusBar, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { BASE } from '../../v2/tokens/tokens.generated';
import { F10Stage, F10_INSET_DEADLINE_MS, type F10BodyProps } from '../f10/F10Stage';
import { f10SceneId } from '../f10/f10Ids';
import { StageInsetsContext, useStageTop, type StageInsets } from '../f10/stageInsets';
import { readyStageFacts } from '../LabRoot';
import { ProbeRegistry } from '../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';
// FieldScene reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load (__fixtures__/skiaHeadless.ts).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

// UI-522: the stage's insets. React Native exports StatusBar.currentHeight once per process, and as 0 when the window's
// insets were not attached yet (DisplayMetricsHolder.getStatusBarHeightPx), so on some launches every F10 scene laid out
// 128 px high, a stable frame that passed the settle check. The stage now reads the window's insets as they arrive
// (f10/stageInsets.tsx, on react-native-safe-area-context's listener), holds READY (a null tier) until the provider has
// reported them, and after a bounded wait says it cannot know them, which LabRoot turns into an ERROR: never a capture of
// the wrong layout. Its facts carry the top inset in px for READY (RA-2), and the bottom inset goes to the scene (UI-new5).

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const insets = (top: number, bottom = 0): StageInsets => ({ top, bottom });
const bodies: F10BodyProps[] = [];
const Body = (p: F10BodyProps) => { bodies.push(p); return null; };
const ID = f10SceneId('dark', 'c02', 'latin');

function stage(value: StageInsets | null, facts: SceneFacts[]) {
  return (
    <ProbeRegistry onMeasure={() => {}}>
      <SceneFactsContext.Provider value={(f) => facts.push(f)}>
        <LabMotionPortsContext.Provider value={PORTS}>
          <StageInsetsContext.Provider value={value}>
            <F10Stage sceneId={ID} body={Body} />
          </StageInsetsContext.Provider>
        </LabMotionPortsContext.Provider>
      </SceneFactsContext.Provider>
    </ProbeRegistry>
  );
}
const paddingTop = (tree: ReactTestRenderer.ReactTestRenderer) =>
  StyleSheet.flatten(tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'f10.c02.column')[0].props.style).paddingTop;

describe('the F10 stage\'s insets (UI-522, UI-new5, RA-2)', () => {
  const realHeight = StatusBar.currentHeight;
  beforeEach(() => { bodies.length = 0; });
  afterEach(() => {
    (StatusBar as { currentHeight?: number | null }).currentHeight = realHeight;
    jest.useRealTimers();
  });

  it('pads by the window\'s top inset, never by StatusBar.currentHeight (which may be 0 on a launch)', async () => {
    (StatusBar as { currentHeight?: number | null }).currentHeight = 0;
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(insets(48.76), facts)); });
    expect(paddingTop(tree)).toBe(48.76 + BASE.spacing['5']);
    expect(facts[facts.length - 1]).toEqual({ tier: 'full', stageTopPx: 48.76 * PixelRatio.get() });
    act(() => tree.unmount());
  });

  it('holds READY while no inset was reported, and reports the tier once the window\'s insets arrive', async () => {
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(null, facts)); });
    expect(facts.length).toBeGreaterThan(0);
    expect(facts.every((f) => f.tier === null && f.unreadable === undefined)).toBe(true);
    await act(async () => { tree.update(stage(insets(48.76), facts)); });
    expect(facts[facts.length - 1]).toEqual({ tier: 'full', stageTopPx: 48.76 * PixelRatio.get() });
    expect(paddingTop(tree)).toBe(48.76 + BASE.spacing['5']);
    act(() => tree.unmount());
  });

  // The lab's window is edge to edge only where Android enforces it (API 35 and up for target SDK 35+:
  // android/gradle.properties sets edgeToEdgeEnabled=false), so on API 30 and 34 it sits below the status bar and the
  // provider reports a top inset of 0. That 0 is known, not missing: the stage uses it, and READY follows with it.
  it('uses a reported top inset of 0 as is (a window below the status bar, API 30 and 34), and reports the tier', async () => {
    (StatusBar as { currentHeight?: number | null }).currentHeight = 63;
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(insets(0), facts)); });
    expect(facts[facts.length - 1]).toEqual({ tier: 'full', stageTopPx: 0 });
    expect(paddingTop(tree)).toBe(BASE.spacing['5']);
    act(() => tree.unmount());
  });

  it('hands the window\'s bottom inset to the scene\'s body (UI-new5), 0 before any was reported', async () => {
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(null, facts)); });
    expect(bodies[bodies.length - 1].bottomInset).toBe(0);
    await act(async () => { tree.update(stage(insets(48.76, 24), facts)); });
    expect(bodies[bodies.length - 1].bottomInset).toBe(24);
    act(() => tree.unmount());
  });

  it('after a bounded wait with no inset, says it cannot know it (an ERROR, never a READY over the wrong layout)', async () => {
    jest.useFakeTimers();
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(null, facts)); });
    expect(facts[facts.length - 1]).toEqual({ tier: null });
    await act(async () => { jest.advanceTimersByTime(F10_INSET_DEADLINE_MS - 1); });
    expect(facts[facts.length - 1]).toEqual({ tier: null });
    await act(async () => { jest.advanceTimersByTime(1); });
    expect(facts[facts.length - 1]).toEqual({ tier: null, unreadable: expect.stringMatching(/top window inset/) });
    expect(F10_INSET_DEADLINE_MS).toBeLessThan(30000);
    act(() => tree.unmount());
  });

  it('useStageTop reads the insets the stage provider holds, and null where none were reported', () => {
    const seen: (number | null)[] = [];
    const Read = () => { seen.push(useStageTop()); return null; };
    act(() => { ReactTestRenderer.create(<Read />); });
    act(() => { ReactTestRenderer.create(<StageInsetsContext.Provider value={insets(31)}><Read /></StageInsetsContext.Provider>); });
    expect(seen).toEqual([null, 31]);
  });
});

// RA-2: READY carries the stage's top inset in px when the scene reports one, so the harness can hold it to the window the
// stage laid out in (insetProblem); a scene that reports none (every field scene) keeps READY's keys as they were.
describe('READY\'s stage facts (RA-2)', () => {
  it('adds stageTopPx only when the scene reported it', () => {
    expect(readyStageFacts({ tier: 'full', stageTopPx: 128 })).toEqual({ stageTopPx: 128 });
    expect(readyStageFacts({ tier: 'full', stageTopPx: 0 })).toEqual({ stageTopPx: 0 });
    expect(readyStageFacts({ tier: 'full' })).toEqual({});
    expect(readyStageFacts(null)).toEqual({});
  });
});
