// The export waiting on this phone (prototype L677 exp.saveNote, L816-L817): it waits 24 hours or until a sign-out, through a
// restart of the app; its toast is said once; a copy that is gone is asked for again.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { exportKey } from '../accountKeys';

const HOUR = 3_600_000;
const tick = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function made(local = new FakeLocal()) {
  const h = await accountHarness({ signedIn: true, local });
  h.lock.can = 'ok';
  h.s().openSheet({ kind: 'exp' });
  expect(await h.s().exportAll()).toBe('ready');
  return { ...h, local };
}
/** The app opened again on the same phone, `later` after the file was made. */
async function reopened(h: Awaited<ReturnType<typeof made>>, later: number, who: string | true = true) {
  const at = h.account.clock + later;
  h.s().dispose();
  const next = await accountHarness({ signedIn: who, local: h.local, boot: false });
  next.account.clock = at;
  return next;
}
/** The store reads the kept file as it is made, so the clock is set before a second one. */
async function storeAt(h: Awaited<ReturnType<typeof made>>, later: number, who: string | true = true) {
  const { createAppStore } = require('../appStore') as typeof import('../appStore');
  const next = await reopened(h, later, who);
  const store = createAppStore(next.svc);
  return { ...next, s: () => store.getState() };
}

it('the ready file survives a restart within 24 hours, without a second toast, and can be saved', async () => {
  const h = await made();
  const next = await storeAt(h, 23 * HOUR);
  expect(next.s().exportView).toEqual({ phase: 'ready', handle: 'export-1', sizeLabel: '48 KB' });
  await next.s().boot(); await tick();
  expect(next.s().toast).toBeNull();
  // SP-10: the proof of the run that made the file is gone with it, so the phone asks again.
  next.lock.can = 'ok';
  expect(await next.s().saveExport()).toBe('ok');
  expect(next.lock.asked).toHaveLength(1);
  expect(next.phone.exportSaved).toEqual(['export-1']);
});

it('after 24 hours it is not ready any more, on a restart and in an app that stayed open', async () => {
  const h = await made();
  const next = await storeAt(h, 24 * HOUR);
  expect(next.s().exportView.phase).toBe('idle');
  expect(h.local.getItem(exportKey('u1'))).toBeNull();

  const open = await made();
  open.s().closeSheet();
  open.account.clock += 24 * HOUR;
  open.s().openSheet({ kind: 'exp' });
  expect(open.s().exportView.phase).toBe('idle');
});

it('another account never sees it', async () => {
  const h = await made();
  const next = await storeAt(h, HOUR, 'u2');
  expect(next.s().exportView.phase).toBe('idle');
});

it.each(['a sign-out', 'a deletion', 'an end from another phone', 'a sign-in that expired'])('%s erases the copy and forgets it', async (how) => {
  const h = await made();
  h.phone.leftFile = true;
  if (how === 'a sign-out') await h.s().signOut();
  else if (how === 'a deletion') { h.lock.can = 'ok'; expect(await h.s().deleteAccount()).toBe('done'); }
  else if (how === 'an end from another phone') h.s().endedRemotely('other_phone');
  else h.s().relogin();
  await tick();
  expect([h.phone.leftFile, h.local.getItem(exportKey('u1')), h.s().exportView.phase]).toEqual([false, null, 'idle']);
});

it('the person who signs out while it is made leaves no file behind', async () => {
  const local = new FakeLocal();
  const h = await accountHarness({ signedIn: true, local });
  h.lock.can = 'ok';
  let answer!: () => void;
  const real = h.account.exportData.bind(h.account);
  h.account.exportData = async (proof) => { const r = await real(proof); await new Promise<void>((ok) => { answer = ok; }); h.phone.leftFile = true; return r; };
  const going = h.s().exportAll(); await tick();
  await h.s().signOut();
  answer();
  expect(await going).toBe('failed'); await tick();
  expect([h.phone.leftFile, h.s().exportView.phase, local.getItem(exportKey('u1')), h.s().sheet]).toEqual([false, 'idle', null, null]);
});

it('the same person signs out and back in while the first file is still made: that file is dropped, the second one stays (LOOK-3 10)', async () => {
  const h = await accountHarness({ signedIn: true, local: new FakeLocal() });
  h.lock.can = 'ok';
  const held: Array<() => void> = [];
  const real = h.account.exportData.bind(h.account);
  let calls = 0;
  h.account.exportData = async (proof) => {
    calls += 1;
    const r = await real(proof);
    if (calls === 1) await new Promise<void>((ok) => { held.push(ok); });
    return r;
  };
  const going = h.s().exportAll(); await tick();
  await h.s().signOut();
  h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null });
  h.s().openSheet({ kind: 'exp' });
  expect(await h.s().exportAll()).toBe('ready'); // the reopened sheet's own export
  expect(h.s().exportView).toEqual({ phase: 'ready', handle: 'export-2', sizeLabel: '48 KB' });
  held[0]();
  expect(await going).toBe('failed'); await tick();
  expect(h.s().exportView).toEqual({ phase: 'ready', handle: 'export-2', sizeLabel: '48 KB' }); // the late first answer sets nothing
});

it('a request that throws leaves the view failed, never busy for good (review D-5)', async () => {
  const h = await accountHarness({ signedIn: true, local: new FakeLocal() });
  h.lock.can = 'ok';
  h.account.exportData = async () => { throw new Error('net'); };
  expect(await h.s().exportAll()).toBe('failed');
  expect(h.s().exportView.phase).toBe('failed');
});

it('a copy the phone removed goes back to the start; a write that failed keeps it for another try', async () => {
  const h = await made();
  h.phone.exportAnswer = 'failed';
  expect(await h.s().saveExport()).toBe('failed');
  expect(h.s().exportView.phase).toBe('ready');
  h.phone.exportAnswer = 'gone';
  expect(await h.s().shareExport()).toBe('gone');
  expect([h.s().exportView.phase, h.local.getItem(exportKey('u1'))]).toEqual(['idle', null]);
});

it('no room for the shared copy says how much it needs', async () => {
  const h = await made();
  h.phone.exportAnswer = 'no_space';
  expect(await h.s().shareExport()).toBe('no_space');
  expect(h.s().toast).toMatchObject({ key: 'exp.noSpace', vars: { size: '48 KB' } });
});

it('the dialog that took the password was closed while the file was made: the toast says it, no sheet opens', async () => {
  const h = await accountHarness({ emailAccounts: true, signedIn: true, local: new FakeLocal() });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
  h.lock.can = 'none_enrolled';
  // The file is held: without it the export was over before the dialog closed, and closing it was all this test saw.
  const real = h.account.exportData.bind(h.account);
  let made!: () => void;
  const gate = new Promise<void>((ok) => { made = ok; });
  h.account.exportData = async (proof) => { const r = await real(proof); await gate; return r; };
  h.s().openSheet({ kind: 'expauth', then: 'export' });
  const going = h.s().exportAll({ password: h.account.password });
  await tick();
  expect(h.s().exportView.phase).toBe('busy');
  h.s().closeSheet();
  made();
  expect(await going).toBe('ready');
  expect(h.s().sheet).toBeNull();
  expect(h.s().toast?.key).toBe('exp.readyLater');
});

// The waiting copy is encrypted and its key lives in the handle alone: the handle stays in the encrypted store, under this
// account's own key, and goes with the copy.
describe('the handle opens the copy, so it is kept as a secret', () => {
  const LOGGERS = ['log', 'info', 'warn', 'error', 'debug'] as const;
  const plain = (x: unknown) => (x instanceof Error ? `${x.message} ${x.stack}` : JSON.stringify(x) ?? String(x));
  let logged: string[] = [];
  beforeEach(() => {
    logged = [];
    for (const m of LOGGERS) jest.spyOn(console, m).mockImplementation((...a: unknown[]) => { logged.push(...a.map(plain)); });
  });
  afterEach(() => jest.restoreAllMocks());

  /** An export made while everything the store says is collected from before the first press. */
  async function watched() {
    const h = await accountHarness({ signedIn: true, local: new FakeLocal() });
    const local = h.svc.local as FakeLocal;
    const said: string[] = [];
    h.store.subscribe((s) => { said.push(plain([s.toast, s.endNote, s.sheet])); });
    h.lock.can = 'ok';
    h.s().openSheet({ kind: 'exp' });
    expect(await h.s().exportAll()).toBe('ready');
    const handle = h.s().exportView.handle!;
    expect(handle).toBeTruthy();
    /** Every place the handle got to, other than the phone's own export calls. */
    const found = () => [
      ...[...local.disk.entries()].filter(([k, v]) => `${k} ${v}`.includes(handle)).map(([k]) => k),
      ...(logged.some((x) => x.includes(handle)) ? ['console'] : []),
      ...(said.some((x) => x.includes(handle)) ? ['said'] : []),
      ...(h.srv.log.some((x) => plain(x).includes(handle)) ? ['request'] : []),
    ];
    return { h, handle, found };
  }

  it.each(['ok', 'failed', 'gone', 'no_space', 'a sign-out'] as const)('%s: it is in the encrypted store alone, and erased with the copy', async (how) => {
    const { h, handle, found } = await watched();
    expect(found()).toEqual([exportKey('u1')]);
    if (how === 'a sign-out') await h.s().signOut();
    else {
      if (how !== 'ok') h.phone.exportAnswer = how;
      await h.s().shareExport();
      await h.s().saveExport();
    }
    await tick();
    const gone = how === 'gone' || how === 'a sign-out';
    expect(found()).toEqual(gone ? [] : [exportKey('u1')]);
    expect(h.s().exportView.handle).toBe(gone ? null : handle);
  });

  it.each(['console', 'said', 'request'] as const)('the check itself sees a handle planted in: %s', async (where) => {
    const { h, handle, found } = await watched();
    if (where === 'console') console.warn('export', new Error(`no copy ${handle}`));
    else if (where === 'said') h.s().showToast('exp.noSpace', { size: handle });
    else await h.srv.http.request('POST', '/api/anything', { handle });
    expect(found()).toEqual([exportKey('u1'), where]);
  });
});
