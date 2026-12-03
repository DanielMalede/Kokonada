import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';
import { BASE } from '../../v2/tokens/tokens.generated';
import { F10Stage, F10_INSET_DEADLINE_MS } from '../f10/F10Stage';
import { f10SceneId } from '../f10/f10Ids';
import { useStageTop } from '../f10/stageInsets';
import { ProbeRegistry } from '../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';
// FieldScene reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load (__fixtures__/skiaHeadless.ts).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

// UI-522: the stage's top inset. React Native exports StatusBar.currentHeight once per process, and as 0 when the window's
// insets were not attached yet (DisplayMetricsHolder.getStatusBarHeightPx), so on some launches every F10 scene laid out
// 128 px high, a stable frame that passed the settle check. The stage now reads the window's insets as they arrive
// (react-native-safe-area-context), holds READY (a null tier) until the top inset is known and non-zero, and after a
// bounded wait says it cannot know it, which LabRoot turns into an ERROR: never a capture of the wrong layout.

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const insets = (top: number): EdgeInsets => ({ top, bottom: 0, left: 0, right: 0 });
const Body = () => null;
const ID = f10SceneId('dark', 'c02', 'latin');

function stage(value: EdgeInsets | null, facts: SceneFacts[]) {
  return (
    <ProbeRegistry onMeasure={() => {}}>
      <SceneFactsContext.Provider value={(f) => facts.push(f)}>
        <LabMotionPortsContext.Provider value={PORTS}>
          <SafeAreaInsetsContext.Provider value={value}>
            <F10Stage sceneId={ID} body={Body} />
          </SafeAreaInsetsContext.Provider>
        </LabMotionPortsContext.Provider>
      </SceneFactsContext.Provider>
    </ProbeRegistry>
  );
}
const paddingTop = (tree: ReactTestRenderer.ReactTestRenderer) =>
  StyleSheet.flatten(tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'f10.c02.column')[0].props.style).paddingTop;

describe('the F10 stage\'s top inset (UI-522)', () => {
  const realHeight = StatusBar.currentHeight;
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
    expect(facts[facts.length - 1]).toEqual({ tier: 'full' });
    act(() => tree.unmount());
  });

  it('holds READY while no inset was reported, and reports the tier once the window\'s insets arrive', async () => {
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(null, facts)); });
    expect(facts.length).toBeGreaterThan(0);
    expect(facts.every((f) => f.tier === null && f.unreadable === undefined)).toBe(true);
    await act(async () => { tree.update(stage(insets(48.76), facts)); });
    expect(facts[facts.length - 1]).toEqual({ tier: 'full' });
    expect(paddingTop(tree)).toBe(48.76 + BASE.spacing['5']);
    act(() => tree.unmount());
  });

  // The lab's window is edge to edge only where Android enforces it (API 35 and up for target SDK 35+:
  // android/gradle.properties sets edgeToEdgeEnabled=false), so on API 30 and 34 it sits below the status bar and the
  // provider reports a top inset of 0. That 0 is known, not missing: the stage uses it, and READY follows.
  it('uses a reported top inset of 0 as is (a window below the status bar, API 30 and 34), and reports the tier', async () => {
    (StatusBar as { currentHeight?: number | null }).currentHeight = 63;
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => { tree = ReactTestRenderer.create(stage(insets(0), facts)); });
    expect(facts[facts.length - 1]).toEqual({ tier: 'full' });
    expect(paddingTop(tree)).toBe(BASE.spacing['5']);
    act(() => tree.unmount());
  });

  it('after a bounded wait with no top inset, says it cannot know it (an ERROR, never a READY over the wrong layout)', async () => {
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

  it('useStageTop reads the window insets the provider gives, and null where none were given', () => {
    const seen: (number | null)[] = [];
    const Read = () => { seen.push(useStageTop()); return null; };
    act(() => { ReactTestRenderer.create(<Read />); });
    act(() => { ReactTestRenderer.create(<SafeAreaInsetsContext.Provider value={insets(31)}><Read /></SafeAreaInsetsContext.Provider>); });
    expect(seen).toEqual([null, 31]);
  });
});
