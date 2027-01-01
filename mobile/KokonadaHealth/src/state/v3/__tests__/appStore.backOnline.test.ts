// The connection returns: what is said (MB-783, prototype :844), what waits for the withdrawal (MB-784), which moments went up
// late (:1368), a save the server refuses for good (MB-797), and what of a refusal reaches the log (MB-781).
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { hold } from './__fixtures__/hold';
import { pendingKey } from '../accountKeys';
import { bodyConsent } from '../healthCards';

const tick = async (n = 10) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;
const POINT = { x: 0.3, y: -0.4 };
const NOTE = {
  momentId: 'n1', kind: 'note' as const, createdAt: '2026-12-01T10:00:00.000Z', endedAt: null, taps: [POINT], contextKey: null, plan: null,
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
};
async function start(local = new FakeLocal()) {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  srv.moments.push({ ...NOTE });
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  await tick();
  return h;
}
const leave = (h: H) => { h.srv.online = false; h.s().setOnline(false); };
const comeBack = async (h: H, away = 60_000) => {
  h.account.clock += away;
  h.srv.online = true;
  h.s().clearToast(h.s().toast?.id ?? -1);
  h.s().setOnline(true);
  await tick();
  return h.s().toast?.key ?? null;
};
const save = async (h: H) => { h.s().tapPlate(POINT); await h.s().saveMoment(); };
const REFUSE = { status: 503, code: 'UNAVAILABLE' };
const events = (h: H) => h.srv.log.map((l) => l.event);

describe('MB-783: the connection is back', () => {
  it('nothing was owed: everything is synced; a short drop says nothing', async () => {
    const h = await start();
    leave(h);
    expect(await comeBack(h)).toBe('back.synced');
    leave(h);
    expect(await comeBack(h, 3_000)).toBeNull();
  });

  it.each([
    ['the withdrawal', { wd: true }, 'back.wdDone', 'back.wdWait'],
    ['the withdrawal and a deletion', { wd: true, del: true }, 'back.wdDelDone', 'back.wdDelWait'],
    ['the withdrawal, and a moment waits', { wd: true, moment: true }, 'back.wdDone', 'back.wdWaitMoments'],
    ['the withdrawal and a deletion, and a moment waits', { wd: true, del: true, moment: true }, 'back.wdDelDone', 'back.wdDelWaitMoments'],
    ['a deletion', { del: true }, 'back.delDone', 'back.delWait'],
    ['a moment only', { moment: true }, 'back.synced', 'back.synced'],
  ] as Array<[string, { wd?: boolean; del?: boolean; moment?: boolean }, string, string]>)('%s: done, or not finished yet, as the server answered', async (_name, owed, done, wait) => {
    for (const refused of [false, true]) {
      const h = await start();
      leave(h);
      if (owed.del) await h.s().deleteMoment('n1');
      if (owed.moment) await save(h);
      if (owed.wd) await h.s().withdrawConsent();
      if (refused) { h.srv.withdrawFails = REFUSE; h.srv.failDelete = true; }
      expect(await comeBack(h)).toBe(refused ? wait : done);
      h.s().dispose();
    }
  });

  it('it is said after the server answered, and once', async () => {
    const h = await start();
    leave(h);
    await h.s().withdrawConsent();
    const answer = hold(h.svc.consent, 'withdraw', 'after');
    expect(await comeBack(h)).toBeNull();
    answer.release();
    await tick();
    const said = h.s().toast;
    expect(said?.key).toBe('back.wdDone');
    h.srv.push('connect' as never, undefined);
    await tick();
    expect(h.s().toast).toEqual(said);
  });

  it('the line is lost again before the answers: nothing is said', async () => {
    const h = await start();
    leave(h);
    await h.s().deleteMoment('n1');
    const answer = hold(h.svc.moments, 'remove', 'after');
    expect(await comeBack(h)).toBeNull();
    leave(h);
    h.s().clearToast(h.s().toast?.id ?? -1);
    answer.release();
    await tick();
    expect(h.s().toast).toBeNull();
  });

  it('a withdrawal the server knows nothing of, or whose erasure it still owes, is not called complete', async () => {
    for (const how of ['unknown', 'owes'] as const) {
      const h = await start();
      leave(h);
      await h.s().withdrawConsent();
      if (how === 'unknown') h.srv.withdrawGrantNotFound = true; else h.srv.erasurePending = true;
      expect(await comeBack(h)).toBeNull();
    }
  });

  it('something still waits: "everything is synced" is not said', async () => {
    const h = await start();
    leave(h);
    await save(h);
    h.srv.noteFails = REFUSE;
    expect(await comeBack(h)).toBeNull();
  });
});

describe('MB-784: while a withdrawal waits, no moment goes up before it', () => {
  it('a moment saved offline goes after it, and carries no reading', async () => {
    const h = await start();
    h.live.read(71);
    leave(h);
    await save(h);
    await h.s().withdrawConsent();
    h.srv.withdrawFails = REFUSE;
    await comeBack(h);
    expect(events(h)).not.toContain('POST /api/moments');
    h.srv.withdrawFails = null;
    await h.s().flushPending();
    expect(events(h).filter((e) => e.startsWith('POST /api/')).slice(-2)).toEqual(['POST /api/consent/withdraw', 'POST /api/moments']);
    const body = h.srv.log.find((l) => l.event === 'POST /api/moments')!.payload.body;
    expect(Object.keys(body).filter((k) => !['clientAt', 'clientId', 'contextKey', 'taps', 'tz'].includes(k))).toEqual([]);
  });

  it('a moment saved now, with the server there and the withdrawal still refused, waits too and says so', async () => {
    const h = await start();
    h.srv.withdrawFails = REFUSE;
    expect(await h.s().withdrawConsent()).toBe('pending');
    await save(h);
    expect([events(h).includes('POST /api/moments'), h.s().pendingMoments.length, h.s().toast?.key]).toEqual([false, 1, 'toast.savedAfterWd']);
    h.srv.withdrawFails = null;
    await h.s().flushPending();
    expect(h.s().pendingMoments).toEqual([]);
  });

  it('a withdrawal made while the queue is on its way stops the rest of it', async () => {
    const h = await start();
    leave(h);
    await save(h); await save(h);
    const first = hold(h.svc.moments, 'saveNote', 'after');
    h.srv.withdrawFails = REFUSE;
    await comeBack(h);
    expect(await h.s().withdrawConsent()).toBe('pending');
    first.release();
    await tick();
    expect([events(h).filter((e) => e === 'POST /api/moments').length, h.s().pendingMoments.length]).toEqual([1, 1]);
  });
});

describe('a moment saved without a connection that went up later', () => {
  it('the mark goes with a sign-out, from the phone too, and with a moment the server no longer has', async () => {
    for (const how of ['out', 'gone'] as const) {
      const local = new FakeLocal();
      const h = await start(local);
      leave(h);
      await save(h);
      await comeBack(h);
      const [late] = h.s().offlineSaved;
      if (how === 'out') await h.s().signOut();
      else { h.srv.moments = []; await h.s().openMoment(late); }
      await tick();
      expect([h.s().offlineSaved, [...local.disk.values()].some((v) => v.includes(late))]).toEqual([[], false]);
    }
  });

  it('is marked on this phone, after a restart too; one saved online is not', async () => {
    const local = new FakeLocal();
    const h = await start(local);
    await save(h);
    leave(h);
    await save(h);
    await comeBack(h);
    const [late] = h.srv.moments.filter((m) => m.momentId !== 'n1').map((m) => m.momentId);
    expect(h.s().offlineSaved).toEqual([late]);
    h.s().dispose();
    const next = await accountHarness({ srv: h.srv, local, signedIn: 'uA' });
    expect(next.s().offlineSaved).toEqual([late]);
    expect(JSON.stringify(h.srv.log)).not.toMatch(/offlineSaved|offline/);
    expect(local.disk.get(pendingKey('uA'))).toContain(late);
    await next.s().deleteMoment(late);
    expect([next.s().offlineSaved, [...local.disk.values()].some((v) => v.includes(late))]).toEqual([[], false]);
  });
});

describe('MB-797: a save the server refuses for good', () => {
  it.each([400, 409])('a %i gives one send, and the moment stays on the phone, in the next run too', async (status) => {
    const local = new FakeLocal();
    const h = await start(local);
    leave(h);
    await save(h);
    h.srv.noteFails = { status, code: 'BAD_REQUEST' };
    await comeBack(h);
    await h.s().flushPending();
    h.s().dispose();
    const next = await accountHarness({ srv: h.srv, local, signedIn: 'uA' });
    await tick();
    expect([events(h).filter((e) => e === 'POST /api/moments').length, next.s().pendingMoments.map((m) => m.refused)]).toEqual([1, [true]]);
  });

  it.each([401, 403, 429, 500, 503])('a %i is tried again', async (status) => {
    const h = await start();
    leave(h);
    await save(h);
    h.srv.noteFails = { status, code: 'X' };
    await comeBack(h);
    h.srv.noteFails = null;
    await h.s().flushPending();
    expect(h.s().pendingMoments).toEqual([]);
  });

  it('refused at once: it is not promised to the archive', async () => {
    const h = await start();
    h.srv.noteFails = { status: 400, code: 'BAD_REQUEST' };
    await save(h);
    expect([h.s().toast?.key, h.s().pendingMoments.length]).toEqual(['toast.savedPhoneOnly', 1]);
  });
});

it('MB-781: only names from the contract reach the log', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const h = await start();
  h.srv.push('wire_error' as never, { v: 3, event: 'user 64af at mail@example.com', code: 'token abc' } as never);
  h.srv.push('wire_error' as never, { v: 3, event: 'set_playback', code: 'RATE_LIMITED' } as never);
  expect(warn.mock.calls.filter((c) => c[0] === '[koko] refused')).toEqual([['[koko] refused', 'unknown', 'unknown'], ['[koko] refused', 'set_playback', 'RATE_LIMITED']]);
  warn.mockRestore();
});

describe('MB-799: what is known of the consent to the body readings', () => {
  const of = (h: H) => bodyConsent(h.s());
  const open = async (srv: FakeServer, local = new FakeLocal(), online = true) => {
    srv.online = online;
    const h = await accountHarness({ srv, local, signedIn: 'uA' });
    await tick();
    return h;
  };

  it.each(['none', 'withdrawn'] as const)("the server's %s is kept for a start without a connection, and goes with a sign-out", async (record) => {
    const srv = new FakeServer();
    srv.consent.record = record;
    const local = new FakeLocal();
    (await open(srv, local)).s().dispose();
    const next = await open(srv, local, false);
    expect(of(next)).toBe(record);
    await next.s().signOut();
    expect([of(next), [...local.disk.keys()].filter((k) => k.startsWith('pebble.wdinfo'))]).toEqual(['unknown', []]);
  });

  it('nothing is claimed while it is not known: no connection on a first start, or a server that does not say', async () => {
    expect(of(await open(new FakeServer(), undefined, false))).toBe('unknown');
    expect(of(await open(new FakeServer()))).toBe('unknown');
  });

  it('given, owed, withdrawn: this phone knows its own withdrawal without the field, in the next run too', async () => {
    const local = new FakeLocal();
    const h = await start(local);
    expect(of(h)).toBe('granted');
    leave(h);
    await h.s().withdrawConsent();
    expect(of(h)).toBe('owed');
    await comeBack(h);
    expect(of(h)).toBe('withdrawn');
    h.s().dispose();
    expect(of(await open(h.srv, local))).toBe('withdrawn');
  });

  it('withdrawn at once is known too, and one whose erasure is not done is not called withdrawn', async () => {
    for (const pending of [false, true]) {
      const h = await start();
      h.srv.erasurePending = pending;
      await h.s().withdrawConsent();
      expect(of(h)).toBe(pending ? 'unknown' : 'withdrawn');
    }
  });
});

it('MB-783: the socket notices the lost line after the phone is back: it is still one return, and it is said', async () => {
  const h = await start();
  leave(h);
  h.account.clock += 60_000;
  h.srv.online = true;
  h.s().setOnline(true);
  h.s().setServerDown(true); // before the first pass ended
  await tick();
  h.s().setServerDown(false);
  await tick();
  expect(h.s().toast?.key).toBe('back.synced');
});
