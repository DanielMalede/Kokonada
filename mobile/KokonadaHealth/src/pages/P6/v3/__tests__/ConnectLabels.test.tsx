// A11Y-11: "connect" and "disconnect" are the same words for three different things; a control list or Voice Access needs the name.
import React from 'react';
import { byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { ConnectScreen } from '../ConnectScreen';

async function open(connected: boolean) {
  const h = await harness({ granted: true });
  h.device.sp.status = connected ? 'connected' : 'not_connected';
  h.s().go('connect');
  const r = await h.mount(<ConnectScreen />);
  await flush();
  return r;
}
const label = (r: Awaited<ReturnType<typeof open>>, id: string) => byTestId(r.root, id)[0].props.accessibilityLabel as string;

describe('connect buttons name what they act on', () => {
  it('not connected: each connect names its thing', async () => {
    const r = await open(false);
    expect(label(r, 'connect-spotify')).toBe(`${t('connect.connect', 'he')}, Spotify`);
    expect(label(r, 'connect-hc')).toContain('Health Connect');
    expect(label(r, 'connect-strap')).toBe(`${t('connect.connect', 'he')}, ${t('connect.strap', 'he')}`);
  });
  it('connected: no disconnect on this screen (it is on "אישי", L582)', async () => {
    const r = await open(true);
    expect(byTestId(r.root, 'connect-spotify-off')).toHaveLength(0);
  });
});
