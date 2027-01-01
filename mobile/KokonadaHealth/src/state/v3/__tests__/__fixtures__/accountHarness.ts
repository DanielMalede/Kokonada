// A real app store over the stateful fake server, player, account, phone side doors, outbox and app lock. Not a test file.
import { FakeServer, type FakeOptions } from './fakeServer';
import { FakePlayer } from './fakePlayer';
import { FakeAccount, FakeDevice } from './fakeAccount';
import { createAppStore, type AppStore, type AppServices, type LocalStore } from '../../appStore';
import { SetClient, PlanApi } from '../../../../net/setClient';
import { OfferClient } from '../../../../net/offerClient';
import { MomentsApi } from '../../../../net/momentsApi';
import { LearnedApi } from '../../../../net/learnedApi';
import { ConsentClient } from '../../consentClient';
import { PulseClient } from '../../pulseClient';
import type { AppLockPort, OutboxItemIn, OutboxPort } from '../../accountPort';

export class FakeAppLock implements AppLockPort {
  can: 'ok' | 'none_enrolled' | 'no_device_lock' | 'unsupported' = 'unsupported';
  answer: 'ok' | 'cancel' | 'error' = 'ok';
  asked: Array<{ title: string; cancel: string }> = [];
  /** Runs while the phone's prompt is up (a device-credential screen puts the app in the background). */
  whileAsking: (() => void) | null = null;
  async canAuthenticate() { return this.can; }
  async authenticate(texts: { title: string; cancel: string }) { this.asked.push(texts); this.whileAsking?.(); return this.answer; }
  /** SystemClock.elapsedRealtime. */
  clock = 1_000;
  elapsedRealtime() { return this.clock; }
  /** SP-1: the mark outside the encrypted store: `flag` as the phone holds it now, `flagAtStart` as this run found it. */
  flag: boolean | null = null;
  flagAtStart: boolean | null = null;
  async setFlag(on: boolean) { this.flag = on; }
  private removed = new Set<() => void>();
  onDeviceLockRemoved(cb: () => void) { this.removed.add(cb); return () => { this.removed.delete(cb); }; }
  /** The person removes the phone's own screen lock. */
  removeDeviceLock() { this.can = 'no_device_lock'; this.removed.forEach((cb) => cb()); }
  removalListeners() { return this.removed.size; }
}

/** The app leaving the screen and coming back (AppState). */
export class FakeForeground {
  private subs = new Set<(active: boolean) => void>();
  readonly subscribe = (cb: (active: boolean) => void) => { this.subs.add(cb); return () => { this.subs.delete(cb); }; };
  leave() { this.subs.forEach((cb) => cb(false)); }
  back() { this.subs.forEach((cb) => cb(true)); }
  listeners() { return this.subs.size; }
}

/** The phone's own word on whether it has a connection (native.md: none yet): it tells its state on subscribe, then each change. */
export class FakeConnectivity {
  online: boolean | null = null;
  /** Android's own flag for a network with a sign-in page (null: the phone cannot tell). */
  portal: boolean | null = false;
  readonly captive = async () => this.portal;
  private subs = new Set<(online: boolean) => void>();
  readonly subscribe = (cb: (online: boolean) => void) => { this.subs.add(cb); if (this.online !== null) cb(this.online); return () => { this.subs.delete(cb); }; };
  set(online: boolean) { this.online = online; this.subs.forEach((cb) => cb(online)); }
  listeners() { return this.subs.size; }
}

/** This phone's own live heart-rate lane (the warm store in production): it holds the last reading and tells of each. */
export class FakeLiveHr implements NonNullable<AppServices['liveHr']> {
  bpm: number | null = null;
  private subs = new Set<(bpm: number | null) => void>();
  ageMs = 0;
  current(): ReturnType<NonNullable<AppServices['liveHr']>['current']> { return this.bpm === null ? null : { bpm: this.bpm, ageMs: this.ageMs }; }
  subscribe(cb: (bpm: number | null) => void) { this.subs.add(cb); return () => { this.subs.delete(cb); }; }
  read(bpm: number | null) { this.bpm = bpm; this.subs.forEach((cb) => cb(bpm)); }
  listeners() { return this.subs.size; }
}

/** The strap's settling, as the health side tells it with each reading. */
export class FakeStrapWarming {
  private subs = new Set<(warming: boolean) => void>();
  readonly subscribe = (cb: (warming: boolean) => void) => { this.subs.add(cb); return () => { this.subs.delete(cb); }; };
  tell(warming: boolean) { this.subs.forEach((cb) => cb(warming)); }
  listeners() { return this.subs.size; }
}

export class FakeOutbox implements OutboxPort {
  allow = true;
  items: Array<{ kind: string; id: string; accountId?: string; clientAt?: string; grantId?: string }> = [];
  /** The ids a request of which may have left the phone (the native item's own mark). */
  private tried = new Set<string>();
  /** The accounts whose deletion the server confirmed to the worker. */
  confirmed = new Set<string>();
  async enqueue(item: OutboxItemIn) {
    if (!this.allow) return { queued: false as const, reason: 'not_allowed' as const };
    // Like the native store: an item with the same id already queued is kept as it is.
    if (!this.items.some((i) => i.id === item.id)) {
      this.items.push({ kind: item.kind, id: item.id, accountId: item.accountId, clientAt: item.clientAt, ...(item.kind === 'consent_withdraw' ? { grantId: item.grantId } : {}) });
      if (item.kind === 'account_delete' && item.tried) this.tried.add(item.id); else this.tried.delete(item.id);
    }
    return { queued: true as const };
  }
  private heard = new Set<(ids: string[]) => void>();
  onUnreadable(cb: (ids: string[]) => void) { this.heard.add(cb); return () => { this.heard.delete(cb); }; }
  /** The queue file cannot be decrypted: it is set aside (the queue is empty) and reported. `tokenToo`: the erase token's file as well. */
  loseQueue(ids: string[], tokenToo = false) { this.items = []; if (tokenToo) this.allow = false; this.heard.forEach((cb) => cb(ids)); }
  listening() { return this.heard.size; }
  /** Whether the server gives a new erase token when asked (it does with a connection). */
  tokenComes = true;
  renewed: string[] = [];
  async renewToken(accountId: string) { this.renewed.push(accountId); if (this.tokenComes) this.allow = true; }
  forgotten: string[] = [];
  async forget(accountId: string) { this.forgotten.push(accountId); }
  /** The worker took what waits to send it. */
  sending() { this.items.forEach((i) => this.tried.add(i.id)); }
  /** Like the native store: only an item that never left the phone is taken back. */
  async cancel(accountId: string, id: string) {
    const there = this.items.some((i) => i.id === id && i.accountId === accountId) && !this.tried.has(id);
    if (there) this.items = this.items.filter((i) => i.id !== id);
    return there;
  }
  private toldSent = new Set<() => void>();
  onDeletionSent(cb: () => void) { this.toldSent.add(cb); return () => { this.toldSent.delete(cb); }; }
  private refused = new Set<string>();
  /** Like the native list: what one account's item is waiting for, or that it is not there. */
  /** The key store fails for a moment: the queue cannot be read, and nothing is known of it. */
  unread = false;
  async waiting(accountId: string, id: string) {
    if (this.unread) return null;
    if (!this.items.some((i) => i.id === id && i.accountId === accountId)) return 'gone' as const;
    return this.refused.has(id) ? 'needs_sign_in' as const : 'queued' as const;
  }
  private toldWithdrawal = new Set<(id: string, result: 'done' | 'needs_sign_in') => void>();
  onWithdrawal(cb: (id: string, result: 'done' | 'needs_sign_in') => void) { this.toldWithdrawal.add(cb); return () => { this.toldWithdrawal.delete(cb); }; }
  /** The worker tried the waiting withdrawals: a taken one leaves the queue, a refused one stays in it (OutboxRunner.kt). */
  withdrawals(result: 'done' | 'needs_sign_in') {
    const sent = this.items.filter((i) => i.kind === 'consent_withdraw');
    if (result === 'done') this.items = this.items.filter((i) => i.kind !== 'consent_withdraw'); else sent.forEach((i) => this.refused.add(i.id));
    sent.forEach((i) => this.toldWithdrawal.forEach((cb) => cb(i.id, result)));
  }
  async deletionConfirmed(accountId: string) { return this.confirmed.has(accountId); }
  /** The worker sent the waiting deletions and the server confirmed them. */
  serverDeleted() {
    this.items.forEach((i) => this.confirmed.add(i.accountId!));
    this.items = [];
    this.toldSent.forEach((cb) => cb());
  }
}

/** The encrypted on-phone store: survives the store (a sign-out, a remote end, an app kill), like the phone's disk. */
export class FakeLocal implements LocalStore {
  disk = new Map<string, string>();
  /** The phone has no space left: a write is refused and the prior value stays (SecureStore.setItem). */
  full = false;
  getItem(k: string) { return this.disk.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.full) return false; this.disk.set(k, v); return true; }
  removeItem(k: string) { this.disk.delete(k); }
}

export async function accountHarness(opts: FakeOptions & {
  boot?: boolean; emailAccounts?: boolean; signedIn?: boolean | string; srv?: FakeServer; local?: LocalStore; device?: AppServices['device'];
  systemLang?: string; returnTo?: AppServices['returnTo'];
  /** The lock's mark the last run left on the phone. */ lockFlag?: boolean | null;
  /** Why the last run ended with a set playing, as Android tells it. */ lastExit?: 'system' | 'user' | 'crash' | null;
} = {}) {
  const srv = opts.srv ?? new FakeServer(opts);
  const account = new FakeAccount();
  srv.clock = () => account.clock;
  account.socketEvent = (e) => { srv.push(e as never, undefined); };
  const closed = { count: 0 };
  const phone = new FakeDevice();
  const lock = new FakeAppLock();
  lock.flag = lock.flagAtStart = opts.lockFlag ?? null;
  const outbox = new FakeOutbox();
  const fg = new FakeForeground();
  const recents: boolean[] = [];
  const live = new FakeLiveHr();
  const net = new FakeConnectivity();
  const warming = new FakeStrapWarming();
  const player = new FakePlayer();
  if (opts.signedIn) account.current = { id: typeof opts.signedIn === 'string' ? opts.signedIn : 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null };
  const svc: AppServices = {
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    pulse: new PulseClient(srv.http), connectivity: net.subscribe, captivePortal: net.captive,
    player, account, phone, appLock: lock, outbox, emailAccounts: !!opts.emailAccounts,
    now: () => new Date(account.clock),
    local: opts.local, device: opts.device, close: () => { closed.count += 1; },
    foreground: fg.subscribe, hideRecents: (on) => { recents.push(on); }, liveHr: live, strapWarming: warming.subscribe, lastExit: async () => opts.lastExit ?? null, returnTo: opts.returnTo,
    ...(opts.systemLang ? { systemLang: () => opts.systemLang! } : {}),
  };
  const store: AppStore = createAppStore(svc);
  if (opts.boot !== false) await store.getState().boot();
  const s = () => store.getState();
  /** Signs the fake account in and tells the store (a session that exists before the app opens). */
  const signIn = (session: NonNullable<FakeAccount['current']>) => { account.current = session; store.setState({ session }); };
  return { srv, account, phone, fg, recents, live, warming, net, svc, lock, outbox, player, store, s, signIn, closed };
}
