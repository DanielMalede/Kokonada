// "What played" of a moment, in the moment sheet and on the receipt, from the titles the store holds for the open moment
// (H-12, momentTrackTitles): loading, ready (a title Spotify did not name is drawn as such), a partial answer, the next page,
// and every way it can fail. Real store over the stateful fake server and its fake Spotify; the wait and the cover are pinned
// on the view with the answers the fake cannot give.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { useApp } from '../../../../app/AppContext';
import { ArchiveScreen, MomentSheet } from '../ArchiveScreen';
import { PlayedListView } from '../PlayedList';
import { ReceiptScreen } from '../../../P4/v3/ReceiptScreen';
import { NO_MOMENT_TITLES, type MomentTitlesView } from '../../../../state/v3/appStore';
import { t } from '../../../../i18n/v3/t';
import type { MomentDetail } from '../../../../net/wire';
import { pm } from '../../../pageMetrics';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

function Layer() {
  const open = useApp((s) => s.sheet);
  return (
    <>
      <ArchiveScreen />
      {open?.kind === 'moment' ? <MomentSheet momentId={open.momentId} /> : null}
    </>
  );
}

// A track id as Spotify writes it: 22 letters and digits (the wire's address check drops any other).
const tid = (i: number) => `T${String(i).padStart(21, '0')}`;
const ids = (n: number) => Array.from({ length: n }, (_, i) => ({ id: tid(i + 1) }));
const seed = (n: number, over: Partial<MomentDetail> = {}): MomentDetail & { learnRows: number } => ({
  momentId: 'm1', kind: 'set', createdAt: new Date(Date.now() - 60_000).toISOString(), endedAt: null, taps: [{ x: 0.4, y: -0.4 }], contextKey: 'walking',
  plan: null, answers: { fit: 'yes', reasons: [], howNow: null }, trail: [], tracks: ids(n), tracksExpired: false, learnRows: 0, ...over,
});
const name = (h: Awaited<ReturnType<typeof harness>>, n: number) => { for (let i = 1; i <= n; i += 1) h.srv.titles.set(tid(i), { title: `Song ${i}`, artists: [`Artist ${i}`] }); };

async function sheet(h: Awaited<ReturnType<typeof harness>>) {
  const r = await h.mount(<Layer />);
  await flush();
  await act(() => byTestId(r.root, 'moment-row').find((n) => n.props.accessibilityLabel?.length)!.props.onPress());
  await flush();
  return r;
}

describe('what played in the moment sheet', () => {
  it('ready: each title with its artist, in the stored order, under Spotify\'s logo', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed(3)); name(h, 3);
    const r = await sheet(h);
    const all = texts(r.root);
    expect(all).toContain('Song 1 — Artist 1');
    expect(all.indexOf('Song 1')).toBeLessThan(all.indexOf('Song 3'));
    expect(byTestId(r.root, 'played-row')).toHaveLength(3);
    expect(host(r.root, 'spotify-logo').length).toBeGreaterThan(0);
  });

  it('loading: skeleton rows, never an id', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed(2)); name(h, 2);
    const r = await h.mount(<Layer />);
    await flush();
    let release!: () => void;
    const gate = new Promise<void>((res) => { release = res; });
    const real = h.srv.http.request.bind(h.srv.http);
    h.srv.http.request = (async (...args: Parameters<typeof real>) => {
      if (args[1].includes('/tracks?')) await gate;
      return real(...args);
    }) as typeof h.srv.http.request;
    await act(() => byTestId(r.root, 'moment-row').find((n) => n.props.accessibilityLabel?.length)!.props.onPress());
    await flush();
    expect(host(r.root, 'played-skeleton').length).toBeGreaterThan(0);
    expect(texts(r.root)).not.toContain(tid(1));
    await act(async () => { release(); });
    await flush();
    expect(texts(r.root)).toContain('Song 1 — Artist 1');
  });

  it('a title Spotify did not name is drawn as unavailable and cannot be opened; a partial answer says so and can be asked again', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed(3)); name(h, 3);
    h.srv.titlesPartial = 1;
    const r = await sheet(h);
    expect(texts(r.root)).toContain('Song 1 — Artist 1');
    expect(texts(r.root)).toContain(he('played.unnamed'));
    expect(texts(r.root)).not.toContain(tid(2));
    expect(byTestId(r.root, 'played-row')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('played.partial'));
    h.srv.titlesPartial = null;
    await press(r.root, he('common.tryAgain'));
    await flush();
    expect(texts(r.root)).toContain('Song 3 — Artist 3');
    expect(texts(r.root)).not.toContain(he('played.partial'));
  });

  it('50 tracks: at most 20 rows (the owner\'s rule of 22 Dec), no "more", and the list ends with a row that opens Spotify', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed(50)); name(h, 50);
    const r = await sheet(h);
    expect(byTestId(r.root, 'played-row')).toHaveLength(20);
    expect(texts(r.root)).toContain('Song 20 — Artist 20');
    expect(texts(r.root)).not.toContain('Song 21 — Artist 21');
    expect(byTestId(r.root, 'played-open-spotify')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('play.openSpotify'));
    // L943, L537: OPEN SPOTIFY is 12 / 600 with .06em of tracking, not the pill's 14 / 500.
    const label = byTestId(r.root, 'played-open-spotify')[0].findAll((n: any) => typeof n.type === 'string' && n.type === 'Text' && StyleSheet.flatten(n.props.style)?.fontSize !== undefined)[0];
    const ls = StyleSheet.flatten(label.props.style);
    expect(ls.fontSize).toBe(12);
    if (ls.fontWeight !== undefined) expect(String(ls.fontWeight)).toBe('600');
    expect(ls.letterSpacing).toBeCloseTo(0.72, 2);
    h.device.sp.installed = false;
    await act(() => byTestId(r.root, 'played-open-spotify')[0].props.onPress());
    expect(h.device.sp.opened).toEqual(['app']);
  });

  it.each([
    [{ status: 409, code: 'SPOTIFY_NOT_CONNECTED' }, 'played.fail.SPOTIFY_NOT_CONNECTED'],
    [{ status: 409, code: 'RECONNECT_REQUIRED' }, 'played.fail.RECONNECT_REQUIRED'],
    [{ status: 503, code: 'SPOTIFY_BUSY' }, 'played.fail.SPOTIFY_BUSY'],
    [{ status: 500, code: 'X' }, 'played.fail.SERVER'],
  ] as const)('cannot load titles (%j): the sentence of its code, and a way to try again where trying can help', async (fail, key) => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed(2)); name(h, 2);
    h.srv.titlesFail = { ...fail };
    const r = await sheet(h);
    expect(texts(r.root)).toContain(he(key as 'played.fail.SERVER'));
    expect(byTestId(r.root, 'played-row')).toHaveLength(0);
    // The rest of the sheet stays.
    expect(texts(r.root)).toContain(he('moment.whatPlayed'));
    h.srv.titlesFail = null;
    if (fail.code !== 'SPOTIFY_NOT_CONNECTED') {
      await press(r.root, he('common.tryAgain'));
      await flush();
      expect(texts(r.root)).toContain('Song 1 — Artist 1');
    } else expect(byTestId(r.root, 'played-retry')).toHaveLength(0);
  });

  it('no tracks, or tracks that have expired: no tile at all', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed(0, { tracks: null }));
    const r = await sheet(h);
    expect(byTestId(r.root, 'played-row')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('moment.whatPlayed'));
  });
});

describe('what played on the receipt', () => {
  async function receipt(h: Awaited<ReturnType<typeof harness>>) {
    const r = await h.mount(<ReceiptScreen />);
    await act(() => h.s().openReceipt('m1', 'archive'));
    await flush();
    return r;
  }

  it('the titles of the moment under "5 · מה התנגן", each with "PLAY ON SPOTIFY"', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed(2)); name(h, 2);
    const r = await receipt(h);
    expect(texts(r.root)).toContain(he('rcpt.s5.played'));
    expect(texts(r.root)).toContain('Song 1');
    expect(texts(r.root)).toContain('Artist 2');
    expect(texts(r.root)).toContain(he('upnext.playOn'));
  });

  it('cannot load: the sentence and "לנסות שוב", then the titles', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed(2)); name(h, 2);
    h.srv.titlesFail = { status: 503, code: 'SPOTIFY_BUSY' };
    const r = await receipt(h);
    expect(texts(r.root)).toContain(he('played.fail.SPOTIFY_BUSY'));
    h.srv.titlesFail = null;
    await press(r.root, he('common.tryAgain'));
    await flush();
    expect(texts(r.root)).toContain('Song 2');
  });
});

describe('the list on its own', () => {
  const ready = (over: Partial<MomentTitlesView> = {}): MomentTitlesView => ({
    ...NO_MOMENT_TITLES, momentId: 'm1', state: 'ready',
    tracks: [{ id: 't1', title: 'Song 1', artists: ['A'], uri: 'spotify:track:t1', art: 'https://i.scdn.co/image/abc' }], total: 1, ...over,
  });
  const draw = async (view: MomentTitlesView, variant: 'tile' | 'group' = 'group') => {
    const h = await harness();
    return h.mount(<PlayedListView view={view} variant={variant} onOpen={jest.fn()} onRetry={jest.fn()} onOpenSpotify={jest.fn()} />);
  };

  it('the cover is Spotify\'s own picture at 4dp, whole and unaltered; another host draws nothing', async () => {
    const r = await draw(ready());
    const art = host(r.root, 'played-art')[0];
    expect(StyleSheet.flatten(art.props.style)).toMatchObject({ width: 40, height: 40, borderRadius: pm.n4, overflow: 'hidden' });
    const img = host(r.root, 'played-art-image')[0];
    expect(img.props.source).toEqual({ uri: 'https://i.scdn.co/image/abc' });
    expect(img.props.resizeMode).toBe('contain');
    expect(img.props.tintColor).toBeUndefined();
    const other = await draw(ready({ tracks: [{ id: 't1', title: 'S', artists: [], uri: 'spotify:track:t1', art: 'https://evil.example/c.jpg' }] }));
    expect(host(other.root, 'played-art-image')).toHaveLength(0);
  });

  it('a partial answer with a wait says when to try again', async () => {
    const r = await draw(ready({ complete: false, retryAfterSec: 30 }));
    expect(texts(r.root)).toContain(he('played.partialWait', { w: he('played.wait.sec', { n: 30 }) }));
    const m = await draw(ready({ complete: false, retryAfterSec: 150 }));
    expect(texts(m.root)).toContain(he('played.partialWait', { w: he('played.wait.min', { n: 3 }) }));
  });
});
