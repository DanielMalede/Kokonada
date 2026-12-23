// The masks of a scrolling screen (docs/build-plan/prototype.html :103-107): under the status bar once it is scrolled past 4,
// and over the tab bar only where there is one. What lies under the clear end of a mask is outside the list altogether.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { GlassScrollView } from '../../../design/pg/glass/GlassScrollView';
import { ScreenFrame, UiProvider } from '../primitives';
import { SurfaceScreenContext } from '../surfaceScreen';

async function frame(screen: 'archive' | 'vault' | null, footer?: React.ReactNode) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(<UiProvider theme="night" lang="he"><SurfaceScreenContext.Provider value={screen}><ScreenFrame footer={footer}><Text>a</Text></ScreenFrame></SurfaceScreenContext.Provider></UiProvider>);
  });
  const { fadeTop, fadeBottom, style } = r.root.findByType(GlassScrollView).props;
  const { marginTop, marginBottom } = StyleSheet.flatten(style);
  await ReactTestRenderer.act(async () => r.unmount());
  return { fadeTop, fadeBottom, marginTop, marginBottom };
}

describe('the masks of a scrolling screen', () => {
  it('over the tab bar: clear at 84 from the bottom, whole at 170; under the status bar clear at 34, whole at 84', async () => {
    expect(await frame('archive')).toEqual({ fadeTop: 50, fadeBottom: 86, marginTop: 34, marginBottom: 84 });
  });
  it('a screen without the bar, or with a button pinned under its list, runs to its own end', async () => {
    expect(await frame('vault')).toMatchObject({ fadeBottom: 0, marginBottom: 0 });
    expect(await frame('archive', <Text>f</Text>)).toMatchObject({ fadeBottom: 0, marginBottom: 0 });
  });
});
