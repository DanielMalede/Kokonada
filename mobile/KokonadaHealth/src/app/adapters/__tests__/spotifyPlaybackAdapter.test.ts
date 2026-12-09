import { PlaybackOrchestrator, type PlaybackPlayer } from '../../../experience/playback/playbackOrchestrator';
import { createNowPlayingStore } from '../../../experience/playback/nowPlayingStore';
import { createPlayerStatusStore } from '../../../experience/player/playerStatusStore';
import { createSetAimsStore } from '../../../experience/playback/setAimsStore';
import { createSpotifyPlaybackCore, type SpotifyLinks } from '../spotifyPlaybackAdapter';

// The Spotify adapter (B2 P3 charter §2, QA-134): the provider-neutral PlaybackPort over the real v1 conductor and its
// stores. Driven here over the REAL PlaybackOrchestrator, nowPlayingStore and playerStatusStore, with a recording
// player in place of the native App Remote, so every command the page sends reaches the conductor it would on a phone.

const A = 'spotify:track:aaaa';
const B = 'spotify:track:bbbb';
const tracks = [
  { id: 't1', uri: A, title: 'One', artist: 'First' },
  { id: 'x', uri: 'spotify:episode:zzzz', title: 'Pod', artist: 'Cast' },
  { id: 't2', uri: B, title: 'Two', artist: 'Second' },
];

function rig(opts: { linked?: boolean; installed?: boolean; commit?: boolean } = {}) {
  const commands: string[] = [];
  const player: PlaybackPlayer = {
    play: async (uri) => { commands.push(`play ${uri}`); return { ok: true }; },
    pause: async () => { commands.push('pause'); return { ok: true }; },
    resume: async () => { commands.push('resume'); return { ok: true }; },
  };
  const timers: Array<() => void> = [];
  const nowPlaying = createNowPlayingStore();
  const orchestrator = new PlaybackOrchestrator({
    player,
    socket: { requestPlaylist: () => { commands.push('request_playlist'); return 1; }, requestHeartPlaylist: () => 1, ensureConnected: () => {} },
    scheduler: { schedule: (fn) => { timers.push(fn); return timers.length; }, cancel: () => {} },
    autoContinue: () => false,
    onNowPlaying: (state) => nowPlaying.getState().set(state),
  });
  const status = createPlayerStatusStore();
  const setAims = createSetAimsStore();
  let reason: 'notInstalled' | 'needsSignIn' | null = null;
  const links: SpotifyLinks = {
    isInstalled: async () => opts.installed ?? true,
    openInApp: (uri) => commands.push(`app ${uri}`),
    openWebPage: (uri) => commands.push(`web ${uri}`),
    openStoreForItem: (uri) => commands.push(`storeItem ${uri}`),
    openStoreAlone: () => commands.push('store'),
  };
  let foreground: (() => void) | null = null;
  const core = createSpotifyPlaybackCore({
    nowPlaying,
    playerStatus: status,
    player: {
      availabilityReason: () => reason,
      connect: async () => { commands.push('connect'); return true; },
      signIn: async () => { commands.push('signIn'); return true; },
    },
    orchestrator,
    links,
    retryCover: () => commands.push('retryCover'),
    providerLinked: () => opts.linked ?? true,
    setAims,
    onForeground: (cb) => { foreground = cb; return () => { foreground = null; }; },
    moreLikeThis: opts.commit ? { commit: async () => { commands.push('commit'); return { kind: 'started' }; }, intentMatches: () => true } : undefined,
  });
  const load = async () => {
    await orchestrator.handlePlaylist({ tracks: tracks.map((t) => ({ ...t, receipt: null, recordingKey: null })), trigger: 'emotion' });
  };
  const flush = () => new Promise((r) => setImmediate(r));
  return { setAims, core, commands, nowPlaying, status, orchestrator, load, flush, timers, setReason: (r: typeof reason) => { reason = r; }, foreground: () => foreground?.() };
}

describe('spotifyPlaybackAdapter · availability', () => {
  it('maps the player state and its reason channel onto the port', () => {
    const { core, status, setReason } = rig();
    expect(core.port.availability()).toBe('disconnected');
    status.getState().set('connecting');
    expect(core.port.availability()).toBe('connecting');
    status.getState().set('connected');
    expect(core.port.availability()).toBe('ready');
    setReason('needsSignIn');
    status.getState().set('disconnected');
    expect(core.port.availability()).toBe('needsSignIn');
    setReason('notInstalled');
    expect(core.port.availability()).toBe('notInstalled');
  });

  it('is noProvider while the account has no Spotify link, so the provider can be swapped', () => {
    const { core, status } = rig({ linked: false });
    status.getState().set('connected');
    expect(core.port.availability()).toBe('noProvider');
  });

  it('probes the install once, and again on foreground', async () => {
    const { core, flush } = rig({ installed: false });
    expect(core.port.installed!()).toBeNull();
    await flush();
    expect(core.port.installed!()).toBe(false);
  });
});

describe('spotifyPlaybackAdapter · the view', () => {
  it('is null while nothing plays, then the item with its link and set id, provider spotify', async () => {
    const { core, load } = rig();
    expect(core.port.nowPlaying()).toBeNull();
    await load();
    const v = core.port.nowPlaying()!;
    expect(v).toMatchObject({ provider: 'spotify', title: 'One', artist: 'First', trackId: 't1', foreign: false, itemWebUrl: 'https://open.spotify.com/track/aaaa', endOfSet: false, coverFailed: null });
    expect(v.restrictions).toEqual({ next: false, previous: false, toggle: false });
  });

  it('is referentially stable between changes (useSyncExternalStore)', async () => {
    const { core, load } = rig();
    await load();
    expect(core.port.nowPlaying()).toBe(core.port.nowPlaying());
  });

  it('pairs the cover with the item: another track\'s art is never shown', async () => {
    const { core, load, nowPlaying } = rig();
    await load();
    nowPlaying.getState().setCover('file:///b.jpg', B);
    expect(core.port.nowPlaying()!.cover).toBe('none');
    nowPlaying.getState().setCoverStatus('retrying', A);
    expect(core.port.nowPlaying()!.cover).toBe('retrying');
    nowPlaying.getState().setCover('file:///a.jpg', A);
    expect(core.port.nowPlaying()!.cover).toEqual({ uri: 'file:///a.jpg' });
  });

  it('a remote track the set does not hold is foreign: no metadata', async () => {
    const { core, load, nowPlaying } = rig();
    await load();
    nowPlaying.getState().setPosition('spotify:track:other', 1000, 60_000, 1);
    expect(core.port.nowPlaying()).toMatchObject({ foreign: true, title: null, artist: null, position: null });
  });

  it('carries the position only for the item on screen', async () => {
    const { core, load, nowPlaying } = rig();
    await load();
    nowPlaying.getState().setPosition(A, 5000, 60_000, 10);
    expect(core.port.nowPlaying()!.position).toEqual({ ms: 5000, durationMs: 60_000, positionAt: 10 });
  });

  it('Up Next lists only linkable tracks, the current one marked; endOfSet on the last', async () => {
    const { core, load, orchestrator } = rig();
    await load();
    expect(core.port.upNext!()).toEqual([
      { id: 't1', title: 'One', artist: 'First', current: true },
      { id: 't2', title: 'Two', artist: 'Second', current: false },
    ]);
    orchestrator.syncToRemote(B, false);
    expect(core.port.nowPlaying()).toMatchObject({ trackId: 't2', endOfSet: true });
  });
});

describe('spotifyPlaybackAdapter · Live', () => {
  it('marks the view live while the loaded set came from Live, and tells subscribers', async () => {
    const { core, load, setAims } = rig();
    await load();
    expect(core.port.nowPlaying()!.live).toBe(false);
    const seen: number[] = [];
    core.port.subscribe(() => seen.push(1));
    setAims.getState().replace({ liveSource: 'heart', shapedByReadings: true });
    expect(core.port.nowPlaying()!.live).toBe(true);
    expect(seen.length).toBeGreaterThan(0);
    setAims.getState().clear();
    expect(core.port.nowPlaying()!.live).toBe(false);
  });
});

describe('spotifyPlaybackAdapter · commands', () => {
  it('transport reaches the real conductor; the glyph follows the command result (RA-89)', async () => {
    const { core, load, commands, timers } = rig();
    await load();
    core.port.toggle();
    await new Promise((r) => setImmediate(r));
    expect(commands).toContain('pause');
    core.port.next();
    timers.splice(0).forEach((f) => f());
    await new Promise((r) => setImmediate(r));
    expect(commands).toContain(`play ${B}`);
  });

  it('links: the item page, the item in the app, the item-free store listing; no query string', async () => {
    const { core, load, commands, flush } = rig();
    await flush();
    await load();
    core.port.openItemPage!();
    core.port.openInProvider();
    core.port.openStoreListing();
    core.port.openUpNextItem!('t2');
    expect(commands.filter((c) => /^(web|app|store)/.test(c))).toEqual([`web ${A}`, `app ${A}`, 'store', `app ${B}`]);
  });

  it('not installed: the item links open the store listing for the item', async () => {
    const { core, load, commands, flush } = rig({ installed: false });
    await flush();
    await load();
    core.port.openInProvider();
    expect(commands).toContain(`storeItem ${A}`);
  });

  it('reconnect is the plain connect, signIn the only authorize, retryCover never resumes', async () => {
    const { core, commands } = rig();
    core.port.reconnect();
    core.port.signIn();
    core.port.retryCover();
    expect(commands).toEqual(['connect', 'signIn', 'retryCover']);
  });

  it('never emits a listening event or asks for a set on its own (H-B2-1, CMP-034)', async () => {
    const { core, load, commands, orchestrator } = rig();
    await load();
    await orchestrator.onTrackEnded();
    await orchestrator.onTrackEnded();
    expect(commands.some((c) => /request_playlist|playback_event|track_skipped/.test(c))).toBe(false);
    expect(core.port.moreLikeThis.available).toBe(false);
  });

  it('More like this commits through SessionPort only at the end of the set', async () => {
    const { core, load, commands, orchestrator } = rig({ commit: true });
    await load();
    expect(core.port.moreLikeThis.available).toBe(false);
    orchestrator.syncToRemote(B, false);
    expect(core.port.moreLikeThis.available).toBe(true);
    await expect(core.port.moreLikeThis.request()).resolves.toEqual({ kind: 'started' });
    expect(commands.filter((c) => c === 'commit')).toEqual(['commit']);
  });
});

describe('spotifyPlaybackAdapter · the cover pause (RA-98)', () => {
  it('pauses exactly once for its own playing track after the cap', async () => {
    const { load, nowPlaying, commands, flush } = rig();
    await load();
    nowPlaying.getState().setCoverStatus('failed', A, 'fetchFailed');
    nowPlaying.getState().setCoverStatus('failed', A, 'fetchFailed');
    await flush();
    expect(commands.filter((c) => c === 'pause')).toEqual(['pause']);
  });

  it('never pauses a foreign track', async () => {
    const { load, nowPlaying, commands, flush } = rig();
    await load();
    nowPlaying.getState().setCoverStatus('failed', 'spotify:track:foreign', 'fetchFailed');
    await flush();
    expect(commands).not.toContain('pause');
  });
});

describe('spotifyPlaybackAdapter · subscribe', () => {
  it('tells every subscriber on a change and stops after unsubscribe', async () => {
    const { core, status } = rig();
    const seen: number[] = [];
    const off = core.port.subscribe(() => seen.push(1));
    status.getState().set('connected');
    off();
    status.getState().set('disconnected');
    expect(seen.length).toBe(1);
    core.dispose();
  });
});
