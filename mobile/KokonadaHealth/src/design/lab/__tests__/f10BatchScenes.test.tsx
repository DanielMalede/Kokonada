/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as V2 from '../../v2/components';
import { BASE } from '../../v2/tokens/tokens.generated';
import { StateLabel } from '../f10/F10Stage';
import { B2_WORDS } from '../f10batch/B2Scenes';
import { B3_WORDS, K11B_SWITCH_MS } from '../f10batch/B3Scenes';
import { BATCH_GROUPS, BATCH_SCRIPTS, batchScene, batchSceneId, type BatchGroup } from '../f10batch/batchIds';
import { LAB_ART } from '../f10batch/labImages';
import { ProbeRegistry } from '../probe/Probe';
import { SCENE_GROUPS, SCENE_GROUP_FACES, SCENES } from '../scenes';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';
import { F10B2_SCENES } from '../sceneGroups/f10b2';
import { F10B3_SCENES } from '../sceneGroups/f10b3';
// SCENES reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load: the setup stub lacks it (__fixtures__/skiaHeadless.ts).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());
// Jest's asset stub has no intrinsic size; AttributionSlot refuses a logo that is not the manifest's 3432 × 940.
jest.mock('../f10batch/spotifyLogos', () => require('./__fixtures__/spotifyLogos').spotifyLogosFixture());
// The native insets provider never reports under Jest: a pass-through provider and fixed insets (f10BatchStage.test.tsx
// holds the real module to the window's insets).
jest.mock('../f10batch/windowInsets', () => require('./__fixtures__/windowInsets').windowInsetsFixture());

// The G8 lab scenes for the F10 B2 components (UI-451: PR-F10-B2, #333) and the F10 B3 components (UI-516: PR-F10-B3,
// #342): one scene or more per component, each `<group>.abyss.<face>.<item>.<script>` in the groups f10b2 and f10b3. Each
// draws its component's states through its public props only, with the lab's own words (never a catalog's, never legal or
// consent copy), at the tier the motion policy gives on the device's settings, which it reports for READY, as B1's do.

const B2_CATALOGUE: ReadonlyArray<readonly [string, keyof typeof V2]> = [
  ['m01', 'CoverArt'], ['m02', 'AttributionSlot'], ['m03', 'LinkBack'], ['m04', 'TrackMeta'], ['m04b', 'TrackMeta'], ['m05', 'TrackMeta'],
  ['m06', 'TrackRow'], ['m07', 'Transport'], ['m08', 'ProgressTrack'], ['m09', 'SourceTag'], ['m10', 'NowPlayingStrip'],
  ['m11', 'NowPlayingStrip'], ['o01', 'MedicalDisclaimer'], ['o02', 'MedicalDisclaimer'], ['o03', 'NumberText'],
  ['o04', 'EmptyState'], ['o04b', 'EmptyState'], ['o05', 'Toggle'], ['o06', 'RadioGroup'], ['o07', 'ListRow'],
];
const B3_CATALOGUE: ReadonlyArray<readonly [string, keyof typeof V2]> = [
  ['k01', 'ConsentChoicePair'], ['k01b', 'ConsentChoicePair'], ['k02', 'ConsentChoicePair'], ['k03', 'ConsentChoicePair'], ['k04', 'ConsentDocument'],
  ['k05', 'ConsentDocument'], ['k06', 'Dialog'], ['k07', 'Dialog'], ['k08', 'Dialog'], ['k09', 'Dialog'], ['k10', 'Dialog'],
  ['k11', 'Dialog'], ['k11b', 'Dialog'], ['k12', 'MarkChip'], ['k13', 'Skeleton'], ['k14', 'MomentMark'], ['k15', 'StatusMark'],
];
const CATALOGUE: Readonly<Record<BatchGroup, ReadonlyArray<readonly [string, keyof typeof V2]>>> = { f10b2: B2_CATALOGUE, f10b3: B3_CATALOGUE };
const GROUP_SCENES = { f10b2: F10B2_SCENES, f10b3: F10B3_SCENES };

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const ports = (reduceMotion: boolean, powerSave: boolean) => ({ reduceMotion: answered(reduceMotion), powerSave: answered(powerSave) });

/**
 * The width the stage lays a scene's column out at, in dp, as a device reports it through onLayout (UI-620): a Pixel 6
 * in portrait (411 dp less the two 24 dp gutters), and the same phone in landscape (914 dp less the gutters), the one
 * device class with room for a column at content.maxWidth (the -ls AVD).
 */
const PHONE = 363;
const LANDSCAPE = 866;

/** The native layout pass: every view that measures the column hears the width it was laid out at. */
async function layOut(tree: ReactTestRenderer.ReactTestRenderer, width: number) {
  const views = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.onLayout === 'function' && String(n.props.testID ?? '').endsWith('.measure'));
  await act(async () => {
    for (const v of views) v.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 0 } } });
  });
}

async function mount(id: string, p = ports(false, false), width: number | null = PHONE) {
  const facts: SceneFacts[] = [];
  const Scene = SCENES[id].Component;
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ProbeRegistry onMeasure={() => {}}>
        <SceneFactsContext.Provider value={(f) => facts.push(f)}>
          <LabMotionPortsContext.Provider value={p}>
            <Scene clock={{ t: { value: 0 } } as never} t={0} params={{ run: 'r', scene: id, clock: 'fixed', t: 0, stepMs: 0, frames: 1 }} />
          </LabMotionPortsContext.Provider>
        </SceneFactsContext.Provider>
      </ProbeRegistry>,
    );
  });
  if (width !== null) await layOut(tree, width);
  // k11b opens not busy and switches to busy after K11B_SWITCH_MS, holding READY until it has (#352, D352-3).
  if (id.includes('.k11b.')) await act(async () => { await new Promise((r) => setTimeout(r, K11B_SWITCH_MS + 50)); });
  return { tree, facts };
}
type Tree = ReactTestRenderer.ReactTestRenderer;
type Node = ReactTestRenderer.ReactTestInstance;
/** The lab's annotations, Latin in both scripts by design: a state's caption (StateLabel) and the stage's title. */
function annotation(n: Node): boolean {
  if (String(n.props.testID ?? '').endsWith('.title')) return true;
  for (let p: Node | null = n.parent; p !== null; p = p.parent) if (p.type === StateLabel) return true;
  return false;
}
const all = (tree: Tree, c: keyof typeof V2) => tree.root.findAllByType(V2[c] as React.ElementType);
async function within<T>(group: BatchGroup, item: string, script: 'latin' | 'hebrew', read: (tree: Tree) => T, width: number | null = PHONE): Promise<T> {
  const { tree } = await mount(batchSceneId(group, 'dark', item, script), ports(false, false), width);
  const out = read(tree);
  act(() => tree.unmount());
  return out;
}

describe.each(['f10b2', 'f10b3'] as const)('the %s scene group', (group) => {
  const items = BATCH_GROUPS[group];

  it('is its own group, on both faces, registered in the catalogue', () => {
    expect(SCENE_GROUP_FACES[group]).toEqual(['dark', 'light']);
    expect(SCENE_GROUPS[group]).toBe(GROUP_SCENES[group]);
  });

  it('names its items in order, each with the component it draws', () => {
    expect(items.map((i) => [i.id, i.component])).toEqual(CATALOGUE[group]);
  });

  it('has one scene per item, face and script, each in the catalogue', () => {
    const ids = ['dark', 'light'].flatMap((face) => items.flatMap((i) => BATCH_SCRIPTS.map((s) => `${group}.abyss.${face}.${i.id}.${s}`)));
    expect(Object.keys(GROUP_SCENES[group]).sort()).toEqual([...ids].sort());
    expect(ids).toHaveLength(items.length * 4);
    for (const id of ids) expect(SCENES[id]).toBe(GROUP_SCENES[group][id]);
  });

  it('reads its group, face, item and script from the id, and refuses any other id', () => {
    const item = items[1].id;
    expect(batchScene(batchSceneId(group, 'light', item, 'hebrew'))).toEqual({ group, face: 'light', item, script: 'hebrew' });
    expect(() => batchScene(`${group}.abyss.dark.z99.latin`)).toThrow(/not a lab F10 batch scene/);
    expect(() => batchScene(`f10.abyss.dark.${item}.latin`)).toThrow(/not a lab F10 batch scene/);
  });

  it.each(items.map((i) => [i.id, i.component] as const))('%s draws its component (%s) on both faces, in both scripts, in that script', async (item, component) => {
    for (const face of ['dark', 'light'] as const) {
      for (const script of BATCH_SCRIPTS) {
        const { tree } = await mount(batchSceneId(group, face, item, script));
        expect(all(tree, component).length).toBeGreaterThan(0);
        // Every v2 component that takes a script is handed the scene's, but the lab's own Latin annotations.
        const scripted = tree.root.findAll((n) => typeof n.type !== 'string' && n.props.script !== undefined && Object.values(V2).includes(n.type as never) && !annotation(n));
        for (const n of scripted) expect([String((n.type as { name?: string }).name), n.props.script]).toEqual([String((n.type as { name?: string }).name), script]);
        act(() => tree.unmount());
      }
    }
  });
});

// RA-3 of the #335 audit, carried: READY's tier is the stage's, so every body that hands the policy tier down hands that
// tier, never a literal, to every v2 component that takes one.
const TIER_ITEMS: Readonly<Record<BatchGroup, readonly string[]>> = {
  f10b2: ['m07', 'o04', 'o04b', 'o05'],
  f10b3: ['k01', 'k01b', 'k02', 'k03', 'k06', 'k07', 'k08', 'k09', 'k10', 'k11', 'k11b'],
};
const V2_TYPES = new Set<unknown>(Object.values(V2));
const tiered = (tree: Tree) => tree.root.findAll((n) => V2_TYPES.has(n.type) && 'tier' in n.props);

describe.each(['f10b2', 'f10b3'] as const)('the %s bodies and the tier', (group) => {
  it('the items whose bodies hand the tier down are exactly these', async () => {
    const found: string[] = [];
    for (const { id } of BATCH_GROUPS[group]) {
      const { tree } = await mount(batchSceneId(group, 'dark', id, 'latin'));
      if (tiered(tree).length > 0) found.push(id);
      act(() => tree.unmount());
    }
    expect(found).toEqual(TIER_ITEMS[group]);
  });

  describe.each([['full', false, false], ['low', false, true], ['still', true, false]])('at the %s tier the policy gave', (tier, reduce, saver) => {
    it.each(TIER_ITEMS[group])('%s reports it and hands it to every v2 component that takes a tier', async (item) => {
      const { tree, facts } = await mount(batchSceneId(group, 'dark', item, 'latin'), ports(reduce, saver));
      const { WINDOW_INSETS_FIXTURE } = jest.requireActual('./__fixtures__/windowInsets');
      expect(facts[facts.length - 1]).toEqual({ tier, stageTopPx: WINDOW_INSETS_FIXTURE.top * PixelRatio.get() });
      const nodes = tiered(tree);
      expect(nodes.length).toBeGreaterThan(0);
      for (const n of nodes) expect([String((n.type as { name?: string }).name), n.props.tier]).toEqual([String((n.type as { name?: string }).name), tier]);
      act(() => tree.unmount());
    });
  });
});

describe('B2: each scene draws the states UI-451 and the B2 specs list', () => {
  it('m01 CoverArt: square art, art that is not square (letterboxed), retrying and none, at 48 and 64, decorative and as an image link', async () => {
    const covers = await within('f10b2', 'm01', 'latin', (t) => all(t, 'CoverArt').map((c) => c.props));
    expect(covers.map((c) => (typeof c.cover === 'string' ? c.cover : c.cover.uri))).toEqual(expect.arrayContaining([LAB_ART.square.uri, LAB_ART.wide.uri, 'retrying', 'none']));
    expect(new Set(covers.map((c) => c.side))).toEqual(new Set([48, 64]));
    expect(covers.some((c) => c.decorative === true)).toBe(true);
    expect(covers.some((c) => typeof c.onPress === 'function')).toBe(true);
  });

  it('m02 AttributionSlot: .s and .m', async () => {
    expect(await within('f10b2', 'm02', 'latin', (t) => all(t, 'AttributionSlot').map((a) => a.props.size))).toEqual(['s', 'm']);
  });

  it('m03 LinkBack: the app label, the store label, and the probe still out (null: draws nothing)', async () => {
    const labels = await within('f10b2', 'm03', 'hebrew', (t) => all(t, 'LinkBack').map((l) => l.props.label));
    expect(labels).toEqual([B2_WORDS.hebrew.openApp, B2_WORDS.hebrew.getApp, null]);
  });

  it('m04 TrackMeta full: short, long (two-line reserve and wrap), and the title as a link', async () => {
    const metas = await within('f10b2', 'm04', 'latin', (t) => all(t, 'TrackMeta').map((m) => m.props));
    expect(metas.map((m) => m.variant)).toEqual(['full', 'full', 'full']);
    expect(metas.some((m) => typeof m.onTitlePress === 'function')).toBe(true);
    expect(Math.max(...metas.map((m) => (m.title ?? '').length))).toBeGreaterThan(60);
  });

  // D352-9 (the designer's G8 round 1 on #352): the stage does not scroll, so m04's last two states fell below the fold at
  // 2.0; they are their own item.
  it('m04b TrackMeta full: unknown (the fallback) and a title in the other script (isolated)', async () => {
    const metas = await within('f10b2', 'm04b', 'latin', (t) => all(t, 'TrackMeta').map((m) => m.props));
    expect(metas.map((m) => [m.variant, m.title === null && m.artist === null, /[֐-׿]/.test(m.title ?? '')])).toEqual([['full', true, false], ['full', false, true]]);
  });

  it('m05 TrackMeta strip: the artist, each state line, an ellipsis-length title, and unknown', async () => {
    const metas = await within('f10b2', 'm05', 'latin', (t) => all(t, 'TrackMeta').map((m) => m.props));
    const w = B2_WORDS.latin;
    expect(metas.every((m) => m.variant === 'strip')).toBe(true);
    expect(metas.map((m) => m.artist)).toEqual(expect.arrayContaining([w.artist, w.paused, w.disconnected, w.endOfSet, w.coverFailed, null]));
  });

  it('m06 TrackRow: a row, a long title, and an inert row (disconnected), each with its own LinkBack', async () => {
    const rows = await within('f10b2', 'm06', 'latin', (t) => all(t, 'TrackRow').map((r) => r.props));
    expect(rows.length).toBe(3);
    expect(rows.map((r) => r.inert === true)).toEqual([false, false, true]);
    expect(rows.every((r) => React.isValidElement(r.linkBack))).toBe(true);
  });

  it('m07 Transport: playing, paused, next restricted with its note, and previous and the toggle restricted', async () => {
    const rows = await within('f10b2', 'm07', 'latin', (t) => all(t, 'Transport').map((r) => r.props));
    expect(rows.map((r) => [r.isPlaying, r.restrictions.previous, r.restrictions.toggle, r.restrictions.next, r.restrictedNote !== null])).toEqual([
      [true, false, false, false, false], [false, false, false, false, false], [true, false, false, true, true], [false, true, true, false, true],
    ]);
  });

  it('m08 ProgressTrack: start, middle, the end, past the end (clamped), an hour-long track, and an unknown duration', async () => {
    const tracks = await within('f10b2', 'm08', 'latin', (t) => all(t, 'ProgressTrack').map((p) => [p.props.positionMs, p.props.durationMs]));
    expect(tracks).toEqual([[0, 210000], [95000, 210000], [210000, 210000], [240000, 210000], [1830000, 3725000], [42000, null]]);
  });

  it('m09 SourceTag: a short tag and one that wraps', async () => {
    const tags = await within('f10b2', 'm09', 'latin', (t) => all(t, 'SourceTag').map((s) => s.props.label));
    expect(tags).toEqual([B2_WORDS.latin.beta, B2_WORDS.latin.betaLong]);
  });

  it('m10 and m11 NowPlayingStrip: every state the spec lists (playing, paused, disconnected; end of set, cover retrying, cover failed), with the link-back probe out once', async () => {
    const w = B2_WORDS.latin;
    const a = await within('f10b2', 'm10', 'latin', (t) => all(t, 'NowPlayingStrip').map((s) => s.props));
    const b = await within('f10b2', 'm11', 'latin', (t) => all(t, 'NowPlayingStrip').map((s) => s.props));
    expect(a.map((s) => s.secondLine)).toEqual([w.artist, w.paused, w.disconnected]);
    expect(b.map((s) => s.secondLine)).toEqual([w.endOfSet, w.artist, w.coverFailed]);
    expect(b.map((s) => (typeof s.cover === 'string' ? s.cover : 'art'))).toEqual(['art', 'retrying', 'none']);
    expect([...a, ...b].filter((s) => s.linkBack.label === null)).toHaveLength(1);
  });

  it('o01 MedicalDisclaimer: both keys held (the lab tag on their slots)', async () => {
    const d = await within('f10b2', 'o01', 'latin', (t) => all(t, 'MedicalDisclaimer')[0].props);
    expect([d.copy(V2.MEDICAL_DISCLAIMER_KEY), d.copy(V2.MEDICAL_CONSULT_KEY), typeof d.labTag]).toEqual([null, null, 'string']);
  });

  // UI-455: 105/120 characters for the disclaimer and 80/90 for the consult line (Latin/Hebrew), pseudo text, never the words.
  it.each([['latin', 105, 80], ['hebrew', 120, 90]] as const)('o02 MedicalDisclaimer (%s): pseudo text at each key\'s character budget, marked as the lab\'s', async (script, disclaimer, consult) => {
    const d = await within('f10b2', 'o02', script, (t) => all(t, 'MedicalDisclaimer')[0].props);
    const a = d.copy(V2.MEDICAL_DISCLAIMER_KEY);
    const b = d.copy(V2.MEDICAL_CONSULT_KEY);
    expect([a.length, b.length]).toEqual([disclaimer, consult]);
    // UI-622 (D348-3): the cut keeps the text's start, so the lab-sample marker leads it at every budget.
    for (const s of [a, b]) expect(s).toMatch(script === 'latin' ? /^Lab sample · Pseudo text/ : /^דוגמת מעבדה · טקסט מדומה/);
  });

  it('o03 NumberText: a whole value, a fraction, no unit, a unit that wraps, and a value that is not finite (draws nothing)', async () => {
    const n = await within('f10b2', 'o03', 'latin', (t) => all(t, 'NumberText').map((x) => [x.props.value, x.props.unit ?? null, x.props.fractionDigits ?? 0]));
    expect(n).toEqual([[72, B2_WORDS.latin.unit, 0], [3.5, B2_WORDS.latin.unit, 1], [1234, null, 0], [18, B2_WORDS.latin.unitLong, 0], [Number.NaN, B2_WORDS.latin.unit, 0]]);
  });

  it('o04 EmptyState: title, body and a secondary action; an ink action; a reserved place', async () => {
    const e = await within('f10b2', 'o04', 'latin', (t) => all(t, 'EmptyState').map((x) => [x.props.title !== undefined, x.props.action?.variant ?? (x.props.action ? 'default' : null), x.props.reserved !== undefined]));
    expect(e).toEqual([[true, 'default', false], [true, 'ink', false], [true, null, true]]);
  });

  it('o04b EmptyState: the body alone (D352-9: below the fold at 2.0 in o04)', async () => {
    const e = await within('f10b2', 'o04b', 'latin', (t) => all(t, 'EmptyState').map((x) => [x.props.title !== undefined, x.props.action ?? null, x.props.body]));
    expect(e).toEqual([[false, null, B2_WORDS.latin.emptyBody]]);
  });

  it('o05 Toggle: off and on with the explanation, on and busy, and a long label alone', async () => {
    const t5 = await within('f10b2', 'o05', 'latin', (t) => all(t, 'Toggle').map((x) => [x.props.value, x.props.busy === true, x.props.description !== undefined]));
    expect(t5).toEqual([[false, false, true], [true, false, true], [true, true, true], [false, false, false]]);
  });

  it('o06 RadioGroup: none plus six options, one selected', async () => {
    const r = await within('f10b2', 'o06', 'latin', (t) => all(t, 'RadioGroup').map((x) => [x.props.options.length, x.props.value]));
    expect(r).toEqual([[7, 'opt2']]);
  });

  it('o07 ListRow: plain, a button with a leading glyph, a radio checked, and a long label that wraps beside its mark', async () => {
    const rows = await within('f10b2', 'o07', 'latin', (t) => all(t, 'ListRow').map((x) => [typeof x.props.onPress === 'function', x.props.accessibilityRole ?? null, x.props.leading !== undefined]));
    expect(rows).toEqual([[false, null, false], [true, 'button', true], [true, 'radio', true], [true, 'button', true]]);
  });
});

describe('B3: each scene draws what UI-516 and the B3 specs list', () => {
  const maxW = BASE.content.maxWidth;

  // UI-620 and UI-621 (D348-1, D348-2): the pair's columnWidth is the column the stage lays out, measured (capped at
  // content.maxWidth, the page's column, P5 §2.2), and the pair is drawn in a view of exactly that width; never a constant.
  // Side by side is drawn only where the device has a content.maxWidth column, and a scene says so where it has not.
  const pairs = (t: Tree) => all(t, 'ConsentChoicePair').map((x) => x.props);
  const pages = (t: Tree) => t.root.findAll((n) => typeof n.type === 'string' && /^f10b3\.k0[1-3]b?\.[a-z]+\.page$/.test(String(n.props.testID ?? '')))
    .map((n) => StyleSheet.flatten(n.props.style).width);
  const notes = (t: Tree) => t.root.findAllByType(StateLabel).map((l) => String(l.props.children));

  it.each(['k01', 'k01b', 'k02', 'k03'])('%s draws no pair until the stage has laid its column out (measured, never assumed)', async (item) => {
    expect(await within('f10b3', item, 'latin', (t) => pairs(t).length, null)).toBe(0);
  });

  it('k01 ConsentChoicePair stacked: short labels, and Agree forced to wrap, each at the measured column', async () => {
    const w = B3_WORDS.latin;
    const [p, widths] = await within('f10b3', 'k01', 'latin', (t) => [pairs(t), pages(t)] as const);
    expect(p.map((x) => x.columnWidth)).toEqual([PHONE, PHONE]);
    expect(widths).toEqual([PHONE, PHONE]);
    expect(p.map((x) => x.latched)).toEqual([false, false]);
    expect([p[1].agree.label.length > 40, p[1].decline.label]).toEqual([true, w.no]);
  });

  // UI-661 and D352-9 (the designer's pick): the Decline-long pair is its own item, so it is whole at every scale to 2.0.
  it('k01b ConsentChoicePair stacked: Decline forced to wrap, alone, at the measured column (UI-623)', async () => {
    const w = B3_WORDS.latin;
    const [p, widths] = await within('f10b3', 'k01b', 'latin', (t) => [pairs(t), pages(t)] as const);
    expect(p.map((x) => [x.columnWidth, x.latched, x.decline.label === w.noLong, x.agree.label])).toEqual([[PHONE, false, true, w.yes]]);
    expect(widths).toEqual([PHONE]);
  });

  it('k02 ConsentChoicePair side by side where the device has a content.maxWidth column (-ls): the pair at exactly that column', async () => {
    const [p, widths, said] = await within('f10b3', 'k02', 'latin', (t) => [pairs(t), pages(t), notes(t)] as const, LANDSCAPE);
    expect(p.map((x) => x.columnWidth)).toEqual([maxW, maxW]);
    expect(widths).toEqual([maxW, maxW]);
    expect(p[1].agree.label.length).toBeGreaterThan(40);
    expect(said.some((s) => s.includes(`side by side at content.maxWidth (${maxW} dp; this device's column ${LANDSCAPE} dp)`))).toBe(true);
  });

  it('k02 on a phone: no content.maxWidth column, so the pair stacks at the measured column, as a page draws it, and the scene says so', async () => {
    const [p, widths, said] = await within('f10b3', 'k02', 'latin', (t) => [pairs(t), pages(t), notes(t)] as const);
    expect(p.map((x) => x.columnWidth)).toEqual([PHONE, PHONE]);
    expect(widths).toEqual([PHONE, PHONE]);
    expect(said.filter((s) => s.includes(`side by side needs a content.maxWidth column (${maxW} dp); this device's is ${PHONE} dp, so the pair stacks`))).toHaveLength(2);
  });

  it('k03 ConsentChoicePair latched (stacked and side by side), and Try again in the second slot, at the measured column', async () => {
    const w = B3_WORDS.latin;
    const phone = await within('f10b3', 'k03', 'latin', (t) => [pairs(t).map((x) => [x.latched, x.columnWidth, x.agree.label]), notes(t)] as const);
    expect(phone[0]).toEqual([[true, PHONE, w.yes], [true, PHONE, w.yes], [false, PHONE, w.retry]]);
    expect(phone[1].some((s) => s.includes(`this device's is ${PHONE} dp, so the pair stacks`))).toBe(true);
    const wide = await within('f10b3', 'k03', 'latin', (t) => [pairs(t).map((x) => x.columnWidth), pages(t), notes(t)] as const, LANDSCAPE);
    expect([wide[0], wide[1]]).toEqual([[maxW, maxW, maxW], [maxW, maxW, maxW]]);
    // A stacked case on a device whose column is content.maxWidth draws side by side, as a page would, and says so.
    expect(wide[2].some((s) => s.includes(`stacked needs a column under content.maxWidth; this device's is ${LANDSCAPE} dp, so the pair is side by side`))).toBe(true);
  });

  it('the B3 scenes hold no bare column width (UI-621): no PHONE_COLUMN, no 312', () => {
    const src = fs.readFileSync(path.join(__dirname, '../f10batch/B3Scenes.tsx'), 'utf8');
    expect(src).not.toMatch(/PHONE_COLUMN|\b312\b/);
  });

  it('the pair\'s and the document\'s words are placeholders marked as lab samples, never consent copy', async () => {
    for (const script of BATCH_SCRIPTS) {
      const mark = script === 'latin' ? /lab sample/i : /דוגמת מעבדה/;
      for (const item of ['k01', 'k01b', 'k02', 'k03']) {
        const labels = await within('f10b3', item, script, (t) => all(t, 'ConsentChoicePair').flatMap((x) => [x.props.decline.label, x.props.agree.label]));
        for (const l of labels) expect([item, l, mark.test(l)]).toEqual([item, l, true]);
      }
      const blocks = await within('f10b3', 'k04', script, (t) => all(t, 'ConsentDocument')[0].props.blocks);
      expect(blocks[0].kind).toBe('heading');
      expect(blocks[0].text).toMatch(mark);
    }
  });

  it('k04 ConsentDocument with the preview marker and the ScrollCue on; k05 with neither', async () => {
    const on = await within('f10b3', 'k04', 'latin', (t) => [all(t, 'ConsentDocument')[0].props.marker !== undefined, all(t, 'PreviewMarker').length, all(t, 'ScrollCue').map((c) => c.props.visible)]);
    const off = await within('f10b3', 'k05', 'latin', (t) => [all(t, 'ConsentDocument')[0].props.marker !== undefined, all(t, 'PreviewMarker').length, all(t, 'ScrollCue').map((c) => c.props.visible)]);
    expect(on).toEqual([true, 1, [true]]);
    expect(off).toEqual([false, 0, [false]]);
  });

  it('k04 ConsentDocument holds every block kind: headings, paragraphs, and a list with a source qualifier', async () => {
    const blocks = await within('f10b3', 'k04', 'hebrew', (t) => all(t, 'ConsentDocument')[0].props.blocks);
    expect(new Set(blocks.map((b: { kind: string }) => b.kind))).toEqual(new Set(['heading', 'paragraph', 'list']));
    expect(blocks.some((b: { kind: string; items?: { qualifier?: string }[] }) => b.kind === 'list' && b.items!.some((i) => i.qualifier !== undefined))).toBe(true);
  });

  // G8-3 (P6 §G8, P9 §G8, P5 §0.4): the Dialog at 2.0 with a 260-, 330- and 340-character body; the 340 one is P9's age
  // Dialog, its lead then a second paragraph. Lengths are UTF-16 code units, one per letter in both scripts.
  it.each(BATCH_SCRIPTS)('k06 to k11 Dialog (%s): a short confirm, destructive, the 260, 330 and 340 bodies, and busy', async (script) => {
    const read = (item: string) => within('f10b3', item, script, (t) => {
      const d = all(t, 'Dialog')[0].props;
      return { visible: d.visible, destructive: d.destructive === true, busy: d.busy ?? null, lengths: d.body.map((p: string) => p.length) };
    });
    expect((await read('k06')).destructive).toBe(false);
    expect((await read('k07')).destructive).toBe(true);
    expect((await read('k08')).lengths).toEqual([260]);
    expect((await read('k09')).lengths).toEqual([330]);
    const age = await read('k10');
    expect([age.lengths.length, age.lengths.reduce((a: number, b: number) => a + b, 0)]).toEqual([2, 340]);
    expect((await read('k11')).busy).toBe(B3_WORDS[script].busy);
    for (const item of ['k06', 'k07', 'k08', 'k09', 'k10', 'k11']) expect((await read(item)).visible).toBe(true);
  });

  it('the Dialog takes the window\'s top and bottom insets (it draws under both bars)', async () => {
    const { WINDOW_INSETS_FIXTURE } = jest.requireActual('./__fixtures__/windowInsets');
    const d = await within('f10b3', 'k08', 'latin', (t) => all(t, 'Dialog')[0].props);
    expect([d.topInset, d.bottomInset]).toEqual([WINDOW_INSETS_FIXTURE.top, WINDOW_INSETS_FIXTURE.bottom]);
  });

  it('k12 MarkChip: the lab\'s placeholder mark alone and in a ListRow\'s leading slot', async () => {
    const chips = await within('f10b3', 'k12', 'latin', (t) => [all(t, 'MarkChip').map((c) => c.props.source), all(t, 'ListRow').filter((r) => r.props.leading !== undefined).length]);
    expect(chips).toEqual([[LAB_ART.mark, LAB_ART.mark], 1]);
  });

  it('k13 Skeleton: P8\'s 64 × 12 day bar, the 40 disc, the 96 × 14 and 144 × 12 bars, and a size that draws nothing', async () => {
    const s = await within('f10b3', 'k13', 'latin', (t) => all(t, 'Skeleton').map((x) => (x.props.shape === 'disc' ? `disc ${x.props.size}` : `bar ${x.props.width}x${x.props.height}`)));
    expect(s).toEqual(expect.arrayContaining(['bar 64x12', 'disc 40', 'bar 96x14', 'bar 144x12', 'bar 0x12']));
  });

  it('k14 MomentMark: 0 to 3 beads, each of the four quadrant anchors, neutral (r < 0.15), and a bead on the rim', async () => {
    const marks = await within('f10b3', 'k14', 'latin', (t) => all(t, 'MomentMark').map((m) => m.props.points as { x: number; y: number }[]));
    expect(new Set(marks.map((p) => p.length))).toEqual(new Set([0, 1, 2, 3]));
    const ones = marks.filter((p) => p.length === 1).map(([p]) => p);
    for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) expect(ones.some((p) => Math.sign(p.x) === sx && Math.sign(p.y) === sy && Math.hypot(p.x, p.y) > 0.5)).toBe(true);
    expect(ones.some((p) => Math.hypot(p.x, p.y) < 0.15)).toBe(true);
    expect(marks.flat().some((p) => Math.abs(Math.hypot(p.x, p.y) - 1) < 1e-9)).toBe(true);
  });

  it('k15 StatusMark: every kind at xs, s and m side by side, and beside a line of text', async () => {
    const m = await within('f10b3', 'k15', 'latin', (t) => all(t, 'StatusMark').map((x) => `${x.props.kind}.${x.props.size}${x.props.line ? '.line' : ''}`));
    for (const kind of ['notice', 'done', 'off', 'unavailable']) for (const size of ['xs', 's', 'm']) expect(m).toContain(`${kind}.${size}`);
    expect(m.filter((x) => x.endsWith('.line')).length).toBeGreaterThanOrEqual(4);
  });
});

describe('the lab\'s own words and images', () => {
  it.each([['B2', B2_WORDS], ['B3', B3_WORDS]] as const)('%s: both scripts carry the same keys, and each Hebrew word is Hebrew but the locked Latin labels', (_b, words) => {
    expect(Object.keys(words.hebrew).sort()).toEqual(Object.keys(words.latin).sort());
    const LOCKED = new Set(['openApp', 'getApp', 'spotify']);
    for (const [key, value] of Object.entries(words.hebrew)) if (!LOCKED.has(key)) expect([key, /[֐-׿]/.test(value)]).toEqual([key, true]);
    for (const [key, value] of Object.entries(words.latin)) expect([key, /[֐-׿]/.test(value)]).toEqual([key, false]);
  });

  it('every lab image is the PNG it says it is: its header names the width and height its source declares', () => {
    for (const [name, img] of Object.entries(LAB_ART)) {
      const png = Buffer.from(img.uri.replace(/^data:image\/png;base64,/, ''), 'base64');
      expect([name, png.subarray(1, 4).toString('latin1'), png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([name, 'PNG', img.width, img.height]);
    }
    expect(LAB_ART.wide.width / LAB_ART.wide.height).toBe(2);
  });

  it('the Spotify logos fixture has each file\'s own size, read from the PNG header (the manifest\'s 3432 × 940)', () => {
    const { spotifyLogosFixture } = jest.requireActual('./__fixtures__/spotifyLogos');
    const files = { dark: 'Spotify_Full_Logo_RGB_White.png', light: 'Spotify_Full_Logo_RGB_Black.png' } as const;
    for (const face of ['dark', 'light'] as const) {
      const png = fs.readFileSync(path.join(__dirname, `../../../../assets/brand/spotify/${files[face]}`));
      const src = spotifyLogosFixture().SPOTIFY_LOGOS[face];
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([src.width, src.height]);
    }
  });

  it('the lab module requires exactly the two manifest files, white for dark and black for light', () => {
    const src = fs.readFileSync(path.join(__dirname, '../f10batch/spotifyLogos.ts'), 'utf8');
    expect(src.match(/require\('[^']+'\)/g)).toEqual([
      "require('../../../../assets/brand/spotify/Spotify_Full_Logo_RGB_White.png')",
      "require('../../../../assets/brand/spotify/Spotify_Full_Logo_RGB_Black.png')",
    ]);
    expect(src.indexOf('dark:')).toBeLessThan(src.indexOf('light:'));
  });

  it('never reads a copy catalog, legal copy or a legal document: the words are the lab\'s own', () => {
    const dir = path.join(__dirname, '../f10batch');
    const sources = fs.readdirSync(dir).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
    expect(sources.length).toBeGreaterThan(4);
    for (const s of sources) expect(s).not.toMatch(/i18n\/catalog|legal\/legalCopy|legal\/documents|consentText|from '\.\.\/\.\.\/\.\.\/(?:auth|health|legal)\//);
  });
});
