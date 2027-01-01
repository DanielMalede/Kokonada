// T-7: a layer the person closes falls as it stands, at once: nothing is mounted or drawn again before the movement, and the store
// hears of it when the fall is over. On the phone a copy of the sheet was mounted first, and the screen stood still for 100 to 143 ms.
import React from 'react';
import { Animated, AppState, BackHandler } from 'react-native';
import { LayerExitHost } from '../../../design/pg/components/layers';
import { PGProvider } from '../../../design/pg/theme/PGProvider';
import { ContextSheet, PickSheet } from '../../../pages/P2/v3/BoardSheets';
import { HcDiscDialog, SpotifySheet } from '../../../pages/P6/v3/ConnectSheets';
import { AgeWithdrawDialog } from '../../../pages/P9/v3/AgeWithdraw';
import { frostLeaving } from '../../../design/pg/glass/frostCopyPolicy';
import { useActions, useApp } from '../../AppContext';
import { harness } from './__fixtures__/harness';
import { act } from './__fixtures__/rt';

const LAYERS = { context: ContextSheet, pick: PickSheet, hcdisc: HcDiscDialog, spotify: SpotifySheet } as Record<string, React.ComponentType>;
let pageActions: ReturnType<typeof useActions>;
function Layers() {
  pageActions = useActions();
  const kind = useApp((s) => s.sheet?.kind);
  const Layer = kind ? LAYERS[kind] : undefined;
  return <>{Layer ? <Layer /> : null}<LayerExitHost /></>;
}
type Run = { value: Animated.Value; to: number; duration: number; end: (finished?: boolean) => void };

describe('a layer the person closes', () => {
  let runs: Run[];
  let timing: jest.SpyInstance;
  let hardware: (() => unknown)[];
  let toState: (s: string) => void;
  beforeEach(() => {
    runs = [];
    hardware = [];
    timing = jest.spyOn(Animated, 'timing').mockImplementation((value, c) => ({
      start: (done?: (r: { finished: boolean }) => void) => {
        const run: Run = { value: value as Animated.Value, to: c.toValue as number, duration: c.duration!, end: (finished = true) => { if (finished) run.value.setValue(run.to); done?.({ finished }); } };
        runs.push(run);
      },
      stop: () => undefined, reset: () => undefined,
    }) as never);
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => { const press = () => fn({} as never); hardware.push(press); return { remove: () => { hardware.splice(hardware.indexOf(press), 1); } } as never; });
    const listeners = new Set<(s: string) => void>();
    toState = (s) => [...listeners].forEach((l) => l(s));
    jest.spyOn(AppState, 'addEventListener').mockImplementation((e, fn) => { if (e === 'change') listeners.add(fn as never); return { remove: () => { listeners.delete(fn as never); } } as never; });
  });
  afterEach(() => { jest.restoreAllMocks(); });

  const hosts = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
  /** The layer, open, laid out and at rest. */
  async function open(kind: string, wrap: (el: React.ReactElement) => React.ReactElement = (el) => el) {
    const h = await harness();
    h.store.setState({ sheet: { kind } as never });
    const closed = jest.fn();
    h.store.subscribe((s, was) => { if (was.sheet && s.sheet !== was.sheet) closed(); });
    const r = await h.mount(wrap(<Layers />));
    const body = hosts(r.root, 'sheet-body')[0];
    if (body) await act(async () => { body.props.onLayout({ nativeEvent: { layout: { height: 300 } } }); });
    await act(async () => { runs.splice(0).forEach((x) => x.end()); });
    timing.mockClear();
    const press = (id: string, n = 0) => act(async () => { r.root.findAll((x: any) => x.props.testID === id && typeof x.props.onPress === 'function')[n].props.onPress(); });
    return { h, r, press, closed, kind: () => h.s().sheet?.kind ?? null };
  }
  const back = () => act(async () => { hardware[hardware.length - 1](); });

  it.each([['the scrim', 'scrim'], ['the cross', 'sheet-close'], ['its own button', 'primary'], ['Android\'s key', null]])('%s: the sheet that is there falls at once with its scrim, and the store hears when it is down', async (_name, id) => {
    const s = await open('context');
    const sheet = hosts(s.r.root, 'sheet-body')[0];
    await (id ? s.press(id) : back());
    expect(runs.map((x) => [x.to, x.duration])).toEqual([[300, 240], [0, 240]]); // the sheet down by its height, the scrim out
    expect(s.kind()).toBe('context');
    expect(hosts(s.r.root, 'sheet-leaving')).toHaveLength(0);
    expect(hosts(s.r.root, 'sheet-body')[0]).toBe(sheet); // the same one, not a copy
    // Again, every way: nothing.
    await s.press('scrim');
    await back();
    expect(runs).toHaveLength(2);
    expect(s.closed).not.toHaveBeenCalled();
    await act(async () => { runs.forEach((x) => x.end()); });
    expect(s.kind()).toBeNull();
    expect(s.closed).toHaveBeenCalledTimes(1);
    expect(hosts(s.r.root, 'sheet-leaving')).toHaveLength(0);
    expect(runs).toHaveLength(2);
  });

  it('nothing in it can be touched while it falls', async () => {
    const s = await open('context');
    let dock = hosts(s.r.root, 'sheet-body')[0].parent;
    while (!dock.props.onStartShouldSetResponderCapture) dock = dock.parent;
    const catches = () => dock.props.onStartShouldSetResponderCapture();
    expect(catches()).toBe(false);
    await s.press('scrim');
    expect(catches()).toBe(true);
  });

  it('a dialog\'s cancel: the card and the scrim go the way they came, then the store hears', async () => {
    const s = await open('hcdisc');
    await s.press('dialog-action', 0);
    expect(runs.map((x) => [x.to, x.duration])).toEqual([[0, 240], [0, 240]]);
    expect(s.kind()).toBe('hcdisc');
    await act(async () => { runs.forEach((x) => x.end()); });
    expect(s.kind()).toBeNull();
    expect(hosts(s.r.root, 'dialog-leaving')).toHaveLength(0);
  });

  it('another layer asked for by the page: the first is closed at once, and the end of its fall does not touch the second', async () => {
    const s = await open('context');
    await s.press('scrim');
    const first = [...runs];
    const { openSheet } = pageActions;
    await act(async () => { openSheet({ kind: 'pick' }); });
    expect(s.kind()).toBe('pick');
    expect(hosts(s.r.root, 'sheet-leaving')).toHaveLength(0);
    await act(async () => { first.forEach((x) => x.end()); });
    expect(s.kind()).toBe('pick');
  });

  it('another layer opened by the store itself: the same', async () => {
    const s = await open('context');
    await s.press('scrim');
    const first = [...runs];
    await act(async () => { s.h.s().openSheet({ kind: 'pick' } as never); });
    await act(async () => { first.forEach((x) => x.end()); });
    expect(s.kind()).toBe('pick');
    expect(hosts(s.r.root, 'sheet-leaving')).toHaveLength(0);
  });

  it('the same sheet asked for again while it falls: it comes back up, it does not stay out of sight', async () => {
    const s = await open('context');
    await s.press('scrim');
    const { openSheet } = pageActions;
    await act(async () => { openSheet({ kind: 'context' }); });
    runs.length = 0;
    await act(async () => { await new Promise<void>((ok) => { setTimeout(() => ok(), 80); }); });
    expect(s.kind()).toBe('context');
    expect(runs.map((x) => [x.to, x.duration])).toEqual([[1, 300], [0, 380]]);
  });

  it('the app goes to the background: closed at once', async () => {
    const s = await open('context');
    await s.press('scrim');
    await act(async () => { toState('background'); });
    expect(s.kind()).toBeNull();
    await act(async () => { runs.forEach((x) => x.end()); });
    expect(s.closed).toHaveBeenCalledTimes(1);
  });

  it('taken off the screen by something else (a lock, another account): closed at once, once, and no copy falls', async () => {
    const s = await open('context');
    await s.press('scrim');
    await act(async () => { s.h.store.setState({ sheet: null }); });
    expect(hosts(s.r.root, 'sheet-leaving')).toHaveLength(0);
    expect(hosts(s.r.root, 'sheet-body')).toHaveLength(0);
    await act(async () => { runs.forEach((x) => x.end()); });
    expect(s.closed).toHaveBeenCalledTimes(1);
  });

  it('an end that never comes: closed a moment after it was due', async () => {
    const s = await open('context');
    await s.press('scrim');
    await act(async () => { await new Promise<void>((ok) => { setTimeout(() => ok(), 600); }); });
    expect(s.kind()).toBeNull();
    expect(s.closed).toHaveBeenCalledTimes(1);
  });

  it('reduced motion: closed at once', async () => {
    const s = await open('context', (el) => <PGProvider theme="night" direction="rtl" reducedMotion>{el}</PGProvider>);
    await s.press('scrim');
    expect(s.kind()).toBeNull();
    expect(runs).toHaveLength(0);
  });

  it('leaving the wait for Spotify cancels it at once: its answer is not held for a fall', async () => {
    const s = await open('spotify');
    await act(async () => { s.h.store.setState((x) => ({ device: { ...x.device, spotifyFlow: 'waiting' } })); });
    await s.press('scrim');
    expect(s.h.s().device.spotifyFlow).toBe('idle');
    expect(s.kind()).toBeNull();
  });

  it('a toast shown while it falls does not picture it: it counts as a falling layer until it is off the screen', async () => {
    const s = await open('context');
    expect(frostLeaving().falling).toBe(false);
    await s.press('scrim');
    expect(frostLeaving().falling).toBe(true);
    await act(async () => { runs.forEach((x) => x.end()); });
    expect(frostLeaving().falling).toBe(false);
  });

  // RA-5: a second tap in the wait for the copy's first frame went through to the page under it.
  it('a copy takes the touches until it moves, and none after', async () => {
    let queued: ((t: number) => void)[] = [];
    jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => { queued.push(cb); return queued.length; });
    const s = await open('context');
    await act(async () => { s.h.s().closeSheet(); });
    const takes = () => hosts(s.r.root, 'leaving-shield')[0].props.pointerEvents;
    expect(hosts(s.r.root, 'sheet-leaving')[0].props.pointerEvents).toBe('box-none');
    for (let i = 0; i < 3; i += 1) {
      expect(takes()).toBe('auto');
      await act(async () => { const now = queued; queued = []; now.forEach((cb) => cb(0)); });
    }
    expect(runs.map((x) => x.duration)).toEqual([240]);
    expect(takes()).toBe('none');
  });

  // RA-6: it holds a person's words, and no frame comes to end it while the app is away.
  it.each([['before it moved', 0], ['as it falls', 3]])('the app goes to the background %s: the copy is dropped', async (_name, frames) => {
    let queued: ((t: number) => void)[] = [];
    jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => { queued.push(cb); return queued.length; });
    const s = await open('context');
    await act(async () => { s.h.s().closeSheet(); });
    for (let i = 0; i < frames; i += 1) await act(async () => { const now = queued; queued = []; now.forEach((cb) => cb(0)); });
    expect(hosts(s.r.root, 'sheet-leaving')).toHaveLength(1);
    await act(async () => { toState('background'); });
    expect(hosts(s.r.root, 'sheet-leaving')).toHaveLength(0);
  });

  it('closed by the store itself: today\'s copy falls', async () => {
    const s = await open('context');
    await act(async () => { s.h.s().closeSheet(); });
    expect(s.kind()).toBeNull();
    expect(hosts(s.r.root, 'sheet-leaving')).toHaveLength(1);
  });

  it('a dialog a page keeps itself (its cancel goes through leave): one fall, then the page lets it go, no copy', async () => {
    const h = await harness();
    const gone = jest.fn();
    function Page() {
      const [on, setOn] = React.useState(true);
      return <>{on ? <AgeWithdrawDialog onClose={() => { gone(); setOn(false); }} /> : null}<LayerExitHost /></>;
    }
    const r = await h.mount(<Page />);
    await act(async () => { await new Promise<void>((ok) => { setTimeout(() => ok(), 120); }); });
    runs.length = 0;
    await act(async () => { r.root.findAll((n: any) => n.props.testID === 'agewd-keep' && typeof n.props.onPress === 'function')[0].props.onPress(); });
    expect(runs.map((x) => [x.to, x.duration])).toEqual([[0, 240], [0, 240]]);
    expect(gone).not.toHaveBeenCalled();
    await act(async () => { runs.forEach((x) => x.end()); });
    expect(gone).toHaveBeenCalledTimes(1);
    expect(hosts(r.root, 'agewd')).toHaveLength(0);
    expect(hosts(r.root, 'dialog-leaving')).toHaveLength(0);
  });
});
