// The table of the parity walk: for every row of stateTable.json (what the picture is, how the prototype shows it), how this app
// gets there. The rows are data, so the driver on the PC reads the same file; this module is the app's half, and
// __tests__/states.test.tsx holds the two to the same keys and mounts every one of them.
import React from 'react';
import type { AppState, Screen, Sheet } from '../../../src/state/v3/appStore';
import type { BodyState, Lang, Tap } from '../../../src/net/wire';
import type { StrKey } from '../../../src/i18n/v3/t';
import { CrashScreen } from '../../../src/pages/P13/v3/CrashScreen';
import table from './stateTable.json';
import { MOMENT, SET_TAPS, makeWorld, toPlaying, type World, type WorldOptions } from './world';

export type Theme = 'night' | 'day';
export type StateRow = {
  id: string;
  /** The words that must be on the screen: a string's key, or keys with "|" between them where the line changes with time. */ text: string[];
  /** Presses that finish the state: a testID, or "@key" for the button that says that string. */ press?: string[];
  /** Also taken with large text and with reduced motion. */ extra?: boolean;
  note?: string;
  proto: { scr: string; over: object; panel?: string[]; js?: string[]; toast?: string; settle?: number };
};
export type MotionRow = { id: string; kind: 'screen' | 'sheet' | 'press'; from: string; to?: string; press?: string; proto?: string; what: string };
export const STATES = table.states as StateRow[];
export const MOTIONS = table.motions as MotionRow[];

type Def = { world?: WorldOptions; show(w: World, look: { theme: Theme; lang: Lang }): void | Promise<void> };

const NO_BODY: WorldOptions = { health: false };
const NO_SPOTIFY: WorldOptions = { spotify: 'not_connected' };
const NOTHING: WorldOptions = { health: false, spotify: 'not_connected' };
const EMAIL: WorldOptions = { account: 'email' };
const OUT: WorldOptions = { account: false, health: false, spotify: 'not_connected' };
const HOUR = 3_600_000;

const patch = (p: Partial<AppState>, world?: WorldOptions): Def => ({ world, show: (w) => w.patch(p) });
/** A screen reached the store's way, with what it loads on the way. */
const go = (screen: Screen, world?: WorldOptions, more: Partial<AppState> = {}): Def => ({ world, show: async (w) => { w.s().go(screen); await w.settle(); w.patch(more); } });
/** A sheet over a screen. */
const over = (screen: Screen, sheet: Sheet, world?: WorldOptions, more: Partial<AppState> = {}): Def => ({ world, show: async (w) => { w.s().go(screen); await w.settle(); w.patch({ ...more, sheet }); } });
const device = (w: World, p: Partial<AppState['device']>) => w.patch({ device: { ...w.s().device, ...p } });
const playing = (then?: (w: World) => void | Promise<void>): Def => ({ show: async (w) => { await toPlaying(w); await then?.(w); } });
const issue = (playIssue: AppState['playIssue'], extKind: AppState['extKind'] = null) => playing((w) => w.patch({ playIssue, extKind }));
const failed = (failure: NonNullable<AppState['set']['failure']>): Def => ({ show: (w) => w.patch({ screen: 'genesis', set: { ...w.s().set, phase: 'failed', failure } }) });
/** The set is being built, and the server has not answered yet. */
const building = (slow = false): Def => ({
  show: async (w) => {
    w.srv.dropResult = true;
    w.patch({ taps: [{ x: 0.5, y: -0.55 }] });
    await w.s().makeSet();
    await w.settle();
    if (!slow) return;
    // The step to the second line, about a second in, takes "slow" off again: it is made here, before.
    w.patch({ set: { ...w.s().set, buildCode: 'TAKEN' } });
    w.patch({ genSlow: true });
  },
});
const offer = (dir: 'softer' | 'livelier', isLast: boolean) => playing((w) => {
  w.patch({ set: { ...w.s().set, offer: { offerId: 'o1', kind: 'mid', dir, isLast, shown: true }, offersShown: isLast ? 2 : 1 } });
});
const ended = (then?: (w: World) => void | Promise<void>, noLearn = false) => playing(async (w) => {
  await w.s().endSet('user_stopped');
  await w.settle();
  const { set } = w.s();
  w.patch({ toast: null, set: noLearn && set.end ? { ...set, end: { ...set.end, noLearn: true, fitAsk: false } } : set });
  await then?.(w);
});
const answered = (fit: 'yes' | 'partial') => ended(async (w) => { await w.s().answerFit(fit); await w.settle(); w.patch({ toast: null }); });
const body = (word: BodyState): Def => go('body', { body: word }, { taps: [] });
/** The last reading came from Health Connect, this long ago. */
const lastReading = (hours: number): Def => ({
  world: { before: ({ device: d }) => { d.strapNow = null; } },
  show: async (w) => {
    const at = Date.now() - hours * HOUR;
    w.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'health_connect', sampleAt: new Date(at).toISOString() }, restingHr: w.srv.pulse.restingHr };
    w.s().go('body');
    await w.settle();
    w.patch({ taps: [], liveHr: { bpm: 62, at, source: 'health_connect' } });
  },
});
const archive = (before?: WorldOptions['before'], more: Partial<AppState> = {}): Def => ({
  world: { before }, show: async (w) => { await w.s().loadMoments(); w.patch({ screen: 'archive', ...more }); },
});
const moment = (sheet: Sheet): Def => ({ show: async (w) => { await w.s().loadMoments(); w.patch({ screen: 'archive' }); await w.s().openMoment(MOMENT); await w.settle(); w.patch({ sheet }); } });
const PENDING: AppState['pendingMoments'] = [{ clientId: 'p1', taps: [{ x: 0.35, y: -0.6 }], contextKey: null }];
const doc = (id: AppState['doc']['id']): Def => ({ show: (w) => w.s().openDoc(id) });
const receipt = (steer: boolean) => playing(async (w) => {
  if (steer) await w.s().steer(-1);
  const id = w.s().set.momentId;
  if (!id) throw new Error('the set has no moment');
  // The dashed line belongs to a press that changed the songs: the server says so on the row, and only then (BE-889).
  if (steer) w.srv.moments.find((m) => m.momentId === id)!.trail.forEach((r) => { r.changed = true; });
  await w.s().openReceipt(id, 'playing');
  await w.settle();
  w.patch({ toast: null });
});
/** A toast lives as long as its words: said when the state is shown, over the state it belongs to. */
const toast = (key: StrKey, under: Def): Def => ({ world: under.world, show: async (w, look) => { await under.show(w, look); await w.settle(); w.s().showToast(key); } });
const email = (entry: Parameters<AppState['openEmail']>[0]): Def => ({ world: OUT, show: (w) => w.s().openEmail(entry) });
const coach = (taps: Tap[], coachAck: number) => patch({ firstRun: true, coachDone: false, coachAck, taps }, NO_BODY);
const T1: Tap[] = [{ x: 0.35, y: -0.6 }];

export const SHOW: Record<string, Def> = {
  splash: { show: (w) => { w.srv.holds.push(''); w.patch({ screen: 'splash', ready: false }); } }, // nothing answers, so the start never ends
  'onb-1': patch({ screen: 'onb', onbStep: 0 }, OUT),
  'onb-2': patch({ screen: 'onb', onbStep: 1 }, OUT),
  'onb-3': patch({ screen: 'onb', onbStep: 2 }, OUT),
  age: patch({ screen: 'age' }, OUT),
  'age-signed-out': patch({ screen: 'age', endNote: { kind: 'out' } }, OUT),
  'age-offline': patch({ screen: 'age', online: false }, OUT),
  blocked: patch({ screen: 'blocked' }, OUT),
  signin: patch({ screen: 'signin' }, OUT),
  'email-login': email({ mode: 'login' }),
  'email-signup': email({ mode: 'signup' }),
  'email-code': { world: OUT, show: async (w) => { await w.s().emailSignup('daniel@example.com', 'a long quiet walk'); w.s().openEmail({ mode: 'signup', step: 'code', lockEmail: 'daniel@example.com' }); } },
  'email-reset': email({ mode: 'reset' }),
  hcentry: patch({ screen: 'hcentry' }, OUT),

  'session-empty': patch({ taps: [] }, NO_BODY),
  'session-body': patch({ taps: [] }),
  'session-1': patch({ screen: 'session' }),
  'session-3': patch({ taps: [...SET_TAPS, { x: -0.4, y: 0.5 }] }),
  'session-coach-1': coach([], 0),
  'session-coach-2': coach(T1, 0),
  'session-coach-3': coach(T1, 2),
  'session-offline': patch({ online: false }),
  'session-serverdown': patch({ serverDown: true }),
  'session-mini': playing((w) => w.patch({ screen: 'session' })),
  'session-after': ended((w) => w.s().startAfter()),
  'session-nospotify': patch({}, NO_SPOTIFY),
  'session-spotify-expired': patch({}, { spotify: 'expired' }),
  'session-strap-search': { show: (w) => device(w, { strap: { name: 'HRM-Pro', state: 'searching' } }) },
  'session-hc-gone': { world: { before: ({ device: d }) => { d.strapNow = null; } }, show: (w) => { w.patch({ liveHr: null, pulse: { state: 'ready', data: null } }); device(w, { hcLost: true, hcGrant: 'none' }); } },
  'session-nospace': { world: NO_SPOTIFY, show: (w) => { w.patch({ saveBlocked: true }); w.s().showToast('save.noSpace'); } },

  genesis: building(),
  'genesis-slow': building(true),
  'genesis-ready': playing((w) => w.patch({ screen: 'genesis', genReady: true, set: { ...w.s().set, phase: 'ready' } })),
  'genesis-failed': failed('server'),
  'genesis-offline': failed('offline'),
  'genesis-busy': failed('busy'),
  'genesis-timeout': failed('timeout'),

  playing: playing(),
  'playing-paused': playing(async (w) => { const left = w.s().player.msToTrackEnd; await w.s().pause(); w.patch({ player: { ...w.s().player, msToTrackEnd: left } }); }),
  'playing-buffer': issue('buffer'),
  'playing-fail': issue('fail'),
  'playing-ext': issue('ext', 'out'),
  'playing-ext-long': ended((w) => w.patch({ playIssue: 'ext', extKind: 'long' })),
  'playing-source': issue('source'),
  'playing-offline': playing((w) => w.patch({ online: false })),
  'playing-serverdown': playing((w) => w.patch({ serverDown: true })),
  'playing-steered': playing(async (w) => { await w.s().steer(-1); w.patch({ toast: null }); }),
  'playing-offer': offer('softer', false),
  'playing-offer-last': offer('livelier', true),
  'playing-end': ended(),
  'playing-end-why': answered('partial'),
  'playing-end-thanks': answered('yes'),
  'playing-end-nolearn': ended(undefined, true),
  receipt: receipt(false),
  'receipt-steered': receipt(true),

  archive: archive(),
  'archive-week': archive(),
  'archive-few': archive(({ srv }) => { srv.moments = srv.moments.slice(0, 2); }),
  'archive-loading': { show: (w) => { w.srv.holds.push('GET /api/moments?'); w.patch({ screen: 'archive', moments: { state: 'loading', items: [] } }); } },
  'archive-empty': archive(({ srv }) => { srv.moments = []; }),
  'archive-error': archive(({ srv }) => { srv.fails.push('GET /api/moments?'); }),
  'archive-offline': archive(undefined, { online: false, pendingMoments: PENDING }),

  'body-quiet': body('quiet'), 'body-active': body('active'), 'body-slowed': body('slowed'), 'body-brisk': body('brisk'), 'body-steady': body('steady'),
  'body-hours': lastReading(3),
  'body-old': lastReading(30),
  'body-none': go('body', NO_BODY),
  'body-loading': { show: async (w) => { w.srv.holds.push('GET /api/pulse'); w.patch({ screen: 'body', pulse: { state: 'loading', data: null }, liveHr: null }); } },
  'body-hc-gone': { world: { before: ({ device: d }) => { d.strapNow = null; } }, show: async (w) => { w.s().go('body'); await w.settle(); w.patch({ liveHr: null, pulse: { state: 'ready', data: null } }); device(w, { hcLost: true, hcGrant: 'none' }); } },

  you: go('you'),
  'you-email': go('you', EMAIL),
  'you-nothing': go('you', NOTHING),
  connect: go('connect'),
  'connect-none': go('connect', NOTHING),
  'connect-why': go('connect', NO_BODY),
  'connect-hc-denied': { world: { health: false, before: ({ srv }) => { srv.consent.grantId = 'g0'; } }, show: async (w) => { w.s().go('connect'); await w.settle(); device(w, { hcDenied: true, hcDenials: 1 }); } },
  'connect-hc-missing': go('connect', { health: false, before: ({ device: d }) => { d.hc.availability = 'notInstalled'; } }),
  'connect-spotify-expired': go('connect', { spotify: 'expired' }),
  consent: { world: NO_BODY, show: (w) => w.s().openConsent('connect') },
  'consent-updated': { world: { health: false, before: ({ srv }) => { srv.consent = { grantId: 'g0', stale: true }; } }, show: (w) => w.s().openConsent('session') },
  'consent-withdraw': { show: (w) => w.s().openConsent('vault') },
  music: go('music'),
  'music-offline': go('music', undefined, { online: false }),
  notif: go('notif'),
  'notif-blocked': { show: async (w) => { w.s().go('notif'); await w.settle(); device(w, { notif: { enabled: false, channelBlocked: false, denied: true } }); } },
  learned: go('learned'),
  'learned-empty': go('learned', { before: ({ srv }) => { srv.learned = { facets: [], resetAt: null }; } }),
  'learned-reset': go('learned'),
  vault: go('vault'),
  'vault-age-withdraw': go('vault'),
  'vault-held': { world: NO_BODY, show: (w) => { w.s().go('vault'); w.s().setWdHeld(HELD()); } },
  about: go('about'),
  'doc-privacy': doc('privacy'), 'doc-terms': doc('terms'), 'doc-licenses': doc('licenses'), 'doc-a11y': doc('a11y'), 'doc-what': doc('what'),
  'lock-preview': playing((w) => w.s().go('lock')),

  applock: { show: (w) => w.patch({ locked: true, screen: 'applock', appLock: { ...w.s().appLock, on: true } }) },
  delpend: { world: NOTHING, show: (w) => w.patch({ screen: 'delpend', deletion: { phase: 'sent', receipt: 'r1', since: new Date().toISOString(), tries: 0, check: 'idle' } }) },
  'remote-deleted': patch({ screen: 'remote', remote: { kind: 'deleted' }, remoteAccountKind: 'google' }, OUT),
  'remote-out': patch({ screen: 'remote', remote: { kind: 'signed_out' }, remoteAccountKind: 'google' }, OUT),
  'remote-other': patch({ screen: 'remote', remote: { kind: 'other_phone' }, remoteAccountKind: 'google' }, OUT),
  termsno: patch({ screen: 'termsno' }),
  // An empty board under it: a board with a point has its own primary button, and the two together throw in the debug app (UI-910).
  update: patch({ taps: [], update: { need: '1.2.0', have: '1.0.0' } }),
  down: patch({ startDown: 'down' }),
  crash: { show: (w, { theme, lang }) => { w.instead = React.createElement(CrashScreen, { theme, lang, code: 'K-7F3A', onReopen: () => undefined }); } },

  'sheet-context': over('session', { kind: 'context' }),
  'sheet-setplan': over('session', { kind: 'setplan' }),
  'sheet-pick': over('session', { kind: 'pick' }),
  'sheet-genres': over('music', { kind: 'genres' }),
  'sheet-expired': over('session', { kind: 'expired' }),
  'sheet-remotewd': over('session', { kind: 'remotewd' }, NO_BODY),
  'sheet-termschg': over('session', { kind: 'termschg' }),
  'sheet-polchg': over('session', { kind: 'polchg' }),
  'sheet-upnext': playing((w) => w.patch({ sheet: { kind: 'upnext' } })),
  'sheet-trackfull': playing((w) => w.patch({ sheet: { kind: 'trackfull' } })),
  'sheet-aireport': { show: async (w, look) => { await receipt(false).show(w, look); w.patch({ sheet: { kind: 'aireport', momentId: w.s().set.momentId ?? '', sentenceKey: 'rcpt.head.stay', sentence: look.lang === 'he' ? 'הסט מתחיל במקום שסימנת ונשאר קרוב אליו.' : 'The set starts where you marked and stays near it.' } }); } },
  'sheet-spotify': over('connect', { kind: 'spotify' }, NO_SPOTIFY),
  'sheet-spotify-waiting': { world: NO_SPOTIFY, show: async (w) => { w.device.holdSpotify = true; w.s().go('connect'); await w.settle(); w.s().spotifyOpen(); void w.s().spotifyGo(); await w.settle(); } },
  'sheet-nopremium': over('connect', { kind: 'nopremium' }, NO_SPOTIFY),
  'sheet-spnotlisted': over('connect', { kind: 'spnotlisted' }, NO_SPOTIFY),
  'sheet-spreconn': over('connect', { kind: 'spreconn' }, NO_SPOTIFY),
  'sheet-spotoff': over('connect', { kind: 'spotoff' }),
  'sheet-os': over('connect', { kind: 'os' }, NO_BODY),
  'sheet-hcdisc': over('connect', { kind: 'hcdisc' }),
  'sheet-blepick': over('connect', { kind: 'blepick' }, NO_BODY),
  'sheet-bleloc': over('connect', { kind: 'bleloc' }, NO_BODY),
  'sheet-moment': moment({ kind: 'moment', momentId: MOMENT }),
  'sheet-moment-delete': moment({ kind: 'moment', momentId: MOMENT }),
  'sheet-pmoment': archive(undefined, { online: false, pendingMoments: PENDING, sheet: { kind: 'pmoment', clientId: 'p1' } }),
  'sheet-share': moment({ kind: 'share', momentId: MOMENT }),
  'sheet-ntfask': over('notif', { kind: 'ntfask', after: 'remind' }),
  'sheet-ntfsys': over('notif', { kind: 'ntfsys', after: 'remind' }),
  'sheet-bgintro': over('music', { kind: 'bgintro' }),
  'sheet-lang': over('you', { kind: 'lang' }),
  'sheet-logout': over('you', { kind: 'logout' }),
  'sheet-del': over('vault', { kind: 'del' }),
  'sheet-wdheldel': { show: async (w) => { w.s().go('vault'); w.s().setWdHeld(HELD()); await w.settle(); w.patch({ sheet: { kind: 'wdheldel' } }); } },
  'sheet-exp': over('vault', { kind: 'exp' }),
  'sheet-exp-ready': over('vault', { kind: 'exp' }, undefined, { exportView: { phase: 'ready', handle: 'h1', sizeLabel: '[גודל]' } }),
  'sheet-expauth': over('vault', { kind: 'expauth', then: 'export' }),
  'sheet-stepup': over('vault', { kind: 'stepup', back: null }, { newPhone: true }, { stepUp: { action: 'export', sent: true, sendErr: null, err: null, busy: false } }),
  'sheet-pwchg': over('you', { kind: 'pwchg' }, EMAIL),
  'sheet-emchg': over('you', { kind: 'emchg' }, EMAIL),
  'sheet-bio': over('vault', { kind: 'bio', for: 'exp' }),
  'sheet-notme': over('you', { kind: 'notme' }),
  'sheet-notme2': over('you', { kind: 'notme2' }),
  'sheet-lost': over('you', { kind: 'lost' }),
  'sheet-rights': over('vault', { kind: 'rights' }),
  'sheet-support': over('about', { kind: 'support' }),
  'sheet-nomail': over('about', { kind: 'nomail' }),

  'toast-board': toast('toast.savedOnline', patch({})),
  'toast-playing': toast('steer.toast.softer', playing()),
  'toast-page': toast('learned.forgotten', go('learned')),
  'toast-sheet': toast('plan.notSaved', over('session', { kind: 'setplan' })),
};

function HELD() { const now = Date.now(); return { at: new Date(now - HOUR).toISOString(), model: 'Pixel 8', deleteAt: new Date(now + 23 * HOUR).toISOString() }; }

/** The move of each filmed motion, on the world that already stands in `from`: the same root, as a finger would do it. */
export const MOVES: Record<string, (w: World) => void | Promise<void>> = {
  'enter-screen': (w) => w.s().go('music'),
  'enter-board': (w) => w.s().go('session'),
  'enter-playing': (w) => toPlaying(w),
  'enter-receipt': (w) => { const id = w.s().set.momentId; if (id) void w.s().openReceipt(id, 'playing'); },
  'enter-archive': (w) => w.s().go('archive'),
  'enter-body': (w) => w.s().go('body'),
  'sheet-rise': (w) => w.s().openSheet({ kind: 'setplan' }),
  'sheet-moment-rise': (w) => { void w.s().openMoment(MOMENT); },
  'dialog-pop': (w) => w.s().openSheet({ kind: 'del' }),
  'toast-in': (w) => w.s().showToast('learned.forgotten'),
  'genesis-swell': (w) => { w.srv.dropResult = true; void w.s().makeSet(); },
};

/** A fresh world standing in one state of the table. */
export async function worldFor(id: string, look: { theme: Theme; lang: Lang }): Promise<World> {
  const def = SHOW[id];
  if (!def) throw new Error(`no state "${id}"`);
  const w = await makeWorld({ ...def.world, lang: look.lang });
  await def.show(w, look);
  await w.settle();
  return w;
}
