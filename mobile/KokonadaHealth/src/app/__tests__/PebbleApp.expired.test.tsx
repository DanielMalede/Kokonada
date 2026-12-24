// A: the sign-in expired (prototype L687, L767; SH-expired-01, AC-relogin). A refresh the server refused for good opens the
// dialog over the screen the person is on; signing in again as the same person goes back there. The real AuthSession, the
// real identity store and the real mount; the services over the stateful fakes.
import React from 'react';
import { Text } from 'react-native';
import { AuthSession, type RefreshOutcome, type StoredSession } from '../../auth/authSession';
import { createCurrentUserStore } from '../../auth/currentUser';
import { signedInSource } from '../sessionWatch';
import { PebbleApp } from '../PebbleApp';
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { FakePlayer } from '../../state/v3/__tests__/__fixtures__/fakePlayer';
import { FakeAccount } from '../../state/v3/__tests__/__fixtures__/fakeAccount';
import { FakeLocal } from '../../state/v3/__tests__/__fixtures__/accountHarness';
import { SetClient, PlanApi } from '../../net/setClient';
import { OfferClient } from '../../net/offerClient';
import { MomentsApi } from '../../net/momentsApi';
import { LearnedApi } from '../../net/learnedApi';
import { ConsentClient } from '../../state/v3/consentClient';
import type { AppState } from '../../state/v3/appStore';
import { useApp } from '../AppContext';
import { render, texts, act } from '../ui/__tests__/__fixtures__/rt';

let mockSeen: AppState | null = null;
jest.mock('../../navigation/v3/PebbleRoot', () => ({ PebbleRoot: () => { mockSeen = jest.requireActual('../AppContext').useApp((s: AppState) => s); return null; } }));
void useApp;

const A = 'a'.repeat(24);
const B = 'b'.repeat(24);
const settle = () => act(async () => { for (let i = 0; i < 8; i += 1) await new Promise((r) => setTimeout(r, 0)); });

async function world() {
  let stored: StoredSession | null = null;
  let refresh: RefreshOutcome = { kind: 'dead' };
  const session = new AuthSession({
    loadTokens: async () => stored, saveTokens: async (t) => { stored = t; }, clearTokens: async () => { stored = null; },
    refreshEndpoint: async () => refresh, now: () => 0, random: () => 0,
  });
  const users = createCurrentUserStore();
  const srv = new FakeServer();
  const local = new FakeLocal();
  const source = signedInSource(session, users);
  let made = 0;
  const install = async (id: string) => {
    await session.setSession({ v: 2, access: `a-${id}`, refresh: 'r', uid: id });
    users.getState().setUser({ id, displayName: 'D', email: 'd@example.com' });
  };
  const makeServices = () => {
    const who = source.current();
    if (!who) return null;
    made += 1;
    const account = new FakeAccount();
    account.current = { id: who.accountId, kind: 'google', email: who.email, newPhoneUntil: null };
    account.signInGoogle = async () => { await install(next); account.current = { id: next, kind: 'google', email: 'd@example.com', newPhoneUntil: null }; return { type: 'signedIn', session: account.current }; };
    return {
      set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http), moments: new MomentsApi(srv.http),
      learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'd'), player: new FakePlayer(), account, local,
    };
  };
  let next = A;
  await install(A);
  const r = await render(<PebbleApp makeServices={makeServices} fallback={<Text>v2</Text>} signedIn={source} />);
  await act(async () => { await mockSeen!.boot(); });
  return { r, session, s: () => mockSeen!, made: () => made, nextIs: (id: string) => { next = id; }, setRefresh: (o: RefreshOutcome) => { refresh = o; } };
}

describe('the sign-in expired for good', () => {
  it('opens the dialog over the same screen, and signing in as the same person goes back to it with the board as it was', async () => {
    const w = await world();
    await act(async () => { w.s().go('music'); w.s().tapPlate({ x: 0.3, y: 0.1 }); w.s().setContext('walking'); });
    await act(async () => { await w.session.refresh(); });
    expect([w.s().screen, w.s().sheet]).toEqual(['music', { kind: 'expired' }]);
    expect(texts(w.r.root)).not.toContain('v2');
    await act(async () => { w.s().back(); });
    expect(w.s().sheet).toEqual({ kind: 'expired' }); // locked: neither the scrim nor back closes it
    await act(async () => { w.s().relogin(); });
    expect([w.s().screen, w.s().toast?.key]).toEqual(['age', 'expired.note']);
    await act(async () => { await w.s().signInGoogle(true); });
    await settle();
    expect(w.made()).toBe(2);
    expect([w.s().screen, w.s().sheet, w.s().taps, w.s().contextKey]).toEqual(['music', null, [{ x: 0.3, y: 0.1 }], 'walking']);
  });

  it('another person signing in gets nothing of the first one', async () => {
    const w = await world();
    await act(async () => { w.s().go('music'); w.s().tapPlate({ x: 0.3, y: 0.1 }); });
    await act(async () => { await w.session.refresh(); });
    await act(async () => { w.s().relogin(); });
    w.nextIs(B);
    await act(async () => { await w.s().signInGoogle(true); });
    await settle();
    expect(w.s().session?.id).toBe(B);
    expect([w.s().screen === 'music', w.s().taps]).toEqual([false, []]);
  });

  it('a refresh that failed on the network opens nothing', async () => {
    const w = await world();
    w.setRefresh({ kind: 'transient' } as never);
    await act(async () => { w.s().go('music'); await w.session.refresh(); });
    expect([w.s().screen, w.s().sheet]).toEqual(['music', null]);
  });

  it('a sign-out and a revoke land on the v3 entry, not in this dialog, and never on the fallback (MB-441)', async () => {
    for (const end of ['clear', 'revoke'] as const) {
      const w = await world();
      await act(async () => { if (end === 'clear') await w.session.clear(); else await w.session.endAsRevoked('other_phone'); });
      await settle();
      expect(texts(w.r.root)).not.toContain('v2');
      expect([w.s().screen, w.s().sheet, w.s().session, w.made()]).toEqual(['age', null, null, 1]);
      await act(async () => { w.r.unmount(); });
    }
  });
});

describe('P · one place for an error boundary', () => {
  it('the boundary given to the mount wraps the v3 root', async () => {
    const seen: string[] = [];
    const Boundary = ({ children }: { children: React.ReactNode }) => { seen.push('b'); return <>{children}</>; };
    const srv = new FakeServer();
    const services = { set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http), moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'd'), player: new FakePlayer() };
    await render(<PebbleApp makeServices={() => services} fallback={<Text>v2</Text>} boundary={Boundary} />);
    expect(seen.length).toBeGreaterThan(0);
  });
});
