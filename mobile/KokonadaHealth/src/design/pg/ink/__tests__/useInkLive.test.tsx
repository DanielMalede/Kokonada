// The scene's one clock, played frame by frame on a stateful Reanimated stand-in: the glide and the colour change follow the
// prototype's step with no React render, a tap blooms from where it fell, the genesis runs and lets go, a resting screen draws
// 30 times a second, and reduced motion runs no frame at all.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { bodyPalette, moodPalette, neutralPalette } from '../../color/mood';
import type { MoodTarget } from '../../color/moodField';
import { inkOpacity } from '../inkModel';
import { inkSignals, inkTapBloom, useInkCover, useInkGenesis } from '../inkSignals';
import { genesisAt } from '../liveMotion';
import { breathScale } from '../pebbleModel';
import { moodRgb9, rgb9 } from '../moodLive';
import { useInkLive, type InkLive, type InkLiveArgs } from '../useInkLive';

jest.mock('react-native-reanimated', () => require('./__fixtures__/reanimatedFake'));
const reanimated = require('react-native-reanimated') as { __frame(dtMs: number): void; __reset(): void };

const HZ60 = 1000 / 60;
const NOTHING: MoodTarget = { v: 0, a: 0, rec: 0.65, body: null, bodySource: false, colour: false };
const TAPPED: MoodTarget = { v: 0.35, a: -0.6, rec: 0.65, body: null, bodySource: false, colour: true };
const base: InkLiveArgs = { theme: 'night', place: { x: 195, y: 400, r: 124, ink: 1 }, mood: NOTHING, palette: neutralPalette('night'), mk: 0, opacity: 0.5, fieldOn: true, animate: true, blooms: true, plateR: 118 };

function mount(over: Partial<InkLiveArgs> = {}) {
  let live!: InkLive;
  let renders = 0;
  const Probe = (args: InkLiveArgs) => { renders += 1; live = useInkLive(args); return null; };
  let args = { ...base, ...over };
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Probe {...args} />); });
  reanimated.__frame(HZ60); // the first frame has no previous time
  return {
    live,
    renders: () => renders,
    set(next: Partial<InkLiveArgs>) { args = { ...args, ...next }; act(() => tree.update(<Probe {...args} />)); },
    play(seconds: number) { for (let i = 0; i < Math.round(seconds * 60); i++) reanimated.__frame(HZ60); },
  };
}
const writes = (s: unknown) => { let n = 0; (s as { __listeners: Set<() => void> }).__listeners.add(() => { n += 1; }); return () => n; };

beforeEach(() => inkSignals.reset());
afterEach(() => reanimated.__reset());

describe('the glide', () => {
  it('closes 1 - exp(-5t) of the way with no React render, and arrives (prototype:390)', () => {
    const s = mount();
    s.set({ place: { x: 195, y: 212, r: 64, ink: 0.85 } });
    const renders = s.renders();
    s.play(0.2);
    expect(s.live.place.value.y).toBeCloseTo(212 + 188 * Math.exp(-1), 1);
    expect(s.live.place.value.r).toBeCloseTo(64 + 60 * Math.exp(-1), 1);
    s.play(3);
    expect(s.live.place.value).toEqual({ x: 195, y: 212, r: 64, ink: 0.85 });
    expect(s.renders()).toBe(renders);
  });
  it('moves on every display frame while it travels', () => {
    const s = mount();
    s.set({ place: { x: 195, y: 212, r: 64, ink: 1 } });
    const n = writes(s.live.place);
    s.play(0.5);
    expect(n()).toBe(30);
  });
});

describe('the colour', () => {
  it('a tap turns the neutral ink into the mood: mk closes at 0.9 a second (the contract\'s 1.1 s) and the palette ends at the tap\'s own', () => {
    const s = mount();
    expect(s.live.look.value).toEqual({ rgb: rgb9(neutralPalette('night')), mk: 0 });
    s.set({ mood: TAPPED });
    s.play(1.1);
    expect(s.live.look.value.mk).toBeCloseTo(1 - Math.exp(-1), 1);
    s.play(10);
    expect(s.live.look.value).toEqual({ rgb: rgb9(moodPalette(0.35, -0.6, 0.65, 'night')), mk: 1 });
    expect(s.live.opacity.value).toBeCloseTo(inkOpacity({ theme: 'night', mk: 1, fieldOn: true, ink: 1 }), 9);
  });
  it.each([true, false])('the living background turned off draws the field at .55 of its strength (prototype:400), motion %s', (animate) => {
    const s = mount({ animate });
    s.set({ fieldOn: false });
    s.play(0.1);
    expect(s.live.opacity.value).toBeCloseTo(0.55 * 0.55, 9);
    s.set({ fieldOn: true });
    s.play(0.1);
    expect(s.live.opacity.value).toBeCloseTo(0.55, 9);
  });
  it('a new body word on a settled screen repaints it, and so does the day', () => {
    const body = { ...NOTHING, body: 'quiet' as const, bodySource: true, colour: true };
    const s = mount({ mood: body });
    s.set({ mood: { ...body, body: 'active' } });
    s.play(0.1);
    expect(s.live.look.value.rgb).toEqual(rgb9(bodyPalette('active', 'night')));
    s.set({ theme: 'day' });
    s.play(0.1);
    expect(s.live.look.value.rgb).toEqual(rgb9(bodyPalette('active', 'day')));
  });
  it('without a mood the caller\'s palette is drawn as it comes', () => {
    const s = mount({ mood: null });
    s.set({ palette: bodyPalette('quiet', 'night'), mk: 0.4, opacity: 0.61 });
    expect(s.live.look.value).toEqual({ rgb: rgb9(bodyPalette('quiet', 'night')), mk: 0.4 });
    expect(s.live.opacity.value).toBe(0.61);
  });
});

describe('the tap bloom', () => {
  it('starts where the tap fell, in the palette of the taps together, and is gone after 6 s', () => {
    const s = mount();
    act(() => inkTapBloom({ x: 0.5, y: -0.5 }, [{ x: 0.1, y: 0.1 }]));
    s.play(0.1);
    const [b] = s.live.blooms.value;
    expect(b).toMatchObject({ x: 195 + 59, y: 400 + 59, rgb: moodRgb9(0.3, -0.2, 0.65, false) });
    expect(s.live.t.value - b.t0).toBeCloseTo(0.1, 1);
    s.play(6.2);
    expect(s.live.blooms.value).toEqual([]);
  });
  it('keeps the last three', () => {
    const s = mount();
    for (let i = 0; i < 5; i++) { act(() => inkTapBloom({ x: i / 10, y: 0 }, [])); s.play(0.1); }
    expect(s.live.blooms.value.map((b) => Math.round((b.x - 195) / 11.8))).toEqual([2, 3, 4]);
  });
  it('a tap outside the plate, and any tap in battery saver, does not bloom', () => {
    const s = mount();
    act(() => inkTapBloom({ x: 0.9, y: 0.9 }, []));
    s.set({ blooms: false });
    act(() => inkTapBloom({ x: 0.1, y: 0.1 }, []));
    s.play(0.2);
    expect(s.live.blooms.value).toEqual([]);
  });
});

describe('the genesis', () => {
  const Genesis = ({ running }: { running: boolean }) => { useInkGenesis(running); return null; };
  it('runs from the moment it is asked for and holds its end; when it is over the pebble settles back', () => {
    const s = mount();
    let g!: renderer.ReactTestRenderer;
    act(() => { g = renderer.create(<Genesis running />); });
    s.play(1);
    expect(s.live.genesis.value.grow).toBeCloseTo(genesisAt(1).grow, 2);
    expect(s.live.genesis.value.ringAlpha).toBeCloseTo(genesisAt(1).ringAlpha, 1);
    s.play(4);
    expect(s.live.genesis.value.grow).toBeCloseTo(1.1, 9);
    expect(s.live.genesis.value.ringAlpha).toBe(0);
    act(() => g.update(<Genesis running={false} />));
    s.play(0.05);
    expect(s.live.genesis.value.grow).toBeGreaterThan(1.05); // no jump
    s.play(3);
    expect(s.live.genesis.value).toEqual({ grow: 1, glow: 1, ringOut: 0, ringAlpha: 0 });
    act(() => g.update(<Genesis running />)); // "try again" runs it afresh
    s.play(0.2);
    expect(s.live.genesis.value.ringAlpha).toBeGreaterThan(0.3);
  });
});

describe('what a resting screen costs', () => {
  it('one number, 30 times a second: nothing else is written', () => {
    const s = mount({ mood: TAPPED });
    const t = writes(s.live.t);
    const others = [s.live.place, s.live.look, s.live.opacity, s.live.genesis, s.live.blooms].map(writes);
    s.play(2);
    expect(t()).toBe(60);
    expect(others.map((n) => n())).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('battery saver (UI-1068)', () => {
  it('a resting screen is written 15 times a second, and its clock still keeps real time, so the breath is as slow as ever', () => {
    const s = mount({ saver: true, blooms: false });
    const t = writes(s.live.t);
    const from = s.live.t.value;
    s.play(2);
    expect(t()).toBeGreaterThan(0);
    expect(t()).toBeLessThanOrEqual(30);
    expect(s.live.t.value - from).toBeCloseTo(2, 1);
    expect(breathScale(s.live.t.value)).toBeCloseTo(breathScale(from + 2), 3);
  });
  it('a glide is as smooth as without it', () => {
    const s = mount({ saver: true, blooms: false });
    s.set({ place: { x: 195, y: 212, r: 64, ink: 1 } });
    const n = writes(s.live.place);
    s.play(0.5);
    expect(n()).toBe(30);
  });
  it('turned on over a resting screen it slows it, and turned off it lets it go', () => {
    const s = mount();
    const t = writes(s.live.t);
    s.set({ saver: true });
    s.play(2);
    expect(t()).toBeLessThanOrEqual(31);
    s.set({ saver: false });
    const before = t();
    s.play(2);
    expect(t() - before).toBeGreaterThanOrEqual(59);
  });
});

describe('where nothing is drawn, nothing is written (UI-1069)', () => {
  const SCREEN = 844;
  /** A layer that hides the scene from the bottom edge up to this height. */
  const Covered = ({ to }: { to: number }) => { useInkCover(to); return null; };
  const everything = (live: InkLive) => [live.t, live.ink, live.place, live.look, live.opacity, live.genesis, live.blooms].map(writes);
  const sum = (all: Array<() => number>) => all.reduce((n, w) => n + w(), 0);

  it('no pebble and the living background off: not one write in 2 s; a pebble that comes back wakes the clock', () => {
    const s = mount({ place: { x: 195, y: 400, r: 0, ink: 1 }, fieldOn: false });
    const all = everything(s.live);
    s.play(2);
    expect(sum(all)).toBe(0);
    s.set({ place: { x: 195, y: 400, r: 124, ink: 1 } });
    s.play(3);
    expect(s.live.place.value.r).toBe(124);
    const t = writes(s.live.t);
    s.play(2);
    expect(t()).toBe(60);
  });
  it('no pebble and the living background on: the field alone is drawn, 30 times a second', () => {
    const s = mount({ place: { x: 195, y: 400, r: 0, ink: 1 } });
    s.live.speed.value = 1.05;
    const [t, ink] = [writes(s.live.t), writes(s.live.ink)];
    s.play(2);
    expect(t()).toBe(0);
    expect(ink()).toBe(60);
  });
  // The prototype keeps drawing behind every sheet, and the strip above one of 86% shows it (the owner's rule: the prototype's level, motion included).
  it('above a sheet that leaves a strip the scene goes on at its resting 30 a second, and neither opening nor closing it makes a leap', () => {
    const s = mount({ height: SCREEN });
    s.live.speed.value = 1.05;
    const [t, ink] = [writes(s.live.t), writes(s.live.ink)];
    const steps: number[] = [];
    let last = s.live.t.value;
    (s.live.t as unknown as { __listeners: Set<() => void> }).__listeners.add(() => { steps.push(s.live.t.value - last); last = s.live.t.value; });
    let sheet!: renderer.ReactTestRenderer;
    act(() => { sheet = renderer.create(<Covered to={SCREEN * 0.86} />); });
    s.play(3);
    act(() => sheet.update(<Covered to={0} />));
    s.play(1);
    expect([t(), ink()]).toEqual([120, 120]);
    for (const step of steps) expect(step).toBeCloseTo(1 / 30, 3);
  });
  it('under a sheet over the whole screen it stands once the sheet is up, and goes on from there when the sheet leaves', () => {
    const s = mount({ height: SCREEN });
    s.live.speed.value = 1.05;
    let sheet!: renderer.ReactTestRenderer;
    act(() => { sheet = renderer.create(<Covered to={SCREEN} />); });
    const rising = s.live.t.value;
    s.play(0.2);
    expect(s.live.t.value).toBeGreaterThan(rising); // the sheet is still on its way up
    s.play(1);
    const all = everything(s.live);
    const [t, ink] = [s.live.t.value, s.live.ink.value];
    s.play(5);
    expect(sum(all)).toBe(0);
    act(() => sheet.update(<Covered to={0} />));
    s.play(0.1);
    expect(s.live.t.value - t).toBeGreaterThan(0);
    expect(s.live.t.value - t).toBeLessThan(0.15); // no leap over the five seconds
    expect(s.live.ink.value - ink).toBeLessThan(0.2);
  });
  it('a change under the sheet still reaches its end (a legal sheet turns the field neutral), and then it stands', () => {
    const s = mount({ mood: TAPPED, height: SCREEN });
    act(() => { renderer.create(<Covered to={SCREEN} />); });
    s.play(1);
    s.set({ mood: NOTHING, place: { x: 195, y: 212, r: 64, ink: 0.85 } });
    s.play(15);
    expect(s.live.look.value.mk).toBe(0);
    expect(s.live.place.value).toEqual({ x: 195, y: 212, r: 64, ink: 0.85 });
    const all = everything(s.live);
    s.play(2);
    expect(sum(all)).toBe(0);
  });
});

describe('reduced motion', () => {
  it('runs no frame: a change is at its end at once, a tap does not bloom, a genesis is only its last size', () => {
    const s = mount({ animate: false, blooms: false });
    s.set({ place: { x: 195, y: 212, r: 64, ink: 0.85 }, mood: TAPPED });
    expect(s.live.place.value).toEqual({ x: 195, y: 212, r: 64, ink: 0.85 });
    expect(s.live.look.value).toEqual({ rgb: rgb9(moodPalette(0.35, -0.6, 0.65, 'night')), mk: 1 });
    const Genesis = () => { useInkGenesis(true); return null; };
    act(() => { renderer.create(<Genesis />); });
    act(() => inkTapBloom({ x: 0, y: 0 }, []));
    s.play(2);
    expect(s.live.t.value).toBe(0);
    expect(s.live.genesis.value).toMatchObject({ grow: 1.1, glow: 1, ringAlpha: 0 });
    expect(s.live.blooms.value).toEqual([]);
  });
});
