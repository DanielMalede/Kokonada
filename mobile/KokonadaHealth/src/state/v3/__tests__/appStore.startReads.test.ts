// RA-1, RA-2, RA-4, RA-5: what the start's own reads may leave behind. An empty archive is not said after a moment was made; a read that
// cannot succeed is not made for ever; the coach that was skipped is not a first run that is over; a late answer is nobody else's.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { COACH_DONE_KEY } from '../appStore';

type H = Awaited<ReturnType<typeof accountHarness>>;
const MIN = 60_000;
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const settle = async () => { for (let i = 0; i < 10; i += 1) await tick(); };
const open: H[] = [];
const start = async (o: Parameters<typeof accountHarness>[0] = {}) => {
  const h = await accountHarness({ local: new FakeLocal(), signedIn: 'uA', boot: false, ...o });
  open.push(h);
  return h;
};
/** The moments read answers this; returns how many times it was asked. */
const answers = (h: H, r: unknown) => { const n = { count: 0 }; h.svc.moments.list = async () => { n.count += 1; return r as never; }; return n; };
const POINT = { x: 0.2, y: 0.3 };
beforeEach(() => jest.useFakeTimers());
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); jest.useRealTimers(); });

describe('RA-1: an empty archive that was read is not said once a moment was made', () => {
  it.each(['set', 'note'] as const)('a first %s: the archive does not open on "your moments will wait here"', async (kind) => {
    const h = await start();
    await h.s().boot(); await settle();
    expect(h.s().moments.state).toBe('empty');
    h.s().go('session'); h.s().tapPlate(POINT);
    if (kind === 'set') await h.s().makeSet(); else await h.s().saveMoment();
    await settle();
    expect(h.s().moments).toEqual({ state: 'idle', items: [] });
  });
  it('a note that waited for the line and went up later', async () => {
    const h = await start();
    await h.s().boot(); await settle();
    h.s().setOnline(false);
    h.s().go('session'); h.s().tapPlate(POINT);
    await h.s().saveMoment(); await settle();
    expect(h.s().pendingMoments).toHaveLength(1);
    h.s().setOnline(true);
    await h.s().flushPending(); await settle();
    expect([h.s().pendingMoments.length, h.s().moments.state]).toEqual([0, 'idle']);
  });
  it('with the archive open it is read again, so no skeleton is left standing', async () => {
    const h = await start();
    await h.s().boot(); await settle();
    h.s().setOnline(false);
    h.s().go('session'); h.s().tapPlate(POINT);
    await h.s().saveMoment(); await settle();
    h.s().go('archive');
    h.s().setOnline(true);
    await h.s().flushPending(); await settle();
    expect([h.s().moments.state, h.s().moments.items.length]).toEqual(['list', 1]);
  });
  it('an empty answer asked for before the set was made says nothing', async () => {
    const h = await start();
    let late: (r: unknown) => void = () => undefined;
    const real = h.svc.moments.list.bind(h.svc.moments);
    h.svc.moments.list = () => new Promise((r) => { late = r as never; });
    await h.s().boot(); await settle();
    h.svc.moments.list = real;
    h.s().go('session'); h.s().tapPlate(POINT);
    await h.s().makeSet(); await settle();
    expect(h.s().set.phase).toBe('playing');
    late({ ok: true, status: 200, data: { items: [], next: null } }); await settle();
    expect(h.s().moments.state).toBe('idle');
  });
});

describe('RA-2: a read of the start that gets nothing', () => {
  it.each([['a 403', { ok: false, status: 403 }], ['a 400', { ok: false, status: 400 }], ['a body that is not ours', { ok: false, malformed: true }], ['a page with no list', { ok: true, status: 200, data: {} }]])('%s: asked once', async (_n, r) => {
    const h = await start();
    const n = answers(h, r);
    await h.s().boot(); await settle();
    await tick(6 * 60 * MIN);
    expect([n.count, h.s().moments.state]).toEqual([1, 'idle']);
  });
  it.each([['no answer', { ok: false }], ['a 500', { ok: false, status: 500 }], ['a 429', { ok: false, status: 429 }]])('%s: asked again later and later, and not for ever', async (_n, r) => {
    const h = await start();
    const n = answers(h, r);
    await h.s().boot(); await settle();
    const at: number[] = [];
    for (let m = 1; m <= 12 * 60; m += 1) { const was = n.count; await tick(MIN); if (n.count > was) at.push(m); }
    const waits = at.map((m, i) => m - (at[i - 1] ?? 0));
    expect(waits[0]).toBeLessThanOrEqual(2);
    expect(waits.slice(1).every((w, i) => w >= waits[i])).toBe(true);
    expect(waits.at(-1)!).toBeGreaterThan(waits[0]);
    expect(n.count).toBeLessThanOrEqual(7);
  });
  it('after it gave up, the line coming back asks again', async () => {
    const h = await start();
    const n = answers(h, { ok: false, status: 500 });
    await h.s().boot(); await settle();
    await tick(12 * 60 * MIN);
    const was = n.count;
    h.srv.push('connect' as never, undefined); await settle();
    expect(n.count).toBe(was + 1);
  });
  it('the plan, which nothing can be built without, is still asked for, never more often than each half hour in the end', async () => {
    const h = await start();
    let n = 0;
    h.svc.plan.get = async () => { n += 1; return { ok: false, status: 429 } as never; };
    await h.s().boot(); await settle();
    await tick(6 * 60 * MIN);
    const was = n;
    await tick(60 * MIN);
    expect([n - was >= 1, n - was <= 2]).toEqual([true, true]);
  });
});

describe('RA-4: the coach that was seen is not the first run that is over', () => {
  const again = async (local: FakeLocal, who = 'uA') => { const h = await start({ local, signedIn: who }); return [h.s().firstRun, h.s().coachDone]; };
  it('skipped: the next start is still a first run, without the coach', async () => {
    const local = new FakeLocal();
    const h = await start({ local });
    h.s().coachSkip();
    expect([h.s().firstRun, h.s().coachDone]).toEqual([true, true]);
    expect(await again(local)).toEqual([true, true]);
    await (await start({ local })).s().boot(); await settle();
    expect(await again(local)).toEqual([true, true]);
  });
  it('walked to its end: the same', async () => {
    const local = new FakeLocal();
    const h = await start({ local });
    h.s().coachNext(); h.s().coachNext();
    expect(await again(local)).toEqual([true, true]);
  });
  it('a skip after the first run was over does not bring it back', async () => {
    const local = new FakeLocal();
    const h = await start({ local });
    await h.s().boot(); await settle();
    h.s().go('session'); h.s().tapPlate(POINT);
    await h.s().saveMoment(); await settle();
    h.s().coachSkip();
    expect(await again(local)).toEqual([false, true]);
  });
  it.each([['1', false, true], ['uA', false, true], ['left', true, true], ['uB', true, true], [null, true, false]] as const)('a phone that holds %s from before', async (held, first, coach) => {
    const local = new FakeLocal();
    if (held) local.setItem(COACH_DONE_KEY, held);
    expect(await again(local)).toEqual([first, coach]);
  });
});

describe('RA-5: an answer that comes when its person is gone', () => {
  const page = { ok: true, status: 200, data: { items: [{ momentId: 'mA', kind: 'set', createdAt: '2026-12-20T10:00:00.000Z', endedAt: null, taps: [POINT], contextKey: null, answers: { fit: null, reasons: [], after: [] } }], next: null } };
  const waiting = async (local: FakeLocal) => {
    const h = await start({ local });
    let late: (r: unknown) => void = () => undefined;
    h.svc.moments.list = () => new Promise((r) => { late = r as never; });
    await h.s().boot(); await settle();
    return { h, answer: async () => { late(page); await settle(); } };
  };
  it('signed out to sign in again: nothing is written for "anyone", and nothing is shown', async () => {
    const local = new FakeLocal();
    const { h, answer } = await waiting(local);
    h.s().relogin();
    await answer();
    expect([local.getItem(COACH_DONE_KEY), h.s().moments.items, h.s().firstRun]).toEqual([null, [], true]);
    expect((await start({ local, signedIn: 'uB' })).s().firstRun).toBe(true);
  });
  it('another person is signed in by then', async () => {
    const local = new FakeLocal();
    const { h, answer } = await waiting(local);
    h.signIn({ id: 'uB', kind: 'google', email: 'b@example.com', newPhoneUntil: null });
    await answer();
    expect([local.getItem(COACH_DONE_KEY), h.s().moments.items]).toEqual([null, []]);
  });
  it('the store is gone', async () => {
    const local = new FakeLocal();
    const { h, answer } = await waiting(local);
    h.s().dispose();
    await answer();
    expect([local.getItem(COACH_DONE_KEY), h.s().moments.items]).toEqual([null, []]);
  });
  it('a store that is gone before its start is over reads no moments', async () => {
    const h = await start();
    const n = answers(h, page);
    const real = h.svc.plan.get.bind(h.svc.plan);
    h.svc.plan.set = async () => { h.s().dispose(); return { ok: false, status: 404 } as never; };
    h.svc.plan.get = real;
    h.svc.local!.setItem('pebble.set.uA.v1', 's-old');
    await h.s().boot(); await settle();
    expect(n.count).toBe(0);
  });
  it('with an account service and nobody signed in, the end of a coach is not "anyone"', async () => {
    const local = new FakeLocal();
    const h = await start({ local, signedIn: false });
    h.s().tapPlate(POINT);
    await h.s().saveMoment(); await settle();
    expect(local.getItem(COACH_DONE_KEY)).not.toBe('1');
  });
});
