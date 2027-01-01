// F-15 (phone, 30 Dec): behind every sheet, dialog and toast the page stood sharp. The frosted picture was made and never drawn: the panel
// was placed against the pictured view, which holds no overlay, and Fabric refuses that. Here the real surface stands under the real
// layers, and every view answers as Fabric does: from the layout alone (no transform), and only against a view it lies in.
import React from 'react';
import { Text, View } from 'react-native';
import { act } from 'react-test-renderer';
import { byTestId, flat, mount, opacityOf, rerender, type Mounted } from '../../__tests__/__fixtures__/render';
import { DialogCard, LayerExitHost, LayerExitProvider, LayerSetOff, RisingSheet, Scrim } from '../../components/layers';
import { Toast } from '../../components/Toast';
import { SystemInsetsContext } from '../../../v2/insets/systemInsets';
import { ScreenSurface } from '../../surface/ScreenSurface';
import { FROST_CEILING_MS } from '../frostFirst';
import { GlassPanel } from '../GlassPanel';
import { liesIn, surfaceWith } from './__fixtures__/fabric';

jest.mock('@shopify/react-native-skia', () => ({ ...require('../../__tests__/__fixtures__/skiaMock').skiaMock(), makeImageFromView: () => Promise.resolve({ dispose: () => undefined }) }));
jest.mock('../frost', () => ({ ...jest.requireActual('../frost'), makeFrost: () => ({ uri: 'data:image/png;base64,AAAA', width: 390, height: 844, cols: 1, rows: 1, pixels: new Uint8Array([0, 0, 0, 255]) }) }));

type Rect = readonly [number, number, number, number];
type Native = { measureLayout: jest.Mock; measureInWindow: jest.Mock };
const native = View.prototype as unknown as Native;
/** Where each view rests on the surface, and how far a transform (a sheet still rising) has it from there. */
let rests: Record<string, Rect> = {};
let moving = 0;
let refuses = false;
let said: jest.SpyInstance;

const LAYERS: [string, string, Rect, () => React.ReactElement][] = [
  ['sheet', 's.panel', [0, 516, 390, 328], () => <LayerSetOff><Scrim /><RisingSheet testID="s" onPull={() => undefined}><Text>א</Text></RisingSheet></LayerSetOff>],
  ['dialog', 'd', [22, 240, 346, 300], () => <DialogCard testID="d"><Text>א</Text></DialogCard>],
  ['toast', 'toast-panel', [120, 636, 150, 42], () => <Toast text="נשמר" place={{ bottom: 166 }} />],
];
const insets = (keyboard: number) => ({ top: 0, bottom: 0, start: 0, end: 0, keyboard });
const on = (layer: React.ReactElement | null, keyboard = 0) => (
  <SystemInsetsContext.Provider value={insets(keyboard)}><LayerExitProvider><ScreenSurface screen="session" overlays={<>{layer}<LayerExitHost /></>}><Text>page</Text></ScreenSurface></LayerExitProvider></SystemInsetsContext.Provider>
);
const BORDER = 1;
const offsetsOf = ([x, y, w, h]: Rect) => ({ left: -(x + BORDER), top: -(y + BORDER), right: -(390 - x - w + BORDER), bottom: -(844 - y - h + BORDER) });
const has = (m: Mounted, id: string) => m.root.findAll((n) => n.props?.testID === id && typeof n.type === 'string').length > 0;
const lines = () => said.mock.calls.map((c) => String(c[0])).filter((l) => l.startsWith('[koko-frost]'));

describe('the frost on the real surface', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
    [rests, moving, refuses] = [{}, 0, false];
    said = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    native.measureLayout.mockImplementation(function answer(this: { props: { testID?: string } }, rel: unknown, ok: (...box: number[]) => void, fail: () => void) {
      const at = rests[this.props.testID ?? ''];
      if (refuses || !at || !liesIn(rel, this)) fail(); else ok(...at);
    });
    native.measureInWindow.mockImplementation(function answer(this: { props: { testID?: string } }, ok: (...box: number[]) => void) {
      const at = rests[this.props.testID ?? ''];
      if (at) ok(at[0], at[1] + moving, at[2], at[3]); else if (this.props.testID?.startsWith('screenSurface')) ok(0, 0, 390, 844);
    });
  });
  afterEach(() => { native.measureLayout.mockReset(); native.measureInWindow.mockReset(); said.mockRestore(); jest.useRealTimers(); });

  /** The layer comes onto a page that stands, its picture is taken and has loaded, if there is one. */
  async function open(panel: string, rest: Rect, layer: React.ReactElement, env: Record<string, unknown> = {}) {
    const m = mount(on(null), { blur: true, ...env });
    rests[panel] = rest;
    moving = rest[3];
    rerender(m, on(layer), { blur: true, ...env });
    await act(async () => undefined);
    act(() => byTestId(m.root, panel).props.onLayout({ nativeEvent: { layout: { width: rest[2], height: rest[3] } } }));
    if (has(m, 'glass.frost.picture')) act(() => byTestId(m.root, 'glass.frost.picture').props.onLoad());
    return m;
  }

  describe.each(LAYERS)('a %s', (kind, panel, rest, el) => {
    it('wears the picture before it sets off, at the place it will rest', async () => {
      const m = await open(panel, rest, el());
      expect(flat(byTestId(m.root, 'glass.frost.picture').props.style)).toMatchObject(offsetsOf(rest));
      expect(opacityOf(m.root, 'glass.frost')).toBe(1);
      expect(lines()).toContain('[koko-frost] shown');
    });

    it('left to right: the same place', async () => {
      const m = await open(panel, rest, el(), { direction: 'ltr' });
      expect(flat(byTestId(m.root, 'glass.frost.picture').props.style)).toMatchObject(offsetsOf(rest));
      expect(flat(byTestId(m.root, 'glass.frost').props.style).direction).toBe('ltr');
    });

    it('a place that is refused is said, and asked again in the window once the layer stands: never while it still moves', async () => {
      refuses = true;
      const m = await open(panel, rest, el());
      expect(has(m, 'glass.frost')).toBe(false);
      expect(lines()).toContain(`[koko-frost] not placed: ${kind === 'sheet' ? 'sheets' : 'dialogs'}`);
      expect(lines()).not.toContain('[koko-frost] shown');
      act(() => { jest.advanceTimersByTime(FROST_CEILING_MS); });
      expect(has(m, 'glass.frost')).toBe(false);
      moving = 0;
      act(() => { jest.advanceTimersByTime(600); });
      expect(flat(byTestId(m.root, 'glass.frost.picture').props.style)).toMatchObject(offsetsOf(rest));
      act(() => byTestId(m.root, 'glass.frost.picture').props.onLoad());
      expect(lines()).toContain('[koko-frost] shown');
    });
  });

  it('a keyboard lifts the sheet with no layout of the panel\'s own: the picture stays on the screen', async () => {
    const [, panel, rest, el] = LAYERS[0];
    const m = await open(panel, rest, el());
    const lifted: Rect = [0, 216, 390, 328];
    rests[panel] = lifted;
    rerender(m, on(el(), 300), { blur: true });
    expect(flat(byTestId(m.root, 'glass.frost.picture').props.style)).toMatchObject(offsetsOf(lifted));
  });

  it('a finger that moves the sheet while it is asked for in the window: no picture at a place on the way, and the right one once it stands (RA-13)', async () => {
    refuses = true;
    const [, panel, rest, el] = LAYERS[0];
    const m = await open(panel, rest, el());
    for (let drag = 200; drag > 0; drag -= 20) {
      moving = drag;
      act(() => { jest.advanceTimersByTime(100); });
      expect(has(m, 'glass.frost')).toBe(false);
    }
    moving = 0;
    act(() => { jest.advanceTimersByTime(300); });
    expect(flat(byTestId(m.root, 'glass.frost.picture').props.style)).toMatchObject(offsetsOf(rest));
  });

  it('a sheet that never stands is not asked about for ever, and keeps its solid fill', async () => {
    refuses = true;
    const [, panel, rest, el] = LAYERS[0];
    const m = await open(panel, rest, el());
    for (let i = 0; i < 100; i++) { moving = i; act(() => { jest.advanceTimersByTime(100); }); }
    native.measureInWindow.mockClear();
    moving = 0;
    act(() => { jest.advanceTimersByTime(5000); });
    expect(native.measureInWindow).not.toHaveBeenCalled();
    expect(has(m, 'glass.frost')).toBe(false);
  });

  it.each([['a surface with no view of its own', () => null, 1], ['a surface whose view answers', undefined, 0]] as const)('%s: an overlay that will get no frost for it says so, once, and not before it is laid out (RA-13)', (_name, noRoot, times) => {
    const { Surface } = surfaceWith(noRoot ? { root: noRoot } : {});
    rests['p'] = [0, 0, 390, 300];
    const el = <Surface><GlassPanel usage="sheets" radius={28} testID="p"><View /></GlassPanel></Surface>;
    const m = mount(el, { blur: true });
    const notPlaced = () => lines().filter((l) => l.startsWith('[koko-frost] not placed'));
    expect(notPlaced()).toHaveLength(0);
    for (let i = 0; i < 2; i++) act(() => byTestId(m.root, 'p').props.onLayout({ nativeEvent: { layout: { width: 390, height: 300 + i } } }));
    rerender(m, el, { blur: true });
    expect(notPlaced()).toEqual(Array(times).fill('[koko-frost] not placed: sheets'));
  });

  it('a layer that has gone asks for no place', async () => {
    refuses = true;
    const [, panel, rest, el] = LAYERS[1];
    const m = await open(panel, rest, el());
    rerender(m, <View />, { blur: true });
    native.measureInWindow.mockClear();
    act(() => { jest.advanceTimersByTime(1000); });
    expect(native.measureInWindow).not.toHaveBeenCalled();
  });
});
