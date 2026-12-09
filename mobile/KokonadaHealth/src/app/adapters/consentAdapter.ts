// The consent adapter (B3 P5 charter §0.10 B3X-1 C and B3X-3 B, §0.4, §0.5). It implements the caller-facing
// ConsentPort (src/app/ports/consent.ts) for P6, P9 and B2's P2 and P7, and the modal side P5's page drives
// (`modal`, structurally the page's ConsentModalPort: no file here imports src/pages, OPS-506).
//
//   · request(): one at a time (rule 3); an `auto` request after a real `declined` for the intent settles
//     `declined` unpresented (rule 4, REG-041; `unavailable` never suppresses, RA-134); a standing owed withdrawal
//     is settled first (rule 6); then one fresh GET, never a cache (rule 1): a current grant is `proceed` with no
//     modal; anything else presents P5 with that read as its first answer.
//   · Every call is bounded by a timer race at T_timeout (30 s, §0.5) and settles as a failure at the bound.
//   · A settle whose session epoch or uid moved since the request is `unknown` (rule 2, RA-94).
//   · grant() sends nothing while capture is not approved (CONSENT_CAPTURE_APPROVED false until M4, DEC-192 ruling 8)
//     and answers `conflict`: nothing was recorded.
//   · The owed-withdrawal flag (B3X-3): written before the first compensating send, removed only on one of the server's
//     four confirmations, never on a network error, a timeout or a 401. Its store and the compensating call are
//     injected: in this build neither exists on main (consentOwedWithdrawal.ts and `compensates` are the held branch's),
//     so production wires none, and with capture off no ambiguous grant can ever arise to need them.

import type { ConsentIntent, ConsentOrigin, ConsentOutcome, ConsentPort, ConsentStatus } from '../ports/consent.ts';
import type { CatalogLanguage } from '../ports/common.ts';

/** The server status as v1's consent client returns it (consentApi.ts ConsentStatus). */
export interface ServerConsentStatus {
  readonly granted: boolean;
  readonly currentVersion: number;
  readonly staleVersion: boolean;
}

/** v1's ApiResult shape (net/apiClient.ts), structurally. */
export type ApiAnswer<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly status?: number; readonly error: string };

export type Confirmation = 'compensated' | 'notRecorded' | 'alreadyWithdrawn' | 'superseded';

export interface GrantBody {
  readonly requestId: string;
  readonly intent: ConsentIntent;
  readonly locale: CatalogLanguage;
  readonly clientVersion: number;
}

export interface ConsentApi {
  fetchStatus(): Promise<ApiAnswer<ServerConsentStatus>>;
  /** POST /api/consent. Absent: this build records no grant. */
  grant?(body: GrantBody): Promise<ApiAnswer<ServerConsentStatus>>;
  /** POST /api/consent/withdraw with `compensates` (C-P5-6, held branch). Absent: the call cannot be made. */
  compensate?(requestId: string): Promise<{ readonly ok: true; readonly answer: Confirmation } | { readonly ok: false; readonly error: string }>;
}

/** The owed-withdrawal marker koko.consent.<uid>.owedWithdraw, by uid (its value: the ambiguous grant's request id). */
export interface OwedStore {
  get(uid: string): string | null;
  set(uid: string, requestId: string): void;
  remove(uid: string): void;
}

export interface ConsentSession {
  epoch(): number;
  uid(): string | null;
}

/** What the modal reads as its first answer, and every later read (consentModel's StatusRead, structurally). */
export type StatusRead =
  | { readonly ok: true; readonly granted: boolean; readonly stale: boolean; readonly currentVersion: unknown }
  | { readonly ok: false };

export interface ConsentPresentation {
  readonly requestId: string;
  readonly intent: ConsentIntent;
  readonly initial: StatusRead;
}

/** The modal side, for P5's page (its ConsentModalPort). */
export interface ConsentModal {
  current(): ConsentPresentation | null;
  read(): Promise<StatusRead>;
  grant(o: { readonly requestId: string; readonly intent: ConsentIntent; readonly locale: CatalogLanguage }): Promise<'granted' | 'conflict' | 'failed'>;
  compensate(requestId: string): Promise<Confirmation | 'failed'>;
  categories(): readonly string[];
  readonly captureApproved: boolean;
  readonly clientVersion: number;
  newRequestId(): string;
  settle(requestId: string, outcome: ConsentOutcome): void;
}

export interface ConsentAdapterDeps {
  readonly api: ConsentApi;
  readonly clientVersion: number;
  readonly categories: readonly string[];
  /** CONSENT_CAPTURE_APPROVED: false until M4. */
  readonly captureApproved?: boolean;
  /** Shows P5's modal route (the composition root navigates to `P5.consent`). */
  readonly present: () => void;
  /** Removes it once the request settled. */
  readonly dismiss: () => void;
  readonly session?: ConsentSession;
  readonly owed?: OwedStore;
  /** T_timeout (§0.5): 30 s or less. */
  readonly timeoutMs?: number;
  readonly newRequestId?: () => string;
}

export interface ConsentAdapter {
  readonly port: ConsentPort;
  readonly modal: ConsentModal;
}

export const CONSENT_TIMEOUT_MS = 30_000;

const TIMEOUT = Symbol('timeout');

function bounded<T>(work: Promise<T>, ms: number): Promise<T | typeof TIMEOUT> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(TIMEOUT), ms);
    work.then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(TIMEOUT); },
    );
  });
}

/** A v4 UUID: an idempotency key, not a secret. Uses the platform's random source when there is one. */
export function randomRequestId(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const h = Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const CONFIRMATIONS: readonly string[] = ['compensated', 'notRecorded', 'alreadyWithdrawn', 'superseded'];

export function createConsentAdapter(deps: ConsentAdapterDeps): ConsentAdapter {
  const ms = Math.min(deps.timeoutMs ?? CONSENT_TIMEOUT_MS, CONSENT_TIMEOUT_MS);
  const captureApproved = deps.captureApproved ?? false;
  const newRequestId = deps.newRequestId ?? randomRequestId;
  const session = deps.session ?? { epoch: () => 0, uid: () => null };

  type Active = { requestId: string; intent: ConsentIntent; epoch: number; uid: string | null; initial: StatusRead; resolve: (o: ConsentOutcome) => void };
  let active: Active | null = null;
  let declinedKey: string | null = null;
  const declined = new Set<ConsentIntent>();
  let owedFlight: Promise<'clear' | 'blocked'> | null = null;

  /** REG-041's per-session memory: cleared when the session (epoch or uid) moves. */
  const suppressFor = () => `${session.epoch()}:${session.uid() ?? ''}`;
  const declinedSet = () => {
    const key = suppressFor();
    if (key !== declinedKey) {
      declined.clear();
      declinedKey = key;
    }
    return declined;
  };

  async function readStatus(): Promise<StatusRead> {
    const r = await bounded(deps.api.fetchStatus(), ms);
    if (r === TIMEOUT || !r.ok) return { ok: false };
    return { ok: true, granted: r.data.granted, stale: r.data.staleVersion, currentVersion: r.data.currentVersion };
  }

  async function sendCompensate(requestId: string): Promise<Confirmation | 'failed'> {
    const uid = session.uid();
    if (uid !== null && deps.owed) deps.owed.set(uid, requestId); // before the first send (RA-128)
    if (!deps.api.compensate) return 'failed';
    const r = await bounded(deps.api.compensate(requestId), ms);
    if (r === TIMEOUT || !r.ok || !CONFIRMATIONS.includes(r.answer)) return 'failed';
    if (uid !== null && deps.owed) deps.owed.remove(uid);
    return r.answer;
  }

  function settleOwed(): Promise<'clear' | 'blocked'> {
    const uid = session.uid();
    const requestId = uid !== null && deps.owed ? deps.owed.get(uid) : null;
    if (uid === null || requestId === null) return Promise.resolve('clear');
    if (owedFlight) return owedFlight;
    owedFlight = sendCompensate(requestId)
      .then((a) => (a === 'failed' ? ('blocked' as const) : ('clear' as const)))
      .finally(() => { owedFlight = null; });
    return owedFlight;
  }

  /** Settles a standing marker first (rule 6), then one fresh GET. */
  async function check(): Promise<StatusRead> {
    if ((await settleOwed()) === 'blocked') return { ok: false };
    return readStatus();
  }

  const port: ConsentPort = {
    async request({ intent, origin }: { readonly intent: ConsentIntent; readonly origin: ConsentOrigin }): Promise<ConsentOutcome> {
      if (active !== null) return 'unknown';
      if (origin === 'auto' && declinedSet().has(intent)) return 'declined';
      const epoch = session.epoch();
      const uid = session.uid();
      const requestId = newRequestId();
      return new Promise<ConsentOutcome>((resolve) => {
        const slot: Active = { requestId, intent, epoch, uid, initial: { ok: false }, resolve };
        active = slot;
        void check().then((initial) => {
          if (active !== slot) return;
          if (session.epoch() !== epoch || session.uid() !== uid) {
            active = null;
            resolve('unknown');
            return;
          }
          if (initial.ok && initial.granted && !initial.stale && typeof initial.currentVersion === 'number' && Number.isSafeInteger(initial.currentVersion) && initial.currentVersion > 0) {
            active = null;
            resolve('proceed');
            return;
          }
          active = { ...slot, initial };
          deps.present();
        });
      });
    },
    async status(): Promise<ConsentStatus> {
      const uid = session.uid();
      const owed = uid !== null && deps.owed ? deps.owed.get(uid) !== null : false;
      const r = await readStatus();
      if (!r.ok || typeof r.currentVersion !== 'number' || !Number.isSafeInteger(r.currentVersion) || r.currentVersion <= 0) {
        return { grant: 'unknown', owed, currentVersion: null };
      }
      return { grant: !r.granted ? 'none' : r.stale ? 'stale' : 'current', owed, currentVersion: r.currentVersion };
    },
    categories: () => deps.categories,
    settleOwed,
  };

  const modal: ConsentModal = {
    current: () => (active === null ? null : { requestId: active.requestId, intent: active.intent, initial: active.initial }),
    read: check,
    async grant({ requestId, intent, locale }) {
      if (!captureApproved || !deps.api.grant) return 'conflict';
      const r = await bounded(deps.api.grant({ requestId, intent, locale, clientVersion: deps.clientVersion }), ms);
      if (r === TIMEOUT) return 'failed';
      if (!r.ok) return r.status === 409 ? 'conflict' : 'failed';
      return r.data.granted && !r.data.staleVersion ? 'granted' : 'failed';
    },
    compensate: sendCompensate,
    categories: () => deps.categories,
    captureApproved,
    clientVersion: deps.clientVersion,
    newRequestId,
    settle(requestId, outcome) {
      const a = active;
      if (a === null || a.requestId !== requestId) return;
      active = null;
      const moved = session.epoch() !== a.epoch || session.uid() !== a.uid;
      const final: ConsentOutcome = moved ? 'unknown' : outcome;
      if (final === 'declined') declinedSet().add(a.intent);
      deps.dismiss();
      a.resolve(final);
    },
  };

  return { port, modal };
}
