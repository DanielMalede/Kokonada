// A layer closed while the keyboard is up. The keyboard goes as the layer does, so a layer that stood on it dropped to the bottom edge
// in the middle of its way out, and the frosted picture it kept was still the one for the place above: it goes from where it stood.
import React from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { LayerExitHost, useLeaveLayer } from '../../../design/pg/components/layers';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { ErasureDialog, Sheet, UiProvider } from '../primitives';

const act = (fn: () => unknown) => ReactTestRenderer.act(async () => { await fn(); });
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => { for (const r of mounted.splice(0)) await act(() => r.unmount()); jest.restoreAllMocks(); });

const KEYBOARD = 260;
const HEIGHT = 300;
let leave: (close: () => void) => void;
const Page = () => { leave = useLeaveLayer().leave; return null; };
const at = (keyboard: number, el: React.ReactNode) => (
  <SystemInsetsContext.Provider value={{ top: 24, bottom: 0, start: 0, end: 0, keyboard }}>
    <UiProvider theme="night" lang="he">{el}<Page /><LayerExitHost /></UiProvider>
  </SystemInsetsContext.Provider>
);
const SHEET = <Sheet key="s" onClose={() => {}}><Text>א</Text></Sheet>;
const DIALOG = <ErasureDialog key="d" title="ב" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />;

describe.each([['sheet', SHEET], ['dialog', DIALOG]] as const)('a %s over the keyboard', (kind, layer) => {
  let runs: { to: number; end: () => void }[];
  beforeEach(() => {
    runs = [];
    jest.spyOn(Animated, 'timing').mockImplementation((value, c) => ({
      start: (done?: (r: { finished: boolean }) => void) => { runs.push({ to: c.toValue as number, end: () => { (value as Animated.Value).setValue(c.toValue as number); done?.({ finished: true }); } }); },
      stop: () => undefined, reset: () => undefined,
    }) as never);
  });
  /** Where the layer's glass stands: how far above the bottom edge, and how high it may be. */
  const place = (root: ReactTestRenderer.ReactTestInstance) => {
    const glass = root.findAllByType(GlassPanel).filter((n) => n.props.usage === `${kind}s`)[0];
    let up = glass.parent!;
    while (StyleSheet.flatten(up.props.style)?.bottom === undefined) up = up.parent!;
    return [StyleSheet.flatten(up.props.style).bottom, StyleSheet.flatten(glass.props.style).maxHeight];
  };
  async function open() {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(() => { r = ReactTestRenderer.create(at(KEYBOARD, layer)); });
    mounted.push(r);
    const body = r.root.findAll((n) => n.props.testID === 'sheet-body' && typeof n.type === 'string')[0];
    if (body) await act(() => body.props.onLayout({ nativeEvent: { layout: { height: HEIGHT } } }));
    await act(() => runs.splice(0).forEach((x) => x.end()));
    return { r, show: (keyboard: number, el: React.ReactNode) => act(() => r.update(at(keyboard, el))) };
  }

  it('closed by the store: what goes is where it stood, also once the keyboard is down', async () => {
    const { r, show } = await open();
    const stood = place(r.root);
    expect(stood[0]).toBe(KEYBOARD);
    await show(KEYBOARD, null);
    const going = () => r.root.findAll((n) => n.props.testID === `${kind}-leaving-picture` && typeof n.type === 'string')[0];
    expect(place(going())).toEqual(stood);
    if (kind === 'sheet') { // and it falls out of the screen from there
      let dock = r.root.findAllByType(GlassPanel)[0].parent!;
      while (!StyleSheet.flatten(dock.props.style)?.transform) dock = dock.parent!;
      const y = (StyleSheet.flatten(dock.props.style) as any).transform[0].translateY;
      expect(y.__getValue ? y.__getValue() : y).toBe(0);
      const range = y._config?.outputRange;
      if (range) expect(range).toEqual([HEIGHT + KEYBOARD, 0]);
    }
    await show(0, null);
    expect(place(going())).toEqual(stood);
  });

  it('closed by the person: it stays on its place while it goes, and follows the keyboard again if it was not closed', async () => {
    const { r, show } = await open();
    const stood = place(r.root);
    await act(() => leave(() => undefined));
    if (kind === 'sheet') expect(runs[0].to).toBe(HEIGHT + KEYBOARD);
    await show(0, layer);
    expect(place(r.root)).toEqual(stood);
    await act(() => runs.splice(0).forEach((x) => x.end()));
    await act(() => new Promise<void>((ok) => { setTimeout(ok, 80); }));
    expect(place(r.root)[0]).toBe(0);
  });
});
