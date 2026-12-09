## Covering note (outside the markers)

RUN: effort max · H 4bc06ef61f4541815983d8ce86d555785bf6bfb3 · 2026-11-28 UTC (no shell, so no time of day; the model line is left out as the dispatch requires)

EVIDENCE: backend not handed (planning gate, no B2 code exists) · mobile not handed (same) · CI on H: none applies · NOT EXERCISED: every B2 hop. The ports, adapters, pages and contract PRs do not exist. Every statement below comes from reading these sources:
- the batch tree `.claude/worktrees/v2-b1` at 4bc06ef, whose lines I re-read for this wave;
- the wave-1 charters (`Kokonada-private/design-v2/B2_round1/architect_G0_at_4bc06ef.txt`, cited as CH:<line>);
- the wave-1 specs (`Kokonada-private/design-v2/B2_round1/designer_G0_G4_at_4bc06ef.txt`, cited as SP:<line>);
- rounds 25 and 26 of `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` (items 108–115, lines 251-263).

I started from my draft `Kokonada-private/design-v2/B2_PK_resilience_QA_2026-11-24.md` (read at 306b746). RA ids carry on from it, and the new ones start at RA-93.

**What changed since the draft**
- **Fixed in code at 4bc06ef, so dropped from the proposed tests:**
  - RA-50: `mobile/KokonadaHealth/src/net/socketClient.ts:433-438`, pinned by `mobile/KokonadaHealth/src/__tests__/shadow.socketSessionSwitch.test.ts:115-140`.
  - RA-63: `mobile/KokonadaHealth/src/net/socketFactory.ts:15,33,37` and `socketClient.ts:155,226-230`, pinned by `socketClient.test.ts:456`, `socketFactory.test.ts:28` and `shadow.socketSessionSwitch.test.ts:48-65`.
  - My proposed `shadow.pendingCrossAccount` and `shadow.socketAfterLongOutage` are therefore withdrawn.
- **Partly fixed in components:**
  - RA-58: `ctaInitial`, at `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/ctaState.ts:150-163`, covers a restored mount with a ledger.
  - RA-59: FieldView has `active`, at `mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx:106,121,258`. It defaults to true, which is a false-green trap (see P2).
- **Still open in code, and now carried by the wave-1 charters:** RA-51, 52, 53, 54, 55, 56, 57, 60, 61, 62, 64, 65, 67–89, 91.
  - At G1, a finding counts as charter-closed when the charter carries the fix and names the test.
  - It is FIXED only at G7/G9, on the file:line of the landed code with its red test green.
- **The rulings change these:**
  - 108 makes BE-264/BE-266 a gate. It also exposes RA-93: the note reaches the wire with no grant.
  - 109 conflicts with the drafted heart paths (RA-94, an owner question) and leaves 109(c) with no contract (RA-100).
  - 110 adds the skip point to RA-70.
  - 111 is held in code; the pin is exact equality.
  - 112 adds a no-health-read guard on P7.
  - 114 moves every capture that needs a fresh grant until after 2026-12-18 (RA-103).
  - 115 couples the shared AI line to the health-consent hash (RA-107, NOT VERIFIED).

**Finding index, and which brief holds each**
- §0, common to all four pages (held in the P2 brief): RA-84, RA-87, RA-93, RA-94, RA-95, RA-100, RA-103, RA-107.
- P2: RA-57, 58, 59, 60, 61, 62, 64, 65, 66, 67, 68, 69, 85, 96, 97, 102, 105, 109.
- P3: RA-53, 54, 55, 70, 71, 72, 75, 77, 78, 79, 86, 88, 89, 92, 98, 101, 104.
- P4: RA-56, 80, 81, 91.
- P7: RA-51, 52, 73, 74, 76, 82, 83, 99, 106.

**BLOCKING IDS** (INTRODUCED or EXPOSED, S0 or S1, which the wave-1 charter or spec does not yet resolve): RA-93, RA-94, RA-95, RA-96, RA-98.
- RA-91 is a PRE-EXISTING S0. It does not hold /ship, but /review-pr step 4 and /page G13 count it, so it reaches the owner. C-P4-1 carries its fix (CH:533). The line is still live at `backend/app/sockets/biometricHandler.js:1448` at 4bc06ef.

**PRIOR FINDINGS**
- RA-50: FIXED @ `mobile/KokonadaHealth/src/net/socketClient.ts:433-438`.
- RA-63: FIXED @ `mobile/KokonadaHealth/src/net/socketFactory.ts:15-37` and `socketClient.ts:226-230`.
- RA-58: OPEN, part FIXED @ `ctaState.ts:150-163`. The fallback and fieldOff starts are still owed (C-P2-5).
- RA-59: OPEN, part FIXED @ `FieldView.tsx:106,121,258`. P2's wiring is owed.
- RA-51, 52, 53, 54, 55, 56, 57, 60, 61, 62, 64, 65, 67, 68, 69, 70–83, 84, 85, 86, 87, 88, 89, 91, 92: OPEN, charter-closed.
- RA-66: OPEN, and no contract carries it.
- RA-90: OPEN (PRE-EXISTING).

**Owner question (class (c); plain Hebrew; RA-94)**

בפריט 109 בחרת "דופק חי רק בטלפון": הדופק החי שהטלפון קורא מוצג במסך הגוף ולא נשלח לשרת. היום הטלפון שולח לשרת כל קריאה מהרצועה. גם הכפתור "נגן לפי הדופק" שולח את הדופק. מצב Live בנוי על כך שהשרת רואה את הדופק ומחליף מוזיקה כשהוא משתנה. מה התכוונת?
- א. "רק במסך הגוף": מסך הגוף לא מוסיף שום שליחה. הדופק ממשיך לעבור לשרת עבור Live ו"נגן לפי הדופק", כמו היום, ורק אצל מי שנתן הסכמה בריאותית.
- ב. "הדופק החי לא יוצא מהטלפון בכלל": הטלפון מפסיק לשלוח את קריאות הרצועה ואת הדופק שבבקשה. Live ו"נגן לפי הדופק" יוצאים ממסך הסשן עד שיתוכננו מחדש כך שההחלטה תתקבל בטלפון.
- ג. "רק טווח גס": השרת מקבל רק טווח (איטי, בינוני או מהיר) ולא מספר. Live עובד לפי טווחים בלבד. זה שינוי בשרת ובטלפון.

**What I could not verify**
- Whether P5 binds the same key `legal.aiDisclosure.short`. If it does, ruling 115 puts that key in the health-consent hash (RA-107).
- Whether B1 RA-13 (the route manifest is blind to v2 routes) is closed at 4bc06ef. RA-84's route fixtures depend on it.
- That `installSpotifyFake`, `authSession.setSession` and `FakeSocketServer.drop()` keep the signatures the proposed tests use. I checked `drop`, `flush`, `receivedOn`, `send` and `deliver` at `mobile/KokonadaHealth/src/testing/socket.ts:196-235`. The other two I read at 306b746.
- Every backend line I cite without "4bc06ef", other than the lines re-read in `biometricHandler.js` (1019-1033, 1150-1174, 1448, 1903-1920, 2094, 2225-2243, 2353-2378).
- What compliance expects in the HALT list. I list the charter's set (CH:177) and do not rule on it.

=== BEGIN P2 brief-resilience ===
# P2 · Session: G1 resilience brief (B2, wave 1)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3` (branch `design/v2-b1`).
- CH = `Kokonada-private/design-v2/B2_round1/architect_G0_at_4bc06ef.txt`.
- SP = `Kokonada-private/design-v2/B2_round1/designer_G0_G4_at_4bc06ef.txt`.
- Rulings: DEC-194 items 1–6 and 21–107; items 108–115; DEC-195 to DEC-198; DEC-192 rulings 6 and 9–17.

This brief also holds the findings and tests for B2 §0, which P3, P4 and P7 take in by reference.

## 1. State matrix (QA ids)

| State | Trigger | Expected | QA | Proof tier |
|---|---|---|---|---|
| idle, first run | mount, empty cold lane | field, plate and AI line in the first frame; Well `none` (or `heart` per §4) | QA-126, DEC-032 | jest + G11e lab |
| idle, returning | mount with restored taps | beads shown; CTA shown and pressable at once; no Genesis | QA-017, QA-178 (proposed) | jest + cutover G11e (`am kill`) |
| 1–3 beads; 4th replaces; remove | PlateTouch | 0 packets on place, replace, remove or undo | QA-090 | jest (wire over FakeSocketServer) |
| list | PlateEntry, and TalkBack | same reducers and cap; focus returns to the plate node | QA-127, QA-033 | jest + G11e TalkBack log |
| context sheet, with grant | Options | activity chips; note field | OD-10, item 108 | jest |
| context sheet, no grant / unknown | Options | no note field; the stored note is cleared; **no note on any packet** | OD-10, item 108, RA-93 | jest (shadow.noteNeedsGrant) |
| loading (generating) | commit | CTA latched busy; Genesis line after 400 ms | QA-001, QA-009 | jest + G11e |
| slow (library building) | `LIBRARY_BUILDING` only | building line; Genesis stays | QA-009, RA-65 | jest table |
| in flight / warming | `IN_FLIGHT`, `WARMING_UP` | finding line, never "first set" | RA-65 | jest table |
| assembling (Live) | `ASSEMBLING` while local Live is on | assembling line; ignored while Live is off | RA-67 | jest table |
| served | READY(latest, emotion or heart) | release; strip; one `ready` announcement | QA-092 | jest |
| failed × {timeout, offline, noProvider, noPlayableProvider, noHeartRate, empty, generic} | closed `reason` | the line from codes; never `message` | QA-008, QA-146, RA-64 | jest + G11e |
| abandoned at the 30 s settle | settle | request abandoned in the runtime; a late READY plays nothing; no re-send on reconnect | QA-174 (proposed), RA-60 | jest (shadow.genesisEnds) + cutover G11e |
| superseded | a re-commit mid-run | the newest intent is served | QA-092, RA-66 | backend test |
| biometric READY during a manual Genesis | Live push | manual Genesis unchanged; no haptic | RA-67, RA-55 | jest table + shadow.noHapticOnPush |
| provider × {ready, noProvider, notInstalled, needsSignIn, cannotPlayHere, disconnected} | PlaybackPort | per §4; no commit, heart or Live outside {ready, disconnected}; 0 authorize | QA-122..125, RA-57 | shadow.p2WellTotality |
| lane × {closed, unknown, open without feed, open with reading, Live on, withdrawn at foreground} | HealthStatePort | heart and Live only while open; withdrawn → stored off; unknown → hidden, preference kept | QA-020, RA-61 | jest |
| HR stale | strap out of range | heart entry gone within the DEC-087 limit | QA-005, RA-62 | shadow.liveHrLiveness + G11P |
| offline | P1 banner | plate does not move | QA-006, QA-007 | G11e |
| blurred / background | tab change, Home | 0 field frames, 0 clock callbacks; server told Live off | QA-018, RA-59, RA-96 | jest + G11e gfxinfo + G11P Perfetto |
| reduced motion | OS setting | designed stills, 0 frame work | QA-010, QA-034 | jest + G11e |
| **battery saver** | OS power save | low-power tier within 1 s; restores on exit | **QA-011, QA-035 (missing, RA-102)** | jest + G11e |
| **thermal** | forced status | tier by the fixed table | **QA-012, QA-036 (missing, RA-102)** | G11P |
| 200% font; 1.3 and 1.5 | font scale | nothing essential truncates; voice box below the plate at ≥ 1.5 | QA-013 | G11e dump |
| RTL | locale | plate root LTR; quadrants equal to LTR | QA-014, QA-088 | jest + G11e (gesture half at G11P) |
| 320 dp; ≥ 600 dp, both orientations | window | no clipping; content bounded | QA-015, QA-016 | G11e |
| account switch | logout, then sign-in | no taps, note, Live, request or store of A's | QA-019 | jest sweep (RA-95) |

## 2. Stress and boundary cases (write these RED first)
- 10 CTA presses in 1 s with taps unchanged → 1 request. A press while latched → 0.
- READY(latest) after `failed` → ignored. READY with a reqId older than latest → ignored. READY{trigger:'biometric'} with the latest reqId → manual Genesis unchanged.
- The settle at 30 s with building retries in flight. The abandon is keyed to the reqId that began. A `begin()` from building (`mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:84`) re-arms the settle. A `begin()` from assembling (`:81`) never abandons a manual request it did not start.
- Transport drop and reconnect while backgrounded with Live stored on → the server is told `enabled:false` (RA-96).
- A grant that is `unknown` at a cold boot with a persisted note → no note on the first connect (RA-93).
- A quiet-zone presence of −0.01, 1+1e−9 or NaN, and a chrome rect absent → equal lengths ≤ 6, fixed slots, no switch to the fallback (RA-68).
- A builder throw mid-life switches FieldView to its fallback. New placements after that must still show the CTA (RA-58b, during the mount).
- The availability product of 6 values × lane 3 × reading 2 × taps 4 × live 2 × gen 6 resolves totally (shadow.p2WellTotality).
- Live is A's '1' in the KV, and a fresh module graph signs in as B → Live is off (RA-69).

## 3. Findings

### B2 §0 (common)

RA-93 S1 EXPOSED — `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:65-68`; `mobile/KokonadaHealth/src/net/socketClient.ts:187-192,379-389`; CH:228,280 — the free-text note reaches the server with no grant.
- What happens:
  - On every connect and reconnect, KokonadaSocket re-sends `emotion_update` with `textPrompt`, read straight from the cold store.
  - C-P2-3's refusal sits in the sessionAdapter's `setTextPrompt`, which this path never crosses.
  - So a note persisted in the cold lane, or typed before a withdrawal, leaves the phone while the grant is `unknown` at boot, or before the adapter clears it.
  - Ruling 108 stops the server using it (the server already gates storage at `backend/app/sockets/biometricHandler.js:1027-1033`), but it is still received. Invariant 11 (CH:280) cannot hold as drafted.
- fix:
  - `getEmotionIntent` in playbackServices sends `textPrompt: ''` unless the lane verdict is `open` (fail closed on `unknown`).
  - The cold lane's stored note is wiped at hydrate when the verdict is not `open`.
  - Add `playbackServices.ts` (wiring) to C-P2-3's file list.
  - BE-266 (ruling 108) stays the server gate.
- pin: `mobile/KokonadaHealth/src/__tests__/shadow.noteNeedsGrant.test.ts` (below); QA-019 amendment.

RA-94 S1 EXPOSED — `mobile/KokonadaHealth/src/health/bleHeartRate.ts:10`; `mobile/KokonadaHealth/src/health/biometricsWiring.ts:5`; `mobile/KokonadaHealth/src/net/socketClient.ts:407-417`; CH:133,250-251,362 — the drafted heart paths keep sending the live heart rate to the server, against the literal text of ruling 109.
- What happens:
  - BLE readings are pushed to `/api/integrations/watch/hr` (via `pushLiveHr`).
  - `request_heart_playlist` carries `heartRate`, and §0.2 pins that wire "byte-unchanged".
  - Live (P2-F) works only because the server sees the heart rate.
  - Ruling 109: "the live heart rate the phone reads is shown on Body and not sent to the server".
- fix: none can be chosen here. It waits on the owner's answer to the covering note's question.
  - Under (b), heart and Live leave P2, and `pushLiveHr` and the heartRate field are removed. That is T8, so the custodian reviews.
  - Under (c), the client sends a closed band only.
  - Under (a), the charter records the scope of 109 in §0.8.
- pin: under (b) or (c), a socket and REST capture test: 0 client packets carry a numeric heart value. It is written once the owner answers.

RA-95 S1 INTRODUCED — CH:153,632-637; `mobile/KokonadaHealth/src/experience/profile/profileServices.ts:26-44` — "the teardown resets every B2 store" has no landing PR.
- What happens:
  - The teardown composition is `profileServices.ts` with `sessionTeardown.ts` (J5).
  - Neither file is in any C-path. C-P7-2 lists only `pulseApi`, `pulseStateStore` and `apiClient`.
  - At 4bc06ef, `clearLocal` never calls `orchestrator.clear()` (only `clearSpotifyPlayback` does, at :50). It resets the track but not the cover pair (:38 against :52-53). It never touches `pulseStateStore` or `generationStatusStore`.
  - So RA-51 (S0) and RA-52 have no file to land in.
- fix: a new C-P0-T (to main; J5, J3) with `mobile/KokonadaHealth/src/experience/profile/profileServices.ts`, `.../sessionTeardown.ts` and their tests. It must:
  - call `orchestrator.clear()`;
  - set the cover pair to null;
  - reset pulse, generation status and setAims by epoch;
  - register every store in `APP_STORE_SINGLETONS`.
  - It deploys before C-P7-1.
- pin: `shadow.pulseCrossAccount.test.ts` (P7 brief), plus a QA-019 sweep: after logout, every registered store equals its initial state.

RA-84 S1 INTRODUCED — CH:128 — charter-closed (refcounted ports).
- pin, per port: subscribe and unsubscribe ×50 → every `APP_STORE_SINGLETONS` live count back at baseline.
- `subscribeSyncCounts` (`mobile/KokonadaHealth/src/health/healthSync.ts:42`) is one of the underlying subscriptions.
- The route fixtures need B1 RA-13 (NOT VERIFIED).

RA-87 S2 INTRODUCED — CH:151 — charter-closed. pin: `shadow.b2Closures.test.ts` (below).

RA-100 S2 INTRODUCED — CH:171; `backend/app/sockets/biometricHandler.js:1920,2094` — ruling 109(c) has no contract.
- What happens:
  - §0.6 still reads "removal is OQ-2(c)", but the owner has now ruled.
  - `biometric_ack {normalized}` and `recalibration_pending {delta}` still go to the client.
  - `backend/tests/biometricHandler.pipeline.test.js:2034-2044` pins `biometric_ack` carrying `heartRate: 90`.
- fix:
  - A new C-P2-6 (backend; J3, J13; a T8 removal, so the custodian reviews) drops both fields.
  - It retires that pin with a signed RETIRE entry (QA-041).
  - §0.6 records ruling 109(c).
- pin: `backend/tests/shadow.noRawHrToClient.test.js` (P7 brief), plus the C-path's own handler test: a reading goes in, and no number comes out.

RA-103 S2 INTRODUCED — CH:350,706; SP:287-294 — some evidence plans assume a grant can be made at will, which ruling 114 forbids.
- Ruling 114: "Agree" is tapped only after the final text (after 2026-12-18), and only on the emulator.
- The cutover G11e items that need a fresh grant (§4 below; P7's two-account and withdrawal runs) cannot run before then.
- fix: `gates.json` lists them as owed after 2026-12-18, emulator only. Before then:
  - the lab with fake ports;
  - backend tests that seed grants through the harness;
  - G11P on the owner's existing grant only.
- pin: `gates.json` rows.

RA-107 S2 NOT VERIFIED — CH:141; ruling 115 — if P5's AI line is `legal.aiDisclosure.short`, the key is in the health-consent hash.
- Any G5 rewording made for P2, P4 or P7 then re-versions the consent: every grant goes stale, and P7's numbers and P2's heart, Live and note vanish for everyone.
- fix: either a separate key for the consent screen's AI line, or §0.3 records the coupling.
- pin: a consent-hash test that names its inputs.

### P2

RA-57 S1 INTRODUCED — charter-closed (CH:264; SP:83). pin: `shadow.p2WellTotality.test.ts` (below, updated to the wave-1 lane shape).

RA-58 S1 INTRODUCED — part FIXED @ `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/ctaState.ts:150-163`.
- `ctaInitial` returns hidden when `live` is empty (:155). In fallback and fieldOff no ledger supplies `live`, so the CTA stays hidden. The same happens after a mid-life switch to the fallback.
- C-P2-5 (CH:237) carries the JS twin.
- pin: E6 over {full, low, still, fallback, fieldOff, a mid-life switch to fallback} × {empty, restored}: "pressable within one show ramp of a mount, or a placement, with taps".

RA-59 S1 INTRODUCED — part FIXED @ `mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx:106,121,258`.
- `active` defaults to `true` (:121). A P2 that forgets to pass it renders behind every tab, and a FieldView test stays green.
- pin: a P2 blur test through `src/testing/focus.tsx` that asserts the prop FieldView receives is `false` on blur and in the background. It counts the frame callbacks and the clock's under the QA-046 motion fake: 0, 0, and 0 at still.

RA-60 S1 INTRODUCED — charter-closed (CH:217). Still open at `mobile/KokonadaHealth/src/experience/generate/generationStatusStore.ts:28`, where the settle has no abandon. pin: `shadow.genesisEnds.test.ts` (below).

RA-61 S1 INTRODUCED — charter-closed (CH:234). pin: a QA-020 page test over the lane verdict.

RA-62 S1 EXPOSED — charter-closed (CH:235). pin: `shadow.liveHrLiveness.test.ts` (below). Under ruling 109 (b) or (c), "a stale value is sent as null" becomes "nothing is sent" (RA-94).

RA-64, RA-65 S2 INTRODUCED — charter-closed (CH:218,223-224).

RA-66 S2 EXPOSED — `backend/app/sockets/biometricHandler.js:848-889` (read at 306b746); SP:122 — no contract carries the fix.
- The spec claims "the latest reqId wins (RA-66)", but C-P2-2 (CH:222-225) does not include the backend change.
- fix: add it to C-P2-2. A newer reqId joins a running run only when the intent is identical; otherwise the run is queued, or aborted and restarted.
- pin: a backend test: emotion_update(A), request(1), emotion_update(B), request(2) mid-run → reqId 2's set is built from B.

RA-67, RA-68, RA-69 — charter-closed (CH:231,257,227).

RA-85 S2 — charter-closed (CH:327; SP:261).

RA-96 S1 INTRODUCED — CH:229-230; `mobile/KokonadaHealth/src/net/socketClient.ts:192-196,422-424`; `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:79` — the background and availability "Live off" is undone at the next reconnect.
- What happens:
  - C-P2-3 emits `live_mode {enabled:false}` once, from the sessionAdapter.
  - `handleConnect` re-asserts `getLiveMode()` (the stored preference) on every (re)connect.
  - So a transport drop while backgrounded, or while the provider is not ready, turns server pushes back on.
  - RA-54's fix (stop pushes at the source) and RA-57's fix then fail silently.
- fix:
  - One effective-mode function: stored ∧ foreground ∧ availability ∈ {ready, disconnected} ∧ lane open.
  - `getLiveMode` in playbackServices reads it, and every input change calls `syncLiveMode`.
  - Move `playbackServices.ts` (wiring) into C-P2-3.
- pin: `shadow.liveModeEffective.test.ts` (below).

RA-97 S2 INTRODUCED — SP:145-150 against CH:147 — the spec adds haptics the charter bans.
- What happens:
  - The spec fires `commit` on a press and `ready` on the person's own READY.
  - §0.4 allows only PlateTouch's place, replace and remove.
  - `ready` fires on a server event, not on input (QA-070's rule).
  - "While P2 is focused" cannot be known in `playbackServices.ts:69`, which fires on every `playlist_ready` today.
- fix: the orchestrator picks one. If `ready` stays, it fires from the SessionPort adapter only, for the latest manual reqId, while focused and active. Record the QA-070 amendment.
- pin: `shadow.noHapticOnPush.test.ts` (below), plus a haptic-recorder table: push 0; own READY blurred 0; own READY focused per the ruling.

RA-102 S2 INTRODUCED — CH:282-290 — battery saver (QA-011, QA-035) and thermal (QA-012, QA-036) are absent from P2's states.
- fix: add both. Battery saver → the low tier within 1 s; thermal → the fixed table.
- pin: a policy test through the lab's power-save source (`mobile/KokonadaHealth/src/design/lab/adapters/labPowerSaveSource.ts`), plus the G11e low-power still and frame count.

RA-105 S3 — CH:219 still lists RA-63 as C-P2-1 work. It is FIXED @ `mobile/KokonadaHealth/src/net/socketFactory.ts:15-37`. fix: strike the line. pin: none.

RA-109 S3 INTRODUCED — CH:250-251 against CH:264-267 and SP:81-82 — the heart entry and Live need availability `ready` in §3, but {ready, disconnected} in §4 and in the spec.
- fix: one rule.
- pin: `shadow.p2WellTotality` asserts whichever rule is chosen.

## 4. Required captures
- **jest:** every test in §5, plus:
  - the sessionMachine table (each stress case in §2);
  - the wire test (QA-090);
  - the quietZones property (QA-180);
  - the AI-line node test (QA-126);
  - the RTL plate test (QA-088 jest half).
- **G11e on the lab build, fake ports.** Each manifest names the AVD, its API level and its GPU renderer (DEC-192).
  - SP's capture list P2-01..P2-33, P2-Q and P2-AI;
  - the TalkBack log;
  - bounds at 1.3, 1.5 and 2.0;
  - 320 dp, and ≥ 600 dp in both orientations;
  - `adb shell input tap` at the four quadrants and the centre, with the fake SessionPort log equal in LTR and RTL;
  - the five field modes;
  - **battery saver on and off** (RA-102);
  - the QA-018 count: `dumpsys gfxinfo <pkg> reset`, then 10 s on P3 → no field frames. This is a necessary condition only.
- **G11e at the cutover, on a staging backend:**
  - A commit in airplane mode past the settle, then back online → no `request_playlist` in the backend log after the settle, and nothing plays (RA-60).
  - `am kill` with three beads, then relaunch → the CTA is pressable (RA-58).
  - Live on, Home, toggle airplane mode for 10 s → the backend `[live_mode]` log reads false after the reconnect (RA-96).
  - A note typed, grant `unknown` (backend down at boot) → no note in the backend's `emotion_update` handling (RA-93; read by the session from the staging log by length only).
  - An AVD without Spotify → the notInstalled notice opens the Play listing (RA-101).
  - **Owed after 2026-12-18, emulator only (ruling 114):** the A→B account switch with a grant on A; a withdrawal at foreground (RA-61).
- **G11P (owner's phone):**
  - field, ring, dither and never-red under the CTA, the strip plate and the sheet scrim;
  - P2-03's contrast (RA-85);
  - Perfetto frame timing and GPU cost (QA-029, QA-030);
  - the 10-minute soak and thermal (QA-036);
  - BLE heart and Live on the owner's own heart rate (item 62), with no vibration across band pushes (RA-55), and only if RA-94 keeps them;
  - the strap removed → the heart entry is gone within DEC-087's limit (RA-62);
  - the Spotify temporary path to the real strip cover;
  - the leak loop (QA-032);
  - QA-088 on a Hebrew-locale phone;
  - the rim-letter lead (item 104);
  - a cold start.

## 5. Proposed tests (mobile files in `mobile/KokonadaHealth/src/__tests__/`, backend files in `backend/tests/`)

Read them as untrusted. Where a planned export lands under another name, only the import or the binding may adapt; the assertions do not change.

```ts
// shadow.noteNeedsGrant.test.ts
// RA-93 (S1, EXPOSED) · ruling 108, DEC-190 OD-10, QA-019: no free-text note leaves the phone without a current
// health grant. KokonadaSocket re-sends the cold lane's intent on EVERY connect (socketClient.ts:187-192, :379-389),
// read straight from the cold store (playbackServices.ts:65-68), so the sessionAdapter's refusal (C-P2-3) never sees
// this path. Only the binding `setHealthVerdict` (C-P2-4's observable lane verdict) may adapt. RED at 4bc06ef.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const MARKER = 'note-marker-7f3a';

function load() {
  jest.resetModules();
  mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
  return {
    authSession: require('../auth/session').authSession,
    store: require('../state/store').store,
    setTextPrompt: require('../state/cold/emotionSlice').setTextPrompt,
    services: require('../experience/playback/playbackServices'),
    setHealthVerdict: require('../health/healthLane').setHealthVerdict as (v: 'open' | 'closed' | 'unknown') => void,
  };
}
const notes = () => (mockServer.receivedOn('emotion_update') as Array<{ textPrompt?: string }>).map((p) => p.textPrompt ?? '');

describe('shadow · RA-93 · the note never reaches the wire without a current grant', () => {
  it.each(['unknown', 'closed'] as const)('verdict %s: connect, reconnect and commit all carry an empty note', async (verdict) => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.setHealthVerdict(verdict);
    w.store.dispatch(w.setTextPrompt(MARKER)); // restored from the cold lane, or typed before a withdrawal
    w.services.kokoSocket.connect(); mockServer.flush();
    mockServer.drop(); mockServer.flush();     // the transport drops; the manager reconnects the same socket
    w.services.playbackSocket.requestPlaylist();
    expect(notes().length).toBeGreaterThanOrEqual(3); // control: three intents were sent
    expect(notes().join('|')).not.toContain(MARKER);
    w.services.kokoSocket.disconnect();
  });

  it('control: with a current grant the note rides the commit', async () => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.setHealthVerdict('open');
    w.store.dispatch(w.setTextPrompt(MARKER));
    w.services.kokoSocket.connect(); mockServer.flush();
    w.services.playbackSocket.requestPlaylist();
    expect(notes()).toContain(MARKER);
    w.services.kokoSocket.disconnect();
  });
});
```

```ts
// shadow.liveModeEffective.test.ts
// RA-96 (S1, INTRODUCED) · CMP-034, QA-175 (proposed), RA-54, RA-57: the server is told the EFFECTIVE Live mode on
// every connect. C-P2-3 emits live_mode false once when the app leaves the foreground, but handleConnect re-asserts
// the STORED preference (socketClient.ts:192-196, :422-424; getLiveMode = liveModeStore, playbackServices.ts:79).
// Only the binding `setAppForeground` (C-P2-3's foreground input) may adapt. RED at 4bc06ef.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const lastMode = () => {
  const m = mockServer.receivedOn('live_mode') as Array<{ enabled: boolean }>;
  return m[m.length - 1];
};

describe('shadow · RA-96 · a reconnect never turns Live back on behind the person', () => {
  it('stored on, backgrounded, transport drops and reconnects: false on the wire; the stored choice stays; foreground restores', async () => {
    jest.resetModules();
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const { authSession } = require('../auth/session');
    const { kokoSocket } = require('../experience/playback/playbackServices');
    const { liveModeStore } = require('../experience/generate/liveModeStore');
    const { setAppForeground } = require('../app/adapters/sessionAdapter'); // planned (C-P2-3)
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    liveModeStore.getState().setLiveMode(true);
    kokoSocket.connect(); mockServer.flush();
    expect(lastMode()).toEqual({ enabled: true }); // control

    setAppForeground(false);
    expect(lastMode()).toEqual({ enabled: false });
    mockServer.drop(); mockServer.flush();
    expect(lastMode()).toEqual({ enabled: false });
    expect(liveModeStore.getState().liveMode).toBe(true);

    setAppForeground(true);
    expect(lastMode()).toEqual({ enabled: true });
    kokoSocket.disconnect();
  });
});
```

```ts
// shadow.p2WellTotality.test.ts
// RA-57 (S1, INTRODUCED) · QA-122, QA-125, CMP-035, CMP-034; P2 invariants 3-5 (CH:272-274): with a provider not
// ready (and not merely disconnected) no well mode plays or authorizes; heart and Live need an open lane. The fact
// names are the wave-1 charter's (CH:261-268). Only the import binding may adapt. RED until wellMode exists.
export {};

import { wellMode } from '../pages/P2/model/wellMode';

const AVAIL = ['ready', 'noProvider', 'notInstalled', 'needsSignIn', 'cannotPlayHere', 'disconnected'] as const;
const VERDICTS = ['open', 'closed', 'unknown'] as const;
const GENS = [
  { phase: 'idle' },
  { phase: 'generating', reqId: 4, trigger: 'emotion' },
  { phase: 'building', reqId: 4 },
  { phase: 'assembling' },
  { phase: 'served', trigger: 'emotion' },
  { phase: 'failed', reqId: 4, kind: 'timeout' },
] as const;
const MODES = ['none', 'commit', 'heart', 'liveSentence', 'providerNotice'];
const ACTS = new Set(['commit', 'heart', 'liveSentence']);

function facts(): any[] {
  const out: any[] = [];
  for (const taps of [0, 1, 2, 3])
    for (const live of [false, true])
      for (const verdict of VERDICTS)
        for (const reading of ['present', 'absent'])
          for (const availability of AVAIL)
            for (const gen of GENS) out.push({ taps, live, lane: { verdict, reading }, availability, gen });
  return out;
}
const ALL = facts();

describe('shadow · RA-57 · P2 well resolution is total and never offers an action that cannot act', () => {
  it("the space is the whole product of the charter's facts", () => {
    expect(ALL).toHaveLength(4 * 2 * 3 * 2 * 6 * 6);
  });

  it('every fact resolves to a named mode, deterministically, without mutating its input', () => {
    for (const f of ALL) {
      const frozen = Object.freeze(JSON.parse(JSON.stringify(f)));
      const m = wellMode(frozen);
      expect(MODES).toContain(m);
      expect(wellMode(f)).toBe(m);
    }
  });

  it('availability outside {ready, disconnected}: no mode plays, commits or authorizes', () => {
    for (const f of ALL) {
      if (f.availability === 'ready' || f.availability === 'disconnected') continue;
      expect(ACTS.has(wellMode(f))).toBe(false);
    }
  });

  it('heart needs an open lane, a present reading, no beads and Live off; liveSentence needs an open lane; commit needs beads', () => {
    for (const f of ALL) {
      const m = wellMode(f);
      if (m === 'heart') expect(f.lane.verdict === 'open' && f.lane.reading === 'present' && f.taps === 0 && !f.live).toBe(true);
      if (m === 'liveSentence') expect(f.lane.verdict).toBe('open');
      if (m === 'commit') expect(f.taps).toBeGreaterThan(0);
    }
  });
});
```

```ts
// shadow.genesisEnds.test.ts
// RA-60 (S1, INTRODUCED) · CMP-034, QA-174 (proposed): when Genesis ends at the 30 s auto-settle
// (generationStatusStore.ts:8,28), the request ends with it. At 4bc06ef the socket keeps it pending, re-sends it on
// every reconnect (socketClient.ts:200-205) and a late answer still matches latestReqId and plays (:242-245).
// Drives the REAL playbackServices wiring; only the socket factory is the Q3 fake. RED at 4bc06ef.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

afterEach(() => { jest.useRealTimers(); });

describe('shadow · RA-60 · a request whose Genesis has ended is over', () => {
  it('after the 30 s settle: no re-send on reconnect, and a late answer plays nothing', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const { authSession } = require('../auth/session');
    const { playbackSocket, kokoSocket, orchestrator } = require('../experience/playback/playbackServices');
    const { generationStatusStore } = require('../experience/generate/generationStatusStore');
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    kokoSocket.connect();
    mockServer.flush();

    const reqId = playbackSocket.requestPlaylist(); // the server never answers in time
    expect(generationStatusStore.getState().generating).toBe(true);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(generationStatusStore.getState().generating).toBe(false); // control: Genesis ended

    const before = mockServer.receivedOn('request_playlist').length;
    mockServer.drop();
    mockServer.flush();
    expect(mockServer.receivedOn('request_playlist').length).toBe(before);

    mockServer.send('playlist_ready', { trigger: 'emotion', mode: 'live', reqId,
      tracks: [{ id: 'late', uri: 'spotify:track:late', title: 't', artist: 'a', receipt: null, recordingKey: null }] });
    mockServer.deliver();
    await jest.advanceTimersByTimeAsync(0);
    expect(orchestrator.getQueueTracks()).toEqual([]);
    kokoSocket.disconnect();
  });
});
```

```ts
// shadow.liveHrLiveness.test.ts
// RA-62 (S1, EXPOSED) · QA-005, QA-102, QA-020: a live heart rate has an arrival time, and a feed error drops it.
// warmStore.liveHr has no timestamp (warmStore.ts:16,55-57) and the wiring passes only onHr (biometricsWiring.ts:23-25),
// so a strap out of range keeps its last value: P2 shows the heart entry and P7 labels it live. RED at 4bc06ef.
export {};

import { createWarmStore } from '../state/warm/warmStore';
import { startBiometrics } from '../health/biometricsWiring';
import type { LiveHrCallbacks } from '../health/bleHeartRate';

describe('shadow · RA-62 · a live reading carries its arrival time and dies with its feed', () => {
  it('setLiveHr stamps a finite arrival time a port can expire against', () => {
    const warm = createWarmStore();
    warm.getState().setLiveHr(72);
    const at = (warm.getState() as unknown as { liveHrAt?: unknown }).liveHrAt;
    expect(typeof at).toBe('number');
    expect(Number.isFinite(at as number)).toBe(true);
  });

  it('a feed error (the strap left range, BLE dropped) clears the reading and its source', async () => {
    const warm = createWarmStore();
    let cb: LiveHrCallbacks = {};
    await startBiometrics({ warm, start: async (c) => { cb = c; return { mode: 'ble', stop: () => {} } as any; } });
    cb.onHr?.(72);
    expect(warm.getState().liveHr).toBe(72); // control
    cb.onError?.(new Error('device disconnected'));
    expect(warm.getState().liveHr).toBeNull();
    expect(warm.getState().biometricSource).toBe('none');
  });
});
```

```ts
// shadow.noHapticOnPush.test.ts
// RA-55 (S1, EXPOSED) · QA-070: no haptic is reachable from a server push. onPlaylist fires fireHaptic('success')
// for every playlist_ready (playbackServices.ts:69), Live pushes (trigger 'biometric') included. Drives the REAL
// wiring; only the socket factory is the Q3 fake. RED at 4bc06ef.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

describe('shadow · RA-55 · a Live push never vibrates the phone', () => {
  it('ten pushed biometric sets with no user input: 0 haptic triggers', async () => {
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const haptics = require('react-native-haptic-feedback');
    const { authSession } = require('../auth/session');
    const { kokoSocket } = require('../experience/playback/playbackServices');
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    kokoSocket.connect();
    mockServer.flush();
    expect(mockServer.latest().state).toBe('connected');
    (haptics.trigger as jest.Mock).mockClear();

    for (let i = 0; i < 10; i += 1) {
      mockServer.send('playlist_ready', { trigger: 'biometric', mode: 'live', reqId: 0, buffered: true,
        tracks: [{ id: `b${i}`, uri: `spotify:track:b${i}`, title: 't', artist: 'a', receipt: null, recordingKey: null }] });
    }
    const delivered = mockServer.deliver();
    await settle();

    expect(delivered).toHaveLength(10); // control
    expect(mockServer.dropped).toEqual([]);
    expect(haptics.trigger).not.toHaveBeenCalled();
    kokoSocket.disconnect();
  });
});
```

```ts
// shadow.b2Closures.test.ts
// RA-57, RA-87, H-B2-1, ruling 112 · QA-102, QA-134, QA-097, QA-146, CH §0.4: the B2 closures stay inside their seams.
// RED until those directories exist (vacuity guard), then RED on any offence.
export {};

import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, parseSource, readSource, moduleSpecifiers } from '../testing/guards/sourceFiles';

const PAGES = ['P2', 'P3', 'P4', 'P7'].map((p) => path.join(SRC_ROOT, 'pages', p));
const SEAMS = [path.join(SRC_ROOT, 'app', 'ports'), path.join(SRC_ROOT, 'app', 'adapters'), path.join(SRC_ROOT, 'playback', 'model')];
const files = (dirs: string[]) => dirs
  .flatMap((d) => (fs.existsSync(d) ? walkSources(d) : []))
  .filter((f) => !isTestFile(f) && !f.split(path.sep).includes('lab'));
const rel = (f: string) => path.relative(SRC_ROOT, f).split(path.sep).join('/');

function identifiers(file: string): Set<string> {
  const out = new Set<string>();
  const visit = (n: ts.Node): void => { if (ts.isIdentifier(n)) out.add(n.text); ts.forEachChild(n, visit); };
  visit(parseSource(readSource(file), file));
  return out;
}
function offencesIn(dirs: string[], banned: RegExp): string[] {
  const out: string[] = [];
  for (const f of files(dirs)) for (const m of moduleSpecifiers(readSource(f), f)) if (banned.test(m)) out.push(`${rel(f)}: ${m}`);
  return out;
}
function stringLiterals(file: string): string[] {
  const out: string[] = [];
  const visit = (n: ts.Node): void => { if (ts.isStringLiteral(n)) out.push(n.text); ts.forEachChild(n, visit); };
  visit(parseSource(readSource(file), file));
  return out;
}

describe('shadow · B2 closures', () => {
  it('the page slices and the seams exist and hold production files (vacuity guard)', () => {
    for (const d of [...PAGES, ...SEAMS]) expect(fs.existsSync(d)).toBe(true);
    expect(files(PAGES).length).toBeGreaterThan(0);
    expect(files(SEAMS).length).toBeGreaterThan(0);
  });

  it('no page reaches a permission, a native module, the radio or Health Connect (CH §0.4)', () => {
    const BANNED_IDS = ['PermissionsAndroid', 'NativeModules', 'TurboModuleRegistry', 'requestPermission', 'requestMultiple'];
    const ids = files(PAGES).flatMap((f) => [...identifiers(f)].filter((i) => BANNED_IDS.includes(i)).map((i) => `${rel(f)}: ${i}`));
    expect([...ids, ...offencesIn(PAGES, /^(react-native-ble-plx|react-native-health-connect)$|\/health\//)]).toEqual([]);
  });

  it('ruling 112: no B2 adapter starts a Health Connect read', () => {
    const STARTS = ['syncMedicalProfile', 'fetchSixMonthHistory', 'readRecords', 'requestPermission'];
    const adapters = files([SEAMS[1]]);
    expect(adapters.flatMap((f) => STARTS.filter((s) => identifiers(f).has(s)).map((s) => `${rel(f)}: ${s}`))).toEqual([]);
  });

  it('P2 never names a heart-rate number (QA-102)', () => {
    const NUMBERS = ['liveHr', 'heartRate', 'restingHeartRate', 'bpm'];
    expect(files([PAGES[0]]).filter((f) => NUMBERS.some((n) => identifiers(f).has(n))).map(rel)).toEqual([]);
  });

  it('pages import no provider module, no runtime singleton, no adapter and no legalCopy (QA-134, the seam rule)', () => {
    const BANNED = /experience\/player\/spotify|experience\/playback\/playbackServices|state\/store|health\/consentStore|health\/healthLane|experience\/pulse\/pulseStateStore|app\/adapters\/|legal\/legalCopy/;
    expect(offencesIn(PAGES, BANNED)).toEqual([]);
  });

  it('nothing in the pages or seams persists (QA-097)', () => {
    expect(offencesIn([...PAGES, ...SEAMS], /react-native-mmkv|react-native-keychain|\/storage\/|AsyncStorage/)).toEqual([]);
  });

  it('H-B2-1: no page, port, adapter or model emits a listening event', () => {
    const out = files([...PAGES, ...SEAMS]).flatMap((f) => {
      const hits = [...identifiers(f)].filter((i) => i === 'emitPlaybackEvent')
        .concat(stringLiterals(f).filter((s) => s === 'playback_event' || s === 'track_skipped'));
      return hits.map((h) => `${rel(f)}: ${h}`);
    });
    expect(out).toEqual([]);
  });

  it('no page reads a `message` (QA-146): failures render from codes only', () => {
    const out: string[] = [];
    for (const f of files(PAGES)) {
      const visit = (n: ts.Node): void => {
        if (ts.isPropertyAccessExpression(n) && n.name.text === 'message') out.push(rel(f));
        ts.forEachChild(n, visit);
      };
      visit(parseSource(readSource(f), f));
    }
    expect(out).toEqual([]);
  });
});
```

## 6. False-green traps
- A port fake proves the page only. Each adapter needs a test over the real runtime singleton and the Q3 fakes (FakeSocketServer, installSpotifyFake, FakeApi).
- A FieldView test proves nothing about P2's blur, because `active` defaults to true (RA-59).
- A blur test that unmounts the page passes QA-018 vacuously, because tabs never unmount.
- A refusal test at the sessionAdapter misses the reconnect re-hydrate (RA-93).
- A live_mode test that never drops the transport misses RA-96.
- E6 run only from an empty store at full, low and still never sees RA-58b.
- `socketClient.test.ts`'s stale heart re-send pin, read at 306b746 at :139-147 and not re-checked, contradicts QA-005. It needs a signed RETIRE (QA-041).
- A quietZones test with all six rects present misses RA-68.
- Emulator contrast over the live field is never evidence (RA-85).

## 7. NOT VERIFIED
- RA-94 S1 EXPOSED: the scope of ruling 109. Needs the owner's answer, then the matching wire test.
- RA-93 S1 EXPOSED, on a device. Needs shadow.noteNeedsGrant green, then the cutover G11e row above.
- RA-96 S1 INTRODUCED, on a device. Needs the cutover G11e `[live_mode]` row.
- RA-58 S1 after process death. Needs the cutover G11e `am kill` row; the lab has no real activity (B1 RA-14).
- RA-59 S1, QA-018's device half. Needs G11e gfxinfo, then G11P Perfetto with 0 field frames over 10 s while blurred.
- RA-61 S1, a withdrawal at foreground. Owed after 2026-12-18 on the emulator (ruling 114), then G11P.
- RA-62 S1, expiry. Needs G11P with the strap removed.
- RA-107 S2: whether P5 binds the same AI-line key. Needs B3's charter.
- CMP-034 for a manual set that completes after "Back during Genesis exits", with the app in the background. Needs compliance.

QA P2: CHANGES
=== END P2 brief-resilience ===

=== BEGIN P3 brief-resilience ===
# P3 · Playing, Up Next and the strip: G1 resilience brief (B2, wave 1)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. CH and SP as in the P2 brief. B2 §0's findings and tests (P2 brief) apply.

## 1. State matrix (QA ids)

| State | Expected | QA | Proof tier |
|---|---|---|---|
| playing / paused | glyph from the command's **result** (RA-89); nothing else moves | QA-125 | jest |
| connecting (loading) | placeholder; ProgressText after 400 ms | QA-001, QA-009 | jest + G11e |
| cover retrying | ♪ only while retrying; bounded, jittered backoff; a track change cancels | QA-129, CMP-010 | jest + G11P throttled |
| cover failed (cap) | the compliance terminal state; at most one pause, own track only (RA-98) | CMP-010 | jest (shadow.coverFailure) |
| foreign | no transport, no metadata; no pause from a cover failure | QA-104 | jest + G11P |
| disconnected | Reconnect is a non-interactive connect; 0 authorize | CMP-035, QA-176 (proposed) | shadow.p3NoImplicitAuthorize |
| notInstalled, with and without a set | from the install probe; GET SPOTIFY FREE opens the Play listing even with no item (RA-101) | QA-122, CMP-008 | shadow.p3Availability + shadow.storeListingNoItem |
| needsSignIn | the only interactive authorize | CMP-035 | jest |
| noProvider (testers, item 34) | EmptyState; action inert in the lab | QA-122 | jest |
| nothing playing | controls hidden with the reason; 0 requests | QA-133, QA-002 | jest |
| end of set; end of set offline | More like this only on a byte-equal intent, single-flight | CMP-034, RA-78 | transportModel table |
| pushed set the conductor may not play | never loaded; queue, cursor and setAims unchanged; nothing plays on later ticks | QA-175 (proposed), RA-54 | shadow.pushedSetHeld |
| Live arrival in the foreground | atomic art; text ≤ 150 ms; rate-limited announcement | QA-128, RA-92 | jest + G11e |
| restricted controls | not focusable, not pressable, **not in the a11y tree**, reason said (RA-104) | QA-021 | jest + TalkBack log |
| Up Next | track URIs only, each with its own LinkBack | DEC-099, RA-77 | upNextModel |
| position | clamped [0, duration]; unknown → no bar; monotonic clock; **stops on blur, under P4's modal and in the background** | QA-131, QA-018 | shadow.positionClock |
| account switch | queue, cover pair and now-playing reset | QA-019 | RA-95 sweep |
| reduced motion / battery saver | 1 Hz steps hold; no art animation | QA-010, QA-011 | jest |
| 200% font; RTL; 320 dp; ≥ 600 dp | metadata in full and isolated; transport LTR | QA-013..016 | G11e |

## 2. Stress and boundary cases
- 20 Next taps coalesced → one skip, none for tracks never heard.
- An auto-skip of a dead track → no event.
- A skip from the notification or the lock screen → an adopt, never `complete`, unless the last position is within END_EPSILON (RA-70).
- Ruling 110: the skip point is the last observed position. An unknown position → `null`, never 0.
- `durationMs` 0, NaN or negative; a position past the duration; `jest.setSystemTime(±1 h)` with timers not advanced → nothing moves (RA-79).
- A cover fetch that fails twice and then loads; a track change mid-retry; the cap reached on a foreign track (RA-98).
- A 500-row playlistReady payload is capped. A planted renamed field fails on both sides (RA-75).
- A double tap on the strip → one navigation (RA-92).

## 3. Findings
- RA-53, RA-54, RA-55, RA-70, RA-71, RA-72, RA-75, RA-77, RA-78, RA-79, RA-86, RA-88, RA-89, RA-92: charter-closed (CH:405-421, 433-437). RA-70 gains ruling 110's skip point.

RA-98 S1 INTRODUCED — SP:238,358; `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:49-54` — the cover-failure pause can stop the person's own Spotify music.
- What happens:
  - The spec pauses playback when the cover fails after the cap.
  - The resolver runs on every App Remote PlayerState, so foreign tracks are included.
  - So a track Kokonada never started is paused by Kokonada.
  - A failure that lands after an auto-advance pauses the next track.
  - Two surfaces (the strip and P3) could each issue the pause.
- fix:
  - One owner in the adapter decides, through a pure `coverFailureCommand`: pause only when the failure is for the URI now playing, that URI is in Kokonada's queue, it is playing, and no pause was sent for this failure.
  - The retry action re-runs the resolver and never resumes on its own.
  - Compliance still rules whether a pause is the terminal state at all.
- pin: `shadow.coverFailure.test.ts` (below).

RA-101 S2 INTRODUCED — SP:125,363; `mobile/KokonadaHealth/src/experience/player/spotifyLinkBack.ts:73-74`; CH:422 — GET SPOTIFY FREE with no item on screen does nothing.
- What happens:
  - `openSpotifyStoreListing` returns early without a linkable item.
  - The file is pinned unchanged (CH:422).
  - `spotifyLinkBack.test.ts:24-30` pins `null` as "opens nothing".
  - P2's notInstalled notice and P3's no-set EmptyState therefore get a dead action.
- fix: an item-independent export that opens exactly the Play listing (C-P3-1). Unpin that line in CH:422. Compliance confirms that CMP-008 allows it with no item.
- pin: `shadow.storeListingNoItem.test.ts` (below). Its ruling-111 case is GREEN at 4bc06ef (`spotifyContentLink.ts:33` builds the web URL with no parameter).

RA-104 S2 INTRODUCED — SP:336 against CH:431 — a restricted control "keeps its slot at opacity 0, unfocusable and unpressable".
- An invisible node left in the tree is QA-021's defect unless it is also hidden from accessibility.
- The charter says "hide and say why", and the spec says no why.
- fix: `importantForAccessibility="no-hide-descendants"`, `accessibilityElementsHidden`, `pointerEvents="none"`, plus one `playing.restricted.*` line.
- pin: a transportModel and render test: a restricted control is absent from `getAllByRole('button')` and from the TalkBack log.

## 4. Required captures
- **jest:** §5 and the P2 brief's §0 tests, plus:
  - transportModel, upNextModel and positionClock;
  - the playlistReady parser over the committed fixture (toStrictEqual, compare-only);
  - the link-back exact URIs (ruling 111);
  - the static H-B2-1 guard;
  - QA-019 per RA-95;
  - the P3 ROUTE_FIXTURE push and pop ×50 (RA-84).
- **G11e, lab, fake PlaybackPort, synthetic art (CMP-037):**
  - P3-01..P3-24, including P3-21's attribution bounds (layout, so an AVD proves it);
  - TalkBack, including restricted controls (RA-104);
  - 2.0, RTL, 320 dp, ≥ 600 dp.
- **G11e at the cutover:**
  - on an AVD without Spotify, GET SPOTIFY FREE from a set and from the no-set EmptyState opens exactly `market://details?id=com.spotify.music`, then the Play web page, read from the ActivityManager START line (RA-101, RA-72);
  - P3-23's port command log: 0 `playback_event` (H-B2-1).
- **G11P:**
  - the real cover and its retry on a throttled network (CMP-010, QA-129);
  - the cover cap reached on a foreign track, with no pause (RA-98);
  - the link-back landing on the exact track; the title and cover on the item page;
  - the Spotify temporary path;
  - a skip from the notification (RA-70), with no `complete` in the backend reward log;
  - a foreground after a background track change (RA-79);
  - no Spotify login across a pushed set and a Reconnect on a phone never authorised (RA-53);
  - P3 push and pop in the leak loop.

## 5. Proposed tests

```ts
// shadow.coverFailure.test.ts
// RA-98 (S1, INTRODUCED) · CMP-010, CMP-034, P3's ONE JOB ("Kokonada never plays on its own"): the spec pauses playback
// when the cover fails after the cap (SP P3 §3; strip states). The resolver runs on EVERY App Remote PlayerState,
// the person's own Spotify music included (playbackServices.ts:49-54). The decision is a pure function C-P3-3 adds;
// only the import binding may adapt. RED at 4bc06ef (no module).
export {};

import { coverFailureCommand } from '../playback/model/coverFailure';

const OWN = 'spotify:track:own0000000000000000000';
const NEXT = 'spotify:track:next000000000000000000';
const FOREIGN = 'spotify:track:frgn000000000000000000';
const queue = new Set([OWN, NEXT]);
const base = {
  failedFor: OWN as string | null,
  nowPlayingUri: OWN,
  isPlaying: true,
  inQueue: (u: string) => queue.has(u),
  alreadyPausedFor: null as string | null,
};

describe("shadow · RA-98 · a failed cover pauses at most once, only Kokonada's own track, only while it plays", () => {
  it('own track, failed at the cap, playing: exactly one pause for that URI', () => {
    expect(coverFailureCommand(base)).toEqual({ kind: 'pause', uri: OWN });
  });

  it.each<[string, Partial<typeof base>]>([
    ['already paused for this failure', { alreadyPausedFor: OWN }],
    ['a track Kokonada did not start', { failedFor: FOREIGN, nowPlayingUri: FOREIGN }],
    ['the failure is for a track no longer playing', { nowPlayingUri: NEXT }],
    ['nothing is playing', { isPlaying: false }],
    ['no failure', { failedFor: null }],
  ])('%s: no command', (_l, over) => {
    expect(coverFailureCommand({ ...base, ...over })).toBeNull();
  });
});
```

```ts
// shadow.storeListingNoItem.test.ts
// RA-101 (S2, INTRODUCED) · CMP-008, DEC-193, ruling 111: P2's notInstalled notice and P3's no-set EmptyState offer
// GET SPOTIFY FREE with no item on screen. openSpotifyStoreListing opens nothing without a linkable item
// (spotifyLinkBack.ts:73-74; pinned by spotifyLinkBack.test.ts:24-30). Only the binding
// `openSpotifyStoreListingAlone` may adapt to the export C-P3-1 lands. Case 1 RED at 4bc06ef; case 2 GREEN.
export {};

import { Linking, Platform } from 'react-native';

jest.mock('../experience/playback/playbackServices', () => ({ player: { connect: jest.fn().mockResolvedValue(true) } }));

import * as linkBack from '../experience/player/spotifyLinkBack';

const PLAY_APP = 'market://details?id=com.spotify.music';
const PLAY_WEB = 'https://play.google.com/store/apps/details?id=com.spotify.music';
const ORIGINAL_OS = Platform.OS;
let openURL: jest.SpyInstance;
beforeEach(() => { (Platform as any).OS = 'android'; openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never); });
afterEach(() => { (Platform as any).OS = ORIGINAL_OS; openURL.mockRestore(); });

describe('shadow · RA-101 · GET SPOTIFY FREE works with no item, and no link carries a parameter of ours', () => {
  it('with no item on screen: exactly the Play listing, once', async () => {
    const alone = (linkBack as unknown as { openSpotifyStoreListingAlone?: () => Promise<void> }).openSpotifyStoreListingAlone;
    expect(typeof alone).toBe('function');
    await alone!();
    expect(openURL.mock.calls).toEqual([[PLAY_APP]]);
  });

  it('ruling 111: every URL a link-back action opens is one of the exact allowed strings', async () => {
    const id = '11dFghVXANMlKmJXsNCbNl';
    const uri = `spotify:track:${id}`;
    await linkBack.openSpotifyWebPage(uri);
    await linkBack.openSpotifyStoreListing(uri);
    await linkBack.foregroundSpotify(uri);
    const allowed = new Set([`https://open.spotify.com/track/${id}`, PLAY_APP, PLAY_WEB, uri]);
    expect(openURL.mock.calls.length).toBeGreaterThan(0);
    for (const [url] of openURL.mock.calls) expect(allowed.has(String(url))).toBe(true);
  });
});
```

```ts
// shadow.p3NoImplicitAuthorize.test.ts
// RA-53 (S1, INTRODUCED) · CMP-035, QA-101, QA-176 (proposed): Spotify's login opens only from the sign-in action.
// Every implicit connect (run() → ensureConnected() → connect(); the link-back's player.connect(), spotifyLinkBack.ts:41-45;
// a late or pushed playlist's play) must reach no authorize under the v2 policy. Only the V2_POLICY binding may adapt
// to the name C-P3-1 lands. RED at 4bc06ef.
export {};

import { installSpotifyFake, type SpotifyFake } from '../testing/spotify';
import { SpotifyPlayerController } from '../experience/player/spotifyController';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../experience/player/spotifyRemoteAdapter';
import { PlaybackOrchestrator } from '../experience/playback/playbackOrchestrator';
import { PlaybackQueue, type QueueTrack } from '../experience/playback/playbackQueue';

const V2_POLICY = { allowInteractiveAuth: () => false };
const T = (id: string): QueueTrack => ({ id, uri: `spotify:track:${id}`, title: id, artist: 'x', receipt: null, recordingKey: null });
const v2Player = () => new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness, ...V2_POLICY } as any);

let fake: SpotifyFake;
beforeEach(() => { fake = installSpotifyFake({ installed: true, account: 'not_authorized' }); });
afterEach(() => { spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

describe("shadow · RA-53 · nothing but the sign-in action opens Spotify's login", () => {
  it.each<[string, (p: SpotifyPlayerController) => Promise<unknown>]>([
    ['a play (a late or server-pushed playlist)', (p) => p.play('spotify:track:aaa')],
    ['a resume from the transport', (p) => p.resume()],
    ['a connect with no flag (boot, link-back, Reconnect)', (p) => p.connect()],
  ])('%s: 0 authorize calls and no command reaches Spotify', async (_label, act) => {
    const p = v2Player();
    await act(p);
    expect(fake.calls('authorize')).toBe(0);
    expect(fake.commands()).toEqual([]);
  });

  it('a playlist for an account whose Spotify grant is gone plays nothing and opens nothing', async () => {
    const o = new PlaybackOrchestrator({
      player: v2Player(),
      socket: { requestPlaylist: () => 1, requestHeartPlaylist: () => 1, ensureConnected: () => {} },
      queue: new PlaybackQueue(),
      scheduler: { schedule: () => 1, cancel: () => {} },
    });
    await o.handlePlaylist({ tracks: [T('a'), T('b')] });
    expect(fake.calls('authorize')).toBe(0);
    expect(fake.commands()).toEqual([]);
  });

  it('control: the sign-in action authorizes exactly once and connects', async () => {
    const p = v2Player();
    await (p.connect as (o?: { interactive: boolean }) => Promise<boolean>)({ interactive: true });
    expect(fake.calls('authorize')).toBe(1);
    expect(fake.connected()).toBe(true);
  });
});
```

```ts
// shadow.pushedSetHeld.test.ts
// RA-54 (S1, INTRODUCED) · CMP-034, QA-104 (S11-1), QA-175 (proposed): a pushed set the conductor may not play touches
// nothing. "Load but do not play" replaces the queue under the audible track; the next PlayerState reads it as foreign
// and the no-context reclaim plays the pushed set's next track. Real orchestrator and controller over a counting
// remote. RED at 4bc06ef, and RED against "load but do not play".
export {};

import { PlaybackOrchestrator } from '../experience/playback/playbackOrchestrator';
import { PlaybackQueue, type QueueTrack } from '../experience/playback/playbackQueue';
import { SpotifyPlayerController, type SpotifyRemoteLike } from '../experience/player/spotifyController';

const T = (id: string): QueueTrack => ({ id, uri: `spotify:track:${id}`, title: id, artist: 'x', receipt: null, recordingKey: null });
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

function build() {
  const played: string[] = [];
  const remote: SpotifyRemoteLike = {
    connect: async () => {}, disconnect: async () => {}, isConnectedAsync: async () => true,
    playUri: async (uri: string) => { played.push(uri); },
    pause: async () => {}, resume: async () => {},
    addListener: () => {}, removeAllListeners: () => {},
  };
  const orchestrator = new PlaybackOrchestrator({
    player: new SpotifyPlayerController({ remote, getToken: async () => 'ready' }),
    socket: { requestPlaylist: () => 1, requestHeartPlaylist: () => 1, ensureConnected: () => {} },
    queue: new PlaybackQueue(),
    scheduler: { schedule: () => 1, cancel: () => {} },
    acceptPushed: () => false,
    autoContinue: () => false,
  } as any);
  return { orchestrator, played };
}

describe('shadow · RA-54 · a refused push leaves the set that is playing exactly as it was', () => {
  it('no play, same queue, same track, still playing; later ticks of the audible track change nothing', async () => {
    const w = build();
    await w.orchestrator.handlePlaylist({ trigger: 'emotion', reqId: 3, tracks: [T('m1'), T('m2')] } as any);
    w.orchestrator.syncToRemote('spotify:track:m1', false, 1_000, 200_000);
    expect(w.played).toEqual(['spotify:track:m1']); // control

    await w.orchestrator.handlePlaylist({ trigger: 'biometric', reqId: 3, tracks: [T('b1'), T('b2'), T('b3')] } as any);
    w.orchestrator.syncToRemote('spotify:track:m1', false, 31_000, 200_000);
    w.orchestrator.syncToRemote('spotify:track:m1', false, 61_000, 200_000);
    await settle();

    expect(w.played).toEqual(['spotify:track:m1']);
    expect(w.orchestrator.getQueueTracks().map((t) => t.id)).toEqual(['m1', 'm2']);
    expect(w.orchestrator.getNowPlaying().track?.id).toBe('m1');
    expect(w.orchestrator.getNowPlaying().isPlaying).toBe(true);
  });
});
```

```ts
// shadow.p3Availability.test.ts
// RA-72 (S1, INTRODUCED) · QA-122: with Spotify absent the native connect never runs, so no SPOTIFY_NOT_INSTALLED
// reaches JS. Case 1 is GREEN at 4bc06ef and pins that fact (a map keyed on the native code is dead). Case 2 is RED
// until C-P3-1 gives the controller a reason channel (only the binding `availabilityReason` may adapt).
export {};

import { installSpotifyFake, type SpotifyFake } from '../testing/spotify';
import { SpotifyPlayerController } from '../experience/player/spotifyController';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../experience/player/spotifyRemoteAdapter';

let fake: SpotifyFake;
beforeEach(() => { fake = installSpotifyFake({ installed: false }); });
afterEach(() => { spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

describe('shadow · RA-72 · "not installed" comes from the install probe, not a native error', () => {
  it('fact: with Spotify absent, connect() never reaches the native connect or authorize', async () => {
    const p = new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness });
    await expect(p.connect()).resolves.toBe(false);
    expect(fake.calls('isSpotifyInstalled')).toBeGreaterThan(0);
    expect(fake.calls('connect')).toBe(0);
    expect(fake.calls('authorize')).toBe(0);
  });

  it('the controller reports why: notInstalled, distinct from a disconnect', async () => {
    const p = new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness });
    await p.connect();
    expect((p as unknown as { availabilityReason?: () => string }).availabilityReason?.()).toBe('notInstalled');
  });
});
```

## 6. False-green traps
- `spotifyRemoteAdapter.test.ts` pins authorize on NOT_LOGGED_IN and says nothing about implicit paths (RA-53).
- A fake that throws SPOTIFY_NOT_INSTALLED (RA-72).
- "Load but do not play" tested without a following PlayerState tick (RA-54).
- A positionClock test that injects its own clock. Modern fake timers also fake Date (RA-79).
- A cover test that calls `setCover` directly never meets the resolver's latch (RA-71).
- A cover-failure test only on Kokonada's own tracks (RA-98).
- `spotifyLinkBack.test.ts:24-30` pins null as "opens nothing" (RA-101).
- A fixture written by the backend test instead of compared (RA-75).
- `jest.setup.js` mocks Spotify in one state only. Use installSpotifyFake (QA-048).

## 7. NOT VERIFIED
- RA-53 S1: the login Activity on a pushed or late play. Needs G11P on a phone never authorised.
- RA-70 S1: a skip from the notification. Needs G11P plus the backend reward log.
- RA-71 and RA-98 S1: CMP-010's terminal state. Needs compliance at G5, then G11P on a throttled network, including a foreign track.
- RA-79 S2: the PlayerState cadence after a background track change. Needs G11P logcat across a background and foreground cycle.
- CMP-010 while P4's modal covers P3. The spec keeps the strip on the modal (SP:475); needs compliance.

QA P3: CHANGES
=== END P3 brief-resilience ===

=== BEGIN P4 brief-resilience ===
# P4 · Receipt: G1 resilience brief (B2, wave 1)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. CH and SP as in the P2 brief. B2 §0's findings and tests (P2 brief) apply; RA-52, RA-54, RA-75 and RA-87 bear on P4.

## 1. State matrix (QA ids)

| State | Expected | QA | Proof tier |
|---|---|---|---|
| full, music-only | bars from validated aims | QA-135 | jest + G11e |
| full, reading-shaped | coarse words only; no scalar bar, no brightness | QA-177 (proposed), RA-56 | shadow.aimsNoVital + jest |
| no grant, grant unknown, not estimate-shaped | Why block absent; fails closed on `unknown` | QA-020 | jest |
| grant withdrawn while P4 is open | Why, confidence and readings vanish without a remount | QA-020 | jest (port flip) |
| partial (no aims; no why) | `receipt.partial.*`; never a dash or zero | QA-004 | jest |
| favorites; heart basis | no mood or heart claim; no brightness | REG-082 | jest |
| stale (`trackId` not in the set, incl. after logout) | Item only | QA-005, QA-019 | jest |
| malformed, unknown or prototype keys | each block omitted; never a crash | QA-146, QA-147, RA-80 | jest fuzz |
| invalid aim (NaN, ±Infinity, out of domain, floor > ceiling) | row dropped; no NaN width | QA-004, RA-81 | seeded fuzz |
| a buffered payload written before C-P4-1 | no codes → partial | QA-094 | backend + jest |
| 200% font | legal and trust lines in full; no line caps | QA-013, QA-136 | static + G11e dump |
| RTL | bars mirror; numerals LTR-isolated | QA-014 | G11e |
| 320 dp; ≥ 600 dp | no clipping | QA-015, QA-016 | G11e |
| modal ×50 open and close | back to baseline; Back never prevented | QA-103, CMP-111 | route fixture |

## 2. Stress and boundary cases
- `targetBpm` of 39, 40, 220, 221, NaN or a string → absent outside 40–220. Null on every heart or Live set.
- `whyKey` set to `constructor`, `__proto__`, `toString` or `hasOwnProperty` → no line (Map lookup).
- Two heart rates in one tempo band → byte-equal aims. Sleep, battery and HRV at one heart rate → byte-equal aims (QA-177).
- `confidenceWord` absent, or present with no grant → no word.
- Zero `%` nodes, and no numeric confidence anywhere.

## 3. Findings
- RA-56 S1 INTRODUCED: charter-closed by C-P4-1 (CH:525-531) and fork P4-B C (CH:598). pin: `backend/tests/shadow.aimsNoVital.test.js` (below).
  - NOT VERIFIED: whether even `tempoBand` on a heart set is allowed under ruling 109 and the planned ADR-0019. It quantizes the heart rate. Needs the security-auditor and the regulatory-researcher.
- RA-80, RA-81: charter-closed (CH:137; SP:512). pin: the receiptModel tables with prototype keys, and the mulberry32 seeded fuzz.
- RA-91 S0 PRE-EXISTING: `backend/app/sockets/biometricHandler.js:1448` at 4bc06ef still logs `bpmCenter`, `bpmWidth`, the energy band, `valence`, `conf` and the last tap.
  - On heart runs, `bpmCenter` gives the heart rate to within 1 bpm.
  - C-P4-1 carries the fix (CH:533).
  - pin: a backend log-sink test: a heart run at HR 137 writes no number within 2 of 0.85·137 + 12.5, and no tap coordinates. For the security-auditor.
- No new INTRODUCED finding on P4 in wave 1. The display rule (CH:554; SP:488-492) fails closed as the brief asked.

## 4. Required captures
- **jest and backend:**
  - shadow.aimsNoVital;
  - C-P4-1: codes on every ready path; a pre-change buffered payload → no codes; `whyKey` is the template key; excluded keys absent; `DISCOVERY_CAPTION_LLM` off in a release;
  - the receiptModel tables;
  - the static legal-line guard (no `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier`);
  - setAimsStore: no storage import; cleared on logout, on Spotify disconnect and on a new set; unchanged by a refused push;
  - the modal ROUTE_FIXTURE ×50.
- **G11e, lab:** P4-01..P4-16, the QA-136 dump, the RTL bars, the TalkBack order.
- **G11P:** a real receipt and its link-back landing.
- **Ruling 114:** the grant pair P4-11 uses the lab fake only until 2026-12-18.

## 5. Proposed tests

```js
// backend/tests/shadow.aimsNoVital.test.js
'use strict';
// RA-56 (S1, INTRODUCED) · QA-095 (P0), QA-177 (proposed), CMP-086, ADR-0013: the set-level `aims` the client
// receives (C-P4-1) carry no scalar that moves with a reading. translate()'s targets are functions of the heart rate
// on the heart and Live paths: E = (HR-60)/100, so bpmCenter = round(0.85·HR + 0.15·intentBpm); energyCeiling carries
// recovery; bpmWidth and acousticnessBias step on stress. Block 1 is GREEN (why a name whitelist fails). Block 2 is RED
// until C-P4-1 exports the projection its ready emits use (only the binding `clientAims` may adapt). The mocks are the
// existing suites' own.

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

jest.mock('../app/services/wearable/adapter', () => ({ normalize: jest.fn() }));
jest.mock('../app/models/User', () => ({}));
jest.mock('../app/models/MusicProfile', () => ({}));
jest.mock('../app/models/BiometricLog', () => ({}));
jest.mock('../app/models/PlaylistSession', () => ({}));
jest.mock('../app/services/spotify', () => ({ getValidToken: jest.fn(), getRecommendations: jest.fn() }));
jest.mock('../app/services/youtube', () => ({ getValidToken: jest.fn(), searchRecommendations: jest.fn() }));
jest.mock('../app/services/geminiEngine', () => ({ buildEmotionPlaylist: jest.fn(), adjustBiometricPlaylist: jest.fn() }));
jest.mock('../app/services/playlistMixer', () => ({ mixPlaylist: jest.fn(), generateFallbackPlaylist: jest.fn() }));

const fc = require('fast-check');
const { translate } = require('../app/services/biosonic/translate');
const { clientAims } = require('../app/sockets/biometricHandler');

const BASELINES = { rhrMedian: 58, rhrMAD: 4, hrvMedian: 55, hrvMAD: 10 };
const heartSet = (hr, extra = {}) => translate({
  live: { heartRate: hr, activity: 'resting' },
  baselines: BASELINES,
  sleep: {},
  state: {},
  hourOfDay: 12,
  moodKey: 'bio:resting:resting',
  ...extra,
});
const SPENT = { sleep: { lastNight: { deep: 10, light: 60, rem: 5 } }, state: { hrv: 20, bodyBattery: 8 } };
const RESTING_INTENT_BPM = 70 + 0.15 * 90;

describe('shadow · RA-56 · fact: the targets a name whitelist would pass move with the readings', () => {
  it('on the heart path, bpmCenter recovers the heart rate to within 1 bpm (60-160)', () => {
    fc.assert(fc.property(fc.integer({ min: 60, max: 160 }), (hr) => {
      const t = heartSet(hr);
      return Math.abs((t.bpmCenter - 0.15 * RESTING_INTENT_BPM) / 0.85 - hr) <= 1;
    }));
  });

  it('sleep, battery and HRV move energyCeiling and bpmWidth at a fixed heart rate', () => {
    const rested = heartSet(72);
    const spent = heartSet(72, SPENT);
    expect([spent.energyCeiling, spent.bpmWidth]).not.toEqual([rested.energyCeiling, rested.bpmWidth]);
  });
});

describe('shadow · RA-56 · the aims of a set shaped by readings carry nothing that moves with them', () => {
  it('C-P4-1 exports the projection the ready emits use', () => {
    expect(typeof clientAims).toBe('function');
  });

  it('two heart rates in one tempo band give byte-equal aims', () => {
    fc.assert(fc.property(fc.integer({ min: 60, max: 160 }), fc.integer({ min: 60, max: 160 }), (h1, h2) => {
      const t1 = heartSet(h1);
      const t2 = heartSet(h2);
      fc.pre(t1.tempoBand === t2.tempoBand);
      expect(clientAims(t1, { shapedByReadings: true })).toStrictEqual(clientAims(t2, { shapedByReadings: true }));
    }));
  });

  it('sleep, battery and HRV at one heart rate give byte-equal aims', () => {
    expect(clientAims(heartSet(72, SPENT), { shapedByReadings: true }))
      .toStrictEqual(clientAims(heartSet(72), { shapedByReadings: true }));
  });
});
```

## 6. False-green traps
- A key-name whitelist test of the aims (RA-56).
- A fuzz corpus without prototype keys (RA-80).
- Fixtures written by hand from the charter instead of the producer's committed fixture (RA-75, RA-67).
- A receipt test that never feeds a buffered payload written before the change.
- A display-rule test with only `granted` and `notGranted`, never `unknown` or a mid-view flip.

## 7. NOT VERIFIED
- RA-56: whether any owner-only scalar, or `tempoBand` on a heart set, is allowed under ruling 109 and ADR-0019 (planned). Needs the security-auditor and the regulatory-researcher at G5.
- RA-91 S0 PRE-EXISTING: whether the hosted log keeps `[gen.targets]` lines. Needs the security-auditor.

QA P4: CHANGES (shared §0 blockers only)
=== END P4 brief-resilience ===

=== BEGIN P7 brief-resilience ===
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
=== END P7 brief-resilience ===

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
Open HALTs by page: these are the charter's expected set (CH:177) and the specs' lists. The compliance-auditor's G1 text sets the final list in `docs/design-v2/pages/B2/gates.json`.
- P2: CMP-086
- P3: CMP-008, CMP-022, CMP-138, H-B2-1
- P4: CMP-008, CMP-086
- P7: CMP-086

Blocking IDs for this verdict: RA-93, RA-94, RA-95, RA-96, RA-98. Each one clears with a charter or spec amendment; RA-94 also needs the owner's answer.