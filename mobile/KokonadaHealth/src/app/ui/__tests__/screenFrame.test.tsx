// The masks of a scrolling screen (docs/build-plan/prototype.html :103-107): under the status bar once it is scrolled past 4,
// and over the tab bar only where there is one. What lies under the clear end of a mask is outside the list altogether.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { GlassScrollView } from '../../../design/pg/glass/GlassScrollView';
import { ScreenFrame, UiProvider } from '../primitives';
import { SurfaceScreenContext } from '../surfaceScreen';

async function frame(screen: 'archive' | 'vault' | null, footer?: React.ReactNode, miniShown?: boolean) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(<UiProvider theme="night" lang="he"><SurfaceScreenContext.Provider value={screen}><ScreenFrame footer={footer} miniShown={miniShown}><Text>a</Text></ScreenFrame></SurfaceScreenContext.Provider></UiProvider>);
  });
  const { fadeTop, fadeBottom, style } = r.root.findByType(GlassScrollView).props;
  const { marginTop, marginBottom } = StyleSheet.flatten(style);
  await ReactTestRenderer.act(async () => r.unmount());
  return { fades: [fadeTop, fadeBottom], margins: [marginTop, marginBottom] };
}

const end = (f: Awaited<ReturnType<typeof frame>>) => [f.fades[1], f.margins[1]];

describe('the masks of a scrolling screen', () => {
  it('over the tab bar: clear at 84 from the bottom, whole at 170; under the status bar clear at 34, whole at 84', async () => {
    expect(await frame('archive')).toEqual({ fades: [50, 86], margins: [34, 84] });
  });
  it('over the mini player: clear at 156 from the bottom, whole at 220 (:104-105)', async () => {
    expect(await frame('archive', undefined, true)).toEqual({ fades: [50, 64], margins: [34, 156] });
  });
  it('a screen without the bar, or with a button pinned under its list, runs to its own end', async () => {
    expect(end(await frame('vault'))).toEqual([0, 0]);
    expect(end(await frame('archive', <Text>f</Text>))).toEqual([0, 0]);
  });
});
