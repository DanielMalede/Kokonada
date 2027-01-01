// The root's offline bar (prototype :693): while there is no connection one bar stands over every screen but the splash, at 46
// from the top and 16 from each side, with the words of the screen under it (offlineLineOf), and the screens know it is up
// (BannerContext): the board then draws no bar of its own.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import type { Screen } from '../../../state/v3/appStore';
import { PebbleRoot } from '../PebbleRoot';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
async function mountAt(screen: Screen, state: (s: any) => Record<string, unknown> = () => ({})) {
  const h = await harness();
  h.s().go('session');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  await act(() => h.store.setState({ screen, ...state(h.s()) } as never));
  return { h, r };
}

describe('the root\'s offline bar', () => {
  it('on the board: at 46, sides 16, the line by Spotify, and the board draws none of its own', async () => {
    const { h, r } = await mountAt('session', (s) => ({ device: { ...s.device, spotify: 'connected' } }));
    expect(host(r.root, 'offline-bar')).toHaveLength(0);
    await act(() => h.store.setState({ online: false }));
    const bar = host(r.root, 'offline-bar');
    expect(bar).toHaveLength(1);
    expect(StyleSheet.flatten(bar[0].props.style)).toMatchObject({ position: 'absolute', top: 46, start: 16, end: 16 });
    expect(texts(bar[0])).toContain('אין חיבור. נקודות חדשות יישמרו כשהחיבור יחזור.');
    expect(host(r.root, 'board-banner')).toHaveLength(0);
    await act(() => h.store.setState({ device: { ...h.s().device, spotify: 'not_connected' } }));
    expect(texts(host(r.root, 'offline-bar')[0])).toContain('אין חיבור. נקודות חדשות נשמרות במכשיר ויעלו כשהחיבור יחזור.');
    await act(() => h.store.setState({ online: true }));
    expect(host(r.root, 'offline-bar')).toHaveLength(0);
  });
  it('on "אישי" the plain line', async () => {
    const { h, r } = await mountAt('you');
    await act(() => h.store.setState({ online: false }));
    expect(texts(host(r.root, 'offline-bar')[0])).toContain('אין חיבור כרגע.');
  });
});
