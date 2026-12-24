// The v3 app's mount point: off until the v3 server ships (tracks 3 and 4); when on, it boots the v3 root over
// the services it is given, and without a signed-in session it shows the fallback (the v2 flow owns sign-in).
import React from 'react';
import { DeviceEventEmitter, Platform, Text } from 'react-native';
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { FakePlayer } from '../../state/v3/__tests__/__fixtures__/fakePlayer';
import { SetClient, PlanApi } from '../../net/setClient';
import { OfferClient } from '../../net/offerClient';
import { MomentsApi } from '../../net/momentsApi';
import { LearnedApi } from '../../net/learnedApi';
import { ConsentClient } from '../../state/v3/consentClient';
import { render, texts, act } from '../ui/__tests__/__fixtures__/rt';
import { PEBBLE_APP_ENABLED } from '../flags';
import { PebbleApp } from '../PebbleApp';
import { fakeBackground, install, uninstallAll } from '../../native/__tests__/__fixtures__/fakes';

describe('PebbleApp', () => {
  it('is on in the tester build only (this branch is never merged; on main it stays off until the v3 server ships)', () => {
    expect(PEBBLE_APP_ENABLED).toBe(true);
  });

  it('boots the v3 root over the given services: the splash, then onboarding', async () => {
    const srv = new FakeServer();
    const services = {
      set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
      moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'd'),
      player: new FakePlayer(),
    };
    const r = await render(<PebbleApp makeServices={() => services} fallback={<Text>v2</Text>} />);
    expect(texts(r.root)).toContain('נושמים פעם אחת, ואז ממשיכים');
    await act(() => new Promise((res) => setTimeout(res, 800)));
    expect(texts(r.root)).toContain('מה שמרגישים, בנגיעה אחת.');
  });

  it('without a session it shows the fallback', async () => {
    const r = await render(<PebbleApp makeServices={() => null} fallback={<Text>v2</Text>} />);
    expect(texts(r.root)).toBe('v2');
  });
  it('rebuilds over the new services when the sign-in changes, without a restart, and closes the old ones', async () => {
    const srv = new FakeServer();
    let key: string | null = null;
    const listeners = new Set<() => void>();
    const source = { key: () => key, subscribe: (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; } };
    const move = async (k: string | null) => { key = k; await act(async () => { for (const l of [...listeners]) l(); }); };
    const closed: string[] = [];
    const made: string[] = [];
    const makeServices = () => {
      if (key === null) return null;
      const mine = key;
      made.push(mine);
      return {
        set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
        moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'd'),
        player: new FakePlayer(), close: () => { closed.push(mine); },
      };
    };
    const r = await render(<PebbleApp makeServices={makeServices} fallback={<Text>v2</Text>} signedIn={source} />);
    expect(texts(r.root)).toBe('v2');
    await move('1:u');
    expect(texts(r.root)).toContain('נושמים פעם אחת, ואז ממשיכים');
    expect(made).toEqual(['1:u']);
    await move('1:u');
    expect(made).toEqual(['1:u']);
    await move(null);
    expect(texts(r.root)).toBe('v2');
    expect(closed).toEqual(['1:u']);
    await move('2:u');
    expect(made).toEqual(['1:u', '2:u']);
    expect(texts(r.root)).toContain('נושמים פעם אחת, ואז ממשיכים');
    await act(async () => { r.unmount(); });
    expect(closed).toEqual(['1:u', '2:u']);
  });

  it('RA-7: a rebuild or an unmount disposes the old store: no socket or player listener of it is left', async () => {
    const srv = new FakeServer();
    let key: string | null = '1:u';
    const listeners = new Set<() => void>();
    const source = { key: () => key, subscribe: (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; } };
    const move = async (k: string | null) => { key = k; await act(async () => { for (const l of [...listeners]) l(); }); };
    const players: FakePlayer[] = [];
    const makeServices = () => {
      if (key === null) return null;
      const player = new FakePlayer();
      players.push(player);
      return {
        set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
        moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'd'),
        player,
      };
    };
    const r = await render(<PebbleApp makeServices={makeServices} fallback={<Text>v2</Text>} signedIn={source} />);
    expect(srv.listenerCount('playlist_ready')).toBe(1);
    await move('2:u');
    expect(srv.listenerCount('playlist_ready')).toBe(1); // the new store's only
    expect(players[0].listeners()).toBe(0);
    await act(async () => { r.unmount(); });
    expect(srv.listenerCount('playlist_ready')).toBe(0);
    expect(players[1].listeners()).toBe(0);
  });

  it('MB-401: the set service lives with the store: named channels at the mount, one hold on set_playing, all let go at the end', async () => {
    (Platform as { OS: string }).OS = 'android';
    const bg = fakeBackground();
    install('KokonadaBackground', bg.mod);
    try {
      const srv = new FakeServer();
      const set = new SetClient(srv.socket);
      const own = set.playing;
      const services = {
        set, plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
        moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'd'),
        player: new FakePlayer(),
      };
      const r = await render(<PebbleApp makeServices={() => services} fallback={<Text>v2</Text>} />);
      expect(set.playing).not.toBe(own); // it reads the offer token from the ack
      expect(Object.keys(bg.s.channelNames).sort()).toEqual(['bg_tuning', 'reminder', 'request_done', 'set_ready']);
      expect(DeviceEventEmitter.listenerCount('offerShown')).toBe(1); // mounted once: a second one would answer twice
      await act(async () => { r.unmount(); });
      expect(DeviceEventEmitter.listenerCount('offerShown')).toBe(0);
      expect(set.playing).toBe(own);
      expect(bg.mod.stopSetService).toHaveBeenCalled();
    } finally { uninstallAll(); (Platform as { OS: string }).OS = 'ios'; }
  });
});
