# P4 charter: Receipt, "why this music" (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` and `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. D: `docs/design-v2/pages/B2/P4/`. (R2) Main is now at `5d36d02`.

## 0. Common rules
B1 P1 §0 and B2 §0 (P2 charter §0), by reference.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P4/ReceiptPage.tsx`. Route `P4.receipt {trackId}`, modal group (strip with `useChromeRects().strip` clearance).

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P4/ReceiptPage.tsx`, `.../route.ts`, `.../model/receiptModel.ts`, `.../components/CeilingBar.tsx`, `.../components/AttainmentBar.tsx`, `.../copy/keys.ts` (r3, E-P4-3: `SectionRail.tsx` is removed; the spec draws no rail), `.../__tests__/`.
- Lab: `mobile/KokonadaHealth/src/design/lab/pages/P4/scenes.tsx`, `.../fixtures.ts`, synthetic, from the committed backend fixture's shape.

**SHARED BASE:** B2 §0.5, plus:
- (planned) `src/app/ports/playback.ts`, `src/app/ports/healthState.ts`, `src/playback/model/types.ts`, under `mobile/KokonadaHealth/`.
- F10, planned, under `mobile/KokonadaHealth/src/design/v2/components/`: `AttributionSlot/AttributionSlot.tsx`, `AttributionSlot/manifest.ts`, `LinkBack/LinkBack.tsx`, `TrackMeta/TrackMeta.tsx`, `AiDisclosure/AiDisclosure.tsx`, `MedicalDisclaimer/MedicalDisclaimer.tsx`, `ReservedSlot/ReservedSlot.tsx`, `Heading/Heading.tsx`, `NumberText/NumberText.tsx`, `Link/Link.tsx`, `InlineNotice/InlineNotice.tsx`, `IconButton/IconButton.tsx`, `Icon/Icon.tsx`.
- The two Spotify logo assets.
- (r3, E-P4-3) `mobile/KokonadaHealth/src/design/v2/components/CoverArt/CoverArt.tsx` (planned, F10). `NumberText/NumberText.tsx` stays only if the page imports it. G9 re-declares the SHARED BASE from madge.
- **Never:** `legalCopy.ts`.

## 2. CONTRACT paths
- **(R2, RA-91 S0 PRE-EXISTING; fork P4-F A) C-P4-0** (backend, to main, first; J3, J13; T1, security-auditor). File: `backend/app/sockets/biometricHandler.js` (`[gen.targets]`, live at `:1448`, 4bc06ef) and a log-sink test.
  - The log keeps only `tempoBand` and counts.
  - No `bpmCenter`, `bpmWidth`, energy, valence, confidence or tap coordinates.
  - Pin: a heart run at HR 137 writes no number within 2 of `0.85·137 + 12.5`.
- **C-P4-1** (LG-B2-2, backend, to main; J3, J13, J10; T8 additive; compliance CMP-017). Files: `backend/app/sockets/biometricHandler.js` (`buildReceipt`, `toClientTrack`, the four ready emits), `backend/app/agents/runtime/knowledge/stateTaxonomy.js` (an opaque `explainTemplate.key`), `backend/app/agents/runtime/knowledge/explain.js` (`{key, text}`), `backend/tests/biometricHandler.pipeline.test.js`, (new) `backend/tests/playlistReady.contract.test.js` (compares with the committed fixture; RA-75; one payload per ready path), (new) `backend/tests/fixtures/playlistReady.v2.json`, (new) `backend/tests/shadow.aimsNoVital.test.js`.
  - **Per track**, `receipt.codes = {kind, basis, targetBpm|null, whyKey|null}`.
    - `targetBpm` is null on heart or Live sets (RA-56: `bpmCenter ≈ 0.85·HR`). The security-auditor and regulatory-researcher confirm this at G5.
    - (R2, RB2-P4-1; fork P4-E A) Plus `activitySource: chip|watch|note|null`.
      - The activity on a set may be the chip, the watch's (`biometricHandler.js:1057-1062`, 4bc06ef) or the note's (`geminiEngine.js:189`, 4bc06ef).
      - `note` occurs only under a grant (item 108).
  - **Per set**, `aims`:
    - (RA-56) A set shaped by readings carries only coarse codes: `tempoBand`, `cadenceLocked`, `activityDriven`, `confidenceWord`, `shapedByReadings`, `liveSource`.
    - Scalar aims (`energyCeiling`, `energyFloor`, the biases, `valenceTarget`) appear only on a set no reading shaped. `valenceTarget` appears only on a set shaped by taps.
  - (r3, E-P4-1, DEC-201) "Estimate-shaped" has no field of its own: it is `aims.confidenceWord !== null`. `playlistReady.contract.test.js` asserts that `confidenceWord` is null unless the state estimate shaped the targets, and always null without a grant (item 108, BE-264). No new DTO field, so no T4.
  - (regulatory §0.2) `shapedByReadings = hrDriven || profileShaped`, never `healthInputs`. (R2, RB2-P4-1) This becomes `hrDriven || profileShaped || activitySource==='watch'`.
  - **Excluded:** `state{…}`, coverage `confidence`, `hourOfDay`, `version`, explain text.
  - **Fallback paths** send `aims:null`.
  - (RA-91) The `[gen.targets]` log keeps only `tempoBand` and counts (T1, security-auditor). (R2, P4-F) Moved to C-P4-0, which lands first.
  - (R2, compliance P4 MUST 2) The G9 check confirms in the backend that no Spotify track is filtered by Spotify audio features (Policy III.13). Until then it is UNVERIFIED.
- **C-P4-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackQueue.ts` (keeps optional `codes`; the v1 `why` text is not rendered by v2), (new) `mobile/KokonadaHealth/src/experience/playback/setAimsStore.ts`, `playbackServices.ts` (wiring), and tests.
  - `setAimsStore` is memory only, registered in `APP_STORE_SINGLETONS`, and cleared on logout, on Spotify disconnect and on a new set. A refused push leaves it unchanged (RA-54). (R2, RA-95) It is cleared on logout through C-B2-T.
- **Pinned:** CMP-017's DTO test; `DISCOVERY_CAPTION_LLM` off in a release (LG-B2-6).

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| Item | TrackMeta, AttributionSlot and this item's LinkBack (CMP-008) |
| Kind | `codes.kind` → `receipt.kind.*` (N). (r3, item 125) `receipt.kind.familiar` shows to the owner only, like `receipt.basis.favorites` (fork FK-B2-2, round 3) |
| Basis | `codes.basis` → `receipt.basis.*` (R). Favorites claims nothing about mood or heart. (r3, item 125) `receipt.basis.favorites` shows to the owner only, under item 125's interim. It presumes DEC-039 (OPEN, T9), so it stays lab-only until then (`OPS-587`) |
| Target tempo | `codes.targetBpm` when non-null and within 40–220 → `receipt.aim.tempo` (R; r3, E-P4-3, was `receipt.targetBpm`), phrased as the music's tempo ("aimed for about {n} BPM"), never next to heart wording |
| Set aims | CeilingBar (`energyCeiling`, full range, cap tick, legend) and AttainmentBar (the aim only). Values are checked against the fixture's domains (RA-81). Readings-shaped sets show only the coarse codes as words. (R2, RA-56 NOT VERIFIED) Whether `tempoBand` may show on a heart set is checked at G5 by the security-auditor and the regulatory-researcher. If they find a disclosure the rulings do not cover, it becomes owner (c) at M4 |
| (R2, RB2-P4-1) Activity | `codes.activitySource` → `receipt.activity.*`. "You chose" renders only for `chip`. `watch` is a readings line under the display rule, with an R variant. `note` gets its own R line or no line. `null` gives no line |
| Why line | `codes.whyKey` → `receipt.why.<key>` (R), a closed `Map` written new for M4. It describes the music only (REG-082). Unknown: no line |
| Confidence | `aims.confidenceWord` → one R word, beside the AI line. Never a number (DEC-059 OPEN, T9) |
| Readings | `shapedByReadings`, `liveSource` → `receipt.readings.*` (R). Health Connect is never called live. Never truncated. Plus a link to Health Connect's app-permissions screen when Health Connect shaped the set (CMP-070). (r3, build note) `receipt.manageHc` is the HealthStatePort action `openHcPermissions()`, which the health-state adapter wraps. Today's wrapper is `openHealthConnectSettings` (`mobile/KokonadaHealth/src/health/healthConnect.ts:53`, 4bc06ef). It opens Health Connect's settings, not necessarily this app's permissions screen, so CMP-070's exact target is checked at G9 and G11. No page imports `react-native-health-connect` |
| AI line | `legal.aiDisclosure.short` (held), in the same section as the why line and the confidence word. (R2) Consent-locked (B2 §0.3) |
| Not medical | `legal.medical.disclaimer`, `legal.medical.consult` (held) |
| Trust line | `receipt.trust`, a ReservedSlot (heldCopy) |
| Stale | `trackId` not in the current set → `receipt.stale` (N) |

**Display rule** (r3, E-P4-2, RA-113, DEC-201):
- the why line and the confidence word render only when HealthStatePort reports a current grant ∧ the set was estimate-shaped ∧ `confidenceWord` ∧ `whyKey ∈ Map`;
- the readings line renders on a current grant ∧ `shapedByReadings`, so a heart-shaped set says where it came from;
- all of them fail closed on `unknown`.
Pin: the receiptModel table over {grant current, none, unknown, a mid-view flip} × {estimate-shaped, heart-shaped, music-only}. (R2, item 108) After BE-264 the server builds no estimate without a grant, so the client rule and the server agree. (R2) A grant withdrawn while P4 is open removes them without a remount.

## 4. States
- full · partial without aims · partial without a why line · readings-shaped (coarse only) · favorites · no state · no grant (rule applied) · stale · malformed or prototype keys (fail closed).
- No loading state.
- Both faces, 2.0 (legal lines in full), RTL (bars mirror, numerals isolated), 320 dp, ≥ 600 dp, still, low.
- (R2) Activity chosen · activity from the watch · activity from the note · grant withdrawn mid-view · a buffered payload from before C-P4-1 (gives partial).

## 5. Permissions, providers, ADRs
- OS permissions: none.
- Consent: the display rule.
- Providers: Spotify metadata; Health Connect naming; Garmin credit dormant (ADR-0018).
- No deep link, export or token in a URL.
- **ADR-0005:** no vital; `targetBpm` is null on heart sets. **ADR-0013:** no state name; one word; valence only as the person's own placement.
- **G9:** security-auditor and compliance-auditor (X9). (R2, CA-B2-09) `src/pages/P4/**` is outside J11, so `gates.json` names compliance at G5, G9 and G12.

## 6. Copy
- **N:** `receipt.title`, `receipt.kind.*`, `receipt.stale`, `receipt.partial.*`, `receipt.close`.
- **N with a G5 condition:** `receipt.section.*`, `receipt.legend.ceiling`. (R2, RB2-P4-1) Plus `receipt.activity.driven|cadence` (chip only) and `receipt.aim.brightness.fromPoints`.
- **R:** `receipt.basis.*`, `receipt.why.*`, `receipt.confidence.*`, `receipt.readings.*`, `receipt.trust`, `receipt.aim.tempo` (r3, E-P4-3), plus the three held legal keys. (R2) Plus the watch and note variants of `receipt.activity.*`, and `receipt.aim.tempoBand.*`.
- **Back:** dismisses; never prevented (CMP-111).

## 7. Cannot be drawn
A confidence number, the state name, inferred magnitudes, coverage, a TrajectoryFigure, a caption, Spotify analysis, Garmin credit while ADR-0018's fence holds (r3, CA-B2-21: once DEC-047's permission lands, the readings line names Garmin as a contributing source), a per-input origin app, the final trust line, Up Next, and any scalar aim on a readings-shaped set. (R2) Also "you chose" for an activity the person did not choose.

## 8. Captures
- P4-01 full ★
- P4-02 no aims ★
- P4-03 favorites
- P4-04 no state
- P4-05 stale
- P4-06 legal at 2.0 ★
- P4-07 RTL bars ★
- P4-08 320 dp
- P4-09 ≥ 600 dp
- P4-10 malformed
- P4-11 readings-shaped coarse ★
- P4-12 no grant
- (R2) P4-13 activity from the watch (RB2-P4-1)
- (R2) P4-14 grant withdrawn mid-view
- (R2, item 114) The grant pair uses the lab fake only until 2026-12-18. The spec's capture IDs govern at G4.

## 9. Forks
All are the orchestrator's.

| Fork | Options | Recommendation |
|---|---|---|
| P4-A server English or codes | A. render the server text; B. codes plus an opaque `whyKey`; C. match the English on the client | **B** |
| P4-B scope of the aims (revised by RA-56) | A. the whole `targets` object; B. a key whitelist (leaks heart rate by value); **C. coarse codes on readings-shaped sets, scalars only on unshaped sets, with a value-differential pin** | **C.** Blast radius: `biometricHandler.js`, the fixture, `receiptModel`; reversible |
| P4-C TrajectoryFigure | draw / designed absence | **absence** |
| P4-D where P4 reads | A. the queue codes plus `setAimsStore`; B. a new route (T8) | **A**; revisit at P8 |

(R2) **P4-E. Where the activity line comes from** (RB2-P4-1).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. A closed `codes.activitySource` enum; the wording depends on it; `watch` counts as a reading** | every line true of the code (A7) | `biometricHandler.js`, the fixture, `receiptModel`, copy keys | none | high | an unknown value → no line (fail closed) |
| B. Drop the activity lines | nothing to get wrong | copy only | loses an honest explanation | high | none |
| C. Keep "Shaped by the activity you chose" | none | none | false for watch and note (Consumer Protection Law s.2) | — | a misleading claim |

Recommend **A**.

(R2) **P4-F. RA-91's log trim** (S0 PRE-EXISTING, live).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. Its own small PR first (C-P4-0)** | the S0 stops leaking now | one log line plus a test | none | high | none |
| B. Inside C-P4-1 | one PR | wider review | the S0 waits on a larger contract | high | the leak continues for weeks |

Recommend **A**.
