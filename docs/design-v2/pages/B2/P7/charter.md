# P7 charter: Body (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` (ADR-0018 present; ADR-0019 planned) and `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. D: `docs/design-v2/pages/B2/P7/`. (R2) Main is now at `5d36d02`.

## 0. Common rules
B1 P1 §0 and B2 §0 (P2 charter §0), by reference.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P7/BodyPage.tsx`. Route `P7.body`, a main tab (in flow, not a field tab).

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P7/BodyPage.tsx`, `.../route.ts`, `.../model/bodyModel.ts`, `.../model/labelKeys.ts`, `.../components/MetricRow.tsx` (r3, E-P7-1; was `MetricTile.tsx`), `.../components/StateHeadline.tsx`, `.../copy/keys.ts`, `.../__tests__/`.
- Lab: `mobile/KokonadaHealth/src/design/lab/pages/P7/scenes.tsx`, `.../fakeBodyPort.ts`.
- Seam files: (planned) `mobile/KokonadaHealth/src/app/ports/body.ts`, `mobile/KokonadaHealth/src/app/adapters/bodyAdapter.ts`.

**SHARED BASE:** B2 §0.5, plus:
- (planned) `src/app/ports/body.ts`, `src/app/ports/healthState.ts`, under `mobile/KokonadaHealth/`.
- F10, planned, under `mobile/KokonadaHealth/src/design/v2/components/`: `AiDisclosure/AiDisclosure.tsx`, `MedicalDisclaimer/MedicalDisclaimer.tsx`, `ReservedSlot/ReservedSlot.tsx`, `Heading/Heading.tsx`, `NumberText/NumberText.tsx`, `InlineNotice/InlineNotice.tsx`, `EmptyState/EmptyState.tsx`, `ProgressText/ProgressText.tsx`, `Button/Button.tsx`, `Link/Link.tsx`, `Icon/Icon.tsx`. (r3, E-P7-1) `SourceTag/SourceTag.tsx` is dropped unless the page imports it. G9 re-declares the SHARED BASE from madge.
- **Never:** `legalCopy.ts`, `src/health/**`.

## 2. CONTRACT paths
- **C-P7-1** (LG-B2-4, backend, to main; J3, J13; T8 removal, so custodian reviews too). Needs DEC-080 and DEC-072 recorded and ADR-0019. Files: `backend/app/routes/pulse.js`, `backend/app/controllers/pulseController.js`, `backend/tests/pulse.test.js`, `backend/tests/wave4.pulseSuperset.test.js`.
  - (R2, RB2-P7-1) DEC-080 is recorded with item 109's three parts and item 116's reading before this PR (T9). Items 109(a) and 116 also constrain ADR-0019's text.
  - `requireConsent(HEALTH_CONSENT_PURPOSE)` after `auth`. A consent-store failure gives a 5xx, never a 200 with data. (R2) At 4bc06ef the route has no gate: `router.get('/state', auth, getPulseState)` (`pulse.js:7`).
  - `morning.drift` is removed (DEC-072). (R2) It is still sent at 4bc06ef (`pulseController.js:105`, `:171`).
  - (compliance X10) An additive `sources.garminLinked` fact from a Garmin credential. Until LG lands it, absent means false.
  - (r3, CA-B2-21) An additive Garmin device-model fact beside `garminLinked`, for the "Garmin {model}" listing; null or absent gives "Garmin". Its shape and source are fork FK-B2-3 (round 3): T8, and T4 if it needs a new stored field. Garmin stays hidden in app builds until the fact lands.
  - (R2, RA-106, item 109(a); fork P7-G C) `vitals.bodyBattery` and `vitals.dailyReadiness` (`pulseController.js:203-204`, 4bc06ef) are sent only when `garminLinked` and ADR-0018 allows them. Readiness is never sent (BE-013).
  - Deploys only after C-P7-2's teardown rules (RA-51). (R2, RA-95) …and after C-B2-T.
- **C-P7-2** (J3, J13, J2). Files: `mobile/KokonadaHealth/src/experience/pulse/pulseApi.ts`, `.../pulseStateStore.ts`, `mobile/KokonadaHealth/src/net/apiClient.ts` (RA-73: parse the 403 body), and their tests.
  - `affect` and `morning` types without drift. `parsePulseState` fails closed (QA-147).
  - Only the exact `consent_required` or `consent_stale` maps to consent; any other 403 maps to `server`. Consent clears the data at once (RA-73).
  - (RA-74) The read is bounded by DEC-087's `T_timeout`, the flag released in `finally`, a late answer dropped by epoch.
  - (RA-51) The teardown resets the store and bumps the epoch. (R2, RA-95) It lands in C-B2-T, because `profileServices.ts` is not in this PR's files.
  - Memory only. Ages from a monotonic window (RA-82).
  - (R2, RA-106; P7-G C) `parsePulseState` drops `bodyBattery` and `dailyReadiness` unless `garminLinked`, whatever the payload holds. Pin: a parse test with both present gives no Garmin row and no Readiness.
  - (R2, item 115) A renewal refused after an unclear send leads to the no-grant state, and the last-good data is cleared, never shown.
- **C-P7-3** (J5, J11; P7-C). Files: `mobile/KokonadaHealth/src/health/fetchHistory.ts`, `.../healthSync.ts`, and tests.
  - The origin package set for categories this phone read, in memory only, mapped through a closed client table of known apps.
  - Unknown → no "from" clause. Never on BLE or Garmin rows (RA-76).
  - No `<queries>`, no `QUERY_ALL_PACKAGES`, nothing sent (no T4).
  - (R2, CA-B2-10, RA-99) No PackageManager label lookup anywhere. `shadow.b2Closures`' adapter scan bans `NativeModules`, `PackageManager` and (r3, build note) `react-native-health-connect` in `bodyAdapter.ts`.
  - (r3, CA-B2-21 advisory) The closed table of known apps includes "Garmin Connect", so a Garmin-origin record reads "From Garmin Connect via Health Connect", never abbreviated.
  - (R2, items 112 and 119) C-P7-3 records origins from reads the lane already ran. It starts no read; the lane's start is B3's gate.
- **Pinned:** `stateDisplayVocabulary.ts` (J18), `statusLabels.ts`, the `warmStore` lanes, and the v1 Pulse contract pins until the cutover's RETIRE.

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| AI line | `legal.aiDisclosure.short` (held), beside the headline. (R2) Consent-locked (B2 §0.3) |
| Headline | `affect.domain/band` only (regulatory P7-O2) → `labelKeys` (a `Map`) → "Read as {word}" (R). The `emotional` domain and off-list values → the neutral fallback. No headline from the legacy status alone. Never tinted |
| Confidence | `affect.confidence` → one R word. Never `stateVector.confidence`. No `%` |
| Age | `computedAt` and `updatedAt`, through ICU relative time; `max(0, …)` |
| Resting HR, HRV, sleep | owner-only numbers with a current grant (M1 Q5, ADR-0019). NumberText with units. Plausibility bounds (RA-83) |
| Live heart rate | BodyPort presence plus value within the DEC-087 limit, only with the lane open (OQ-2b). Source "Heart-rate sensor"; Health Connect is never called live. (R2, items 109 and 116; RB2-P7-2) The number comes from the phone's warm lane only. It never round-trips through the server, and the P7 display sends, logs and persists nothing. It needs a current grant and an open lane (r3: "open" means armed, B2 C-P2-4). The DEC-087 limit is the single `LIVE_HR_MAX_AGE` constant that C-P2-4 introduces together with `liveHrAt`. Neither exists at 4bc06ef, and DEC-087 is OPEN (T9) |
| Garmin row | Body Battery™ (locked), text only, attributed by one listing, "Garmin {model}" when the device-model fact gives a model and "Garmin" otherwise, placed directly beneath or beside the section heading and above the fold at 2.0, never as a separate meta line (r3, CA-B2-21). The header attribution covers every row, Body Battery™ included. The row is shown only when `garminLinked`, with an honest-empty note while ADR-0018 holds. **Readiness is dropped** (compliance; BE-013). (R2, item 109(a)) Its values are owner-only numbers under the grant |
| Source line | C-P7-3: "from {app} via Health Connect" only for categories this phone read, plus the app-permissions link (CMP-070) |
| Honest empty | per metric, rewritten (not ported) as N keys. No dash, no "Pull down", no Garmin prompt to a non-Garmin user |
| No or stale grant | a neutral R explanation with no action until P5 can record a grant (P7-M8, item 58). Afterwards, one action to `P5.consent` |
| Insufficient access | a named state with an action to `P6.integrations` (CMP-071). (r3, build note) `body.access.partial` takes its value from the health lane's last known granted set, carried to BodyPort; `bodyAdapter.ts` never calls `getGrantedPermissions` itself |
| Not medical | `legal.medical.disclaimer`, `legal.medical.consult` (held) |
| Refresh | on focus (single-flight, once per window) plus a Refresh text Button. No RefreshControl |

## 4. States
- no grant · stale grant · no source (mood-only, equal) · insufficient access.
- Health Connect only · BLE only · full · partial · Garmin linked without values · Garmin not linked (no row).
- stale data · refreshing · network error (last data kept, InlineNotice "Try again") · malformed.
  - (r3, RA-114, DEC-201) One error row covers a server error, a non-consent 403, a 5xx, a 429 and a read that ended at `T_timeout`. Each shows an InlineNotice with a non-consent key (`body.error.*`) plus retry, keeps the last data with its age, and honours Retry-After on retry. A consent 403 is never shown for these. Pin: the store table (200, `consent_required`, `consent_stale`, a 403 with HTML, a 429 with Retry-After, 500, a network error, a non-JSON body), plus a P7 capture.
- affect absent (no headline, no word) · withdrawal at foreground (numbers gone) · uid change (cleared).
- Both faces, 2.0, RTL (numerals isolated), 320 dp, ≥ 600 dp, still, low.
- (R2) Further states:
  - a renewal refused after an unclear send (item 115);
  - any other 403 → `server`, never consent (RA-73);
  - hung or slow → ends within `T_timeout` (RA-74);
  - Garmin values arriving unfenced → no row (RA-106);
  - battery saver.

## 5. Permissions, providers, ADRs
- **OS permissions:** none (P6).
- **Consent:** the numbers and the headline need a current grant, enforced on the server and failing closed on the client.
- (R2, items 112 and 119) P7 starts no Health Connect read. A refresh reads only `/api/pulse/state` and the warm lane. (r3, E-P7-2) While a withdrawal is owed, no `/api/pulse/state` refresh goes out. P7-24 pins 0 BodyPort reads.
- **Providers:** the backend; Health Connect; Garmin as text (no logo until Garmin answers in writing, item 60; its categories are not in the consent text, item 23).
- **No deep link, export or token.**
- **ADR-0005:** superseded on this point only by ADR-0019. Never logged, persisted or sent to analytics. **ADR-0013:** a word, never the id; nothing infers valence.
- **G9:** security-auditor.

## 6. Copy
- **N:** metric names, units, `body.refresh`, `body.age`, `body.error.*`, `body.source.*` (P7-M7 condition), P1's "Body".
- **N with a G5 condition:** `body.empty.*`, `body.section.*` (never "vitals", "health score", "stress", "recovery" or "readiness").
- **R:** `body.state.readAs`, `state.word.*`, `state.fallback`, `body.confidence.*`, `body.consent.*`, plus the held legal keys.
- **Locked:** `body.garmin.bodyBattery`.
- **Back:** a root tab exits.
- **Analytics:** none.

## 7. Cannot be drawn
Drift or any alert, a confidence or coverage number, condition words, a value-driven colour, the state id, the Garmin logo (r3, CA-B2-21: the device model is drawn per §3), Garmin values while fenced, Readiness, SpO₂, respiration and stress, history charts, pull-to-refresh, the morning buckets, any number without a grant, and a dead-end consent action.
- (R2, CA-B2-12; r3, CA-B2-21) Ruled. G5 read the Garmin API Brand Guidelines PDF (V 6.30.2025). It requires "Garmin [device model]" when the API supplies the model, and "Garmin" otherwise. So the device model is drawn (§3), and Garmin stays hidden in app builds until C-P7-1's device-model fact lands. That is a cutover condition.
- (R2, CA-B2-11) No `body.garmin.readiness` key exists.

## 8. Captures
- P7-01 full ★⊕
- P7-02 no grant ★
- P7-03 stale grant
- P7-04 no source ★
- P7-05 partial ★
- P7-06 Garmin without values ★
- P7-07 stale data ★
- P7-08 refreshing
- P7-09 network error ★
- P7-10 malformed
- P7-11 headline fallback
- P7-12 no affect
- P7-13 legal at 2.0 ★
- P7-14 RTL numerals ★
- P7-15 320 dp
- P7-16 ≥ 600 dp
- P7-17 insufficient access
- (R2) P7-18 renewal refused after an unclear send (item 115)
- (R2) P7-19 Garmin values present but not linked → no row (RA-106)
- (R2) The spec's capture IDs govern at G4.

G11P: a real Health Connect read; BLE with its age and expiry (the owner's own heart rate, item 62); a withdrawal from another device.

(R2, RA-103, item 114) G11P runs on the owner's existing grant only. Cutover G11e on a staging backend:
- no grant → the neutral state;
- airplane mode → the error with the last data and its age;
- a proxy stall → ends within `T_timeout` (RA-74);
- owed after 2026-12-18, on the emulator only: the two-account switch (RA-51) and a withdrawal through the API, then foreground.

## 9. Forks
| Fork | Owner | Options | Recommendation |
|---|---|---|---|
| P7-A grant enforcement | orchestrator | server / client / both | **both** (C-P7-1 plus fail-closed) |
| P7-B headline vocabulary | orchestrator; the words are owner (c) at M4 | A. the v1 J18 map; B. M1 Q3's closed list keyed from `affect` only, ReservedSlot in the batch; C. none | **B**, with no legacy fallback headline |
| P7-C Health Connect origin | orchestrator, compliance at G5 | A. "Health Connect" only; B. server-side origin (T4, owner (c)); C. client-local, scoped to this phone's categories | **C** for the lab and the Israel stage. B goes to the owner before any multi-device launch |
| P7-D morning buckets | orchestrator | show / absence / freshness only | **absence** |
| P7-E Garmin rows (revised) | orchestrator | A. hidden until a linked fact; B. text rows with honest empty | **B behind the `garminLinked` fact.** Until LG lands it, this behaves as A. Readiness dropped |
| P7-F refresh | orchestrator and designer | pull / focus plus button | **focus plus button** |

(R2) **P7-G. Where unfenced Garmin values are stopped** (RA-106; orchestrator).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Client parse drop only (C-P7-2) | P7 never shows them | `pulseApi.ts` | the server still sends them | high | a v1 build or another client renders them |
| B. Server fence only (C-P7-1) | nothing leaves | `pulseController.js` | none | high | a regression on the server reaches the screen |
| **C. Both** | defence in depth; matches P7-A | both files, already in C-P7-1 and C-P7-2 | none | high | none known |

Recommend **C**.
