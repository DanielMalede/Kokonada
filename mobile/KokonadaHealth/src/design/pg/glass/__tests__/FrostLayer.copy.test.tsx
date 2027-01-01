// MB-886: the screen's picture behind a sheet, a dialog or a toast comes from Android's copy of the window (PixelCopy), already as
// small as the frost uses it, so nothing walks and redraws the view tree on the main thread. When the module refuses, or a phone
// has none, the picture is taken as before (makeImageFromView). A copy that is late is still taken for FROST_COPY_WAIT_MS and
// never starts the walk while the layer comes in (RA-A32); a layer still without a picture is walked once it stands (RA-3). The copy's image is released once read; a layer that closes
// before its copy arrives makes nothing. The copy is not asked for when what is drawn may hold the wrong thing (RA-A33, SP-27).
import React from 'react';
import { act } from 'react-test-renderer';
import { mount, rerender } from '../../__tests__/__fixtures__/render';
import { FrostLayer } from '../FrostLayer';
import { FROST_CELL_DP } from '../frost';
import { FrostCopyHoldProvider, FROST_RECENT_MS } from '../frostCopyPolicy';
import { FrostHoldContext } from '../FrostLayer';
import { FrostGateContext, useFrostFirst, type FrostGate } from '../frostFirst';
import { FROST_COPY_WAIT_MS } from '../windowCopy';
import { motionPlan } from '../../motion/motion';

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

const W = 390;
const H = 844;
const COLS = Math.round(W / FROST_CELL_DP);
const ROWS = Math.round(H / FROST_CELL_DP);
const PANEL = { x: 22, y: 200, width: 346, height: 300 };
const screen = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 0, W, H) } as never;
const layer = (key: string, source = screen) => <FrostLayer key={key} source={source} panel={PANEL} dimmed corners={{}} />;
/** A toast: a layer with no scrim under it. */
const toast = (key: string) => <FrostLayer key={key} source={screen} panel={PANEL} dimmed={false} corners={{}} />;
const FROST = { uri: 'data:image/png;base64,AAAA', width: W, height: H, cols: 1, rows: 1, pixels: new Uint8Array([0, 0, 0, 255]) };
const copyOf = () => ({ cols: COLS, rows: ROWS, rgba: new Uint8Array(COLS * ROWS * 4) });
/** By when a layer that has set off stands still. */
const AT_REST_MS = motionPlan(false).sheet.riseMs;
/** Every layer here stands under the root's hold, which hands it the copier (MB-886: the design system never reaches src/native). */
const P = (el: React.ReactElement) => <FrostCopyHoldProvider copier={mockCopier.current} held={false} stateKey="open|in:a1">{el}</FrostCopyHoldProvider>;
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
    mount(P(layer('a')));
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
    mount(P(layer('a')));
    await flush();
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockMakeImage).not.toHaveBeenCalled();
  });

  it('a source that cannot say where it is: as before', async () => {
    mount(P(layer('a', {} as never)));
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('no module: the screen is pictured at once, in the same turn as today', () => {
    mockCopier.current = null;
    mount(P(layer('a')));
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('closed before the copy arrives: nothing is made from it, and nothing else is pictured', async () => {
    let arrive: (v: unknown) => void = () => undefined;
    mockCopier.current = jest.fn(() => new Promise((ok) => { arrive = ok; }));
    const m = mount(P(layer('a')));
    rerender(m, P(<></>));
    await act(async () => { arrive(copyOf()); });
    await flush();
    expect(mockMakeImage).not.toHaveBeenCalled();
    expect(mockMakeFrost).not.toHaveBeenCalled();
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('fifty openings and closings: every picture made is released', async () => {
    const m = mount(P(<></>));
    for (let i = 1; i <= 50; i += 1) {
      rerender(m, P(layer(`k${i}`))); await flush();
      rerender(m, P(<></>)); later(); await flush();
    }
    expect(made.length).toBe(50);
    expect(made.filter((x) => x.dispose.mock.calls.length !== 1)).toEqual([]);
  });

  // RA-A32: lateness alone never starts the walk; a copy that comes within the wait is the picture.
  it('a copy that answers after 200 ms: no walk, and the frost is made from the copy', async () => {
    mockCopier.current = jest.fn(() => new Promise((ok) => { setTimeout(() => ok(copyOf()), 200); }));
    mount(P(layer('a')));
    await wait(260);
    await flush();
    expect(mockCapture).not.toHaveBeenCalled();
    expect(mockMakeImage).toHaveBeenCalledTimes(1);
    expect(mockMakeFrost).toHaveBeenCalledWith(expect.anything(), made[0], expect.objectContaining({ size: { width: W, height: H } }));
  });

  it('a copy later than the wait: nothing is made of it, no walk while the sheet comes in, and one walk once it stands', async () => {
    let arrive: (v: unknown) => void = () => undefined;
    mockCopier.current = jest.fn(() => new Promise((ok) => { arrive = ok; }));
    mount(P(layer('a')));
    await wait(FROST_COPY_WAIT_MS + 60);
    await act(async () => { arrive(copyOf()); });
    await flush();
    expect(mockCapture).not.toHaveBeenCalled();
    await wait(AT_REST_MS);
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockMakeImage).not.toHaveBeenCalled();
  });

  // RA-A37: the measurement is inside the same wait.
  it('a measurement that never answers is given up within the wait: the walk once the sheet stands', async () => {
    const mute = { measureInWindow: () => undefined } as never;
    mount(P(layer('a', mute)));
    await wait(FROST_COPY_WAIT_MS + 60);
    expect(mockCapture).not.toHaveBeenCalled();
    await wait(AT_REST_MS);
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  // A Skia that throws at once, as a test mock without makeImageFromView does: the layer keeps its fill and the screen stands.
  it('a walk that throws at once is a failed picture, not a thrown effect', async () => {
    mockCopier.current = null;
    mockCapture.mockImplementation(() => { throw new TypeError('not a function'); });
    expect(() => mount(P(layer('a')))).not.toThrow();
    await flush();
    expect(mockMakeFrost).not.toHaveBeenCalled();
  });

  it('the module refuses: the walk, as before', async () => {
    mockCopier.current = jest.fn(async () => { throw new Error('no surface'); });
    mount(P(layer('a')));
    await flush();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('in a development build, each opening says how it was pictured and how long the copy took', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    mount(P(layer('a')));
    await flush();
    expect(log.mock.calls.filter((c) => /^\[koko-frost\] copy \d+ms$/.test(String(c[0])))).toHaveLength(1);
    log.mockRestore();
  });
});

// RA-A33: the window holds what was last drawn. A layer that is leaving, or left in this commit, may still be in it, so the copy is
// not asked for then; nor under reduced motion, where layers come and go without a fall. A dialog over a sheet that stays open
// may use the copy: that sheet is what lies behind it.
describe('when the copy is not asked for', () => {
  const leaving = { kept: { frost: FROST as never, panel: PANEL }, leaving: true };
  const falling = <FrostHoldContext.Provider value={leaving}>{layer('old')}</FrostHoldContext.Provider>;
  const pictures = (m: ReturnType<typeof mount>) => m.root.findAll((n) => n.props?.testID === 'glass.frost.picture' && typeof n.type === 'string').length;
  /** The display's frames, one at a time. */
  function steppedFrames() {
    let queued: ((t: number) => void)[] = [];
    const spy = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => { queued.push(cb); return queued.length; });
    return {
      step: async (n: number) => { for (let i = 0; i < n; i += 1) { const now = queued; queued = []; await act(async () => { now.forEach((cb) => cb(0)); }); await flush(); } },
      restore: () => spy.mockRestore(),
    };
  }

  beforeEach(() => {
    later();
    mockCapture.mockReset().mockImplementation(() => new Promise(() => undefined));
    mockMakeFrost.mockReset().mockReturnValue(FROST);
    mockMakeImage.mockReset().mockImplementation(() => ({ dispose: jest.fn() }));
    mockCopier.current = jest.fn(async () => copyOf());
  });

  // T-1: it used to walk the tree here (118 and 196 ms of the main thread on the phone). It waits for the window to be drawn without the
  // layer that left, some three frames, and copies that.
  it('one sheet replaced by another in the same commit: no copy of the frame that still holds the first, then the copy, and no walk', async () => {
    const m = mount(P(layer('a')));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    const frames = steppedFrames();
    rerender(m, P(layer('b')));
    await frames.step(2);
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    await frames.step(1);
    frames.restore();
    expect(mockCopier.current).toHaveBeenCalledTimes(2);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('the falling picture of the last sheet is dropped as the new one opens: counted from then, the copy', async () => {
    const m = mount(P(falling));
    later();
    const frames = steppedFrames();
    rerender(m, P(<>{falling}{layer('b')}</>));
    rerender(m, P(<><React.Fragment key="gone" />{layer('b')}</>));
    await frames.step(3);
    frames.restore();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('another layer leaves while it waits: the frames are counted again', async () => {
    const m = mount(P(<>{layer('a')}{layer('c')}</>));
    await flush();
    mockCopier.current!.mockClear();
    const frames = steppedFrames();
    rerender(m, P(<>{layer('c')}{layer('b')}</>));
    await frames.step(2);
    rerender(m, P(<>{layer('b')}</>));
    await frames.step(2);
    expect(mockCopier.current).not.toHaveBeenCalled();
    await frames.step(2);
    frames.restore();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
  });

  it('the account changes while it waits: the walk', async () => {
    const root = (key: string, el: React.ReactNode) => <FrostCopyHoldProvider copier={mockCopier.current} held={false} stateKey={key}>{el}</FrostCopyHoldProvider>;
    const m = mount(root('open|in:a1', layer('a')));
    await flush();
    mockCopier.current!.mockClear();
    const frames = steppedFrames();
    rerender(m, root('open|in:a1', layer('b')));
    await frames.step(1);
    rerender(m, root('open|in:b2', layer('b')));
    await frames.step(4);
    frames.restore();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  // RA-3: mounting B can take the 90 ms ceiling by itself. It used to stay solid for as long as it was open.
  it('a layer that set off while it waited: never a copy, the window holds it now; the walk once it stands, and its frost comes', async () => {
    const m = mount(P(layer('a')));
    await flush();
    mockCopier.current!.mockClear();
    let waiting = true;
    const gate: FrostGate = { expect: () => undefined, settle: () => undefined, waiting: () => waiting };
    const frames = steppedFrames();
    rerender(m, P(<FrostGateContext.Provider value={gate}>{layer('b')}</FrostGateContext.Provider>));
    await frames.step(1);
    waiting = false;
    mockCapture.mockResolvedValue({ dispose: jest.fn() });
    await frames.step(3);
    frames.restore();
    expect(mockCapture).not.toHaveBeenCalled();
    expect(pictures(m)).toBe(0);
    await wait(AT_REST_MS + 40);
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(pictures(m)).toBe(1);
  });

  it('one that set off and closed before it stood asks for nothing more', async () => {
    let waiting = true;
    const gate: FrostGate = { expect: () => undefined, settle: () => undefined, waiting: () => waiting };
    const m = mount(P(layer('a')));
    await flush();
    const frames = steppedFrames();
    rerender(m, P(<FrostGateContext.Provider value={gate}>{layer('b')}</FrostGateContext.Provider>));
    waiting = false;
    await frames.step(1);
    frames.restore();
    rerender(m, P(<></>));
    await wait(AT_REST_MS + 40);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  // RA-4: B is there first and A goes a moment later, in a commit of its own: the copy B asked for at once holds A.
  it('a layer that leaves while the copy is under way: that picture is let go, and another is taken without it', async () => {
    const answers: ((v: unknown) => void)[] = [];
    const m = mount(P(layer('a')));
    await flush();
    later();
    mockMakeFrost.mockClear();
    const images: { dispose: jest.Mock }[] = [];
    mockMakeImage.mockImplementation(() => { const i = { dispose: jest.fn() }; images.push(i); return i; });
    mockCopier.current!.mockReset().mockImplementation(() => new Promise((ok) => { answers.push(ok); }));
    const frames = steppedFrames();
    rerender(m, P(<>{layer('a')}{layer('b')}</>));
    await flush();
    expect(answers).toHaveLength(1);
    rerender(m, P(<>{layer('b')}</>));
    await act(async () => { answers[0](copyOf()); });
    await flush();
    expect(mockMakeFrost).not.toHaveBeenCalled();
    expect(images.map((i) => i.dispose.mock.calls.length)).toEqual([1]);
    await frames.step(3);
    frames.restore();
    expect(answers).toHaveLength(2);
    await act(async () => { answers[1](copyOf()); });
    await flush();
    expect(mockMakeFrost).toHaveBeenCalledTimes(1);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  // RA-7: a save button closes its sheet and shows a toast. The toast walked the tree on the next frame, 118 to 196 ms in the middle of the fall.
  it('a toast over a layer that falls: nothing is pictured until the fall is over, then the copy', async () => {
    const m = mount(P(falling));
    later();
    const frames = steppedFrames();
    rerender(m, P(<>{falling}{toast('t')}</>));
    await frames.step(12);
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).not.toHaveBeenCalled();
    rerender(m, P(<><React.Fragment key="gone" />{toast('t')}</>));
    await frames.step(4);
    frames.restore();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('a toast that has set off meanwhile: its walk waits for the end of the fall too', async () => {
    const m = mount(P(falling));
    later();
    let waiting = true;
    const gate: FrostGate = { expect: () => undefined, settle: () => undefined, waiting: () => waiting };
    const over = (under: React.ReactNode) => P(<>{under}<FrostGateContext.Provider value={gate}>{toast('t')}</FrostGateContext.Provider></>);
    rerender(m, over(falling));
    waiting = false;
    await wait(AT_REST_MS + 80);
    expect(mockCapture).not.toHaveBeenCalled();
    rerender(m, over(<React.Fragment key="gone" />));
    await wait(60);
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockCopier.current).not.toHaveBeenCalled();
  });

  it('a dialog over a sheet that stays open: the copy', async () => {
    const m = mount(P(<>{layer('sheet')}</>));
    await flush();
    later();
    rerender(m, P(<>{layer('sheet')}{layer('dialog')}</>));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(2);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('reduced motion: the walk from the start', async () => {
    mount(P(layer('a')), { reducedMotion: true });
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  // RA-A38: once the layer has set off (the 90 ms ceiling passed, or it is already drawn), the window holds the layer itself.
  // RA-A42: the real gate, as a sheet's first opening has it: expected in the layer's layout effect, still waiting when it asks.
  it('a first opening behind the real gate copies and never walks', async () => {
    function Gated({ children }: { children: React.ReactNode }) {
      const { gate } = useFrostFirst(true);
      return <FrostGateContext.Provider value={gate}>{children}</FrostGateContext.Provider>;
    }
    mount(P(<Gated>{layer('a')}</Gated>));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('no root hold (the lab, a bare mount): no copier, the old way', async () => {
    mount(layer('a'));
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('RA-A38: a layer that has already set off walks', async () => {
    const gate: FrostGate = { expect: () => undefined, settle: () => undefined, waiting: () => false };
    mount(P(<FrostGateContext.Provider value={gate}>{layer('a')}</FrostGateContext.Provider>));
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('RA-A38: a layer that sets off while it is measured gives the copy up, and is walked once it stands', async () => {
    let waiting = true;
    const gate: FrostGate = { expect: () => undefined, settle: () => undefined, waiting: () => waiting };
    let answer: () => void = () => undefined;
    const slow = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => { answer = () => cb(0, 0, W, H); } } as never;
    mount(P(<FrostGateContext.Provider value={gate}>{layer('a', slow)}</FrostGateContext.Provider>));
    await flush();
    waiting = false;
    await act(async () => { answer(); });
    await flush();
    expect(mockCapture).not.toHaveBeenCalled();
    await wait(AT_REST_MS + 40);
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  // RA-A40: a toast that stands, or is leaving, is in the window when a sheet or a dialog opens; the toast itself may copy.
  it('RA-A40: a toast standing, then a sheet: the sheet does not copy', async () => {
    const m = mount(P(<>{toast('t')}</>));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    later();
    rerender(m, P(<>{toast('t')}{layer('sheet')}</>));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('RA-A40: a toast on its own copies: it does not block its own copy', async () => {
    mount(P(<>{toast('t')}</>));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  // RA-A41: a clock that moved back (the phone's time was set) never makes a long-gone layer "just left".
  it('RA-A41: a clock that moved back is not "just now"', async () => {
    const m = mount(P(layer('a')));
    await flush();
    rerender(m, P(<></>));
    clock -= FROST_RECENT_MS * 40;
    rerender(m, P(layer('b')));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(2);
  });

  // SP-27, MB-1004: never while the app is locked, nor just after the lock or the account changed.
  it('locked: the copier is not called', async () => {
    mount(<FrostCopyHoldProvider copier={mockCopier.current} held stateKey="in|locked">{layer('a')}</FrostCopyHoldProvider>);
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('a toast just after the lock or the account changed: the walk; a while later, the copy', async () => {
    const m = mount(<FrostCopyHoldProvider copier={mockCopier.current} held={false} stateKey="in|open">{null}</FrostCopyHoldProvider>);
    later();
    rerender(m, <FrostCopyHoldProvider copier={mockCopier.current} held={false} stateKey="out|open">{layer('toast')}</FrostCopyHoldProvider>);
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    rerender(m, <FrostCopyHoldProvider copier={mockCopier.current} held={false} stateKey="out|open">{null}</FrostCopyHoldProvider>);
    later();
    rerender(m, <FrostCopyHoldProvider copier={mockCopier.current} held={false} stateKey="out|open">{layer('toast2')}</FrostCopyHoldProvider>);
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
  });

  // The app's root is keyed by the account's store (PebbleApp): the next account comes with a new root, whose first key it is.
  it('MB-1008: a new root in place of the last one (another account): the walk; a while later, the copy', async () => {
    const root = (id: string, child: React.ReactNode) => <FrostCopyHoldProvider key={id} copier={mockCopier.current} held={false} stateKey={`open|in:${id}`}>{child}</FrostCopyHoldProvider>;
    const m = mount(root('a1', null));
    later();
    rerender(m, root('a2', layer('toast')));
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    rerender(m, root('a2', null));
    later();
    rerender(m, root('a2', layer('toast2')));
    await flush();
    expect(mockCopier.current).toHaveBeenCalledTimes(1);
  });

  // RA-A44: the next root can take longer than a few frames to come (PebbleApp draws a plain ground, then builds the store); the
  // last root's going still counts for its first layers.
  it('RA-A44: a new root a second after the last one went: the walk', async () => {
    const root = (id: string, child: React.ReactNode) => <FrostCopyHoldProvider key={id} copier={mockCopier.current} held={false} stateKey={`open|in:${id}`}>{child}</FrostCopyHoldProvider>;
    const m = mount(root('a1', null));
    later();
    rerender(m, <></>);
    clock += 1000;
    rerender(m, root('a2', toast('t')));
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  // RA-A43: the copier is read when the layer asks; a new function from the root never starts a second picture.
  it('RA-A43: a new copier on a rerender of an open layer asks for nothing', async () => {
    const m = mount(P(layer('a')));
    await flush();
    const first = mockCopier.current!;
    expect(first).toHaveBeenCalledTimes(1);
    mockCopier.current = jest.fn(async () => copyOf());
    rerender(m, P(layer('a')));
    await flush();
    expect(mockCopier.current).not.toHaveBeenCalled();
    expect(first).toHaveBeenCalledTimes(1);
    expect(mockCapture).not.toHaveBeenCalled();
  });
});
