// The server-down screen at the start (V.down, prototype:889): while the store says the server did not answer the start, the
// root draws DownScreen over every screen, without the tab bar, except behind the Kokonada lock, where nothing of the app is
// drawn. Retry and "continue without the server" are the store's.
import React from 'react';
import { act } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { DownScreen } from '../../../pages/P13/v3/DownScreen';
import { PebbleRoot } from '../PebbleRoot';

async function mountWith(state: Record<string, unknown> | ((s: any) => Record<string, unknown>)) {
  const h = await harness();
  h.s().go('session');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  await act(() => h.store.setState((typeof state === 'function' ? state(h.s()) : state) as never));
  return { h, r };
}
const tabs = (root: any) => root.findAll((n: any) => n.props.testID === 'tabs');

describe('the server-down screen at the start', () => {
  it('draws over the board without the tab bar while the start is down', async () => {
    const { r } = await mountWith({ startDown: 'down' });
    const down = r.root.findAllByType(DownScreen);
    expect(down).toHaveLength(1);
    expect(down[0].props.kind).toBe('server');
    expect(down[0].props.busy).toBe(false);
    expect(tabs(r.root)).toHaveLength(0);
  });
  // UI-1159: Android's own captive-portal flag (the store's downKind) draws the prototype's captive variant; the offline bar, which the
  // phone's lack of a validated connection would draw too, is not drawn over it (the screen already says so).
  it('a network with a sign-in page is the captive variant, with no offline bar over it', async () => {
    const { r } = await mountWith({ startDown: 'down', downKind: 'captive', online: false });
    expect(r.root.findByType(DownScreen).props.kind).toBe('captive');
    expect(r.root.findAll((n: any) => n.props.testID === 'offline-bar')).toHaveLength(0);
  });
  it('a retry under way is busy', async () => {
    const { r } = await mountWith({ startDown: 'retrying' });
    expect(r.root.findByType(DownScreen).props.busy).toBe(true);
  });
  // The store's own answers, through the real store (the screen's actions are the store's first snapshot, so a spy on a later
  // snapshot would never be called): continuing leaves the screen; retrying leaves 'down' for the retry.
  it('"continue without the server" is the store\'s: the board is back', async () => {
    const { h, r } = await mountWith((st) => ({ startDown: 'down', device: { ...st.device, spotify: 'connected' } }));
    const d = r.root.findByType(DownScreen).props;
    expect(d.canContinue).toBe(true);
    await act(() => d.onContinue());
    expect(h.s().startDown).toBe('no');
    expect(r.root.findAllByType(DownScreen)).toHaveLength(0);
  });
  it('"try again" is the store\'s retry', async () => {
    const { h, r } = await mountWith({ startDown: 'down' });
    await act(async () => { r.root.findByType(DownScreen).props.onRetry(); });
    expect(h.s().startDown).not.toBe('down');
  });
  it('behind the lock nothing of it is drawn', async () => {
    const { r } = await mountWith({ startDown: 'down', locked: true });
    expect(r.root.findAllByType(DownScreen)).toHaveLength(0);
  });
  it('once the start answers, the board is back', async () => {
    const { h, r } = await mountWith({ startDown: 'down' });
    await act(() => h.store.setState({ startDown: 'no' }));
    expect(r.root.findAllByType(DownScreen)).toHaveLength(0);
    expect(tabs(r.root).length).toBeGreaterThan(0);
  });
});
