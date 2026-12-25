// Why the music is not simply playing (prototype L538, L1244): only what this phone saw, for as long as it is so.
import { accountHarness, FakeLiveHr } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';
import { EXT_NOTE_MS, PAUSE_END_MIN } from '../../../app/params';
import { STRAP_LOST_MS } from '../healthCards';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

async function playing(phone: (d: FakeDevice) => void = () => undefined) {
  const srv = new FakeServer();
  srv.consent.grantId = 'g0';
  const device = new FakeDevice();
  phone(device);
  const h = await accountHarness({ srv, device, signedIn: true });
  await pass(0);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  for (let i = 0; i < 6; i += 1) await pass(0);
  expect(h.s().set.phase).toBe('playing');
  const note = () => [h.s().playIssue, h.s().extKind];
  const reports = () => srv.log.filter((l) => l.event === 'set_playback').map((l) => l.payload.state);
  return { ...h, note, reports };
}

it('nothing while it plays, and nothing for the person\'s own pause', async () => {
  const h = await playing();
  expect(h.note()).toEqual([null, null]);
  await h.s().pause(); await pass(EXT_NOTE_MS * 2);
  expect(h.note()).toEqual([null, null]);
});

it('a pause from outside is said once it lasts, without a cause nobody told us; music again takes it away', async () => {
  const h = await playing();
  await h.player.pause(); await pass(EXT_NOTE_MS - 1);
  expect(h.note()).toEqual([null, null]); // Spotify's own short pause between two songs
  await h.player.resume(); await pass(EXT_NOTE_MS);
  expect(h.note()).toEqual([null, null]);
  await h.player.pause(); await pass(EXT_NOTE_MS);
  expect(h.note()).toEqual(['ext', 'out']);
  await h.s().resume();
  expect([h.note(), h.player.playing]).toEqual([[null, null], true]);
});

it('a pause that ended the set says so, until the next set', async () => {
  const h = await playing();
  await h.s().pause(); await pass(PAUSE_END_MIN * 60_000);
  expect([h.s().set.phase, h.note()]).toEqual(['ended', ['ext', 'long']]);
  h.s().newSet();
  expect(h.note()).toEqual([null, null]);
});

it('a set the person ended says nothing of a pause', async () => {
  const h = await playing();
  await h.s().pause();
  await h.s().endSet('user_stopped');
  expect([h.s().set.phase, h.note()]).toEqual(['ended', [null, null]]);
});

it('a song on its way: loading; one that could not start: stopped here, and "continue" that fails changes nothing', async () => {
  const h = await playing();
  h.player.hear('loading');
  expect(h.note()).toEqual(['buffer', null]);
  h.player.hear('ok');
  h.player.songFails = true;
  await h.s().next();
  expect(h.note()).toEqual(['fail', null]);
  await h.s().resume();
  expect([h.note(), h.reports()]).toEqual([['fail', null], ['ext_paused']]); // MB-624: the silence is told once, not as the set playing on
  h.player.songFails = false;
  await h.s().resume();
  expect([h.note(), h.player.playing]).toEqual([[null, null], true]);
});

it('MB-623: "next" out of a pause plays, and the pause no longer ends the set', async () => {
  const h = await playing();
  await h.s().pause();
  await h.s().next();
  expect([h.player.playing, h.reports()]).toEqual([true, ['paused', 'playing']]);
  await pass(PAUSE_END_MIN * 60_000 * 2);
  expect(h.s().set.phase).toBe('playing');
});

it('a resume Spotify did not answer keeps the pause\'s own end', async () => {
  const h = await playing();
  await h.s().pause();
  h.player.controlsFail = true;
  await h.s().resume();
  await pass(PAUSE_END_MIN * 60_000);
  expect(h.s().set.phase).toBe('ended');
});

describe('the strap', () => {
  const strap = async (heard: boolean) => {
    const h = await playing((d) => { d.strapNow = { name: 'HRM-Pro' }; });
    const live = h.live as FakeLiveHr;
    if (heard) live.read(70);
    return { ...h, live };
  };

  it('heard in this set and silent since: disconnected; its next reading takes the note away', async () => {
    const h = await strap(true);
    await pass(STRAP_LOST_MS / 2);
    h.live.read(71);
    h.live.bpm = null;
    await pass(STRAP_LOST_MS - 1);
    expect(h.note()).toEqual([null, null]);
    await pass(1);
    expect(h.note()).toEqual(['source', null]);
    h.live.read(72);
    expect(h.note()).toEqual([null, null]);
  });

  it('never heard in this set: nothing is claimed; forgotten, or with the consent withdrawn: nothing either', async () => {
    const quiet = await strap(false);
    await pass(STRAP_LOST_MS * 2);
    expect(quiet.note()).toEqual([null, null]);
    for (const leave of ['strapForget', 'withdrawConsent'] as const) {
      const h = await strap(true);
      h.live.bpm = null;
      await pass(STRAP_LOST_MS);
      expect(h.note()).toEqual(['source', null]);
      await h.s()[leave]();
      expect(h.note()).toEqual([null, null]);
    }
  });
});
