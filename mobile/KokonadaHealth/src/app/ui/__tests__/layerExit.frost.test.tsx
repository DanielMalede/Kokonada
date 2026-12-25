// A glass sheet or dialog keeps its frosted picture on its way out (cost audit, RA-1). The copy that goes is a tree of its own: it used
// to start with the solid fill, picture the whole screen again and fade the new frost in while it fell.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { LayerExitHost } from '../../../design/pg/components/layers';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../../../design/pg/glass/GlassPanel';
import { FROST_CEILING_MS } from '../../../design/pg/glass/frostFirst';
import { opacityOf } from '../../../design/pg/__tests__/__fixtures__/render';
import { ErasureDialog, Sheet, UiProvider } from '../primitives';

const mockCapture = jest.fn();
const mockMakeFrost = jest.fn();
jest.mock('@shopify/react-native-skia', () => ({ ...require('../../../design/pg/__tests__/__fixtures__/skiaMock').skiaMock(), makeImageFromView: (ref: unknown) => mockCapture(ref) }));
jest.mock('../../../design/pg/glass/frost', () => ({ ...jest.requireActual('../../../design/pg/glass/frost'), makeFrost: (...args: unknown[]) => mockMakeFrost(...args) }));

const act = (fn: () => unknown) => ReactTestRenderer.act(async () => { await fn(); });
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => { for (const r of mounted.splice(0)) await act(() => r.unmount()); });

const URI = 'data:image/png;base64,AAAA';
// One view for as long as the surface lives, as ScreenSurface gives its own ref: an object made on each call would be a new screen to picture.
const SCREEN = { name: 'screen' } as never;
const sink: GlassSink = { set: () => true, remove: () => undefined, origin: () => ({ x: 0, y: 0 }), backdrop: () => SCREEN };
const tree = (el: React.ReactNode, owner: string) => <UiProvider theme="night" lang="he"><GlassSinkContext.Provider value={sink}>{el}<LayerExitHost owner={owner} /></GlassSinkContext.Provider></UiProvider>;
const LAYERS = [
  ['sheet', 'sheet-leaving', <Sheet key="s" onClose={() => {}}><Text>א</Text></Sheet>],
  ['dialog', 'dialog-leaving', <ErasureDialog key="d" title="ב" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />],
] as const;

describe.each(LAYERS)('a %s that closes', (_kind, leavingId, layer) => {
  let arrive: (shot: object) => void;
  beforeEach(() => {
    mockCapture.mockReset().mockImplementation(() => new Promise((ok) => { arrive = ok; }));
    mockMakeFrost.mockReset().mockReturnValue({ uri: URI, width: 390, height: 844, cols: 1, rows: 1, pixels: new Uint8Array([0, 0, 0, 255]) });
  });
  const hosts = (root: ReactTestRenderer.ReactTestInstance, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

  /** The layer, open and laid out; `frosted` once its picture has been taken and is on the screen. */
  async function open(frosted: boolean) {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(() => { r = ReactTestRenderer.create(tree(layer, 'u1')); });
    mounted.push(r);
    const panel = r.root.findAllByType(GlassPanel)[0].findAll((n) => n.instance && typeof n.instance.measureLayout === 'function' && n.props.onLayout)[0];
    panel.instance.measureLayout = (_to: unknown, place: (...box: number[]) => void) => place(0, 400, 390, 444);
    await act(() => panel.props.onLayout({ nativeEvent: { layout: { width: 390, height: 444 } } }));
    if (frosted) {
      await act(() => arrive({ dispose: () => undefined }));
      await act(() => hosts(r.root, 'glass.frost.picture')[0].props.onLoad());
    }
    return { r, close: (owner = 'u1') => act(() => r.update(tree(null, owner))) };
  }

  it('wears the same frost, at full, in the same place, from its first frame, and never pictures the screen again', async () => {
    const { r, close } = await open(true);
    const before = hosts(r.root, 'glass.frost.picture')[0].props;
    expect(mockCapture).toHaveBeenCalledTimes(1); // while it was open
    mockCapture.mockClear();
    await close();
    const going = hosts(r.root, leavingId)[0];
    const [picture] = hosts(going, 'glass.frost.picture');
    expect(picture.props.source).toEqual({ uri: URI });
    expect(StyleSheet.flatten(picture.props.style)).toEqual(StyleSheet.flatten(before.style));
    expect(opacityOf(going, 'glass.frost')).toBe(1);
    expect(mockCapture).not.toHaveBeenCalled(); // from the close on
  });

  it('closed before its frost was on the screen, it goes with the solid fill it had, and pictures nothing', async () => {
    const { r, close } = await open(false);
    expect(mockCapture).toHaveBeenCalledTimes(1);
    mockCapture.mockClear();
    await act(() => new Promise<void>((ok) => { setTimeout(() => ok(), FROST_CEILING_MS + 60); })); // it set off without it
    await close();
    expect(hosts(r.root, leavingId)).toHaveLength(1);
    expect(hosts(r.root, 'glass.frost.picture')).toHaveLength(0);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('closed while it still waits for its frost it was never seen, so nothing of it goes (UI-1170)', async () => {
    const { r, close } = await open(false);
    await close();
    expect(hosts(r.root, leavingId)).toHaveLength(0);
    await act(() => arrive({ dispose: () => undefined }));
    expect(hosts(r.root, leavingId)).toHaveLength(0);
  });

  it('pictures the screen once for as long as it is open, however often it is laid out or drawn again', async () => {
    const { r } = await open(true);
    await act(() => r.update(tree(React.cloneElement(layer), 'u1')));
    const panel = r.root.findAllByType(GlassPanel)[0].findAll((n) => n.instance && typeof n.instance.measureLayout === 'function' && n.props.onLayout)[0];
    await act(() => panel.props.onLayout({ nativeEvent: { layout: { width: 390, height: 420 } } }));
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('under another account nothing of it is kept, its frost included', async () => {
    const { r, close } = await open(true);
    await close('u2');
    expect(hosts(r.root, leavingId)).toHaveLength(0);
    expect(hosts(r.root, 'glass.frost.picture')).toHaveLength(0);
    await act(() => r.update(tree(null, 'u1')));
    expect(hosts(r.root, 'glass.frost.picture')).toHaveLength(0);
  });
});
