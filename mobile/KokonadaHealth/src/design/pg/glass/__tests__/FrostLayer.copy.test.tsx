// MB-886: the screen's picture behind a sheet, a dialog or a toast comes from Android's copy of the window (PixelCopy), already as
// small as the frost uses it, so nothing walks and redraws the view tree on the main thread. When the module refuses, or a phone
// has none, the picture is taken as before (makeImageFromView). A copy that is late is still taken for FROST_COPY_WAIT_MS and
// never starts the walk (RA-A32); after that the solid fill stays. The copy's image is released once read; a layer that closes
// before its copy arrives makes nothing. The copy is not asked for when what is drawn may hold the wrong thing (RA-A33, SP-27).
import React from 'react';
import { act } from 'react-test-renderer';
import { mount, rerender } from '../../__tests__/__fixtures__/render';
import { FrostLayer } from '../FrostLayer';
import { FROST_CELL_DP } from '../frost';
import { FrostCopyHoldProvider, FROST_RECENT_MS } from '../frostCopyPolicy';
import { FrostHoldContext } from '../FrostLayer';
import { FROST_COPY_WAIT_MS } from '../../../../native/frostCopy';

const mockCapture = jest.fn();
const mockMakeFrost = jest.fn();
const mockMakeImage = jest.fn();
const mockFromBytes = jest.fn((bytes: Uint8Array) => ({ bytes }));
const mockCopier = { current: null as null | jest.Mock };
jest.mock('@shopify/react-native-skia', () => {
  const base = require('../../__tests__/__fixtures__/skiaMock').skiaMock();
  return {
    ...base,
    ColorType: { RGBA_8888: 4 },
    AlphaType: { Unpremul: 3 },
    Skia: { ...base.Skia, Data: { fromBytes: (b: Uint8Array) => mockFromBytes(b) }, Image: { MakeImage: (...a: unknown[]) => mockMakeImage(...a) } },
    makeImageFromView: (ref: unknown) => mockCapture(ref),
  };
});
jest.mock('../frost', () => ({ ...jest.requireActual('../frost'), makeFrost: (...args: unknown[]) => mockMakeFrost(...args) }));
jest.mock('../../../../native/frostCopy', () => ({ ...jest.requireActual('../../../../native/frostCopy'), windowCopier: () => mockCopier.current }));

const W = 390;
const H = 844;
const COLS = Math.round(W / FROST_CELL_DP);
const ROWS = Math.round(H / FROST_CELL_DP);
const PANEL = { x: 22, y: 200, width: 346, height: 300 };
const screen = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 0, W, H) } as never;
const layer = (key: string, source = screen) => <FrostLayer key={key} source={source} panel={PANEL} dimmed corners={{}} />;
const FROST = { uri: 'data:image/png;base64,AAAA', width: W, height: H, cols: 1, rows: 1, pixels: new Uint8Array([0, 0, 0, 255]) };
const copyOf = () => ({ cols: COLS, rows: ROWS, rgba: new Uint8Array(COLS * ROWS * 4) });
const flush = () => act(async () => { for (let i = 0; i < 4; i += 1) await Promise.resolve(); });

let clock = 1_000_000;
/** The clock moves on past every "just now" between tests and between openings, unless a test says otherwise. */
const later = () => { clock += FROST_RECENT_MS * 10; };
beforeAll(() => { jest.spyOn(Date, 'now').mockImplementation(() => clock); });
afterAll(() => { jest.restoreAllMocks(); });
const wait = (ms: number) => act(async () => { await new Promise<void>((ok) => { setTimeout(() => ok(), ms); }); });

describe('the picture from the window copy', () => {
  let made: { dispose: jest.Mock }[];
  beforeEach(() => {
    later();
    made = [];
    mockCapture.mockReset().mockImplementation(() => new Promise(() => undefined));
    mockMakeFrost.mockReset().mockReturnValue(FROST);
    mockMakeImage.mockReset().mockImplementation(() => { const i = { dispose: jest.fn() }; made.push(i); return i; });
    mockCopier.current = jest.fn(async () => copyOf());
  });

  it('asks for the source\'s box and the frost\'s grid, makes the picture from the bytes, and never walks the view tree', async () => {
    mount(layer('a'));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledWith({ x: 0, y: 0, width: W, height: H }, COLS, ROWS);
    expect(mockCapture).not.toHaveBeenCalled();
    expect(mockMakeImage).toHaveBeenCalledWith({ width: COLS, height: ROWS, colorType: 4, alphaType: 3 }, expect.anything(), COLS * 4);
    // The frost is told the size the picture covers, in dp, since the picture itself is the grid.
    expect(mockMakeFrost).toHaveBeenCalledWith(expect.anything(), made[0], expect.objectContaining({ size: { width: W, height: H } }));
    expect(made[0].dispose).toHaveBeenCalledTimes(1);
  });

  it('no copy: the screen is pictured as before', async () => {
    mockCopier.current = jest.fn(async () => null);
    mount(layer('a'));
    await flush();
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockMakeImage).not.toHaveBeenCalled();
  });

  it('a source that cannot say where it is: as before', async () => {
    mount(layer('a', {} as never));
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('no module: the screen is pictured at once, in the same turn as today', () => {
    mockCopier.current = null;
    mount(layer('a'));
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('closed before the copy arrives: nothing is made from it, and nothing else is pictured', async () => {
    let arrive: (v: unknown) => void = () => undefined;
    mockCopier.current = jest.fn(() => new Promise((ok) => { arrive = ok; }));
    const m = mount(layer('a'));
    rerender(m, <></>);
    await act(async () => { arrive(copyOf()); });
    await flush();
    expect(mockMakeImage).not.toHaveBeenCalled();
    expect(mockMakeFrost).not.toHaveBeenCalled();
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('fifty openings and closings: every picture made is released', async () => {
    const m = mount(<></>);
    for (let i = 1; i <= 50; i += 1) {
      rerender(m, layer(`k${i}`)); await flush();
      rerender(m, <></>); later(); await flush();
    }
    expect(made.length).toBe(50);
    expect(made.filter((x) => x.dispose.mock.calls.length !== 1)).toEqual([]);
  });

  // RA-A32: lateness alone never starts the walk; a copy that comes within the wait is the picture.
  it('a copy that answers after 200 ms: no walk, and the frost is made from the copy', async () => {
    mockCopier.current = jest.fn(() => new Promise((ok) => { setTimeout(() => ok(copyOf()), 200); }));
    mount(layer('a'));
    await wait(260);
    await flush();
    expect(mockCapture).not.toHaveBeenCalled();
    expect(mockMakeImage).toHaveBeenCalledTimes(1);
    expect(mockMakeFrost).toHaveBeenCalledWith(expect.anything(), made[0], expect.objectContaining({ size: { width: W, height: H } }));
  });

  it('a copy later than the wait: no walk, nothing made, the solid fill stays', async () => {
    let arrive: (v: unknown) => void = () => undefined;
    mockCopier.current = jest.fn(() => new Promise((ok) => { arrive = ok; }));
    mount(layer('a'));
    await wait(FROST_COPY_WAIT_MS + 60);
    await act(async () => { arrive(copyOf()); });
    await flush();
    expect(mockCapture).not.toHaveBeenCalled();
    expect(mockMakeImage).not.toHaveBeenCalled();
    expect(mockMakeFrost).not.toHaveBeenCalled();
  });

  // RA-A37: the measurement is inside the same wait.
  it('a measurement that never answers is given up within the wait, without a walk', async () => {
    const mute = { measureInWindow: () => undefined } as never;
    mount(layer('a', mute));
    await wait(FROST_COPY_WAIT_MS + 60);
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).not.toHaveBeenCalled();
  });

  // A Skia that throws at once, as a test mock without makeImageFromView does: the layer keeps its fill and the screen stands.
  it('a walk that throws at once is a failed picture, not a thrown effect', async () => {
    mockCopier.current = null;
    mockCapture.mockImplementation(() => { throw new TypeError('not a function'); });
    expect(() => mount(layer('a'))).not.toThrow();
    await flush();
    expect(mockMakeFrost).not.toHaveBeenCalled();
  });

  it('the module refuses: the walk, as before', async () => {
    mockCopier.current = jest.fn(async () => { throw new Error('no surface'); });
    mount(layer('a'));
    await flush();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('in a development build, each opening says how it was pictured and how long the copy took', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    mount(layer('a'));
    await flush();
    expect(log.mock.calls.filter((c) => /^\[koko-frost\] copy \d+ms$/.test(String(c[0])))).toHaveLength(1);
    log.mockRestore();
  });
});

// RA-A33: the window holds what was last drawn. A layer that is leaving, or left in this commit, may still be in it, so the copy is
// not asked for then; nor under reduced motion, where layers come and go without a fall. A dialog over a sheet that stays open
// may use the copy: that sheet is what lies behind it.
describe('when the copy is not asked for', () => {
  beforeEach(() => {
    later();
    mockCapture.mockReset().mockImplementation(() => new Promise(() => undefined));
    mockMakeFrost.mockReset().mockReturnValue(FROST);
    mockMakeImage.mockReset().mockImplementation(() => ({ dispose: jest.fn() }));
    mockCopier.current = jest.fn(async () => copyOf());
  });

  it('one sheet replaced by another in the same commit: the new one walks', async () => {
    const m = mount(layer('a'));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    rerender(m, layer('b'));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('opened while another layer is still falling: it walks', async () => {
    const leaving = { kept: { frost: FROST as never, panel: PANEL }, leaving: true };
    const falling = <FrostHoldContext.Provider value={leaving}>{layer('old')}</FrostHoldContext.Provider>;
    const m = mount(falling);
    later();
    rerender(m, <>{falling}{layer('toast')}</>);
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('a dialog over a sheet that stays open: the copy', async () => {
    const m = mount(<>{layer('sheet')}</>);
    await flush();
    later();
    rerender(m, <>{layer('sheet')}{layer('dialog')}</>);
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(2);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('reduced motion: the walk from the start', async () => {
    mount(layer('a'), { reducedMotion: true });
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  // SP-27, MB-1004: never while the app is locked, nor just after the lock or the account changed.
  it('locked: the copier is not called', async () => {
    mount(<FrostCopyHoldProvider held stateKey="in|locked">{layer('a')}</FrostCopyHoldProvider>);
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('a toast just after the lock or the account changed: the walk; a while later, the copy', async () => {
    const m = mount(<FrostCopyHoldProvider held={false} stateKey="in|open">{null}</FrostCopyHoldProvider>);
    later();
    rerender(m, <FrostCopyHoldProvider held={false} stateKey="out|open">{layer('toast')}</FrostCopyHoldProvider>);
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    rerender(m, <FrostCopyHoldProvider held={false} stateKey="out|open">{null}</FrostCopyHoldProvider>);
    later();
    rerender(m, <FrostCopyHoldProvider held={false} stateKey="out|open">{layer('toast2')}</FrostCopyHoldProvider>);
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
  });
});
