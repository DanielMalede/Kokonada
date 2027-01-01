// RA-B14, RA-B16, RA-B19: whose pause it is, how long it lasts and how old it is when the phone is asked about it.
// Over the stateful fake server, player and lock clock (elapsedRealtime, the clock the native signals use).
import { accountHarness } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';
import { EXT_NOTE_MS, LATE_PAUSE_MS, PAUSE_END_MIN } from '../../../app/params';
import { NO_ANSWER } from '../../../app/spotifyPlayer';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

async function playing() {
  const srv = new FakeServer();
  srv.consent.grantId = 'g0';
  const h = await accountHarness({ srv, device: new FakeDevice(), signedIn: true });
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  for (let i = 0; i < 6; i += 1) await pass(0);
  expect(h.s().set.phase).toBe('playing');
  return {
    ...h,
    note: () => [h.s().playIssue, h.s().extKind],
    reports: () => srv.log.filter((l) => l.event === 'set_playback').map((l) => (l.payload as { state: string }).state),
    ends: () => srv.log.filter((l) => l.event === 'set_end').map((l) => (l.payload as { reason: string }).reason),
  };
}
/** Spotify takes the pause and does not answer in time; `late()` is its report, when it comes. */
function unanswered(h: Awaited<ReturnType<typeof playing>>) {
  const really = h.player.pause.bind(h.player);
  h.player.pause = () => Promise.reject(Object.assign(new Error('no answer from Spotify'), { code: NO_ANSWER }));
  return { late: () => { h.player.pause = really; return really(); } };
}

describe('RA-B14 (MB-708, MB-728): a late "continue" is out of the pause too', () => {
  it('own pause, "continue" with no answer in time, then the music plays after all', async () => {
    const h = await playing();
    await h.s().pause();
    const really = h.player.resume.bind(h.player);
    h.player.resume = () => Promise.reject(Object.assign(new Error('no answer from Spotify'), { code: NO_ANSWER }));
    await h.s().resume();
    await really();
    await pass((PAUSE_END_MIN + 1) * 60_000);
    expect([h.ends(), h.reports()]).toEqual([[], ['paused', 'playing']]);
  });
});

describe('RA-B16 (MB-745): the phone is asked about the pause with its real age', () => {
  it('the timer stood still in the background: 40 s, not 1.5 s', async () => {
    const h = await playing();
    h.player.cause = 'call';
    await h.player.pause();
    h.lock.clock += 40_000; // the phone's clock went on while JS timers did not
    await pass(EXT_NOTE_MS);
    expect([h.player.causeAsked, h.note()]).toEqual([[40_000], ['ext', 'call']]);
  });
});

describe('RA-B19 (MB-748): a pause Spotify answered too late is still the person\'s own', () => {
  it('no "stopped outside", and the server hears "paused"; it ends the set like any own pause', async () => {
    const h = await playing();
    const { late } = unanswered(h);
    await h.s().pause();
    expect([h.s().toast?.key, h.reports()]).toEqual(['play.noControl', []]);
    h.lock.clock += 1_000;
    await late();
    await pass(EXT_NOTE_MS);
    expect([h.note(), h.reports(), h.player.causeAsked]).toEqual([[null, null], ['paused'], []]);
    await pass(PAUSE_END_MIN * 60_000);
    expect(h.ends()).toEqual(['pause_timeout']);
  });

  it('RA-B22 (MB-758): Spotify\'s report came and its answer never did: it is paused, and said so once', async () => {
    const h = await playing();
    const really = h.player.pause.bind(h.player);
    h.player.pause = async () => { await really(); throw Object.assign(new Error('no answer from Spotify'), { code: NO_ANSWER }); };
    const toast = h.s().toast;
    await h.s().pause();
    await pass(EXT_NOTE_MS);
    expect([h.reports(), h.note(), h.s().toast]).toEqual([['paused'], [null, null], toast]);
    await pass(PAUSE_END_MIN * 60_000);
    expect(h.ends()).toEqual(['pause_timeout']);
  });

  it('only for a short while, only once, and not after "continue"', async () => {
    const old = await playing();
    const a = unanswered(old);
    await old.s().pause();
    old.lock.clock += LATE_PAUSE_MS + 1;
    await a.late(); await pass(EXT_NOTE_MS);
    expect(old.note()).toEqual(['ext', 'out']);

    const twice = await playing();
    const b = unanswered(twice);
    await twice.s().pause();
    await b.late();
    await twice.player.resume();
    await twice.player.pause(); await pass(EXT_NOTE_MS);
    expect([twice.note(), twice.reports()]).toEqual([['ext', 'out'], ['paused', 'playing', 'ext_paused']]);

    const changed = await playing();
    const c = unanswered(changed);
    await changed.s().pause();
    await changed.s().resume();
    await c.late(); await pass(EXT_NOTE_MS);
    expect(changed.note()).toEqual(['ext', 'out']);
  });

  it('a pause Spotify refused leaves nothing behind: the next one is from outside', async () => {
    const h = await playing();
    h.player.controlsFail = true;
    await h.s().pause();
    h.player.controlsFail = false;
    await h.player.pause(); await pass(EXT_NOTE_MS);
    expect(h.note()).toEqual(['ext', 'out']);
  });
});
