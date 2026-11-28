## compliance-auditor
# P7 Body — G1 compliance brief (B2, wave 1)
Input SHA `4bc06ef61f4541815983d8ce86d555785bf6bfb3`.

## External surfaces
- GET `/api/pulse/state` (gated by C-P7-1).
- Health Connect reads and record origins (C-P7-3).
- Live BLE heart rate shown on the phone only (ruling 109).
- Garmin, lab fixture only: "Garmin" as text and "Body Battery™".
- The strip.
- The held AI and medical lines.

## MUST
1. **Numbers and the headline need a current grant**, enforced on the server (C-P7-1, `requireConsent`) and failing closed on the client.
2. **Watch values are owner-only numbers** (ruling 109, ADR-0019 planned).
3. **Readiness is dropped** (BE-013).
4. **Garmin rows stay hidden in app builds** until a `garminLinked` fact exists (X10).
5. **The lab Garmin fixture:**
   - the text attribution "Garmin" sits beside or beneath the section heading, above the fold at font 2.0;
   - "Body Battery™" is exact;
   - no Garmin logo (DEC-194 item 60).
6. **The source line** names "via Health Connect", plus the origin app only for categories this phone read. A package ID is never shown, and there is never a "from" clause on BLE rows.
7. **Health Connect actions.** The app-permissions link is shown when a Health Connect source exists (CMP-070). The insufficient-access state is named (CMP-071). Health Connect data is "personal and sensitive user data" (Play "Health Content and Services"), so nothing is logged or persisted.
8. **Consent and integrations actions** are reservedPlaces until P5 and P6 exist. There is no dead-end action.
9. **The headline words** come from a closed `Map` keyed from `affect`. No clinical or stress-domain wording, with a G5 copy check (CMP-086).

## MUST NOT
- Drift or alerts, confidence or coverage numbers, value colour, gauges, SpO₂, respiration or stress.
- Pull-to-refresh.
- "Not shared by your watch" or a Garmin prompt to a non-Garmin user.
- `QUERY_ALL_PACKAGES` or `<queries>`.

## Findings
- **CA-B2-10 (P2, NEEDS CHANGE, spec).** The spec says origins are "labelled through PackageManager". Charter C-P7-3 says "a closed client table of known apps". Align the spec on the charter's table:
  - The Play Permissions policy restricts `QUERY_ALL_PACKAGES`. That clause was not re-fetched today, so it is UNVERIFIED.
  - On Android 11 and later, a label lookup without package visibility fails. An unknown app therefore gives "via Health Connect".
  - P7-C option C stays limited to the lab and the Israel stage.
- **CA-B2-11 (P3, NEEDS CHANGE, spec).** The R key `body.garmin.readiness` ("held for later") contradicts "Readiness dropped" (BE-013). Remove it.
- **CA-B2-12 (P1, UNVERIFIED, binds at the cutover).**
  - The charter's "the Garmin device model cannot be drawn" may conflict with the Garmin API Brand Guidelines. A secondary snippet says the device model is shown when the API supplies it, and Garmin is named otherwise.
  - Read the official PDF, https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf, before any Garmin row leaves the lab. That reading is the Garmin pre-clearance at G5.
  - Reports of a Garmin developer API pause (September 2026, secondary) bear on BE-030 and BE-031.
- **CA-B2-13 (P2, ledger).** CMP-008 is added via the strip on P7.
- **CA-B2-14 (cross-batch to B3, P5).** Ruling 115 puts the AI line in the health-consent hash. If P5 uses the shared `legal.aiDisclosure.short`, any edit to it for P2, P4 or P7 forces re-consent. P5 should hash a versioned copy of its own.

## Verdict per surface @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
| Surface | Verdict |
|---|---|
| Grant gate | COMPLIANT as chartered (C-P7-1 owed before any non-owner build) |
| Health Connect source and links | NEEDS CHANGE (CA-B2-10) |
| Garmin | NEEDS CHANGE (CA-B2-11) + UNVERIFIED (CA-B2-12); app builds hide it |
| Headline and claims | HALT CMP-086 until G5 |
| Strip | HALT CMP-008 |

HALTs for `gates.json`: CMP-086, CMP-008 (strip).
## regulatory-researcher
# P7 · Body · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

B2 common part: the P2 brief §0, incorporated by reference.

## 1. Facts at 4bc06ef
- **The route still has no consent gate:** `router.get('/state', auth, getPulseState)` (`backend/app/routes/pulse.js:7`).
- **Drift is still sent** (`backend/app/controllers/pulseController.js:105`, `:171`).
- **The legacy labels** are remapped only on the client (`stateDisplayVocabulary.ts`, J18, at 306b746).
- **Item 109 rulings:**
  - (a) watch values are owner-only numbers;
  - (b) the live heart rate is shown on the phone and not sent;
  - (c) raw heart rate is removed from unused messages.
- **After the cutover, testers can hold grants** (P2 brief §0.3). P7's numbers then reach people other than the owner, each seeing only their own.

## 2. MUST
- **P7-M1. Enforcement in two places.** The server gate C-P7-1 plus fail-closed rendering on the client, before any non-owner build (REG-026, REG-250; item 108's principle). A consent-store failure gives a 5xx, never a 200 with data.
- **P7-M2. Drift is removed from the response** (DEC-072, still OPEN, so T9 fires). No alert of any kind (REG-077).
- **P7-M3. The headline.**
  - "Read as {word}" from a closed Map keyed from `affect` only.
  - The `emotional` domain and off-list values fall to the fallback.
  - No headline from the legacy status, never tinted, never the state ID (REG-076, REG-081, REG-083).
- **P7-M4. Legal lines.** The held AI line sits beside the headline. Each held medical line appears exactly once, and none is truncated at 2.0.
- **P7-M5. Confidence** is one word from `affect.confidence`, never coverage, and absent without `affect`.
- **P7-M6. Numbers** are plain, with units. No ranges, "normal", value colours, verdicts or trends. No morning buckets. No readiness (REG-078, REG-084, REG-226).
- **P7-M7. The live heart rate (item 109(b))** comes only from the phone, only with a current grant and an open lane, and within the DEC-087 limit.
  - It is never sent, logged or persisted (A9).
  - On-device display is still processing under the grant (counter-case C4).
- **P7-M8. The source line.** "From {app} via Health Connect" appears only for an origin this phone read. It is never on BLE or Garmin rows (REG-217; s.2).
- **P7-M9. No-grant and stale-grant states.** A neutral R explanation, with no action until P5 can record a grant. After the cutover, one plain action and no repeated prompting (REG-036, REG-041).
- **P7-M10. Garmin is hidden in B2.** When it is shown: a text credit, "Body Battery™" locked, its values owner-only under item 109(a). Its categories wait for a re-consent (item 23).

## 3. MUST NOT
- No SpO₂, respiration or stress.
- No "Open Garmin Connect" for someone who does not use Garmin.
- No history charts.
- No `%` node.

## 4. Findings
- **RB2-P7-1 · Medium · charter.** C-P7-1's prerequisites list DEC-080, DEC-072 and ADR-0019 but not item 109. Item 109 is the owner's answer that DEC-080 records.
  - Fix: record DEC-080 with item 109's three parts before C-P7-1 and the P7 batch PR (T9). Items (a) and (b) also constrain ADR-0019's text.
- **RB2-P7-2 · Low · spec §2.** The "Now" row exists only if ש1 does not bar the BLE feed's path. Under either reading, the P7 display itself sends nothing. Keep the row, and the P7-17 filmstrip, under P7-M7.

## 5. OPEN
- **P7-O1. REG-002** (is the nine-rule classifier an AI system?). Moot for display: the headline comes from `affect` only.
- **P7-O2. REG-221 (HBNR personal health record).** Not engaged on item 27; it attaches if item 27 proves wrong.
- **P7-O3. REG-260, REG-080, REG-211 (medical or not):** P7's copy sets the intended purpose.
- **P7-O4. P7-C option B (a server-side origin)** is a T4 change and the owner's (c) before any multi-device launch.

## 6. Strings
- **Held R:** `legal.aiDisclosure.short`, `legal.medical.*`, with HE twins at M4.
- **R ▢:**
  - `body.state.readAs`, `state.word.*` (no `emotional` domain), `state.fallback`;
  - `body.confidence.*`;
  - `body.consent.required.title`, `body.consent.stale.title`;
  - `body.garmin.readiness` (held).
- **Locked:** `body.garmin.bodyBattery`.
- **N with a G5 condition:** `body.empty.*`, `body.section.*`, `body.access.partial`.
- **N:** metric names, units, `body.refresh*`, `body.error.*`, `body.source.*` (under P7-M8).

## 7. Device storage
- None. Memory only (C-P7-2).

## 8. By market
- **Israel:** s.3 (special-sensitivity health information); s.13 access is consistent with showing a person their own data; no treatment claim (OD-3).
- **EU grade:** Art. 9(2)(a); REG-075 to REG-081 and REG-084.

## 9. HALTs on this page (the compliance-auditor's; for gates.json)
- CMP-086

**Pre-cutover legal conditions (not HALTs):** C-P7-1 deployed; DEC-080 and DEC-072 recorded; ADR-0019.

## 10. What I am not saying
- I do not say P7 is a personal health record, a medical device, or wellness.
- I do not say on-device display falls outside privacy law.
## resilience-auditor
# P7 · Body: G1 resilience brief (B2, wave 1)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. CH and SP as in the P2 brief. B2 §0's findings and tests (P2 brief) apply; RA-61, RA-62, RA-94 and RA-95 bear on P7.

## 1. State matrix (QA ids)

| State | Expected | QA | Proof tier |
|---|---|---|---|
| no grant (`consent_required`); stale grant (`consent_stale`) | no number, no headline; neutral R line; no action in B2 | QA-020, P7-M8 | store table + G11e lab |
| a renewal refused after an unclear send (ruling 115) | no-grant state; last-good data cleared, never shown | QA-020, item 115 | store table |
| any other 403 (HTML, proxy, WAF) | `server` error, never consent | QA-003, RA-73 | store table |
| consent store down on the server | 5xx, never 200 with data | C-P7-1 | backend |
| loading (refreshing) | data stays; ProgressText after 400 ms; read bounded by T_timeout | QA-001, QA-009, RA-74 | shadow.pulseRefreshBounded |
| slow / hung | ends within the bound; the next refresh reaches the network; a late answer dropped by epoch | QA-009 | same |
| network error / offline | InlineNotice, retry; last data with its age | QA-006, QA-008, QA-005 | G11e |
| malformed | fail closed; never a render exception | QA-147 | seeded fuzz |
| partial; HC only; BLE only; full | honest-empty per field; never a dash, 0 or % | QA-004, QA-148 | 2^n null table |
| implausible value (0, negative, absurd) | absent | QA-004, RA-83 | bodyModel |
| stale data; clock skew | age = max(0, now − t); invalid → no age; rate window on a monotonic clock | QA-005, RA-82 | bodyModel + setSystemTime |
| live HR | only while the lane runs a feed and within DEC-087's limit; never a live region; source "Heart-rate sensor" | QA-005, QA-102, RA-62 | shadow.liveHrLiveness |
| withdrawal at foreground | numbers and headline cleared at once | QA-020 | jest; device after 2026-12-18 |
| uid change, or an in-flight read at logout | cleared; a late read never lands | QA-019, RA-51 | shadow.pulseCrossAccount |
| Garmin values arriving unfenced | no Garmin row and no Readiness, whatever the payload holds | CMP-051, P7-E | parse test |
| HC origin unknown | "via Health Connect", never a package id | RA-76, RA-99 | bodyModel |
| 200% font; RTL; 320 dp; ≥ 600 dp; reduced motion; battery saver | legal lines in full; numerals isolated | QA-010..016, QA-136 | G11e |

## 2. Stress and boundary cases
- Payload fuzz: wrong types, null prototypes, own `__proto__` keys, 1 MB strings, extra keys, `morning` present → 0 render exceptions.
- 200 / 403 consent_required / 403 consent_stale / 403 with HTML / 429 with Retry-After / 500 / a network error / a body that is not JSON.
- `jest.setSystemTime(−1 day)` mid-window → refresh is not frozen. A future `computedAt` → age 0.
- A focus storm (10 focus events in 1 s) → 1 fetch.
- Logout while a read is in flight, then B signs in and gets a 403 → A's numbers are never on screen for B.

## 3. Findings
- RA-51 S0 EXPOSED: charter-closed by C-P7-2 (CH:636), but its landing site is missing (RA-95, P2 brief).
  - Still open at `mobile/KokonadaHealth/src/experience/pulse/pulseStateStore.ts:36-37` (keeps last-good on every failure) and `mobile/KokonadaHealth/src/experience/profile/profileServices.ts:26-44` (never resets it).
  - C-P7-1 deploys only after this lands (CH:631).
  - pin: `shadow.pulseCrossAccount.test.ts` (below).
- RA-52 S1 EXPOSED: the same landing gap. `profileServices.ts:38` resets the track but not the cover pair, and `orchestrator.clear()` is called only at `:50`. pin: `shadow.pulseCrossAccount.test.ts` case 3.
- RA-73, RA-74, RA-82, RA-83: charter-closed (CH:634-637,651). pin: `shadow.pulseRefreshBounded.test.ts` (below), plus the store table.

RA-99 S2 INTRODUCED — SP:654 against CH:638-641 — the spec labels the origin "through PackageManager", but the charter forbids it.
- The charter says a closed client table, with no `<queries>` and no `QUERY_ALL_PACKAGES`.
- A PackageManager label lookup is native (J6). On API 30+, without package visibility, it throws NameNotFound for most packages. So the emulator and the phone can differ, and a mocked lookup passes jest.
- fix: the closed table only. The spec drops "PackageManager".
- pin: bodyModel: a package outside the table → "via Health Connect"; static: no `NativeModules` or `PackageManager` in `src/app/adapters/bodyAdapter.ts` (shadow.b2Closures' adapter scan).

RA-106 S2 PRE-EXISTING — CH:653; SP:636; `backend/app/controllers/pulseController.js:203-204` (read at 306b746) — the server serves `bodyBattery` and `dailyReadiness` with no fence, and v1 renders them.
- The charter hides the Garmin row and drops Readiness, but no test pins that the client drops them when they do arrive.
- fix: `parsePulseState` drops both until `garminLinked` and ADR-0018 allow them.
- pin: a parse test with both present → no Garmin row and no Readiness.

- Ruling 112: P7 must start no Health Connect read. pin: shadow.b2Closures' "no B2 adapter starts a Health Connect read" (P2 brief).
- Ruling 109(a), watch values owner-only: the charter carries it (CH:651-653).
- Ruling 109(c): RA-100 (P2 brief). pin: `backend/tests/shadow.noRawHrToClient.test.js` (below).

## 4. Required captures
- **jest and backend:**
  - the tests below;
  - the store table;
  - parsePulseState fuzz;
  - labelKeys (every taxonomy domain and band; prototype keys → fallback; nothing reads `stateVector.confidence`);
  - the bodyModel 2^n table;
  - 0 `/\d+\s?%/` nodes;
  - C-P7-1's backend tests;
  - P7's ROUTE_FIXTURE and the single-flight focus refresh.
- **G11e, lab, fake BodyPort:** P7-01..P7-23.
- **G11e at the cutover, staging backend:**
  - an account without a grant → the neutral state, no numbers;
  - airplane mode → the network error with the last data and its age;
  - a backend that never answers (proxy stall) → the refresh ends within T_timeout and the next one goes out (RA-74).
- **Owed after 2026-12-18, emulator only (ruling 114):**
  - two staging accounts on one AVD (A with a grant and data, B without) → after the switch, none of A's numbers (RA-51);
  - a withdrawal through the API, then foreground → the numbers are gone (QA-020).
- **G11P, on the owner's existing grant only:**
  - a real Health Connect read with its origin, or none (RA-99);
  - a BLE reading with its source and age, and its expiry when the strap is removed (RA-62);
  - a real network error;
  - a withdrawal made on another device, if the owner chooses to run it.

## 5. Proposed tests

```ts
// shadow.pulseCrossAccount.test.ts
// RA-51 (S0, EXPOSED), RA-52, RA-95 · QA-019, QA-097, QA-020: account A's readings, queue and cover never outlive A's
// session on this phone. At 4bc06ef the logout teardown (profileServices.ts:26-44) never resets pulseStateStore, whose
// refresh keeps the last good data on any failure (pulseStateStore.ts:36-37), never calls orchestrator.clear() and never
// clears the cover pair (:38). Drives the REAL composition (profileServices → ProfileController → wipeLocalSession) over
// a fake backend. Only the harness lines may adapt to the jest preset. RED at 4bc06ef.
export {};

jest.mock('../experience/playback/playbackServices', () => ({
  player: { dispose: jest.fn(async () => {}), connect: jest.fn(async () => true) },
  kokoSocket: { disconnect: jest.fn() },
  orchestrator: { clear: jest.fn(), resume: jest.fn() },
}));

const A = { id: 'aaaaaaaaaaaaaaaaaaaaaaaa', displayName: 'A', email: 'a@x.io' };
const B = { id: 'bbbbbbbbbbbbbbbbbbbbbbbb', displayName: 'B', email: 'b@x.io' };
const A_PULSE = {
  stateVector: { status: null, confidence: null, computedAt: null },
  vitals: { hrv: 61, bodyBattery: null, dailyReadiness: null, restingHeartRate: 53 },
  sleep: { lastNight: { deep: 80, light: 200, rem: 90, date: '2026-11-23' }, updatedAt: null },
  lastAnalyzed: null,
  sampleCount: 9,
};

type Answer = { status: number; body: unknown };
let mockPulse: () => Answer | Promise<Answer> = () => ({ status: 200, body: A_PULSE });

function installFakeBackend(): void {
  (global as any).fetch = jest.fn(async (url: string, init: { method?: string } = {}) => {
    const method = init.method ?? 'GET';
    const path = String(url).replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const json = (a: Answer) => ({ ok: a.status < 400, status: a.status, json: async () => a.body });
    if (method === 'GET' && path === '/api/pulse/state') return json(await mockPulse());
    if (method === 'GET' && path === '/api/consent/status') return json({ status: 200, body: { granted: false, staleVersion: false, currentVersion: 1 } });
    if (method === 'POST' && path === '/api/auth/logout') return json({ status: 200, body: {} });
    return json({ status: 404, body: {} });
  });
}

function load() {
  jest.resetModules();
  return {
    profileController: require('../experience/profile/profileServices').profileController,
    pulseStateStore: require('../experience/pulse/pulseStateStore').pulseStateStore,
    currentUserStore: require('../auth/currentUser').currentUserStore,
    nowPlayingStore: require('../experience/playback/nowPlayingStore').nowPlayingStore,
    services: require('../experience/playback/playbackServices'),
  };
}

beforeEach(() => { installFakeBackend(); mockPulse = () => ({ status: 200, body: A_PULSE }); });

describe("shadow · RA-51/RA-52 · A's data never outlives A's session on this phone", () => {
  it("logout clears A's readings, and B's 403 does not bring them back", async () => {
    const w = load();
    w.currentUserStore.getState().setUser(A);
    await w.pulseStateStore.getState().refresh();
    expect(w.pulseStateStore.getState().data?.vitals.restingHeartRate).toBe(53); // control

    await w.profileController.logout();
    expect(w.pulseStateStore.getState().data).toBeNull();

    w.currentUserStore.getState().setUser(B);
    mockPulse = () => ({ status: 403, body: { error: 'consent_required' } });
    await w.pulseStateStore.getState().refresh();
    expect(w.pulseStateStore.getState().data).toBeNull();
  });

  it("a read of A's still in flight at logout never lands after it", async () => {
    const w = load();
    w.currentUserStore.getState().setUser(A);
    let release!: (a: Answer) => void;
    mockPulse = () => new Promise<Answer>((r) => { release = r; });
    const inFlight = w.pulseStateStore.getState().refresh();
    await new Promise((r) => setImmediate(r));

    await w.profileController.logout();
    w.currentUserStore.getState().setUser(B);
    release({ status: 200, body: A_PULSE });
    await inFlight;

    expect(w.pulseStateStore.getState().data).toBeNull();
  });

  it("logout clears A's queue and A's cover pair", async () => {
    const w = load();
    w.nowPlayingStore.getState().setCover('file:///cover-a.jpg', 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa');
    await w.profileController.logout();
    expect(w.services.orchestrator.clear).toHaveBeenCalledTimes(1);
    expect(w.nowPlayingStore.getState().coverUri).toBeNull();
    expect(w.nowPlayingStore.getState().coverTrackUri).toBeNull();
  });
});
```

```ts
// shadow.pulseRefreshBounded.test.ts
// RA-74 (S1, EXPOSED) · QA-009, QA-003: a Body refresh that never answers still ends. The single-flight `loading` flag
// (pulseStateStore.ts:27) has no bound, so one hung fetch blocks every later refresh until the process dies. The
// fetcher ignores every signal (as FakeApi.never() does), so only a bound inside the store can end it. RED at 4bc06ef.
export {};

import { createPulseStateStore } from '../experience/pulse/pulseStateStore';

const CEILING_MS = 30_000; // DEC-087's T_timeout must be at or under this

afterEach(() => { jest.useRealTimers(); });

describe('shadow · RA-74 · a hung refresh ends, frees the flight, and its late answer is dropped', () => {
  it('ends within the ceiling; the next refresh reaches the network; the abandoned answer never lands', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const resolvers: Array<(v: unknown) => void> = [];
    const fetcher = jest.fn(() => new Promise<any>((r) => { resolvers.push(r); }));
    const store = createPulseStateStore(fetcher);

    void store.getState().refresh();
    await jest.advanceTimersByTimeAsync(CEILING_MS);
    expect(store.getState().loading).toBe(false);

    void store.getState().refresh();
    await jest.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledTimes(2);

    resolvers[0]({ ok: true, data: { marker: 'abandoned' } });
    await jest.advanceTimersByTimeAsync(0);
    expect(JSON.stringify(store.getState().data ?? null)).not.toContain('abandoned');
  });
});
```

```js
// backend/tests/shadow.noRawHrToClient.test.js
'use strict';
// RA-100 (S2, INTRODUCED) · ruling 109(c), DEC-080, QA-095: the server stops sending the raw heart rate in messages no
// screen uses. biometricHandler emits `biometric_ack {normalized}` (biometricHandler.js:1920), whose reading carries the
// heart rate (pinned today by biometricHandler.pipeline.test.js:2034-2044, which C-P2-6 retires with a signed entry),
// and `recalibration_pending {delta}` (:2094). A static scan of every literal emit payload under app/sockets: RED at
// 4bc06ef on those two lines. A renamed key passes a static scan, so the behavioural half is C-P2-6's handler test.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'app', 'sockets');
const VITAL_KEYS = /\b(normalized|heartRate|hr|bpm|delta|restingHeartRate|hrv|stableHR)\b/;

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return files(p);
    return e.name.endsWith('.js') ? [p] : [];
  });
}

describe('shadow · RA-100 · no socket message to the client carries a raw heart value', () => {
  it('the scan reads the socket sources (vacuity guard)', () => {
    expect(files(ROOT).length).toBeGreaterThan(0);
  });

  it('no literal emit payload names a vital', () => {
    const offences = [];
    for (const f of files(ROOT)) {
      const src = fs.readFileSync(f, 'utf8');
      const re = /\.emit\(\s*['"]([a-z_]+)['"]\s*,\s*\{([^}]*)\}/g;
      let m;
      while ((m = re.exec(src)) !== null) {
        if (VITAL_KEYS.test(m[2])) {
          const line = src.slice(0, m.index).split('\n').length;
          offences.push(`${path.relative(ROOT, f)}:${line} ${m[1]}`);
        }
      }
    }
    expect(offences).toEqual([]);
  });
});
```

## 6. False-green traps
- A store test that builds a fresh store per case never meets RA-51. Drive the real teardown.
- FakeApi ignores AbortSignal. An AbortController-only bound never fires against `.never()`.
- Modern fake timers fake Date, so a refresh window on `Date.now` passes timer tests. For RA-82, use `jest.setSystemTime` with timers not advanced.
- `PulseScreen.test.tsx` mocks the store, so it never runs refresh.
- Garmin rows tested only with null values (RA-106).
- A mocked PackageManager label lookup (RA-99).
- `biometricHandler.pipeline.test.js:2034-2044` pins the raw HR echo that ruling 109(c) removes (RA-100).

## 7. NOT VERIFIED
- RA-51 S0 EXPOSED, on a device. Needs shadow.pulseCrossAccount green, then the two-account cutover G11e, owed after 2026-12-18 on the emulator (ruling 114).
- RA-74 S1, on a device. Needs the cutover G11e stall row.
- RA-106 S2: whether Garmin values reach production payloads today. Needs a read-only production count (the owner, via /db) or a backend test, then compliance on CMP-051.
- RA-94 S1: what P7's live HR row may do under ruling 109's scope. Needs the owner's answer.

QA P7: CHANGES
