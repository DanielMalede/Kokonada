// L2 G1 and F3 (compliance review of the joined build, UI-1036 and UI-1037): the door at the end of Spotify's lists opens something (the
// session's playlist when the set has one, else Spotify itself), and every row, door and link-back says one thing by whether Spotify is on
// the phone: "PLAY ON SPOTIFY" / "OPEN SPOTIFY" when it is, "GET SPOTIFY FREE" when it is not.
import React from 'react';
import { act, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayedList, PlayedListView } from '../../../P8/v3/PlayedList';
import { NO_MOMENT_TITLES, type MomentTitlesView } from '../../../../state/v3/appStore';
import { UpNextSheet, TrackFullSheet } from '../PlayingSheets';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { TitleRow } from '../PlayingParts';

const HOME = 'https://open.spotify.com';
const LIST = 'spotify:playlist:kokonadaSession';
const PLAY_ON = 'PLAY ON SPOTIFY';
const OPEN = 'OPEN SPOTIFY';
const GET = 'GET SPOTIFY FREE';

async function playing(o: { installed?: boolean | null; contextUri?: string | null } = {}) {
  const h = await harness({ installed: o.installed });
  h.srv.contextUri = o.contextUri ?? null;
  await h.toPlaying();
  expect(h.s().set.phase).toBe('playing');
  return h;
}
const press = (r: any, id: string) => act(() => byTestId(r.root, id)[0].props.onPress());

describe('the door at the end of the up-next list', () => {
  it('Spotify on the phone, a playlist attached: it opens that playlist', async () => {
    const h = await playing({ contextUri: LIST });
    const r = await h.mount(<UpNextSheet />);
    await press(r, 'upnext-open-spotify');
    expect(h.device.sp.opened).toEqual([LIST]);
  });
  it('Spotify on the phone, no playlist: it opens Spotify itself, a link and not nothing', async () => {
    const h = await playing();
    const r = await h.mount(<UpNextSheet />);
    await press(r, 'upnext-open-spotify');
    expect(h.device.sp.opened).toEqual([HOME]);
  });
  it('Spotify missing: the door is the store listing', async () => {
    const h = await playing({ installed: false });
    const r = await h.mount(<UpNextSheet />);
    await press(r, 'upnext-open-spotify');
    expect(h.device.sp.opened).toEqual(['app']);
  });
});

describe('the door at the end of "what played"', () => {
  async function played(h: Awaited<ReturnType<typeof harness>>) {
    h.srv.moments.push({ momentId: 'm1', kind: 'set', createdAt: new Date(Date.now() - 60_000).toISOString(), endedAt: null, taps: [{ x: 0.4, y: -0.4 }], contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: [{ id: 'T000000000000000000001' }], tracksExpired: false, learnRows: 0 } as never);
    h.srv.titles.set('T000000000000000000001', { title: 'Song 1', artists: ['Artist 1'] });
    const r = await h.mount(<PlayedList momentId="m1" variant="group" />);
    await act(() => h.s().openReceipt('m1', 'archive'));
    await flush();
    return r;
  }
  it('with the session\'s playlist known it opens it; with none, Spotify itself', async () => {
    const h = await playing({ contextUri: LIST });
    const r = await played(h);
    await press(r, 'played-open-spotify');
    expect(h.device.sp.opened).toEqual([LIST]);
    const g = await playing();
    const r2 = await played(g);
    await press(r2, 'played-open-spotify');
    expect(g.device.sp.opened).toEqual([HOME]);
  });
});

describe('one label for every row, door and link-back', () => {
  const ready = (): MomentTitlesView => ({
    ...NO_MOMENT_TITLES, momentId: 'm1', state: 'ready',
    tracks: [{ id: 't1', title: 'Song 1', artists: ['A'], uri: 'spotify:track:t1', art: null }], total: 1,
  });
  const track = { uri: 'spotify:track:abc123', title: 'Slow Water', artist: 'Mira Lund', art: null };

  it.each([['group'], ['tile']] as const)('Spotify on the phone: rows say PLAY ON SPOTIFY (%s), the door OPEN SPOTIFY', async (variant) => {
    const h = await harness();
    const r = await h.mount(<PlayedListView view={ready()} variant={variant} onOpen={jest.fn()} onRetry={jest.fn()} onOpenSpotify={jest.fn()} />);
    if (variant === 'group') expect(texts(r.root)).toContain(PLAY_ON);
    expect(texts(r.root)).toContain(OPEN);
    expect(texts(r.root)).not.toContain(GET);
  });
  it('Spotify missing: no row, door or link-back says PLAY ON SPOTIFY or OPEN SPOTIFY, all say GET SPOTIFY FREE', async () => {
    const h = await playing({ installed: false });
    const surfaces: Array<[string, React.ReactElement]> = [
      ['played list', <PlayedListView key="p" view={ready()} variant="group" onOpen={jest.fn()} onRetry={jest.fn()} onOpenSpotify={jest.fn()} />],
      ['up next', <UpNextSheet key="u" />],
      ['title row', <TitleRow key="t" track={track} onOpenFull={jest.fn()} />],
      ['track sheet', <TrackFullSheet key="f" />],
    ];
    for (const [name, el] of surfaces) {
      const r = await h.mount(el);
      const all = texts(r.root);
      expect([name, all.includes(PLAY_ON), all.includes(OPEN)]).toEqual([name, false, false]);
    }
    const rows = await h.mount(<PlayedListView view={ready()} variant="group" onOpen={jest.fn()} onRetry={jest.fn()} onOpenSpotify={jest.fn()} />);
    expect(texts(rows.root)).toContain(GET);
    const up = await h.mount(<UpNextSheet />);
    expect(texts(up.root)).toContain(GET);
  });
  it('Spotify missing: the title row\'s link-back is GET SPOTIFY FREE and still opens its song', async () => {
    const h = await playing({ installed: false });
    const r = await h.mount(<TitleRow track={track} onOpenFull={jest.fn()} />);
    expect(texts(r.root)).toContain(GET);
    await press(r, 'spotify-open');
    expect(h.device.sp.opened).toEqual([track.uri]);
  });
});

// MG-494 (:210): the rows that carry a cover are the up-next list's (:640) and a past moment's; from 130% text their end part takes its own line.
describe('the rows with a cover', () => {
  it.each([[1, false], [1.3, true], [2, true]] as const)('up next at %s text: the end part on its own line is %s', async (fontScale, own) => {
    const h = await playing();
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={fontScale}><UpNextSheet /></PGProvider>);
    const rows = r.root.findAll((n: any) => n.props.testID === 'upnext-row' && typeof n.type === 'string');
    expect(rows.length).toBeGreaterThan(0);
    expect(r.root.findAll((n: any) => n.props.testID === 'upnext-row.end' && typeof n.type === 'string').length > 0).toBe(own);
    expect(r.root.findAll((n: any) => n.props.testID === 'upnext-art' && typeof n.type === 'string').length).toBe(rows.length);
  });
});
