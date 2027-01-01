// UI-1135, prototype :582 and :507: only the music page (:591) draws the owed disconnect ("ממתין לניתוק"). The connections group of "אישי"
// and the connect screen draw what they draw for any not-connected Spotify: the sub line and the connect button, which works in this state
// (the store sends the disconnect first, appStore spotifyOpen).
import React from 'react';
import { act, byTestId, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { YouScreen } from '../YouScreen';
import { ConnectScreen } from '../../../P6/v3/ConnectScreen';
import { t } from '../../../../i18n/v3/t';

async function owed() {
  const h = await harness();
  h.device.online = false; h.srv.online = false;
  await act(async () => { h.s().setOnline(false); await h.s().spotifyDisconnect(); });
  expect(h.s().spotifyOwed).not.toBeNull();
  return h;
}

describe('Spotify disconnected on this phone, the server half still owed', () => {
  it('the connections group of "אישי" keeps its connect button and its own sub line, and does not say the disconnect waits', async () => {
    const h = await owed();
    const r = await h.mount(<YouScreen />);
    expect(byTestId(r.root, 'you-spotify')).toHaveLength(1);
    expect(byTestId(r.root, 'you-spotify-off')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(t('music.spotifyOwed', 'he'));
    expect(texts(r.root)).not.toContain(t('music.spotifyWaits', 'he'));
  });

  it('the connect screen keeps its connect button and its sub line, and does not say the disconnect waits', async () => {
    const h = await owed();
    const r = await h.mount(<ConnectScreen />);
    expect(byTestId(r.root, 'connect-spotify')).toHaveLength(1);
    expect(byTestId(r.root, 'connect-spotify-off')).toHaveLength(0);
    expect(texts(r.root)).toContain(t('connect.sp.sub', 'he'));
    expect(texts(r.root)).not.toContain(t('music.spotifyOwed', 'he'));
    expect(texts(r.root)).not.toContain(t('music.spotifyWaits', 'he'));
  });
});
