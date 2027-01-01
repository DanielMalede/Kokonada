// The plain screens (crash, update, server down) stand in the surface's own frame, which on an edge-to-edge Android runs under
// the navigation bar, so their bottom margin is the prototype's 48 plus the bar's inset: with three buttons the block no longer
// sits too low. They are also what the app shows when it failed, so every provider may be missing and they must still draw.
import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { UiProvider } from '../../../../app/ui/primitives';
import { act, render, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/surfaceFrame';
import { SystemInsetsContext, type SystemInsets } from '../../../../design/v2/insets/systemInsets';
import { CrashScreen } from '../CrashScreen';
import { DownScreen } from '../DownScreen';
import { UpdateScreen } from '../UpdateScreen';
import { PLAIN, blockTop, plainBox } from '../plainMetrics';

const noop = () => undefined;
const win = () => Dimensions.get('window');
const NAV = 48;
const insets = (bottom: number): SystemInsets => ({ top: 24, bottom, start: 0, end: 0, keyboard: 0 });
const surface = (height: number): SurfaceFrame => ({ width: win().width, height, place: { cx: 195, cy: 300, r: 84, opacity: 1 } });
const block = (root: Node, id: string) => StyleSheet.flatten(root.findAll((n) => n.props.testID === id)[0].props.style) as { top: number; bottom: number };

describe('plainBox', () => {
  it('inside a surface: its height, and the prototype\'s margin plus the bar', () => {
    expect(plainBox({ height: 800 }, { height: 856 }, 48)).toEqual({ height: 856, bottom: PLAIN.bottom + 48 });
  });
  it('with no surface: the window and the prototype\'s margin alone, whatever the inset says', () => {
    expect(plainBox({ height: 800 }, null, 48)).toEqual({ height: 800, bottom: PLAIN.bottom });
  });
  it('a surface with no inset provider is the margin alone; a nonsense frame or inset is ignored', () => {
    expect(plainBox({ height: 800 }, { height: 856 }, null)).toEqual({ height: 856, bottom: PLAIN.bottom });
    expect(plainBox({ height: 800 }, { height: Number.NaN }, 48)).toEqual({ height: 800, bottom: PLAIN.bottom });
    expect(plainBox({ height: 800 }, { height: 0 }, 48)).toEqual({ height: 800, bottom: PLAIN.bottom });
    expect(plainBox({ height: 800 }, { height: 856 }, -4)).toEqual({ height: 856, bottom: PLAIN.bottom });
    expect(plainBox({ height: 800 }, { height: 856 }, Number.POSITIVE_INFINITY)).toEqual({ height: 856, bottom: PLAIN.bottom });
  });
});

describe('the plain screens clear the navigation bar', () => {
  const H = () => win().height + NAV;
  const inSurface = (el: React.ReactElement) => (
    <UiProvider theme="night" lang="he">
      <SurfaceFrameContext.Provider value={surface(H())}>
        <SystemInsetsContext.Provider value={insets(NAV)}>{el}</SystemInsetsContext.Provider>
      </SurfaceFrameContext.Provider>
    </UiProvider>
  );
  const bare = (el: React.ReactElement) => <UiProvider theme="night" lang="he">{el}</UiProvider>;

  it('update and down: the block starts at the surface\'s fraction and ends 48 + the bar above the bottom', async () => {
    for (const [id, el] of [
      ['update', <UpdateScreen key="u" haveVersion="1.0.3" needVersion="1.1.0" onUpdate={noop} onSupport={noop} />],
      ['down', <DownScreen key="d" canContinue onRetry={noop} onContinue={noop} />],
    ] as const) {
      const r = await render(inSurface(el));
      expect(block(r.root, `${id}-block`)).toMatchObject({ top: blockTop(H()), bottom: PLAIN.bottom + NAV });
    }
  });

  it('update and down without any surface or inset provider: they draw, in the window, with the prototype\'s margin', async () => {
    for (const [id, el] of [
      ['update', <UpdateScreen key="u" haveVersion="1.0.3" needVersion="1.1.0" onUpdate={noop} onSupport={noop} />],
      ['down', <DownScreen key="d" canContinue onRetry={noop} onContinue={noop} />],
    ] as const) {
      const r = await render(bare(el));
      expect(block(r.root, `${id}-block`)).toMatchObject({ top: blockTop(win().height), bottom: PLAIN.bottom });
    }
  });

  it('the crash screen measures its own view: taller than the window by the bar, it clears the bar', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} />);
    await act(() => r.root.findAll((n) => n.props.testID === 'crash')[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: win().width, height: H() } } }));
    expect(block(r.root, 'crash-block')).toMatchObject({ top: blockTop(H()), bottom: PLAIN.bottom + NAV });
  });

  it('a measurement that is nonsense (0, the window itself) leaves the window and the prototype\'s margin', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} />);
    for (const height of [0, win().height]) {
      await act(() => r.root.findAll((n) => n.props.testID === 'crash')[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: win().width, height } } }));
      expect(block(r.root, 'crash-block')).toMatchObject({ top: blockTop(win().height), bottom: PLAIN.bottom });
    }
  });

  it('the crash screen with nothing above it at all (no UiProvider, no surface, no insets) still draws, with its buttons', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} />);
    expect(block(r.root, 'crash-block')).toMatchObject({ top: blockTop(win().height), bottom: PLAIN.bottom });
    expect(r.root.findAll((n) => n.props.testID === 'crash-reopen').length).toBeGreaterThan(0);
  });
});
