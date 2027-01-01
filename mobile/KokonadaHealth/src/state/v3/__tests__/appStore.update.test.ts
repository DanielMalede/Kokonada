// UI-820: the store's `update`. It shows when the server no longer accepts this build, it never delays the start, it never
// stops the outbox, and it follows the server's later answers. A real store over the stateful fakes; the only fake here is
// the version port (the server's /health answer and the phone's memory of it are versionGate.test.ts's).
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { createAppStore, type AppStore } from '../appStore';
import { OWES_POLL_MS, deletionOwed, withdrawalOwed, type UpdateNeed, type VersionPort } from '../updateSlice';

const flush = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const NEED: UpdateNeed = { need: '1.1.0', have: '1.0' };

class FakeVersion implements VersionPort {
  kept: UpdateNeed | null = null;
  /** The next answers, in order; empty: no answer. */
  answers: Array<UpdateNeed | null | undefined | 'hang'> = [];
  checks = 0;
  listings: boolean[] = [];
  listingOpens = 0;
  outbox = { deletion: false, withdrawal: false };
  owedAsked: string[] = [];
  remembered() { return this.kept; }
  check(): Promise<UpdateNeed | null | undefined> {
    this.checks += 1;
    const a = this.answers.shift();
    if (a === 'hang') return new Promise(() => undefined);
    if (a !== undefined) this.kept = a;
    return Promise.resolve(a);
  }
  async openListing() { this.listingOpens += 1; return this.listings.shift() ?? true; }
  async owed(id: string) { this.owedAsked.push(id); return { ...this.outbox }; }
}

async function build(opts: { signedIn?: boolean; signedOut?: boolean; local?: FakeLocal } = {}) {
  const h = await accountHarness({ signedIn: opts.signedIn ?? true, boot: false, local: opts.local ?? new FakeLocal() });
  const version = new FakeVersion();
  const stores: AppStore[] = [];
  const make = (v: VersionPort | undefined = version): AppStore => {
    const s = createAppStore({ ...h.svc, version: v, ...(opts.signedOut ? { signedOut: true } : {}) });
    stores.push(s);
    return s;
  };
  return { h, version, make, dispose: () => stores.forEach((s) => s.getState().dispose()) };
}

describe('the update field', () => {
  it('is null for a store built with no version port (nothing can block it)', async () => {
    const e = await build();
    const store = e.make(undefined);
    await flush();
    expect(store.getState().update).toBeNull();
    await store.getState().checkVersion();
    await store.getState().openUpdateListing();
    expect(store.getState().update).toBeNull();
    e.dispose();
  });

  it('starts blocked from what the phone remembers, before any network answer (an offline start of a too-old build)', async () => {
    const e = await build();
    e.version.kept = NEED;
    e.version.answers.push('hang');
    const store = e.make();
    expect(store.getState().update).toEqual(NEED);
    expect(store.getState().ready).toBe(false);
    e.dispose();
  });

  it('asks once at the start, and the answer shows the screen', async () => {
    const e = await build();
    e.version.answers.push(NEED);
    const store = e.make();
    expect(e.version.checks).toBe(1);
    await flush();
    expect(store.getState().update).toEqual(NEED);
    e.dispose();
  });

  it('the start does not wait for the look: boot finishes and the app is ready while the server has not answered', async () => {
    const e = await build();
    e.version.answers.push('hang');
    const store = e.make();
    await store.getState().boot();
    expect(store.getState().ready).toBe(true);
    expect(store.getState().update).toBeNull();
    expect(store.getState().screen).toBe('splash');
    e.dispose();
  });

  it('a signed-out store asks too (the gate needs no account)', async () => {
    const e = await build({ signedIn: false, signedOut: true });
    e.version.answers.push(NEED);
    const store = e.make();
    await flush();
    expect(store.getState().update).toEqual(NEED);
    e.dispose();
  });

  it('no answer changes nothing: not blocked stays not blocked, blocked stays blocked', async () => {
    const e = await build();
    e.version.answers.push(undefined);
    const store = e.make();
    await flush();
    expect(store.getState().update).toBeNull();
    e.version.answers.push(NEED);
    await store.getState().checkVersion();
    e.version.answers.push(undefined);
    await store.getState().checkVersion();
    expect(store.getState().update).toEqual(NEED);
    e.dispose();
  });

  it('a later answer that needs no update takes the screen away (a lower minBuild after a block)', async () => {
    const e = await build();
    e.version.answers.push(NEED);
    const store = e.make();
    await flush();
    e.version.answers.push(null);
    await store.getState().checkVersion();
    expect(store.getState().update).toBeNull();
    e.dispose();
  });

  it('a port whose check rejects is no answer, and no unhandled rejection', async () => {
    const e = await build();
    const bad: VersionPort = { remembered: () => null, check: () => Promise.reject(new Error('x')), openListing: async () => true };
    const store = e.make(bad);
    await flush();
    expect(store.getState().update).toBeNull();
    e.dispose();
  });
});

describe('each return to the front asks again, and leaving does not', () => {
  it('the app coming back asks; the app leaving does not; dispose lets go of the listener', async () => {
    const e = await build();
    const before = e.h.fg.listeners();
    const store = e.make();
    expect(e.h.fg.listeners()).toBeGreaterThan(before);
    await flush();
    const asked = e.version.checks;
    e.h.fg.leave();
    await flush();
    expect(e.version.checks).toBe(asked);
    e.version.answers.push(NEED);
    e.h.fg.back();
    await flush();
    expect(e.version.checks).toBe(asked + 1);
    expect(store.getState().update).toEqual(NEED);
    store.getState().dispose();
    expect(e.h.fg.listeners()).toBe(before + 0);
    e.h.fg.back();
    await flush();
    expect(e.version.checks).toBe(asked + 1);
    e.dispose();
  });
});

describe('the screen\'s button', () => {
  it('opens Google Play through the port; a port that cannot open one does not throw', async () => {
    const e = await build();
    e.version.kept = NEED;
    const store = e.make();
    await store.getState().openUpdateListing();
    expect(e.version.listingOpens).toBe(1);
    e.version.openListing = () => Promise.reject(new Error('no store'));
    await expect(store.getState().openUpdateListing()).resolves.toBeUndefined();
    expect(store.getState().update).toEqual(NEED);
    e.dispose();
  });
});

describe('what the phone still owes while the screen shows', () => {
  it('a queued deletion is owed; a deletion the server already took is not', async () => {
    const e = await build();
    e.version.kept = NEED;
    const store = e.make();
    expect(deletionOwed(store.getState())).toBe(false);
    e.h.lock.can = 'ok';
    store.getState().setOnline(false);
    expect(await store.getState().deleteAccount()).toBe('queued');
    expect(deletionOwed(store.getState())).toBe(true);
    store.setState((s) => ({ deletion: { ...s.deletion, phase: 'sent' } }));
    expect(deletionOwed(store.getState())).toBe(false);
    e.dispose();
  });

  it('a withdrawal waiting for the connection is owed, and is still sent while the screen shows', async () => {
    const e = await build();
    e.h.srv.consent.grantId = 'g0';
    e.version.kept = NEED;
    const store = e.make();
    await store.getState().boot();
    expect(store.getState().update).toEqual(NEED);
    store.getState().setOnline(false);
    e.h.srv.online = false;
    expect(await store.getState().withdrawConsent()).toBe('pending');
    expect(withdrawalOwed(store.getState())).toBe(true);
    expect(store.getState().update).toEqual(NEED);
    e.h.srv.online = true;
    store.getState().setOnline(true);
    await flush();
    expect(e.h.srv.consent.grantId).toBeNull();
    expect(store.getState().withdrawPending).toBeNull();
    expect(withdrawalOwed(store.getState())).toBe(false);
    expect(store.getState().update).toEqual(NEED); // sent, and the screen is still the update's
    e.dispose();
  });

  it('a moment saved while offline waits on the phone and is uploaded when the connection is back, with the screen up', async () => {
    const e = await build();
    e.h.srv.consent.grantId = 'g0';
    e.version.kept = NEED;
    const store = e.make();
    await store.getState().boot();
    store.getState().setOnline(false);
    e.h.srv.online = false;
    store.getState().tapPlate({ x: 0.3, y: -0.4 });
    await store.getState().saveMoment();
    expect(store.getState().pendingMoments).toHaveLength(1);
    expect(e.h.srv.moments).toHaveLength(0);
    e.h.srv.online = true;
    store.getState().setOnline(true);
    await flush();
    expect(e.h.srv.moments).toHaveLength(1);
    expect(store.getState().pendingMoments).toEqual([]);
    expect(store.getState().update).toEqual(NEED);
    e.dispose();
  });

  it('the native outbox is read once a screen shows, and a waiting item is owed until it is gone', async () => {
    jest.useFakeTimers();
    try {
      const e = await build();
      e.version.kept = NEED;
      e.version.outbox = { deletion: true, withdrawal: true };
      const store = e.make();
      await jest.advanceTimersByTimeAsync(10);
      expect(e.version.owedAsked).toEqual(['u1']);
      expect([deletionOwed(store.getState()), withdrawalOwed(store.getState())]).toEqual([true, true]);
      e.version.outbox = { deletion: false, withdrawal: true };
      await jest.advanceTimersByTimeAsync(OWES_POLL_MS + 10);
      expect([deletionOwed(store.getState()), withdrawalOwed(store.getState())]).toEqual([false, true]);
      e.version.outbox = { deletion: false, withdrawal: false };
      await jest.advanceTimersByTimeAsync(OWES_POLL_MS + 10);
      expect([deletionOwed(store.getState()), withdrawalOwed(store.getState())]).toEqual([false, false]);
      const asked = e.version.owedAsked.length;
      await jest.advanceTimersByTimeAsync(OWES_POLL_MS * 5);
      expect(e.version.owedAsked.length).toBe(asked); // nothing waits: it stops looking
      e.dispose();
      expect(jest.getTimerCount()).toBe(0);
    } finally { jest.useRealTimers(); }
  });

  it('dispose stops the outbox look', async () => {
    jest.useFakeTimers();
    try {
      const e = await build();
      e.version.kept = NEED;
      e.version.outbox = { deletion: true, withdrawal: false };
      const store = e.make();
      await jest.advanceTimersByTimeAsync(10);
      store.getState().dispose();
      expect(jest.getTimerCount()).toBe(0);
      const asked = e.version.owedAsked.length;
      await jest.advanceTimersByTimeAsync(OWES_POLL_MS * 3);
      expect(e.version.owedAsked.length).toBe(asked);
    } finally { jest.useRealTimers(); }
  });

  it('without a screen the outbox is not read at all', async () => {
    const e = await build();
    const store = e.make();
    await flush();
    expect(e.version.owedAsked).toEqual([]);
    expect(store.getState().outboxOwes).toEqual({ deletion: false, withdrawal: false });
    e.dispose();
  });

  it('a signed-out store has no account to look for in the outbox, and does not throw', async () => {
    const e = await build({ signedIn: false, signedOut: true });
    e.version.kept = NEED;
    e.make();
    await flush();
    expect(e.version.owedAsked).toEqual([]);
    e.dispose();
  });
});
