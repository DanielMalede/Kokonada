// A real app store over the stateful fake server and player, mounted for a screen test. Not a test file.
import React from 'react';
import { FakeServer, type FakeOptions } from '../../../../state/v3/__tests__/__fixtures__/fakeServer';
import { FakePlayer } from '../../../../state/v3/__tests__/__fixtures__/fakePlayer';
import { createAppStore, type AppStore } from '../../../../state/v3/appStore';
import { SetClient, PlanApi } from '../../../../net/setClient';
import { OfferClient } from '../../../../net/offerClient';
import { MomentsApi } from '../../../../net/momentsApi';
import { LearnedApi } from '../../../../net/learnedApi';
import { ConsentClient } from '../../../../state/v3/consentClient';
import { PulseClient } from '../../../../state/v3/pulseClient';
import { FakeDevice } from '../../../../state/v3/__tests__/__fixtures__/fakeDevice';
import { AppProvider } from '../../../AppContext';
import type { ThemeName } from '../../../theme/pebble';
import type { PlayerPort } from '../../../ports/player';
import { render, act, type R } from './rt';

export const flush = async (n = 3) => { for (let i = 0; i < n; i++) await act(() => new Promise((r) => setTimeout(r, 0))); };

export async function harness(opts: FakeOptions & { granted?: boolean; boot?: boolean; installed?: boolean | null; /** Another player in place of the fake one. */ player?: PlayerPort; now?: () => Date } = {}) {
  const srv = new FakeServer(opts);
  if (opts.granted) srv.consent.grantId = 'g0';
  const player = new FakePlayer();
  const device = new FakeDevice();
  // The Spotify app is on the phone unless a test says otherwise: the board's strip (boardSpotify.ts) reads it, and a phone without it cannot play.
  device.sp.installed = opts.installed === undefined ? true : opts.installed;
  const store: AppStore = createAppStore({
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player: opts.player ?? player, device, pulse: new PulseClient(srv.http), ...(opts.now ? { now: opts.now } : {}),
    // The existing grant flow (src/health/consentApi.ts) posts H-23; the fake answers with a grantId.
    grantConsent: async () => {
      const r = await srv.http.request<{ grantId: string }>('POST', '/api/consent', {});
      return r.ok ? r.data.grantId : null;
    },
  });
  if (opts.boot !== false) await store.getState().boot();
  const s = () => store.getState();
  /** `theme`: day or night for the whole tree (the real surface and its palette follow it); night when absent. */
  const mount = async (el: React.ReactElement, opts?: { theme?: ThemeName }): Promise<R> => render(<AppProvider store={store} theme={opts?.theme}>{el}</AppProvider>);
  const toPlaying = async () => { s().tapPlate({ x: 0.3, y: -0.4 }); await s().makeSet(); await flush(); };
  return { srv, player, device, store, s, mount, toPlaying };
}
