// MB-807, prototype :591: while the server half of a disconnect waits, the row says so and offers no button.
import React from 'react';
import { act, byTestId, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { MusicScreen } from '../MusicScreen';
import { t } from '../../../../i18n/v3/t';

it('the music page says the disconnect waits, then that Spotify is not connected', async () => {
  const h = await harness();
  h.device.online = false; h.srv.online = false;
  await act(async () => { h.s().setOnline(false); await h.s().spotifyDisconnect(); });
  const r = await h.mount(<MusicScreen />);
  expect(texts(r.root)).toContain(t('music.spotifyOwed', 'he'));
  expect(texts(r.root)).toContain(t('music.spotifyWaits', 'he'));
  expect([byTestId(r.root, 'music-spotify').length, byTestId(r.root, 'music-spotify-off').length]).toEqual([0, 0]);
  h.device.online = true; h.srv.online = true;
  await act(async () => { h.s().setOnline(true); });
  await flush();
  expect(texts(r.root)).toContain(t('music.spotifyOff', 'he'));
  expect(byTestId(r.root, 'music-spotify').length).toBeGreaterThan(0);
});
