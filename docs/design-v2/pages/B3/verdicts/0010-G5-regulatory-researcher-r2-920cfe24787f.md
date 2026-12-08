B3 PK round 2, wave 2: the regulatory-researcher's G5 briefs for P5, P6, P8, P9 and P14

**Input SHA:** 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (`design/v2-b1`, worktree `.claude/worktrees/v2-b1`). I have no shell, so I could not confirm the worktree's HEAD myself. I read the code at the worktree path.

**What I read**
- `Kokonada-private/design-v2/B3_round2/architect_G0_R2_at_4bc06ef.txt` (the charters) and `Kokonada-private/design-v2/B3_round2/designer_G4_R2_at_4bc06ef.txt` (the specs).
- My round-1 brief, `Kokonada-private/design-v2/B3_round1/regulatory_G1_at_4bc06ef.txt`.
- `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`, items 108–128.
- Code, re-read this round:
  - `backend/app/services/privacy/erasure.js:99`
  - `backend/app/services/privacy/learningErasure.js:3-63`
  - `backend/app/sockets/biometricHandler.js:2100-2108`
  - `backend/app/workers/rewardIngest.worker.js:47-71`
  - `backend/app/services/selection/pipeline.js:350,389`

**Method and status**
- Per the dispatch, I did not research ש13–ש18's sources again. No statute or guidance was fetched again, and every source status is carried from round 1 (fetched 2026-11-25).
- I prepare, and the owner decides in counsel's place (DEC-190). BRIEFED is not APPROVE.
- **What "blocking" means here, as the dispatch sets it:** a finding that changes what the lab-only build does on fakes (its state machine, a marker rule, or an N or N·G5 string).
- Every other finding is a TASKS row for M4 drafting or for G12F, and fails no line.
- None of the R strings is lab-blocking. They are ReservedSlots in the batch.

## Facts of the product established this round
1. **Account deletion erases the consent records.** `ConsentRecord.deleteMany({ userId })` runs in the deletion cascade (`backend/app/services/privacy/erasure.js:99`). So "your account ... is deleted" in the delete confirm needs no "consent record kept" clause.
2. **Learned taste has exactly one way in: a playback event.**
   - `RewardEvent` and `PersonalWeights` are written only by the reward-ingest worker (`backend/app/workers/rewardIngest.worker.js:47-71`).
   - That worker is fed only by `dispatchReward`, whose only caller is `_notePlaybackEvent` (`backend/app/sockets/biometricHandler.js:2100-2108`).
   - The selection pipeline only reads them (`backend/app/services/selection/pipeline.js:350,389`).
   - Item 117 rules that the Spotify player never emits a listening event, and v1 has no other provider. So in v1 nothing writes learned taste for anyone, the owner included.
   - The v1 consent text promises that withdrawal "also erases what the app has learned about your taste" (quoted at `learningErasure.js:12-14`). Under item 122 that describes processing v1 does not run. See RR-B3R2-5.
3. **Item 124 moves where heart rate leaves the phone.** The phone sends heart rate only while Live is on, or on a "from your heart rate" press. What is sent is still stored and still updates the state estimate, and the policy and the consent text say so.
   - This narrows item 116's words "only to choose music", which both the charter (§0.13) and the spec still carry.

## Round-1 findings, status
| ID | Status | Where it stands now |
|---|---|---|
| RR-B3W1-1 | CLOSED | X-3 is split at the M4 head, and the manifest carries `consentText` (spec P5 §0.1 and §11; charter §0.3). |
| RR-B3W1-2 | CLOSED | P5-F is restated as ruled (spec P5 §1). |
| RR-B3W1-3 | CHANGED | Closed by items 115 and 118, then reopened by item 127. The renew line must no longer name learned taste (RR-B3R2-3). |
| RR-B3W1-4 | CHANGED | Closed by item 120 in principle, but the charter and the spec now disagree on what is hashed and on whether Agree is live in `submit_error` (RR-B3R2-2, RR-B3R2-6). |
| RR-B3W1-5 | CLOSED | Item 119: session starts are gated, and the marker survives logout (charter C-P9-4). Refined by item 126 (RR-B3R2-1). |
| RR-B3W1-6 | CLOSED | The state is named once, `preview_only`. A key-name mismatch remains (RR-B3R2-7, P3). |
| RR-B3W1-7 | CLOSED | The mood-only lines now list operations. They stay true only once BE-264 and BE-266 are green (charter §0.13). |
| RR-B3W1-8 | CLOSED | `connect.hc.disclosure.body` names the baseline, the estimate, music and showing readings back. |
| RR-B3W1-9 | CHANGED | Closed by item 116, then reopened by item 124: the timing and purpose wording is now wrong (RR-B3R2-4, RR-B3R2-11). |
| RR-B3W1-10 | CLOSED | The Spotify disconnect says what stays. |
| RR-B3W1-11 | STILL OPEN | As a TASKS row (the Garmin keys before 12-19). There is no copy change. |
| RR-B3W1-12 | CLOSED | `you.health.desc.on` names the purposes. |
| RR-B3W1-13 | CLOSED | While the marker stands, P9 shows `you.withdrawing` and never On. Refined by item 126 (RR-B3R2-1). |
| RR-B3W1-14 | CLOSED | `you.delete.desc` and the confirm name what is deleted, and say that logs stay. |
| RR-B3W1-15 | CLOSED | Item 123: no duration is given. |
| RR-B3W1-16 | CLOSED | Item 113: one body key is rendered in both confirms. |
| RR-B3W1-17 | CLOSED in the spec | Carried as a G12F check against the cutover head. |
| RR-B3W1-18 | RESIDUAL, unchanged | The owner ruled it (item 55). |
| RR-B3W1-19 | CLOSED in the spec | A TASKS row is owed, tying `about.controller` to the Play account name. |

The designer's two owner questions are both answered by rulings and should not be put:
- its ש1 (P5-G) by item 126;
- its ש2 (logout with an owed withdrawal) by item 119, with the charter's P9-I retry inside that rule.

The charter's two owner questions are answered by items 126 and 127.

=== BEGIN P5 G5 brief-regulatory ===
# P5 · Consent · G5 · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied this round
- **Item 126 (P5-G A):** a compensating withdrawal cancels only the grant it was sent to correct. If the server holds a newer grant, it writes nothing and the marker is cleared.
- **Item 127 (P5-H A):** at renewal the learned taste is kept. The readings and the personal baseline from the earlier period are erased, and the copy says only that.
- **Item 124:** heart rate leaves the phone only while Live is on, or on a heart press.
- **Item 125:** bears on P5 only through RR-B3R2-5's "music profile" check.

## Copy-rulebook and deceptive-pattern check (Israel; EU-grade notes)
| Check | Result | Basis |
|---|---|---|
| Equal choice: Decline first, identical geometry, no primary | holds (spec §2.2) | QA-138; DEC-074; s.3 "מדעת" (REPRODUCTION); EU-grade Art. 7(2) |
| No preselection, scroll gate or bundling | holds (spec §4 "Never") | REG-035 |
| No re-prompt or nagging | holds (B3X-1 rules 4 and 6; RA-134) | REG-041 |
| Withdrawal as easy as granting | holds on P9 (QA-152) | EU-grade Art. 7(3) |
| Erasure said before the refusal | holds at renewal by structure (spec §2.1: scroll and focus to the notice). Its content must change (RR-B3R2-3) | item 115; s.11(1) (REPRODUCTION) |
| Steering in the framing | `consent.title.renew` steers toward Agree (RR-B3R2-8) | Consumer Protection Law s.2 (REPRODUCTION); copy-rulebook neutrality |
| No Agree on a phone that owes a withdrawal | holds (`decline_error` offers no Agree; rule 6) | items 112 and 119 |
| N·G5 `consent.submitting` ("Recording your choice…") | cleared: shown only after a press, and never says "recorded" | — |
| N `consent.checking`, `.check.error`, `.retry`, `.close.action` | cleared | — |

## Findings
**RR-B3R2-1 · item 126 · P1 · BLOCKING (the lab models the marker; P6 and P9 cite this section)**
- Spec P5 §0.11 says the marker is removed only "on that confirmation, or on account deletion ... and never otherwise". Spec §1 still recommends a time-based mechanism that needs `grantedAt` on `GET /api/consent/status`, which is a T8 change.
- Item 126, and the charter's C-P5-6 with P5-G option A, rule otherwise:
  - the compensating call carries `compensates: <requestId>`;
  - if the server holds a newer grant, it writes nothing, answers `superseded`, and the client removes the marker.
- **Fix:**
  - §0.11 Removal: on `compensated`, `notRecorded`, `alreadyWithdrawn` or `superseded` (item 126), or by the deletion teardown. Never at logout.
  - §1: P5-G is closed by item 126. Drop `grantedAt`.
  - The fake port models `superseded`: the marker is cleared, and P9 then shows the newer grant as On.

**RR-B3R2-2 · item 120 against charter §4 · P1 · BLOCKING (`consentModel`)**
- **The charter's rule:**
  - from `submit_error`, Retry re-reads and "never re-sends a grant from here";
  - a grant is sent only from a question state;
  - state notices are "never above an Agree", so they stay out of the hash (charter C-P5-3, last bullet).
- **The spec's rule:**
  - in `submit_error` "Agree is the retry";
  - the hash includes the state notice, one archive entry per notice variant (spec §3, and its covering note's "applied reading").
- Either design fits item 120's words ("everything above the buttons"). What matters for the record is that the hashed text equals what was above Agree at the moment it was pressed. Two rules for one machine cannot both be built.
- **Branch map:**
  - **(a) The charter's rule:** the notice keys leave the tuple. The renew erase warning is never part of any consent text. A grant always proves only the question-state screen.
  - **(b) The spec's rule:** each notice variant gets its own archive entry, M4 approves them under (c), and the lockstep test covers them. A renewal grant then records a hash that includes an erasure warning.
- **Fix:** one rule, recorded by the orchestrator as a non-legal design fork. No owner question is needed, because item 120 is satisfied either way.

**RR-B3R2-3 · item 127 · P1 · row (R copy, M4)**
- `consent.error.submit.renew` currently proposes "... also deletes the readings, baseline and learned taste it kept from before." Item 127 removes learned taste.
- The `declining` row ("At renewal, the withdrawal erases what was collected") and the document's required-content line (spec §9, "a Decline at renewal after an unclear send erases what was collected") must also say only "the readings and the personal baseline from before".
- The cascade also erases nightly summaries and session heart data. The document must define "readings" to cover both, so the short line stays true of the code.
- **Charter changes owed:**
  - the P5-H row is closed by item 127. C-P5-6's condition stays as written, with no "no earlier grant" clause.
  - Drop option A's clause that the line "says 'may also delete what Kokonada learned' ... only if the server answers which branch ran". The line is shown before the refusal, so it cannot depend on the server's answer.
- **Residual:** the renewal two-phone case. Health data arrives from another phone after the ambiguous renewal grant, the full purge runs, and the line understates it. Record it beside the charter's first-grant residual (charter P5 §11). Its practical reach in v1 is nil, because learned taste is empty in v1 (fact 2).

**RR-B3R2-4 · item 124 against "only to choose music" · P1 · row (R copy; the charter's truth gate)**
- Charter §0.13 (item 116) and the spec's required content (spec P5 §9) say heart rate goes to the server "only to choose music". Item 124 records that what is sent is stored and updates the state estimate, and that the consent text says so.
- "Only" is therefore a false limit on purpose, against s.11(2) (REPRODUCTION) and P5-M1 item 2.
- **Fix, in charter §0.13 and spec §9:** heart rate is sent only while Live is on, or when the person presses ⟦B2's heart action⟧. It is kept as readings for up to 90 days, and used to choose music, keep the personal baseline and estimate the state. The number on Body is read on the phone.

**RR-B3R2-5 · item 122 with item 117 · P1 · row (R copy; G12F) · shared with P9**
- Fact 2: in v1 nothing writes learned taste.
- The required content of the document ("what withdrawal erases (learned taste included)") would describe processing v1 does not run. Item 122 limits the legal text to what runs in v1.
- **Fix:**
  - the v1 document and P9's withdraw confirm drop the learned-taste clause;
  - G12F confirms at the cutover head that no `dispatchReward` caller runs;
  - when learning is switched on, the clause comes back with a new version (item 122's own mechanism).
- **The same check for "the music profile stays":** if, after item 125, the only music profile is the owner's Spotify-derived taste, the tester-facing text must not describe one.

**RR-B3R2-6 · item 120 · P2 · row (held branch)**
- The hash-scope lists differ:
  - **charter C-P5-3:** title, reason sentence, AI line, document sections, category labels, what-changed, version line, controller and contact lines;
  - **spec §3:** title, AI line, subtitle, state notice, what-changed, document with categories, version line, privacy-link label.
- The privacy-link label sits above the pair, so item 120 includes it, and the charter's list omits it.
- The reading order differs: the charter puts the AI line after the reason sentence; the spec layout puts it before the subtitle.
- **Fix:** one list in one reading order, used by `consentTextArchive.js`, `consentTextLockstep.test.ts` and `shadow.consentHashLockstep`. The notice keys follow RR-B3R2-2.

**RR-B3R2-7 · consistency · P3 · row**
- The charter §6 lab key is `consent.notice.previewOnly`; the spec's is `consent.notice.unavailable`.
- **Fix:** one name, lab and X-3 only.

**RR-B3R2-8 · neutrality · P3 · row (R copy, M4) · shared with P6 and P9**
- **The lines:**
  - `consent.title.renew`: "Agree again to keep using health data?";
  - P9 `you.health.status.stale`: "Needs your OK again";
  - P6 `connect.health.stale`: "Health data needs your OK again".
- **Why:** each one frames the choice as a yes owed, or as something lost by refusing.
- **Fix:** neutral framing, for example "Choose again about health data" or "Health data needs your choice again". I draft the EN and HE at M4.
- **Basis:** Consumer Protection Law s.2 (REPRODUCTION); s.3 "מדעת" (REPRODUCTION); EU-grade Art. 4(11) "freely given".

**RR-B3R2-9 · truth, conditional on item 42 · P3 · row**
- `consent.error.decline` says "Until then, it reads no health data and starts no session."
- This is true of the phone. If a Garmin link exists and the refused grant still stands on the server, Garmin's server-side delivery could still be taken in.
- Garmin is unconfigured in v1 (item 60), so this matters only if the keys open.
- **Fix:** none now. Re-check if the keys open. A clarity note for M4: "couldn't confirm that you didn't agree" is a double negative. Prefer "couldn't record your 'Don't agree' yet".

## OPEN
None for the owner. RR-B3R2-2 is the orchestrator's design fork.

## T9
- Items 108–127 are in no repo file.
- Charter §0.9's list of presumed items must add 124, 126 and 127. Item 125 bears on P5 only through RR-B3R2-5.
- DEC-089, DEC-074, DEC-044 and DEC-057 as in round 1. After main is merged, cite main's line numbers (they moved by three).

## Build now (lab-only, fakes)
Everything in round 1's list, with RR-B3R2-1 and RR-B3R2-2 applied to `consentModel` and the fake port first.

## Waits for (c)
Unchanged from round 1. Add the renew line's wording under item 127, and the hash list (RR-B3R2-6).
=== END P5 G5 brief-regulatory ===

=== BEGIN P6 G5 brief-regulatory ===
# P6 · Connect services · G5 · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied this round
- **Item 124:** sending happens only while Live is on, or on a heart press.
- **Item 116:** the narrow reading. The strap pipeline and P6-G B stay.
- **Item 125:** the Spotify row stays status and disconnect only. It carries no taste wording.
- **Item 126:** the owed state ends on `superseded` too, through P5 §0.11 (RR-B3R2-1).

## Copy-rulebook and deceptive-pattern check
| Check | Result |
|---|---|
| Mood only and each source equal, none preselected | holds (QA-144; REG-068) |
| Disclosure before every OS ask; no ask at boot; notifications never | holds (spec §4; CMP-078, QA-099) |
| Mood-only lines state operations, not a classification | holds; true only once BE-264 and BE-266 are green (charter §0.13) |
| Every designed state says something true | fails for strap `lost` once item 124 lands (RR-B3R2-10) |
| No re-prompt | holds (REG-041) |
| N·G5 `connect.hc.notGiven` | cleared |
| N·G5 `connect.health.withdrawing` ("Turning off health data…") | cleared: never says "deleted" |
| N·G5 `connect.strap.permissionDenied` | cleared on condition: the Hebrew "מכשירים בקרבת מקום" must equal the OS's own label on API 31+. Confirm from the G11e capture of the OS sheet (UNVERIFIED) |

## Findings
**RR-B3R2-10 · item 124 against C-P6-2 / MB-048 · P1 · BLOCKING (the strap state model)**
- C-P6-2 defines "receiving" as "the last accepted push is within DEC-087's limit". Under item 124 the phone pushes only while Live is on or on a press.
- So with Live off and a strap working, the row would show `connect.strap.lost`: "Not receiving. The strap may be off or out of range." That is a false statement in a designed state (Consumer Protection Law s.2, REPRODUCTION; the truth rule).
- **Fix:**
  - "receiving" is derived from the strap's local notifications on the phone, which also serve Body's number under item 116;
  - a refused push (`health.off`) stays its own state;
  - "Last signal {time}" is the time of the last local notification.
- This needs the architect's and resilience's co-sign, because it changes C-P6-2's definition and RA-108's states.

**RR-B3R2-11 · item 124 and charter §0.13's one-purpose-list rule · P1 · row (R copy, M4)**
- **The lines:**
  - `connect.hc.desc`: "While a session plays, heart rate updates every few minutes";
  - `connect.strap.desc`: "While you listen, it goes to Kokonada to choose music and is kept as readings";
  - `connect.strap.disclosure.body`: "While a session plays, it reads live heart rate, sends it to Kokonada to choose music, and keeps the readings".
- **What is wrong:** each states the wrong trigger. Item 124's trigger is Live on, or a press. The strap lines also leave out the baseline and the estimate, which item 124 says the copy describes (P6-M5).
- **Fix:**
  - the trigger becomes "while Live is on, or when you press ⟦B2's heart action⟧";
  - the purposes become "kept as readings for up to 90 days and used to choose music, keep your baseline and estimate your state", or one clause pointing to P5's list;
  - P6-H's background sentence is written for "while Live is on", from the G11P evidence.

**RR-B3R2-12 · P6-M4, carried · P2 · row (conditional on BE-031 at the cutover head)**
- `connect.disconnect.garmin.body` ("This erases the Garmin readings Kokonada holds") does not yet say that, while BE-031 is open, the strap's readings stored as `'garmin'` are erased too.
- **Fix:** add the clause if BE-031 is still open at M4, or drop the note once it lands. Garmin is a placeholder in v1 (item 60).

**RR-B3R2-13 · truth · P3 · row**
- `connect.strap.locationOff` ("Android needs it to find the strap") is true only if the companion chooser needs location services, which the charter marks UNVERIFIED.
- **Fix:** G11e or X-3 evidence decides whether the state and line stay.
- `connect.moodOnly.desc` leaves out "the time of day" that `connect.lead` names. Align the two (P3).

## OPEN
None for the owner.

## T9
- As round 1, plus item 124.
- DEC-080's answer (items 109 and 116) is still unrecorded.

## Build now
As round 1, with RR-B3R2-10 applied to the strap lane outcome map.

## Waits for (c)
Every R string, with RR-B3R2-11 applied. The REG-206 entries as in round 1.
=== END P6 G5 brief-regulatory ===

=== BEGIN P8 G5 brief-regulatory ===
# P8 · Archive · G5 · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied this round
- No ruling from 124 to 128 changes P8's surface.
- "From heart rate" rows also cover sessions started from item 124's heart press. That is a fact of origin, with no value (item 56).

## Check
| Check | Result |
|---|---|
| No state word or tint; the source is a word plus a glyph, never colour alone | holds |
| Rows built from an allowlist (`{id, createdAt, source, taps, erased}`) | holds (RA-144; `shadow.archiveAllowlist`) |
| Beginning again goes through P2, which owns the AI line, the estimate gate and `settleOwed()` | holds |
| N·G5 `archive.source.points`, `.heartRate`, `archive.hint`, `archive.row.begin.hint` | cleared |
| N strings, including `archive.empty.*` (no health or effect claim) | cleared |

## Findings
None new. The DTO's minimisation (`backend/app/controllers/sessionsController.js:45-57` sends the decrypted note) stays a row for G14.

## OPEN · T9
None.
=== END P8 G5 brief-regulatory ===

=== BEGIN P9 G5 brief-regulatory ===
# P9 · You and Vault · G5 · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied this round
- **Item 126:** through P5 §0.11. Once the marker clears on `superseded`, P9 shows the newer grant.
- **Item 125:** the music-profile check (RR-B3R2-5).
- **Item 113:** one body key, closed.
- **Item 123:** no duration, closed.

## Copy-rulebook and deceptive-pattern check
| Check | Result |
|---|---|
| Rights before preferences in reading and focus order | holds (QA-153) |
| Withdrawal as easy as granting | holds: 2 taps each way, and 2 for the age-consent withdrawal (QA-152; EU-grade Art. 7(3)) |
| No guilt or loss wording, no red, no haptic | holds (REG-069), apart from "Needs your OK again" (RR-B3R2-8) |
| Delete and age-consent confirms say the same thing | holds by construction (one key) |
| The delete confirm does not overclaim | holds. Account deletion erases the consent records too (fact 1), so "your account ... is deleted" is true, and "Server logs and messages to the privacy address are kept as the privacy policy says" covers what stays |
| N·G5 `you.withdrawing`, `you.section.yourData`, `you.health.turnOn`, `you.manageAccess` | cleared |
| N strings | cleared |

## Findings
**RR-B3R2-5 (shared with P5) · P1 · row**
- `you.withdraw.confirm.body` says Kokonada "deletes ... what it learned about your taste".
- In v1 nothing writes learned taste (fact 2), and item 122 limits the text to what runs in v1.
- **Fix:** drop the clause for v1, with the G12F check. "The music profile stays" follows the same check under item 125.

**RR-B3R2-14 · P9-M3, carried · P2 · row**
- Charter §3 says the withdraw confirm covers the notes "per OD-10", and the spec's truth freeze names "the notes clause needs DAN-133 / BE-266".
- The proposed `you.withdraw.confirm.body` has no notes clause.
- **Fix:** add it at M4, true of DAN-133 and BE-266 at the cutover head.

**RR-B3R2-15 · EU-grade note · P3 · row**
- `you.rights.desc` ("... or complain, write to ⟦privacy contact⟧") can be read as the only route for a complaint.
- **Fix:** "complain to Kokonada". The policy names the Privacy Protection Authority. EU-grade: Art. 13(2)(d), carried RETRIEVED 2026-11-25.
- `you.delete.desc` says "Some logs stay", while the confirm also names messages to the privacy address. Align the two (P3).

**RR-B3R2-8 (shared):** `you.health.status.stale` ("Needs your OK again").

## OPEN
- P9-O2 (an objection item beyond the contact row; REG-055; Art. 21(4)), as an EU-grade note, unchanged.
- U12 has moved: item 123 puts the log period in the policy, so the policy text, not this dialog, needs Railway's retention (UNRETRIEVED below).

## T9
As round 1, plus items 113, 119, 123 and 126.
=== END P9 G5 brief-regulatory ===

=== BEGIN P14 G5 brief-regulatory ===
# P14 · About · G5 · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied this round
- Items 124–128 do not change P14.
- `about.whatItIs` stays behind the item 108 truth gate.

## Check
| Check | Result |
|---|---|
| No health, therapy, treatment or effect claim, and no work or study framing | holds for `about.whatItIs` |
| Disclaimer and reminder held, never truncated | holds (RA-139 b) |
| Contact is exactly `legal.privacyContact` | holds |
| Legal rows only once their documents are bundled | holds (P14-M5 closed) |
| No AI line, because no inferred state shows | holds |
| N strings | cleared |

## Findings
**RR-B3R2-16 · consistency · P3 · row**
- `about.whatItIs` says "your heart-rate readings", while the consent covers sleep and HRV too.
- **Fix:** "your health readings", as on P9.

**RR-B3R2-17 · reg. 35ה (REPRODUCTION) · P3 · row**
- `about.accessibility.statement` claims TalkBack, text at twice the size and reduced motion. It is true only of the G11e and G12 evidence, which is already in the charter.
- **Fix:** at M4, check its content against reg. 35ה's full list of required details. I hold that list only as a reproduction, and IS 5568 is unretrieved (U5). Make no claim of conformance to a level.
- RR-B3W1-18's residual stands.

## OPEN
P14-O1 (REG-254) and P14-O2 (REG-087, REG-088), unchanged.
=== END P14 G5 brief-regulatory ===

## Covering note

### IN FORCE NOW / APPLIES FROM
- **Today (2026-11-28):** unchanged. Production holds only the owner, B3 is lab-only, and the Israel PPL as amended by Amendment 13 has been in force since 14 Aug 2025 (REPRODUCTION).
- **Every B3 obligation binds from the cutover with M4, about 2026-12-18.**
- **Items 124, 126 and 127 bind the cutover head:** item 124 is a phone code change, and items 126 and 127 sit inside C-P5-6 on the held branch.
- **Item 125** binds before Spotify reaches anyone but the owner.

### JURISDICTION MATRIX
- Unchanged: Israel is the v1 market (item 26), and the EU applies at grade only (item 49).
- Item 27 (Israel residents only) is still the owner's own unverified statement (item 107). If it is wrong, the UK, US and EU lines come back.

### THE PIVOT (this round)
- **For the copy:** which processing actually runs in v1 at the cutover head. RR-B3R2-4, RR-B3R2-5 and RR-B3R2-11 all turn on it.
  - when heart rate leaves the phone (item 124);
  - whether anything writes learned taste (fact 2; items 117 and 122);
  - whether a tester has a music profile (item 125).
- **This is a question of fact, not of law.** G12F answers it against the head, and the rulings already say what the copy does with each answer.

### THE COUNTER-CASE (RR-B3R2-5)
- **The strongest case for keeping the learned-taste clause:** it is a promise that costs nothing, and it is true whatever runs. Withdrawal deletes whatever exists, and the code does purge (`learningErasure.js:49-63`).
- **What it must overcome:** item 122. The owner chose text that matches the code, with learning described only in a new version when it is switched on. A clause on erasing taste implies that taste is learned.

### UNRETRIEVED (no change since 2026-11-25; nothing fetched this round)
- **U1:** EDPB Guidelines 05/2020. The PDF was not rendered. It bears on the hash scope through ¶108.
- **U3:** Amendment 13, enacted text (Reshumot).
- **U4:** the PPA's consent guidance.
- **U5:** IS 5568, a paid standard (Standards Institution of Israel).
- **U6:** the definitions in the Equal Rights for Persons with Disabilities Law.
- **U8:** Data Act Arts 6(2) and 50.
- **U9:** RCW 19.373, moot for v1.
- **U12 (Railway's log retention):** no longer needed for the dialog (item 123). It is now needed for the policy text that the dialog points to.
  - How: the owner reads it in the Railway console (Pause & Guide). I am read-only and do not touch production.

### QUESTIONS FOR COUNSEL / OWNER
**No new owner questions.** Every candidate is answered by a ruling:
- the learned-taste clause, by item 122;
- the "only to choose music" wording, by item 124;
- the renewal and two-phone residual, by item 127, recorded as a row;
- logout with an owed withdrawal, by item 119;
- a newer grant on another phone, by item 126.

RR-B3R2-2 is a design fork for the orchestrator, because item 120 is met either way.

אין שאלות חדשות לבעלים בסבב הזה. כל נושא שעלה כבר מוכרע בפסיקה קיימת: פריטים 119, 122, 124, 126 ו־127.

### WHAT I AM NOT SAYING
- That any page is compliant, or that any regime does not apply.
- That learned taste is never written in v1 beyond the code read at the dispatch SHA. G12F re-checks the head.
- That the proposed EN strings are approved. Every R string is drafted at M4 and approved under (c).
- That these findings stop the lab build beyond the three marked BLOCKING.

### Rows to file (the scribe takes the IDs)
- **Findings:** RR-B3R2-1 to RR-B3R2-17 as above, with the round-1 status table.
- **T9:** add items 124, 126 and 127 to charter §0.9.
- **Records:** L0 records items 108–127.
- **Charter changes owed:**
  - the C-P5-6 and P5-H text under item 127 (RR-B3R2-3);
  - §0.13's "only" under item 124 (RR-B3R2-4).

## Verdict lines
- `G5 P5: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3` — blocking: RR-B3R2-1, RR-B3R2-2
- `G5 P6: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3` — blocking: RR-B3R2-10
- `G5 P8: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3` — blocking: none
- `G5 P9: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3` — blocking: none. P9 cites P5 §0.11, so the RR-B3R2-1 fix there carries into P9 with no change of its own.
- `G5 P14: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3` — blocking: none

**What fails a line:** only the three BLOCKING findings, RR-B3R2-1, RR-B3R2-2 and RR-B3R2-10. Each changes a state machine or a marker rule the lab builds on fakes. Every other finding is a row for M4 or G12F.

VERDICT: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
