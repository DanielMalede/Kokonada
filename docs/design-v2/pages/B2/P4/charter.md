# P4 charter: Receipt, "why this music" (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` and `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. D: `docs/design-v2/pages/B2/P4/`.

## 0. Common rules
B1 P1 §0 and B2 §0 (P2 charter §0), by reference.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P4/ReceiptPage.tsx`. Route `P4.receipt {trackId}`, modal group (strip with `useChromeRects().strip` clearance).

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P4/ReceiptPage.tsx`, `.../route.ts`, `.../model/receiptModel.ts`, `.../components/CeilingBar.tsx`, `.../components/AttainmentBar.tsx`, `.../components/SectionRail.tsx`, `.../copy/keys.ts`, `.../__tests__/`.
- Lab: `mobile/KokonadaHealth/src/design/lab/pages/P4/scenes.tsx`, `.../fixtures.ts`, synthetic, from the committed backend fixture's shape.

**SHARED BASE:** B2 §0.5, plus:
- (planned) `src/app/ports/playback.ts`, `src/app/ports/healthState.ts`, `src/playback/model/types.ts`, under `mobile/KokonadaHealth/`.
- F10, planned, under `mobile/KokonadaHealth/src/design/v2/components/`: `AttributionSlot/AttributionSlot.tsx`, `AttributionSlot/manifest.ts`, `LinkBack/LinkBack.tsx`, `TrackMeta/TrackMeta.tsx`, `AiDisclosure/AiDisclosure.tsx`, `MedicalDisclaimer/MedicalDisclaimer.tsx`, `ReservedSlot/ReservedSlot.tsx`, `Heading/Heading.tsx`, `NumberText/NumberText.tsx`, `Link/Link.tsx`, `InlineNotice/InlineNotice.tsx`, `IconButton/IconButton.tsx`, `Icon/Icon.tsx`.
- The two Spotify logo assets.
- **Never:** `legalCopy.ts`.

## 2. CONTRACT paths
- **C-P4-1** (LG-B2-2, backend, to main; J3, J13, J10; T8 additive; compliance CMP-017). Files: `backend/app/sockets/biometricHandler.js` (`buildReceipt`, `toClientTrack`, the four ready emits), `backend/app/agents/runtime/knowledge/stateTaxonomy.js` (an opaque `explainTemplate.key`), `backend/app/agents/runtime/knowledge/explain.js` (`{key, text}`), `backend/tests/biometricHandler.pipeline.test.js`, (new) `backend/tests/playlistReady.contract.test.js` (compares with the committed fixture; RA-75; one payload per ready path), (new) `backend/tests/fixtures/playlistReady.v2.json`, (new) `backend/tests/shadow.aimsNoVital.test.js`.
  - **Per track**, `receipt.codes = {kind, basis, targetBpm|null, whyKey|null}`.
    - `targetBpm` is null on heart or Live sets (RA-56: `bpmCenter ≈ 0.85·HR`). The security-auditor and regulatory-researcher confirm this at G5.
  - **Per set**, `aims`:
    - (RA-56) A set shaped by readings carries only coarse codes: `tempoBand`, `cadenceLocked`, `activityDriven`, `confidenceWord`, `shapedByReadings`, `liveSource`.
    - Scalar aims (`energyCeiling`, `energyFloor`, the biases, `valenceTarget`) appear only on a set no reading shaped. `valenceTarget` appears only on a set shaped by taps.
  - (regulatory §0.2) `shapedByReadings = hrDriven || profileShaped`, never `healthInputs`.
  - **Excluded:** `state{…}`, coverage `confidence`, `hourOfDay`, `version`, explain text.
  - **Fallback paths** send `aims:null`.
  - (RA-91) The `[gen.targets]` log keeps only `tempoBand` and counts (T1, security-auditor).
- **C-P4-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackQueue.ts` (keeps optional `codes`; the v1 `why` text is not rendered by v2), (new) `mobile/KokonadaHealth/src/experience/playback/setAimsStore.ts`, `playbackServices.ts` (wiring), and tests.
  - `setAimsStore` is memory only, registered in `APP_STORE_SINGLETONS`, and cleared on logout, on Spotify disconnect and on a new set. A refused push leaves it unchanged (RA-54).
- **Pinned:** CMP-017's DTO test; `DISCOVERY_CAPTION_LLM` off in a release (LG-B2-6).

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| Item | TrackMeta, AttributionSlot and this item's LinkBack (CMP-008) |
| Kind | `codes.kind` → `receipt.kind.*` (N) |
| Basis | `codes.basis` → `receipt.basis.*` (R). Favorites claims nothing about mood or heart |
| Target tempo | `codes.targetBpm` when non-null and within 40–220 → `receipt.targetBpm` (R), phrased as the music's tempo ("aimed for about {n} BPM"), never next to heart wording |
| Set aims | CeilingBar (`energyCeiling`, full range, cap tick, legend) and AttainmentBar (the aim only). Values are checked against the fixture's domains (RA-81). Readings-shaped sets show only the coarse codes as words |
| Why line | `codes.whyKey` → `receipt.why.<key>` (R), a closed `Map` written new for M4. It describes the music only (REG-082). Unknown: no line |
| Confidence | `aims.confidenceWord` → one R word, beside the AI line. Never a number (DEC-059 OPEN, T9) |
| Readings | `shapedByReadings`, `liveSource` → `receipt.readings.*` (R). Health Connect is never called live. Never truncated. Plus a link to Health Connect's app-permissions screen when Health Connect shaped the set (CMP-070) |
| AI line | `legal.aiDisclosure.short` (held), in the same section as the why line and the confidence word |
| Not medical | `legal.medical.disclaimer`, `legal.medical.consult` (held) |
| Trust line | `receipt.trust`, a ReservedSlot (heldCopy) |
| Stale | `trackId` not in the current set → `receipt.stale` (N) |

**Display rule:** the why line, the confidence word and the readings line render only when HealthStatePort reports a current grant and the set was estimate-shaped. They fail closed on `unknown`.

## 4. States
- full · partial without aims · partial without a why line · readings-shaped (coarse only) · favorites · no state · no grant (rule applied) · stale · malformed or prototype keys (fail closed).
- No loading state.
- Both faces, 2.0 (legal lines in full), RTL (bars mirror, numerals isolated), 320 dp, ≥ 600 dp, still, low.

## 5. Permissions, providers, ADRs
- OS permissions: none.
- Consent: the display rule.
- Providers: Spotify metadata; Health Connect naming; Garmin credit dormant (ADR-0018).
- No deep link, export or token in a URL.
- **ADR-0005:** no vital; `targetBpm` is null on heart sets. **ADR-0013:** no state name; one word; valence only as the person's own placement.
- **G9:** security-auditor and compliance-auditor (X9).

## 6. Copy
- **N:** `receipt.title`, `receipt.kind.*`, `receipt.stale`, `receipt.partial.*`, `receipt.close`.
- **N with a G5 condition:** `receipt.section.*`, `receipt.legend.ceiling`.
- **R:** `receipt.basis.*`, `receipt.why.*`, `receipt.confidence.*`, `receipt.readings.*`, `receipt.trust`, `receipt.targetBpm`, plus the three held legal keys.
- **Back:** dismisses; never prevented (CMP-111).

## 7. Cannot be drawn
A confidence number, the state name, inferred magnitudes, coverage, a TrajectoryFigure, a caption, Spotify analysis, Garmin credit, a per-input origin app, the final trust line, Up Next, and any scalar aim on a readings-shaped set.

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

## 9. Forks
All are the orchestrator's.

| Fork | Options | Recommendation |
|---|---|---|
| P4-A server English or codes | A. render the server text; B. codes plus an opaque `whyKey`; C. match the English on the client | **B** |
| P4-B scope of the aims (revised by RA-56) | A. the whole `targets` object; B. a key whitelist (leaks heart rate by value); **C. coarse codes on readings-shaped sets, scalars only on unshaped sets, with a value-differential pin** | **C.** Blast radius: `biometricHandler.js`, the fixture, `receiptModel`; reversible |
| P4-C TrajectoryFigure | draw / designed absence | **absence** |
| P4-D where P4 reads | A. the queue codes plus `setAimsStore`; B. a new route (T8) | **A**; revisit at P8 |
