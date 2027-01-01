// A stateful fake of the v3 server (docs/contracts/socket.md S-01…S-16, http.md H-01…H-25), for the phone's
// tests. It keeps real state and enforces the contract's rules — reqId idempotency, PLAN_VERSION_CONFLICT,
// one-shots consumed only by set_playing, SET_NOT_PLAYING, STEER_LIMIT, offers counted only when shown and
// at most 2 per set, first answer wins, an answer after a withdrawal refused — so a client that breaks a rule
// fails here, not on a device. Not a test file (under __fixtures__).
import type {
  ClientAcksV3, ClientToServerV3, Learned, MomentDetail, MomentSummary, NextPlan, PlanSnapshot, PulseStateV3,
  ServerToClientV3, StyleKey, Tap, Variety,
} from '../../../../net/wire';
import type { AckSocket } from '../../../../net/setClient';
import type { HttpPort, HttpResult } from '../../../../app/ports/http';

type Listener = (payload: any) => void;

export type FakeOptions = {
  failBuild?: 'GENERIC' | 'TIMEOUT' | 'NO_PROVIDER' | 'PROVIDER_DOWN' | 'RATE_LIMITED' | null; /** With PROVIDER_DOWN: the wait it names. */ retryAfterSec?: number; fitAskDrawn?: boolean; hrOffers?: boolean;
  /** A server that has "כמה גיוון" (docs/contracts H-01, H-02): the stored step. Absent = an OLDER server: GET sends no
   * `variety`, and a PUT that carries the key is refused with 400 (nextPlanRepo.js refuses an unknown key). */
  variety?: Variety;
  /** BE-717: playlist_ready tracks carry `art` (1: a Spotify cover, 2: a foreign host, 3: a data URL, 4: absent, 5: null). */
  covers?: boolean;
};

/** backend/app/services/privacy/consentState.js HEALTH_CONSENT_PURPOSE. */
const HEALTH_PURPOSE = 'health_biometric_processing';
const STEER_STEP = 0.08;
const STEER_MAX_CUM = 0.24;

const FAKE_ART: Record<number, { art?: unknown }> = {
  1: { art: 'https://i.scdn.co/image/ab67616d00001e02cover1' },
  2: { art: 'https://evil.example/cover2.jpg' },
  3: { art: 'data:image/png;base64,AAAA' },
  4: {},
  5: { art: null },
};

export class FakeServer {
  // ── server state ──
  nextPlan: NextPlan = {
    planVersion: 1,
    persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] },
    oneShot: { styles: null, noLearn: false },
  };
  sets = new Map<string, { status: 'pending' | 'playing' | 'ended'; from: 'next' | 'repeat'; plan: PlanSnapshot; reqId: number; momentId: string | null; cum: number; trackIndex: number; shown: string[]; answered: Map<string, boolean>; pendingOffer: string | null; /** The pending offer's change of the line (null: none), and the accepted offers whose change the line refused (S-11). */ pendingD: -1 | 1 | null; unapplied: Set<string>; taps: Tap[]; /** The songs' numbers in the set's order, and how often they changed (S-20). */ songs?: number[]; rev?: number }>();
  moments: Array<MomentDetail & { learnRows: number }> = [];
  learned: Learned = { facets: [], resetAt: null };
  /** `stale`: the latest grant is of an older wording, so it is not a current one (consentState.js statusOf). */
  /** `record`: H-24's additive field; left out, as by a server that does not send it yet. */
  consent: { grantId: string | null; stale?: boolean; record?: 'none' | 'granted' | 'withdrawn' } = { grantId: null };
  online = true;
  /** The general limit is spent: every HTTP call is a 429 with this Retry-After and no code (http.md). */
  limited: number | null = null;
  /** The set was planned without the grant that stands now: the flag is on and set_playing still answers no token (setEngine.js mintOfferToken). */
  noOfferToken = false;
  /** H-25 answers erasure:'pending' (a step failed; the sweep owes it). */
  erasurePending = false;
  /** The server no longer knows the grant a withdrawal names: 404 GRANT_NOT_FOUND (consentController.js withdraw). */
  withdrawGrantNotFound = false;
  /** A withdrawal answered with this status instead (a permanent 4xx, a 5xx), with its code. */
  withdrawFails: { status: number; code: string } | null = null;
  /** H-08 fails with a 500. */
  failDelete = false;
  /** H-13 (BE-843): the sentence reports kept, one per (moment, sentence), as the server keeps them; a refusal to answer with instead. */
  reports: Array<{ momentId: string; sentenceKey: string; reason: string; lang: string | null }> = [];
  reportFails: { status: number; code: string; retryAfterSec?: number } | null = null;
  /** H-04 answered with this instead. */
  noteFails: { status: number; code: string } | null = null;
  /** H-12 (BE-722): what the fake Spotify names by track id; an id it has not is answered with `title: null`. */
  titles = new Map<string, { title: string; artists: string[]; art?: unknown }>();
  /** H-12 refuses with this status and closed code (409 SPOTIFY_NOT_CONNECTED, 503 SPOTIFY_BUSY…). */
  titlesFail: { status: number; code: string } | null = null;
  /** H-12 names only this many tracks of a page and leaves the rest `title: null`, `complete: false`. */
  titlesPartial: number | null = null;
  /** The pages H-12 was asked for, by `offset`: nothing else of the request is kept. */
  titlesAsked: number[] = [];
  /** H-26: the body block and the resting heart rate; `failPulse` answers a 500. */
  pulse: PulseStateV3 = { body: { bodyState: null, estimate: true, source: null, sampleAt: null }, restingHr: null };
  failPulse = false;
  /** H-07 (the end-of-set answers) and H-11 (the learned reset) refuse with a 500. */
  failAnswers = false;
  /** H-02 answers a 500 (the plan edit is not saved). */
  failPlanPut = false;
  /** The build's result never reaches the phone (the socket dropped mid-build after the ack). */
  dropResult = false;
  /** The account has no music profile yet: a build answers LIBRARY_BUILDING and nothing is built (biometricHandler.js). */
  noProfile = false;
  /** The sets whose 15 minutes passed before set_playing (setEngine.js PENDING_SET_TTL_S). */
  private expired = new Set<string>();
  expirePending() { this.sets.forEach((s, id) => { if (s.status === 'pending') { this.sets.delete(id); this.expired.add(id); } }); }
  /** The server's own clock (ms); null: it has none, and an end takes the time it was given. */
  clock: (() => number) | null = null;
  /** When each set's moment began and its last boundary came, on that clock. */
  private since = new Map<string, number>();
  /** setEngine.js endTimeOf: a phone's time counts only between the set's start, or its last boundary, and the server's clock. */
  private endTimeOf(setId: string, at?: string): string {
    if (!this.clock) return at ?? new Date(0).toISOString();
    const now = this.clock();
    const given = at === undefined ? NaN : Date.parse(at);
    return new Date(given >= (this.since.get(setId) ?? 0) && given <= now ? given : now).toISOString();
  }
  /** How many sets were built (each one costs provider requests). */
  builds = 0;
  /** BE-807: the playlist_ready of each built set, sent again to a repeated set_start while the set is pending. */
  private readyHeld = new Map<string, unknown>();
  failLearnedReset = false;
  /** H-10 refuses with a 500. */
  failForget = false;
  /** set_end refuses with this code, as setEngine.end can: SET_NOT_PLAYING once the set stopped and its replay
   * window is over, RATE_LIMITED, SERVER_ERROR (RA-31). */
  endRefuse: string | null = null;
  /** offer_shown refuses with this code (offerEngine.js shown: FEATURE_OFF, OFFER_UNKNOWN; the limiter: RATE_LIMITED). */
  shownRefuse: string | null = null;
  /** The answer of a steer press or an offer's answer when the server refuses it before it looks at the set. */
  pressRefuse: string | null = null;
  /** An event's answers wait for this (a slow line): the server acts on the packet only once it is released. */
  holdAck = new Map<string, Promise<void>>();
  opts: FakeOptions;
  /** S-02: the session playlist the server attached to the next builds; null: the attach failed. */
  contextUri: string | null = null;
  log: Array<{ event: string; payload: any }> = [];
  private noteIds = new Map<string, string>();
  private startAcks = new Map<number, ClientAcksV3['set_start']>();
  /** setEngine.steer's replayOr: the first ack of a reqId is answered again; a refusal is not kept. */
  private steerAcks = new Map<string, ClientAcksV3['steer_set']>();
  private listeners = new Map<string, Set<Listener>>();
  private seq = 0;

  constructor(opts: FakeOptions = {}) {
    this.opts = { failBuild: null, fitAskDrawn: true, hrOffers: false, ...opts };
    if (opts.variety) this.nextPlan = { ...this.nextPlan, persistent: { ...this.nextPlan.persistent, variety: opts.variety } };
  }

  /** Not null: the pushes of a withdrawal wait here (the backend publishes them through Redis, so they can come late). */
  heldEchoes: (() => void)[] | null = null;
  private echoWithdrawn(grantId: string, at: string) {
    const send = () => this.push('consent_withdrawn', { v: 3, grantId, at });
    if (this.heldEchoes) this.heldEchoes.push(send); else queueMicrotask(send);
  }
  private id(p: string) { this.seq += 1; return `${p}${this.seq}`; }

  /** Server → client. */
  push<E extends keyof ServerToClientV3 | 'playlist_ready' | 'playlist_building' | 'playlist_error'>(event: E, payload: any) {
    this.listeners.get(event)?.forEach((cb) => cb(payload));
  }

  // ── the socket the client sees ──
  socket: AckSocket = {
    on: (event, cb) => {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set());
      this.listeners.get(event)!.add(cb);
    },
    off: (event, cb) => { this.listeners.get(event)?.delete(cb); },
    emit: (event, payload) => { this.log.push({ event, payload }); },
    emitWithAck: async (event, payload) => {
      this.log.push({ event, payload });
      if (!this.online) throw new Error('disconnected');
      await Promise.resolve();
      const held = this.holdAck.get(event);
      if (held) await held;
      return this.handle(event as keyof ClientAcksV3, payload as any) as any;
    },
  };

  listenerCount(event: string) { return this.listeners.get(event)?.size ?? 0; }

  private handle<E extends keyof ClientAcksV3>(event: E, p: ClientToServerV3[E] & { v: number }): ClientAcksV3[E] {
    if (p.v !== 3) return { ok: false, code: 'UNSUPPORTED_VERSION' } as any;
    switch (event) {
      case 'set_start': return this.setStart(p as any) as any;
      case 'set_playing': return this.setPlaying(p as any) as any;
      case 'set_boundary': return this.setBoundary(p as any) as any;
      case 'steer_set': return this.steerSet(p as any) as any;
      case 'set_end': return this.setEnd(p as any) as any;
      case 'offer_shown': return this.offerShown(p as any) as any;
      case 'offer_answer': return this.offerAnswer(p as any) as any;
      default: return { ok: false, code: 'BAD_PAYLOAD' } as any;
    }
  }

  private setStart(p: ClientToServerV3['set_start']): ClientAcksV3['set_start'] {
    const prior = this.startAcks.get(p.reqId);
    if (prior) {
      const held = prior.ok && this.sets.get(prior.setId)?.status === 'pending' ? this.readyHeld.get(prior.setId) : null;
      if (held) queueMicrotask(() => { if (!this.dropResult) this.push('playlist_ready', held); });
      return prior.ok ? { ...prior, duplicate: true } : prior;
    }
    if ([...this.sets.values()].some((s) => s.status === 'playing')) return { ok: false, code: 'SET_ALREADY_PLAYING' };
    let plan: PlanSnapshot;
    let taps: Tap[];
    if (p.from.kind === 'next') {
      if (p.from.planVersion !== this.nextPlan.planVersion) return { ok: false, code: 'PLAN_VERSION_CONFLICT' };
      const given = p.taps ?? [];
      if (!given.length || given.length > 3) return { ok: false, code: 'BAD_PAYLOAD' };
      const np = this.nextPlan;
      plan = {
        v: 1, setLenMin: np.persistent.setLenMin, dir: np.persistent.dir, ...(np.persistent.variety ? { variety: np.persistent.variety } : {}), line: { start: 0.4, end: 0.4, shape: 'auto' },
        styles: (np.oneShot.styles ?? np.persistent.styles) as StyleKey[], excludeStyles: np.persistent.excludeStyles,
        noLearn: np.oneShot.noLearn, fitAskDrawn: !!this.opts.fitAskDrawn, lang: p.lang,
      };
      taps = given;
    } else {
      const from = this.moments.find((m) => m.momentId === (p.from as { momentId: string }).momentId);
      if (!from || !from.plan) return { ok: false, code: 'NOT_FOUND' }; // setEngine.js start()
      plan = { ...from.plan, fitAskDrawn: !!this.opts.fitAskDrawn };
      taps = p.taps ?? from.taps;
    }
    const setId = this.id('set');
    const ack = { ok: true as const, setId };
    this.startAcks.set(p.reqId, ack);
    this.sets.set(setId, { status: 'pending', from: p.from.kind, plan, reqId: p.reqId, momentId: null, cum: 0, trackIndex: 0, shown: [], answered: new Map(), pendingOffer: null, pendingD: null, unapplied: new Set(), taps });
    // The result arrives on the v2 events, keyed by reqId; a normal build says nothing before it.
    queueMicrotask(() => {
      if (this.noProfile) { if (!this.dropResult) this.push('playlist_building', { reqId: p.reqId, code: 'LIBRARY_BUILDING' }); return; }
      if (this.opts.failBuild && !this.dropResult) {
        this.sets.delete(setId);
        this.startAcks.delete(p.reqId);
        this.push('playlist_error', { reqId: p.reqId, reason: this.opts.failBuild, ...(this.opts.retryAfterSec ? { retryAfterSec: this.opts.retryAfterSec } : {}) });
        return;
      }
      const ready = {
        reqId: p.reqId, setId, plan, trigger: 'set_start', mode: null, fallback: false, buffered: false, contextUri: this.contextUri, aims: null,
        tracks: [1, 2, 3, 4, 5].map((i) => ({ id: `t${i}`, uri: `spotify:track:t${i}`, recordingKey: null, title: `Song ${i}`, artist: `Artist ${i}`, receipt: null, ...(this.opts.covers ? FAKE_ART[i] : {}) })),
      };
      this.builds += 1;
      this.readyHeld.set(setId, ready);
      if (!this.dropResult) this.push('playlist_ready', ready);
    });
    return ack;
  }

  private setPlaying(p: ClientToServerV3['set_playing']): ClientAcksV3['set_playing'] {
    const s = this.sets.get(p.setId);
    if (!s) return { ok: false, code: this.expired.has(p.setId) ? 'SET_EXPIRED' : 'SET_NOT_FOUND' };
    if (s.status === 'playing' && s.momentId) {
      return { ok: true, momentId: s.momentId, planVersion: this.nextPlan.planVersion, consumed: { styles: false, noLearn: false }, offerToken: null, offerTokenExp: null, duplicate: true };
    }
    if ([...this.sets.values()].some((x) => x !== s && x.status === 'playing')) return { ok: false, code: 'SET_ALREADY_PLAYING' }; // setEngine claimLive
    s.status = 'playing';
    const momentId = this.id('m');
    s.momentId = momentId;
    if (this.clock) this.since.set(p.setId, this.clock());
    // compare-and-clear the one-shots (D-06): only what this set used is consumed; a repeat consumes nothing (S-01)
    const consumed = s.from === 'next'
      ? { styles: this.nextPlan.oneShot.styles !== null, noLearn: this.nextPlan.oneShot.noLearn }
      : { styles: false, noLearn: false };
    if (s.from === 'next') this.nextPlan = { ...this.nextPlan, planVersion: this.nextPlan.planVersion + 1, oneShot: { styles: null, noLearn: false } };
    this.moments.unshift({
      momentId, kind: 'set', createdAt: p.startedAt, endedAt: null, taps: s.taps, contextKey: null,
      plan: s.plan, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
    });
    return { ok: true, momentId, planVersion: this.nextPlan.planVersion, consumed, offerToken: this.opts.hrOffers && !this.noOfferToken ? 'tok' : null, offerTokenExp: null };
  }

  private setBoundary(p: ClientToServerV3['set_boundary']): ClientAcksV3['set_boundary'] {
    const s = this.sets.get(p.setId);
    if (!s) return { ok: false, code: 'SET_NOT_FOUND' };
    if (s.status !== 'playing') return { ok: false, code: 'SET_NOT_PLAYING' };
    s.trackIndex = p.toIndex;
    if (this.clock) this.since.set(p.setId, this.clock());
    const really = p.trackId && /^t\d+$/.test(p.trackId) ? Number(p.trackId.slice(1)) : null; // the phone was ahead of a change
    if (really !== null) { s.songs = s.songs ?? [1, 2, 3, 4, 5]; s.songs[p.toIndex] = really; }
    if (s.pendingOffer) {
      const shown = s.shown.includes(s.pendingOffer);
      const offerId = s.pendingOffer;
      s.pendingOffer = null;
      if (shown) this.push('offer_withdrawn', { v: 3, setId: p.setId, offerId, reason: 'boundary' });
    }
    return { ok: true, appliedShifts: 0 };
  }

  private steerSet(p: ClientToServerV3['steer_set']): ClientAcksV3['steer_set'] {
    if (this.pressRefuse) return { ok: false, code: this.pressRefuse } as ClientAcksV3['steer_set'];
    const prior = this.steerAcks.get(`${p.setId}:${p.reqId}`);
    if (prior) return { ...prior, duplicate: true } as ClientAcksV3['steer_set'];
    const s = this.sets.get(p.setId);
    if (!s) return { ok: false, code: 'SET_NOT_FOUND' };
    if (s.status !== 'playing') return { ok: false, code: 'SET_NOT_PLAYING' };
    const d = p.dir === 'softer' ? -1 : 1;
    if (Math.abs(s.cum + d * STEER_STEP) > STEER_MAX_CUM + 1e-9) return { ok: false, code: 'STEER_LIMIT' };
    s.cum += d * STEER_STEP;
    const m = this.moments.find((x) => x.momentId === s.momentId);
    if (s.pendingOffer) {
      const offerId = s.pendingOffer;
      s.pendingOffer = null;
      if (s.shown.includes(offerId)) this.push('offer_withdrawn', { v: 3, setId: p.setId, offerId, reason: 'steer' });
    }
    const after = p.msToTrackEnd < 15_000;
    let ack: ClientAcksV3['steer_set'] = { ok: true, appliesFrom: after ? 'after_next' : 'next', shift: d as -1 | 1 };
    if (this.steerSongs) {
      const songs = this.steerSongs(p.dir);
      const fromIndex = s.trackIndex + (after ? 2 : 1);
      if (songs) this.retail(p.setId, songs, fromIndex);
      ack = { ...ack, rev: s.rev ?? 0, fromIndex, changed: songs !== null };
      // setEngine.steer: the row says where the press lands and whether songs changed; a waiting press the other way is gone (D-03).
      if (m) m.trail = m.trail.filter((r) => !(r.src === 'user' && r.kind === 'steer' && r.d === -d && r.atTrack > s.trackIndex));
      m?.trail.push({ src: 'user', kind: 'steer', d, bodyState: null, at: new Date(0).toISOString(), atTrack: fromIndex, ...(songs !== null ? { changed: true } : {}) }); // only true is stored (BE-889)
    } else m?.trail.push({ src: 'user', kind: 'steer', d, bodyState: null, at: new Date(0).toISOString(), atTrack: s.trackIndex });
    this.steerAcks.set(`${p.setId}:${p.reqId}`, ack);
    return ack;
  }

  /** BE-417: the songs a press chooses from its place on, by number; null: none fits. Unset: a server that has no S-20. */
  steerSongs: ((dir: 'softer' | 'livelier') => number[] | null) | null = null;
  /** What S-11 says of an accepted offer's songs (BE-869): true as the server does when other songs follow; undefined: nothing is said (an older server). */
  offerChanged: boolean | undefined = true;
  /** The reserve lands after a press that found no song (MB-763): the songs change now, and the press's row says so. */
  lateSongs(setId: string, songs: number[]) {
    this.moments.find((x) => x.momentId === this.sets.get(setId)!.momentId)?.trail.forEach((r) => { if (r.src === 'user' && r.kind === 'steer' && r.changed !== true) r.changed = true; });
    this.retail(setId, songs);
  }
  /** The set's songs from `at` on are now these: rev + 1, and S-20 with the whole list after the song the server knows is playing. */
  retail(setId: string, songs: number[], at?: number) {
    const s = this.sets.get(setId)!;
    const from = at ?? s.trackIndex + 1;
    s.songs = (s.songs ?? [1, 2, 3, 4, 5]).slice(0, from).concat(songs);
    s.rev = (s.rev ?? 0) + 1;
    if (this.online) this.push('set_tail', { v: 3, setId, ...this.tailOf(setId)! });
  }
  tailOf(setId: string) {
    const s = this.sets.get(setId)!;
    if (!s.rev || s.status !== 'playing') return null;
    const fromIndex = s.trackIndex + 1;
    return { rev: s.rev, fromIndex, tracks: s.songs!.slice(fromIndex).map((n) => ({ id: `t${n}`, uri: `spotify:track:t${n}`, title: `Song ${n}`, artist: `Artist ${n}`, art: null })) };
  }

  private setEnd(p: ClientToServerV3['set_end']): ClientAcksV3['set_end'] {
    const s = this.sets.get(p.setId);
    // A limiter or a failure answers before the set is looked up (the backend's rate limit runs first).
    if (this.endRefuse) return { ok: false, code: this.endRefuse } as ClientAcksV3['set_end'];
    if (!s || !s.momentId) return { ok: false, code: 'SET_NOT_FOUND' };
    const dup = s.status === 'ended';
    s.status = 'ended';
    s.pendingOffer = null;
    const m = this.moments.find((x) => x.momentId === s.momentId)!;
    if (!dup) {
      m.endedAt = this.endTimeOf(p.setId, p.at);
      if (!s.plan.noLearn) m.learnRows += 1;
    }
    return { ok: true, momentId: s.momentId, fitAsk: s.plan.fitAskDrawn && !s.plan.noLearn, ...(dup ? { duplicate: true } : {}) };
  }

  /** The server half of the offer gate passed: issue a candidate (S-09). */
  issueOffer(setId: string, dir: 'softer' | 'livelier' | 'slower_rise', kind: 'mid' | 'start' = 'mid') {
    const s = this.sets.get(setId)!;
    if (s.status !== 'playing' || s.pendingOffer || s.shown.length >= 2) return null;
    const offerId = this.id('o');
    s.pendingOffer = offerId;
    s.pendingD = dir === 'slower_rise' ? null : dir === 'softer' ? -1 : 1;
    this.push('offer_candidate', { v: 3, setId, offerId, kind, dir, isLast: s.shown.length === 1 });
    return offerId;
  }

  private offerShown(p: ClientToServerV3['offer_shown']): ClientAcksV3['offer_shown'] {
    if (this.shownRefuse) return { ok: false, code: this.shownRefuse } as ClientAcksV3['offer_shown'];
    const s = this.sets.get(p.setId);
    if (!s) return { ok: false, code: 'SET_NOT_FOUND' };
    if (s.shown.includes(p.offerId)) return { ok: true, counted: true, isLast: s.shown.length >= 2, duplicate: true };
    if (s.pendingOffer !== p.offerId) return { ok: false, code: 'OFFER_EXPIRED' };
    s.shown.push(p.offerId);
    return { ok: true, counted: true, isLast: s.shown.length >= 2, duplicate: false };
  }

  private offerAnswer(p: ClientToServerV3['offer_answer']): ClientAcksV3['offer_answer'] {
    if (this.pressRefuse) return { ok: false, code: this.pressRefuse } as ClientAcksV3['offer_answer'];
    const s = this.sets.get(p.setId);
    if (!s) return { ok: false, code: 'SET_NOT_FOUND' };
    if (!this.consent.grantId) return { ok: false, code: 'CONSENT_WITHDRAWN' };
    const prior = s.answered.get(p.offerId);
    const refused = () => (s.unapplied.has(p.offerId) ? { applied: false as const } : {});
    // BE-869: whether the songs that follow are other songs, told on an accepted offer that was taken (and on its repeats); absent otherwise, and when `offerChanged` is undefined.
    const told = (accept: boolean) => (accept && !s.unapplied.has(p.offerId) && this.offerChanged !== undefined ? { changed: this.offerChanged } : {});
    if (prior !== undefined) return { ok: true, accept: prior, appliesFrom: prior ? 'next' : null, duplicate: true, ...refused(), ...told(prior) };
    if (s.pendingOffer !== p.offerId) return { ok: false, code: 'OFFER_EXPIRED' };
    if (!s.shown.includes(p.offerId)) s.shown.push(p.offerId); // an answer implies it was shown
    s.answered.set(p.offerId, p.accept);
    s.pendingOffer = null;
    // S-11: an accepted change past the line's limit (P-08) is kept as the answer and told as not applied.
    if (p.accept && s.pendingD !== null) {
      const cum = s.cum + s.pendingD * STEER_STEP;
      if (Math.abs(cum) > STEER_MAX_CUM + 1e-9) s.unapplied.add(p.offerId);
      else s.cum = cum;
    }
    return { ok: true, accept: p.accept, appliesFrom: p.accept ? ((p.msToTrackEnd ?? Infinity) < 15_000 ? 'after_next' : 'next') : null, duplicate: false, ...refused(), ...told(p.accept) };
  }

  // ── the HTTP side the client sees ──
  http: HttpPort = {
    request: async <T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResult<T>> => {
      this.log.push({ event: `${method} ${path}`, payload: { body, headers } });
      if (!this.online) return { ok: false, error: 'network error' };
      await Promise.resolve();
      if (this.limited !== null) return { ok: false, status: 429, retryAfterSec: this.limited, error: 'request failed (429)' };
      return this.route(method, path, body, headers ?? {}) as HttpResult<T>;
    },
  };

  private route(method: string, path: string, body: any, headers: Record<string, string>): HttpResult<unknown> {
    const ok = (data: unknown, status = 200) => ({ ok: true as const, status, data });
    const fail = (status: number, code: string) => ({ ok: false as const, status, code, error: code });
    if (method === 'GET' && path === '/api/plan/next') return ok(this.nextPlan);
    if (method === 'PUT' && path === '/api/plan/next') {
      if (this.failPlanPut) return fail(500, 'SERVER_ERROR');
      if (Number(headers['If-Match']) !== this.nextPlan.planVersion) return fail(409, 'PLAN_VERSION_CONFLICT');
      // The real server: an older one refuses the key; a newer one refuses a value outside the five and keeps the stored one when the key is absent.
      const has = Object.prototype.hasOwnProperty.call(body.persistent, 'variety');
      if (has && !this.opts.variety) return fail(400, 'BAD_REQUEST');
      if (has && !['very_close', 'close', 'middle', 'varied', 'very_varied'].includes(body.persistent.variety)) return fail(400, 'BAD_REQUEST');
      const one = body.oneShot.styles ?? [];
      if (one.some((k: string) => body.persistent.excludeStyles.includes(k)) || body.persistent.styles.some((k: string) => body.persistent.excludeStyles.includes(k))) return fail(400, 'STYLE_OVERLAP');
      if (body.persistent.styles.length > 3 || one.length > 3 || body.persistent.excludeStyles.length > 3) return fail(400, 'TOO_MANY_STYLES');
      const kept = !has && this.nextPlan.persistent.variety ? { variety: this.nextPlan.persistent.variety } : {};
      this.nextPlan = { planVersion: this.nextPlan.planVersion + 1, persistent: { ...body.persistent, ...kept }, oneShot: body.oneShot };
      return ok(this.nextPlan);
    }
    const hs = path.match(/^\/api\/sets\/([^/?]+)$/);
    if (method === 'GET' && hs) { // H-03: a set's state, read after a reconnect (socket.md rule 1)
      const st = this.sets.get(decodeURIComponent(hs[1]));
      if (!st) return fail(404, 'NOT_FOUND');
      return ok({ setId: hs[1], status: st.status, plan: st.plan, trackIndex: st.status === 'ended' ? null : st.trackIndex, shifts: [], offers: { shownCount: st.shown.length, pendingOfferId: st.pendingOffer }, tail: this.tailOf(hs[1]) });
    }
    if (method === 'GET' && path === '/api/pulse/state') return this.failPulse ? fail(500, 'INTERNAL') : ok(this.pulse);
    if (method === 'GET' && path === '/api/features') return ok({ hrOffers: !!this.opts.hrOffers });
    if (method === 'GET' && path.startsWith('/api/moments?')) {
      // H-05 (momentRepo.list): newest first, before `before`, at most `limit`; `next` is the last one's time when the page is full.
      const q = new URLSearchParams(path.slice(path.indexOf('?') + 1));
      const before = q.get('before');
      const limit = Number(q.get('limit') ?? 20);
      const page = this.moments.filter((m) => !before || Date.parse(m.createdAt) < Date.parse(before))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, limit);
      const items: MomentSummary[] = page.map(({ trail: _t, tracks: _k, tracksExpired: _e, learnRows: _l, plan, ...m }) => ({
        ...m, plan: plan ? { setLenMin: plan.setLenMin, dir: plan.dir, styles: plan.styles } : null,
      }));
      return ok({ items, next: page.length === limit ? page[page.length - 1].createdAt : null });
    }
    const mt = path.match(/^\/api\/moments\/([^/?]+)\/tracks\?offset=(\d+)&limit=(\d+)$/);
    if (method === 'GET' && mt) {
      const m = this.moments.find((x) => x.momentId === mt[1]);
      if (!m) return fail(404, 'NOT_FOUND');
      if (this.titlesFail) return fail(this.titlesFail.status, this.titlesFail.code);
      const offset = Number(mt[2]); const limit = Number(mt[3]);
      this.titlesAsked.push(offset);
      const all = m.tracks ?? [];
      const page = all.slice(offset, offset + limit);
      const named = this.titlesPartial === null ? page.length : this.titlesPartial;
      const tracks = page.map((t, i) => {
        const known = i < named ? this.titles.get(t.id) : undefined;
        return { id: t.id, title: known?.title ?? null, artists: known?.artists ?? [], uri: `spotify:track:${t.id}`, art: known?.art ?? null };
      });
      const end = offset + page.length;
      return ok({ tracks, total: all.length, offset, next: end < all.length ? end : null, complete: this.titlesPartial === null || named >= page.length, retryAfterSec: null, tracksExpired: false });
    }
    const rp = path.match(/^\/api\/moments\/([^/?]+)\/report$/);
    if (method === 'POST' && rp) { // H-13 (sentenceReportController.js): closed fields only, the caller's own set moment, one per sentence
      if (this.reportFails) return { ...fail(this.reportFails.status, this.reportFails.code), ...(this.reportFails.retryAfterSec ? { retryAfterSec: this.reportFails.retryAfterSec } : {}) };
      const keys = ['rcpt.head.auto', 'rcpt.head.autoNone', 'rcpt.head.bleWarm', 'rcpt.head.stay', 'rcpt.head.down', 'rcpt.head.up'];
      const b = body ?? {};
      if (Object.keys(b).some((k) => !['sentenceKey', 'reason', 'lang'].includes(k)) || !keys.includes(b.sentenceKey)
        || !['offensive', 'untrue', 'other'].includes(b.reason) || (b.lang !== undefined && !['he', 'en'].includes(b.lang))) return fail(400, 'BAD_REQUEST');
      const id = decodeURIComponent(rp[1]);
      if (!this.moments.some((x) => x.momentId === id && x.kind === 'set')) return fail(404, 'NOT_FOUND');
      if (this.reports.some((x) => x.momentId === id && x.sentenceKey === b.sentenceKey)) return ok({});
      this.reports.push({ momentId: id, sentenceKey: b.sentenceKey, reason: b.reason, lang: b.lang ?? null });
      return ok({}, 201);
    }
    const byClient = path.match(/^\/api\/moments\/by-client\/([^/?]+)\?forget=(true|false)$/);
    if (method === 'DELETE' && byClient) { // H-61: 204 whether or not there is such a note
      if (this.failDelete) return fail(500, 'INTERNAL');
      const made = this.noteIds.get(byClient[1]);
      this.moments = this.moments.filter((x) => x.momentId !== made);
      return ok(null, 204);
    }
    const mm = path.match(/^\/api\/moments\/([^/?]+)(\/answers)?(\?forget=(true|false))?$/);
    if (mm) {
      const m = this.moments.find((x) => x.momentId === mm[1]);
      if (method === 'GET') return m ? ok((({ learnRows: _l, ...rest }) => rest)(m)) : fail(404, 'NOT_FOUND');
      if (method === 'PUT' && mm[2]) {
        if (this.failAnswers) return fail(500, 'INTERNAL');
        if (!m) return fail(404, 'NOT_FOUND');
        if (m.plan?.noLearn && body.mode === 'asked') return fail(409, 'NO_LEARN_SET');
        m.answers = { fit: body.fit, reasons: body.reasons, howNow: body.howNow };
        return ok({ momentId: m.momentId, answers: m.answers });
      }
      if (method === 'DELETE') {
        if (this.failDelete) return fail(500, 'INTERNAL');
        this.moments = this.moments.filter((x) => x.momentId !== mm[1]);
        this.reports = this.reports.filter((x) => x.momentId !== mm[1]); // its reports go with it (momentRepo.deleteMoment)
        return ok(null, 204);
      }
    }
    if (method === 'POST' && path === '/api/moments') {
      if (this.noteFails) return fail(this.noteFails.status, this.noteFails.code);
      // momentRepo.createNote: a repeat of a client id answers with the moment it made.
      const made = this.noteIds.get(body.clientId);
      if (made && this.moments.some((m) => m.momentId === made)) return ok({ momentId: made });
      const momentId = this.id('m');
      if (body.clientId) this.noteIds.set(body.clientId, momentId);
      this.moments.unshift({ momentId, kind: 'note', createdAt: body.clientAt, endedAt: null, taps: body.taps, contextKey: body.contextKey, tz: body.tz ?? null, plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0 });
      return ok({ momentId }, 201);
    }
    if (method === 'GET' && path === '/api/learned') return ok(this.learned);
    const lf = path.match(/^\/api\/learned\/facets\/([^/]+)$/);
    if (method === 'DELETE' && lf) {
      if (this.failForget) return fail(500, 'INTERNAL');
      this.learned = { ...this.learned, facets: this.learned.facets.filter((f) => f.facetKey !== decodeURIComponent(lf[1])) };
      return ok(null, 204);
    }
    if (method === 'POST' && path === '/api/learned/reset') {
      if (this.failLearnedReset) return fail(500, 'INTERNAL');
      this.learned = { facets: [], resetAt: new Date(0).toISOString() };
      return ok(null, 204);
    }
    // backend/app/controllers/consentController.js: status and withdraw answer 400 without the purpose.
    if (method === 'GET' && path.split('?')[0] === '/api/consent/status') {
      if (new URLSearchParams(path.split('?')[1] ?? '').get('purpose') !== HEALTH_PURPOSE) return fail(400, 'purpose is required');
      return ok({ staleVersion: this.consent.stale === true, grantId: this.consent.stale ? null : this.consent.grantId, ...(this.consent.record ? { record: this.consent.record } : {}) });
    }
    if (method === 'POST' && path === '/api/consent') {
      this.consent.stale = false;
      this.consent.grantId = this.id('g');
      return ok({ grantId: this.consent.grantId }, 201);
    }
    if (method === 'POST' && path === '/api/consent/withdraw') {
      if (body?.purpose !== HEALTH_PURPOSE) return fail(400, 'purpose is required');
      if (this.withdrawFails) return fail(this.withdrawFails.status, this.withdrawFails.code);
      if (this.withdrawGrantNotFound) return fail(404, 'GRANT_NOT_FOUND');
      if (body.grantId !== this.consent.grantId) {
        // consent.js: a withdrawal of a grant a newer one replaced is told to the sockets too (scope 'older').
        if (this.consent.grantId) this.echoWithdrawn(body.grantId, body.clientAt);
        return ok({ status: 'withdrawn', grantId: body.grantId, newerGrantKept: !!this.consent.grantId, erasure: 'done' });
      }
      this.consent.grantId = null;
      for (const m of this.moments) m.trail = m.trail.filter((r) => r.src === 'user');
      this.echoWithdrawn(body.grantId, body.clientAt);
      return ok({ status: 'withdrawn', grantId: body.grantId, newerGrantKept: false, erasure: this.erasurePending ? 'pending' : 'done' });
    }
    return fail(404, 'NOT_FOUND');
  }
}
