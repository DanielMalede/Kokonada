// A real app store over the stateful fake server, player, account, phone side doors, outbox and app lock. Not a test file.
import { FakeServer, type FakeOptions } from './fakeServer';
import { FakePlayer } from './fakePlayer';
import { FakeAccount, FakeDevice } from './fakeAccount';
import { createAppStore, type AppStore, type AppServices } from '../../appStore';
import { SetClient, PlanApi } from '../../../../net/setClient';
import { OfferClient } from '../../../../net/offerClient';
import { MomentsApi } from '../../../../net/momentsApi';
import { LearnedApi } from '../../../../net/learnedApi';
import { ConsentClient } from '../../consentClient';
import type { AppLockPort, OutboxPort } from '../../accountPort';

export class FakeAppLock implements AppLockPort {
  can: 'ok' | 'none_enrolled' | 'no_device_lock' | 'unsupported' = 'unsupported';
  answer: 'ok' | 'cancel' | 'error' = 'ok';
  asked: Array<{ title: string; cancel: string }> = [];
  async canAuthenticate() { return this.can; }
  async authenticate(texts: { title: string; cancel: string }) { this.asked.push(texts); return this.answer; }
}

export class FakeOutbox implements OutboxPort {
  allow = true;
  items: Array<{ kind: string; id: string }> = [];
  async enqueue(item: { kind: 'account_delete'; id: string; accountId: string; clientAt: string; deviceId: string }) {
    if (!this.allow) return { queued: false as const, reason: 'not_allowed' as const };
    this.items.push({ kind: item.kind, id: item.id });
    return { queued: true as const };
  }
  async cancel(kind: 'account_delete') { this.items = this.items.filter((i) => i.kind !== kind); }
}

export async function accountHarness(opts: FakeOptions & { boot?: boolean; emailAccounts?: boolean; signedIn?: boolean } = {}) {
  const srv = new FakeServer(opts);
  const account = new FakeAccount();
  const phone = new FakeDevice();
  const lock = new FakeAppLock();
  const outbox = new FakeOutbox();
  const player = new FakePlayer();
  if (opts.signedIn) account.current = { id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null };
  const svc: AppServices = {
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player, account, phone, appLock: lock, outbox, emailAccounts: !!opts.emailAccounts,
    now: () => new Date(account.clock),
  };
  const store: AppStore = createAppStore(svc);
  if (opts.boot !== false) await store.getState().boot();
  const s = () => store.getState();
  /** Signs the fake account in and tells the store (a session that exists before the app opens). */
  const signIn = (session: NonNullable<FakeAccount['current']>) => { account.current = session; store.setState({ session }); };
  return { srv, account, phone, lock, outbox, player, store, s, signIn };
}
