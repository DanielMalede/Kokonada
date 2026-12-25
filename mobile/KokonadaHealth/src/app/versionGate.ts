// UI-820 the version gate. GET /health (docs/contracts/http.md H-60) may carry `minBuild` and `minVersionName`: the oldest build
// the server works with. This module decides, from that word and this build's own code, whether the "update needed" screen
// is shown. It reads nothing but numbers and a dotted name, and every doubt means "not needed": a request that fails, a page
// that is not /health, a value that is not a whole number in range, a build code of our own that makes no sense.
//
// What it remembers: the last blocking answer, on the phone, so a too-old build that starts with no network still shows the
// screen; it forgets it as soon as the installed build is new enough or the server no longer asks. It asks at most once in six
// hours, except while the last answer blocked (then at every look, because the person may just have updated). A look is never
// something a caller waits for: `check()` settles within CHECK_TIMEOUT_MS whatever the network does, and never rejects.
import { APP_VERSION_CODE, APP_VERSION_NAME } from '../appVersion';

/** Google Play's own ceiling for a versionCode: a larger number cannot be a build of this app. */
export const MAX_BUILD = 2_100_000_000;
export const RECHECK_MS = 6 * 60 * 60 * 1000;
/** A look that has not answered by then is given up (the REST client's own deadline is longer). */
export const CHECK_TIMEOUT_MS = 20_000;
/** The last blocking answer, in the phone's encrypted store (a device fact, not an account's). */
export const UPDATE_KEY = 'pebble.update.v1';

const NAME_RE = /^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$/;

export type Minimum = { minBuild: number; minVersionName: string | null };
/** What the screen says: both sides are version names, or both are build numbers when the server named none. */
export type UpdateNeed = { need: string; have: string };
export type Health = { ok: true; data: unknown } | { ok: false };
export type LocalLike = { getItem(key: string): string | null; setItem(key: string, value: string): boolean; removeItem(key: string): void };

const isBuild = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 1 && v <= MAX_BUILD;
const isName = (v: unknown): v is string => typeof v === 'string' && NAME_RE.test(v);

/** The word in a /health body, or null when there is none to trust. Only an answer that says it is /health counts. */
export function readMinimum(body: unknown): Minimum | null {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return null;
  const b = body as { status?: unknown; minBuild?: unknown; minVersionName?: unknown };
  if (b.status !== 'ok' || !isBuild(b.minBuild)) return null;
  return { minBuild: b.minBuild, minVersionName: isName(b.minVersionName) ? b.minVersionName : null };
}

/** Only a higher minBuild needs an update. A build of our own that is not a whole number above zero blocks nobody. */
export function needOf(min: Minimum, own: { build: number; name: string }): UpdateNeed | null {
  if (!isBuild(own.build) || min.minBuild <= own.build) return null;
  return min.minVersionName ? { need: min.minVersionName, have: own.name } : { need: String(min.minBuild), have: String(own.build) };
}

export type GateDeps = {
  /** GET /health, unauthenticated. Anything but a clean answer is `{ ok: false }`; it may also reject. */
  fetchHealth(): Promise<Health>;
  /** The encrypted store; none: the last block is held for this run only. */
  local?: LocalLike;
  now(): number;
  /** This build's own code and name (appVersion.ts). */
  build?: number;
  name?: string;
};

export interface VersionGate {
  /** What the phone remembers from before, judged against this build; null when nothing blocks. Synchronous. */
  remembered(): UpdateNeed | null;
  /** undefined: no answer (nothing changes). null: no update is needed. else: the need. Never rejects. */
  check(): Promise<UpdateNeed | null | undefined>;
}

export function createVersionGate(deps: GateDeps): VersionGate {
  const own = { build: deps.build ?? APP_VERSION_CODE, name: deps.name ?? APP_VERSION_NAME };
  let last: UpdateNeed | null = null;
  /** Memory beside the store, for a phone that cannot keep it. */
  let held: { b: number; n: string | null } | null = null;
  let lastAnswerAt: number | null = null;
  let inFlight: Promise<UpdateNeed | null | undefined> | null = null;

  const forget = () => { held = null; try { deps.local?.removeItem(UPDATE_KEY); } catch { /* the store is unreadable: nothing to forget there */ } };
  const keep = (b: number, n: string | null) => {
    held = { b, n };
    try { deps.local?.setItem(UPDATE_KEY, JSON.stringify({ b, n })); } catch { /* held in memory for this run */ }
  };
  const stored = (): { b: number; n: string | null } | null => {
    let raw: string | null = null;
    try { raw = deps.local?.getItem(UPDATE_KEY) ?? null; } catch { raw = null; }
    if (raw === null) return held;
    try {
      const v: unknown = JSON.parse(raw);
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        const { b, n } = v as { b?: unknown; n?: unknown };
        if (isBuild(b) && (n === null || isName(n))) return { b, n };
      }
    } catch { /* not ours */ }
    forget(); // a value this phone cannot trust is not a block
    return null;
  };
  const judged = (m: { b: number; n: string | null } | null): UpdateNeed | null => (m ? needOf({ minBuild: m.b, minVersionName: m.n }, own) : null);

  const remembered = (): UpdateNeed | null => {
    const m = stored();
    const need = judged(m);
    if (m && !need) forget(); // the installed build is new enough: the update was done
    last = need;
    return need;
  };
  last = remembered();

  const ask = async (): Promise<UpdateNeed | null | undefined> => {
    let timer: ReturnType<typeof setTimeout> | undefined; forget();
    try {
      const answer = await Promise.race([
        deps.fetchHealth(),
        new Promise<Health>((resolve) => { timer = setTimeout(() => resolve({ ok: false }), CHECK_TIMEOUT_MS); }),
      ]);
      // Only /health itself speaks: a captive portal's page, an error body or anything else is no answer.
      if (!answer.ok || answer.data === null || typeof answer.data !== 'object' || (answer.data as { status?: unknown }).status !== 'ok') return undefined;
      lastAnswerAt = deps.now();
      const min = readMinimum(answer.data);
      const need = min ? needOf(min, own) : null;
      if (min && need) keep(min.minBuild, min.minVersionName); else forget();
      last = need;
      return need;
    } catch {
      return undefined;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  return {
    remembered,
    check() {
      if (inFlight) return inFlight;
      if (lastAnswerAt !== null && last === null) {
        const age = deps.now() - lastAnswerAt;
        if (age >= 0 && age < RECHECK_MS) return Promise.resolve(null); // a clock that went back is never "recent"
      }
      inFlight = ask().finally(() => { inFlight = null; });
      return inFlight;
    },
  };
}
