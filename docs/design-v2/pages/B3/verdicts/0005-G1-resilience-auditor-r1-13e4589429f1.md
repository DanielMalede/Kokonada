RUN: effort max · H 4bc06ef61f4541815983d8ce86d555785bf6bfb3 · 2026-11-28 UTC
EVIDENCE: backend not handed (planning gate, no B3 code exists) · mobile not handed (same) · CI on H: none applies (no diff under review) · NOT EXERCISED: every B3 hop. The pages, ports, adapters, B3X-1, B3X-2 and the contract paths C-P5-1..5, C-P6-1..4, C-P8-1, C-P9-1..5, C-P14-1..2 do not exist. Every statement below comes from reading sources at the cited lines.

This brief updates my 2026-11-25 draft (`Kokonada-private/design-v2/B3_PK_resilience_QA_2026-11-25.md`). It checks the wave-1 charters and specs against rulings 108-115 (Rounds 25 and 26), DEC-195..198 and DEC-192 rulings 6 and 9-17.

=== BEGIN P5 brief-resilience ===
# P5 · Consent · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## How to read this brief
- **Path roots:**
  - `m/` = `mobile/KokonadaHealth/`
  - `be/` = `backend/`
  - `CH` = `Kokonada-private/design-v2/B3_round1/architect_G0_at_4bc06ef.txt`
  - `SP` = `Kokonada-private/design-v2/B3_round1/designer_G0_G4_at_4bc06ef.txt`
  - `RUL` = `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`
  - `DRAFT` = `Kokonada-private/design-v2/B3_PK_resilience_QA_2026-11-25.md`
- **Citations:**
  - Code read in the `design/v2-b1` worktree at 4bc06ef carries no mark.
  - Code cited only from DRAFT, which was read at b4416eb, is marked "(b4416eb)". G9 re-reads those lines.
- **Origin labels:**
  - INTRODUCED: the charters or specs create the risk.
  - EXPOSED: they make a defect on main reachable, or worse.
  - PRE-EXISTING: the defect is on main and the plan leaves it alone.
- **IDs:**
  - RA ids continue from DRAFT (RA-93..125). The new ones here are RA-126..144.
  - QA-181..188 are DRAFT's proposals. QA-189..192 are new proposals. The registry is frozen, so all of them are proposals.
- **Section S** holds the shared base for all five pages. The P6, P8, P9 and P14 briefs cite it.

## S. Shared base: findings for all five pages
- **RA-94 S1 INTRODUCED · CH:57-62 · B3 adapters have no rule for the next account.**
  - Status: the fix is adopted in CH §0.4. The pin `shadow.b3AdapterEpoch` is owed.
  - It still depends on B1's boot machine subscribing to `authSession.subscribe` (`m/src/auth/authSession.ts:136`). A production caller was not re-verified at 4bc06ef.
  - Every B3 timer must go through `adapterEpoch.ts`: P5's ack hold, P6's connected hold, the Garmin attempt, and P9's done notice.
- **RA-95 S1 INTRODUCED · CH:121-128 · The consent port contract.**
  - Status: the five rules are adopted. Pin: `shadow.consentPortContract` plus one caller table per call site.
  - Amended by RA-134: the outcome before M4 is `unavailable`, never `declined`.
- **RA-96 S1 EXPOSED · CH:64-71 · Unbounded calls.**
  - Status: T_timeout = 30 s through a timer race is adopted. Pin: `shadow.rightsBounded`.
  - Amended by RA-141: a streamed export is bounded by inactivity, not by its total length.
  - The claim that OkHttp has 0 ms timeouts (`m/src/auth/session.ts:25-27`, b4416eb) was not re-verified on RN 0.88.1. The bound must not depend on it either way.
- **RA-97 S2 INTRODUCED · CH:73-77, SP:67 · Intl members Hermes may not ship.**
  - Status: adopted. Segmenter is banned too.
  - The Hermes build changed with RN 0.88.1 (#308). The G11e probe must run on the 0.88.1 release build, not 0.86's.
- **RA-98 S2 INTRODUCED · CH:136-143 · The Living background signal.**
  - Status: adopted under B′.
  - RA-136 is a new hole in B′ itself.
- **RA-99 S2 INTRODUCED · SP:38-46 · Dialog height and close tap-through.**
  - Status: adopted (maximum height, pinned actions, close tap-through guard).
  - RA-135 is the missing open guard.
- **RA-135 S1 INTRODUCED · SP:44 (the guard covers the close only) · The press that opens a destructive Dialog can confirm it.**
  - B3 Dialogs open under the finger from a row or button: Delete account and Withdraw age-check consent (P9, ruling 113: one row, one dialog, deletion in two taps), Withdraw consent (P9), and the Disconnects (P6).
  - The actions are pinned and full width, so the second tap of a double tap can land on the confirming action as the Dialog appears.
  - With P9-H A (CH:1184-1192, ruled by item 113), that one gesture deletes the account. This is data loss under a realistic condition, and no test catches it.
  - **Fix:**
    - Both actions ignore presses until the open fade ends, plus 300 ms (the same constant as the close guard).
    - A confirm runs at most once per open.
    - SP §0.4 states this beside the close guard.
  - **Pin:** `m/src/__tests__/shadow.dialogOpenGuard.test.ts` (in the P9 brief).
  - **G11e:** `adb shell input tap` twice within 100 ms on the P9 Delete row and on the age-consent row → no deleting state, on `-N320` and `-LS` at 2.0. QA-191 (new).
- **RA-140 S2 EXPOSED · RUL:253 (ruling 108); SP:469, :811, :963 · Three drafted lines are false until the server stops processing without consent.**
  - "No health data. Music follows the points you place." (P6), "Kokonada uses no health data." (P9 off) and `about.whatItIs` ("true after BE-264", P14) are true only once BE-264 and BE-266 stop the state estimate and the use of the free-text note for a person without the health consent.
  - Ruling 108 puts that before any build reaches anyone but the owner. No B3 artefact gates its copy on it.
  - **Fix:**
    - Each R key's truth check at M4 names the BE-264 and BE-266 tests.
    - A build that reaches a second person requires both green.
  - **Pin:**
    - The BE-264 and BE-266 backend tests: no consent → no estimate computed, and the note is never read into generation.
    - Cited from the R-key table of P6, P9 and P14.
- **RA-142 S3 INTRODUCED · CH:23 vs CH:86 · RA ids collide across batches.**
  - CH §0.1 cites "RA-121 and RA-158" (B1's later rounds), while CH §0.7 cites "RA-121" (B3's canOpenURL finding).
  - B1 numbered past 92 (RA-158 and RA-168 exist), so B3's RA-93..144 can collide too.
  - **Fix:** outside its own batch brief, a charter, TASKS row or `gates.json` cites a resilience id with its batch, as `B1·RA-121` or `B3·RA-121`.
  - **Pin:** the pre-merge check's grep for a bare `RA-` in `docs/design-v2/pages/B3/**` (a scribe rule).
- **Ruling coverage (shared):**
  - Rulings 110 and 111 (Spotify learning and links) touch no B3 surface: P6's Spotify row is status and Disconnect only. Nothing is owed here.
  - CH §0.9 (CH:99) says DEC-194 items 104-107 are not in the repo at 4bc06ef. The dispatch says main at 5d36d02 holds items 21-107. The batch PR must be re-based on a main that holds them before it presumes item 106. That is NOT VERIFIED by me (I did not read 5d36d02).

## 1. P5 findings
- **RA-128 S1 INTRODUCED · RUL:260 (ruling 112), RUL:263 (ruling 115); CH:401-409 (P5-F B); CH:282-285 (C-P5-5) · The owed-withdrawal marker can withdraw a consent the person gave later.**
  - Ruling 112 keeps a per-account device flag and retries the withdrawal at each launch "until the server confirms no consent".
  - Suppose the person, after the unconfirmed Decline, later taps Agree and the server confirms it (P9 Turn on → P5). The server then never shows "no consent", so the next launch withdraws the new, real grant.
  - By ruling 115 the compensating withdrawal erases everything collected (readings, baseline, learned taste). The result is a lost consent plus data loss, with no test that would catch it.
  - **Fix (C-P5-5, P5-F):**
    - The marker records the ambiguous request (its time, or a request id the server echoes).
    - A later grant that the server confirms for this uid on this device clears the marker.
    - The retry withdraws only when the server's latest grant is not newer than the marker. This needs `grantedAt` or a record id on `GET /api/consent/status`: a T8 wire change, architect.
    - P5's pre-check flushes a pending marker before it presents.
  - This refines ruling 112's wording, so it goes to the owner as question 2.
  - **Pin:** `m/src/__tests__/shadow.owedWithdraw.test.ts`, case "RA-128". QA-189 (new).
- **RA-129 S2 INTRODUCED · CH:406; SP:106; `m/src/prodBootstrap.ts:113,122`; `m/src/health/biometricsWiring.ts:20`; `m/src/experience/connect/connectController.ts:62` · The marker does not gate every health read, and the spec contradicts ruling 112.**
  - P5-F B checks the marker "before every health-lane start" in `healthLaneServices.ts`.
    - The boot sync waits on `healthLane.evaluate` (prodBootstrap.ts:113,122), so it is covered only if `evaluate` reads the marker.
    - The connect flow calls `syncMedicalProfile` directly (connectController.ts:62; v1, but P6's adapter will do the same after `proceed`).
    - C-P6-4's read points (`healthSync.ts`, `fetchHistory.ts`, `restFallback.ts`, `liveHr.ts`) are not listed for the marker.
  - Ruling 112 also says the retry runs "at each launch". The charter names no launch hook.
  - SP:106 still recommends option A (memory only), which ruling 112 rejected.
  - **Fix:**
    - One gate, `healthReadAllowed(uid)` = a current grant ∧ the C-P6-4 switch on ∧ no owed marker, checked at every C-P6-4 read point and in `evaluate`.
    - B1's boot machine runs the retry after the session restores and before `evaluate`.
    - SP:106 is rewritten to the ruling.
  - **Pin:** `shadow.owedWithdraw`, case "RA-129", plus `shadow.hcReadSwitch` (P6 brief).
- **RA-130 S2 INTRODUCED · CH:1057-1066 (C-P9-4), `docs/design-v2/pages/B1/P1/charter.md:304-305` (C9 keeps per-account keys on logout), CH:1102 (P9-I) · A logout leaves the refused grant on the server.**
  - The marker survives logout, because C9 removes per-account keys only on `accountDeleted`. But a signed-out phone cannot send the withdrawal.
  - The server keeps a grant the person refused until the same account signs in on the same phone. A reinstall loses the marker entirely.
  - Meanwhile ruling 108's "with consent" processing continues.
  - **Fix:** P9-I treats a pending owed withdrawal like a running withdrawal. Logout sends it, bounded by T_timeout, before `POST /api/auth/logout`. If it fails, the marker stays.
  - **Pin:** `shadow.owedWithdraw`, case "RA-130". This is owner question 3, because it touches consent integrity.
- **RA-132 S1 INTRODUCED · RUL:263 (ruling 115: the AI line is in the health-consent hash); CH:268-271 (C-P5-3), CH:279 (the AI line is the shared held key P10 uses); SP:116, :209 · An edit to the shared AI key breaks every consent grant.**
  - `legal.aiDisclosure.short` is one heldCopy slot shared by P5, P10 and P11. Ruling 115 now puts it inside P5's text hash, and C-P5-3's archive checks the hash per (version, locale).
  - A wording change made for P10 therefore changes P5's hash with no consent version bump. Every new grant then either fails the archive check (submit_error for every person) or records a hash with no archived text.
  - **Fix:**
    - The archive entry per (version, locale) stores the AI line next to the document.
    - The C-P5-2 lockstep test (`be/tests/consentVersionLockstep.test.js`, planned) also asserts that the catalog's AI key in each locale equals the archived AI line for `CONSENT_SCREEN_VERSION`.
    - Changing the shared key requires a version bump and re-consent, under (c).
    - SP:105 records P5-E as ruled (yes).
  - **Pin:** `be/tests/shadow.consentHashLockstep.test.js` (below), plus the lockstep assertion. QA-190 (new).
- **RA-133 S2 INTRODUCED · CH:268-271; SP:117 ("the rendered blocks are byte-equal to the text the hash covers"); SP:67, CH:92 (the COPY BASE inserts bidi isolates around never-translated names) · Hashing on the device drifts from the server.**
  - If the client hashes what it rendered, the isolates (U+2066-2069), NFD/NFC differences and line endings make its hash differ from the server's.
  - Hermes has no Web Crypto (NOT VERIFIED on 0.88.1), so a client hash needs a JS SHA-256: a J7 dependency or hand-rolled code.
  - **Fix:**
    - The client declares (version, locale) only. The server records the archive's hash for that pair and ignores any client hash.
    - The hash's canonical form is fixed as NFC, isolates stripped, `\n` line endings.
    - A CI lockstep test proves that the shipped catalog equals the archive.
  - **Pin:** `shadow.consentHashLockstep`, the property cases.
- **RA-134 S2 INTRODUCED · CH:311 (`preview_only`: "Back settles `declined`") vs SP:159 (capture_unavailable: "Close or back → `unavailable`") · Back before M4 records a refusal never offered.**
  - Before M4, P5 offers no choice (item 58). `declined` records a refusal the person never made.
  - Under B3X-1 rule 4 it also silences every `origin:'auto'` request for the session.
  - P6 then shows "P5 said why; no re-prompt" (SP:361).
  - **Fix:** one state name. Back and Close settle `unavailable`.
  - **Pin:** a consentModel row (pre-M4 back → unavailable), plus the caller tables (an unavailable outcome → 0 OS asks, and no REG-041 suppression).
- **RA-137 S2 INTRODUCED · RUL:262 (ruling 114: Agree only after the final text, after 2026-12-18, on the emulator); SP:268-273, SP:1049 ("X-3 may tap Agree on test accounts") vs CH:383 (the M4 head only) · The spec's X-3 list taps Agree before the final text.**
  - The spec's X-3 list (a real Agree; airplane mode during submitting then Decline; `am kill` during the ack) needs an Agree, which ruling 114 forbids before the final text.
  - Seeded grants (DEC-192 ruling 10) remain the only pre-M4 route for P6 and P9's X-3 runs. A seeded grant must carry version N and the archive's hash (RA-133), or P5 reads `needs_update` or the archive check rejects it.
  - **Fix:**
    - SP §11 X-3 is split into "before M4: preview_only and seeded grants only" and "M4-approved head, emulator: Agree flows".
    - The seeding fixture writes through the same archive hash.
  - **Pin:** the X-3 manifest field `consentText: proposed|approved@<version>`. A run with Agree and `proposed` is invalid evidence.
- **RA-138 S2 INTRODUCED · RUL:263 (ruling 115: the copy says before the refusal that the compensating withdrawal erases); SP:154-156, :214-215; CH:412 · No state says that this Decline erases.**
  - No drafted state or key says, before the Decline tap, that Decline after an unclear send erases what was collected. `consent.error.submit` and `consent.error.decline` say nothing of erasure.
  - **Fix:** in `submit_error` with intent `renew`, the status slot carries an R line, `consent.error.submit.renewErases`, above the pair.
  - **Pin:** a ConsentPage table: renew × submit_error renders that key before the pair; first × submit_error does not, unless the regulatory-researcher rules otherwise.
- **Carried from DRAFT:**
  - **RA-101 S2:** adopted at CH:302, :310, :317 and SP:158.
  - **RA-102 S2:** adopted at CH:313-327 and SP:127, :149, :153, :157.
  - **RA-103 S2:** adopted at CH:303 and SP:123. The Q-12 co-sign condition is met in the spec.
  - **RA-100:** closes by design. There is no second spelling (SP:231), and CH:279-280 keeps the conditional pin amendment.

## 2. P5 state matrix (G1; each row has a pin or capture)
| QA id (proposed per page) | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P5-01 (QA-137) | loading (`checking`) | nothing for 400 ms, then ProgressText; at 30 s → check_error | consentModel bound row; P5-03 |
| QA-P5-02 | empty | n/a (no list); `ready` renders nothing (B3D-09) | consentPortContract case 1 |
| QA-P5-03 | partial | a document longer than the viewport scrolls; the pair stays visible; no scroll gate (QA-139) | P5-09; QA-139 test |
| QA-P5-04 (QA-140) | stale | `consent_stale` renew framing; ready beats needs_update (RA-101) | consentModel N±1 rows; P5-02 |
| QA-P5-05 (QA-005) | offline | check_error with Close → unknown; submit_error re-reads before the retry; declining → decline_error + marker (ruling 112) | consentModel; owedWithdraw; X-3 airplane mode (M4 head) |
| QA-P5-06 (QA-003, QA-146) | error | check_error, submit_error and decline_error each from codes, never a `message` | b3Closures; P5-03b, P5-05, P5-05b |
| QA-P5-07 (QA-009) | slow | ProgressText at 400 ms; the 30 s bound; a late 201 is dropped by epoch | rightsBounded-style consentModel rows |
| QA-P5-08 (QA-046) | reduced motion | crossfades 150 ms or none; 0 loops on the reduced-motion fake | P5-01-LM; filmstrip |
| QA-P5-09 | battery saver | as reduced motion (low tier); no animation loops | P5-01-DB |
| QA-P5-10 (QA-126, QA-138) | 200% font | the AI line on the first frame; title ≤ 4 lines; labels 1 line; pair heights equal ±0.5 dp | forced-wrap test; P5-01, P5-14 |
| QA-P5-11 | RTL | Decline at the start side by side; Close on the left; version digits isolated | P5-01-DR |
| QA-P5-12 | width 320 | stacked pair; nothing clipped | P5-11 `-N320` |
| QA-P5-13 | large screen and landscape | 560 column; side by side; about 170 dp of document at 2.0 landscape; cutout | P5-12 `-W600`, `-LS` |
| QA-P5-14 (QA-019) | account switch | the modal is removed; settles unknown; a late settle or 201 is dropped | consentPortContract case 3 |
| QA-P5-15 (QA-017) | process death | no settle survives; a marker survives (ruling 112); the next tap pre-checks fresh | owedWithdraw control; X-3 `am kill` (M4 head) |
| QA-P5-16 | pre-M4 | preview_only / capture_unavailable: no pair; back and Close → `unavailable` (RA-134) | consentModel row; P5-08 |

## 3. P5 stress and boundary cases
- **Rapid input:**
  - a double Agree → 1 POST;
  - Decline then Agree inside the exit fade → 0 POSTs;
  - a double "Set up" upstream → one request (rule 3).
- **Versions:** `currentVersion` ∈ {Infinity, 1.5, −1, 0, `"1"`} → check_error. Granted × N±1 → proceed.
- **Races:**
  - the foreground re-check during submitting is suppressed;
  - an ack hold ending in the background delivers on the next active;
  - a withdrawal elsewhere while P5 is open is re-read on foreground.
- **Marker storms (ruling 112):**
  - the retry runs at launch and at foreground, single-flight, with backoff and jitter;
  - a 401 on the retry (the session died) keeps the marker for that uid;
  - deletion removes it (C-P9-4);
  - a later confirmed grant supersedes it (RA-128).
- **Hash (ruling 115):** isolates, NFD and CRLF never change the hash. An AI-key edit without a version bump fails CI (RA-132, RA-133).

## 4. Required captures for P5
- **Jest:**
  - `shadow.consentPortContract`;
  - `shadow.owedWithdraw`;
  - the consentModel table: RA-101, RA-102, RA-134, item 24 rows, bound rows;
  - P5-D's property test over the pre-check, consentModel and the v1 store;
  - forced-wrap and catalog tests;
  - QA-139;
  - the RA-138 renew row;
  - `shadow.b3Closures`.
- **Backend:** `shadow.consentHashLockstep`, plus the AI-line assertion in `consentVersionLockstep.test.js` (held branch).
- **G11e (lab, `consent: fake`):** P5-01..14 as SP:250-267, with TalkBack dumps and bounds at 1.0/1.3/1.5/2.0, plus the open-guard double tap on nothing (P5 has no destructive Dialog).
- **X-3:**
  - before M4: preview_only, and the back → unavailable log;
  - from the M4-approved head only, on the emulator (ruling 114): a real Agree, a 409 by moving the local version, a withdrawal through the API while open, airplane mode during submitting then Decline (marker set; relaunch → one withdraw), and `am kill` during the ack.
- **G11P:** only `ready` on the owner's existing grant (ruling 11). Any prompt is NOT VERIFIED (ruling 16, item 61).

## 5. False-green traps for P5
- The v1 QA-099 pins stay green whatever v2 callers do.
- A marker test whose KV dies with `jest.resetModules`, so the marker never "survives".
- A hash test that hashes the same string twice.
- A pre-M4 test that never presses back.
- X-3 evidence with Agree on a proposed text.

## 6. PROPOSED TESTS (P5)
Both files go in their packages: `m/src/__tests__/` and `be/tests/`. The developer reads them as untrusted. Only the bindings named in each header may adapt.

- **`m/src/__tests__/shadow.consentPortContract.test.ts`:**
  - Full source as DRAFT lines 1080-1175, with one change: `require('../app/adapters/consent')` becomes `require('../app/adapters/consentAdapter')` (CH:235).
  - Add this case at the end of the describe block:
```ts
  it('RA-134: before M4 a request whose modal is closed settles unavailable, and an auto request still presents', async () => {
    const w = await load([STATUS(false), STATUS(false)]);
    const p = w.consentPort.request({ intent: 'enableEstimate', origin: 'user' });
    await flush();
    w.consentPort.settle(w.presented[0].requestId, 'unavailable');
    await expect(p).resolves.toBe('unavailable');
    const auto = w.consentPort.request({ intent: 'enableEstimate', origin: 'auto' });
    await flush();
    expect(w.presented).toHaveLength(2); // REG-041 suppression follows a real decline only
    w.consentPort.settle(w.presented[1].requestId, 'unavailable');
    await expect(auto).resolves.toBe('unavailable');
    w.off();
  });
```

- **`m/src/__tests__/shadow.owedWithdraw.test.ts` (new):**
```ts
// RA-128 (S1, INTRODUCED), RA-129 (S2), RA-130 (S2) · ruling 112 and ruling 115 (Round 26), DEC-194 item 24, C-P5-5 and
// P5-F B, QA-189 (proposed). After an ambiguous grant and a Decline that could not be confirmed, a per-account device
// marker holds an owed withdrawal. It survives process death, it is retried at launch until the server shows no grant,
// and no Health Connect read starts while it stands. A later Agree that the server confirms on this device supersedes
// it, so the retry never withdraws (and, by ruling 115, erases under) a consent given afterwards. Logout sends it first.
// Real AuthSession and consent adapter over FakeApi; the KV is a Map that outlives jest.resetModules, as device storage
// outlives the process. RED until mobile/KokonadaHealth/src/app/adapters/consentAdapter.ts exists. Only
// `configureConsentAdapter`, `grant`, `declineAfterAmbiguous`, `retryOwedWithdrawal`, `healthReadAllowed`,
// `accountAdapter.logout`, their module paths and the outcome kinds may adapt.
export {};
import { FakeApi } from '../testing/api';

const A = { id: 'a'.repeat(24), displayName: 'A', email: 'a@example.invalid' };
const device = new Map<string, string>();
const kv = {
  getString: (k: string) => device.get(k) ?? null,
  set: (k: string, v: string) => { device.set(k, v); },
  delete: (k: string) => { device.delete(k); },
};
const STATUS = (granted: boolean) => ({ granted, staleVersion: false, currentVersion: 1 });
const owedKeys = () => [...device.keys()].filter((k) => /owedWithdraw/.test(k));
const posts = (api: FakeApi, p: string) => api.log.filter((r) => r.method === 'POST' && r.path.startsWith(p)).length;

async function launch(script: (api: FakeApi) => void) {
  jest.resetModules();
  const api = new FakeApi();
  script(api);
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  const { currentUserStore } = require('../auth/currentUser');
  await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
  currentUserStore.getState().setUser(A);
  const consent = require('../app/adapters/consentAdapter');
  consent.configureConsentAdapter({ kv });
  return { api, consent };
}

async function leaveOwedWithdrawal() {
  const w = await launch((api) => {
    api.on('POST', '/api/consent').networkError();        // the Agree whose answer is lost
    api.on('GET', '/api/consent/status').networkError();  // the re-read after Decline fails too
    api.on('POST', '/api/consent/withdraw').networkError();
  });
  await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'ambiguous' });
  await expect(w.consent.declineAfterAmbiguous()).resolves.toMatchObject({ kind: 'unconfirmed' });
  return w;
}

beforeEach(() => { device.clear(); });

describe('shadow · ruling 112 · an owed withdrawal outlives the process, blocks health reads, never cancels a later grant', () => {
  it('control: the marker is written for this account', async () => {
    await leaveOwedWithdrawal();
    expect(owedKeys()).toHaveLength(1);
    expect(owedKeys()[0]).toContain(A.id);
  });

  it('RA-129: in the next process, while it stands, no Health Connect read may start', async () => {
    await leaveOwedWithdrawal();
    const w = await launch((api) => { api.on('GET', '/api/consent/status').networkError(); });
    expect(owedKeys()).toHaveLength(1);
    expect(w.consent.healthReadAllowed()).toBe(false);
  });

  it('at the next launch it is sent when the server still holds the grant, then cleared', async () => {
    await leaveOwedWithdrawal();
    const w = await launch((api) => {
      api.on('GET', '/api/consent/status').replies([{ status: 200, body: STATUS(true) }, { status: 200, body: STATUS(false) }]);
      api.on('POST', '/api/consent/withdraw').reply(200, STATUS(false));
    });
    await w.consent.retryOwedWithdrawal();
    expect(posts(w.api, '/api/consent/withdraw')).toBe(1);
    expect(owedKeys()).toHaveLength(0);
  });

  it('RA-128: a later Agree the server confirms supersedes it; the next launch withdraws nothing', async () => {
    await leaveOwedWithdrawal();
    const again = await launch((api) => {
      api.on('GET', '/api/consent/status').networkError();
      api.on('POST', '/api/consent').reply(201, STATUS(true));
    });
    await expect(again.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'granted' });
    const next = await launch((api) => {
      api.on('GET', '/api/consent/status').reply(200, STATUS(true));
      api.on('POST', '/api/consent/withdraw').reply(200, STATUS(false));
    });
    await next.consent.retryOwedWithdrawal();
    expect(posts(next.api, '/api/consent/withdraw')).toBe(0);
    expect(owedKeys()).toHaveLength(0);
  });

  it('RA-130: logout sends the owed withdrawal before the session is revoked', async () => {
    await leaveOwedWithdrawal();
    const w = await launch((api) => {
      api.on('GET', '/api/consent/status').reply(200, STATUS(true));
      api.on('POST', '/api/consent/withdraw').reply(200, STATUS(false));
      api.on('POST', '/api/auth/logout').reply(200, {});
    });
    const { accountAdapter } = require('../app/adapters/accountAdapter');
    await accountAdapter.logout();
    const order = w.api.log.map((r) => `${r.method} ${r.path}`);
    const withdrawAt = order.findIndex((s) => s.startsWith('POST /api/consent/withdraw'));
    const logoutAt = order.findIndex((s) => s.startsWith('POST /api/auth/logout'));
    expect(withdrawAt).toBeGreaterThanOrEqual(0);
    expect(logoutAt).toBeGreaterThan(withdrawAt);
  });
});
```

- **`be/tests/shadow.consentHashLockstep.test.js` (new):**
```js
'use strict';
// RA-132 (S1, INTRODUCED) and RA-133 (S2, INTRODUCED) · ruling 115 (Round 26: the AI line is in the health-consent hash),
// DEC-194 item 53, C-P5-3, QA-190 (proposed). The approved text for a (version, locale) is one archived entry holding the
// AI line beside the document; its hash covers both; the hash ignores what rendering adds (bidi isolates, NFD vs NFC,
// CRLF); and a grant records the archive's hash for the declared version and locale, never a hash the client sent.
// RED until backend/app/services/privacy/consentTextArchive.js exists. Only the module path and the bindings `ARCHIVED`,
// `entryFor`, `hashEntry` and `recordedHashFor` may adapt.
const fc = require('fast-check');

const archive = () => require('../app/services/privacy/consentTextArchive');
const ISOLATES = /[⁦-⁩]/g;
const canon = (s) => s.normalize('NFC').replace(ISOLATES, '').replace(/\r\n/g, '\n');
const noCr = fc.string().filter((s) => !s.includes('\r'));

describe('shadow · ruling 115 · the consent hash covers the AI line and nothing the renderer adds', () => {
  it('every archived entry carries a non-empty AI line beside its document', () => {
    const { ARCHIVED, entryFor } = archive();
    expect(ARCHIVED.length).toBeGreaterThan(0);
    for (const { version, locale } of ARCHIVED) {
      const e = entryFor(version, locale);
      expect(typeof e.aiLine).toBe('string');
      expect(e.aiLine.trim().length).toBeGreaterThan(0);
      expect(typeof e.document).toBe('string');
      expect(e.document.trim().length).toBeGreaterThan(0);
    }
  });

  it('changing only the AI line changes the hash', () => {
    const { hashEntry } = archive();
    fc.assert(fc.property(noCr, noCr, noCr, (doc, a, b) => {
      fc.pre(canon(a) !== canon(b));
      return hashEntry({ document: doc, aiLine: a }) !== hashEntry({ document: doc, aiLine: b });
    }));
  });

  it('bidi isolates, Unicode normalisation and line endings never change the hash', () => {
    const { hashEntry } = archive();
    fc.assert(fc.property(noCr, noCr, (doc, ai) => {
      const plain = hashEntry({ document: doc, aiLine: ai });
      const rendered = hashEntry({
        document: `⁨${doc.normalize('NFD').replace(/\n/g, '\r\n')}⁩`,
        aiLine: `⁦${ai.normalize('NFD')}⁩`,
      });
      return plain === rendered;
    }));
  });

  it("a grant records the archive's hash for the declared version and locale, whatever the client sends", () => {
    const { ARCHIVED, entryFor, hashEntry, recordedHashFor } = archive();
    const { version, locale } = ARCHIVED[0];
    expect(recordedHashFor({ version, locale, clientHash: 'f'.repeat(64) })).toBe(hashEntry(entryFor(version, locale)));
  });
});
```

- **The consentModel table rows:**
  - RA-101: granted × {N+1, N−1} → proceed; not granted × version ≠ N → needs_update by direction; a 409 then status at N → submit_error; currentVersion ∈ {Infinity, 1.5, −1, 0} → check_error.
  - RA-102: back during checking → unknown; Decline then Agree → 0 POSTs; double Agree → 1 POST; a re-check during submitting → the grant's answer wins; a hold ending in the background → proceed on the next active.
  - RA-134: pre-M4 back → unavailable.
  - Item 24: Decline after ambiguous with the server granted → 1 withdraw, then declined; the withdraw fails → unknown, and the marker is set.
  - RA-138: renew × submit_error renders the erase line.
=== END P5 brief-resilience ===

=== BEGIN P6 brief-resilience ===
# P6 · Connect services · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Path roots, citation marks, origin labels and ids are as in the P5 resilience brief's opening section. Its section S (the shared base) binds here. P6's ranking:
- S1: RA-126, RA-104, RA-105, RA-95, RA-94, RA-96, RA-135 (Disconnect Dialogs).
- S2: RA-127, RA-106..RA-109, RA-129, RA-99, RA-140.
- S3: RA-111.

## 1. P6 findings
- **RA-126 S1 INTRODUCED · RUL:254 (ruling 109: "the live heart rate the phone reads is shown on the Body screen and not sent to the server"); CH:533-545 (C-P6-2 keeps `liveHrClient.ts` and MB-048's "last accepted push"), CH:622 (strap: "→ the live-HR token … → stream"), CH:705-713 (P6-G A and B both push); SP:383, :471, :475, :476 · Every drafted lane sends live heart rate to the server.**
  - Every drafted live lane pushes live heart rate to the server: the strap stream and the Health Connect 3-minute fallback through `/watch/hr` (pinned "unchanged" at CH:573).
  - The copy says the readings are kept: "kept as readings", "and keeps the readings", "Readings already saved are kept for up to 90 days".
  - "Receiving" is defined by server acceptance.
  - Read literally, ruling 109 forbids all of it. Built as drafted, the app sends Art. 9 data against the owner's ruling, and no test would notice.
  - Read narrowly (Body's display only), nothing changes. The charter names neither reading.
  - **Fix:**
    - The owner rules the scope (owner question 1).
    - Under the literal reading:
      - C-P6-2 deletes the push and the `whr_` mint from the strap and the fallback;
      - "receiving" means the last reading received on the phone within DEC-087's limit;
      - RA-108's refused-push states go;
      - the strap copy drops "keeps the readings";
      - `/watch/hr` and `/watch/token` are declared not consumed (CH §0.11).
    - Under the narrow reading, CH and SP state that live heart rate keeps flowing to the server for music, and P7's charter carries the display-only rule.
  - **Pin:** under the literal reading, `m/src/__tests__/shadow.liveHrStaysOnPhone.test.ts` (below). QA-192 (new, conditional).
- **RA-127 S2 INTRODUCED · CH:705-713 (P6-G: recommends B, "the strap disclosure's v1 line … is dropped") vs SP:292 (drafted for A), SP:475 ("reads live heart rate only from the strap you choose") · The charter and the spec disagree on the lane rule.**
  - The lane-rule test (CH:670) cannot be written while the two disagree, and the drafted disclosure is false under B.
  - **Fix:** a DEC-142 record for P6-G, taken after owner question 1, because ruling 109 decides whether either option survives. The copy is then aligned.
  - **Pin:** the lane-rule test: a Health Connect grant with no strap → the feed starts or does not, per the record; a strap Disconnect leaves the Health Connect lane unchanged.
- **RA-129 (see the P5 brief) applies here.** C-P6-4's `hcRead` switch and ruling 112's marker must be one gate at the same read points (CH:558-565). Otherwise "Not reading" and "no health read starts until then" are two half-gates.
- **RA-131 S2 (NOT VERIFIED; DRAFT item, now with an id) · SP:368, CH:600 ("revoked at the OS (found on foreground)") · A revocation may kill the process.**
  - Revoking a Health Connect permission in Settings may kill the process on API 34 and 36. "Found on foreground" would then be a cold relaunch.
  - **Fix:** if X-3 shows a kill, the revoked state is derived at boot (`getGranted` compared with the stored requested set) rather than on foreground.
  - **Pin:** X-3 on API 34 and 36: revoke in Settings, return, and log whether the PID changed (QA-017).
- **Carried from DRAFT, adopted, pin owed:**
  - RA-104 S1: CH:533-540 and SP:343-344. Still S1 until `shadow.p6StrapChosenOnly` is green.
  - RA-105 S1: CH:558-562.
  - RA-106 S2: CH:588 and SP:395-396.
  - RA-107 S2: CH:598 and SP:364.
  - RA-108 S2: CH:539 and SP:383-384. Superseded under the literal reading of RA-126.
  - RA-109 S2: CH:562 and SP:362.
  - RA-111 S3: CH:439, :530, :550, :582, :592, :616 and SP:313, :320, :327, :347.
- **Disconnect Dialogs** (strap, Garmin, Spotify) take RA-135's open guard. A Garmin Disconnect erases readings (SP:477).
- **PRE-EXISTING** (reach the owner; do not hold /ship):
  - RA-124 S3: `be/app/controllers/integrationsController.js:776-783`, b4416eb.
  - RA-125 S3: `m/src/health/fetchHistory.ts:21-34`, b4416eb.

## 2. P6 state matrix
| QA id | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P6-01 | loading | ProgressText per server row after 400 ms; at 30 s, `connect.status.error` + Try again | bound row; P6-22 |
| QA-P6-02 (QA-002) | empty | integrations allOff: every lane offers its action | P6-02 |
| QA-P6-03 (CMP-071) | partial | a strict subset → "Some data shared"; only the missing types are requested | HC lane table; P6-06; X-3 partial |
| QA-P6-04 | stale | consent stale → `health.stale` + Review (renew) | caller table; P6-09 |
| QA-P6-05 (QA-005) | offline | `connect.needsReach`; server rows "Status unavailable"; the local HC status shown; network actions hidden | P6-22 |
| QA-P6-06 (QA-003, QA-143) | error | readFailed ≠ noData; notGiven offers both actions; no raw code | HC lane table; P6-07, P6-09 |
| QA-P6-07 | slow | per-row 400 ms; the 30 s bound; a late answer is dropped by epoch | b3AdapterEpoch-style rows |
| QA-P6-08 | reduced motion | crossfades 150 ms; the Toggle thumb moves instantly | P6-01-LM |
| QA-P6-09 | battery saver | low tier, no loops | P6-01-DB |
| QA-P6-10 | 200% font | actions move below the text from 1.3 (tested at 1.29 and 1.3); Dialogs scroll with pinned actions | ListRow test; P6-10 at 2.0 |
| QA-P6-11 | RTL | rows mirror; marks and the tile never mirror; names and times isolated | P6-01-DR |
| QA-P6-12 | width 320 | nothing clipped; a 260-character disclosure keeps both actions in the tree | P6-24, P6-10 `-N320` |
| QA-P6-13 | large screen | 560 column | P6-25 |
| QA-P6-14 (QA-019) | account switch | holds, attempts and per-uid keys dropped; a Garmin link after the switch → 0 notices | linkIntake table |
| QA-P6-15 (QA-120) | deep link | a link only re-pulls; a notice shows only for this uid's own attempt, once confirmed | linkIntake; X-3 spoof |
| QA-P6-16 (QA-144) | equal choice | mood only takes ≤ the wearable path's steps; equal geometry; nothing preselected | QA-144 test; P6-01 |

## 3. P6 stress and boundary cases
- **Rapid input:** a double Set up → 1 P5 request; a double Connect → 1 `ct` and 1 browser; a double Disconnect → 1 DELETE.
- **Process death** during the HC sheet, the chooser or the browser: the next tap pre-checks fresh; an orphan CDM association is possible (RA-111); a Garmin link after death only re-pulls.
- **Fuzzed links:** empty, 10 KB, markup, `biometric=garmin` with no attempt.
- **Device names:** U+0000-001F, U+202A-202E, U+2066-2069, 33+ characters, a name containing "Garmin" (CMP-059).
- **Permissions:** the HC throttle after two denials; a permanent BLUETOOTH_CONNECT denial → Open settings.

## 4. Required captures for P6
- **Jest and backend:**
  - `shadow.p6StrapChosenOnly`;
  - `shadow.hcReadSwitch` (with RA-129's gate);
  - the three caller tables;
  - the linkIntake table;
  - the HC lane table (never reading the fake's `sheetsShown()`);
  - the refused-push tests (or, under RA-126's literal reading, `shadow.liveHrStaysOnPhone`);
  - the per-uid sync keys;
  - the lane-rule test;
  - connectModel rows;
  - QA-144;
  - backend `integrationsStatusLanes` (a Bluetooth mint's `'garmin'` stamp → `garmin.linked` false).
- **G11e:** P6-01..26 (SP:502-528), plus the open-guard double tap on each Disconnect row.
- **X-3, with seeded grants (ruling 10; no Agree before M4, ruling 114):**
  - the HC sheet on API 34 and 36 (grant, two denials into the throttle, dismiss, partial);
  - RA-131's revocation and PID log;
  - `garmin_unconfigured`;
  - the spoofed link;
  - unreachable;
  - Spotify disconnect on a throwaway account.
- **G11P (the owner's phone only):**
  - two straps: only the chosen one streams, and `dumpsys bluetooth_manager` shows no LE scan by the app;
  - out of range → lost within DEC-087's limit;
  - the switch off → Health Connect's access record shows no Kokonada read after the switch time;
  - under the literal reading of RA-126: no `/watch/hr` request in the release build's network log during a strap session;
  - Garmin only if keys exist;
  - the owner's own Spotify disconnect only as the last act (item 59).

## 5. False-green traps for P6
- Mocking `liveHr` or `blePermissions` in a strap test.
- Checking the stored switch key instead of counting `readRecords`.
- Feeding links only after an attempt.
- Driving "receiving" from `onHr` while pushes are refused.
- Treating an emulator as proof of BLE.
- A lane-rule test written against the spec while the charter says otherwise (RA-127).

## 6. PROPOSED TESTS (P6)
- **`m/src/__tests__/shadow.p6StrapChosenOnly.test.ts`:** full source as DRAFT lines 1241-1324, unchanged. It is still RED at 4bc06ef: `m/src/health/liveHr.ts:24` takes no `deviceId`.
- **`m/src/__tests__/shadow.hcReadSwitch.test.ts`:** full source as DRAFT lines 1327-1386, unchanged. RA-129's marker case lives in `shadow.owedWithdraw` (the P5 brief).
- **`m/src/__tests__/shadow.liveHrStaysOnPhone.test.ts`** (new; file it only if the owner answers question 1 with option א):
```ts
// RA-126 (S1, INTRODUCED) · ruling 109 (Round 25) read as "live heart rate never leaves the phone", QA-192 (proposed).
// A chosen strap's readings reach the phone's callback, and no request carries them: no /watch/hr push and no whr_ mint.
// Real liveHr, bleHeartRate, liveHrClient and AuthSession over FakeApi, the QA-049 permission fake and a BLE manager fake
// that delivers Heart Rate Measurement notifications (flags 0x00, uint8 bpm, base64). RED at 4bc06ef: the lane mints a
// whr_ token and pushes every reading. Only the binding `startWithChosenDevice` and the callback name `onHr` may adapt.
export {};
import { PermissionsAndroid } from 'react-native';
import { FakeApi } from '../testing/api';
import { installPermissionFakes, type PermissionFakes } from '../testing/permissions';

let mockListener: ((error: unknown, characteristic: { value: string } | null) => void) | null = null;
class FakeManager {
  startDeviceScan = jest.fn();
  stopDeviceScan = jest.fn();
  destroy = jest.fn();
  connectToDevice = jest.fn(async (id: string) => {
    const device: any = {
      id,
      cancelConnection: jest.fn(async () => undefined),
      monitorCharacteristicForService: jest.fn((_s: string, _c: string, listener: any) => { mockListener = listener; return { remove: jest.fn() }; }),
    };
    device.discoverAllServicesAndCharacteristics = jest.fn(async () => device);
    return device;
  });
}
let mockManager: FakeManager;
jest.mock('react-native-ble-plx', () => ({ BleManager: jest.fn().mockImplementation(() => mockManager) }));

const CHOSEN = 'C0:FF:EE:00:00:01';
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };
let fakes: PermissionFakes;
beforeEach(() => { mockManager = new FakeManager(); mockListener = null; fakes = installPermissionFakes(); });
afterEach(() => { fakes.restore(); });

describe('shadow · RA-126 · live heart rate stays on the phone', () => {
  it("a chosen strap's readings reach the phone, and no request carries them", async () => {
    fakes.platform('android', 34);
    fakes.ble.nextRequest('granted');
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
    jest.resetModules();
    const api = new FakeApi();
    (global as any).fetch = api.fetch;
    const { authSession } = require('../auth/session');
    await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
    const { startLiveHr } = require('../health/liveHr');
    const seen: number[] = [];
    const s = await startLiveHr({ onHr: (bpm: number) => { seen.push(bpm); } }, { deviceId: CHOSEN });
    await settle();
    for (const value of ['AEg=', 'AEk=', 'AEo=']) mockListener?.(null, { value }); // 72, 73, 74 bpm
    await settle();
    expect(seen).toEqual([72, 73, 74]); // control: the phone has every reading
    expect(api.log.filter((r) => /\/watch\/(hr|token)/.test(r.path)).map((r) => `${r.method} ${r.path}`)).toEqual([]);
    s.stop();
  });
});
```
=== END P6 brief-resilience ===

=== BEGIN P8 brief-resilience ===
# P8 · Archive · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Path roots, citation marks, origin labels and ids are as in the P5 resilience brief's opening section. Its section S binds here. P8's ranking:
- S1: RA-94 (A's moments on B's archive), RA-96 (a skeleton that never ends).
- S2: RA-144, RA-112, RA-113, RA-114, RA-97.
- S3: RA-115.

## 1. P8 findings
- **RA-144 S2 INTRODUCED · CH:821-822 ("drops `tracks`, `trackCount`, `provider`, `contextPrompt`, `activity`, `activityLabel` and `skipCount`, with a static test") · The strip is a denylist, so new DTO fields pass through.**
  - A field the DTO gains later passes straight into P8's port. Examples: a renamed note field, a heart value, a track list from a provider window change.
  - The DTO already sends the decrypted note today (CH:822, `be/app/controllers/sessionsController.js:45-57`, b4416eb), so the class has bitten once.
  - A static test of today's names cannot see a new one.
  - **Fix:** the adapter builds each row from an allowlist, `{id, createdAt, source, taps, erased}`, and nothing else.
  - **Pin:** `m/src/__tests__/shadow.archiveAllowlist.test.ts` (below). Amend QA-097.
- **Carried from DRAFT, adopted, pins owed:**
  - RA-112 S2 EXPOSED: CH:847-851 and SP:596.
  - RA-113 S2: CH:845 and SP:585.
  - RA-114 S2: CH:852-854 and SP:597.
  - RA-115 S3: CH:817-819, :855 and SP:609.
  - The fact block in `shadow.archiveFeedMerge` stays GREEN against v1's `m/src/experience/history/sessionsFeed.ts` (b4416eb) until v1 is retired at G14.
- **No P8 surface depends on rulings 108-115.** Item 56 (erased heart rows keep "From heart rate") is covered by SP:597 and X-3.

## 2. P8 state matrix
| QA id | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P8-01 | loading | nothing for 400 ms, then a static skeleton; at 30 s, the first-load error | bound row; P8-02 |
| QA-P8-02 (QA-002) | empty | wired action to the Session tab | ArchivePage test; P8-03 |
| QA-P8-03 | partial | load more; a load-more error keeps the list; end reached | archiveFeed; P8-05, P8-06 |
| QA-P8-04 (QA-150) | stale | refresh on focus under an epoch; dedupe; replace when there is no shared id; object identity kept | archiveFeedMerge; P8-07 |
| QA-P8-05 (QA-005) | offline | rows kept, plus the refresh line; ErrorState only with no rows; suppressed under P1's banner | ArchivePage; P8-04b |
| QA-P8-06 (QA-003) | error | a first-load error is never shown as empty | ArchivePage; P8-04 |
| QA-P8-07 | slow | a loadMore storm → 1 request; a refresh overtaking a loadMore loses nothing | archiveFeedMerge |
| QA-P8-08 | reduced motion | instant + 150 ms fades; MomentMark static | P8-01-LM |
| QA-P8-09 | battery saver | low tier | P8-01-DB |
| QA-P8-10 | 200% font | rows grow; labels not truncated | P8-13 |
| QA-P8-11 | RTL | rows mirror; MomentMark never mirrors (bead coordinates equal LTR); digits isolated | MomentMark test; P8-11 |
| QA-P8-12 | width 320 | nothing clipped | P8-09 |
| QA-P8-13 | large screen | 560 column | P8-10 |
| QA-P8-14 (QA-019) | account switch | the list is discarded; A's late page never lands in B | b3AdapterEpoch archive case |
| QA-P8-15 (QA-151) | rendering | virtualised; a one-row change re-renders ≤ 2 rows, on fresh fixtures | render-count test; G11P Perfetto |
| QA-P8-16 | data | 0, 1 and 200 rows; >20 new rows between focuses; bad times and taps; erased rows | parse fuzz; archiveFeedMerge |

## 3. P8 stress and boundary cases
- **createdAt** ∈ {null, '', 'x', 1e20, a future ISO date}: no throw; the documented fallbacks.
- **taps** ∈ {NaN, 2, 4 entries, missing x, {0,0} placeholder, a real centre tap}.
- **Clock:** the system time moved ±1 day and across DST, on the fake clock only.
- **Position:** 25 rows prepended while scrolled to row 40 → the first visible id is unchanged (Android `maintainVisibleContentPosition` on RN 0.88.1, NOT VERIFIED until P8-07).
- **Begin again:** a double press → one P2 open; P2 holds or refuses a seed while generating (a B2 condition).

## 4. Required captures for P8
- **Jest and backend:**
  - `shadow.archiveFeedMerge`;
  - `shadow.b3AdapterEpoch` (archive);
  - `shadow.archiveAllowlist`;
  - the parse fuzz;
  - ArchivePage (failed refresh with rows → 0 ErrorState; empty with a wired action);
  - QA-151 render counts;
  - MomentMark RTL;
  - begin-again (P2 gets exactly the row's taps; nothing is emitted before P2's commit);
  - `be/tests/sessionsDtoTaps.test.js`;
  - day labels on the fake clock.
- **G11e:** P8-01..15 (SP:663-678), including P8-14's Hebrew `two` on the 0.88.1 release Hermes build.
- **X-3:** the handoff to P2 at the cutover; a withdrawal through the API, then a refocus (heart rows keep "From heart rate").
- **G11P:** Perfetto on a 200-row fling.

## 5. False-green traps for P8
- Answering requests in issue order.
- Fewer new rows than a page.
- Render counts on fixtures that reuse row objects.
- Day labels on the real clock.
- Intl tested under Node.
- An allowlist test that feeds only today's fields.

## 6. PROPOSED TESTS (P8)
- **`m/src/__tests__/shadow.archiveFeedMerge.test.ts`:** full source as DRAFT lines 1389-1501, unchanged. The second block requires `../pages/P8/archiveFeed` (CH:732).
- **`m/src/__tests__/shadow.b3AdapterEpoch.test.ts`:** full source as DRAFT lines 1015-1077, with two module strings changed: `'../app/adapters/account'` becomes `'../app/adapters/accountAdapter'`, and `'../app/adapters/archive'` becomes `'../app/adapters/archiveAdapter'` (CH:798, :1003).
- **`m/src/__tests__/shadow.archiveAllowlist.test.ts` (new):**
```ts
// RA-144 (S2, INTRODUCED) · the P8 adapter strip (CH P8 §2), P8-B, P8-C, QA-097. The archive adapter hands the page an
// allowlist of row fields, so a field the DTO gains later (a note, a heart value, a track list) never reaches P8; a
// denylist of today's names would pass it through. Real archive adapter and AuthSession over FakeApi. RED until
// mobile/KokonadaHealth/src/app/adapters/archiveAdapter.ts exists. Only the module path, `archiveAdapter.page` and the
// name of the rows array may adapt.
export {};
import { FakeApi } from '../testing/api';

const ALLOWED = ['createdAt', 'erased', 'id', 'source', 'taps'];
const A = { id: 'a'.repeat(24), displayName: 'A', email: 'a@example.invalid' };

describe('shadow · RA-144 · the archive row is an allowlist', () => {
  it('a row reaches the page with exactly the allowed keys, whatever the DTO adds', async () => {
    jest.resetModules();
    const api = new FakeApi();
    (global as any).fetch = api.fetch;
    const { authSession } = require('../auth/session');
    const { currentUserStore } = require('../auth/currentUser');
    await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
    currentUserStore.getState().setUser(A);
    api.on('GET', '/api/sessions').reply(200, {
      items: [{
        id: 's1', createdAt: '2026-11-24T10:00:00.000Z', source: 'manual', taps: [{ x: 0.2, y: 0.4 }], erased: false,
        contextPrompt: 'planted-note-7d1', heartRate: 71, tracks: [{ name: 'planted-track' }], plantedFutureField: 'x',
      }],
      nextCursor: null,
    });
    const { archiveAdapter } = require('../app/adapters/archiveAdapter');
    const page = await archiveAdapter.page(null);
    const rows = page.items ?? page.rows;
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual(ALLOWED);
    expect(JSON.stringify(page)).not.toMatch(/planted-note-7d1|planted-track|plantedFutureField|"heartRate"/);
  });
});
```
=== END P8 brief-resilience ===

=== BEGIN P9 brief-resilience ===
# P9 · You and Vault · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Path roots, citation marks, origin labels and ids are as in the P5 resilience brief's opening section. Its section S binds here. P9's ranking:
- S1: RA-135, RA-93, RA-116, RA-96, RA-94 (identity), RA-95 (Turn on).
- S2: RA-141, RA-130, RA-136, RA-117, RA-118, RA-119, RA-98, RA-99, RA-109, RA-140.
- S3: RA-120.

## 1. P9 findings
- **RA-135 S1 INTRODUCED (section S) · CH:1086, :1184-1192 (P9-H A, ruled by item 113, RUL:261); SP:744-747, :749-754 · The age row deletes the account in two taps.**
  - The age-consent row and Delete account both reach deletion in two taps.
  - Without an open guard, one double tap on either row deletes the account.
  - **Pin:** `shadow.dialogOpenGuard` (below). The age-consent confirm runs the same deletion machine (one DELETE; RA-117's re-read) and is exclusive with every other right.
- **RA-93 S1 INTRODUCED (S0 in DRAFT; lowered because P9-E A′, CH:1171-1180, keeps the export bytes out of JS and the person picks the destination) · CH:1042-1048 (C-P9-2), CH:1102, :1194 (P9-I) · A's export can keep writing after A's session ends.**
  - The native module streams `GET /api/auth/account/export` with the Bearer header.
  - If A's session ends while the stream runs (Log out or a dead refresh family), the stream must stop. Otherwise A's decrypted record keeps writing to a file after A has left the phone, and B's P9 can report "saved".
  - The charter says it in words ("an answer after the session moved opens no dialog and leaves nothing behind"). No mechanism (a cancel on the session-ended event) and no test exist.
  - **Fix:**
    - The adapter subscribes to the session-ended event, calls the native cancel once, and settles `abandoned`.
    - The native side deletes the file it created (RA-118).
    - A late `saved` changes nothing.
  - **Pin:** `shadow.exportCrossAccount` (below; rewritten for A′). QA-181, QA-154.
- **RA-141 S2 INTRODUCED · CH:64-71 (every port call is bounded at 30 s by a timer race), CH:1035 (the export is streamed with backpressure), CH:1045 (native streams the download) · The 30 s bound cuts heavy exports and leaves the native download running.**
  - A heavy user's streamed export legitimately runs longer than 30 s. BiometricLog allows 100k rows a user (`be/app/models/BiometricLog.js:35,48-49`, b4416eb).
  - A whole-call bound at 30 s fails every heavy export: Art. 15 and 20 are refused to exactly the people with the most data.
  - A JS timer race also leaves the native download running after the adapter has said `failed`, which leaves a file or a second download.
  - **Fix:**
    - The export is bounded by inactivity: no byte for T_timeout → cancel natively → failed.network.
    - A generous total ceiling, sized from the measured 100k-row run, sits on top.
    - The native cancel runs on every bound.
  - **Pin:** `shadow.rightsBounded`, export cases (below).
- **RA-116 S1 EXPOSED · CH:1035 · The export lock may be per process.**
  - Status: the fix is adopted (streamed, one at a time, 429 with Retry-After).
  - Addition: the one-export-per-user lock must be shared across instances and must expire (Redis with a TTL, released in `finally`). An in-process map is per container and survives a crashed stream forever.
  - **Pin:** `be/tests/shadow.exportStreamed.test.js` (DRAFT lines 1578-1683, unchanged), plus a case where an export that throws midway releases the lock, using `be/tests/helpers/realRedis.js` if the lock lives in Redis.
- **RA-130 (see the P5 brief):** P9-I must send an owed withdrawal before logout.
- **RA-136 S2 INTRODUCED · CH:136 (B′: `FieldView.tsx` gains `enabled`, "default true") · The field draws by default.**
  - A field page that forgets the preferences port draws the field for a person who turned it off. That breaks DSN-051 ("Off means no field anywhere") and fails open, the opposite of RA-98's polarity.
  - The charter's own named failure mode ("a field page that forgets the port") is exactly this.
  - **Fix:** `enabled` is a required prop, with no default. Every call site passes it from the preferences port.
  - **Pin:** `m/src/__tests__/shadow.fieldViewEnabled.test.ts` (below).
- **Carried from DRAFT, adopted, pins owed:**
  - RA-117 S2: CH:1099 and SP:753.
  - RA-118 S2: CH:1046 and SP:739-740.
  - RA-119 S2: CH:1053.
  - RA-120 S3: CH:1079, :1064 and SP:704, :730, :762.
  - RA-98 S2: CH:138-143 and SP:762.
  - RA-109: C-P9-4's key list, CH:1058-1062.
- **Rulings:**
  - Item 113 is consistent with CH:1086 and SP:744-747. Only RA-135 is owed.
  - Ruling 112's marker joins C-P9-4's deletion list (CH:1062). RA-130 covers logout.

## 2. P9 state matrix
| QA id | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P9-01 | loading | identity pending: a blank disc and static bars after 400 ms; the rights stay usable | P9-15 |
| QA-P9-02 | empty | no consent ever: Off + Turn on; Connections "None connected" | P9-02 |
| QA-P9-03 | partial | a partial server erasure still reads done (OD-8) | rightsMachine row |
| QA-P9-04 (MB-050) | stale | {granted, stale} reads stale, never On | youModel row; P9-03 |
| QA-P9-05 (QA-005) | offline | network rights show `you.needsReach`; Log out, Other requests and the reader work; the last good identity stays | P9-15 |
| QA-P9-06 (QA-003) | error | withdraw, delete and export failures each re-read first, then failed + Try again | rightsBounded; P9-07, P9-10, P9-13 |
| QA-P9-07 (QA-009, QA-185) | slow | withdraw and delete bounded at 30 s and re-read; the export bounded by inactivity (RA-141) | rightsBounded |
| QA-P9-08 | reduced motion | crossfades 150 ms; Toggle instant | P9-01-LM |
| QA-P9-09 | battery saver | low tier | P9-01-DB |
| QA-P9-10 (QA-152) | 200% font | Dialog bodies (260-280 characters) scroll; actions pinned and in the tree | Dialog test; P9-04, P9-11, P9-19 at 2.0 |
| QA-P9-11 | RTL | email isolated; Toggle mirrors; rights order unchanged | P9-01-DR |
| QA-P9-12 | width 320 | every confirm reachable | P9-16 |
| QA-P9-13 | large screen and landscape | 560 column; the Dialog on `-LS` keeps both actions | P9-17, P9-04-LS |
| QA-P9-14 (QA-019, QA-181) | account switch | identity, export and holds dropped by epoch; the export is cancelled natively | exportCrossAccount, b3AdapterEpoch |
| QA-P9-15 (QA-153, QA-152) | order and taps | rights before preferences; 2 taps for withdraw, grant and age withdrawal | rightsMachine; P9-18 |
| QA-P9-16 (QA-191) | destructive Dialogs | the opening press never confirms; a confirm runs once | dialogOpenGuard; G11e double tap |

## 3. P9 stress and boundary cases
- **Rapid input:**
  - a double tap on Withdraw, Delete or the age row (RA-135);
  - a double Download → one export, and the server answers the second with 429 + Retry-After;
  - Delete during an export → refused as exclusive.
- **Process death** during the SAF picker (orphan → cancelled, the file deleted) and during a withdrawal or deletion (re-read on relaunch).
- **Log out** while an export streams (cancelled), while a withdrawal runs (awaited ≤ 30 s), and with an owed withdrawal pending (sent first, RA-130).
- **A session that dies** (refresh refused) during deletion → RA-117's re-read → ACCOUNT_DELETED.
- **Export scale:** a 100k-row fixture measured before G11P (memory and event-loop delay); a crash midway releases the lock.
- **Living background:** SecureStore returns false → kept in memory, retried at the next foreground; a uid change → re-read; subscribe and unsubscribe ×50 → back at baseline (QA-103).

## 4. Required captures for P9
- **Jest and backend:**
  - `shadow.exportCrossAccount`;
  - `shadow.rightsBounded`;
  - `shadow.dialogOpenGuard`;
  - `shadow.fieldViewEnabled`;
  - `shadow.b3AdapterEpoch` (identity);
  - `be/tests/shadow.exportStreamed.test.js` plus the lock-release case;
  - the exportFile orphan test;
  - the owed-erasure test (RA-119);
  - rightsMachine (one right at a time; P9-I with the RA-130 rule; QA-152; QA-153);
  - C-P9-4's key families including `koko.consent.<uid>.owedWithdraw`;
  - QA-154;
  - MB-049 (the feed stops before the POST).
- **G11e:** P9-01..21 (SP:844-864), plus the open-guard double taps.
- **X-3, with seeded grants (ruling 10):**
  - the SAF save on API 34 and 36, including the orphan case under "Don't keep activities";
  - a withdrawal past the bound;
  - a deletion whose answer is dropped after commit → ACCOUNT_DELETED;
  - the age-consent deletion;
  - the two-account export run (A starts Download on a throttled network, logs out, B signs in → no DocumentsUI line after the switch, no file left);
  - logout with an owed withdrawal (marker seeded).
- **G11P:**
  - the save, only after RA-116's measured run, with snapshots of `/api/consent/status` and `/api/auth/me` before and after;
  - Off across P2 and P10;
  - never Withdraw, the age-consent withdrawal or Delete on the owner's account.

## 5. False-green traps for P9
- `be/tests/gdprExportController.test.js` mocks the service (b4416eb).
- Rights tests that add latency but never use `.never()`.
- An export that finishes before the account switch.
- A deletion test where the DELETE answers.
- A Dialog test that presses only after the fade.
- A key-removal check that looks only at keys the test wrote.
- An in-process export lock tested in one process.

## 6. PROPOSED TESTS (P9)
- **`m/src/__tests__/shadow.exportCrossAccount.test.ts` (rewritten for P9-E A′):**
```ts
// RA-93 (S1, INTRODUCED) · QA-019, QA-154, QA-181 (proposed), C-P9-2, P9-I. The account adapter owns the whole export
// under one session epoch. When the session that started it ends, the native stream is cancelled once, the outcome is
// `abandoned`, a late `saved` changes nothing, and the access token never travels in a URL. Real AuthSession over
// FakeApi; the C-P9-2 native wrapper is a stateful fake (start → handle with progress, finish and cancel). RED until
// mobile/KokonadaHealth/src/app/adapters/accountAdapter.ts and mobile/KokonadaHealth/src/platform/exportFile.ts exist.
// Only `accountAdapter`, `export`, `streamExportToDocument`, its option names and the outcome kinds may adapt.
export {};
import { FakeApi } from '../testing/api';

type MockJob = { url: string; headers: Record<string, string>; cancelled: number; finish: (o: { kind: string }) => void };
const mockJobs: MockJob[] = [];
jest.mock('../platform/exportFile', () => ({
  streamExportToDocument: (opts: { url: string; headers: Record<string, string> }) => {
    let finish!: (o: { kind: string }) => void;
    const promise = new Promise<{ kind: string }>((r) => { finish = r; });
    const job = { url: opts.url, headers: opts.headers, cancelled: 0, finish };
    mockJobs.push(job);
    return { promise, cancel: () => { job.cancelled += 1; finish({ kind: 'cancelled' }); } };
  },
}), { virtual: true });

const A = { id: 'a'.repeat(24), displayName: 'A', email: 'a@example.invalid' };
const B = { id: 'b'.repeat(24), displayName: 'B', email: 'b@example.invalid' };
const flush = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

function load() {
  jest.resetModules();
  mockJobs.length = 0;
  const api = new FakeApi();
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  const { currentUserStore } = require('../auth/currentUser');
  const { accountAdapter } = require('../app/adapters/accountAdapter');
  return { api, authSession, currentUserStore, accountAdapter };
}
async function signIn(w: ReturnType<typeof load>, who: typeof A, tag: string) {
  await w.authSession.setSession({ access: `access-${tag}`, refresh: `krt-${tag}` });
  w.currentUserStore.getState().setUser(who);
}
const auth = (h: Record<string, string>) => h.Authorization ?? h.authorization;

describe("shadow · RA-93 · A's export stops when A's session ends", () => {
  it('control: one session, one stream, the Bearer header, no token in the URL, saved', async () => {
    const w = load();
    await signIn(w, A, 'A');
    const p = w.accountAdapter.export();
    await flush();
    expect(mockJobs).toHaveLength(1);
    expect(mockJobs[0].url).not.toMatch(/access-A|krt-A/);
    expect(auth(mockJobs[0].headers)).toBe('Bearer access-A');
    mockJobs[0].finish({ kind: 'saved' });
    await expect(p).resolves.toMatchObject({ kind: 'saved' });
  });

  it("A's session ends while the stream runs: cancelled once, abandoned, and a late 'saved' changes nothing", async () => {
    const w = load();
    await signIn(w, A, 'A');
    const p = w.accountAdapter.export();
    await flush();
    expect(mockJobs).toHaveLength(1);
    await w.authSession.clear();
    w.currentUserStore.getState().clear();
    await signIn(w, B, 'B');
    await flush();
    expect(mockJobs[0].cancelled).toBe(1);
    mockJobs[0].finish({ kind: 'saved' });
    await expect(p).resolves.toMatchObject({ kind: 'abandoned' });
    expect(mockJobs).toHaveLength(1);
  });
});
```

- **`m/src/__tests__/shadow.rightsBounded.test.ts` (rewritten):**
```ts
// RA-96 (S1, EXPOSED), RA-117 (S2), RA-141 (S2, INTRODUCED) · QA-009, QA-185 (proposed), CH §0.5, CH P9 §4, C-P9-2.
// Every right ends. A withdrawal or deletion the network never answers is bounded inside the adapter and decided by a
// re-read. The export, streamed natively (P9-E A′), is bounded by inactivity, never by its total length, and is
// cancelled natively when the bound fires. The fakes ignore every abort signal, as FakeApi.never() does, so only a timer
// race inside the adapter can end a call. RED until accountAdapter.ts and platform/exportFile.ts exist. Only the bindings
// (`accountAdapter`, `withdraw`, `deleteAccount`, `export`, `streamExportToDocument`), the OUTCOME names and
// REFRESH_DEADLINE_MS (re-read from auth/session.ts at the build head) may adapt.
export {};
import { FakeApi } from '../testing/api';

const BOUND_MS = 30_000;
const REFRESH_DEADLINE_MS = 15_000;
const OUTCOME = { withdrawn: 'withdrawn', deleted: 'deleted', failed: 'failed', saved: 'saved' } as const;
const STATUS = (granted: boolean) => ({ granted, staleVersion: false, currentVersion: 1 });
type MockJob = { cancelled: number; finish: (o: { kind: string }) => void; progress: (bytes: number) => void };
const mockJobs: MockJob[] = [];
jest.mock('../platform/exportFile', () => ({
  streamExportToDocument: (opts: { onProgress?: (bytes: number) => void }) => {
    let finish!: (o: { kind: string }) => void;
    const promise = new Promise<{ kind: string }>((r) => { finish = r; });
    const job = { cancelled: 0, finish, progress: (b: number) => { opts.onProgress?.(b); } };
    mockJobs.push(job);
    return { promise, cancel: () => { job.cancelled += 1; finish({ kind: 'cancelled' }); } };
  },
}), { virtual: true });

async function load() {
  jest.resetModules();
  mockJobs.length = 0;
  const api = new FakeApi();
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
  const { accountAdapter } = require('../app/adapters/accountAdapter');
  return { api, accountAdapter };
}

beforeEach(() => { jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] }); });
afterEach(() => { jest.useRealTimers(); });

describe('shadow · RA-96 · every right ends, and a lost answer is decided by a re-read', () => {
  it('a withdrawal the network never answers ends within the bound; a status read that says withdrawn reads as done', async () => {
    const w = await load();
    w.api.on('POST', '/api/consent/withdraw').never();
    w.api.on('GET', '/api/consent/status').reply(200, STATUS(false));
    const p = w.accountAdapter.withdraw();
    await jest.advanceTimersByTimeAsync(BOUND_MS);
    await expect(p).resolves.toMatchObject({ kind: OUTCOME.withdrawn });
  });

  it('RA-117: a deletion whose answer is lost, then a 401 for the account and a refused refresh, reads as deleted', async () => {
    const w = await load();
    w.api.on('DELETE', '/api/auth/account').never();
    w.api.on('GET', '/api/auth/me').reply(401, { error: 'gone' });
    w.api.on('POST', '/api/auth/refresh').reply(401, { error: 'refused' });
    const p = w.accountAdapter.deleteAccount();
    await jest.advanceTimersByTimeAsync(BOUND_MS + REFRESH_DEADLINE_MS);
    await expect(p).resolves.toMatchObject({ kind: OUTCOME.deleted });
  });

  it('an export with no byte for the bound ends failed, is cancelled natively once, and frees the next right', async () => {
    const w = await load();
    w.api.on('POST', '/api/consent/withdraw').reply(200, STATUS(false));
    const p = w.accountAdapter.export();
    await jest.advanceTimersByTimeAsync(0);
    expect(mockJobs).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(BOUND_MS);
    await expect(p).resolves.toMatchObject({ kind: OUTCOME.failed });
    expect(mockJobs[0].cancelled).toBe(1);
    const next = w.accountAdapter.withdraw();
    await jest.advanceTimersByTimeAsync(0);
    await expect(next).resolves.toMatchObject({ kind: OUTCOME.withdrawn });
  });

  it('RA-141: an export that keeps sending bytes for 60 s is never cut, and saves', async () => {
    const w = await load();
    const p = w.accountAdapter.export();
    await jest.advanceTimersByTimeAsync(0);
    for (let i = 1; i <= 12; i += 1) {
      mockJobs[0].progress(i * 65_536);
      await jest.advanceTimersByTimeAsync(5_000);
    }
    expect(mockJobs[0].cancelled).toBe(0);
    mockJobs[0].finish({ kind: 'saved' });
    await expect(p).resolves.toMatchObject({ kind: OUTCOME.saved });
  });
});
```

- **`m/src/__tests__/shadow.dialogOpenGuard.test.ts` (new):**
```ts
// RA-135 (S1, INTRODUCED) · RA-99, QA-152, QA-191 (proposed), P9-H A (ruling 113), P9 Delete account and Withdraw consent,
// P6 Disconnects, the F10 Dialog (SP P5 §0.4). The press that opens a destructive Dialog never confirms it: the actions
// ignore presses until the open fade has ended plus the guard, and a confirm runs once. Real Dialog under
// react-test-renderer with fake timers. RED until mobile/KokonadaHealth/src/design/v2/components/Dialog/Dialog.tsx exists,
// and RED against a Dialog that guards only its close. Only the import path, the prop names, the testIDs and
// OPEN_SETTLE_MS (the open fade read from the motion token, plus 300; never below 300) may adapt.
export {};
import React from 'react';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

const OPEN_SETTLE_MS = 200 + 300; // the open fade (re-read the motion token at G9) plus the guard
const pressables = (r: ReactTestRenderer, id: string) =>
  r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function');
const press = (r: ReactTestRenderer, id: string): boolean => {
  const [n] = pressables(r, id);
  if (!n) return false;
  act(() => { n.props.onPress({ nativeEvent: {} }); });
  return true;
};

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

function open(onConfirm: jest.Mock, onCancel: jest.Mock): ReactTestRenderer {
  const { Dialog } = require('../design/v2/components/Dialog/Dialog');
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(React.createElement(Dialog, {
      visible: true, title: 'Delete your account?', body: 'x'.repeat(260), confirmLabel: 'Delete account',
      cancelLabel: 'Cancel', destructive: true, onConfirm, onCancel, testID: 'dialog',
    }));
  });
  return r;
}

describe('shadow · RA-135 · the press that opens a destructive Dialog never confirms it', () => {
  it('a confirm press 80 ms after open does nothing', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const r = open(onConfirm, onCancel);
    act(() => { jest.advanceTimersByTime(80); });
    expect(press(r, 'dialog.confirm')).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('control: after the open settles, a double press confirms exactly once', () => {
    const onConfirm = jest.fn();
    const r = open(onConfirm, jest.fn());
    act(() => { jest.advanceTimersByTime(OPEN_SETTLE_MS); });
    expect(press(r, 'dialog.confirm')).toBe(true);
    press(r, 'dialog.confirm');
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
```

- **`m/src/__tests__/shadow.fieldViewEnabled.test.ts` (new):**
```ts
// RA-136 (S2, INTRODUCED) · B3X-2 B′, RA-98, DSN-051 ("Off means no field anywhere"). FieldView's `enabled` must never
// default to on: every production call site passes it explicitly and spreads no props into FieldView (a spread can hide
// it). Walks the TypeScript AST of every non-test file under src. The vacuity guard needs at least one call site.
export {};
import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, parseSource, readSource } from '../testing/guards/sourceFiles';

const rel = (f: string) => path.relative(SRC_ROOT, f).split(path.sep).join('/');
function sites(): Array<{ file: string; hasEnabled: boolean; spreads: boolean }> {
  const out: Array<{ file: string; hasEnabled: boolean; spreads: boolean }> = [];
  for (const f of walkSources(SRC_ROOT).filter((x) => !isTestFile(x))) {
    const visit = (n: ts.Node): void => {
      if ((ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && ts.isIdentifier(n.tagName) && n.tagName.text === 'FieldView') {
        const props = n.attributes.properties;
        out.push({
          file: rel(f),
          hasEnabled: props.some((p) => ts.isJsxAttribute(p) && ts.isIdentifier(p.name) && p.name.text === 'enabled'),
          spreads: props.some((p) => ts.isJsxSpreadAttribute(p)),
        });
      }
      ts.forEachChild(n, visit);
    };
    visit(parseSource(readSource(f), f));
  }
  return out;
}

describe('shadow · RA-136 · no FieldView draws by default', () => {
  const found = sites();
  it('there is at least one call site (vacuity guard)', () => { expect(found.length).toBeGreaterThan(0); });
  it('every call site passes `enabled` and spreads nothing', () => {
    expect(found.filter((s) => !s.hasEnabled || s.spreads).map((s) => s.file)).toEqual([]);
  });
});
```

- **`be/tests/shadow.exportStreamed.test.js`:** full source as DRAFT lines 1578-1683, unchanged. Add a fourth case once the lock's home is chosen: an export whose second collection read throws midway → the response ends with an error, and the next export for the same account runs (200), never 429.
=== END P9 brief-resilience ===

=== BEGIN P14 brief-resilience ===
# P14 · About, legal, licences and support · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Path roots, citation marks, origin labels and ids are as in the P5 resilience brief's opening section. Its section S binds here. P14's ranking:
- S2: RA-121, RA-122, RA-140.
- S3: RA-123, RA-139, RA-143.

## 1. P14 findings
- **RA-139 S3 INTRODUCED · Two contradictions between the charter and the spec.**
  - **(a) The failed-open key:**
    - The charter drops `about.link.openFailed` (CH:1349: "the documents open in the in-app reader").
    - The spec still uses it for the web-deletion link, which opens through `openURL` and can fail (SP:922, :956).
  - **(b) The disclaimer pin:**
    - The charter says the `legalSingleSource` importer pin no longer applies to P14 (CH:1296).
    - The spec says the disclaimers "render only after the `legalSingleSource.test.ts` importer amendment" (SP:970).
  - **Fix:** keep `about.link.openFailed` for the web link only. State one rule for the disclaimer: held R slots with the equality test (CH:1296), with no importer amendment.
  - **Pin:** the about port table (a web-link rejection → the address shown); the held-branch equality test.
- **RA-143 S3 INTRODUCED · CH:1215 (`notices.generated.ts` in P14's PAGE SLICE), J15 · Every dependency bump makes P14 stale.**
  - Every dependency bump regenerates the notices, so every dependency PR touches P14's PAGE SLICE.
  - Once P14 is in navigation, each such PR re-opens P14's G7-G12 re-checks (J15). That is review cost on PRs that do not touch the page.
  - **Fix:** move the generated notices out of the slice, for example to `m/src/generated/licences/notices.generated.ts`, guarded by C-P14-1's freshness and bundle-subset tests. The view stays in the slice.
  - **Pin:** the J15 path list for P14 names no generated file.
- **RA-140 (section S):** `about.whatItIs` is true only after BE-264 and BE-266 (ruling 108).
- **Carried from DRAFT, adopted, pins owed:**
  - RA-121 S2: CH:86 and SP:923.
  - RA-122 S2: CH:1302-1305 and SP:908.
  - RA-123 S3: CH:1208, :1214, :1306 and SP:910.

## 2. P14 state matrix
| QA id | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P14-01 | loading | none: static and local; the licences module loads lazily on route open | lazy-load test |
| QA-P14-02 | empty | the curated native list is never empty at the cutover | generateNotices test |
| QA-P14-03 | partial | the commit line collapses before P14-B; the stub never ships (built-bundle check) | stub check on the bundle |
| QA-P14-04 | stale | notices byte-identical on a regeneration; a bundled but unlisted package fails CI | generateNotices; bundle-subset step |
| QA-P14-05 (QA-005) | offline | only mail and the web link are affected; a rejection → the address, selectable | about port table; P14-04, P14-05 |
| QA-P14-06 | error | no `canOpenURL`; a rejection is mapped (RA-121) | b3Closures; about port |
| QA-P14-07 | slow | an 11k-character licence opens without a JS-thread stall | G11e P14-03 frame log |
| QA-P14-08 | reduced motion | the Sheet fades at 150 ms, no slide | P14-03-LM |
| QA-P14-09 | battery saver | low tier | P14-01-DB |
| QA-P14-10 | 200% font | legal text never truncated (no `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier`) | static test; P14-03 at 2.0 |
| QA-P14-11 | RTL | licence blocks LTR; version and build ID isolated | P14-08 |
| QA-P14-12 | width 320 | nothing clipped | P14-06 |
| QA-P14-13 | large screen | 560 column; the Sheet at column width | P14-07 |
| QA-P14-14 (QA-103) | route parity | `P14.licences` pushed and popped ×50 → listeners at baseline | ROUTE_FIXTURE test |
| QA-P14-15 (QA-114) | mailto | exactly the bound contact; nothing appended | about port equality |
| QA-P14-16 (QA-164) | version | equals `aapt dump badging` at the cutover | cutover capture |

## 3. P14 stress and boundary cases
- A mail client present, then absent; `openURL` rejects; `openURL` resolves.
- A planted import of an unlisted package → CI fails.
- A package with no licence text → the generator fails unless the curated list supplies it.
- Two generations → byte-identical output (no timestamps, sorted).

## 4. Required captures for P14
- **Jest and CI:**
  - the about port;
  - `generateNotices`;
  - the bundle-subset step;
  - the built-bundle stub check;
  - the legal Text static test;
  - RTL licence blocks;
  - the `P14.licences` fixture ×50;
  - `shadow.b3Closures`.
- **G11e:** P14-01..10 on one emulator with a mail client and one without (an emulator without one agrees with RA-121's bug).
- **At the cutover:** `aapt dump badging` and the bundle checks.
- **G11P:** none.

## 5. False-green traps for P14
- An emulator with no mail app.
- A freshness test that only re-reads the lockfile.
- A stub check that reads the source file.

## 6. PROPOSED TESTS (P14)
- **`m/src/__tests__/shadow.b3Closures.test.ts`:** full source as DRAFT lines 1504-1575, with two changes:
  - (1) In the account-adapter case, `/[\\/]account\.tsx?$/` becomes `/[\\/]accountAdapter\.tsx?$/` (CH:1003).
  - (2) In the BANNED regex of the page-import case, append `|legal\/documents\/|LegalReader` (CH:1025: pages call `openLegalDoc` and import neither).
  - Everything else is unchanged, including the vacuity guard.
=== END P14 brief-resilience ===

## Covering note

### Owner questions (plain Hebrew, with options)

ש1 · דופק חי (פסיקה 109): קבעת שהדופק החי שהטלפון קורא מוצג במסך הגוף ולא נשלח לשרת. האם זה חל גם על הרצועה ועל Health Connect כשהם מזינים את בחירת המוזיקה בזמן סשן?
- אפשרות א: הדופק החי לא יוצא מהטלפון בכלל, גם לא מהרצועה. בחירת המוזיקה לא תגיב לדופק חי עד שיהיה חישוב בתוך הטלפון, והנוסחים במסך החיבורים משתנים.
- אפשרות ב: הפסיקה חלה רק על מסך הגוף. הרצועה ממשיכה לשלוח דופק חי לשרת בזמן סשן כדי לבחור מוזיקה, כמו היום. זה מה שהטיוטות מניחות.

ש2 · סימון "סירוב שלא נקלט" (פסיקה 112): אחרי הסימון, האדם לוחץ בכל זאת "מסכים", והשרת מאשר. מה קורה לסימון?
- אפשרות א (מומלץ): הסכמה חדשה שנקלטה מבטלת את הסימון. בלי זה, בפתיחה הבאה האפליקציה תבטל את ההסכמה החדשה, ולפי פסיקה 115 גם תמחק את כל מה שנאסף.
- אפשרות ב: הסימון נשאר עד שהשרת מאשר שאין הסכמה, כלשון הפסיקה. הסכמה חדשה תבוטל בפתיחה הבאה.

ש3 · התנתקות כשיש סימון פתוח (פסיקה 112): אדם שיש לו ביטול ממתין מתנתק מהחשבון.
- אפשרות א (מומלץ): לפני ההתנתקות האפליקציה שולחת את הביטול, עד 30 שניות. אם זה נכשל, הסימון נשאר בטלפון.
- אפשרות ב: ההתנתקות לא מחכה. הביטול יישלח רק כשאותו חשבון יתחבר שוב באותו טלפון, ועד אז השרת מחזיק הסכמה שהאדם סירב לה.

### What I could not verify
- **No shell, so nothing was run.**
- **Main and the hero lab were not read.**
  - I did not read main at 5d36d02. The main checkout here is at 97549f6 and holds no DEC-194 file.
  - So I cannot confirm that items 104-107 are on main, as the dispatch states and as CH:99 doubts at 4bc06ef.
  - `wip/v2-hero-lab` 8bf78e9 was not read.
- **Code citations marked (b4416eb) were not re-read at 4bc06ef.** These include `auth/session.ts` (the timeouts and the 15 s refresh deadline), `bleHeartRate.ts`, `blePermissions.ts`, the backend export, the sessions controller and the models.
- **Re-read at 4bc06ef:**
  - `m/src/prodBootstrap.ts:100-123`
  - `m/src/experience/profile/sessionTeardown.ts:1-40`
  - `m/src/auth/authSession.ts:118-170` (signatures only)
  - `m/src/testing/api.ts` (the `reply`, `replies`, `networkError`, `never`, `log` and `pending` signatures)
  - the read starts named in RA-129
  - `docs/design-v2/pages/B1/P1/charter.md:299-306` (C9)
- **Not checked:**
  - Hermes on RN 0.88.1 and its Intl members and Web Crypto;
  - `maintainVisibleContentPosition` on Android at 0.88.1;
  - ble-plx connect by address;
  - whether a Health Connect revocation kills the process (RA-131);
  - whether OPS-516's local backend exists;
  - whether `docs/design-v2/pages/B3/gates.json` exists (it is planned, CH:160-162).
- **Bindings assumed in the proposed tests:** the module names of planned files (`consentAdapter`, `accountAdapter`, `archiveAdapter`, `platform/exportFile`, `Dialog`, `consentTextArchive`) follow CH. The test helpers (`testing/permissions`, `testing/guards/*`, `auth/currentUser`) follow DRAFT at b4416eb.

### FINDINGS (new in this wave; the full text is in the page briefs)
- RA-126 S1 INTRODUCED `CH:533-545,622,705-713; SP:383,471,475,476` — every live lane pushes heart rate to the server, against ruling 109 read literally. · fix: owner question 1, then C-P6-2 and the copy follow. · pin: `shadow.liveHrStaysOnPhone`.
- RA-127 S2 INTRODUCED `CH:705-713 vs SP:292,475` — P6-G is recommended B in the charter, drafted for A in the spec. · fix: a DEC-142 record after question 1. · pin: the lane-rule test.
- RA-128 S1 INTRODUCED `CH:401-409; RUL:260,263` — the owed-withdrawal retry withdraws, and erases under, a later real grant. · fix: a confirmed later grant supersedes the marker, plus `grantedAt` on the status. · pin: `shadow.owedWithdraw` "RA-128".
- RA-129 S2 INTRODUCED `CH:406; SP:106; m/src/prodBootstrap.ts:113,122; m/src/health/biometricsWiring.ts:20` — the marker does not gate every read start, there is no launch hook, and the spec recommends the rejected option. · fix: one `healthReadAllowed` gate plus a boot retry. · pin: `shadow.owedWithdraw` "RA-129".
- RA-130 S2 INTRODUCED `CH:1057-1066,1102; B1 charter :304-305` — logout leaves a refused grant on the server. · fix: P9-I sends the owed withdrawal first. · pin: `shadow.owedWithdraw` "RA-130".
- RA-131 S2 NOT VERIFIED `SP:368; CH:600` — a Health Connect revocation may kill the process. · pin: the X-3 PID log.
- RA-132 S1 INTRODUCED `CH:268-271,279; SP:116,209; RUL:263` — the shared AI key inside the consent hash breaks every grant on a P10 edit. · fix: the archive stores the AI line, plus lockstep with the version. · pin: `be/tests/shadow.consentHashLockstep.test.js`.
- RA-133 S2 INTRODUCED `CH:268-271; SP:117,67` — client-side hashing drifts (isolates, NFC, CRLF, no Web Crypto). · fix: a server-side hash of the archive for the declared (version, locale). · pin: the same file.
- RA-134 S2 INTRODUCED `CH:311 vs SP:159` — back before M4 records `declined`. · fix: `unavailable`. · pin: a consentModel row and the consentPortContract addition.
- RA-135 S1 INTRODUCED `SP:44; CH:1086,1184-1192` — the opening press can confirm a destructive Dialog, including the two-tap account deletion. · fix: an open guard. · pin: `shadow.dialogOpenGuard`.
- RA-136 S2 INTRODUCED `CH:136` — FieldView `enabled` defaults to on. · fix: a required prop. · pin: `shadow.fieldViewEnabled`.
- RA-137 S2 INTRODUCED `SP:268-273,1049 vs RUL:262` — the spec's X-3 taps Agree before the final text. · fix: split X-3 at the M4 head. · pin: the manifest `consentText` field.
- RA-138 S2 INTRODUCED `SP:154-156,214-215; RUL:263` — no copy says, before the refusal, that renew-Decline after an unclear send erases. · fix: an R line in renew × submit_error. · pin: a ConsentPage table row.
- RA-139 S3 INTRODUCED `CH:1349 vs SP:922,956; CH:1296 vs SP:970` — P14 contradictions. · fix: align. · pin: the about port table.
- RA-140 S2 EXPOSED `SP:469,811,963; RUL:253` — "no health data" lines are false until BE-264 and BE-266. · fix: gate the copy on their tests. · pin: the BE-264 and BE-266 tests.
- RA-141 S2 INTRODUCED `CH:64-71,1035,1045` — a 30 s whole-call bound fails heavy streamed exports and leaves the native download running. · fix: an inactivity bound plus native cancel. · pin: `shadow.rightsBounded` "RA-141".
- RA-142 S3 INTRODUCED `CH:23 vs CH:86` — RA ids collide across batches. · fix: the `B1·`/`B3·` prefix outside the batch's own brief.
- RA-143 S3 INTRODUCED `CH:1215` — generated notices in P14's PAGE SLICE make every dependency PR re-open P14's gates. · fix: move them out of the slice.
- RA-144 S2 INTRODUCED `CH:821-822` — P8's strip is a denylist. · fix: an allowlist. · pin: `shadow.archiveAllowlist`.

### BLOCKING IDS
- **G1 blockers (the charter or spec must change before G1 passes):** RA-126, RA-128, RA-132, RA-135.
- **Carried to G9 and G10 (the fix is adopted in CH or SP; the named RED test is owed and blocks the build gate):** RA-93, RA-94, RA-95, RA-96, RA-104, RA-105, RA-116.
- **Outside B3:** the B2 brief's RA-91 (S0, PRE-EXISTING) is still owed to the owner.

### NOT VERIFIED
- RA-126 S1 — which reading of ruling 109 applies. Needs the owner's answer to question 1, then, under the literal reading, the G11P network log of a strap session.
- RA-128 S1 — needs `shadow.owedWithdraw` green, then X-3 at the M4 head (an ambiguous grant, Decline offline, a later Agree, relaunch → 0 withdraws).
- RA-132 S1 — needs `shadow.consentHashLockstep` and the lockstep assertion on the held branch.
- RA-135 S1 — needs `shadow.dialogOpenGuard`, then the G11e `adb shell input tap` double tap on P9's Delete and age rows.
- RA-93 S1 — needs `shadow.exportCrossAccount`, then the X-3 two-account run on a throttled network.
- RA-94 S1 — needs `shadow.b3AdapterEpoch` and the X-3 TalkBack dumps of B free of A's values.
- RA-95 S1 — needs the caller tables and X-3 (back during submitting → 0 starts of the Health Connect permission activity).
- RA-96 S1 — needs X-3 against a never-answering local route.
- RA-104 S1 — needs G11P with two straps and `dumpsys bluetooth_manager`.
- RA-105 S1 — needs G11P and Health Connect's access record after the switch-off time.
- RA-116 S1 — needs the measured 100k-row run before G11P saves on production.
- RA-97 S2 — needs the G11e Hermes probe on the 0.88.1 release build.
- RA-131 S2 — needs X-3 on API 34 and 36.
- RA-140 S2 — needs the BE-264 and BE-266 test runs (state at 4bc06ef not read).
- CMP-059 (a strap name containing "Garmin") — compliance at G5.

### PRIOR FINDINGS (DRAFT, status at 4bc06ef; nothing is built, so "adopted" means the fix is written into CH or SP and its pin is still owed)
- RA-93: OPEN, adopted at CH:1047, :1102, :1194. Rewritten pin; now S1.
- RA-94: OPEN, adopted at CH:57-62 and SP:62.
- RA-95: OPEN, adopted at CH:121-128 and SP:99, :350; amended by RA-134.
- RA-96: OPEN, adopted at CH:64-71 and SP:60; amended by RA-141.
- RA-97: OPEN, adopted at CH:73-77 and SP:67.
- RA-98: OPEN, adopted at CH:138-143 and SP:762; amended by RA-136.
- RA-99: OPEN, adopted at SP:38-46; amended by RA-135.
- RA-100: OPEN, closes by design (SP:231; CH:279-280) when C-P5-4 lands with no second spelling.
- RA-101: OPEN, adopted at CH:302, :310, :317 and SP:158.
- RA-102: OPEN, adopted at CH:313-327 and SP:127, :149, :153, :157.
- RA-103: OPEN, adopted at CH:303 and SP:123. The Q-12 co-sign condition is met in the spec.
- RA-104: OPEN, adopted at CH:533-540; bears on RA-126.
- RA-105: OPEN, adopted at CH:558-565; bears on RA-129.
- RA-106: OPEN, adopted at CH:588 and SP:395-396.
- RA-107: OPEN, adopted at CH:598 and SP:364.
- RA-108: OPEN, adopted at CH:539 and SP:383-384; superseded under RA-126's literal reading.
- RA-109: OPEN, adopted at CH:562, :1058-1062 and SP:362.
- RA-110: OPEN, superseded by RA-127.
- RA-111: OPEN, adopted at CH:439, :530, :550, :592, :616 and SP:313, :320, :327, :347.
- RA-112: OPEN, adopted at CH:847-851 and SP:596.
- RA-113: OPEN, adopted at CH:845 and SP:585.
- RA-114: OPEN, adopted at CH:852-854 and SP:597.
- RA-115: OPEN, adopted at CH:817-819, :855, :910 and SP:609.
- RA-116: OPEN, adopted at CH:1035; amended with the shared, expiring lock.
- RA-117: OPEN, adopted at CH:1099 and SP:753.
- RA-118: OPEN, adopted at CH:1046 and SP:739-740.
- RA-119: OPEN, adopted at CH:1053.
- RA-120: OPEN, adopted at CH:1064, :1079 and SP:704, :730, :762.
- RA-121: OPEN, adopted at CH:86 and SP:760, :923.
- RA-122: OPEN, adopted at CH:1302-1305 and SP:908.
- RA-123: OPEN, adopted at CH:1208, :1214, :1306 and SP:910.
- RA-124: OPEN (PRE-EXISTING).
- RA-125: OPEN (PRE-EXISTING).

### QA registry proposals (new; the registry is frozen)
- **QA-189 · An owed withdrawal is kept, retried and superseded correctly.** PROHIBITION; P5, P6, P9. Pass rule: `shadow.owedWithdraw` green. Severity if broken: P0. Depends on QA-099.
- **QA-190 · The health-consent hash covers the AI line and only what was approved.** OBLIGATION; P5. Pass rule: `be/tests/shadow.consentHashLockstep.test.js` green, plus the lockstep assertion. Severity if broken: P1. Depends on QA-107 and QA-080.
- **QA-191 · A destructive confirm is never reached by the press that opened it.** PROHIBITION; P6, P9. Pass rule: `shadow.dialogOpenGuard` green, plus the G11e double-tap logs. Severity if broken: P0. Depends on QA-152.
- **QA-192 (conditional on owner question 1, option א) · Live heart rate never leaves the phone.** PROHIBITION; P6, P7. Pass rule: `shadow.liveHrStaysOnPhone` green, plus the G11P network log. Severity if broken: P0. Depends on QA-184.
- **Amendments:**
  - QA-097: P8's rows come from an allowlist (RA-144).
  - QA-185: a streamed export is bounded by inactivity (RA-141).
  - QA-155: the owed-withdrawal marker is removed on deletion only, and logout sends it first (RA-130).

### TASKS rows to file
Take the next free IDs from the header. Each row carries "src: resilience-auditor, B3 PK G1 brief wave 1 (B3·RA-n), read at 4bc06ef · added: 2026-11-28".
- MB P1 · RA-126: decide ruling 109's scope; then C-P6-2 and the P6 copy.
- MB P1 · RA-128: the owed-withdrawal marker is superseded by a later grant; `grantedAt` on the status (ARCH, T8).
- MB P2 · RA-129: one health-read gate plus a boot retry; rewrite SP P5-F.
- MB P2 · RA-130: logout sends the owed withdrawal first.
- BE P1 · RA-132: the consent archive holds the AI line; lockstep with the version.
- BE P2 · RA-133: a server-side hash for the declared (version, locale); a canonical form.
- MB P2 · RA-134: pre-M4 back → unavailable.
- UI P1 · RA-135: the Dialog open guard.
- MB P2 · RA-136: FieldView `enabled` required.
- OPS P2 · RA-137: the X-3 split at the M4 head; the manifest `consentText` field.
- MB P2 · RA-138: the renew × submit_error erase line (R, with the regulatory-researcher).
- MB P3 · RA-139: P14 contradictions.
- BE P2 · RA-140: BE-264 and BE-266 gate the "no health data" copy.
- MB P2 · RA-141: the export inactivity bound plus native cancel.
- OPS P3 · RA-142: batch-prefixed RA ids.
- MB P3 · RA-143: generated notices out of P14's slice.
- MB P2 · RA-144: P8 allowlist.
- ARCH P2 · RA-127: P6-G record.
- MB P2 · RA-131: the revocation PID check.
- OPS P2: file QA-189..192 and the three amendments.
- **Updates to existing rows (no new IDs):** BE-for-RA-116 (the shared expiring lock); MB-051 (add `koko.consent.<uid>.owedWithdraw`).

### STABILITY
- **What holds at 4bc06ef, as read:**
  - the boot sync waits on the lane gate (`m/src/prodBootstrap.ts:113,122`);
  - the teardown order (`m/src/experience/profile/sessionTeardown.ts:24-40`);
  - the session epoch API (`m/src/auth/authSession.ts:131`).
- **Nothing B3-specific is pinned,** because no B3 code exists. Nothing is accepted.
- **Every RA stays open** until its TASKS row exists and either its CH or SP amendment lands or its named RED test is green.

### Page verdicts
- QA P5: CHANGES (RA-128, RA-132, RA-134, RA-137, RA-138)
- QA P6: CHANGES (RA-126, RA-127)
- QA P8: CHANGES (RA-144)
- QA P9: CHANGES (RA-135, RA-141, RA-136)
- QA P14: CHANGES (RA-139, RA-143)

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

### Open HALTs by page
These come from each charter's §9. They go into `docs/design-v2/pages/B3/gates.json` (planned, absent at 4bc06ef). B3's G1 passes only once the lists are there (CH:159-162).
- **P5:** CMP-066, CMP-067, CMP-081.
- **P6:** CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139.
- **P8:** CMP-008, CMP-022, CMP-086.
- **P9:** CMP-023, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2.
- **P14:** CMP-026, CMP-081, CMP-120.
- **H-B3-1** is closed by X1-B per CH, but the specs still list it (SP:277, :545, :683, :878, :1004). Compliance re-issues it at the round-2 G1.