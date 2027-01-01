// The prototype's own day as a real app store over the in-memory fakes the tests use: nothing here can reach the network,
// the phone's store, Spotify, Health Connect, a strap or a signed-in account. A state of the table starts from this world.
import type React from 'react';
import { accountHarness, FakeLocal } from '../../../src/state/v3/__tests__/__fixtures__/accountHarness';
import { FakeDevice } from '../../../src/state/v3/__tests__/__fixtures__/fakeDevice';
import { FakeServer, type FakeOptions } from '../../../src/state/v3/__tests__/__fixtures__/fakeServer';
import type { AppState, AppStore } from '../../../src/state/v3/appStore';
import type { BodyState, Lang, LearnedFacet, PlanSnapshot, Tap } from '../../../src/net/wire';
import { wordsKey } from '../../../src/storage/wordsStore';

export const TRACKS = [
  ['Slow Water', 'Mira Lund', 214], ['Night Glass', 'Oren Sol', 198], ['Low Tide Letters', 'Kai Ardent', 241],
  ['Quiet Engine', 'Halden', 187], ['Undertow', 'Sela North', 226],
] as const;
/** The prototype's clock on the playing screen: 1:12 of the song. */
const POSITION_MS = 72_000;
const DAY = 86_400_000;
export const RESTING_BPM = 57;
export const LIVE_BPM = 62;
export const ONE_TAP: Tap[] = [{ x: 0.35, y: -0.6 }];
export const SET_TAPS: Tap[] = [{ x: 0.5, y: -0.55 }, { x: 0.35, y: -0.7 }];
export const MOMENT = 'today-1240';

/** The fakes' server, with the prototype's songs, and requests that can wait for ever or fail (a skeleton, an error). */
export class WalkServer extends FakeServer {
  holds: string[] = [];
  fails: string[] = [];
  constructor(opts: FakeOptions) {
    super(opts);
    const real = this.http.request;
    this.http = {
      request: ((method: Parameters<typeof real>[0], path: string, body?: unknown, headers?: Record<string, string>) => {
        const is = (p: string) => `${method} ${path}`.startsWith(p);
        if (this.holds.some(is)) return new Promise(() => undefined);
        if (this.fails.some(is)) return Promise.resolve({ ok: false, status: 500, code: 'INTERNAL', error: 'INTERNAL' });
        return real(method, path, body, headers);
      }) as typeof real,
    };
  }
  push(event: Parameters<FakeServer['push']>[0], payload: any) {
    if (event !== 'playlist_ready') { super.push(event, payload); return; }
    super.push(event, { ...payload, tracks: payload.tracks.map((t: object, i: number) => ({ ...t, title: TRACKS[i][0], artist: TRACKS[i][1] })) });
  }
}

const plan = (lang: Lang): PlanSnapshot => ({
  v: 1, setLenMin: 40, dir: 'auto', variety: 'middle', line: { start: 0.4, end: 0.4, shape: 'auto' }, styles: [], excludeStyles: [], noLearn: false, fitAskDrawn: true, lang,
});
const at = (daysAgo: number, h: number, m: number) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d; };

function momentsOf(lang: Lang): WalkServer['moments'] {
  const set = (momentId: string, when: Date, taps: Array<[number, number]>, more: object = {}) => ({
    momentId, kind: 'set' as const, createdAt: when.toISOString(), endedAt: new Date(when.getTime() + 40 * 60_000).toISOString(),
    taps: taps.map(([x, y]) => ({ x, y })), contextKey: null, plan: plan(lang), answers: { fit: null, reasons: [], howNow: null },
    trail: [], tracks: null, tracksExpired: false, learnRows: 1, ...more,
  });
  return [
    set(MOMENT, at(0, 12, 40), [[0.5, -0.6], [0.2, -0.7]], { contextKey: 'walking', tracks: [{ id: 't1' }, { id: 't2' }, { id: 't3' }] }),
    set('today-0912', at(0, 9, 12), [[0.4, 0.3]], { contextKey: 'commuting', answers: { fit: 'yes', reasons: [], howNow: null } }),
    set('yesterday-1805', at(1, 18, 5), []),
    set('yesterday-0730', at(1, 7, 30), [[0.6, 0.7], [-0.3, 0.75], [0.75, 0.4]], {
      contextKey: 'running', answers: { fit: 'partial', reasons: ['too_soft'], howNow: null },
      trail: [{ src: 'user', kind: 'steer', d: 1, bodyState: null, at: at(1, 7, 41).toISOString(), atTrack: 3 }],
    }),
    set('sunday-2310', at(4, 23, 10), [[-0.6, -0.4], [-0.2, -0.75]], { contextKey: 'resting' }),
  ];
}

/** The prototype's four rows, in its order. */
const LEARNED: LearnedFacet[] = [
  { facetKey: 'l1', copyKey: 'learned.tap.pos_low.tempo.softer', fromMoments: 6, fromAnswers: 0, fromHeart: false },
  { facetKey: 'l2', copyKey: 'learned.ctx.walking.tempo.steadier', fromMoments: 4, fromAnswers: 0, fromHeart: false },
  { facetKey: 'l3', copyKey: 'learned.time.evening.energy.softer', fromMoments: 0, fromAnswers: 5, fromHeart: false },
  { facetKey: 'l4', copyKey: 'learned.after.too_lively.start.softer', fromMoments: 0, fromAnswers: 2, fromHeart: false },
];
const WORDS = { he: 'הליכה ארוכה באמצע יום עמוס.', en: 'A long walk in the middle of a busy day.' };

export type WorldOptions = {
  lang?: Lang;
  /** Who is signed in; false: nobody. */ account?: 'google' | 'email' | false;
  /** The account signed in on this phone less than a day ago. */ newPhone?: boolean;
  /** The health consent is given, a strap is on and Health Connect is allowed. */ health?: boolean;
  spotify?: FakeDevice['sp']['status'];
  body?: BodyState;
  /** What the fakes hold before the app starts. */ before?: (w: { srv: WalkServer; device: FakeDevice; local: FakeLocal }) => void;
};

export type World = {
  store: AppStore; srv: WalkServer; device: FakeDevice; player: Awaited<ReturnType<typeof accountHarness>>['player'];
  account: Awaited<ReturnType<typeof accountHarness>>['account']; lock: Awaited<ReturnType<typeof accountHarness>>['lock'];
  s(): AppState;
  patch(p: Partial<AppState>): void;
  /** Lets every answer that is on its way arrive. */ settle(): Promise<void>;
  /** The strap says a heart rate, now. */ beat(): void;
  /** Drawn in place of the app's root (the crash screen, which stands without the app). */ instead?: React.ReactElement;
  dispose(): void;
};

export const settle = async (n = 6): Promise<void> => { for (let i = 0; i < n; i += 1) await new Promise<void>((r) => { setTimeout(r, 0); }); };

export async function makeWorld({ lang = 'he', account: kind = 'google', newPhone = false, health = true, spotify = 'connected', body = 'active', before }: WorldOptions = {}): Promise<World> {
  const srv = new WalkServer({ variety: 'middle', fitAskDrawn: true, hrOffers: true });
  srv.moments = momentsOf(lang);
  srv.titles = new Map(TRACKS.map(([title, artist], i) => [`t${i + 1}`, { title, artists: [artist] }]));
  srv.learned = { facets: LEARNED, resetAt: null };
  const iso = () => new Date().toISOString();
  if (health) {
    srv.consent.grantId = 'g0';
    srv.pulse = { body: { bodyState: body, estimate: true, source: 'ble_strap', sampleAt: iso() }, restingHr: { bpm: RESTING_BPM, source: 'health_connect', at: iso() } };
  }
  const device = new FakeDevice();
  device.sp.status = spotify;
  device.sp.installed = true;
  device.ntf.enabled = true;
  if (health) { device.hc.granted = 'all'; device.strapNow = { name: 'HRM-Pro' }; }
  const local = new FakeLocal();
  if (kind) local.setItem(wordsKey('u1'), JSON.stringify([{ id: MOMENT, at: Date.now() - DAY / 2, w: WORDS[lang] }]));
  before?.({ srv, device, local });

  const h = await accountHarness({ boot: false, emailAccounts: true, srv, local, device, systemLang: lang });
  Object.defineProperty(h.account, 'clock', { get: () => Date.now() });
  h.lock.can = 'ok';
  if (kind) {
    h.signIn({
      id: 'u1', kind, email: 'daniel@example.com', name: lang === 'he' ? 'דניאל' : 'Daniel',
      newPhoneUntil: newPhone ? new Date(Date.now() + DAY).toISOString() : null,
    });
  }
  const s = () => h.store.getState();
  const patch = (p: Partial<AppState>) => { h.store.setState(p); };
  s().setLang(lang);
  await s().boot();
  await settle();
  const beat = () => { if (health && s().grantId) h.live.read(LIVE_BPM); };
  beat();
  patch({ firstRun: false, coachDone: true, taps: ONE_TAP, bodyState: health ? body : null, screen: 'session', sheet: null, toast: null });
  return { store: h.store, srv, device, player: h.player, account: h.account, lock: h.lock, s, patch, settle: () => settle(), beat, dispose: () => s().dispose() };
}

/** The set of the prototype's playing screen, started by the store's own way: the board, the build, Spotify, the playing screen. */
export async function toPlaying(w: World, taps: Tap[] = SET_TAPS): Promise<void> {
  const [, , sec] = TRACKS[0];
  w.player.clock = { positionMs: POSITION_MS, durationMs: sec * 1000 };
  w.patch({ taps });
  await w.s().makeSet();
  await w.settle();
  if (w.s().set.phase !== 'playing') throw new Error(`the set did not start: ${w.s().set.phase} ${w.s().set.failure ?? ''}`);
  w.patch({ screen: 'playing', sheet: null, toast: null, player: { ...w.s().player, msToTrackEnd: sec * 1000 - POSITION_MS } });
}
