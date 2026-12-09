import { createSetAimsStore } from '../../../experience/playback/setAimsStore.ts';
import { createNowPlayingStore } from '../../../experience/playback/nowPlayingStore.ts';
import { PlaybackQueue, type QueueTrack } from '../../../experience/playback/playbackQueue.ts';
import { createReceiptSourceAdapter, createFakeReceiptSource, type ReceiptSpotifyLinks } from '../model/receiptSource.ts';

// The receipt source adapter (charter fork P4-D A): P4 reads the queue's receipt codes and setAimsStore, plus the
// playing track's cover, through one port. Exercised over the real stores and the real queue, never a stub.

const RAW = [
  { id: 't1', uri: 'spotify:track:aaa', title: 'One', artist: 'A', receipt: { label: 'New discovery', codes: { kind: 'discovery', basis: 'mood', targetBpm: 100, whyKey: null, activitySource: null } } },
  { id: 't2', uri: 'spotify:track:bbb', title: 'Two', artist: 'B', receipt: null },
];

function rig() {
  const queue = new PlaybackQueue();
  const setAims = createSetAimsStore();
  const nowPlaying = createNowPlayingStore();
  const calls: string[] = [];
  let installed = true;
  const spotify: ReceiptSpotifyLinks = {
    isInstalled: async () => installed,
    openItem: async (uri) => { calls.push(`app:${uri}`); },
    openItemWeb: async (uri) => { calls.push(`web:${uri}`); },
    openStoreListing: async (uri) => { calls.push(`store:${uri}`); },
  };
  // the conductor loads the queue, then reports the set (playbackServices' onSet)
  const loadSet = (raw: unknown[], aims: unknown) => { queue.load(raw); setAims.getState().replace(aims); };
  const source = createReceiptSourceAdapter({ queue: { getQueueTracks: () => queue.list() }, nowPlaying, setAims, spotify });
  return { queue, setAims, nowPlaying, source, calls, loadSet, setInstalled: (v: boolean) => { installed = v; } };
}

describe('receiptSource adapter', () => {
  it('no set: the view has no set', () => {
    const { source } = rig();
    expect(source.view().set).toBeNull();
  });

  it('a loaded set carries each track with its codes, and the sanitized aims', () => {
    const r = rig();
    r.loadSet(RAW, { shapedByReadings: false, energyCeiling: 0.6, tempoBand: 'peak' });
    const set = r.source.view().set;
    expect(set?.tracks.map((t) => [t.id, t.title, t.uri])).toEqual([['t1', 'One', 'spotify:track:aaa'], ['t2', 'Two', 'spotify:track:bbb']]);
    expect(set?.tracks[0].codes).toMatchObject({ kind: 'discovery', basis: 'mood', targetBpm: 100 });
    expect(set?.tracks[1].codes).toBeNull();
    expect(set?.aims).toMatchObject({ shapedByReadings: false, energyCeiling: 0.6, tempoBand: 'peak' });
  });

  it('notifies on a new set and on a clear, and the view is stable between changes', () => {
    const r = rig();
    const seen: number[] = [];
    const off = r.source.subscribe(() => seen.push(1));
    r.loadSet(RAW, null);
    const a = r.source.view();
    expect(r.source.view()).toBe(a);
    r.queue.load([]);
    r.setAims.getState().clear();
    expect(r.source.view().set).toBeNull();
    expect(seen.length).toBeGreaterThanOrEqual(2);
    off();
    r.loadSet(RAW, null);
    const before = seen.length;
    r.loadSet(RAW, null);
    expect(seen.length).toBe(before);
  });

  it('the cover is the playing track\'s, only while the cover was reported for that track', () => {
    const r = rig();
    r.loadSet(RAW, null);
    r.nowPlaying.getState().set({ track: r.queue.current(), isPlaying: true });
    r.nowPlaying.getState().setCover('file:///a.jpg', 'spotify:track:aaa');
    expect([r.source.view().playingTrackId, r.source.view().cover]).toEqual(['t1', { uri: 'file:///a.jpg' }]);
    r.nowPlaying.getState().setCover('file:///b.jpg', 'spotify:track:zzz');
    expect(r.source.view().cover).toBe('none');
  });

  it('the install probe answers once probed, and the links open the exact item', async () => {
    const r = rig();
    expect(r.source.view().spotifyInstalled).toBeNull();
    await r.source.probe();
    expect(r.source.view().spotifyInstalled).toBe(true);
    r.setInstalled(false);
    await r.source.probe();
    expect(r.source.view().spotifyInstalled).toBe(false);
    r.source.openItem('spotify:track:aaa');
    r.source.openItemWeb('spotify:track:aaa');
    r.source.openStoreListing('spotify:track:aaa');
    await Promise.resolve();
    expect(r.calls).toEqual(['app:spotify:track:aaa', 'web:spotify:track:aaa', 'store:spotify:track:aaa']);
  });

  it('a failing probe reads as not known, never a crash', async () => {
    const r = rig();
    const source = createReceiptSourceAdapter({
      queue: { getQueueTracks: () => [] as QueueTrack[] },
      nowPlaying: r.nowPlaying,
      setAims: r.setAims,
      spotify: { isInstalled: () => Promise.reject(new Error('x')), openItem: async () => {}, openItemWeb: async () => {}, openStoreListing: async () => {} },
    });
    await source.probe();
    expect(source.view().spotifyInstalled).toBeNull();
  });
});

describe('the fake receipt source', () => {
  it('holds a view and notifies on a change', () => {
    const fake = createFakeReceiptSource({ set: null, playingTrackId: null, cover: 'none', spotifyInstalled: true });
    let n = 0;
    fake.subscribe(() => { n += 1; });
    fake.update({ playingTrackId: 't1' });
    expect([fake.view().playingTrackId, n]).toEqual(['t1', 1]);
    fake.openItem('u');
    expect(fake.calls).toEqual([['openItem', 'u']]);
  });
});
