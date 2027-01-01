// MB-557: this phone's health readings under the v3 app. The lane (src/health/healthLane.ts) keeps its own gate: the
// account's link on this phone, a current consent from the server, no owed withdrawal. This file tells it WHEN: a stored
// session, a sign-in, a link just made, a source taken away, the way back to the app, an end.
//
// Two sources reach the screens. The strap's readings come through the lane's feed into the warm store. Health Connect's
// latest heart rate is read here for the number on the Body screen and the pill only: it is kept in memory, never sent,
// never logged, and goes with the session, the link and the consent.
import type { HealthLane } from '../health/healthLane';
import type { ImportState } from '../health/healthSync';
import type { AppServices } from '../state/v3/appStore';

/** Health Connect is read again this often while the app is in front (the lane's own fallback cadence). */
export const HC_READ_EVERY_MS = 3 * 60_000;

export type HcReading = { bpm: number; at: number };
/** An import that stopped half way goes on when the app comes back, but not twice within this time (MB-789). */
export const IMPORT_AGAIN_MS = 30_000;
type LiveSource = NonNullable<AppServices['liveHr']>;

/** The history upload (healthSync.ts): its state, its mark and its place behind a set. */
export type HistoryImport = {
  /** The signed-in account, or the stored session's before the server named it. */
  account(): string | null;
  open(uid: string): unknown;
  forget(uid: string | null, withdrawn: boolean): void;
  state(): ImportState;
  subscribe(cb: () => void): () => void;
  hold(on: boolean): void;
};

export type V3HealthDeps = {
  history?: HistoryImport;
  lane: Pick<HealthLane, 'evaluate' | 'stop' | 'verdict' | 'status'>;
  /** The account's link on this phone. */
  isLinked(): boolean;
  /** Links this account on this phone and opens the lane (healthLaneServices.onWearableLinked): true when it runs. */
  link(): Promise<boolean>;
  /** The consent was withdrawn: the lane's own teardown (the link goes, the feed stops, the credential is forgotten). */
  withdrawn(): Promise<void>;
  /** The Health Connect history, to the server (heart rate and resting heart rate; H-26 reads from it). */
  sync(): Promise<unknown>;
  /** A strap is paired and Android lets the app read it. */
  strapReady(): Promise<boolean>;
  /** The running feed is the strap's. */
  feedIsStrap(): boolean;
  /** The newest Health Connect heart rate, behind the health-read gate. */
  latestHc(): Promise<HcReading | null>;
  /** Forgets the live readings of the warm store. */
  resetWarm(): void;
  /** The app came to the front (true) or left the screen (false). */
  onForeground(cb: (active: boolean) => void): () => void;
};

export interface V3Health {
  /** `restored`: a launch with a stored session (the lane, then the sync if it opened); else a new sign-in (the lane alone). */
  start(restored: boolean): void;
  stop(): Promise<void>;
  withdrawn(): Promise<void>;
  /** The person just allowed Health Connect or paired a strap, in this account. */
  linked(): Promise<void>;
  /** A source was taken away, or may have come back (the phone's settings). */
  changed(): Promise<void>;
  isLinked(): boolean;
  /** UI-1026: how far the 30 days of Health Connect are. */
  importState(): ImportState;
  onImport(cb: () => void): () => void;
  /** A set is being made: the import waits. */
  holdImport(on: boolean): void;
  reading(): HcReading | null;
  subscribe(cb: () => void): () => void;
}

export function createV3Health(d: V3HealthDeps): V3Health {
  let hc: HcReading | null = null;
  const listeners = new Set<() => void>();
  /** Moves with every end: an answer that comes later belongs to nobody. */
  let era = 0;
  let front = true;
  let timer: ReturnType<typeof setInterval> | null = null;
  let watching = false;
  /** Whose upload it is: at the end of a session the account is already gone. */
  let who: string | null = null;
  let sentAt: number | null = null;
  const quiet = <T,>(f: () => T, fallback: T): T => { try { return f(); } catch { return fallback; } };
  const history = () => { sentAt = Date.now(); void d.sync().catch(() => undefined); };
  const forget = (withdrawn: boolean) => quiet(() => d.history?.forget(who, withdrawn), undefined);

  const hold = (r: HcReading | null) => {
    if (hc === r || (hc && r && hc.at === r.at && hc.bpm === r.bpm)) return;
    hc = r;
    [...listeners].forEach((l) => { try { l(); } catch { /* one listener never stops the rest */ } });
  };
  const read = async () => {
    const mine = era;
    if (!front || d.lane.verdict().state !== 'open') return;
    const r = await d.latestHc().catch(() => null);
    if (mine === era && d.lane.verdict().state === 'open') hold(r);
  };
  const open = async (opened: () => Promise<boolean> = () => d.lane.evaluate({ allowStart: true })): Promise<boolean> => {
    const mine = era;
    const ok = await opened().catch(() => false);
    if (mine !== era) return false;
    if (ok) await read(); else hold(null);
    const v = d.lane.verdict();
    if (!ok && v.state === 'closed' && v.reason === 'withdrawn') forget(true); // here or on another phone
    return ok && mine === era;
  };
  const watch = () => {
    timer ??= setInterval(() => { void read(); }, HC_READ_EVERY_MS);
    if (watching) return;
    watching = true;
    d.onForeground((active) => { front = active; if (active && timer) void api.changed(); });
  };
  const rest = () => {
    era += 1;
    if (timer) clearInterval(timer);
    timer = null;
    hold(null);
  };

  const api: V3Health = {
    start(restored) {
      watch();
      who = quiet(() => d.history?.account() ?? null, null);
      if (who) quiet(() => d.history?.open(who!), undefined);
      void open().then((ok) => { if (ok && restored) history(); });
    },
    async stop() {
      rest();
      forget(false);
      who = null;
      try { await d.lane.stop({ forgetToken: true }); } finally { d.resetWarm(); }
    },
    async withdrawn() {
      era += 1;
      hold(null);
      forget(true);
      await d.withdrawn();
    },
    async linked() {
      const mine = era;
      watch();
      who ??= quiet(() => d.history?.account() ?? null, null);
      // A feed chosen before this link (none, or Health Connect's) is chosen again, so a new strap is heard at once.
      if (d.lane.status() === 'running') await d.lane.stop().catch(() => undefined);
      if (mine !== era) return;
      if (await open(() => d.link())) history();
    },
    async changed() {
      const mine = era;
      if (!d.isLinked()) { hold(null); return; }
      const strap = await d.strapReady().catch(() => false);
      if (mine !== era) return;
      if (d.lane.status() === 'running' && strap !== d.feedIsStrap()) await d.lane.stop().catch(() => undefined);
      if (mine !== era || !(await open())) return;
      const left = quiet(() => d.history?.state(), undefined) === 'part';
      if (left && (sentAt === null || Math.abs(Date.now() - sentAt) >= IMPORT_AGAIN_MS)) history();
    },
    isLinked: () => d.isLinked(),
    importState: () => quiet(() => d.history?.state() ?? 'idle', 'idle'),
    onImport: (cb) => quiet(() => d.history?.subscribe(cb) ?? (() => undefined), () => undefined),
    holdImport: (on) => quiet(() => d.history?.hold(on), undefined),
    reading: () => hc,
    subscribe: (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
  };
  return api;
}

/** The number the screens show: the strap's fresh reading, else Health Connect's latest. */
export function withHealthConnect(strap: LiveSource | undefined, health: Pick<V3Health, 'reading' | 'subscribe'>, now: () => number = Date.now): LiveSource {
  return {
    current() {
      const live = strap?.current() ?? null;
      if (live) return live;
      const r = health.reading();
      return r ? { bpm: r.bpm, ageMs: Math.max(0, now() - r.at), source: 'health_connect' } : null;
    },
    subscribe(cb) {
      const a = strap?.subscribe(cb);
      const b = health.subscribe(() => cb(health.reading()?.bpm ?? null));
      return () => { a?.(); b(); };
    },
  };
}
