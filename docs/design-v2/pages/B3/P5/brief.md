## compliance-auditor
# P5 Consent: G1 compliance brief, round 3 (replaces round 2) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- **The consent routes:**
  - grant, `compensates: <requestId>` and its four confirmations;
  - the per-user lock (FK-B3-1 A);
  - the ConsentTombstone collection (FK-B3-2 B).
- **Health Connect**, as a source label only.
- **The privacy link** through `ShellPorts.links.openLegalDoc('privacy')`, as bundled text.
- **The held AI line,** which is in the consent hash (items 115 and 139).
- **Not on this page:** OS permissions (P5 opens no OS sheet), marks, deep links, exports.

## MUST
1. **No consent pair before M4** (DEC-192 ruling 8; item 58). An Agree is tapped only on the M4-approved head, after 2026-12-18, on the emulator against the local backend (item 114). The pre-M4 owed-flag run taps no Agree (AG4-B3-08).
2. **The category list is exactly what a grant sends,** history included (CMP-075). There are no Garmin categories and no `daily_readiness` (item 23).
3. **The privacy policy is in the app:** "a privacy policy link or text within the app itself" (Play User Data, fetched today).
   - The bundled text renders once its document is bundled at M4, and equals the hosted policy at the same version (CMP-081).
   - The Play Console field points to the hosted "active, publicly accessible and non-geofenced URL (no PDFs)" (CMP-066).
4. **Disclosure truth** (Play: "Must describe the data being accessed or collected"; "Must explain how the data will be used and/or shared"):
   - heart rate is sent only while Live is on, or once on a heart press, and what is sent is stored and feeds the estimate (item 124);
   - the Health Connect history sync continues under this consent (item 130);
   - the renewal erase line names only the readings and the baseline (item 127).
   - All wording is the owner's at M4 (OPS-588, -589, -590, -593, -594).
5. **Owed withdrawal** (items 112, 119, 126; DEC-203 AG4-B3-04):
   - the marker is written before the first compensating send;
   - it clears only on `compensated`, `notRecorded`, `alreadyWithdrawn` or `superseded`, or on account deletion;
   - it is never removed on a network error, on a 401 or at logout.
6. **Health Connect** is named in Latin script, bidi-isolated, never "Connect to Health Connect". Errors are neutral and never show a raw code.
7. **Callers ask for OS permissions only on `proceed`, exactly once** (QA-099).

## MUST NOT
- Rendering the v1 consent text (item 58).
- Hashing a state notice (item 140; AG4-B3-01).
- Offering Agree in `decline_error`.
- Withdrawing a newer grant from another device (item 126).

## Open questions (owner, not settled here)
- OPS-588 to OPS-594 (DEC-203 "Not ruled here"; item 132).
- RA-145's tombstone retention and its place in the deletion cascade (RR317-9).
- The REG-206 entries (J12, (c)).
- DEC-074 (equal geometry) and DEC-087 (`T_timeout`): T9.

## Locked strings
"Health Connect" (Latin script, bidi-isolated).

## Reserved slots
- The consent document.
- `consent.error.submit` and `consent.error.submit.renew` (R; OPS-588).
- `consent.title.renew` (OPS-593).
- The held AI line.
- The privacy-link label (in the hash).

## HALTs on this page's surfaces
- CMP-066.
- CMP-067.
- CMP-081.

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. CA-B3W1-03, -04 and -05 are closed. The REG-206 entry stays owed.
## regulatory-researcher
# P5 · Consent · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## 0. B3 common part (P6, P8, P9 and P14 take this in by reference)

### 0.1 In force now / applies from
- **Today:** production holds only the owner, and B3 is lab-only.
- **Every B3 obligation binds from the cutover with M4, about 2026-12-18.**
- **The held branch carries C-P5-1 to C-P5-7, and every one of them is (c).**
- **Israel** (the PPL as amended, in force since 14 Aug 2025) and **the EU at grade only:** as in B2 §0.1.

### 0.2 Jurisdiction matrix
- As B2 §0.2.
- Item 27 is still the owner's unverified statement (item 107). If it is wrong, the UK, US and EU lines come back.

### 0.3 The pivot for B3, this round
**Which processing actually runs at the cutover head?**
- when heart rate leaves the phone (items 124 and 130);
- whether anything writes learned taste (fact 2 of round 2; items 117, 118, 122 and 127);
- whether a Spotify-derived music profile exists (items 125 and 137).

This is a question of fact. G12F answers it against the head, and the owner rules each wording at M4 (item 132).

### 0.4 Obligations that attach regardless
- **A1–A11 and I1–I5:** as in B2 §0.4.
- **A12:** when heart rate leaves the phone (item 124), as in B2 §0.4.
- **A13. The owner's consent mechanisms are his own rulings, and the build implements them exactly** (item 135; DEC-203):
  - AG4-B3-01: a grant only from a question state, and no notice key hashed;
  - AG4-B3-02: the framing follows `consent_stale`;
  - AG4-B3-04: the four confirmations;
  - RA-145: the tombstone;
  - RA-147: server insertion time;
  - AG4-B3-10: the strap states (item 138);
  - AG4-B3-11 and AG4-B3-12: the send gate and the background behaviour.
- **A14. New persisted personal data gets a retention period and a place in the deletion cascade in the PR that creates it** (OPS-603; Art. 5(1)(e) at EU grade; PPL s.17 information security, REPRODUCTION).

### 0.5 Counter-case
- As B2 §0.5.
- **C5. The tombstone is not personal data.**
  - It must overcome: it holds a `userId`, which is linked to a person by design.

### 0.6 T9 at this HEAD
- **DEC-039, DEC-074, DEC-080, DEC-087 and DEC-089 are OPEN.** Whether AG4-B3-04 presumes DEC-089 is NOT VERIFIED (RR317-11).
- **Items 108–140 are recorded only on #317.**
- **Charter §0.9 cites "items 108–135".** It omits items 137, 138, 139 and 140 (RR-B3R3-1).

### 0.7 Unretrieved
- **U1:** EDPB Guidelines 05/2020. ¶108 bears on the hash scope.
- **U3:** Amendment 13 as enacted.
- **U4:** the PPA's consent guidance.
- **U5:** IS 5568 (a paid standard, from the Standards Institution of Israel).
- **U6:** the definitions in the Equal Rights for Persons with Disabilities Law.
- **U8:** Data Act Arts 6(2) and 50.
- **U9:** RCW 19.373 (moot for v1).
- **U12:** Railway's log retention (`OPS-604`). The owner reads it in the console.

## 1. Facts at this HEAD
- **Account deletion erases the consent records** (round 2: `backend/app/services/privacy/erasure.js:99`).
- **The tombstone is not yet in the cascade** (OPS-603).
- **In v1, nothing writes learned taste** (round 2, fact 2).
- **The Health Connect history sync starts at launch, when the lane boots open** (`mobile/KokonadaHealth/src/prodBootstrap.ts:122`), and from the connect and profile screens. I found no background scheduler in `src/health/**`.

## 2. MUST
- **P5-M1. The document (C-P5-4, held) covers, in EN and HE:**
  1. The controller and privacy@kokonada.com (items 28 and 22; s.11; Art. 13(1)(a)).
  2. Each purpose: reading, the baseline, the estimate from taps and readings (stopped without consent, item 108), choosing music, showing readings back.
     - When heart rate leaves the phone (item 124).
     - That what is sent is stored and feeds the estimate.
     - That the Health Connect history sync runs under this consent (item 130).
     - "Only" is the owner's (`OPS-589`).
  3. Voluntariness, and that mood only stays whole (s.11(1); Recital 42).
  4. Recipients and transfers abroad (s.11(4); REG-257).
  5. Access and correction (s.11(5)).
  6. Withdrawal any time on P9, one button and one confirm (Art. 7(3)).
  7. What withdrawal erases and what stays, true of the code at the cutover head.
     - The learned-taste clause is `OPS-590`.
     - "The music profile stays" is checked against item 137 (RR-B3R3-6).
     - Notes follow DAN-133 and BE-266 (`OPS-598`).
  8. Only what runs in v1 (items 117 and 122).
  9. Renewal after an unclear send erases the readings and the personal baseline from the earlier period, and only that (items 115 and 127; `OPS-588`).
     - "Readings" is defined to cover nightly summaries and session heart data.
- **P5-M2. The AI line** is the shared held key, inside the hash, and locked to the version (items 115, 120 and 139).
- **P5-M3. Decline and Agree are equal and plain:** Decline first, identical geometry, no primary (DEC-074 OPEN, T9).
  - In `submit_error`, Decline and Try again; Try again sends 0 grant POSTs (AG4-B3-01).
- **P5-M4. "Decline always leaves no consent" holds across process death** (items 112, 119 and 126; AG4-B3-04).
  - The flag is written before the first compensating send.
  - It clears on `compensated`, `notRecorded`, `alreadyWithdrawn` or `superseded`, or on account deletion.
  - It never clears at logout, on a network error or on a 401.
- **P5-M5. Every text says, before a Decline, what that Decline erases** (item 115; s.11(1); Art. 7(3)).
  - The renew line shows whenever `submit_error` was entered from `consent_stale` (AG4-B3-02).
- **P5-M6. The categories shown equal the categories sent** (REG-030; CMP-075). No Garmin item, no Training Readiness.
- **P5-M7. No grant before M4.** In testing, Agree only from the M4-approved head, on the emulator (item 114).
- **P5-M8. The hash covers exactly the consent text above Agree in a question state** (items 120 and 140).
  - It holds the union scope (`OPS-591`), in one defined reading order.
  - A transient state notice is not hashed (item 140).
  - Whether the renewal "what-changed" block is a notice or consent text is `OPS-608` (RR-B3R3-2).
- **P5-M9. A late grant after its compensation records nothing** (RA-145).
  - The tombstone's retention is no shorter than the longest grant-request lifetime, and it is in the deletion cascade (OPS-603).

## 3. MUST NOT
- No default choice, scroll gate or bundling (REG-035).
- The v1 text is never rendered (item 58).
- No inferred state shapes P5 (REG-057).
- P5 never opens itself (REG-041).
- No Agree while an owed withdrawal stands.

## 4. Open questions (each the owner's at M4 unless marked)
- `OPS-588`: the renew line and the document's erasure clause.
- `OPS-589`: "only to choose music".
- `OPS-590`: the learned-taste clause (CA-B3W2-06 against RR-B3R2-5; item 133).
- `OPS-591`: the hash lists, and their order.
- `OPS-592`: the lab key name (P3).
- `OPS-593`: `consent.title.renew`.
- `OPS-594`: `consent.error.decline`.
- `OPS-603`: the tombstone retention, in its code PR.
- `OPS-607`: item 118's server change.
- `OPS-608`: the renewal notice under item 140.
- **EU-grade note only:** REG-065 (ePrivacy Art. 5(3)).

## 5. Strings
- **Bound:** `PRIVACY_POLICY_LABEL` and its twin; `legal.privacyContact`.
- **R (owner, M4):** `consent.title.first` and `.renew`; `legal.aiDisclosure.short`; `consent.subtitle.*`; the document and the what-changed block; the category labels; `consent.version`; `consent.decline` and `.agree`; `consent.error.submit`, `.submit.renew` and `.decline`; `consent.ack.*`; `consent.needsUpdate.*`; the controller line.
- **Lab, X-3 and G11P only:** `consent.notice.unavailable` (or `previewOnly`, `OPS-592`), `consent.preview.marker`, `consent.version.proposed`.
- **N·G5:** `consent.submitting`.
- **N:** `consent.checking`, `.check.error`, `.retry`, `.close.action`.

## 6. Device storage (REG-206, owner (c))
- `koko.consent.<uid>.owedWithdraw`.

## 7. NOT VERIFIED
- Whether AG4-B3-04 presumes DEC-089.
- The longest grant-request lifetime (it sets RA-145's retention floor).

## 8. By market
- **Israel:** ss.3 ("מדעת"), 11 and 13–14 (REPRODUCTION).
- **EU grade:** Arts 4(11), 5(1)(e), 7, 9(2)(a) and 13; Recitals 32, 42 and 43; Art. 50(3).

## 9. HALTs
CMP-066, CMP-067, CMP-081.

## 10. What I am not saying
- That the consent is valid.
- That any proposal is approved.
- That the tombstone's retention may be any particular value.
## resilience-auditor
# P5 · Consent: G1 resilience brief, round 2 (B3) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

This replaces my wave-1 section (G1·B3) and takes in CS·B3. It holds B3's section S for all five pages. Inputs: CH and SP at H, AR3 and DS3 B3 parts, DEC-194 items 112–140, DEC-203, and forks FK-B3-1 A and FK-B3-2 B. Bare ids are B3's.

## S. Shared base (status)
- RA-94 (epoch), RA-95 (port contract, CH:147-158), RA-96 (bounds), RA-97, RA-98, RA-99, RA-135 (open guard, now on the disclosure Dialogs too, RA-150), RA-140, RA-142: adopted. Pins owed (G1·B3 §S).
- B3X-3 (CH:176-192): rule 3 now gates the lane's push start and `lane.oneShot()`. Rule 4: `clear` on the four confirmations.

## 1. State matrix
| QA | State | Expected | Pin or capture |
|---|---|---|---|
| QA-P5-01 | checking | 400 ms, then ProgressText; the owed call first; `superseded` → `ready` → `proceed`, no modal (CH:431) | consentModel bound row; P5-03, P5-15 |
| QA-P5-02 | ready | renders nothing | consentPortContract |
| QA-P5-03 | long document | scrolls; the pair stays visible | P5-09 |
| QA-P5-04 | consent_stale | renew framing from the machine, whatever the route's intent (AG4-B3-02) | consentModel; P5-02, P5-05 |
| QA-P5-05 | submit_error | Decline + Try again, equal geometry; Try again re-reads with 0 grant POSTs; renew erase line only when entered from `consent_stale` (CH:438-443) | CH:357 row; P5-05 |
| QA-P5-06 | Agree's answer | 2xx recorded / the app's typed refusal / anything else ambiguous (RA-163) | `shadow.backAfterAmbiguous` RA-163 cases |
| QA-P5-07 | declining | the marker first, then one compensating call; four confirmations → `declined`, otherwise `decline_error` and the marker kept (CH:447-448) | `shadow.owedWithdraw` (CS·B3) |
| QA-P5-08 | Back or Close after an unanswered Agree | from submit_error or the question state: the same compensating path as Decline, never a bare `declined` (RA-162) | `shadow.backAfterAmbiguous` |
| QA-P5-09 | slow / hung | ProgressText at 400 ms; 30 s bound; a late 201 dropped by epoch; a late grant on the server recorded as nothing (tombstone) | consentModel + `shadow.consentCompensate` cases 1–2 |
| QA-P5-10 | server lock down (FK-B3-1 A) | grant and compensate answer 503 and write nothing; the marker stays; check_error / submit_error | `shadow.consentLockFailsClosed` |
| QA-P5-11 | two devices (item 126) | a newer grant answers `superseded`; the flag goes and the grant stands | `shadow.consentCompensate` cases 3 and 7; X-3 two emulators |
| QA-P5-12 | renewal compensation (item 127) | the taste kept; readings and baseline erased; the renew line true in every branch (RA-169) | case 4 + G12F truth check |
| QA-P5-13 | preview_only | Back and Close → `unavailable` | P5-08 |
| QA-P5-14 | account switch / process death | modal removed → `unknown`; the marker survives | consentPortContract; X-3 `am kill` |
| QA-P5-15 | reduced motion / battery saver | no loops | `-LM`, `-DB` |
| QA-P5-16 | 200% font; RTL; 320; ≥ 600; landscape | as G1·B3 | P5-01, P5-11..14 |

## 2. Stress and boundary cases
- **Carried:** G1·B3 P5 §3.
- **Interleaving:** `Promise.all([grant(new), compensate(old)])` 20 times → the newer grant always stands, and no tie reads as withdrawn.
- **Lock TTL:**
  - a lock held past its TTL is never released by the old holder (the release checks the token);
  - Redis down → 503 and 0 writes, in `NODE_ENV=test` too.
- **Tombstone timing:**
  - the TTL is at least 2 × the server's request timeout;
  - a grant arriving after a compensate with the same requestId → nothing recorded;
  - the same tombstone written twice → one row (a unique {userId, requestId}).
- **Back paths:** Back during submitting → `unknown` (the Agree stands). Back in submit_error → compensates. Back after Try again → compensates.

## 3. Findings
**RA-162 · S0 · INTRODUCED · CH:451-455 (Back), CH:448; SP:198 ("—" for back in submit_error), SP:195 · Back or Close after an unanswered Agree records a refusal while the grant stands on the server.**
- What happens:
  - CH maps Back "with the question shown" to `declined`, and SP leaves back undefined in `submit_error`.
  - RA-145's rule (CH:448) covers only Decline. So Agree on a flaky network, then `submit_error`, then system Back settles `declined` with no compensating call. A grant already recorded, or still in flight, stands.
  - The same happens after Try again re-reads no grant and returns to the question state.
  - The result is a consent the person refused, recorded in production, with no marker to retry. This is RA-145's outcome through the most common gesture.
- Fix:
  - After an Agree whose answer was not received in this presentation, Back and Close in `submit_error` or a question state take the `declining` path: the marker first, then one compensating call.
  - The modal leaves at once (CMP-111). The adapter finishes under the epoch and settles `declined` on a confirmation, or `unknown` with the marker kept.
  - SP:198 states it.
- Pin: `shadow.backAfterAmbiguous.test.ts` (below), plus consentModel rows.
- TASKS: MB P0 · RA-162 · Back and Close after an unanswered Agree compensate.

**RA-163 · S1 · INTRODUCED · CH:448 ("answer was not received"); fork FK-B3-1 A (fails closed with 503) · "Answer received" is undefined for a 5xx.**
- What happens:
  - FK-B3-1 A makes 503 a deliberate "nothing written" answer.
  - The edge (502, 503 or 504) can also answer after the app has written the grant.
  - A client that treats any 503 as received and not recorded then lets a plain Decline leave a recorded grant (RA-145's outcome).
- Fix: only a 2xx with the outcome, or a 4xx/5xx carrying the app's typed JSON code (e.g. the lock's), counts as received. Every other status or body (HTML, empty, an untyped 5xx, a network error, a timeout) is ambiguous.
- Pin: `shadow.backAfterAmbiguous.test.ts`, RA-163 cases.
- TASKS: MB P1 · RA-163 · classify grant answers; typed codes only.

**RA-164 · S2 · INTRODUCED · fork FK-B3-1 A; `backend/tests/helpers/realRedis.js:9-14,56-65`; CS·B3's `shadow.consentCompensate` (it mocks `getRedis` null) · The lock has no proof that runs in CI, and the harness pushes toward failing open.**
- What happens:
  - The real-Redis lane is skipped unless `REDIS_TEST_URL` is set ("developer machine only").
  - Every consent suite that mocks `getRedis` to null turns red once the lock fails closed. The easy fix is a test-env bypass, which leaves the lock untested.
  - My own round-2 source would answer 503 in every case.
  - No rule requires the release to check the holder's token.
- Fix:
  - a CI test that fails closed with a null Redis in `NODE_ENV=test`;
  - the compensate suite moves to the real-Redis lane, its output pasted with `REQUIRE_REAL_REDIS=1`;
  - suites that need a lock inject a stateful fake (SET NX PX, token-checked release);
  - the release compares the token (one atomic compare-and-delete).
- Pin: `shadow.consentLockFailsClosed.test.js` and the revised `shadow.consentCompensate.test.js` (below).
- TASKS: BE P2 · RA-164 · the consent lock's tests and token release.

**RA-165 · S2 · INTRODUCED · fork FK-B3-2 B; CH:388-390; `backend/tests/accountDeletionConsentMark.integration.test.js:289` (the cascade is parsed from erasure.js) · Three tombstone rules are missing.**
- The TTL is "from the longest request lifetime", but nothing bounds that lifetime unless the server sets its request timeout.
- No guard makes a new userId collection join the deletion cascade or a named retained list. A tombstone left after deletion is "a purge that leaves a document", bounded by its TTL.
- An idempotent write needs a unique {userId, requestId} index (T5, owner (b)).
- Fix: the PR that builds it sets `server.requestTimeout`, TTL ≥ 2 × it, the unique index, and the cascade or retained placement (RR317-9).
- Pin: `shadow.userDataCascade.test.js` (below).
- TASKS: BE P2 · RA-165 · tombstone TTL, index and cascade guard.

**RA-169 · S2 · INTRODUCED · SP renew-line row (DS3 B3/P5 EDIT 23: "true whether or not the grant was recorded"); CH:379-381 · The renew erase line is false in three of the four branches.**
- `consent.error.submit.renew` says that Don't agree now "also deletes the readings and baseline".
- `notRecorded`, `alreadyWithdrawn` and `superseded` write and purge nothing (CH:379-381). So the line is false whenever the renew grant did not land.
- Fix: the owner rules at M4 (OPS-588). Either the server erases the earlier-period readings on a renewal Decline in every branch, or the line is conditional.
- Pin: a `shadow.consentCompensate` renewal `notRecorded` case, written to the ruling; the G12F truth check names it.
- TASKS: REG P2 · RA-169 · the renew line in each branch (OPS-588).

**Carried:**
- RA-128: CLOSED in text (CH:185-189, :447; SP:98-100).
- RA-145: Decline path CLOSED (CH:388, :448; SP:99). Open through RA-162 and RA-163.
- RA-147, RA-148 and RA-149: CLOSED.
- RA-129, RA-130, RA-132, RA-133, RA-134, RA-137, RA-138: adopted, pins owed.
- RA-100..103: adopted.

## 4. Required captures
- **jest and backend:**
  - `shadow.consentPortContract`;
  - `shadow.owedWithdraw` (CS·B3 source);
  - `shadow.backAfterAmbiguous`;
  - `shadow.consentLockFailsClosed` (CI);
  - `shadow.consentCompensate` (real-Redis lane, output pasted);
  - `shadow.userDataCascade`;
  - `shadow.consentHashLockstep`;
  - `consentTextLockstep`;
  - the consentModel rows at CH:514-522 plus RA-162's.
- **G11e (lab, fake port):** P5-01..15, with P5-05's Try again log and a back in `submit_error`.
- **X-3 (held branch head, no Agree before M4):** a seeded flag and relaunch; two emulators (`superseded`).
- **X-3, M4 head:** a held grant POST on a throttled proxy, then Back (RA-162), then the late delivery → not granted.
- **G11P:** `ready` on the owner's grant only.

## 5. Proposed tests
CS·B3's `shadow.owedWithdraw` stands. Its `shadow.consentCompensate` source is superseded by the one below.

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.backAfterAmbiguous.test.ts
// RA-162 (S0, INTRODUCED), RA-163 (S1, INTRODUCED) · items 24, 112, 126, RA-145, CMP-111. Back or Close after an Agree
// whose answer was not received takes the compensating path (marker first, one call naming the request), never a bare
// `declined`. Only the app's typed answer counts as received. Real AuthSession and the consent adapter over FakeApi; the KV
// is a Map that outlives jest.resetModules. Only `configureConsentAdapter`, `grant`, `retryAfterAmbiguous`,
// `dismissAfterAmbiguous`, the result kinds, the typed code `consent_busy` and the module paths may adapt. RED until
// consentAdapter.ts exists.
export {};
import { FakeApi } from '../testing/api';

const A = { id: 'a'.repeat(24), displayName: 'A', email: 'a@example.invalid' };
const MARKER = `koko.consent.${A.id}.owedWithdraw`;
const device = new Map<string, string>();
const kv = {
  getString: (k: string) => device.get(k) ?? null,
  set: (k: string, v: string) => { device.set(k, v); },
  delete: (k: string) => { device.delete(k); },
};
const flush = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };
const grantPosts = (api: FakeApi) => api.log.filter((r) => r.method === 'POST' && r.path === '/api/consent');
const withdrawPosts = (api: FakeApi) => api.log.filter((r) => r.method === 'POST' && r.path === '/api/consent/withdraw');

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
beforeEach(() => { device.clear(); });

describe('shadow · RA-162 · Back after an unanswered Agree compensates', () => {
  it('Back in submit_error: the marker is written, then one call naming the request', async () => {
    const w = await launch((api) => {
      api.on('POST', '/api/consent/withdraw').never();
      api.on('POST', '/api/consent').networkError();
    });
    await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'ambiguous' });
    const requestId = (grantPosts(w.api)[0]?.body as any)?.requestId;
    expect(typeof requestId).toBe('string');
    void w.consent.dismissAfterAmbiguous({ via: 'back' });
    await flush();
    expect(device.has(MARKER)).toBe(true);
    expect(withdrawPosts(w.api).map((r) => (r.body as any)?.compensates)).toEqual([requestId]);
  });

  it('Back from the question state after Try again read no grant: still one compensating call', async () => {
    const w = await launch((api) => {
      api.on('POST', '/api/consent/withdraw').reply(200, { outcome: 'notRecorded' });
      api.on('POST', '/api/consent').networkError();
      api.on('GET', '/api/consent/status').reply(200, { granted: false, staleVersion: false, currentVersion: 2 });
    });
    await w.consent.grant({ intent: 'connectHealth' });
    const requestId = (grantPosts(w.api)[0]?.body as any)?.requestId;
    await expect(w.consent.retryAfterAmbiguous()).resolves.toMatchObject({ kind: 'question' });
    await expect(w.consent.dismissAfterAmbiguous({ via: 'back' })).resolves.toMatchObject({ kind: 'declined' });
    expect(grantPosts(w.api)).toHaveLength(1);
    expect(withdrawPosts(w.api).map((r) => (r.body as any)?.compensates)).toEqual([requestId]);
    expect(device.has(MARKER)).toBe(false);
  });
});

describe("shadow · RA-163 · only the app's typed answer counts as received", () => {
  it.each<[string, (api: FakeApi) => void]>([
    ['an edge 502 with HTML', (api) => { api.on('POST', '/api/consent').reply(502, '<html>Bad gateway</html>' as any); }],
    ['a 503 with no typed code', (api) => { api.on('POST', '/api/consent').reply(503, {}); }],
    ['a 504 with an empty body', (api) => { api.on('POST', '/api/consent').reply(504, '' as any); }],
  ])('%s → ambiguous', async (_l, script) => {
    const w = await launch(script);
    await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'ambiguous' });
  });

  it("the server lock's typed 503 → not recorded; a later Back sends nothing", async () => {
    const w = await launch((api) => { api.on('POST', '/api/consent').reply(503, { error: 'consent_busy' }); });
    await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'notRecorded' });
    await w.consent.dismissAfterAmbiguous({ via: 'back' }).catch(() => undefined);
    expect(withdrawPosts(w.api)).toHaveLength(0);
    expect(device.has(MARKER)).toBe(false);
  });
});
```

```js
// backend/tests/shadow.consentLockFailsClosed.test.js
'use strict';
// RA-164 (S2, INTRODUCED) · FK-B3-1 A (fails closed), C-P5-6. With no Redis, in NODE_ENV=test as in production, the grant
// and the compensating call write nothing (no ConsentRecord row, no tombstone) and fail with the typed 503. Runs in CI.
// It also fails on a test-only bypass of the lock. Only `compensateWithdrawal`, the `requestId` option, the typed
// rejection shape (statusCode 503 or code `consent_busy`) and the tombstone collection name may adapt. RED until C-P5-6.
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;
jest.mock('../app/config/redis', () => ({ getRedis: () => null }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const consent = require('../app/services/privacy/consent');

const PURPOSE = consent.HEALTH_CONSENT_PURPOSE;
const typed503 = (e) => e && (e.statusCode === 503 || e.status === 503 || e.code === 'consent_busy');
jest.setTimeout(120000);
let mem;
beforeAll(async () => { mem = await MongoMemoryServer.create(); await mongoose.connect(mem.getUri(), { dbName: 'kokonada_consent_lock_shadow' }); });
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
let n = 0;
const seedUser = () => { n += 1; return User.create({ ssoProvider: 'google', ssoId: `sso-lock-${n}`, email: `lock${n}@example.invalid` }); };
const tombstones = () => mongoose.connection.db.collection('consenttombstones').countDocuments({});

describe('shadow · RA-164 · the consent lock fails closed', () => {
  it('grant with no Redis: a typed 503, 0 rows', async () => {
    const u = await seedUser();
    const err = await consent.recordConsent(u._id, { purpose: PURPOSE, dataCategories: ['heart_rate'],
      clientVersion: consent.CURRENT_CONSENT_VERSION, requestId: 'req-1' }).then(() => null, (e) => e);
    expect(typed503(err)).toBe(true);
    expect(await ConsentRecord.countDocuments({ userId: u._id })).toBe(0);
  });

  it('compensate with no Redis: a typed 503, 0 rows, 0 tombstones', async () => {
    const u = await seedUser();
    const err = await consent.compensateWithdrawal(u._id, { purpose: PURPOSE, compensates: 'req-1' }).then(() => null, (e) => e);
    expect(typed503(err)).toBe(true);
    expect(await ConsentRecord.countDocuments({ userId: u._id })).toBe(0);
    expect(await tombstones()).toBe(0);
  });
});
```

```js
// backend/tests/shadow.consentCompensate.test.js
'use strict';
// RA-145 (S0), RA-147, RA-164, items 118, 126, 127 · C-P5-6 under FK-B3-1 A and FK-B3-2 B. Supersedes the round-2
// source, which mocked Redis as null (the lock now fails closed there). Runs on the real-Redis lane (loopback, db 15);
// the evidence run sets REQUIRE_REAL_REDIS=1 and pastes the output into the PR. Cases 1-6 are the round-2 cases; case 7
// races a newer grant against a compensation under the lock. Only `compensateWithdrawal`, the `requestId` option, the
// outcome names and `ConsentRecord.latestFor`'s call shape may adapt.
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
let mockClient = null;
jest.mock('../app/config/redis', () => ({ getRedis: () => mockClient }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { describeRealRedis, openTestRedis, flushTestDb } = require('./helpers/realRedis');
const User = require('../app/models/User');
const BiometricLog = require('../app/models/BiometricLog');
const ConsentRecord = require('../app/models/ConsentRecord');
const { RewardEvent } = require('../app/models/RewardEvent');
const { PersonalWeights } = require('../app/models/PersonalWeights');
const consent = require('../app/services/privacy/consent');

const PURPOSE = consent.HEALTH_CONSENT_PURPOSE;
const grant = (userId, requestId) => consent.recordConsent(userId, {
  purpose: PURPOSE, dataCategories: ['heart_rate'], clientVersion: consent.CURRENT_CONSENT_VERSION, requestId,
});
const compensate = (userId, requestId) => consent.compensateWithdrawal(userId, { purpose: PURPOSE, compensates: requestId });
const isGranted = async (userId) => (await ConsentRecord.latestFor(userId, PURPOSE))?.status === 'granted';
const tick = () => new Promise((r) => setTimeout(r, 5));
const HOUR = 3600 * 1000;
jest.setTimeout(180000);

describeRealRedis('shadow · C-P5-6 · the compensating withdrawal under the lock', (url) => {
  let mem;
  beforeAll(async () => {
    mockClient = await openTestRedis(url);
    mem = await MongoMemoryServer.create();
    await mongoose.connect(mem.getUri(), { dbName: 'kokonada_consent_compensate_shadow' });
  });
  afterAll(async () => { await mongoose.disconnect(); await mem.stop(); await mockClient.quit(); mockClient = null; });
  beforeEach(async () => {
    await flushTestDb(mockClient);
    await Promise.all([User.deleteMany({}), BiometricLog.deleteMany({}), ConsentRecord.deleteMany({}),
      RewardEvent.deleteMany({}), PersonalWeights.deleteMany({})]);
    jest.spyOn(console, 'info').mockImplementation(() => {});
  });
  afterEach(() => { jest.restoreAllMocks(); });

  let n = 0;
  const seedUser = () => { n += 1; return User.create({ ssoProvider: 'google', ssoId: `sso-cc-${n}`, email: `cc${n}@example.invalid`,
    wearableProvider: 'garmin', garminUserId: `garmin-cc-${n}` }); };
  const reading = (userId, recordedAt) => BiometricLog.create({ userId, heartRate: 61, source: 'garmin', activity: 'resting', recordedAt });
  async function taste(userId) {
    await RewardEvent.create({ userId, bucket: { stateDomain: 'rest', targetBand: 'resting', hourBin: 1 }, rewardSum: 2.5, count: 4, updatedAt: new Date() });
    await PersonalWeights.create({ userId, deltas: { taste: 0.2, feature: -0.1, genre: 0, rotation: 0.05 }, updates: 12, updatedAt: new Date() });
  }
  const counts = async (userId) => ({
    readings: await BiometricLog.countDocuments({ userId }),
    rewardEvents: await RewardEvent.countDocuments({ userId }),
    personalWeights: await PersonalWeights.countDocuments({ userId }),
  });

  it('1 · RA-145: compensated before it lands → notRecorded, and the late grant is never recorded', async () => {
    const u = await seedUser();
    await expect(compensate(u._id, 'req-late')).resolves.toMatchObject({ outcome: 'notRecorded' });
    await grant(u._id, 'req-late').catch(() => undefined);
    expect(await isGranted(u._id)).toBe(false);
    expect(await ConsentRecord.countDocuments({ userId: u._id, status: 'granted' })).toBe(0);
  });

  it('2 · RA-145: a duplicate delivery after compensation changes nothing', async () => {
    const u = await seedUser();
    await grant(u._id, 'req-a');
    await expect(compensate(u._id, 'req-a')).resolves.toMatchObject({ outcome: 'compensated' });
    await grant(u._id, 'req-a').catch(() => undefined);
    expect(await isGranted(u._id)).toBe(false);
    expect(await ConsentRecord.countDocuments({ userId: u._id, status: 'granted' })).toBe(1);
  });

  it('3 · item 126: a newer grant from another request stands; nothing is written', async () => {
    const u = await seedUser();
    await grant(u._id, 'req-old'); await tick(); await grant(u._id, 'req-new');
    await reading(u._id, new Date()); await taste(u._id);
    const rowsBefore = await ConsentRecord.countDocuments({ userId: u._id });
    await expect(compensate(u._id, 'req-old')).resolves.toMatchObject({ outcome: 'superseded' });
    expect(await isGranted(u._id)).toBe(true);
    expect(await ConsentRecord.countDocuments({ userId: u._id })).toBe(rowsBefore);
    expect(await counts(u._id)).toEqual({ readings: 1, rewardEvents: 1, personalWeights: 1 });
  });

  it('4 · item 127: at renewal with no health data after it, the taste stays and the earlier readings go', async () => {
    const u = await seedUser();
    await grant(u._id, 'req-first'); await reading(u._id, new Date()); await taste(u._id); await tick();
    await grant(u._id, 'req-renew');
    await expect(compensate(u._id, 'req-renew')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await isGranted(u._id)).toBe(false);
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 1, personalWeights: 1 });
  });

  it('5 · RA-147: a reading inserted after the grant counts as after, whatever its device time', async () => {
    const u = await seedUser();
    await taste(u._id); await grant(u._id, 'req-x'); await tick();
    await reading(u._id, new Date(Date.now() - HOUR));
    await expect(compensate(u._id, 'req-x')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 0, personalWeights: 0 });
  });

  it('6 · RA-147: a reading inserted before the grant never counts as after, whatever its device time', async () => {
    const u = await seedUser();
    await taste(u._id); await reading(u._id, new Date(Date.now() + HOUR)); await tick();
    await grant(u._id, 'req-y');
    await expect(compensate(u._id, 'req-y')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 1, personalWeights: 1 });
  });

  it('7 · item 126 under the lock: a newer grant racing the compensation always stands (20 races)', async () => {
    for (let i = 0; i < 20; i += 1) {
      const u = await seedUser();
      await grant(u._id, `old-${i}`); await tick();
      const [, out] = await Promise.all([grant(u._id, `new-${i}`), compensate(u._id, `old-${i}`)]);
      expect(['compensated', 'superseded']).toContain(out.outcome);
      expect(await isGranted(u._id)).toBe(true);
    }
  });
});
```

```js
// backend/tests/shadow.userDataCascade.test.js
'use strict';
// RA-165 (S2, INTRODUCED) · FK-B3-2 B, RR317-9: every registered model with a `userId` path joins the account-deletion
// cascade (erasure.js `X.deleteMany({ userId })`, the form accountDeletionConsentMark.integration.test.js:289 parses) or
// sits on a named, reviewed retained list. ConsentTombstone must exist and be placed, and it must outlive the longest
// request the server accepts. Only the names `RETAINED_AFTER_DELETION`, `CONSENT_TOMBSTONE_TTL_SECONDS`,
// `SERVER_REQUEST_TIMEOUT_MS` and their module paths may adapt. RED until the tombstone PR lands.
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const MODELS = path.join(__dirname, '../app/models');
for (const f of fs.readdirSync(MODELS)) if (f.endsWith('.js')) require(path.join(MODELS, f));
const erasureSrc = fs.readFileSync(path.join(__dirname, '../app/services/privacy/erasure.js'), 'utf8');
const cascaded = new Set([...erasureSrc.matchAll(/(\w+)\.deleteMany\(\s*\{\s*userId\s*\}/g)].map((m) => m[1]));
const { RETAINED_AFTER_DELETION = [] } = require('../app/services/privacy/erasure');

describe('shadow · RA-165 · no userId collection escapes the deletion decision', () => {
  it('vacuity: models load and the cascade parses', () => {
    expect(mongoose.modelNames().length).toBeGreaterThan(5);
    expect(cascaded.size).toBeGreaterThan(3);
  });
  it('ConsentTombstone exists', () => { expect(mongoose.modelNames()).toContain('ConsentTombstone'); });
  it('every model with a userId path is cascaded or retained by name', () => {
    const undecided = mongoose.modelNames()
      .filter((name) => mongoose.model(name).schema.path('userId'))
      .filter((name) => !cascaded.has(name) && !RETAINED_AFTER_DELETION.includes(name));
    expect(undecided).toEqual([]);
  });
  it('the tombstone outlives the longest request the server accepts', () => {
    const { CONSENT_TOMBSTONE_TTL_SECONDS } = require('../app/config/retention');
    const { SERVER_REQUEST_TIMEOUT_MS } = require('../app/config/server');
    expect(Number.isFinite(SERVER_REQUEST_TIMEOUT_MS) && SERVER_REQUEST_TIMEOUT_MS > 0).toBe(true);
    expect(CONSENT_TOMBSTONE_TTL_SECONDS * 1000).toBeGreaterThanOrEqual(2 * SERVER_REQUEST_TIMEOUT_MS);
  });
});
```

## 6. False-green traps
- **Carried:** G1·B3 P5 §5.
- A compensate suite that mocks Redis away, or a test-env bypass of the lock (RA-164).
- The real-Redis lane skipped in CI and read as a pass.
- A Back test that presses Back only before any Agree.
- An answer-classification test with only `networkError()` (RA-163).

## 7. NOT VERIFIED
- RA-162 S0: needs `shadow.backAfterAmbiguous` green, then X-3 at the M4 head (a held grant on a throttled proxy, Back, the late delivery → not granted).
- RA-163 S1: needs the same file, plus an X-3 edge 502 after the write (a local proxy).
- RA-145 S0: `shadow.consentCompensate` cases 1, 2 and 7 on the real-Redis lane, with the output pasted.
- RA-131 S2: X-3 on API 34 and 36.
- RA-169: the owner at M4 (OPS-588).

QA P5: CHANGES (RA-162, RA-163; rows RA-164, RA-165, RA-169)
