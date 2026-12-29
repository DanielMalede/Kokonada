// MB-856 (prototype L931): the sign-out dialog names what still waits and what signing out does to it. With a connection what waits is
// sent as the dialog opens, so only what could not be sent is named; and what it says is deleted and not sent is not sent.
import React from 'react';
import { accountMount, act, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { ErasureDialog } from '../../../../app/ui/primitives';
import { FakeLocal } from '../../../../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../../../../state/v3/__tests__/__fixtures__/fakeServer';
import { pendingKey } from '../../../../state/v3/accountKeys';
import { t, type StrKey } from '../../../../i18n/v3/t';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const Blank = () => null;
const kept = (srv: FakeServer, ...ids: string[]) => ids.forEach((momentId) => srv.moments.unshift({ momentId, kind: 'set', createdAt: '2026-12-20T10:00:00Z', endedAt: null, taps: [], contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0 } as never));
const posts = (srv: FakeServer) => srv.log.filter((l) => /^POST .*\/report$/.test(l.event)).length;

/** Two sentence reports, and with `all` also a deletion, a forget and a note, made with no connection. */
async function waiting(all = false) {
  const srv = new FakeServer();
  kept(srv, 'm1', 'm2', 'm3');
  const local = new FakeLocal();
  const h = await accountMount({ srv, local, signedIn: 'uA' });
  srv.online = false;
  h.s().setOnline(false);
  for (const momentId of ['m1', 'm2']) expect(await h.s().reportSentence('untrue', { momentId, sentenceKey: 'rcpt.head.down' })).toBe('queued');
  if (all) {
    await h.s().deleteMoment('m3', { forget: true });
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().saveMoment();
    h.store.setState({ pendingForgets: ['tap.low'] });
  }
  return { ...h, srv, local };
}
type H = Awaited<ReturnType<typeof waiting>>;
/** The connection is back, and nothing has noticed it yet. */
const back = (h: H) => { h.srv.online = true; h.store.setState({ online: true }); };
async function dialog(h: H) {
  h.s().openSheet({ kind: 'logout' });
  const r = await h.mount(<Blank />);
  await flushAll(8);
  const d = () => r.root.findAllByType(ErasureDialog)[0].props;
  return { r, d };
}

it('with a connection what waits is sent as the dialog opens: it asks its plain question, and nothing is lost by signing out', async () => {
  const h = await waiting(true);
  back(h);
  const { r, d } = await dialog(h);
  expect([d().title, d().lines, d().confirm]).toEqual([he('logout.title'), [he('logout.body')], he('logout.go')]);
  expect(h.srv.reports.map((x) => x.momentId)).toEqual(['m1', 'm2']);
  expect(h.srv.moments.map((m) => [m.momentId === 'm3', m.kind])).toEqual([[false, 'note'], [false, 'set'], [false, 'set']]);
  await press(r.root, he('logout.go'));
  await flushAll(8);
  expect([h.s().screen, posts(h.srv), h.local.getItem(pendingKey('uA'))]).toEqual(['age', 2, expect.not.stringContaining('reports')]);
});

it('the server does not take the reports: they are named, and then signing out does not send them, whatever the server would say by then', async () => {
  const h = await waiting();
  back(h);
  h.srv.reportFails = { status: 503, code: 'SERVER_ERROR' };
  const { r, d } = await dialog(h);
  expect([d().lines, d().confirm]).toEqual([[he('logout.body'), he('logout.pendingReport')], he('logout.goAnyway')]);
  h.srv.reportFails = null;
  const before = posts(h.srv);
  await press(r.root, he('logout.goAnyway'));
  await flushAll(8);
  expect([h.s().screen, posts(h.srv) - before, h.srv.reports, h.s().pendingReports]).toEqual(['age', 0, [], []]);
});

it('no connection: named, deleted from the phone, and not sent at the next sign-in either', async () => {
  const h = await waiting();
  const { r, d } = await dialog(h);
  expect(d().lines).toEqual([he('logout.body'), he('logout.pendingReport')]);
  await press(r.root, he('logout.goAnyway'));
  await flushAll(8);
  h.srv.online = true;
  h.s().dispose();
  const next = await accountMount({ srv: h.srv, local: h.local, signedIn: 'uA' });
  await flushAll(8);
  expect([next.s().pendingReports, h.srv.reports]).toEqual([[], []]);
  next.s().dispose();
});

it('signed out while the reports are still going out: the one that had not left does not leave', async () => {
  const h = await waiting();
  back(h);
  const real = h.srv.http.request;
  let go!: () => void;
  const held = new Promise<void>((res) => { go = res; });
  h.srv.http.request = (async (...a: Parameters<typeof real>) => { if (String(a[1]).endsWith('/m1/report')) await held; return real(...a); }) as typeof real;
  const { r, d } = await dialog(h);
  expect(d().lines).toContain(he('logout.pendingReport'));
  await act(async () => { r.root.findAllByType(ErasureDialog)[0].props.onConfirm(); go(); });
  await flushAll(12);
  expect([h.s().screen, h.srv.reports.map((x) => x.momentId)]).toEqual(['age', ['m1']]);
});

describe('a note that does not go up as the dialog opens (MB-861)', () => {
  async function note() {
    const h = await accountMount({ srv: new FakeServer(), local: new FakeLocal(), signedIn: 'uA' });
    h.srv.online = false;
    h.s().setOnline(false);
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().saveMoment();
    h.store.setState({ online: true });
    return h as unknown as H;
  }
  const owed = (h: H) => JSON.parse(h.svc.local!.getItem(pendingKey('uA')) ?? '{}').deletes ?? [];

  it.each([['no answer', null], ['a 503', 503]] as const)('%s: it is lost here by signing out, and its deletion is owed in case it arrived', async (_n, status) => {
    const h = await note();
    if (status) { h.srv.online = true; h.srv.noteFails = { status, code: 'SERVER_ERROR' }; }
    const { r, d } = await dialog(h);
    expect([d().lines, d().confirm]).toEqual([[he('logout.body'), he('logout.unsentMoments1'), he('logout.pendingMoment'), he('logout.unsentSite')], he('logout.goAnyway')]);
    h.srv.online = false;
    await press(r.root, he('logout.goAnyway'));
    await flushAll(8);
    expect(owed(h)).toHaveLength(1);
  });

  it.each([400, 403, 429])('the server refused it (%s), so it is not there: only its loss is said, and no deletion is owed', async (status) => {
    const h = await note();
    h.srv.online = true;
    h.srv.noteFails = { status, code: 'X' };
    const { r, d } = await dialog(h);
    expect([d().lines, d().confirm]).toEqual([[he('logout.body'), he('logout.unsentMoments1')], he('logout.goAnyway')]);
    await press(r.root, he('logout.goAnyway'));
    await flushAll(8);
    expect([owed(h), h.srv.log.filter((l) => l.event.startsWith('DELETE'))]).toEqual([[], []]);
  });

  it('told to wait only after a try with no answer: the first try may have arrived, so both are said', async () => {
    const h = await note();
    await h.s().flushPending(); // left, and nothing came back
    h.srv.online = true;
    h.srv.noteFails = { status: 429, code: 'X' };
    const { d } = await dialog(h);
    expect(d().lines).toEqual([he('logout.body'), he('logout.unsentMoments1'), he('logout.pendingMoment'), he('logout.unsentSite')]);
  });
});
