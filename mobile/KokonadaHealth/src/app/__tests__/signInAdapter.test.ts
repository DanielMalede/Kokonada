import { classifySettle, createSignInAdapter, type SignInAdapterDeps } from '../adapters/signInAdapter';
import { createAgeAdapter } from '../adapters/ageAdapter';
import { createBootStore } from '../../pages/P1/boot/useBoot';
import { resolveRoute } from '../../pages/P1/boot/bootMachine';
import type { ExchangeOutcome, GoogleStepOutcome } from '../../auth/auth';

// The sign-in adapter (B1 P1 charter §2 "The settle classification", §4 SIGN_IN_PENDING, invariants 15,
// 16, 18, 19; shadow.ageNoTrace's adapter-driven cases). Driven end to end: the real boot store, the
// real age adapter for the pass, and stateful fakes of Google's step and the exchange that settle when
// the test says so. Nothing hand-dispatches SIGN_IN_PENDING.

const UID = 'd'.repeat(24);

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

function rig() {
  const store = createBootStore();
  store.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null });
  let active = true;
  const google: Array<ReturnType<typeof deferred<GoogleStepOutcome>>> = [];
  const exchanges: Array<{ idToken: string; signal?: AbortSignal; d: ReturnType<typeof deferred<ExchangeOutcome>> }> = [];
  const installs: string[] = [];
  const deps: SignInAdapterDeps = {
    store,
    appActive: () => active,
    googleStep: () => { const d = deferred<GoogleStepOutcome>(); google.push(d); return d.promise; },
    exchangeGoogle: (idToken, _sends, signal) => { const d = deferred<ExchangeOutcome>(); exchanges.push({ idToken, signal, d }); return d.promise; },
    completeSignIn: async (input) => {
      installs.push(input.record.uid);
      store.dispatch({ type: 'SIGNED_IN', uid: input.record.uid, epoch: 7, flags: { uid: input.record.uid, onboardingSeen: false, connectResolved: false } });
      return { ok: true, uid: input.record.uid, epoch: 7 };
    },
  };
  const age = createAgeAdapter({ dispatch: store.dispatch, now: () => new Date(2026, 11, 8) });
  const signIn = createSignInAdapter(deps);
  const pass = () => age.submit({ month: 1, year: 1990, consented: true, language: 'en' });
  return { store, signIn, pass, google, exchanges, installs, setActive: (v: boolean) => { active = v; store.dispatch({ type: 'LIFECYCLE', active: v }); } };
}

const flush = () => new Promise((r) => setImmediate(r));
const exchanged = (): ExchangeOutcome => ({ type: 'exchanged', stage: 'exchange', record: { v: 2, access: 'a', refresh: 'r', uid: UID }, user: { id: UID, displayName: 'D', email: 'x' } });

describe('signInAdapter · the settle classification table (§2)', () => {
  it.each([
    [{ type: 'signedIn', stage: 'exchange' }, { signedIn: true, resetAge: false }],
    [{ type: 'cancelled', stage: 'google' }, { signedIn: false, resetAge: true }],
    [{ type: 'failed', stage: 'google', kind: 'playServices' }, { signedIn: false, resetAge: true }],
    [{ type: 'failed', stage: 'google', kind: 'unknown' }, { signedIn: false, resetAge: true }],
    [{ type: 'failed', stage: 'exchange', kind: 'network' }, { signedIn: false, resetAge: false }],
    [{ type: 'inProgress' }, null],
    [{ type: 'refused' }, null],
  ] as const)('%p -> %p', (outcome, settle) => {
    expect(classifySettle(outcome)).toEqual(settle);
  });
});

describe('signInAdapter · shadow.ageNoTrace, adapter-driven', () => {
  it('no pass: refused, 0 Google calls (invariant 15)', async () => {
    const r = rig();
    await expect(r.signIn.start({ language: 'en' })).resolves.toEqual({ type: 'refused' });
    expect(r.google).toHaveLength(0);
  });

  it('a cancel in the foreground: unasked, with the line', async () => {
    const r = rig();
    r.pass();
    const run = r.signIn.start({ language: 'en' });
    expect(r.store.getState().facts.signInPending).toBe(true);
    r.google[0].resolve({ type: 'cancelled', stage: 'google' });
    await expect(run).resolves.toEqual({ type: 'cancelled', stage: 'google' });
    expect(resolveRoute(r.store.getState())).toEqual({ name: 'age', notice: 'signInIncomplete' });
  });

  it('a Google-step error that settles in the background: unasked, no line', async () => {
    const r = rig();
    r.pass();
    const run = r.signIn.start({ language: 'en' });
    r.setActive(false);
    expect(r.store.getState().facts.age).toBe('passed'); // deferred, never applied mid-step
    r.google[0].resolve({ type: 'failed', stage: 'google', kind: 'playServices' });
    await run;
    expect(resolveRoute(r.store.getState())).toEqual({ name: 'age', notice: 'none' });
  });

  it('a result with no idToken: unasked, 0 requests', async () => {
    const r = rig();
    r.pass();
    const run = r.signIn.start({ language: 'en' });
    r.google[0].resolve({ type: 'failed', stage: 'google', kind: 'unknown' });
    await run;
    expect(r.exchanges).toHaveLength(0);
    expect(r.store.getState().facts.age).toBe('unasked');
  });

  it('an exchange failure in the foreground keeps the pass (still signIn); in the background it asks again', async () => {
    const fg = rig();
    fg.pass();
    const run = fg.signIn.start({ language: 'en' });
    fg.google[0].resolve({ type: 'idToken', stage: 'google', idToken: 't' });
    await flush();
    fg.exchanges[0].d.resolve({ type: 'failed', stage: 'exchange', kind: 'network' });
    await expect(run).resolves.toEqual({ type: 'failed', stage: 'exchange', kind: 'network' });
    expect(resolveRoute(fg.store.getState())).toEqual({ name: 'signIn' });

    const bg = rig();
    bg.pass();
    const run2 = bg.signIn.start({ language: 'en' });
    bg.google[0].resolve({ type: 'idToken', stage: 'google', idToken: 't' });
    await flush();
    bg.setActive(false);
    bg.exchanges[0].d.resolve({ type: 'failed', stage: 'exchange', kind: 'server' });
    await run2;
    expect(bg.store.getState().facts.age).toBe('unasked');
  });

  it('IN_PROGRESS on a second press: passed, 0 SDK calls, no off', async () => {
    const r = rig();
    r.pass();
    void r.signIn.start({ language: 'en' });
    await expect(r.signIn.start({ language: 'en' })).resolves.toEqual({ type: 'inProgress' });
    expect(r.google).toHaveLength(1);
    expect(r.store.getState().facts.signInPending).toBe(true);
  });

  it('a success in the background: signed in, nothing discarded; SIGNED_IN precedes the off (RA-163, hole 5)', async () => {
    const r = rig();
    r.pass();
    const order: string[] = [];
    r.store.subscribe(() => { const s = r.store.getState(); order.push(`${s.facts.session}:${s.facts.signInPending}`); });
    const run = r.signIn.start({ language: 'en' });
    r.google[0].resolve({ type: 'idToken', stage: 'google', idToken: 't' });
    await flush();
    r.setActive(false);
    r.exchanges[0].d.resolve(exchanged());
    await expect(run).resolves.toEqual({ type: 'signedIn', stage: 'exchange' });
    expect(resolveRoute(r.store.getState())).toEqual({ name: 'onboarding' });
    expect(order).toContain('active:true');
    expect(order[order.length - 1]).toBe('active:false');
  });

  it('back while pending: unasked, pending false, the latch free, and a late 200 installs nothing (F-ABANDON A)', async () => {
    const r = rig();
    r.pass();
    const run = r.signIn.start({ language: 'en' });
    r.google[0].resolve({ type: 'idToken', stage: 'google', idToken: 't' });
    await flush();
    r.store.dispatch({ type: 'PRE_SIGNIN_EXIT', cause: 'back' });
    expect(r.store.getState().facts.signInPending).toBe(false);
    expect(r.signIn.busy()).toBe(false);
    expect(r.exchanges[0].signal?.aborted).toBe(true);
    r.exchanges[0].d.resolve(exchanged());
    await run;
    expect(r.installs).toEqual([]);
    expect(r.store.getState().facts.age).toBe('unasked');
  });
});

describe('ageAdapter', () => {
  it('a pass and a block each make no request and no write: the machine alone moves', () => {
    const store = createBootStore();
    store.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null });
    const age = createAgeAdapter({ dispatch: store.dispatch, now: () => new Date(2026, 11, 8) });
    age.submit({ month: 12, year: 2010, consented: true, language: 'en' }); // the boundary month blocks
    expect(resolveRoute(store.getState())).toEqual({ name: 'ageBlocked' });
    age.exit('close');
    age.submit({ month: 11, year: 2010, consented: true, language: 'en' });
    expect(resolveRoute(store.getState())).toEqual({ name: 'signIn' });
    expect(store.getState().attestation).toEqual({ over16: true, on: '2026-12-08' });
  });

  it('a submit without consented makes 0 effects', () => {
    const store = createBootStore();
    store.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null });
    const age = createAgeAdapter({ dispatch: store.dispatch, now: () => new Date(2026, 11, 8) });
    age.submit({ month: 1, year: 1990, consented: false as never, language: 'en' });
    expect(store.getState().facts.age).toBe('unasked');
  });

  it('recording on carries the consent triple for the rendered language; off, none (RA-154)', () => {
    const store = createBootStore();
    store.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null });
    const consent = (language: 'en' | 'he') => ({ version: '1', language, hash: `h-${language}` });
    createAgeAdapter({ dispatch: store.dispatch, now: () => new Date(2026, 11, 8), recording: true, consent }).submit({ month: 1, year: 1990, consented: true, language: 'en' });
    expect(store.getState().attestation).toEqual({ over16: true, on: '2026-12-08', consent: { version: '1', language: 'en', hash: 'h-en' } });
  });
});
