// UI-1150 (rows 10), prototype L507 and L582: the strap on the connect screen and on "אישי". Connected: "מחוברת · {hr} לדקה" and a ✓ on the connect
// screen with nothing to press (disconnecting is on "אישי"), "מחוברת" and "ניתוק" there; a strap that lost its link or has no Bluetooth permission says so
// on both screens; before the consent the connect row is words alone. Services are disconnectable from "אישי" and "הגדרות מוזיקה", never only here.
import React from 'react';
import { act, byTestId, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ConnectScreen } from '../ConnectScreen';
import { YouScreen } from '../../../P9/v3/YouScreen';
import { t } from '../../../../i18n/v3/t';
import { isolated } from '../../../../i18n/v3/format';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

async function strapped(over: { granted?: boolean } = {}) {
  const h = await harness({ granted: over.granted ?? true });
  h.device.sp.status = 'connected';
  h.device.hc.granted = 'all';
  await act(() => h.s().strapPicked());
  await flush();
  expect(h.s().device.strap.name).toBe('HRM-Pro');
  return h;
}
const setDevice = (h: Awaited<ReturnType<typeof harness>>, d: Record<string, unknown>) => act(async () => { h.store.setState((st) => ({ device: { ...st.device, ...d } })); });

describe('the connect screen', () => {
  it('a connected strap shows the live number and a check, and nothing to press; nothing connected has a disconnect here', async () => {
    const h = await strapped();
    await act(async () => { h.store.setState({ liveHr: { bpm: 72, at: Date.now() } }); });
    const r = await h.mount(<ConnectScreen />);
    expect(texts(r.root)).toContain(he('connect.strap.onLive', { bpm: 72 }));
    for (const id of ['connect-spotify-off', 'connect-hc-off', 'connect-strap-off', 'connect-strap']) expect([id, byTestId(r.root, id).length]).toEqual([id, 0]);
    expect(r.root.findAll((n) => n.props.testID === 'connect-done' && typeof n.type === 'string')).toHaveLength(2); // Health Connect and the strap
  });

  it('with no fresh reading the strap row names the device instead of a number that stopped', async () => {
    const h = await strapped();
    await act(async () => { h.store.setState({ liveHr: { bpm: 72, at: Date.now() - 120_000 } }); });
    const r = await h.mount(<ConnectScreen />);
    expect(texts(r.root)).toContain(he('connect.strap.on', { name: isolated('HRM-Pro') }));
    expect(texts(r.root)).not.toContain(he('connect.strap.onLive', { bpm: 72 }));
  });

  it('a strap that went quiet says it disconnected and offers "לחבר שוב"', async () => {
    const h = await strapped();
    await setDevice(h, { strapSeenAt: Date.now() - 5 * 60_000 });
    const r = await h.mount(<ConnectScreen />);
    expect(texts(r.root)).toContain(he('connect.strap.lost'));
    const b = byTestId(r.root, 'connect-strap');
    expect(b).toHaveLength(1);
    expect(b[0].props.accessibilityLabel).toBe(`${he('connect.strap.relink')}, ${he('connect.strap')}`);
  });

  it('no Bluetooth permission says so and offers "להגדרות"', async () => {
    const h = await strapped();
    await setDevice(h, { strapBlocked: true });
    const r = await h.mount(<ConnectScreen />);
    expect(texts(r.root)).toContain(he('vault.strap.noBt'));
    expect(byTestId(r.root, 'connect-strap-settings')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('connect.hc.settings'));
  });

  it('before the consent the strap row is words alone: "נפתח אחרי ההסכמה" and no button', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    const r = await h.mount(<ConnectScreen />);
    expect(texts(r.root)).toContain(he('connect.strap.afterConsent'));
    expect(byTestId(r.root, 'connect-strap')).toHaveLength(0);
  });
});

describe('"אישי"', () => {
  it('a connected strap says "מחוברת" and offers "ניתוק"', async () => {
    const h = await strapped();
    const r = await h.mount(<YouScreen />);
    expect(texts(r.root)).toContain(he('connect.strap.on', { name: isolated('HRM-Pro') }));
    expect(byTestId(r.root, 'you-strap-off')).toHaveLength(1);
    expect(byTestId(r.root, 'you-strap')).toHaveLength(0);
  });

  it('a lost strap says so with "לחבר שוב", and "ניתוק" stays', async () => {
    const h = await strapped();
    await setDevice(h, { strapSeenAt: Date.now() - 5 * 60_000 });
    const r = await h.mount(<YouScreen />);
    expect(texts(r.root)).toContain(he('connect.strap.lost'));
    expect(texts(r.root)).toContain(he('connect.strap.relink'));
    expect(byTestId(r.root, 'you-strap-off')).toHaveLength(1);
  });

  it('no Bluetooth permission: its sentence and "להגדרות"; "ניתוק" stays', async () => {
    const h = await strapped();
    await setDevice(h, { strapBlocked: true });
    const r = await h.mount(<YouScreen />);
    expect(texts(r.root)).toContain(he('vault.strap.noBt'));
    expect(byTestId(r.root, 'you-strap-settings')).toHaveLength(1);
    expect(byTestId(r.root, 'you-strap-off')).toHaveLength(1);
  });

  it('before the consent there is no "חיבור" for the strap (L582)', async () => {
    const h = await harness();
    const r = await h.mount(<YouScreen />);
    expect(texts(r.root)).toContain(he('connect.strap.afterConsent'));
    expect(byTestId(r.root, 'you-strap')).toHaveLength(0);
    expect(byTestId(r.root, 'you-strap-off')).toHaveLength(0);
  });
});
