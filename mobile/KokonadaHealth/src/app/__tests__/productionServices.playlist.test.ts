// MB-661: with the switch on, the production player asks App Remote for the set's playlist by a place in it, and shuffle and
// repeat are off by the time it plays, then as they were after it (MB-755). Spotify here holds its own shuffle and repeat and refuses a change now and then.
const mockPhone = { shuffle: true, repeat: 2, stubborn: false, asked: [] as string[], linked: true, canLink: true, closes: 0, gate: null as null | Promise<void>, atClose: null as null | [boolean, number] };
const mockListeners = new Set<(s: { trackUri: string | null; isPaused: boolean }) => void>();
const mockPlays = (uri: string) => setTimeout(() => mockListeners.forEach((cb) => cb({ trackUri: uri, isPaused: false })), 0);
jest.mock('../../auth/session', () => ({
  authSession: { getAccessToken: () => 'tok', getSessionUid: () => 'u1', refresh: async () => 'tok', hasSession: () => true, refreshHold: () => null, sessionEpoch: () => 1 },
}));
jest.mock('../../net/socketFactory', () => ({ createV3Socket: () => ({ on: jest.fn(), off: jest.fn(), emit: jest.fn(), emitWithAck: jest.fn(), connect: jest.fn(), disconnect: jest.fn() }) }));
jest.mock('../../net/apiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn(), delete: jest.fn(), send: async () => ({ ok: true, data: {} }) } }));
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: {
    configure: () => undefined,
    isSpotifyInstalled: async () => true,
    isConnected: async () => mockPhone.linked,
    connect: async () => { if (mockPhone.gate) await mockPhone.gate; if (!mockPhone.canLink) throw new Error('no answer'); mockPhone.linked = true; },
    disconnect: async () => { mockPhone.closes += 1; mockPhone.linked = false; mockPhone.atClose = [mockPhone.shuffle, mockPhone.repeat]; },
    playUri: async (u: string) => { mockPhone.asked.push(u); mockPlays(u); },
    skipToIndex: async (context: string, i: number) => { mockPhone.asked.push(`${context}#${i}`); mockPlays(['spotify:track:a', 'spotify:track:b'][i]); },
    setShuffle: async (on: boolean) => { if (mockPhone.stubborn) throw new Error('refused'); mockPhone.shuffle = on; },
    setRepeat: async (mode: number) => { if (mockPhone.stubborn) throw new Error('refused'); mockPhone.repeat = mode; },
    getPlayOrder: async () => ({ shuffle: mockPhone.shuffle, repeat: mockPhone.repeat }),
    getPlayerState: async () => ({ trackUri: null, isPaused: true }),
    pause: async () => undefined,
    resume: async () => undefined,
    onPlayerStateChanged: (cb: (s: { trackUri: string | null; isPaused: boolean }) => void) => { mockListeners.add(cb); return () => { mockListeners.delete(cb); }; },
  },
}));

import { AppState } from 'react-native';
import { labSetAsPlaylist, SET_AS_PLAYLIST } from '../flags';
import { productionServices } from '../productionServices';

const LIST = 'spotify:playlist:mine';
const open: Array<{ close: () => void; player: { dispose?: () => void } }> = [];
beforeEach(() => { labSetAsPlaylist(true); jest.spyOn(console, 'log').mockImplementation(() => undefined); Object.assign(mockPhone, { shuffle: true, repeat: 2, stubborn: false, asked: [], linked: true, canLink: true, closes: 0, gate: null, atClose: null }); });
afterEach(() => { labSetAsPlaylist(null); open.splice(0).forEach((s) => { s.player.dispose?.(); s.close(); }); jest.restoreAllMocks(); });
const services = () => { const s = productionServices()!; open.push(s as never); return s; };

it('the playlist is asked for by its first place, in its own order', async () => {
  expect(await services().player.play(['spotify:track:a', 'spotify:track:b'], { contextUri: LIST })).toBe(true);
  expect(mockPhone.asked).toEqual([`${LIST}#0`]);
  expect([mockPhone.shuffle, mockPhone.repeat]).toEqual([false, 0]);
});

it.each([[true, 'as its playlist'], [false, 'song by song']])('MB-755: %s, a set %s: after it, however it ends, shuffle and repeat are as they were', async (asList) => {
  labSetAsPlaylist(asList);
  const turn = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0)); };
  const { player } = services();
  for (const end of [() => player.stop(), async () => { await player.next(); await player.next(); }, async () => player.dispose?.()]) {
    expect(await player.play(['spotify:track:a', 'spotify:track:b'], { contextUri: LIST })).toBe(true);
    await turn();
    expect([mockPhone.shuffle, mockPhone.repeat]).toEqual([false, 0]);
    await end();
    await turn();
    expect([mockPhone.shuffle, mockPhone.repeat]).toEqual([true, 2]);
    expect([mockPhone.linked, mockPhone.atClose]).toEqual([false, [true, 2]]); // MB-889: closed, and only then
    mockPhone.atClose = null;
  }
});

it('a Spotify that keeps its shuffle still plays the set', async () => {
  mockPhone.stubborn = true;
  expect(await services().player.play(['spotify:track:a', 'spotify:track:b'], { contextUri: LIST })).toBe(true);
  expect(mockPhone.asked).toEqual([`${LIST}#0`]);
});

it('without the lab\'s choice the switch decides: off, the same set is played song by song', async () => {
  labSetAsPlaylist(null);
  expect(SET_AS_PLAYLIST).toBe(false);
  expect(await services().player.play(['spotify:track:a', 'spotify:track:b'], { contextUri: LIST })).toBe(true);
  expect(mockPhone.asked).toEqual(['spotify:track:a']);
});

it('MB-896: opened after a set whose link was lost: shuffle and repeat are given back, and the link that took is closed', async () => {
  const turn = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0)); };
  let back: (st: string) => void = () => undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (st: string) => void) => { back = cb; return { remove: () => undefined }; }) as never);
  const { player } = services();
  expect(await player.play(['spotify:track:a', 'spotify:track:b'], { contextUri: LIST })).toBe(true);
  await turn();
  mockPhone.linked = false; mockPhone.canLink = false;
  await player.stop().catch(() => undefined);
  await turn();
  expect([mockPhone.shuffle, mockPhone.repeat]).toEqual([false, 0]);
  mockPhone.canLink = true; mockPhone.atClose = null;
  back('active');
  await turn();
  expect([mockPhone.shuffle, mockPhone.repeat, mockPhone.linked, mockPhone.atClose]).toEqual([true, 2, false, [true, 2]]);
});

it.each([false, true])('MB-1001: the account is left while the link opens to give shuffle and repeat back; the next one\'s set has begun: %s', async (begun) => {
  const turn = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0)); };
  let back: (st: string) => void = () => undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (st: string) => void) => { back = cb; return { remove: () => undefined }; }) as never);
  const { player } = services();
  await player.play(['spotify:track:a', 'spotify:track:b'], { contextUri: LIST });
  await turn();
  mockPhone.linked = false; mockPhone.canLink = false;
  await player.stop().catch(() => undefined);
  await turn();
  let go: () => void = () => undefined;
  mockPhone.canLink = true; mockPhone.closes = 0;
  mockPhone.gate = new Promise<void>((r) => { go = r; });
  back('active');
  await turn();
  player.dispose?.();
  const next = begun ? services().player.play(['spotify:track:b'], { contextUri: null }) : null;
  go();
  await turn();
  expect([await next, mockPhone.linked, mockPhone.closes]).toEqual(begun ? [true, true, 0] : [null, false, 1]);
});
