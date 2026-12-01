// C-P3-2 (B2 P3 charter §3): the conductor's v2 rules, each beside its v1 control.
//   · (CMP-034; r3, E-P3-3) every requestMore is gated on `autoContinue`: false in v2, so neither end-of-queue
//     call (skipNext past the end, a track ending with nothing next) sends request_playlist;
//   · (RA-54) a pushed set the conductor may not play is never loaded (pin: shadow.pushedSetHeld);
//   · (RA-89) `isPlaying` comes from the command's result.
// Real queue; the player and socket are counting fakes with the real result shapes.

import { PlaybackOrchestrator, type PlaybackPlayer, type PlaybackSocket } from '../playbackOrchestrator';
import { PlaybackQueue, type QueueTrack } from '../playbackQueue';

const T = (id: string): QueueTrack => ({ id, uri: `spotify:track:${id}`, title: id, artist: 'x', receipt: null, recordingKey: null });

function build(over: Record<string, unknown> = {}) {
  const results = { pause: { ok: true }, resume: { ok: true } };
  const player: PlaybackPlayer & { log: string[] } = {
    log: [],
    play: async (uri) => { player.log.push(`play ${uri}`); return { ok: true }; },
    pause: async () => { player.log.push('pause'); return results.pause; },
    resume: async () => { player.log.push('resume'); return results.resume; },
  };
  const socket: PlaybackSocket & { requests: number } = {
    requests: 0,
    requestPlaylist: () => { socket.requests += 1; return socket.requests; },
    requestHeartPlaylist: () => 0,
    ensureConnected: () => {},
  };
  const orchestrator = new PlaybackOrchestrator({
    player, socket, queue: new PlaybackQueue(), scheduler: { schedule: () => 1, cancel: () => {} }, ...over,
  });
  return { orchestrator, player, socket, results };
}

describe('C-P3-2 · requestMore is gated on autoContinue (CMP-034, E-P3-3)', () => {
  it.each<[string, (o: PlaybackOrchestrator) => Promise<void> | void]>([
    ['skipNext past the end', (o) => o.skipNext()],
    ['the last track ends', (o) => o.onTrackEnded('only')],
  ])('%s with autoContinue false: 0 request_playlist', async (_l, act) => {
    const w = build({ autoContinue: () => false });
    await w.orchestrator.handlePlaylist({ tracks: [T('only')] });
    await act(w.orchestrator);
    await act(w.orchestrator);
    expect(w.socket.requests).toBe(0);
  });

  it.each<[string, (o: PlaybackOrchestrator) => Promise<void> | void]>([
    ['skipNext past the end', (o) => o.skipNext()],
    ['the last track ends', (o) => o.onTrackEnded('only')],
  ])('control, v1 (no autoContinue given): %s still sends one request_playlist', async (_l, act) => {
    const w = build();
    await w.orchestrator.handlePlaylist({ tracks: [T('only')] });
    await act(w.orchestrator);
    expect(w.socket.requests).toBe(1);
  });

  it('the gate is read at the moment of the request, not at construction', async () => {
    let on = false;
    const w = build({ autoContinue: () => on });
    await w.orchestrator.handlePlaylist({ tracks: [T('only')] });
    w.orchestrator.skipNext();
    expect(w.socket.requests).toBe(0);
    on = true;
    w.orchestrator.skipNext();
    expect(w.socket.requests).toBe(1);
  });
});

describe('C-P3-2 · RA-89 · isPlaying comes from the command result', () => {
  it('a pause the remote refused leaves isPlaying true; a refused resume leaves it false', async () => {
    const w = build();
    await w.orchestrator.handlePlaylist({ tracks: [T('a')] });
    expect(w.orchestrator.getNowPlaying().isPlaying).toBe(true);
    w.results.pause = { ok: false };
    await w.orchestrator.togglePlayPause();
    expect(w.player.log).toContain('pause'); // control: the command was sent
    expect(w.orchestrator.getNowPlaying().isPlaying).toBe(true);
    w.results.pause = { ok: true };
    await w.orchestrator.togglePlayPause();
    expect(w.orchestrator.getNowPlaying().isPlaying).toBe(false);
    w.results.resume = { ok: false };
    await w.orchestrator.togglePlayPause();
    expect(w.orchestrator.getNowPlaying().isPlaying).toBe(false);
  });
});

describe('C-P3-2 · RA-54 · acceptPushed gates only pushed (biometric) sets', () => {
  it('a refused push leaves queue, cursor, playing state and the generation guard untouched', async () => {
    const sets: unknown[] = [];
    const w = build({ acceptPushed: () => false, onSet: (s: unknown) => sets.push(s) });
    await w.orchestrator.handlePlaylist({ trigger: 'emotion', reqId: 1, tracks: [T('m1')] });
    expect(sets).toHaveLength(1);
    // (audit RA-8) arm the generation guard: past the end, one request is in flight
    w.orchestrator.skipNext();
    expect(w.socket.requests).toBe(1);
    await w.orchestrator.handlePlaylist({ trigger: 'biometric', reqId: 1, tracks: [T('b1')] });
    expect(w.player.log).toEqual(['play spotify:track:m1']);
    expect(w.orchestrator.getQueueTracks().map((t) => t.id)).toEqual(['m1']);
    expect(w.orchestrator.getNowPlaying().track?.id).toBe('m1');
    expect(sets).toHaveLength(1); // the set hook saw no refused push
    // the refused push did not answer the request: the guard still holds, so a second end sends nothing
    w.orchestrator.skipNext();
    expect(w.socket.requests).toBe(1);
  });

  it.each(['skip_loop', 'surprise', undefined])('(audit RA-7) an unrequested set with trigger %p is refused too', async (trigger) => {
    const w = build({ acceptPushed: () => false });
    await w.orchestrator.handlePlaylist({ trigger: 'emotion', reqId: 1, tracks: [T('m1')] });
    await w.orchestrator.handlePlaylist({ trigger, reqId: 1, tracks: [T('x1')] } as any);
    expect(w.player.log).toEqual(['play spotify:track:m1']);
    expect(w.orchestrator.getQueueTracks().map((t) => t.id)).toEqual(['m1']);
  });

  it.each(['emotion', 'heart'])('(audit RA-7) an answer to my own request (%s) is never gated', async (trigger) => {
    const w = build({ acceptPushed: () => false });
    await w.orchestrator.handlePlaylist({ trigger, reqId: 1, tracks: [T('a1')] });
    expect(w.player.log).toEqual(['play spotify:track:a1']);
  });

  it('an accepted push plays, and the predicate sees the payload', async () => {
    const seen: unknown[] = [];
    const w = build({ acceptPushed: (p: unknown) => { seen.push(p); return true; } });
    const push = { trigger: 'biometric', reqId: 0, tracks: [T('b1')] };
    await w.orchestrator.handlePlaylist(push);
    expect(seen).toEqual([push]);
    expect(w.player.log).toEqual(['play spotify:track:b1']);
  });

  it('control, v1 (no acceptPushed given): a push plays as before', async () => {
    const w = build();
    await w.orchestrator.handlePlaylist({ trigger: 'biometric', reqId: 0, tracks: [T('b1')] });
    expect(w.player.log).toEqual(['play spotify:track:b1']);
  });
});
