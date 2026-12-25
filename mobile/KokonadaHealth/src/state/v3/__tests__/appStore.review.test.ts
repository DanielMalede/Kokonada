// The findings of the phone's resilience review that live in the store (RA-A2, A4, A7, A9, A12, A13) and the store half of
// C-4: what happens when an answer comes late, the app closes in the middle, or two actions come at once.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { hold } from './__fixtures__/hold';
import { owedKey, pendingKey } from '../accountKeys';

const tick = async (n = 8) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;
const account = (over: Parameters<typeof accountHarness>[0] = {}) => accountHarness({ signedIn: 'uA', local: new FakeLocal(), ...over });
const offline = (h: H, off = true) => { h.srv.online = !off; h.s().setOnline(!off); };
const onDisk = (local: FakeLocal) => JSON.parse(local.disk.get(pendingKey('uA')) ?? '{}') as { moments?: Array<{ clientId: string }> };

describe('RA-A2: an answer of the start that is older than what the person did about the consent', () => {
  it('a consent given while the start is still waiting is kept', async () => {
    const h = await account({ boot: false });
    h.svc.grantConsent = async () => { h.srv.consent.grantId = 'gNew'; return 'gNew'; };
    const plan = hold(h.svc.plan, 'get');
    const boot = h.s().boot();
    await tick(); // the status answered "no consent"; the plan is still out
    expect(await h.s().giveConsent()).toBe('ok');
    plan.release();
    await boot;
    expect([h.s().ready, h.s().grantId, h.s().consentOutdated]).toEqual([true, 'gNew', false]);
  });

  it('a consent withdrawn while the start is still waiting does not come back', async () => {
    const srv = new FakeServer();
    srv.consent.grantId = 'gA';
    const h = await account({ srv, boot: false });
    h.store.setState({ grantId: 'gA' });
    const plan = hold(h.svc.plan, 'get');
    const boot = h.s().boot();
    await tick(); // the status answered "gA"
    expect(await h.s().withdrawConsent()).toBe('done');
    plan.release();
    await boot;
    expect([h.s().grantId, h.s().withdrawPending]).toEqual([null, null]);
  });
});

describe('RA-A4: a moment being sent is already on the phone', () => {
  it('the app closes in the middle: the next run still has it and sends it, once', async () => {
    const local = new FakeLocal();
    const h = await account({ local });
    hold(h.svc.moments, 'saveNote', 'after'); // the server took it; the answer never comes
    h.s().tapPlate({ x: 0.3, y: 0.3 });
    void h.s().saveMoment();
    await tick();
    expect(onDisk(local).moments).toHaveLength(1);
    const next = await account({ local, srv: h.srv });
    await tick();
    expect([next.s().pendingMoments, h.srv.moments.length]).toEqual([[], 1]);
    expect(local.disk.has(pendingKey('uA'))).toBe(false);
  });

  it('sent: nothing waits any more, on the phone or in the store', async () => {
    const local = new FakeLocal();
    const h = await account({ local });
    h.s().tapPlate({ x: 0.3, y: 0.3 });
    await h.s().saveMoment();
    expect([h.s().pendingMoments, local.disk.has(pendingKey('uA')), h.srv.moments.length, h.s().toast?.key]).toEqual([[], false, 1, 'toast.savedOnline']);
  });

  it('no room on the phone, but the server takes it: saved', async () => {
    const local = new FakeLocal();
    const h = await account({ local });
    local.full = true;
    h.s().tapPlate({ x: 0.3, y: 0.3 });
    await h.s().saveMoment();
    expect([h.s().pendingMoments, h.srv.moments.length, h.s().saveBlocked, h.s().toast?.key]).toEqual([[], 1, false, 'toast.savedOnline']);
  });
});

describe('RA-A7: the phone\'s own settings during a slow start', () => {
  const stored = (d: FakeDevice) => d.prefs.load();
  const setup = async () => {
    const device = new FakeDevice();
    await device.prefs.save({ ...(await stored(device)), reminder: !(await stored(device)).reminder });
    return { device, before: await stored(device) };
  };

  it('they are shown without waiting for Spotify', async () => {
    const { device, before } = await setup();
    const spotify = hold(device.spotify, 'status');
    const h = await account({ device });
    await tick();
    expect(h.s().device.prefs).toEqual(before);
    spotify.release();
  });

  it('a change made before they were read keeps every other one', async () => {
    const { device, before } = await setup();
    const load = hold(device.prefs, 'load');
    const h = await account({ device });
    const change = h.s().setPrefs({ keepOrder: !before.keepOrder });
    expect(h.s().device.prefs.keepOrder).toBe(!before.keepOrder); // shown at once
    load.release();
    await change;
    await tick();
    const want = { ...before, keepOrder: !before.keepOrder };
    expect([await stored(device), h.s().device.prefs]).toEqual([want, want]);
  });
});

it('RA-A9: two plan edits one right after the other are both kept', async () => {
  const h = await account();
  expect(await Promise.all([h.s().likeStyle('rock'), h.s().likeStyle('jazz')])).toEqual(['ok', 'ok']);
  expect(h.srv.nextPlan.persistent.styles).toEqual(['rock', 'jazz']);
  expect(h.s().nextPlan?.persistent.styles).toEqual(['rock', 'jazz']);
});

const note = (i: number) => ({
  momentId: `n${i}`, kind: 'note' as const, createdAt: new Date(Date.parse('2026-12-01T00:00:00Z') + i * 60_000).toISOString(), endedAt: null,
  taps: [{ x: 0, y: 0 }], contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
});
const ids = (h: H) => h.s().moments.items.map((m) => m.momentId);

describe('RA-A12: a moment deleted on the phone does not come back with a list', () => {
  it('the deletion still waits to be sent', async () => {
    const h = await account();
    h.srv.moments.push(note(1), note(2));
    offline(h);
    expect(await h.s().deleteMoment('n1')).toBe('queued');
    h.srv.online = true; h.srv.failDelete = true; h.s().setOnline(true);
    await h.s().loadMoments();
    expect(ids(h)).toEqual(['n2']);
  });

  it('the list was already on its way', async () => {
    const h = await account();
    h.srv.moments.push(note(1), note(2));
    const list = hold(h.svc.moments, 'list', 'after');
    const read = h.s().loadMoments();
    await tick();
    expect(await h.s().deleteMoment('n1')).toBe('done');
    list.release();
    await read;
    expect(ids(h)).toEqual(['n2']);
  });
});

describe('RA-A13: a waiting moment deleted while it is being sent', () => {
  it('sent by the queue: it does not stay on the server', async () => {
    const h = await account();
    offline(h);
    h.s().tapPlate({ x: 0.3, y: 0.3 });
    await h.s().saveMoment();
    const [{ clientId }] = h.s().pendingMoments;
    const send = hold(h.svc.moments, 'saveNote', 'after');
    offline(h, false);
    await tick();
    expect(send.reached()).toBe(true);
    h.s().deletePending(clientId);
    send.release();
    await tick();
    expect([h.srv.moments, h.s().pendingMoments, h.s().pendingDeletes]).toEqual([[], [], []]);
  });

  it('the server cannot delete it now: the deletion is owed, and kept on the phone', async () => {
    const local = new FakeLocal();
    const h = await account({ local });
    const send = hold(h.svc.moments, 'saveNote', 'after');
    h.s().tapPlate({ x: 0.3, y: 0.3 });
    const saving = h.s().saveMoment();
    await tick();
    h.s().deletePending(h.s().pendingMoments[0].clientId);
    h.srv.failDelete = true;
    send.release();
    await saving;
    const owed = [{ momentId: h.srv.moments[0].momentId, forget: true }];
    expect([h.s().pendingDeletes, JSON.parse(local.disk.get(pendingKey('uA'))!).deletes]).toEqual([owed, owed]);
    h.srv.failDelete = false;
    await h.s().flushPending();
    expect([h.srv.moments, h.s().pendingDeletes]).toEqual([[], []]);
  });
});

describe('C-4: the archive past its newest page', () => {
  const full = async (n: number) => { const h = await account(); for (let i = 1; i <= n; i += 1) h.srv.moments.push(note(i)); await h.s().loadMoments(); return h; };

  it('every moment can be reached, once, newest first', async () => {
    const h = await full(65);
    expect([ids(h).length, h.s().momentsNext]).toEqual([30, note(36).createdAt]);
    await Promise.all([h.s().loadMoreMoments(), h.s().loadMoreMoments()]); // two asks, one page
    expect([ids(h).length, h.s().momentsMore]).toEqual([60, 'idle']);
    await h.s().loadMoreMoments();
    expect(ids(h)).toEqual(Array.from({ length: 65 }, (_, i) => `n${65 - i}`));
    expect(h.s().momentsNext).toBeNull();
  });

  it('a refresh keeps the older pages and brings the new moment', async () => {
    const h = await full(65);
    await h.s().loadMoreMoments();
    h.srv.moments.push(note(66));
    await h.s().loadMoments();
    expect([ids(h).length, ids(h)[0], h.s().momentsNext]).toEqual([61, 'n66', note(6).createdAt]);
  });

  it('a page that fails keeps the list, and can be asked for again', async () => {
    const h = await full(31);
    h.srv.online = false;
    await h.s().loadMoreMoments();
    expect([ids(h).length, h.s().moments.state, h.s().momentsMore]).toEqual([30, 'list', 'error']);
    h.srv.online = true;
    await h.s().loadMoreMoments();
    expect([ids(h).length, h.s().momentsMore]).toEqual([31, 'idle']);
  });
});

it('RA-A16: a moment saved while the start still waits keeps what the last run left', async () => {
  const local = new FakeLocal();
  const first = await account({ local });
  first.srv.moments.push(note(1));
  offline(first);
  first.s().tapPlate({ x: 0.3, y: 0.3 });
  await first.s().saveMoment();
  expect(await first.s().deleteMoment('n1')).toBe('queued');
  first.store.getState().dispose();
  first.srv.online = true;

  const h = await account({ local, srv: first.srv, boot: false });
  const plan = hold(h.svc.plan, 'get');
  const boot = h.s().boot();
  await tick();
  h.s().tapPlate({ x: 0.6, y: 0.6 });
  await h.s().saveMoment();
  plan.release();
  await boot;
  await tick();
  expect(h.srv.moments.map((m) => m.momentId)).not.toContain('n1');
  expect(h.srv.moments).toHaveLength(2); // the old one and the new one
  expect([h.s().pendingMoments, h.s().pendingDeletes]).toEqual([[], []]);
});

describe('RA-A19: a withdrawal the last run left owed, while the start still waits', () => {
  const starting = async () => {
    const local = new FakeLocal();
    local.disk.set(owedKey('uA'), 'gOld');
    const srv = new FakeServer();
    srv.consent.grantId = 'gOld';
    const h = await account({ local, srv, boot: false });
    const plan = hold(h.svc.plan, 'get');
    const boot = h.s().boot();
    await tick(); // the status answered "gOld"; the plan is still out
    return { h, plan, boot, withdrawn: () => srv.log.filter((l) => l.event === 'POST /api/consent/withdraw').map((l) => l.payload.body.grantId) };
  };

  it('a consent given then goes out after it, and the reading is not held back by it', async () => {
    const { h, plan, boot, withdrawn } = await starting();
    let before: string[] = [];
    h.svc.grantConsent = async () => { before = withdrawn(); h.srv.consent.grantId = 'gNew'; return 'gNew'; };
    expect(await h.s().giveConsent()).toBe('ok');
    plan.release();
    await boot;
    expect([before, h.s().grantId, h.s().withdrawPending]).toEqual([['gOld'], 'gNew', null]);
  });

  it('settled before the start ends: the older status does not bring that consent back', async () => {
    const { h, plan, boot, withdrawn } = await starting();
    await h.s().flushPending();
    plan.release();
    await boot;
    await tick();
    expect([withdrawn(), h.s().grantId, h.s().withdrawPending]).toEqual([['gOld'], null, null]);
  });
});

it('RA-A18: a moment taken back while it is being sent, then another account: owed by its own account, never sent under the other', async () => {
  const local = new FakeLocal();
  const h = await account({ local });
  const signIn = async (id: string) => {
    h.account.googleNext = { type: 'signedIn', session: { id, kind: 'google', email: `${id}@example.com`, newPhoneUntil: null } };
    expect(await h.s().signInGoogle(true)).toBe('ok');
    await tick();
  };
  const deletes = () => h.srv.log.filter((l) => l.event.startsWith('DELETE /api/moments')).length;
  const send = hold(h.svc.moments, 'saveNote', 'after');
  h.s().tapPlate({ x: 0.3, y: 0.3 });
  const saving = h.s().saveMoment();
  await tick();
  const [{ clientId }] = h.s().pendingMoments;
  h.s().deletePending(clientId);
  await h.s().signOut();
  await signIn('uB');
  send.release();
  await saving;
  await tick();
  expect([deletes(), h.s().pendingDeletes, h.srv.moments.length]).toEqual([0, [], 1]);
  expect(JSON.parse(local.disk.get(pendingKey('uA'))!).deletes).toEqual([expect.objectContaining({ momentId: clientId, forget: true })]);
  await h.s().signOut();
  await signIn('uA');
  expect([h.srv.moments, h.s().pendingDeletes]).toEqual([[], []]);
});
