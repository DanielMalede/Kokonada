// A sheet, a dialog and a toast are glass from the first frame of their rise, as the prototype's are (UI-1148): they set off once the
// frosted picture of the screen is on them, at once when none is coming, and after a short ceiling with the solid fill.
import React from 'react';
import { Animated, Text, View } from 'react-native';
import { act } from 'react-test-renderer';
import { byTestId, mount, opacityOf, rerender } from '../../__tests__/__fixtures__/render';
import { DialogCard, LayerSetOff, RisingSheet, Scrim } from '../../components/layers';
import { Toast } from '../../components/Toast';
import { FROST_CEILING_MS } from '../frostFirst';
import { GlassSinkContext, type GlassSink } from '../GlassPanel';

const mockCapture = jest.fn();
const mockMakeFrost = jest.fn();
jest.mock('@shopify/react-native-skia', () => ({ ...require('../../__tests__/__fixtures__/skiaMock').skiaMock(), makeImageFromView: (ref: unknown) => mockCapture(ref) }));
jest.mock('../frost', () => ({ ...jest.requireActual('../frost'), makeFrost: (...args: unknown[]) => mockMakeFrost(...args) }));

const SCREEN = { name: 'screen' } as never;
const sink: GlassSink = { set: () => true, remove: () => undefined, origin: () => ({ x: 0, y: 0 }), backdrop: () => SCREEN };
const FROST = { uri: 'data:image/png;base64,AAAA', width: 390, height: 844, cols: 1, rows: 1, pixels: new Uint8Array([0, 0, 0, 255]) };
const HEIGHT = 300;
const FADE_MS = 150;
const over = (el: React.ReactNode, by: GlassSink | null = sink) => <GlassSinkContext.Provider value={by}>{el}</GlassSinkContext.Provider>;
const sheet = (props: Partial<React.ComponentProps<typeof RisingSheet>> = {}) => <LayerSetOff><Scrim /><RisingSheet testID="s" onPull={() => undefined} {...props}><Text>א</Text></RisingSheet></LayerSetOff>;
const LAYERS = [
  ['sheet', 's.panel', 380, 0, (): React.ReactElement => sheet()],
  ['dialog', 'd', 300, 1, (): React.ReactElement => <DialogCard testID="d"><Text>א</Text></DialogCard>],
  ['toast', 'toast-panel', 300, 1, (): React.ReactElement => <Toast text="נשמר" place={{ bottom: 166 }} />],
] as const;

describe('the frosted picture comes before the rise', () => {
  let timing: jest.SpyInstance;
  let arrive: (shot: object | null) => void;
  let fail: (e: Error) => void;
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
    timing = jest.spyOn(Animated, 'timing');
    mockCapture.mockReset().mockImplementation(() => new Promise((ok, no) => { arrive = ok; fail = no; }));
    mockMakeFrost.mockReset().mockReturnValue(FROST);
  });
  afterEach(() => { timing.mockRestore(); jest.useRealTimers(); });

  /** The runs that bring the layer in: by where they go and how long they take. The sheet's scrim (300 to 1) is no run of the sheet (380 to 0). */
  const runs = (ms: number, to: number) => timing.mock.calls.filter(([, c]) => c.duration === ms && c.toValue === to);
  /** Open and laid out, with the picture still on its way. */
  function open(el: React.ReactElement, panel: string, env = {}, by: GlassSink | null = sink) {
    const m = mount(over(el, by), { blur: true, ...env });
    const node = m.root.findAll((n) => n.props?.testID === panel && n.instance && typeof n.instance.measureLayout === 'function')[0];
    if (node) node.instance.measureLayout = (_to: unknown, place: (...box: number[]) => void) => place(0, 400, 390, HEIGHT);
    act(() => byTestId(m.root, panel).props.onLayout?.({ nativeEvent: { layout: { width: 390, height: HEIGHT } } }));
    const body = m.root.findAll((n) => n.props?.testID === 'sheet-body' && typeof n.type === 'string')[0];
    if (body) act(() => body.props.onLayout({ nativeEvent: { layout: { width: 390, height: HEIGHT } } }));
    return m;
  }
  const picture = async (m: ReturnType<typeof mount>) => {
    await act(async () => { arrive({ dispose: () => undefined }); });
    act(() => byTestId(m.root, 'glass.frost.picture').props.onLoad());
  };

  describe.each(LAYERS)('a %s', (_kind, panel, ms, to, el) => {
    it('waits for it, and is glass from its first frame: the frost is there at full, with no fade of its own', async () => {
      const m = open(el(), panel);
      expect(runs(ms, to)).toHaveLength(0);
      await picture(m);
      expect(opacityOf(m.root, 'glass.frost')).toBe(1);
      expect(runs(FADE_MS, 1)).toHaveLength(0);
      expect(runs(ms, to)).toHaveLength(1);
      act(() => { jest.advanceTimersByTime(FROST_CEILING_MS * 2); });
      expect(runs(ms, to)).toHaveLength(1);
    });

    it('a picture that is late does not hold it: it sets off at the ceiling with the solid fill, and the frost fades in', async () => {
      const m = open(el(), panel);
      act(() => { jest.advanceTimersByTime(FROST_CEILING_MS - 1); });
      expect(runs(ms, to)).toHaveLength(0);
      act(() => { jest.advanceTimersByTime(1); });
      expect(runs(ms, to)).toHaveLength(1);
      await picture(m);
      expect(runs(FADE_MS, 1)).toHaveLength(1);
      expect(runs(ms, to)).toHaveLength(1);
    });

    it('a capture that fails, or gives nothing, lets it go at once', async () => {
      open(el(), panel);
      await act(async () => { fail(new Error('no view')); });
      expect(runs(ms, to)).toHaveLength(1);
      timing.mockClear();
      open(el(), panel);
      await act(async () => { arrive(null); });
      expect(runs(ms, to)).toHaveLength(1);
      timing.mockClear();
      mockMakeFrost.mockReturnValue(null);
      open(el(), panel);
      await act(async () => { arrive({ dispose: () => undefined }); });
      expect(runs(ms, to)).toHaveLength(1);
    });

    it('with blur off, or with no screen to picture, nothing is waited for', () => {
      open(el(), panel, { blur: false });
      expect(runs(ms, to)).toHaveLength(1);
      timing.mockClear();
      open(el(), panel, {}, null);
      expect(runs(ms, to)).toHaveLength(1);
      expect(mockCapture).not.toHaveBeenCalled();
    });

    it('reduced motion: it is there from the start, whatever the picture does', () => {
      const m = open(el(), panel, { reducedMotion: true });
      act(() => { jest.advanceTimersByTime(FROST_CEILING_MS * 2); });
      expect(timing).not.toHaveBeenCalled();
      expect(byTestId(m.root, panel)).toBeDefined();
    });

    it('gone before the picture came: it never sets off', () => {
      const m = open(el(), panel);
      rerender(m, over(<View />), { blur: true });
      timing.mockClear();
      act(() => { jest.advanceTimersByTime(FROST_CEILING_MS * 2); });
      expect(timing).not.toHaveBeenCalled();
    });
  });

  // T-1 (phone, 30 Dec): the scrim used to set off at the mount and stood dark over the screen while the sheet waited. In the prototype
  // the two start in one frame (:81, :82).
  const both = [expect.objectContaining({ toValue: 1, duration: 300 }), expect.objectContaining({ toValue: 0, duration: 380 })];
  const started = () => timing.mock.calls.map((c) => c[1]);
  it('the scrim sets off with its sheet, not before it: at the picture', async () => {
    const m = open(sheet(), 's.panel');
    expect(started()).toEqual([]);
    await act(async () => { arrive({ dispose: () => undefined }); });
    expect(started()).toEqual([]);
    act(() => byTestId(m.root, 'glass.frost.picture').props.onLoad());
    expect(started()).toEqual(both);
  });
  it('the scrim sets off with its sheet: at the ceiling, or at once when no picture is coming', () => {
    open(sheet(), 's.panel');
    act(() => { jest.advanceTimersByTime(FROST_CEILING_MS); });
    expect(started()).toEqual(both);
    timing.mockClear();
    open(sheet(), 's.panel', { blur: false });
    expect(started()).toEqual(both);
  });
  it('a sheet that closes before it set off has never darkened the screen', () => {
    const m = open(sheet(), 's.panel');
    rerender(m, over(sheet({ closing: true })), { blur: true });
    act(() => { jest.advanceTimersByTime(FROST_CEILING_MS * 2); });
    expect(runs(300, 1)).toHaveLength(0);
  });

  it('a sheet told to close while it waits only goes: no rise after it', () => {
    const m = open(sheet(), 's.panel');
    rerender(m, over(sheet({ closing: true })), { blur: true });
    act(() => { jest.advanceTimersByTime(FROST_CEILING_MS); });
    expect(runs(380, 0)).toHaveLength(0);
  });

  it('a toast whose time is up while it waits only goes', () => {
    const toast = (leaving: boolean) => <Toast text="נשמר" place={{ bottom: 166 }} leaving={leaving} />;
    const m = open(toast(false), 'toast-panel');
    rerender(m, over(toast(true)), { blur: true });
    act(() => { jest.advanceTimersByTime(FROST_CEILING_MS); });
    expect(runs(300, 1)).toHaveLength(0);
  });

  it('a sheet that grows while it waits stays under the edge of the window', () => {
    const m = open(sheet(), 's.panel');
    const setValue = jest.spyOn(Animated.Value.prototype, 'setValue');
    act(() => byTestId(m.root, 'sheet-body').props.onLayout({ nativeEvent: { layout: { width: 390, height: HEIGHT + 60 } } }));
    expect(setValue).toHaveBeenCalledWith(HEIGHT + 60);
    setValue.mockRestore();
    expect(runs(380, 0)).toHaveLength(0);
  });

  it("the drawing of Android's own sheet has no glass and does not wait", () => {
    const m = mount(over(<RisingSheet system onPull={() => undefined}><Text>א</Text></RisingSheet>), { blur: true });
    act(() => byTestId(m.root, 'sheet-body').props.onLayout({ nativeEvent: { layout: { width: 390, height: HEIGHT } } }));
    expect(runs(380, 0)).toHaveLength(1);
  });
});
