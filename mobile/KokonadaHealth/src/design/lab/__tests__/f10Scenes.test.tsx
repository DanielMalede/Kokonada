import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { PixelRatio } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as V2 from '../../v2/components';
import { F10_ITEMS, F10_PRE_334, F10_SCRIPTS, f10Scene, f10SceneId, type F10Item } from '../f10/f10Ids';
import { ProbeRegistry } from '../probe/Probe';
import { SCENE_GROUPS, SCENE_GROUP_FACES, SCENES } from '../scenes';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../scenes/FieldScene';
import { F10_SCENES } from '../sceneGroups/f10';
// SCENES reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load: the setup stub lacks it (__fixtures__/skiaHeadless.ts).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());
// Jest's asset stub has no intrinsic size; the F10 H14 scene draws the Google images through this module (f10/googleImages.ts).
jest.mock('../f10/googleImages', () => require('./__fixtures__/googleImages').googleImagesFixture());
// The native insets provider never reports under Jest: a pass-through provider and a fixed top inset (UI-522).
jest.mock('../f10/stageInsets', () => require('./__fixtures__/stageInsets').stageInsetsFixture());

// The G8 lab scenes for the F10 B1 components (the designer's capture plan of 2026-12-01, §7): one scene per component,
// C01 to C12 (the controls) and H01 to H15 (the chrome and legal parts), each `f10.abyss.<face>.<item>.<script>`. Each
// scene draws its component through its public props only, with the lab's own words (never a catalog's), at the tier
// the motion policy gives on the device's settings, which it reports for READY, as the field's policy scenes do.

const CATALOGUE: ReadonlyArray<readonly [string, keyof typeof V2]> = [
  ['c01', 'Icon'], ['c02', 'Button'], ['c03', 'IconButton'], ['c04', 'Text'], ['c05', 'Heading'], ['c06', 'Link'],
  ['c07', 'TextField'], ['c08', 'Checkbox'], ['c09', 'ReservedSlot'], ['c10', 'ProgressText'], ['c11', 'Announcer'],
  ['c12', 'ScreenFrame'],
  ['h01', 'NavBar'], ['h02', 'NavItem'], ['h03', 'TopBar'], ['h04', 'Avatar'], ['h05', 'ConnectionBanner'], ['h06', 'StatusMark'],
  ['h07', 'ErrorState'], ['h08', 'LegalLinks'], ['h09', 'VoiceText'], ['h10', 'AiDisclosure'], ['h11', 'PagerDots'],
  ['h12', 'Sheet'], ['h13', 'EmotionListSheet'], ['h14', 'GoogleSignInButton'], ['h15', 'AppleSignInSlot'],
  // D335-2 (the designer's G8 round 1 of #345): H13's four-item state, its own scene (two sheets cannot both be up).
  ['h16', 'EmotionListSheet'],
];

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const ports = (reduceMotion: boolean, powerSave: boolean) => ({ reduceMotion: answered(reduceMotion), powerSave: answered(powerSave) });

async function mount(id: string, p = ports(false, false)) {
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
  return { tree, facts };
}

describe('the F10 scene group', () => {
  it('is its own group, on both faces', () => {
    expect(SCENE_GROUP_FACES.f10).toEqual(['dark', 'light']);
    expect(SCENE_GROUPS.f10).toBe(F10_SCENES);
  });

  it('names the 28 items of the capture plan, in order, each with the component it draws', () => {
    expect(F10_ITEMS.map((i) => [i.id, i.component])).toEqual(CATALOGUE);
  });

  it('has one scene per item, face and script: 112 ids, each in the catalogue', () => {
    const ids = ['dark', 'light'].flatMap((face) => F10_ITEMS.flatMap((i) => F10_SCRIPTS.map((s) => `f10.abyss.${face}.${i.id}.${s}`)));
    expect(Object.keys(F10_SCENES).sort()).toEqual([...ids].sort());
    expect(ids).toHaveLength(112);
    for (const id of ids) expect(SCENES[id]).toBe(F10_SCENES[id]);
  });

  it('mounts every F10 scene under the stage-insets provider, which reads the window insets (UI-522)', async () => {
    const { StageInsetsProvider } = jest.requireMock('../f10/stageInsets');
    for (const id of [f10SceneId('dark', 'c01', 'latin'), f10SceneId('light', 'h13', 'hebrew')]) {
      const { tree } = await mount(id);
      expect(tree.root.findAllByType(StageInsetsProvider)).toHaveLength(1);
      act(() => tree.unmount());
    }
  });

  it('reads its face, item and script from the id, and refuses any other id', () => {
    expect(f10Scene(f10SceneId('light', 'h05', 'hebrew'))).toEqual({ face: 'light', item: 'h05', script: 'hebrew' });
    expect(() => f10Scene('f10.abyss.dark.h99.latin')).toThrow(/not a lab F10 scene/);
    expect(() => f10Scene('parts.abyss.dark.notice.latin')).toThrow(/not a lab F10 scene/);
  });

  // #334 (the designer's rulings of 2026-12-01) has landed (21a2a39) and the scenes draw its states (UI-482), so no item is
  // pre-#334 any more: every capture from this lab is current.
  it('marks no item pre-#334: the scenes draw #334\'s states (UI-482)', () => {
    expect(F10_PRE_334).toEqual([]);
  });

  describe('#334\'s states (UI-482) and the designer\'s review of #335 (D335-1, D335-3, D335-4)', () => {
    const he = /[֐-׿]/;
    const byType = (tree: ReactTestRenderer.ReactTestRenderer, t: React.ElementType) => tree.root.findAllByType(t);

    it('C02 draws the text Button at both heights, 48 (target) and 56 (cta), in both scripts', async () => {
      for (const script of F10_SCRIPTS) {
        const { tree } = await mount(f10SceneId('dark', 'c02', script));
        const text = byType(tree, V2.Button).filter((b) => b.props.variant === 'text');
        expect(text.map((b) => b.props.height ?? 'target').sort()).toEqual(['cta', 'target', 'target']);
        act(() => tree.unmount());
      }
    });

    it('C02 draws a text Button centred in its column as well as at the start (UI-new3)', async () => {
      const { tree } = await mount(f10SceneId('dark', 'c02', 'latin'));
      const text = byType(tree, V2.Button).filter((b) => b.props.variant === 'text');
      expect(text.map((b) => b.props.align ?? 'start').sort()).toEqual(['center', 'start', 'start']);
      act(() => tree.unmount());
    });

    it("C12, H12, H13 and H16 pass the stage's bottom inset to the component (UI-new5)", async () => {
      const { STAGE_BOTTOM_FIXTURE } = jest.requireActual('./__fixtures__/stageInsets');
      const c12 = await mount(f10SceneId('dark', 'c12', 'latin'));
      expect(byType(c12.tree, V2.ScreenFrame)[0].props.insets).toEqual({ top: 0, bottom: STAGE_BOTTOM_FIXTURE });
      act(() => c12.tree.unmount());
      const h12 = await mount(f10SceneId('dark', 'h12', 'latin'));
      expect(byType(h12.tree, V2.Sheet)[0].props.bottomInset).toBe(STAGE_BOTTOM_FIXTURE);
      act(() => h12.tree.unmount());
      for (const item of ['h13', 'h16'] as const) {
        const { tree } = await mount(f10SceneId('dark', item, 'latin'));
        expect(byType(tree, V2.EmotionListSheet)[0].props.bottomInset).toBe(STAGE_BOTTOM_FIXTURE);
        act(() => tree.unmount());
      }
    });

    it("H16 is H13's four-item state (D335-2): four neutral rows, titled as H13's", async () => {
      for (const script of F10_SCRIPTS) {
        const { tree } = await mount(f10SceneId('dark', 'h16', script));
        const labels: string[] = byType(tree, V2.EmotionListSheet)[0].props.items.map((i: { label: string }) => i.label);
        expect(labels).toHaveLength(4);
        expect(labels.every((l) => /^(Sample row|שורה לדוגמה) [1-4]$/.test(l))).toBe(true);
        const title = tree.root.find((n) => typeof n.type === 'string' && n.props.testID === 'f10.h16.title');
        expect(String(title.props.children)).toMatch(/^H13 · EmotionListSheet · 4 items \(D335-2\)$/);
        act(() => tree.unmount());
      }
    });

    // RA-9 (#345's delta audit at f3b3705): the emulator proof taps H05's Try-again 5 dp above its bottom edge, so a press
    // must be seen: the lab logs it on a line the harness never reads as a lab line.
    it('H05 logs a press of its Try-again as "F10_PRESS h05.retry"', async () => {
      const log = jest.spyOn(console, 'log').mockImplementation(() => {});
      const { tree } = await mount(f10SceneId('dark', 'h05', 'latin'));
      const retry = tree.root.find((n) => typeof n.type !== 'string' && n.props.testID === 'connectionBanner.retry' && typeof n.props.onPress === 'function');
      act(() => retry.props.onPress());
      expect(log.mock.calls.map((c) => c[0])).toContain('F10_PRESS h05.retry');
      log.mockRestore();
      act(() => tree.unmount());
    });

    it('C09 draws held copy with pseudo-text over it, and a lab-off slot that takes no space (D335-3)', async () => {
      const { tree } = await mount(f10SceneId('dark', 'c09', 'latin'));
      const held = byType(tree, V2.ReservedSlot).filter((n) => n.props.kind === 'heldCopy');
      expect(held.map((n) => [n.props.lines, n.props.lines2x])).toEqual([[3, 6], [4, 8]]);
      expect(tree.root.findAll((n) => n.props.testID === 'f10.c09.pseudo').length).toBeGreaterThan(0);
      const off = tree.root.findAllByType(V2.LabModeProvider).filter((n) => n.props.value === false);
      expect(off).toHaveLength(1);
      expect(off[0].findAllByType(V2.ReservedSlot).map((n) => n.props.testID)).toEqual(['f10.c09.labOff']);
      act(() => tree.unmount());
    });

    it('C10 draws ProgressText delayed and inline, and outlines the reserved line', async () => {
      const { tree } = await mount(f10SceneId('dark', 'c10', 'latin'));
      expect(byType(tree, V2.ProgressText).map((n) => Boolean(n.props.inline))).toEqual([false, false, true]);
      expect(tree.root.findAll((n) => n.props.testID === 'f10.c10.reserved').length).toBeGreaterThan(0);
      act(() => tree.unmount());
    });

    it('H06 draws every StatusMark kind, and a standalone s secondary mark (D335-3)', async () => {
      const { tree } = await mount(f10SceneId('dark', 'h06', 'latin'));
      const marks = byType(tree, V2.StatusMark);
      expect([...new Set(marks.map((m) => m.props.kind))].sort()).toEqual(['done', 'notice', 'off', 'unavailable']);
      expect(marks.some((m) => m.props.size === 's' && (m.props.tone ?? 'secondary') === 'secondary' && m.props.line === undefined)).toBe(true);
      act(() => tree.unmount());
    });

    it('H13 labels its rows with neutral placeholders, never affect words, with one long entry (D335-1)', async () => {
      const expected = {
        latin: (i: number) => `Sample row ${i}`,
        hebrew: (i: number) => `שורה לדוגמה ${i}`,
      };
      for (const script of F10_SCRIPTS) {
        const { tree } = await mount(f10SceneId('dark', 'h13', script));
        const labels: string[] = byType(tree, V2.EmotionListSheet)[0].props.items.map((i: { label: string }) => i.label);
        expect(labels).toHaveLength(8);
        labels.forEach((l, i) => expect(l.startsWith(expected[script](i + 1))).toBe(true));
        expect(labels.filter((l) => l.length > 40)).toHaveLength(1);
        expect(labels.join(' ')).not.toMatch(/Calm|Tense|Bright|Low|Restless|Steady|Warm|Heavy|רגוע|מתוח|מואר|נמוך|חסר מנוחה|יציב|חם|כבד/);
        act(() => tree.unmount());
      }
    });

    it('H14 names the Google button in the scene\'s script: a Hebrew sample label in Hebrew (D335-4)', async () => {
      for (const script of F10_SCRIPTS) {
        const { tree } = await mount(f10SceneId('dark', 'h14', script));
        const labels = byType(tree, V2.GoogleSignInButton).map((b) => b.props.label as string);
        expect(labels.length).toBeGreaterThan(0);
        for (const l of labels) expect(he.test(l)).toBe(script === 'hebrew');
        act(() => tree.unmount());
      }
    });
  });

  it.each(F10_ITEMS.map((i) => [i.id, i.component] as const))('%s draws its component (%s) in both scripts', async (item, component) => {
    for (const script of F10_SCRIPTS) {
      const { tree } = await mount(f10SceneId('dark', item, script));
      expect(tree.root.findAllByType(V2[component] as React.ElementType).length).toBeGreaterThan(0);
      act(() => tree.unmount());
    }
  });

  // RA-3 (the #335 audit at 958c8fb): every body that hands the policy tier down hands that tier, never a literal, to every
  // v2 component that takes one; READY's tier is F10Stage's, so only this pin keeps a -lm or -db shot from drawing at full.
  const TIER_ITEMS = ['c02', 'c08', 'c10', 'c12', 'h01', 'h02', 'h03', 'h04', 'h05', 'h07', 'h11', 'h12', 'h13', 'h16'];
  const V2_TYPES = new Set<unknown>(Object.values(V2));
  const tiered = (tree: ReactTestRenderer.ReactTestRenderer) => tree.root.findAll((n) => V2_TYPES.has(n.type) && 'tier' in n.props);

  it('the items whose bodies hand the tier down are exactly these', async () => {
    const found: string[] = [];
    for (const { id } of F10_ITEMS) {
      const { tree } = await mount(f10SceneId('dark', id, 'latin'));
      if (tiered(tree).length > 0) found.push(id);
      act(() => tree.unmount());
    }
    expect(found).toEqual(TIER_ITEMS);
  });

  describe.each([
    ['full', false, false],
    ['low', false, true],
    ['still', true, false],
  ])('at the %s tier the policy gave', (tier, reduce, saver) => {
    it.each(TIER_ITEMS)('%s reports it and hands it to every v2 component that takes a tier', async (item) => {
      const { tree, facts } = await mount(f10SceneId('dark', item as F10Item, 'latin'), ports(reduce, saver));
      expect(facts[facts.length - 1]).toEqual({ tier, stageTopPx: jest.requireActual('./__fixtures__/stageInsets').STAGE_TOP_FIXTURE * PixelRatio.get() });
      const nodes = tiered(tree);
      expect(nodes.length).toBeGreaterThan(0);
      for (const n of nodes) expect([String((n.type as { name?: string }).name), n.props.tier]).toEqual([String((n.type as { name?: string }).name), tier]);
      act(() => tree.unmount());
    });
  });

  // The first G8 capture (686c17a) showed C01 drawing its m · primary row twice: once in the sizes, once in the tones.
  it('C01 draws each glyph once per size (primary) and once per other tone (m): no row twice', async () => {
    const { tree } = await mount(f10SceneId('dark', 'c01', 'latin'));
    const rows = tree.root.findAllByType(V2.Icon).map((i) => `${i.props.size ?? 'm'}.${i.props.tone ?? 'primary'}.${i.props.name}`);
    expect(rows).toHaveLength(8 * 5);
    expect(new Set(rows).size).toBe(rows.length);
    act(() => tree.unmount());
  });

  it('turns the lab mode on, so a reserved place draws its outline (C09)', async () => {
    const { tree } = await mount(f10SceneId('dark', 'c09', 'latin'));
    const places = tree.root.findAllByType(V2.ReservedSlot).filter((n) => n.props.kind === 'reservedPlace');
    expect(places.length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => typeof n.type === 'string' && String(n.props.testID ?? '').startsWith('f10.c09.place')).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it('draws Hebrew words in a Hebrew scene and Latin words in a Latin one, from the lab\'s own words', async () => {
    const he = await mount(f10SceneId('dark', 'c02', 'hebrew'));
    expect(he.tree.root.findAllByType(V2.Button).every((b) => /[֐-׿]/.test(b.props.label) && b.props.script === 'hebrew')).toBe(true);
    act(() => he.tree.unmount());
    const en = await mount(f10SceneId('dark', 'c02', 'latin'));
    expect(en.tree.root.findAllByType(V2.Button).every((b) => !/[֐-׿]/.test(b.props.label) && b.props.script === 'latin')).toBe(true);
    act(() => en.tree.unmount());
  });

  it('the Google images fixture has each 1x file\'s own intrinsic size, read from the PNG header', () => {
    const { googleImagesFixture } = jest.requireActual('./__fixtures__/googleImages');
    for (const face of ['light', 'dark'] as const) {
      const png = fs.readFileSync(path.join(__dirname, `../../../../assets/brand/google/google_signin_pill_${face}.png`));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([googleImagesFixture().GOOGLE_IMAGES[face].width, googleImagesFixture().GOOGLE_IMAGES[face].height]);
    }
  });

  it('never reads a copy catalog or a legal document: the words are the lab\'s own (no catalog or legal copy import)', () => {
    const dir = path.join(__dirname, '../f10');
    const sources = fs.readdirSync(dir).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
    expect(sources.length).toBeGreaterThan(2);
    for (const s of sources) expect(s).not.toMatch(/i18n\/catalog|legal\/legalCopy|legal\/documents|from '\.\.\/\.\.\/\.\.\/(?:auth|health)\//);
  });
});
