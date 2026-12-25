// The playing screen's three doors: the whole track with Spotify's attribution and link-back (SH.trackfull), the
// queue (SH.upnext) and "למה המוזיקה הזו" (V.receipt). Content from Spotify always carries the full Spotify logo
// and the words "content from Spotify"; a link-back opens the exact item on screen.
import React from 'react';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

async function playing() {
  const h = await harness();
  await h.toPlaying();
  const r = await h.mount(<PebbleRoot />);
  await flush();
  return { h, r };
}

describe('playing — the whole track', () => {
  it('the title opens the full title and artist with the Spotify logo, its attribution and OPEN SPOTIFY', async () => {
    const { h, r } = await playing();
    await act(() => byTestId(r.root, 'track-open')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'trackfull' });
    const all = texts(r.root);
    expect(all).toContain('Song 1');
    expect(all).toContain('Artist 1');
    expect(all).toContain(he('play.fromSpotify'));
    expect(r.root.findAll((n) => n.props.testID === 'spotify-mark').length).toBeGreaterThan(0);
    expect(byTestId(r.root, 'spotify-linkback')).toHaveLength(1);
  });

  it('OPEN SPOTIFY opens the exact track on screen; "סגירה" closes the sheet', async () => {
    const { h, r } = await playing();
    await act(() => byTestId(r.root, 'track-open')[0].props.onPress());
    await act(() => byTestId(r.root, 'spotify-linkback')[0].props.onPress());
    expect(h.device.sp.opened).toEqual(['spotify:track:t1']);
    await press(r.root, he('common.close'));
    expect(h.s().sheet).toBeNull();
  });
});

describe('playing — up next', () => {
  it('50 tracks to come: at most 20 rows (the owner\'s rule of 22 Dec), then a row that opens Spotify', async () => {
    const { h, r } = await playing();
    const many = Array.from({ length: 51 }, (_, i) => ({ uri: `spotify:track:T${String(i).padStart(21, '0')}`, title: `Song ${i}`, artist: 'A', art: null }));
    await act(async () => { h.store.setState({ tracks: many, player: { ...h.s().player, index: 0, count: 51 } } as never); });
    await press(r.root, he('play.upNext'));
    expect(byTestId(r.root, 'upnext-row')).toHaveLength(20);
    expect(byTestId(r.root, 'upnext-open-spotify')).toHaveLength(1);
    h.device.sp.installed = false;
    await act(() => byTestId(r.root, 'upnext-open-spotify')[0].props.onPress());
    expect(h.device.sp.opened).toEqual(['app']);
  });

  it('"הבא בתור" lists the tracks after the current one; a tap opens that track in Spotify', async () => {
    const { h, r } = await playing();
    await press(r.root, he('play.upNext'));
    expect(h.s().sheet).toEqual({ kind: 'upnext' });
    const all = texts(r.root);
    expect(all).toContain(he('upnext.sub'));
    expect(all).toContain('Song 2');
    expect(all).toContain('Song 5');
    expect(byTestId(r.root, 'upnext-row')).toHaveLength(4);
    await act(() => byTestId(r.root, 'upnext-row')[1].props.onPress());
    expect(h.device.sp.opened).toEqual(['spotify:track:t3']);
  });

  it('a row draws Spotify\'s own picture of its track unaltered (40dp, 4dp corners); another host or none draws no picture', async () => {
    const { h, r } = await playing();
    h.store.setState({ tracks: h.s().tracks.map((tk, i) => (i === 1 ? { ...tk, art: 'https://i.scdn.co/image/abc' } : i === 2 ? { ...tk, art: 'https://example.com/x.png' } : tk)) as never });
    await press(r.root, he('play.upNext'));
    const imgs = r.root.findAll((n) => n.props.testID === 'upnext-art-image' && typeof n.type !== 'string');
    expect(imgs).toHaveLength(1);
    expect(imgs[0].props.source).toEqual({ uri: 'https://i.scdn.co/image/abc' });
    expect(imgs[0].props.resizeMode).toBe('contain');
    expect(imgs[0].props.tintColor).toBeUndefined();
  });

  it('on the last track there is nothing after it and the sheet says so', async () => {
    const { h, r } = await playing();
    for (let i = 0; i < 4; i++) await h.s().next();
    await press(r.root, he('play.upNext'));
    expect(texts(r.root)).toContain(he('upnext.empty'));
  });

  it('the queue sheet draws its Spotify attribution too', async () => {
    const { r } = await playing();
    await press(r.root, he('play.upNext'));
    expect(r.root.findAll((n) => n.props.testID === 'spotify-mark').length).toBeGreaterThan(0);
  });
});

describe('playing — why this music', () => {
  it('opens the receipt of the playing set and "חזרה" returns to the playing screen', async () => {
    const { h, r } = await playing();
    await press(r.root, he('play.why'));
    await flush();
    expect(h.s().screen).toBe('receipt');
    expect(h.s().receipt.back).toBe('playing');
    expect(texts(r.root)).toContain(he('rcpt.title'));
    await press(r.root, he('rcpt.back.playing'));
    expect(h.s().screen).toBe('playing');
  });
});
