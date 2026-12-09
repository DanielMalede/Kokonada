import {
  initialBootState,
  reduceBoot,
  resolveRoute,
  type AgeState,
  type BootEvent,
  type BootState,
  type EndReason,
} from '../boot/bootMachine';

// P1's boot route machine (B1 P1 charter §4): pure and total. The tests drive it only through its events
// and read only its resolved route and its public state, as the shell does.

const UID = 'a'.repeat(24);
const OTHER = 'b'.repeat(24);
const flags = (uid = UID, onboardingSeen = true, connectResolved = true) => ({ uid, onboardingSeen, connectResolved });
const run = (events: readonly BootEvent[], from: BootState = initialBootState()): BootState => events.reduce(reduceBoot, from);
const signedOut = (): BootState => run([{ type: 'LOCAL_READ', session: 'none', uid: null, flags: null }]);
const signedIn = (f = flags()): BootState => run([{ type: 'LOCAL_READ', session: 'active', uid: UID, flags: f, epoch: 1 }]);
const ATT = { over16: true as const, on: '2026-12-08' };

describe('P1 · bootMachine · resolution (§4)', () => {
  it('reading gives boot; a local read with no session gives the age route, unasked, with no notice', () => {
    expect(resolveRoute(initialBootState())).toEqual({ name: 'boot' });
    expect(resolveRoute(signedOut())).toEqual({ name: 'age', notice: 'none' });
  });

  it('an active session with its own flags walks onboarding, then connect, then main', () => {
    expect(resolveRoute(signedIn(flags(UID, false, false)))).toEqual({ name: 'onboarding' });
    expect(resolveRoute(signedIn(flags(UID, true, false)))).toEqual({ name: 'connect' });
    expect(resolveRoute(signedIn())).toEqual({ name: 'main' });
  });

  it('flags of another uid hold boot until the deadline, then fail toward onboarding', () => {
    const s = signedIn(flags(OTHER));
    expect(resolveRoute(s)).toEqual({ name: 'boot' });
    expect(resolveRoute(reduceBoot(s, { type: 'DEADLINE' }))).toEqual({ name: 'onboarding' });
  });

  it('a v1 record (active, no uid) holds reading once, until /me or the deadline, then asks', () => {
    const s = run([{ type: 'LOCAL_READ', session: 'active', uid: null, flags: null, epoch: 1 }]);
    expect(resolveRoute(s)).toEqual({ name: 'boot' });
    expect(resolveRoute(reduceBoot(s, { type: 'DEADLINE' }))).toEqual({ name: 'age', notice: 'none' });
    expect(resolveRoute(reduceBoot(s, { type: 'PROFILE', user: { id: UID, displayName: 'D' } }))).toEqual({ name: 'age', notice: 'none' });
  });

  it('a hung secure store still leaves boot at the deadline (invariant 5)', () => {
    expect(resolveRoute(run([{ type: 'DEADLINE' }]))).toEqual({ name: 'age', notice: 'none' });
  });

  it('a late record is discarded once the route resolved (late facts never re-route)', () => {
    const s = run([{ type: 'DEADLINE' }, { type: 'LOCAL_READ', session: 'active', uid: UID, flags: flags(), epoch: 1 }]);
    expect(resolveRoute(s)).toEqual({ name: 'age', notice: 'none' });
  });
});

describe('P1 · bootMachine · the age step', () => {
  it('a pass gives signIn and keeps the attestation in memory; a block gives ageBlocked', () => {
    const passed = reduceBoot(signedOut(), { type: 'AGE_PASSED', attestation: ATT });
    expect(resolveRoute(passed)).toEqual({ name: 'signIn' });
    expect(passed.attestation).toEqual(ATT);
    expect(resolveRoute(reduceBoot(signedOut(), { type: 'AGE_BLOCKED' }))).toEqual({ name: 'ageBlocked' });
  });

  it('AGE_PASSED and AGE_BLOCKED are ignored with an active session or once answered', () => {
    expect(reduceBoot(signedIn(), { type: 'AGE_PASSED', attestation: ATT }).facts.age).toBe('unasked');
    const blocked = reduceBoot(signedOut(), { type: 'AGE_BLOCKED' });
    expect(reduceBoot(blocked, { type: 'AGE_PASSED', attestation: ATT }).facts.age).toBe('blocked');
  });

  it.each(['back', 'close', 'background'] as const)('a pre-sign-in exit by %s resets: unasked, no attestation, no notice, ageEpoch bumped', (cause) => {
    const ended = run([{ type: 'LOGGED_OUT', epoch: 1 }, { type: 'TEARDOWN_DONE', epoch: 1 }], signedIn());
    const passed = reduceBoot(ended, { type: 'AGE_PASSED', attestation: ATT });
    const out = reduceBoot(passed, { type: 'PRE_SIGNIN_EXIT', cause });
    expect(out.facts.age).toBe('unasked');
    expect(out.attestation).toBeNull();
    expect(out.facts.endReason).toBe('none');
    expect(out.ageEpoch).toBe(passed.ageEpoch + 1);
    expect(resolveRoute(out)).toEqual({ name: 'age', notice: 'none' });
  });

  it('an exit is ignored with an active session', () => {
    const s = signedIn();
    expect(reduceBoot(s, { type: 'PRE_SIGNIN_EXIT', cause: 'back' })).toBe(s);
  });

  it('the app going to the background on a pre-sign-in root is an exit; on main it changes nothing', () => {
    const passed = reduceBoot(signedOut(), { type: 'AGE_PASSED', attestation: ATT });
    expect(reduceBoot(passed, { type: 'LIFECYCLE', active: false }).facts.age).toBe('unasked');
    const main = signedIn();
    expect(resolveRoute(reduceBoot(main, { type: 'LIFECYCLE', active: false }))).toEqual({ name: 'main' });
  });
});

describe('P1 · bootMachine · the Google step settle (§4, RA-166)', () => {
  const pending = () => run([{ type: 'AGE_PASSED', attestation: ATT }, { type: 'SIGN_IN_PENDING', on: true, attempt: 1 }], signedOut());
  const off = (signedInOk: boolean, resetAge: boolean, attempt = 1): BootEvent => ({ type: 'SIGN_IN_PENDING', on: false, attempt, settle: { signedIn: signedInOk, resetAge } });

  it('a background while pending is deferred, never applied mid-step', () => {
    const s = reduceBoot(pending(), { type: 'LIFECYCLE', active: false });
    expect(s.facts.age).toBe('passed');
    expect(s.deferredBackground).toBe(true);
  });

  it('a reset settle in the foreground: unasked, with the sign-in-incomplete line', () => {
    const s = reduceBoot(pending(), off(false, true));
    expect(resolveRoute(s)).toEqual({ name: 'age', notice: 'signInIncomplete' });
    expect(s.facts.signInPending).toBe(false);
  });

  it('a reset settle in the background: unasked, no line', () => {
    const s = run([{ type: 'LIFECYCLE', active: false }, off(false, true)], pending());
    expect(resolveRoute(s)).toEqual({ name: 'age', notice: 'none' });
  });

  it('an exchange failure in the foreground keeps the pass (still signIn); still in the background, it applies the deferred exit', () => {
    expect(resolveRoute(reduceBoot(pending(), off(false, false)))).toEqual({ name: 'signIn' });
    const bg = run([{ type: 'LIFECYCLE', active: false }, off(false, false)], pending());
    expect(resolveRoute(bg)).toEqual({ name: 'age', notice: 'none' });
    const back = run([{ type: 'LIFECYCLE', active: false }, { type: 'LIFECYCLE', active: true }, off(false, false)], pending());
    expect(resolveRoute(back)).toEqual({ name: 'signIn' });
  });

  it('a success while in the background ends signed in (RA-163): SIGNED_IN, then the off, drops the deferred exit', () => {
    const s = run([
      { type: 'LIFECYCLE', active: false },
      { type: 'SIGNED_IN', uid: UID, epoch: 2, flags: flags(UID, false, false) },
      off(true, false),
    ], pending());
    expect(resolveRoute(s)).toEqual({ name: 'onboarding' });
    expect(s.deferredBackground).toBe(false);
  });

  it('back while pending applies at once, clears pending; a later off of that attempt changes nothing (hole 5, 6)', () => {
    const s = reduceBoot(pending(), { type: 'PRE_SIGNIN_EXIT', cause: 'back' });
    expect(s.facts.signInPending).toBe(false);
    expect(s.facts.age).toBe('unasked');
    expect(reduceBoot(s, off(false, true))).toBe(s);
  });

  it('the sign-in-incomplete line is gone after a pass, a block and an exit (invariant 20)', () => {
    const line = reduceBoot(pending(), off(false, true));
    expect(reduceBoot(line, { type: 'AGE_PASSED', attestation: ATT }).facts.signInIncomplete).toBe(false);
    expect(reduceBoot(line, { type: 'AGE_BLOCKED' }).facts.signInIncomplete).toBe(false);
    expect(reduceBoot(line, { type: 'PRE_SIGNIN_EXIT', cause: 'back' }).facts.signInIncomplete).toBe(false);
  });
});

describe('P1 · bootMachine · ends and teardown', () => {
  it('ENDED holds the ground, then lands on age with the sessionEnded notice; the pass is cleared', () => {
    const ending = reduceBoot(signedIn(), { type: 'ENDED', reason: 'sessionEnded', epoch: 1 });
    expect(resolveRoute(ending)).toEqual({ name: 'boot' });
    expect(ending.endingEpoch).toBe(1);
    const done = reduceBoot(ending, { type: 'TEARDOWN_DONE', epoch: 1 });
    expect(resolveRoute(done)).toEqual({ name: 'age', notice: 'sessionEnded' });
    expect(done.facts.uid).toBeNull();
    expect(done.facts.flags).toBeNull();
    expect(done.profile).toBeNull();
  });

  it('a logout carries no notice; a deletion carries its own; precedence deleted > loggedOut > ended in one epoch', () => {
    const out = run([{ type: 'LOGGED_OUT', epoch: 1 }, { type: 'TEARDOWN_DONE', epoch: 1 }], signedIn());
    expect(resolveRoute(out)).toEqual({ name: 'age', notice: 'none' });
    const del = run([{ type: 'ENDED', reason: 'sessionEnded', epoch: 1 }, { type: 'ACCOUNT_DELETED', epoch: 1 }, { type: 'LOGGED_OUT', epoch: 1 }, { type: 'TEARDOWN_DONE', epoch: 1 }], signedIn());
    expect(resolveRoute(del)).toEqual({ name: 'age', notice: 'accountDeleted' });
  });

  it('an end of another epoch is ignored; TEARDOWN_DONE of another epoch is ignored', () => {
    const s = signedIn();
    expect(reduceBoot(s, { type: 'ENDED', reason: 'sessionEnded', epoch: 9 })).toBe(s);
    const ending = reduceBoot(s, { type: 'LOGGED_OUT', epoch: 1 });
    expect(reduceBoot(ending, { type: 'TEARDOWN_DONE', epoch: 9 })).toBe(ending);
  });

  it('a /me id that differs from the record uid takes the dead path (invariant 13)', () => {
    const s = reduceBoot(signedIn(), { type: 'PROFILE', user: { id: OTHER, displayName: 'X' } });
    expect(resolveRoute(s)).toEqual({ name: 'boot' });
    expect(resolveRoute(reduceBoot(s, { type: 'TEARDOWN_DONE', epoch: 1 }))).toEqual({ name: 'age', notice: 'sessionEnded' });
  });

  it('a profile of the uid is kept for the avatar (display name only)', () => {
    const s = reduceBoot(signedIn(), { type: 'PROFILE', user: { id: UID, displayName: 'Dana' } });
    expect(s.profile).toEqual({ displayName: 'Dana' });
  });

  it('ONBOARDING_DONE and CONNECT_RESOLVED move on for their own uid only', () => {
    const s = signedIn(flags(UID, false, false));
    expect(resolveRoute(reduceBoot(s, { type: 'ONBOARDING_DONE', uid: OTHER }))).toEqual({ name: 'onboarding' });
    const onb = reduceBoot(s, { type: 'ONBOARDING_DONE', uid: UID });
    expect(resolveRoute(onb)).toEqual({ name: 'connect' });
    expect(resolveRoute(reduceBoot(onb, { type: 'CONNECT_RESOLVED', uid: UID }))).toEqual({ name: 'main' });
  });

  it('a held link is kept for its uid and dropped at an end (invariant 11, 3)', () => {
    const s = reduceBoot(signedIn(), { type: 'LINK', url: 'kokonada://integrations?status=ok' });
    expect(s.link).toEqual({ url: 'kokonada://integrations?status=ok', uid: UID });
    expect(run([{ type: 'LOGGED_OUT', epoch: 1 }, { type: 'TEARDOWN_DONE', epoch: 1 }], s).link).toBeNull();
    expect(reduceBoot(s, { type: 'LINK_DELIVERED' }).link).toBeNull();
  });
});

describe('P1 · bootMachine · invariant 1 over every fact combination', () => {
  it('no active session or no uid never gives onboarding, connect or main (7776 combinations)', () => {
    const phases = ['reading', 'ready'] as const;
    const sessions = ['none', 'active', 'ending'] as const;
    const uids = [null, UID, OTHER] as const;
    const flagSets = [null, ...[UID, OTHER].flatMap((u) => [false, true].flatMap((seen) => [false, true].map((resolved) => flags(u, seen, resolved))))];
    const ages: AgeState[] = ['unasked', 'passed', 'blocked'];
    const ends: EndReason[] = ['none', 'loggedOut', 'sessionEnded', 'accountDeleted'];
    let count = 0;
    for (const phase of phases) for (const session of sessions) for (const uid of uids) for (const f of flagSets)
      for (const age of ages) for (const endReason of ends) for (const signInPending of [false, true]) for (const signInIncomplete of [false, true]) {
        count += 1;
        const state: BootState = { ...initialBootState(), facts: { phase, session, uid, flags: f, age, endReason, signInPending, signInIncomplete } };
        const route = resolveRoute(state).name;
        if (session !== 'active' || uid === null) expect({ session, uid, route, ok: !['onboarding', 'connect', 'main'].includes(route) }).toEqual({ session, uid, route, ok: true });
        if (route === 'signIn') expect(age).toBe('passed');
        if (route === 'onboarding') expect(f?.uid === uid && f?.onboardingSeen === false).toBe(true);
      }
    expect(count).toBe(7776);
  });

  it('every event on every state is total (never throws, always returns a state)', () => {
    const events: BootEvent[] = [
      { type: 'DEADLINE' }, { type: 'AGE_BLOCKED' }, { type: 'AGE_PASSED', attestation: ATT },
      { type: 'PRE_SIGNIN_EXIT', cause: 'back' }, { type: 'LIFECYCLE', active: false }, { type: 'LIFECYCLE', active: true },
      { type: 'SIGN_IN_PENDING', on: true, attempt: 3 }, { type: 'SIGN_IN_PENDING', on: false, attempt: 3, settle: { signedIn: false, resetAge: true } },
      { type: 'ENDED', reason: 'sessionEnded', epoch: 1 }, { type: 'TEARDOWN_DONE', epoch: 1 }, { type: 'LINK', url: 'x' },
    ];
    let s = initialBootState();
    for (let i = 0; i < 200; i += 1) s = reduceBoot(s, events[(i * 7) % events.length]);
    expect(resolveRoute(s).name).toBeDefined();
  });
});
