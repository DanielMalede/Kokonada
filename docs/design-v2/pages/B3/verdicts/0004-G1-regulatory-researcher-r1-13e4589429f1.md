B3 PK wave 1: the regulatory-researcher's G1 briefs for P5, P6, P8, P9 and P14

**Input SHA:** 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (`design/v2-b1`, worktree `.claude/worktrees/v2-b1`). I also read main at 5d36d02, as the dispatch reports it, and the hero lab at 8bf78e9, as the charters report it. I have no shell, so I could not check either SHA myself.

**What I read**
- My draft `Kokonada-private/design-v2/B3_PK_regulatory_G1_2026-11-25.md`, which I updated rather than rewrote.
- The wave-1 charters and specs: `Kokonada-private/design-v2/B3_round1/architect_G0_at_4bc06ef.txt` and `designer_G0_G4_at_4bc06ef.txt`.
- The owner's rulings: `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`, items 21–115.
- `docs/design-v2/decisions/DEC-194.md` at the dispatch SHA. It carries items 1–103; items 104–107 are on main only, and items 108–115 are in no repo file.
- `docs/design-v2/DECISIONS.md`, whose line numbers I re-checked at the dispatch SHA.
- The code: `backend/app/services/privacy/consent.js:93-188`, `backend/app/services/privacy/learningErasure.js:1-40` and `backend/app/services/privacy/spotifyErasure.js:1-40`.

**Method**
- No source was fetched again. No ruling since 2026-11-25 changes a question of law. Rulings 108–115 change facts and copy duties, not which law applies.
- Every statutory quotation below is carried from the draft with the status and fetch date it had there (2026-11-25).
- I prepare and the owner decides. Under DEC-190 there is no lawyer, so the owner decides in counsel's place. BRIEFED is not APPROVE.

=== BEGIN P5 brief-regulatory ===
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
=== END P5 brief-regulatory ===

=== BEGIN P6 brief-regulatory ===
# P6 · Connect services · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied
- Item 51: consent first for Garmin.
- Item 60: the Garmin tile stays a placeholder.
- Item 59: CMP-023 closes with the owner's final production disconnect.
- Item 108: the server's state estimate and use of the note stop without consent.
- Item 109: the pivot (ש13).
- Item 111: no B3 surface. Spotify is status and disconnect only.

## MUST
- **P6-M1. The order of asks:** P5, then the disclosure, then the OS ask. Never at boot, and notifications never (REG-026; QA-099; CMP-079).
- **P6-M2. Mood only and every source are equal,** with no default selected (REG-068; QA-144).
- **P6-M3. Every description is true at the cutover head.**
  - **Mood-only lines:** with item 108 in, a mood-only run still uses the activity, the clock and learning from skips (items 46 and 110). So "uses no health data" is not a description of the operations; it is a legal classification. Whether taps are data concerning health is the open question REG-031. See RR-B3W1-7.
  - **`connect.hc.desc`:** lists the five Health Connect permissions, about 6 months of history included (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:13-19`), with the origin given as "Health Connect on this phone".
- **P6-M4. The disconnect confirms are true** (REG-054).
  - Strap: unpairing erases nothing, and readings keep the 90-day TTL.
  - Garmin: while BE-031 is open, a Garmin disconnect also erases the strap's readings, which are stored as `'garmin'`.
- **P6-M5. The strap disclosure names the purposes, the storage and the OS ask** that follows on that API level (CMP-078). It must be true under ש13's answer.
- **P6-M6. Only the person's own strap,** connected by address (REG-033; CMP-114).
- **P6-M7. The read switch stops reading in code** (CMP-072; C-P6-4). The owed-withdraw flag is checked at the same points (item 112; RR-B3W1-5).

## MUST NOT
- No Garmin wording implying that Garmin data chooses music (DEC-047).
- No Spotify or YouTube connect, and never "YouTube Music".
- No banners or re-prompts (REG-041).
- No values or counts (ADR-0005).

## Findings
- **RR-B3W1-7 · A1 and REG-031 · P1.** `connect.lead` ("With mood only, Kokonada uses no health data"), `connect.moodOnly.desc` ("No health data. Music follows the points you place.") and the matching P9 line state a classification, not the operations.
  - Fix: list the operations, true at the cutover head. For example: mood only uses the points you place, the activity you pick, and what Kokonada learns from your skips; no readings and no estimate of your state. M4 drafts the final text.
- **RR-B3W1-8 · s.11(2) and REG-028 · P1.** `connect.hc.disclosure.body` ("to shape your music and show your readings back") leaves out the baseline and the state estimate.
  - Fix: name every purpose that P5-M1 names, or point to them in one clause.
- **RR-B3W1-9 · ש13 and P6-G · P0, pending the owner.** The charter recommends P6-G B (Health Connect also feeds the near-live feed, disclosed). The spec drafts the copy for A.
  - Item 109 says live heart rate "is shown on the phone and not sent to the server". Read literally, that contradicts the strap's pipeline: the `/watch/hr` push and BiometricLog persistence (`backend/app/controllers/integrationsController.js:818-856`, as recorded in the draft). It also contradicts `connect.strap.desc` and the disclosure ("kept as readings").
  - Fix: owner question ש13 first. Then the copy follows the owner's reading and the orchestrator's P6-G.
- **RR-B3W1-10 · A2 · P3.** `connect.disconnect.spotify.body` does not say what stays.
  - Fix: add that Kokonada's own record of each moment (mood, taps, activity, skips) stays (`backend/app/services/privacy/spotifyErasure.js:10`). Compliance owns the provider-side wording.
- **RR-B3W1-11 · conditional, item 42 · P2.** If Garmin's keys open before 12-19, `connect.garmin.desc`, P5's category list and the consent version all change together.
  - Fix: add a TASKS row for the dependency. No copy change now.

## OPEN
- **P6-O1:** ש13.
- **P6-O2:** REG-065, REG-085 and REG-086, as EU-grade notes only.

## Regulated slots
- **Bound:** `PRIVACY_POLICY_LABEL` and its twin.
- **Locked (compliance):** Health Connect, Garmin Connect, Spotify, YouTube; the Health Connect logo; the Garmin tile.
- **R:**
  - `connect.lead` and `connect.moodOnly.desc`;
  - `connect.hc.desc`, `.hc.read.desc` and `.hc.disclosure.*`;
  - `connect.strap.desc` and `.strap.disclosure.*`;
  - `connect.garmin.desc`, `.unconfigured` and `.consentOff`;
  - `connect.disconnect.strap.*`, `.garmin.*` and `.spotify.*`;
  - `connect.spotify.unavailable` and `connect.youtube.unavailable`;
  - `connect.health.off` and `.stale`.
- **N·G5:**
  - `connect.hc.notGiven`: states Health Connect's own result, stays in its row, and never prompts;
  - `connect.strap.permissionDenied`: the permission is named as the OS names it, and the line is shown only on API 31+ under P6-B.
- **N:** the rest of the spec's N table.

## T9
- DEC-064 `:97`.
- DEC-080 `:113`. Item 109 is the owner's answer to it and is unrecorded.
- DEC-089 `:122`.
- DEC-045 and DEC-046, per the charter.
- Items 108–115.

## Build now
- Both modes, every lane state, the order of asks, the equal rows, and the N strings.
- The R strings as ReservedSlots.
- C-P6-1, C-P6-2 and C-P6-4 as separate PRs, none of them (c).

## Waits for (c)
- Every R string.
- ש13's answer.
- The REG-206 entries for `koko.liveHr.<uid>.device`, `koko.prefs.<uid>.hcRead` and the per-uid sync keys.

## By market
- **Israel:** s.11 at each collection point; Consumer Protection Law s.2 (REPRODUCTION).
- **EU grade:** Art. 13; REG-065; the Data Act (REG-085, REG-086; UNRETRIEVED, U8).

## HALTs
CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139.
=== END P6 brief-regulatory ===

=== BEGIN P8 brief-regulatory ===
# P8 · Archive · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied
- Item 56: erased heart rows keep "From heart rate", a fact with no value. P8-O1 is closed.
- P8-D B is adopted. P8 carries no state word and no T11 string.

## MUST
- **P8-M1.** A row shows the time, the source and the person's own points only (REG-082).
- **P8-M2.** Only real points are seeded. Placeholder and live rows get `taps: []` (C-P8-1; B3D-01).
- **P8-M3.** Beginning again goes through P2, where the AI line and the estimate gate apply (DEC-055; item 108).
- **P8-M4.** "From heart rate" appears only on `bio:` rows. "From your points" claims only how the moment began.
- **P8-M5.** No device cache (QA-097; CMP-022).
- **P8-M6.** No note, activity or track metadata. The adapter strips them, with a static test.

## MUST NOT
- No title or tint from a state.
- No source shown by colour alone.
- P8 emits nothing.

## Findings
None new. The DTO's minimisation (`backend/app/controllers/sessionsController.js:45-57` sends the decrypted note) stays a P2 row for G14, under Art. 5(1)(c) at EU grade.

## OPEN
None.

## Regulated slots
- **R:** only P2's shared plate region words in `archive.row.a11y`.
- **N·G5:** `archive.source.points` and `.heartRate`; `archive.hint` and `archive.row.begin.hint`.
- **N:** the rest.

## T9
None under P8-D B.

## Build now
All of it. C-P8-1 goes to main through J3 and is not (c).

## Waits for (c)
Only the shared region words, with P2.

## By market
- **Israel:** REG-253, moot under P8-D B.
- **EU grade:** REG-082.

## HALTs
CMP-008 (moot under P8-B), CMP-022, CMP-086.
=== END P8 brief-regulatory ===

=== BEGIN P9 brief-regulatory ===
# P9 · You and Vault · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied
- Items 84, 106 and 113: the age-consent withdrawal is one row and one Dialog, which explains and deletes the account in 2 taps (P9-H A).
- Item 54: the Living background disclosure.
- Item 52: deviation flags sit in the raw file and appear in the summary only as a category name.
- Item 22: the contact.
- Items 108, 110 and 112 bear on the consent lines.

## MUST
- **P9-M1. Rights come first:** withdraw, download, other requests, the age-consent withdrawal, then delete (REG-050; Art. 12(2); PPL ss.13–14).
- **P9-M2. Withdrawal is 2 taps,** equal to granting (Art. 7(3); QA-152).
- **P9-M3. The withdraw confirm and the done notice are true at the cutover head.**
  - Learned taste goes, all of it, including what was learned from skips under the contract basis (items 46 and 110; ADR-0015).
  - Sessions and points stay, without heart data. The music profile stays.
  - Notes follow DAN-133 and BE-266.
  - Health Connect permissions stay.
  - "A daily job completes it" holds only if C-P9-3 lands.
- **P9-M4. The export** (Arts 15(3) and 20(1)):
  - it is JSON, saved where the person chooses;
  - deviation flags are in the raw file (item 52);
  - its description says what the file holds, and the Redis scope is stated as C-P9-1 lands it.
- **P9-M5. Deletion runs on the server first, and its confirm does not overclaim.**
- **P9-M6. The consent state is true.**
  - On only for a current grant.
  - Never "On" while `owedWithdraw` is set for this uid (RR-B3W1-13).
- **P9-M7. The Living background disclosure sits beside the switch.** It says the field also responds to the estimate, only with consent (item 54).

## MUST NOT
- No guilt or loss wording (REG-069).
- No notification settings.
- No remote photo.
- No Withdraw, age-consent withdrawal or Delete on the owner's account at G11P.

## Findings
- **RR-B3W1-7 (shared with P6) · P1.** `you.health.desc.off` ("Kokonada uses no health data…") makes the same classification claim.
  - Fix: list the operations, as on P6.
- **RR-B3W1-12 · s.11(2) and A1 · P1.** `you.health.desc.on` ("uses your heart-rate readings to choose music and show them back") leaves out the state estimate, the baseline and sleep.
  - Fix: name the purposes that P5-M1 names.
- **RR-B3W1-13 · item 112 · P1.** While the owed-withdraw flag is set, the server may still answer "granted", so P9 would show "On" to a person who refused.
  - Fix: while the flag is set, P9 shows `you.withdrawing` and runs the retry, and never shows On. Add a rightsMachine row for it.
- **RR-B3W1-14 · A1, carried from draft §0.2 · P0.** `you.delete.desc` ("…and the data Kokonada holds about you") overclaims in the same way "everything" did.
  - Server logs, Sentry events and the privacy mailbox (a personal Gmail account, item 41) sit outside the cascade.
  - Fix: name what is deleted, and say that logs and messages sent to the privacy address are kept as the policy says.
- **RR-B3W1-15 · A1 · P1.** `you.delete.confirm.body` says "Server logs are kept for a short time". Railway's retention is UNVERIFIED.
  - Fix: owner question ש18.
- **RR-B3W1-16 · A1 and A2 · P1.** `you.ageConsent.confirm.body` lists what is deleted but omits the log line that the delete confirm carries. Two confirms for one deletion say different things.
  - Fix: the age-consent Dialog carries the same what-goes and what-stays text as `you.delete.confirm.body`, at budget. This is the failure mode the charter's P9-H names.
- **RR-B3W1-17 · truth freeze · P1.** These lines hold only if their code lands at the cutover head:
  - `you.withdraw.done` needs BE-122 / C-P9-3;
  - `you.health.desc.stale` needs BE-123 (item 45);
  - the notes clause needs DAN-133 / BE-266.
  - Fix: G12F re-checks each line against the head.

## OPEN
- **P9-O1:** ש18 (the period logs are kept).
- **P9-O2:** an objection item beyond the contact row (REG-055; OPS-449; Art. 21(4)), as an EU-grade note.

## Regulated slots
- **Bound:** `PRIVACY_POLICY_LABEL` and its twin; `legal.privacyContact`.
- **R:**
  - `you.health.status.*` and `.desc.*`;
  - `you.withdraw.label`, `.confirm.*`, `.done` and `.failed`;
  - `you.export.label` and `.desc`;
  - `you.rights.label` and `.desc`;
  - `you.ageConsent.label`, `.desc` and `.confirm.*`;
  - `you.delete.label`, `.desc`, `.confirm.*` and `.failed`;
  - `you.livingBackground.disclosure`.
- **N·G5:**
  - `you.section.yourData`: the group carries the other-rights row;
  - `you.withdrawing`: never says "deleted" before the answer;
  - `you.health.turnOn`: neutral, and records nothing itself;
  - `you.manageAccess` (CMP-072).
- **Dropped:** `you.withdraw.confirm.noRegrant`.

## T9
- DEC-073 `:106`, DEC-067 `:100`, DEC-064 `:97` and DEC-089 `:122`.
- Item 106 (on main only).
- Items 108–115.

## Build now
- The layout, the rights machine (including the flag state), the dialogs, the Toggle, and the N strings.
- The R strings as ReservedSlots.
- C-P9-4, which must keep `owedWithdraw` through logout (RR-B3W1-5).

## Waits for (c)
- Every R string.
- C-P9-3 (held).
- C-P9-1 after L0 records DEC-067.
- The REG-206 entry for `koko.prefs.<uid>.livingBackground`.

## By market
- **Israel:** s.13 (the export serves access) and s.14 (the contact row). There is no statutory erasure right beyond s.14 (REPRODUCTION).
- **EU grade:** Arts 7(3), 12, 15, 17, 20 and 21(4).

## HALTs
CMP-023, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2.
=== END P9 brief-regulatory ===

=== BEGIN P14 brief-regulatory ===
# P14 · About · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied
- Item 22: the contact.
- Item 28: the controller line.
- Item 29: the name must match the Play account once it exists.
- Item 55: the coordinator as a role, without a name.
- Items 30, 31, 88 and 89: the terms, and the in-app reader.

## MUST
- **P14-M1.** The disclaimer and the reminder are held R slots, never truncated. The Hebrew is OD-3's text.
- **P14-M2.** `about.whatItIs` makes no health, therapy, treatment or effect claim, and no work or study framing.
- **P14-M3.** The contact is exactly `legal.privacyContact`, and the mailto carries nothing else.
- **P14-M4. The accessibility statement is true of the G11e and G12 evidence.** If reg. 35ה applies, it carries:
  - the adjustments made;
  - "פרטי רכז נגישות ודרכי ההתקשרות עמו";
  - a way to report gaps.
  - The Israeli reference standard is IS 5568 (UNRETRIEVED).
- **P14-M5.** The terms and web-deletion rows show only once their documents are bundled or hosted (CMP-048; CMP-082).

## MUST NOT
- No General Sans (CMP-120).
- No AI line is needed: no inferred state shows here.

## Findings
- **RR-B3W1-18 · reg. 35ה (REPRODUCTION) · P3, residual.** Item 55's role without a name may not meet "פרטי רכז נגישות", if the regulations reach this app at all (REG-261; C3 in the counter-case below).
  - Fix: none. The owner ruled. It is recorded as a residual exposure.
- **RR-B3W1-19 · item 29 · P2.** `about.controller` must equal the name on the Play developer account once that account exists.
  - Fix: a TASKS row that ties the account to this line.

## OPEN
- P14-O1: REG-254 (the DPO, s.17ב1).
- P14-O2: REG-087 and REG-088 (the EAA), as EU-grade notes.

## Regulated slots
- **Bound:** `PRIVACY_POLICY_LABEL` and its twin; `legal.privacyContact`.
- **R:**
  - the disclaimer and reminder slots;
  - `about.whatItIs`, `about.contact.line` and `about.controller`;
  - `about.accessibility.statement`;
  - `about.garmin.tm`;
  - `about.terms.label` and `about.webDeletion.label`.
- **N:** the version lines, the licence UI, and the failure lines.

## T9
- DEC-069 `:102`.
- DEC-045 and DEC-046, and DEC-063, per the charter.

## Build now
The layout, the licence generator, the version line and the N strings, with the R strings as ReservedSlots.

## Waits for (c)
- Every R string, and the Hebrew of the held constants.
- The `legalSingleSource.test.ts` amendment.

## By market
- **Israel:** reg. 35ה; Consumer Protection Law s.2; REG-260.
- **EU grade:** REG-087 and REG-088.

## HALTs
CMP-026, CMP-081, CMP-120.
=== END P14 brief-regulatory ===

## Covering note (outside the briefs)

### IN FORCE NOW / APPLIES FROM
- **Today (2026-11-28):** production holds only the owner. B3 is lab-only, on fakes. X-3 runs against a local backend with test accounts.
- **Every B3 obligation binds from the first build that reaches anyone else:** the cutover with M4, about 2026-12-18.
- **Item 108:** the server stops the estimate and the note for people without consent before such a build.
- **Item 114:** a test Agree only after 2026-12-18.
- **Israel:** the PPL as amended by Amendment 13, in force since 14 Aug 2025 (REPRODUCTION). The accessibility regulations are in force (REPRODUCTION).
- **EU grade only** (items 26 and 49): GDPR, RETRIEVED 2026-11-25. AI Act Art. 50 and Annex III dates are carried from B2. Whether any pending amendment moved those dates needs official-text confirmation before an EU market opens.

### JURISDICTION MATRIX
- **v1 market:** Israel only (item 26).
- **Who receives the app:** Israel residents only. This is item 27, the owner's own unverified statement (item 107). If it is wrong, the UK, US and EU lines in the draft come back. That is a finding for the owner, not a narrowing of the analysis.
- **Instruments, per page:** as in each brief. Their status is unchanged since the draft.

### THE PIVOT (B3 wave 1)
Item 109 reads: "live heart rate is shown on the phone and not sent to the server". Does that cover the strap's live feed that the server uses to choose music and stores as readings? Or only the Body screen's display path?

- **(a) Only the display path:**
  - the strap pipeline stays;
  - P6's strap copy ("kept as readings") is true;
  - P6-G is the orchestrator's choice.
- **(b) All live heart rate:**
  - the `/watch/hr` push and BiometricLog writes stop;
  - music cannot use live heart rate unless it is computed on the device;
  - P5's purposes, P6's strap description and disclosure, and P6-G all change;
  - this is a T4/T8 change, owner (c).
- **Either way:** everything else in the five briefs.

### THE COUNTER-CASE
- **Against reading (b):** the question was asked about the Body screen (DEC-080, ADR-0005), and every option described that screen.
  - What it must overcome: the answer's words carry no limit of scope.
- **Carried from the draft, and still standing:**
  - **C3:** reg. 35 may not reach a free app run by a person with no registered business (U6 is unread).
  - **C4:** the EAA is likely not to apply today.
  - **C6:** leaving drift out of the export is weak against Art. 15(3). Item 52 has mooted it.

### UNRETRIEVED (unchanged since 2026-11-25)
- **U1:** EDPB 05/2020. The PDF could not be rendered here. It would settle the hash scope, through ¶108.
- **U3:** the enacted text of Amendment 13 (Reshumot).
- **U4:** the PPA's consent guidance.
- **U5:** IS 5568 (a paid standard).
- **U6:** the definitions in the Equal Rights for Persons with Disabilities Law.
- **U8:** Data Act Arts 6(2) and 50.
- **U9:** RCW 19.373 (moot for v1).
- **New, U12:** Railway's log retention for the production service.
  - It would settle RR-B3W1-15.
  - How: the owner reads it in the Railway console (Pause & Guide). I did not query it: I am read-only and do not touch production.

### WHAT I AM NOT SAYING
- That any page is compliant, or that any regime does not apply.
- That taps are, or are not, data concerning health (REG-031).
- What item 109 means. That is ש13.
- That the proposed EN strings are approved. Every R string is drafted at M4 and approved under (c).
- That these findings stop the lab build. Every page can build on fakes now.

### Owner questions (שאלות לבעלים)

**ש13. דופק חי, מה בדיוק קבעת?**
קבעת שהדופק החי שהטלפון קורא מוצג בטלפון ולא נשלח לשרת. השאלה נשאלה על מסך הגוף. אבל היום רצועת הדופק שולחת את הדופק החי לשרת, השרת בוחר לפיו מוזיקה ושומר אותו עד 90 יום.
- א. ההחלטה חלה רק על התצוגה במסך הגוף. הרצועה ממשיכה לשלוח לשרת לבחירת המוזיקה, והנוסח אומר שהמדידות נשמרות. (מומלץ)
- ב. ההחלטה חלה על כל דופק חי. הרצועה לא שולחת לשרת בכלל. זה שינוי גדול בשרת ובמסך החיבורים, ובחירת המוזיקה לפי דופק חי תצטרך לרוץ בטלפון.

**ש14. סירוב אחרי שליחה לא ברורה, בפעם הראשונה.**
בחידוש ההסכמה קבעת שהביטול המתקן מוחק, והנוסח אומר את זה. אבל גם בפעם הראשונה, אם ההסכמה נרשמה בלי שהאדם ידע ואז הוא סירב, הביטול המתקן מוחק את כל הטעם שהאפליקציה למדה עליו, כולל מה שנלמד מדילוגים עוד לפני שהסכים למשהו. זאת בגלל תקלת רשת, והוא בכלל סירב.
- א. לקבל, ונוסח הודעת השגיאה אומר זאת לפני הסירוב. בלי שינוי בשרת.
- ב. שינוי בשרת: ביטול של הסכמה שנרשמה באותה בקשה, כשלא הגיע אחריה שום מידע בריאותי, לא מוחק את הטעם שנלמד. דורש את אישורך (c). (מומלץ)

**ש15. הסימון בטלפון אחרי סירוב: על מה הוא חוסם?**
קבעת שעד שהשרת מאשר את הביטול לא מתחילה קריאת נתוני בריאות. אבל בינתיים השרת עדיין רואה הסכמה, ולכן ימשיך להעריך את המצב מההקשות של מי שסירב.
- א. לפני כל בקשה להתחלת סשן האפליקציה שולחת קודם את הביטול. אם הוא נכשל, גם הסשן לא מתחיל, כי שניהם צריכים רשת. הסימון נשמר גם אחרי התנתקות, ונמחק רק כשהשרת מאשר או כשהחשבון נמחק. (מומלץ)
- ב. רק קריאת נתוני הבריאות נחסמת, כפי שנקבע. השרת עלול להעריך מצב עד שהביטול נקלט.

**ש16. מה נכנס לטביעת האצבע של ההסכמה הבריאותית?**
קבעת ששורת הבינה המלאכותית נכנסת. נשאר לקבוע את השאר.
- א. כל מה שמוצג מעל הכפתורים: הכותרת, משפט הסיבה (שונה לפי מה שהאדם לחץ), השורה, הנוסח, רשימת הסוגים וגוש "מה השתנה" בחידוש. כמו שקבעת להסכמת הגיל. לכל משפט סיבה תהיה טביעת אצבע משלו. (מומלץ)
- ב. רק השורה, הנוסח ורשימת הסוגים.

**ש17. שינוי בשורת הבינה המלאכותית.**
השורה משותפת למסכים אחרים. כל שינוי בה משנה את טביעת האצבע של ההסכמה.
- א. שינוי שמרחיב את המשמעות מעלה גרסה וכולם מסכימים מחדש. שינוי ניסוח בלבד נשמר כטביעת אצבע נוספת באותה גרסה. (מומלץ)
- ב. כל שינוי, אפילו ניסוח, מעלה גרסה וכולם מסכימים מחדש.

**ש18. כמה זמן נשמרים יומני השרת?**
בחלון מחיקת החשבון כתוב "יומני השרת נשמרים לזמן קצר". לא בדקתי כמה זמן Railway שומר אותם.
- א. לא לכתוב משך: "יומני השרת והודעות לכתובת הפרטיות נשמרים כפי שכתוב במדיניות". (מומלץ)
- ב. אתה בודק ב־Railway (אכין מדריך), והנוסח יכתוב את המשך המדויק.

**Index, for the scribe** (question → pages → finding → recommendation)
- ש13 → P5, P6 → RR-B3W1-9 → (a)
- ש14 → P5 → RR-B3W1-3 → (b)
- ש15 → P5, P6, P9 → RR-B3W1-5 and RR-B3W1-13 → (a)
- ש16 → P5 → RR-B3W1-4 → (a)
- ש17 → P5, P10, P11 → RR-B3W1-4 → (a)
- ש18 → P9 → RR-B3W1-15 → (a)

**B2's open questions are now answered:** Q1 by item 108, Q2 by item 38, and Q5 by item 27.

**What I could not verify**
- The SHAs of main and the hero lab: I have no shell.
- Railway's log retention.
- Whether B1's C9 clears per-uid keys at logout as well as at deletion (it bears on RR-B3W1-5).
- Whether any amendment moved the AI Act dates.

**Rows to file** (the scribe takes the IDs)
RR-B3W1-1 to RR-B3W1-19 above, and the record of items 108–115 in L0.

VERDICT: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

**Open HALTs, by page** (compliance's lists, for `docs/design-v2/pages/B3/gates.json`)
- **P5:** CMP-066, CMP-067, CMP-081
- **P6:** CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139
- **P8:** CMP-008 (moot under P8-B), CMP-022, CMP-086
- **P9:** CMP-023, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2
- **P14:** CMP-026, CMP-081, CMP-120
- **H-B3-1:** closed by X1-B on every page, pending compliance's re-issue at round 2.
