// UI-714: on a short phone or at large text the ink's quiet bands follow the screen's own text: a title says where it ends, a
// pinned footer and the board say where they stand, and the canvas holds its dimming to there. On a phone of the usual height at
// 100% text nothing is asked and nothing is given, so the picture is the one it was.
import React from 'react';
import { Text, View } from 'react-native';
import { act } from 'react-test-renderer';
import { mount, rerender, type Mounted } from '../../__tests__/__fixtures__/render';
import { PGText } from '../../components/PGText';
import { DialogCard, LayerExitHost, LayerExitProvider, useLeaving } from '../../components/layers';
import { InkCanvas } from '../../ink/InkCanvas';
import { ScreenSurface } from '../ScreenSurface';
import { useQuietFoot, useQuietText } from '../quietText';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const layout = (width: number, height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height } } });
const host = (m: Mounted, id: string) => m.root.findAll((n) => n.props?.testID === id && typeof n.type === 'string')[0];
const lay = (m: Mounted, id: string, width: number, height: number) => act(() => host(m, id).props.onLayout?.(layout(width, height)));
const bandsOf = (m: Mounted) => { const { quietTop, quietBottom } = m.root.findByType(InkCanvas).props; return { top: quietTop, bottom: quietBottom }; };

function Title({ id = 'title' }: { id?: string }) {
  return <PGText step="voice.m" accessibilityRole="header" testID={id}>x</PGText>;
}
function Foot({ present = true }: { present?: boolean }) {
  const onLayout = useQuietFoot(present);
  return present ? <View testID="foot" onLayout={onLayout} /> : null;
}
/** Every text says where it lies on the surface, as the phone's own measureLayout does. */
function placed(m: Mounted, id: string, y: number, height: number): void {
  const node = m.root.findAll((n) => n.props?.testID === id && n.instance && typeof n.instance.measureLayout === 'function')[0];
  node.instance.measureLayout = (_root: unknown, done: (x: number, y: number, w: number, h: number) => void) => done(22, y, 300, height);
}

const screen = (kids: React.ReactNode) => <ScreenSurface screen="vault">{kids}</ScreenSurface>;
function shown(kids: React.ReactNode, width: number, height: number, fontScale: number): Mounted {
  const m = mount(screen(kids), { widthDp: width, fontScale });
  lay(m, 'screenSurface', width, height);
  return m;
}

describe('the bands follow the text of the screen (UI-714)', () => {
  it.each([[384, 832], [390, 844]])('%s by %s at 100%% text: no text is measured and the canvas is given nothing', (w, h) => {
    const m = shown(<><Title /><Foot /></>, w, h, 1);
    expect(host(m, 'title').props.onLayout).toBeUndefined();
    expect(host(m, 'foot').props.onLayout).toBeUndefined();
    expect(bandsOf(m)).toEqual({ top: undefined, bottom: undefined });
  });

  it.each([[384, 832, 1.3], [384, 832, 2], [360, 640, 1], [320, 568, 1], [320, 568, 2]])('%s by %s at text %s: the canvas is told where the title ends and the footer starts', (w, h, k) => {
    const m = shown(<><Title /><Foot /></>, w, h, k);
    placed(m, 'title', 60, 180);
    lay(m, 'title', 300, 180);
    lay(m, 'foot', w, 260);
    expect(bandsOf(m)).toEqual({ top: 240, bottom: h - 260 });
  });

  it('a heading lower down the screen is not its title', () => {
    const m = shown(<><Title /><Title id="later" /></>, 360, 640, 2);
    placed(m, 'title', 60, 40);
    placed(m, 'later', 330, 40);
    lay(m, 'title', 300, 40);
    lay(m, 'later', 300, 40);
    expect(bandsOf(m).top).toBe(100);
  });

  it('what leaves the screen is forgotten: the footer, then the title', () => {
    const m = shown(<><Title /><Foot /></>, 360, 640, 1);
    placed(m, 'title', 60, 180);
    lay(m, 'title', 300, 180);
    lay(m, 'foot', 360, 260);
    rerender(m, screen(<><Title /><Foot present={false} /></>), { widthDp: 360 });
    expect(bandsOf(m)).toEqual({ top: 240, bottom: undefined });
    rerender(m, screen(<Text>y</Text>), { widthDp: 360 });
    expect(bandsOf(m)).toEqual({ top: undefined, bottom: undefined });
  });

  it('a screen that lays itself out says its own numbers (the board), and the furthest of two wins', () => {
    const Board = ({ top, bottom }: { top?: number; bottom?: number }) => { useQuietText({ top, bottom }); return null; };
    const m = shown(<><Board top={244} bottom={420} /><Board top={230} /></>, 360, 640, 1);
    expect(bandsOf(m)).toEqual({ top: 244, bottom: 420 });
  });

  // UI-1172: the picture of a closed layer has no layer round its title any more, so nothing but its own frame says it is not the screen's.
  describe.each([['content', false], ['overlays, as the app has it', true]])('the copy that goes, its host among the %s', (_where, over) => {
    const LeavingSheet = () => { useLeaving(() => ({ y: 0, scroll: 0, frame: { children: <Title id="gone" /> } })); return null; };
    it.each([
      ['a sheet that falls', 'sheet-leaving', <LeavingSheet key="layer" />],
      ['a dialog that goes', 'dialog-leaving', <DialogCard key="layer"><Title id="gone" /></DialogCard>],
    ])('%s does not move the band with its title', (_name, id, layer) => {
      const exit = <LayerExitHost key="host" />;
      const tree = (open: React.ReactNode) => (
        <LayerExitProvider><ScreenSurface screen="vault" overlays={over ? <>{open}{exit}</> : null}><Title />{over ? null : <>{open}{exit}</>}</ScreenSurface></LayerExitProvider>
      );
      const env = { widthDp: 360, fontScale: 2 };
      const m = mount(tree(layer), env);
      lay(m, 'screenSurface', 360, 640);
      placed(m, 'title', 60, 40);
      lay(m, 'title', 300, 40);
      expect(bandsOf(m).top).toBe(100);
      rerender(m, tree(null), env);
      expect(host(m, id)).toBeDefined();
      placed(m, 'gone', 150, 110);
      lay(m, 'gone', 300, 110);
      expect(bandsOf(m).top).toBe(100);
    });
  });

  it('outside a surface nothing is asked of a text', () => {
    const m = mount(<Title />, { fontScale: 2 });
    expect(host(m, 'title').props.onLayout).toBeUndefined();
  });
});
