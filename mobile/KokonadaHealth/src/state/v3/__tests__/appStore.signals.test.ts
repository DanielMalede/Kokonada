// MB-595 to MB-600, MB-624: what the phone and Spotify proved about the music reaches the screen's state, and nothing more.
import { accountHarness, FakeLiveHr } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';
import { EXT_NOTE_MS, PAUSE_END_MIN } from '../../../app/params';
import { STRAP_LOST_MS } from '../healthCards';
import { setKey } from '../accountKeys';
import { FakeLocal } from './__fixtures__/accountHarness';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

async function playing(o: { offers?: boolean } = {}) {
  const srv = new FakeServer({ hrOffers: o.offers ?? false });
  srv.consent.grantId = 'g0';
  const device = new FakeDevice();
  device.strapNow = { name: 'HRM-Pro' };
  const h = await accountHarness({ srv, device, signedIn: true });
  await h.s().loadDevice();
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  for (let i = 0; i < 6; i += 1) await pass(0);
  expect(h.s().set.phase).toBe('playing');
  const note = () => [h.s().playIssue, h.s().extKind];
  const reports = () => srv.log.filter((l) => l.event === 'set_playback').map((l) => l.payload.state);
  return { ...h, note, reports, live: h.live as FakeLiveHr };
}

describe('the kind of an outside pause (MB-595)', () => {
  it.each(['call', 'ear', 'app'] as const)('%s, as the phone told it; the next pause is asked about anew', async (cause) => {
    const h = await playing();
    h.player.cause = cause;
    await h.player.pause(); await pass(EXT_NOTE_MS);
    expect([h.note(), h.player.causeAsked]).toEqual([['ext', cause], [EXT_NOTE_MS]]);
    await h.player.resume();
    expect(h.note()).toEqual([null, null]);
    h.player.cause = null;
    await h.player.pause(); await pass(EXT_NOTE_MS);
    expect(h.note()).toEqual(['ext', 'out']);
  });

  it('music that came back while the phone was being asked leaves no note', async () => {
    const h = await playing();
    let answer!: (c: 'call') => void;
    h.player.pauseCause = () => new Promise((r) => { answer = r; });
    await h.player.pause(); await pass(EXT_NOTE_MS);
    await h.player.resume();
    answer('call'); await pass(0);
    expect(h.note()).toEqual([null, null]);
    h.player.pauseCause = async () => null;
    await h.player.pause(); await pass(0);
    expect(h.note()).toEqual([null, null]); // the late "call" is not this pause's
  });
});

describe('where the music went', () => {
  it('Spotify closed (MB-596): said over the pause it made; the pause still ends the set', async () => {
    const h = await playing();
    await h.player.pause();
    h.player.hear('closed'); await pass(EXT_NOTE_MS);
    expect(h.note()).toEqual(['spclosed', null]);
    await h.s().resume();
    expect([h.note(), h.player.playing]).toEqual([[null, null], true]);
  });

  it('another device (MB-597): the note, the board\'s own word, and "play here" moves it instead of a plain resume', async () => {
    const h = await playing();
    h.player.hear('elsewhere');
    expect([h.note(), h.s().device.spotifyElsewhere]).toEqual([['device', null], true]);
    h.player.hear('loading');
    expect(h.s().device.spotifyElsewhere).toBe(true); // the next song, on that same device
    h.player.hear('elsewhere');
    await h.s().resume();
    expect([h.note(), h.s().device.spotifyElsewhere, h.player.resumes]).toEqual([[null, null], false, 0]);
  });

  it('a move Spotify refuses says so and changes nothing', async () => {
    const h = await playing();
    h.player.movable = false;
    h.player.hear('elsewhere');
    await h.s().playHere();
    expect([h.note(), h.s().toast?.key]).toEqual([['device', null], 'play.noControl']);
  });
});

it('Premium: not known until Spotify says; a "no" is asked again when the person is back in the app', async () => {
  const h = await playing();
  expect(h.s().device.spotifyPremium).toBeNull();
  h.player.onDemand = false; h.player.askOnDemand();
  expect(h.s().device.spotifyPremium).toBe(false);
  await h.s().loadDevice();
  expect(h.s().device.spotifyPremium).toBe(false);
  h.player.onDemand = true; // upgraded in Spotify meanwhile
  h.fg.leave(); h.fg.back();
  expect(h.s().device.spotifyPremium).toBe(true);
  await h.s().spotifyDisconnect();
  expect(h.s().device.spotifyPremium).toBeNull();
});

describe('the strap is settling (MB-599)', () => {
  it('said while its readings are not settled, in this set, where offers exist; gone when settled, silent or withdrawn', async () => {
    const h = await playing({ offers: true });
    h.warming.tell(true);
    expect(h.s().bleWarm).toBe(false); // no reading of this set yet
    h.live.read(70);
    expect(h.s().bleWarm).toBe(true);
    h.warming.tell(false);
    expect(h.s().bleWarm).toBe(false);
    h.warming.tell(true);
    expect(h.s().bleWarm).toBe(true); // a new link settles anew
    h.live.bpm = null; await pass(STRAP_LOST_MS);
    expect([h.s().bleWarm, h.note()]).toEqual([false, ['source', null]]);
    h.live.read(71);
    expect(h.s().bleWarm).toBe(true);
    await h.s().withdrawConsent();
    expect(h.s().bleWarm).toBe(false);
  });

  it('with no offers on the server, "until then no offers" would promise some: not said', async () => {
    const h = await playing({ offers: false });
    h.warming.tell(true); h.live.read(70);
    expect(h.s().bleWarm).toBe(false);
  });
});

describe('the set was cut by the end of the app (MB-600)', () => {
  const boot = async (lastExit: 'system' | 'user' | 'crash' | null, marked = true) => {
    const local = new FakeLocal();
    if (marked) local.setItem(setKey('u1'), 'set-left');
    const h = await accountHarness({ local, signedIn: 'u1', lastExit });
    await pass(0);
    return h;
  };
  it('Android stopped it, or it crashed: said, until the next set is asked for', async () => {
    for (const why of ['system', 'crash'] as const) {
      const h = await boot(why);
      expect(h.s().bgKilled).toBe(why);
      h.s().tapPlate({ x: 0.2, y: 0.3 });
      await h.s().makeSet();
      expect(h.s().bgKilled).toBeNull();
    }
  });
  it('the person closed it, nobody knows, or this account had no set: nothing', async () => {
    expect([(await boot('user')).s().bgKilled, (await boot(null)).s().bgKilled, (await boot('system', false)).s().bgKilled]).toEqual([null, null, null]);
  });
});

describe('a song that could not start in the middle of a set (MB-624)', () => {
  it('is told to the server as a pause, and its timer ends the set', async () => {
    const h = await playing();
    h.player.songFails = true;
    await h.s().next();
    expect([h.note(), h.reports()]).toEqual([['fail', null], ['ext_paused']]);
    await pass(PAUSE_END_MIN * 60_000);
    expect([h.s().set.phase, h.note()]).toEqual(['ended', ['ext', 'long']]);
  });

  it('a second failed song keeps the first one\'s clock; a song that starts ends the pause', async () => {
    const h = await playing();
    h.player.songFails = true;
    await h.s().next();
    await pass((PAUSE_END_MIN - 1) * 60_000);
    await h.s().next();
    expect(h.reports()).toEqual(['ext_paused']);
    await pass(60_000);
    expect(h.s().set.phase).toBe('ended');

    const g = await playing();
    g.player.songFails = true;
    await g.s().next();
    g.player.songFails = false;
    await g.s().next();
    expect([g.note(), g.reports()]).toEqual([[null, null], ['ext_paused', 'playing']]);
    await pass(PAUSE_END_MIN * 60_000 * 2);
    expect(g.s().set.phase).toBe('playing');
  });
});

it('nothing listens after the store is disposed', async () => {
  const h = await playing();
  h.store.getState().dispose();
  expect(h.warming.listeners()).toBe(0);
});
