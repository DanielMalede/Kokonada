// MB-848: a song whose name the phone does not hold says so in the words the list of a moment uses, never an empty line.
import React from 'react';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { MiniPlayer } from '../../../P2/v3/MiniPlayer';
import { t } from '../../../../i18n/v3/t';

const words = t('played.unnamed', 'he');
async function unnamed() {
  const h = await harness();
  await h.toPlaying();
  h.store.setState({ tracks: h.s().tracks.map((x) => ({ ...x, title: null, artist: null })) });
  return h;
}

it('the playing screen, its whole-song sheet and "up next"', async () => {
  const h = await unnamed();
  const r = await h.mount(<PebbleRoot />);
  await flush();
  const row = byTestId(r.root, 'track-open')[0];
  expect(texts(r.root)).toContain(words);
  expect(row.props.accessibilityLabel).toBe(words);
  await act(() => row.props.onPress());
  expect(texts(r.root.findAll((n) => n.props.testID === 'trackfull-sheet')[0])).toContain(words);
  await act(() => h.s().closeSheet());
  await press(r.root, t('play.upNext', 'he'));
  expect(byTestId(r.root, 'upnext-row').map((x) => x.props.accessibilityLabel)).toEqual([words, words, words, words]);
  expect(texts(byTestId(r.root, 'upnext-row')[0])).toContain(words);
});

it('the mini player', async () => {
  const h = await unnamed();
  const r = await h.mount(<MiniPlayer />);
  expect(texts(r.root)).toContain(words);
});

it('the receipt opened during the set: the next rows say the words, and TalkBack reads them, not an empty row', async () => {
  const h = await unnamed();
  const r = await h.mount(<PebbleRoot />);
  await flush();
  await act(() => h.s().openReceipt(h.s().set.momentId as string, 'playing'));
  await flush();
  const rows = r.root.findAll((n) => n.props.testID === 'rcpt-track' && typeof n.type === 'function' && n.props.accessibilityLabel !== undefined);
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row.props.accessibilityLabel).toBe(words);
    expect(texts(row)).toContain(words);
  }
});
