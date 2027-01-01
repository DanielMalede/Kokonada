// MB-811 (prototype :507, :520, :591, :899, :903): Spotify itself took the access back (H-63 spotifyRevoked). Every place that reads the
// link says so and leads to connecting again; the dialog before a new link never tells that person they disconnected.
import React from 'react';
import { act, byTestId, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { MusicScreen } from '../../../P9/v3/MusicScreen';
import { SpotifyConnRow } from '../../../P9/v3/ConnectionRows';
import { SessionScreen } from '../../../P2/v3/SessionScreen';
import { SpReconnDialog } from '../ConnectSheets';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');

async function withStatus(status: 'revoked' | 'not_connected', eraseOwed: boolean) {
  const h = await harness();
  await flush();
  h.device.sp.status = status;
  h.device.sp.recentlyDisconnected = eraseOwed; // the port's word for "something is still to be deleted" (H-63 spotifyEraseOwed)
  await act(() => h.s().loadDevice());
  return h;
}

it.each([
  ['the music page', () => <MusicScreen />, 'music-spotify', 'music-spotify-off'],
  ['the personal page', () => <SpotifyConnRow />, 'you-spotify', 'you-spotify-off'],
] as const)('%s: the prototype sentence, "reconnect", no disconnect, and the dialog when something is still to be deleted', async (_n, el, on, off) => {
  const h = await withStatus('revoked', true);
  const r = await h.mount(el());
  expect(texts(r.root)).toContain(he('connect.sp.revoked'));
  expect(texts(r.root)).toContain(he('connect.reconnect'));
  expect(byTestId(r.root, off)).toHaveLength(0);
  await act(() => byTestId(r.root, on)[0].props.onPress());
  expect(h.s().sheet).toEqual({ kind: 'spreconn' });
});

it('the connect screen, whole way: the dialog says the access was revoked, never "you disconnected", and goes on to the explanation', async () => {
  const h = await withStatus('revoked', true);
  h.s().go('connect');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  expect(texts(r.root)).toContain(he('connect.sp.revoked'));
  await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
  const all = texts(r.root);
  expect(all).toContain(he('sprc.title'));
  expect(all).toContain(he('sprc.bodyRevoked'));
  expect(all).not.toContain('ניתקת את Spotify');
  await press(r.root, he('sprc.go'));
  expect(h.s().sheet).toEqual({ kind: 'spotify' });
});

it('already erased: nothing is left to say, so the explanation opens at once', async () => {
  const h = await withStatus('revoked', false);
  h.s().spotifyOpen();
  expect(h.s().sheet).toEqual({ kind: 'spotify' });
});

it('the board: Spotify is not connected, and its button leads the same way', async () => {
  const h = await withStatus('revoked', true);
  const r = await h.mount(<SessionScreen />);
  await flush();
  expect(texts(r.root)).toContain(he('well.none'));
  await press(r.root, he('well.none.btn'));
  expect(h.s().sheet).toEqual({ kind: 'spreconn' });
});

it('a person who did disconnect still reads the prototype\'s own sentence', async () => {
  const h = await withStatus('not_connected', true);
  const r = await h.mount(<SpReconnDialog />);
  expect(texts(r.root)).toContain(he('sprc.body'));
  expect(texts(r.root)).not.toContain(he('sprc.bodyRevoked'));
});
