// BE-417, MB-760, MB-763: one press of "softer" or "livelier", all the way round: the button, the real client, the server's own
// shapes (docs/contracts D-03, D-07, S-06, S-20, H-06), the real App Remote player over a Spotify that plays by itself, and back
// to what the person reads: up next, the word under the button, the toast, and the row of the receipt. Both ways of playing a
// set: song by song, and as the account's playlist, whose copy in Spotify still has the old songs.
import React from 'react';
import { act, byTestId, press, texts } from '../ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../navigation/v3/PebbleRoot';
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';
import { progressOf } from '../../pages/P3/v3/trackProgress';
import { t } from '../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const LONG = 200_000;
const uri = (n: number) => `spotify:track:t${n}`;
const LIST = 'spotify:playlist:kokonadaSession';

/** How far the phone's clock is ahead of the real one: a song is played by moving it. */
let ahead = 0;
let clock: jest.SpyInstance;
beforeEach(() => { ahead = 0; const real = Date.now.bind(Date); clock = jest.spyOn(Date, 'now').mockImplementation(() => real() + ahead); });
afterEach(() => { clock.mockRestore(); });

/** Spotify: one song, or its own copy of the playlist, which it goes on in by itself. After a lone song it plays a radio song. */
class Spotify implements RemoteLike {
  asked: string[] = [];
  now: string | null = null;
  private copy: string[] | null = null;
  private place = -1;
  private since = 0;
  private subs = new Set<(s: RemoteState) => void>();
  private begin(u: string) { this.now = u; this.since = Date.now(); const s = this.state(); this.subs.forEach((cb) => cb(s)); }
  private state(): RemoteState { return { trackUri: this.now, isPaused: this.now === null, positionMs: Date.now() - this.since, durationMs: LONG }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.subs.add(cb); return () => { this.subs.delete(cb); }; }
  async getPlayerState() { return this.state(); }
  async playUri(u: string) { this.asked.push(u); this.copy = null; this.begin(u); }
  async playAt(context: string, index: number) { this.asked.push(`${context}#${index}`); this.copy = [1, 2, 3, 4, 5].map(uri); this.place = index; this.begin(this.copy[index]); }
  async pause() { /* the tests of the loop pause nothing */ }
  async resume() { /* as above */ }
  /** The song runs to its end. */
  finish() {
    ahead += LONG - (Date.now() - this.since);
    const next = this.copy?.[this.place + 1];
    if (next) { this.place += 1; this.begin(next); } else { this.copy = null; this.begin('spotify:track:radio'); }
  }
}

describe.each([['song by song', false], ['as the playlist', true]] as const)('one press, all the way round, %s', (_name, asPlaylist) => {
  const open: Array<() => void> = [];
  afterEach(() => { open.splice(0).forEach((f) => f()); });

  async function playing() {
    const spotify = new Spotify();
    const h = await harness({ player: spotifyPlayer(spotify, { asPlaylist: () => asPlaylist }), now: () => new Date(Date.now()) });
    open.push(() => h.s().dispose());
    h.srv.contextUri = LIST;
    await h.toPlaying();
    const r = await h.mount(<PebbleRoot />);
    await flush(8);
    expect([h.s().set.phase, h.s().screen, spotify.asked]).toEqual(['playing', 'playing', [asPlaylist ? `${LIST}#0` : uri(1)]]);
    const steer = async (d: -1 | 1) => { await press(r.root, he(d < 0 ? 'steer.softer' : 'steer.livelier')); await flush(8); };
    /** The song Spotify settles on once this one is over. */
    const finish = async () => { await act(async () => { spotify.finish(); }); await flush(12); return spotify.now; };
    const upNext = async () => {
      await press(r.root, he('play.upNext'));
      const rows = byTestId(r.root, 'upnext-row').map((n) => String(n.props.accessibilityLabel).split(' · ')[0]);
      await act(async () => { h.s().closeSheet(); });
      return rows;
    };
    const receipt = async () => {
      const id = h.s().set.momentId!;
      await act(() => h.s().openReceipt(id, 'playing'));
      await flush();
      return texts(r.root);
    };
    /** The words of the two halves of the button, and nothing else on the screen. */
    const pill = () => texts(r.root.findAll((n) => n.props.testID === 'steer')[0]);
    return { h, r, spotify, pill, setId: h.s().set.setId!, steer, finish, upNext, receipt, toast: () => h.s().toast?.key };
  }

  it('softer: the new songs are up next, they are what plays, and the button, the toast and the receipt say the same thing', async () => {
    const x = await playing();
    x.h.srv.steerSongs = () => [11, 12, 13, 14];
    await x.steer(-1);
    expect(x.toast()).toBe('steer.toast.softer');
    expect(x.pill()).toContain(he('steer.fromNext'));
    expect(x.spotify.now).toBe(uri(1)); // the song that plays is not touched
    expect(await x.upNext()).toEqual(['Song 11', 'Song 12', 'Song 13', 'Song 14']);
    expect([await x.finish(), await x.finish(), await x.finish()]).toEqual([uri(11), uri(12), uri(13)]);
    expect(x.pill()).not.toContain(he('steer.fromNext'));
    expect(x.h.srv.sets.get(x.setId)!.trackIndex).toBe(3);
    expect(await x.receipt()).toContain(he('trail.steer.softer'));
  });

  it('pressed in the last seconds: the next song stays, the change is the one after it, and every word says so', async () => {
    const x = await playing();
    x.h.srv.steerSongs = () => [12, 13, 14];
    ahead += LONG - 10_000;
    await x.steer(1);
    expect(x.toast()).toBe('steer.toast.later.livelier');
    expect(x.pill()).toContain(he('steer.fromLater'));
    expect(await x.upNext()).toEqual(['Song 2', 'Song 12', 'Song 13', 'Song 14']);
    expect(await x.finish()).toBe(uri(2));
    expect(x.pill()).toContain(he('steer.fromNext'));
    expect(await x.finish()).toBe(uri(12));
    expect(await x.receipt()).toContain(he('trail.steer.livelier'));
  });

  it('MB-818: the song\'s clock goes on through the change, and a second press near its end is told the time that is really left', async () => {
    const x = await playing();
    x.h.srv.steerSongs = (dir) => (dir === 'softer' ? [11, 12, 13, 14] : [22, 23, 24]);
    const elapsed = () => progressOf(x.h.s().playClock, x.h.s().player.playing, Date.now())!.elapsedMs;
    ahead += 60_000;
    await x.steer(-1);
    expect(await x.upNext()).toEqual(['Song 11', 'Song 12', 'Song 13', 'Song 14']);
    expect([elapsed() >= 60_000, elapsed() < 90_000]).toEqual([true, true]);
    ahead += LONG - 60_000 - 12_000;
    await x.steer(1);
    const left = x.h.srv.log.filter((l) => l.event === 'steer_set').pop()!.payload.msToTrackEnd;
    expect([left > 0, left <= 12_000]).toEqual([true, true]);
    expect(x.toast()).toBe('steer.toast.later.livelier');
    expect(await x.upNext()).toEqual(['Song 11', 'Song 22', 'Song 23', 'Song 24']);
  });

  it('no fitting song: nothing is claimed anywhere; the songs that come later are taken, and only then the row says so', async () => {
    const x = await playing();
    x.h.srv.steerSongs = () => null;
    await x.steer(-1);
    expect(x.toast()).toBe('steer.toast.kept');
    expect(x.pill()).not.toContain(he('steer.fromNext'));
    expect(await x.upNext()).toEqual(['Song 2', 'Song 3', 'Song 4', 'Song 5']);
    // BE-889: the server stores `changed` only as true, so a press that changed no song has a row that claims nothing of the songs.
    expect(await x.receipt()).toContain(he('trail.steer.softer.asked'));
    await act(async () => { x.h.srv.lateSongs(x.setId, [21, 22, 23, 24]); });
    await flush(8);
    expect(await x.receipt()).toContain(he('trail.steer.softer'));
    expect([await x.finish(), await x.finish()]).toEqual([uri(21), uri(22)]);
  });
});
