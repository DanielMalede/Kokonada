## compliance-auditor
# P5 Consent: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- The Kokonada backend consent routes (`backend/app/routes/consent.js:11-13`).
- Health Connect, as a source label only.
- The privacy link (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15`).
- The shared held AI line.
- No OS permission, mark, deep link or export.

## Must
1. No consent pair before M4 (DEC-192 ruling 8, DEC-194 item 58). Per item 114, an Agree is tapped in testing only on the M4-approved head, after 2026-12-18, on the emulator against the local backend. The charter's X-3 line meets this; keep it word for word.
2. The category list is exactly what a grant sends, one-to-one with the Health Connect sheet, history included (CMP-075). There are no Garmin categories and no `daily_readiness` (item 23, C-P5-2). This closes my draft's P5 Garmin items (separate section, Body Battery™, fence line): there is no Garmin surface on P5 while item 23 stands.
3. The v1 text (`mobile/KokonadaHealth/src/experience/profile/ConsentSheet.tsx:22-77`) is never rendered (item 58).
4. The privacy link shows only while `PRIVACY_POLICY_HOSTED`, at DEC-186's address (CMP-066, CMP-081).
5. Health Connect is named in Latin script and bidi-isolated. Never write "Connect to Health Connect".
6. Errors are neutral and never show a raw code.
7. P5 opens no OS sheet. Callers ask only on `proceed`, exactly once (QA-099, QA-182).

## Findings
- **CA-B3W1-03 (S1, NEEDS CHANGE; item 115).**
  - **Problem 1:** no copy key says that a Decline at renewal, after an unclear send, erases what the earlier grant collected. The spec has only `consent.error.submit` (spec P5 copy table) and `consent.decline`.
  - **Fix 1:** add an R key, for example `consent.decline.erases.renew`. It shows in `consent_stale` → `submit_error` before Decline is tapped and names the readings, the baseline and the learned taste.
  - **Problem 2:** item 115 puts the AI line in the consent's hash. C-P5-3 checks the hash only per (version, locale) against `consentText.ts`, while C-P5-4 keeps the AI line as a shared R key outside that file.
  - **Fix 2:** C-P5-3 defines its hash input as the AI line, the document and the locale, with a test where changing only the AI line changes the hash. This is the J12 held branch, owner (c).
  - **Compliance rule:** Play's User Data policy, prominent disclosure: what the screen says must match what the code does. I re-read this policy on 2026-11-25 and did not re-fetch it today.
- **CA-B3W1-04 (S1, NEEDS CHANGE; item 112).** P5-F is ruled as option B, but its wording falls short of the ruling in three ways.
  - **Gap 1:** the ruling says the withdrawal is retried at each launch until the server confirms there is no consent. Option B says "checked before every health-lane start", and the spec's own P5-F line still says "A … retried at the next foreground".
  - **Gap 2:** "No health read starts until then" must gate every place a Health Connect read starts. Those are C-P6-4's four sites (`healthSync.ts`, `fetchHistory.ts`, `restFallback.ts` and the lane start in `liveHr.ts`), plus the strap token mint and the Garmin Connect action, not only `healthLaneServices.ts`.
  - **Gap 3:** the flag is per account and joins C-P9-4's deletion list (already there). It needs a REG-206 entry (J12, (c)).
  - **Fix:** amend the charter and the spec to say all of the above.
- **CA-B3W1-05 (S3, drift).** The spec still has `capture_unavailable` and `consent.notice.unavailable`, settling `unavailable`. The charter has `preview_only`, settling `declined`. Align them before G9. Lab and X-3 only.

## Owner rulings applied
- 112: CA-B3W1-04.
- 114: Must 1.
- 115: CA-B3W1-03.
- 108: the AI line's claim is true only once BE-264 and BE-266 land (R-copy truth gate).

## Store and provider status
- CMP-066, CMP-067 and CMP-081 stay HALT. They close at the cutover: the policy hosted with every gate, the address moved in lockstep (J18, (c)), `PRIVACY_POLICY_HOSTED` on, the CMP-067 real-app capture, then the re-issue.
- **H-B3-1: CLOSED by X1-B.** The scenes live under `src/design/lab/pages/P5/`, which `mobile/KokonadaHealth/scripts/lab/importGraph.mjs:95` (isLabPath) and `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs:54,76` already cover. Condition: the G9 release-bundle sentinel check runs on the batch head.

## HALTs for gates.json
CMP-066 · CMP-067 · CMP-081

## Verdict
NEEDS CHANGE (CA-B3W1-03, CA-B3W1-04). Lab-only design may start (DEC-192 ruling 6).
## regulatory-researcher
# P5 · Consent · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## What the rulings closed since the draft
- **P5-C (one consent or two):** item 21. One consent for the Israel tester stage. It is split into two before any EU country opens, and everyone re-consents then.
- **P5-B (no grant before the final text):** DEC-192 ruling 8 and item 58. Before M4 the page shows only the proposed text, marked "not in force", with no choice pair.
- **The Garmin categories:** item 23. They are not in the text, and the Garmin floor is raised above the new version in the same PR.
- **Decline after an ambiguous submit:** item 24. The server is re-read, and a recorded grant is withdrawn at once.
- **The owed withdrawal (P5-F):** item 112. A per-account device flag, retried at each launch until the server confirms there is no consent. No health read starts until then.
- **When "Agree" may be tapped in testing (items 57 and 58 read together):** item 114. Only after the final text (after 2026-12-18), on the emulator.
- **Renewal, and the AI line:** item 115.
  - A refusal at renewal after an ambiguous send erases what was collected, and the copy says so before the refusal.
  - The AI line above the consent text is inside that consent's text hash.
- **The text record:** item 53. Each grant stores the shown text's language and its hash (this refines DEC-120).

## Facts from the code (re-read at the dispatch SHA where marked)
- **A compensating withdrawal is an ordinary withdrawal.**
  - It writes the withdrawal row first (`backend/app/services/privacy/consent.js:101-107`).
  - It erases every wearable provider (`:131-139`).
  - Because a grant was on file (`:98-99`), it also purges the queued learning and state jobs and the whole learned taste (`:171-188`).
  - The learned-taste purge is all or nothing (`backend/app/services/privacy/learningErasure.js:36-40`, ADR-0015). It includes the behavioural half (skip, complete, save) "which no wearable ever touched" (`:19-20`).
- **The server sees no difference between a fresh grant and a stale one** at withdrawal. It erases for both.

## MUST
- **P5-M1. The document (C-P5-4, held) covers, in EN and HE:**
  1. The controller, "Kokonada, operated by ⟦controller⟧" (item 28), and privacy@kokonada.com (item 22). Sources: s.11(3), REPRODUCTION; Art. 13(1)(a), RETRIEVED.
  2. Each purpose, under the one consent of item 21: reading the categories, the personal baseline, the state estimate from taps and readings (OD-7; the server stops it without consent, item 108), choosing music, and showing readings back (s.11(2); REG-028).
  3. That consent is voluntary, and the result of refusing: mood only stays whole (s.11(1), "מהי תוצאת אי-ההסכמה"; Recital 42).
  4. The recipients and transfers abroad (s.11(4); REG-257). These are the LLM provider (US), Atlas (Sydney, no backup: item 43), Railway (US West, `sfo`: Round 13) and Sentry. Spotify is dormant in v1 (item 34), and a heart-chosen play command is named explicitly (item 35).
  5. The access and correction rights (s.11(5)).
  6. Withdrawal: at any time, on P9, one button and one confirm, and earlier processing stays lawful (Art. 7(3); Art. 13(2)(c)).
  7. What withdrawal erases and what stays, true of the code at the cutover head.
     - **Erases:** readings, the baseline, nightly summaries, session heart data and targets, queued jobs, and *all* learned taste, including what was learned from skips on the contract basis (items 46 and 110; `learningErasure.js:36-40`).
     - **Stays:** sessions and taps, the music profile, and the consent records.
     - **Notes:** whatever DAN-133 and BE-266 do at the cutover.
- **P5-M2. The AI line** is the shared held key `legal.aiDisclosure.short` (item 38), on the first frame at font 2.0. It is part of the hashed text (item 115).
- **P5-M3. Decline and Agree are equal and plain:** Decline first, identical geometry, no primary, no haptic and no tint.
- **P5-M4. "Decline always leaves no consent"** (item 24) holds across process death, through `koko.consent.<uid>.owedWithdraw` (item 112). The flag is cleared only by a confirmed withdrawal or by a re-read that shows no grant.
- **P5-M5. Every regulated text says, before the person declines, what that Decline erases** wherever it would run the cascade (item 115; s.11(1); Art. 7(3) second sentence). See finding RR-B3W1-3.
- **P5-M6. The categories shown equal the categories sent,** the Health Connect sheet and the ingest allow-list for the granted version (REG-030; CMP-075). No Garmin item (item 23) and no "Training Readiness" (CMP-058).
- **P5-M7. No grant before M4,** and in testing an Agree only from the M4-approved head, on the emulator (ruling 8; item 114).
- **P5-M8. The hash covers exactly what was shown** (item 53, and item 115 for the AI line). The scope is owner question ש16.

## MUST NOT
- No default choice, no scroll gate, and no bundling with sign-in or the terms (REG-035).
- The v1 text is never rendered (item 58).
- No inferred state shapes P5's look or wording (REG-057).
- P5 never opens itself (REG-041).

## Findings (rule · severity · fix)
- **RR-B3W1-1 · item 114 · P1.** The spec's X-3 list (§11) has "a real Agree" and "airplane mode during submitting, then Decline" with no head restriction.
  - Fix: mark both "only from the M4-approved head, on the emulator, test account", as charter §8 already does.
- **RR-B3W1-2 · item 112 · P2.** The spec's P5-F reads "Recommendation: A, a durable owed revoke in the adapter". Option A is the memory-only option, so the label contradicts the ruling.
  - Fix: restate as ruled. A per-account device flag, retried at each launch until the server confirms no consent, with no health read before that.
- **RR-B3W1-3 · item 115 with s.11(1) and A2 · P0.**
  - At renewal, `consent.error.submit` is the screen from which an ambiguous-send Decline runs the full cascade. No R key tells the person this before they decline.
  - Fix: add an R key `consent.error.submit.renew` saying that choosing Don't agree now also deletes the readings, baseline and learned taste kept from before.
  - The first-grant case is owner question ש14: the same cascade erases learned taste that predates any consent.
- **RR-B3W1-4 · item 115 · P1.** The spec still lists P5-E (the AI line in the hash) as open, and C-P5-3 checks the hash "per (version, locale)" without saying what goes into it.
  - Fix: close P5-E as ruled, and define the hash input in C-P5-3 (ש16).
  - The AI key is shared with P10 and P11, so a change made for P10 changes P5's hash. Tie the AI key to the consent text archive with a lockstep test (ש17).
- **RR-B3W1-5 · item 112's reach · P1.**
  - The flag stops device health reads only. The server still sees a grant until the withdrawal lands, so the state estimate (gated on the grant by item 108) and any server-side ingest still run for a person who refused.
  - Fix: owner question ש15.
  - Separately, the flag must survive logout (C-P9-4 currently puts it on B1's C9 removal list). It is removed only on a confirmed no-consent state or on account deletion.
- **RR-B3W1-6 · consistency · P3.** The spec's `capture_unavailable` and the charter's `preview_only` name the same pre-M4 state.
  - Fix: one name, no pair, with lab, X-3 and G11P strings only.

## OPEN
- **P5-O1:** the hash scope (ש16), and the AI-line change rule (ש17).
- **P5-O2:** the first-grant compensating erasure (ש14).
- **P5-O3:** the flag's reach to sessions (ש15).
- **P5-O4:** item 109's scope changes the purposes text (ש13, the pivot).
- **P5-O5:** REG-065 (ePrivacy Art. 5(3)), as an EU-grade note only (item 49).

## Regulated slots
- **Bound:** `PRIVACY_POLICY_LABEL` and its Hebrew twin (item 73); `legal.privacyContact`.
- **R:**
  - `consent.title.first` and `.renew`;
  - `legal.aiDisclosure.short` (shared);
  - `consent.subtitle.*`;
  - the document sections and the what-changed block;
  - the category labels;
  - `consent.version`;
  - `consent.decline` and `.agree`;
  - `consent.error.submit`, the new `.submit.renew`, and `consent.error.decline`;
  - `consent.ack.*` and `consent.needsUpdate.*`;
  - the controller line.
- **Lab, X-3 and G11P only:** `consent.notice.unavailable`, `consent.preview.marker`, `consent.version.proposed`.
- **N·G5:** `consent.submitting`. It never says "recorded" before the acknowledgement.
- **N:** `consent.checking`, `.check.error`, `.retry`, `.close.action`.

## T9 (OPEN at the dispatch SHA, `docs/design-v2/DECISIONS.md`)
- DEC-089 `:122` and DEC-074 `:107`.
- DEC-044 and DEC-057, per charter §0.9 (I did not re-check their lines).
- Items 108–115 are in no repo record. A batch PR or gate verdict that presumes them waits for L0 to record them.

## Build now (lab-only, fakes)
- `consentModel.ts` with every state, including `declining` and `decline_error`.
- `documentModel.ts` over ReservedSlots, and ConsentChoicePair.
- The flag logic, behind a type-only port.
- Captures P5-01 to P5-14 on fakes.

## Waits for (c) (held branch, M4)
- C-P5-1 to C-P5-5.
- `CONSENT_CAPTURE_APPROVED`.
- Every R string in EN and HE.
- The version switch with the raised Garmin floor.
- C-P5-3 with ש16's hash scope.
- The REG-206 entry for `koko.consent.<uid>.owedWithdraw`.

## By market
- **Israel (v1):** ss.3 ("מדעת"), 11 and 13–14 (REPRODUCTION).
- **EU grade** (item 49; not a v1 market under item 26): Arts 4(11), 7, 9(2)(a) and 13; Recitals 32, 42 and 43; Art. 50(3).
- **UK and US:** not v1 markets. This rests on item 27, the owner's own unverified statement (item 107).

## HALTs (compliance's list, for gates.json)
CMP-066, CMP-067, CMP-081.
## resilience-auditor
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
