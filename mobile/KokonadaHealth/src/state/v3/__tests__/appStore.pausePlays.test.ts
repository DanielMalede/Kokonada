// MB-754: paused in the app, played again from the headphones while the app slept, back after the limit: the set plays, so it
// is the pause that is over. Real timers: P-11's own never fires here, only the store's clock moves; the last part uses fake ones.
import { accountHarness } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { PAUSE_ASK_AGAIN_MS, PAUSE_END_MIN } from '../../../app/params';

const LIMIT = PAUSE_END_MIN * 60_000;
type Harness = Awaited<ReturnType<typeof accountHarness>>;
const open: Harness[] = [];
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); jest.useRealTimers(); });
const reasons = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_end').map((l) => l.payload.reason);
const states = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_playback').map((l) => l.payload.state);
const turn = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function pausedLong(flush = turn) {
  const h = await accountHarness({ signedIn: 'uA' });
  open.push(h);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  await h.s().pause();
  h.fg.leave();
  h.account.clock += LIMIT + 60_000;
  return h;
}

it('back: the set goes on, the server hears that it plays, and nothing ends it later', async () => {
  const h = await pausedLong();
  h.player.unheard = 'plays';
  h.fg.back();
  await turn();
  h.account.clock += LIMIT * 2;
  h.fg.leave(); h.fg.back();
  await turn();
  expect([reasons(h.srv), states(h.srv), h.s().set.phase, h.s().player.playing]).toEqual([[], ['paused', 'playing'], 'playing', true]);
});

it('"next" pressed first moves the set on; "continue" pressed first asks nothing more of it', async () => {
  const n = await pausedLong();
  n.player.unheard = 'plays';
  await n.s().next();
  await turn();
  expect([reasons(n.srv), n.s().set.trackIndex, n.s().player.playing]).toEqual([[], 1, true]);
  const c = await pausedLong();
  c.player.unheard = 'plays';
  await c.s().resume();
  await turn();
  expect([reasons(c.srv), c.player.resumes, states(c.srv)]).toEqual([[], 0, ['paused', 'playing']]);
});

it('no answer: nothing is ended and nothing is stopped; a press says it has no control; an answer later decides', async () => {
  const h = await pausedLong();
  h.player.unheard = 'no answer';
  h.fg.back();
  await turn();
  expect([reasons(h.srv), h.s().set.phase, h.player.uris.length > 0]).toEqual([[], 'playing', true]);
  await h.s().resume();
  expect([h.s().toast?.key, h.player.resumes, h.s().set.phase]).toEqual(['play.noControl', 0, 'playing']);
  h.player.unheard = null;
  h.fg.leave(); h.fg.back();
  await turn();
  expect([reasons(h.srv), h.s().set.phase]).toEqual([['pause_timeout'], 'ended']);
});

it('in the open app P-11\'s own timer asks too, and asks again when nobody answered', async () => {
  jest.useFakeTimers();
  const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
  const h = await pausedLong(async () => { for (let i = 0; i < 6; i += 1) await pass(0); });
  h.player.unheard = 'no answer';
  await pass(LIMIT);
  expect([h.player.asksPlays, reasons(h.srv)]).toEqual([1, []]);
  await pass(PAUSE_ASK_AGAIN_MS);
  expect([h.player.asksPlays, reasons(h.srv)]).toEqual([2, []]);
  h.player.unheard = null;
  await pass(PAUSE_ASK_AGAIN_MS);
  expect([h.player.asksPlays, reasons(h.srv), h.s().set.phase]).toEqual([3, ['pause_timeout'], 'ended']);
});
