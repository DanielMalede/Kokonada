// BE-848 (prototype :963, "הדיווח יישלח כשהחיבור יחזור."): a sentence report made offline, or one that got no answer, is kept
// for its account in the encrypted store as { momentId, sentenceKey, reason, lang } and sent when the line returns, after the
// withdrawal, the Spotify disconnect, the deletions and the notes. The server keeps one report per sentence (H-13), so a repeat is
// safe. Dropped with its moment's deletion, a sign-out, the account's deletion, and on a 400 or a 404; kept on 401, 429 (with its
// wait) and 5xx. At most 10 wait, the server's hourly budget.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { pendingKey } from '../accountKeys';
import { HEALTH_TELLING_SENTENCES } from '../appStore';
import type { SentenceKey } from '../../../net/wire';

const tick = async (n = 12) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;

const setMoment = (srv: FakeServer, momentId: string) => {
  srv.moments.unshift({ momentId, kind: 'set', createdAt: '2026-12-20T10:00:00Z', endedAt: null, taps: [], contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0 } as never);
};
async function start(o: { srv?: FakeServer; local?: FakeLocal; who?: string } = {}) {
  const srv = o.srv ?? new FakeServer();
  const local = o.local ?? new FakeLocal();
  const h = await accountHarness({ srv, local, signedIn: o.who ?? 'uA' });
  await tick();
  return { h, srv, local };
}
const line = (e: { h: H; srv: FakeServer }, on: boolean) => { e.srv.online = on; e.h.s().setOnline(on); };
const report = (h: H, momentId: string, sentenceKey: SentenceKey = 'rcpt.head.down') => h.s().reportSentence('untrue', { momentId, sentenceKey });

it('offline: it is kept for the account, the sheet closes with the prototype\'s sentence, and it goes out when the line is back', async () => {
  const e = await start();
  setMoment(e.srv, 'm1');
  line(e, false);
  e.h.s().openSheet({ kind: 'aireport', sentence: 's', momentId: 'm1', sentenceKey: 'rcpt.head.down' });
  expect(await report(e.h, 'm1')).toBe('queued');
  expect([e.h.s().sheet, e.h.s().toast?.key]).toEqual([null, 'aireport.queued']);
  expect(e.h.s().pendingReports).toEqual([{ momentId: 'm1', sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' }]);
  expect(JSON.parse(e.local.disk.get(pendingKey('uA'))!).reports).toEqual([{ momentId: 'm1', sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' }]);
  expect(e.srv.reports).toEqual([]);
  line(e, true);
  await tick();
  await e.h.s().flushPending();
  expect(e.srv.reports).toEqual([{ momentId: 'm1', sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' }]);
  expect(e.h.s().pendingReports).toEqual([]);
  expect(e.local.disk.has(pendingKey('uA'))).toBe(false);
});

it('MB-824: no room on the phone: it was not kept, so nobody is told it will be sent', async () => {
  const e = await start();
  setMoment(e.srv, 'm1');
  line(e, false);
  e.local.full = true;
  expect(await report(e.h, 'm1')).toBe('failed');
  expect([e.h.s().toast, e.h.s().pendingReports]).toEqual([null, []]);
  e.local.full = false;
  expect(await report(e.h, 'm1')).toBe('queued');
  e.local.full = true;
  expect(await report(e.h, 'm1')).toBe('queued'); // it is on the phone already
});

it('a send that got no answer is kept the same way; a repeat of the same sentence is one report to the server', async () => {
  const e = await start();
  setMoment(e.srv, 'm1');
  e.srv.online = false; // the phone thinks it is online; the request gets no answer
  expect(await report(e.h, 'm1')).toBe('queued');
  expect(await report(e.h, 'm1')).toBe('queued');
  expect(e.h.s().pendingReports).toHaveLength(1);
  e.srv.online = true;
  await e.h.s().flushPending();
  await e.h.s().flushPending();
  expect(e.srv.reports).toHaveLength(1);
});

it('it survives a restart, and goes after the deletions owed before it', async () => {
  const srv = new FakeServer();
  const local = new FakeLocal();
  const e = await start({ srv, local });
  setMoment(srv, 'm1');
  setMoment(srv, 'm2');
  line(e, false);
  await e.h.s().deleteMoment('m2');
  expect(await report(e.h, 'm1')).toBe('queued');
  e.h.s().dispose();
  srv.online = true;
  const order: string[] = [];
  const send = srv.http.request.bind(srv.http);
  srv.http.request = (async (method: string, path: string, ...rest: unknown[]) => { order.push(`${method} ${path.split('?')[0]}`); return (send as any)(method, path, ...rest); }) as never;
  const next = await start({ srv, local });
  await next.h.s().flushPending();
  const del = order.indexOf('DELETE /api/moments/m2');
  const rep = order.indexOf('POST /api/moments/m1/report');
  expect(del).toBeGreaterThanOrEqual(0);
  expect(rep).toBeGreaterThan(del);
  expect(srv.reports).toHaveLength(1);
});

it('a 404 or a 400 drops it; a 401, a 5xx or a 429 keeps it, and a 429 waits as long as it was told', async () => {
  const e = await start();
  setMoment(e.srv, 'm1');
  line(e, false);
  await report(e.h, 'gone');
  line(e, true);
  await e.h.s().flushPending();
  expect([e.srv.reports, e.h.s().pendingReports]).toEqual([[], []]); // 404: no such moment of this account

  for (const fail of [{ status: 401, code: 'UNAUTHENTICATED' }, { status: 503, code: 'SERVER_ERROR' }]) {
    e.srv.reportFails = fail;
    expect(await report(e.h, 'm1')).toBe('queued');
    await e.h.s().flushPending();
    expect(e.h.s().pendingReports).toHaveLength(1);
  }
  e.srv.reportFails = { status: 429, code: 'RATE_LIMITED', retryAfterSec: 600 };
  await e.h.s().flushPending();
  expect(e.h.s().pendingReports).toEqual([expect.objectContaining({ momentId: 'm1', notBefore: e.h.account.clock + 600_000 })]);
  e.srv.reportFails = null;
  e.h.account.clock += 300_000;
  await e.h.s().flushPending();
  expect(e.srv.reports).toEqual([]); // still within the wait
  e.h.account.clock += 301_000;
  await e.h.s().flushPending();
  expect(e.srv.reports).toHaveLength(1);
  expect(e.h.s().pendingReports).toEqual([]);
});

// The account's deletion removes its whole pending key (accountSlice forgetAccount → appStore forgetAccount), reports included.
it('deleting the moment or signing out drops what waits', async () => {
  const e = await start();
  setMoment(e.srv, 'm1');
  setMoment(e.srv, 'm2');
  line(e, false);
  await report(e.h, 'm1');
  await report(e.h, 'm2');
  await e.h.s().deleteMoment('m1');
  expect(e.h.s().pendingReports.map((r) => r.momentId)).toEqual(['m2']);
  await e.h.s().signOut();
  await tick();
  expect(e.h.s().pendingReports).toEqual([]);
  expect(e.local.disk.get(pendingKey('uA')) ?? '').not.toContain('reports');
});

it('at most 10 wait: the eleventh is not kept and the sheet says it was not sent', async () => {
  const e = await start();
  const keys: SentenceKey[] = ['rcpt.head.auto', 'rcpt.head.autoNone', 'rcpt.head.bleWarm', 'rcpt.head.stay', 'rcpt.head.down', 'rcpt.head.up'];
  for (const m of ['m1', 'm2']) setMoment(e.srv, m);
  line(e, false);
  let n = 0;
  for (const m of ['m1', 'm2']) for (const k of keys) { if (n < 10) expect(await report(e.h, m, k)).toBe('queued'); n += 1; }
  expect(await report(e.h, 'm2', 'rcpt.head.up')).toBe('failed');
  expect(e.h.s().pendingReports).toHaveLength(10);
});

// BE-876 (owner ruling 2026-12-22: a withdrawal erases every heart-rate trace): at the press of the withdrawal, a waiting report
// whose sentence tells of the heart rate or the strap leaves the queue; the others wait on. The server deletes the ones it holds.
it('the withdrawal\'s press drops the waiting reports of a health-telling sentence, and only those', async () => {
  const e = await start();
  setMoment(e.srv, 'm1');
  e.h.store.setState({ grantId: 'g1' });
  line(e, false);
  await report(e.h, 'm1', 'rcpt.head.bleWarm');
  await report(e.h, 'm1', 'rcpt.head.down');
  await e.h.s().withdrawConsent();
  expect(e.h.s().pendingReports.map((r) => r.sentenceKey)).toEqual(['rcpt.head.down']);
  expect(e.local.disk.get(pendingKey('uA'))).not.toContain('rcpt.head.bleWarm');
});

it('every sentence the server can take has a decision, and the strap\'s sentence is the one that tells of the body', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const fs = require('fs'); const path = require('path');
  const shape = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../../../backend/tests/fixtures/export-shape.json'), 'utf8'));
  const serverKeys: string[] = shape.enums.sentencereports.sentenceKey;
  expect(Object.keys(HEALTH_TELLING_SENTENCES).sort()).toEqual([...serverKeys].sort());
  expect(Object.entries(HEALTH_TELLING_SENTENCES).filter(([, v]) => v).map(([k]) => k)).toEqual(['rcpt.head.bleWarm']); // as models/SentenceReport.js HEALTH_TELLING
});

// MB-845: the withdrawal can also be made on another phone. What waits here goes the same way, whenever this phone hears of it.
describe('MB-845: withdrawn on another phone', () => {
  const both = async (o: { srv?: FakeServer; local?: FakeLocal } = {}) => {
    const srv = o.srv ?? new FakeServer();
    srv.consent = { grantId: 'g1', record: 'granted' };
    const e = await start({ srv, local: o.local });
    setMoment(srv, 'm1');
    line(e, false);
    await report(e.h, 'm1', 'rcpt.head.bleWarm');
    await report(e.h, 'm1', 'rcpt.head.down');
    expect(e.h.s().pendingReports).toHaveLength(2);
    return e;
  };
  const waiting = (h: H) => h.s().pendingReports.map((r) => r.sentenceKey);

  it('told while the app is open: only the health-telling report goes, from the phone\'s disk too', async () => {
    const e = await both();
    e.srv.push('consent_withdrawn', { v: 3, grantId: 'g1', at: '2026-12-20T10:00:00Z' });
    expect(waiting(e.h)).toEqual(['rcpt.head.down']);
    expect(e.local.disk.get(pendingKey('uA'))).not.toContain('rcpt.head.bleWarm');
  });

  it('heard with no grant held here any more: it still goes', async () => {
    const e = await both();
    e.h.store.setState({ grantId: null });
    e.srv.push('consent_withdrawn', { v: 3, at: '2026-12-20T10:00:00Z' } as never);
    expect(waiting(e.h)).toEqual(['rcpt.head.down']);
  });

  it('made while this app was closed: the next start reads the queue back without it, and it is never sent', async () => {
    const e = await both();
    e.h.s().dispose();
    e.srv.consent = { grantId: null, record: 'withdrawn' };
    e.srv.online = true;
    const next = await start({ srv: e.srv, local: e.local });
    await next.h.s().flushPending();
    expect(e.srv.reports.map((r: any) => r.sentenceKey)).toEqual(['rcpt.head.down']);
    expect(next.h.s().pendingReports).toEqual([]);
    expect(e.local.disk.get(pendingKey('uA')) ?? '').not.toContain('rcpt.head.bleWarm');
  });

  it('a start with no line decides nothing: it is kept until the consent was read, and with a grant it goes up', async () => {
    const e = await both();
    e.h.s().dispose();
    const next = await start({ srv: e.srv, local: e.local });
    expect(waiting(next.h)).toEqual(['rcpt.head.bleWarm', 'rcpt.head.down']);
    next.h.s().dispose();
    e.srv.online = true;
    const third = await start({ srv: e.srv, local: e.local });
    await third.h.s().flushPending();
    expect(e.srv.reports.map((r: any) => r.sentenceKey).sort()).toEqual(['rcpt.head.bleWarm', 'rcpt.head.down']);
  });

  it('the consent was not read yet: a send of the queue leaves that report waiting and sends the other', async () => {
    const e = await both();
    e.h.store.setState({ grantId: null });
    line(e, true);
    await tick();
    await e.h.s().flushPending();
    expect(e.srv.reports.map((r: any) => r.sentenceKey)).toEqual(['rcpt.head.down']);
    expect(waiting(e.h)).toEqual(['rcpt.head.bleWarm']);
  });
});
