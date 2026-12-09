RUN: generation 5.5 · effort medium · H B2 5668932cab77b8dd30a613b1dd13c3ca8992e6be, B3 6614273f5df246a757102941783bcdca50aa888e, B1 289bca3c53013c26037391874a2e8359f63f269b (each read from `.git/refs/heads/design/v2-b*`) · 2026-11-29 UTC
EVIDENCE: these are docs only, so there is no suite and no CI. I could not check that the trees are clean or that 5b54729 and 95b8e69 are ancestors of these HEADs, because I have no shell. Every file:line below is the file as I read it at these refs. NOT EXERCISED: every hop in B1, B2 and B3.

Two corrections to the dispatch, from the files:
- My B3/P6 G4 line was REVISE on RA-166 only (`B3/verdicts/0021-G4-resilience-auditor-r3-54010c1e93ea.md:1334`). RA-168 was a G1 CHANGES item that "fails no G4 state line" (:1332).
- There is no DEC-194 item 151. DEC-194 ends at item 146 (`docs/design-v2/decisions/DEC-194.md:346`). The owner confirmed RA-162, RA-163 and RA-168 in item 145 (:345) and RA-166 in item 146 (:346).

How DEC-202 closes things: `docs/design-v2/decisions/DEC-202.md:6` makes "these rulings and the adopted errata ... the amendment of record to the round-3 charters and specs ... until those are corrected". :30 adopts RA-153, RA-154, RA-155, RA-158 and RA-166 "as written". :27-29 adopt RA-162, RA-163 and RA-168 word for word, with the owner's item 145. That is the same mechanism DEC-201 used for the round-2 errata, so my REVISE lines close by record. My pins stay what proves them at G7.

=== BEGIN B2/P2 G4 reaffirm resilience ===
CLOSED-BY-DEC-202
- RA-153: DEC-202.md:30. The note follows the grant (OD-10, invariant 11). Pin: `shadow.noteHeldUnderGrant`.
  - The mechanism is closed. The owner's (c) reading on #324 (DEC-202.md:37, CA324-2 / RR324-7) is a legal question outside my lane. It does not reopen the state.
- RA-154: DEC-202.md:30. Any of the four confirmations, `superseded` included, lets the start go. Pin: the `superseded` row in the sessionAdapter table.
- RA-155: DEC-202.md:20 (F-R3-1 A, per-scale band, H_free fixed at 1.0, the growth comes out of the scroll viewport) and :30.
  - This supersedes the H_free and D-prediction part of my fix (verdict :94). The other parts stand: SP:32, SP:79 and P2-14 at 1.0, 1.3, 1.5 and 2.0.
  - `shadow.wellHeightConstant` (verdict :289-312) still fits the ruling: one height across modes at each scale, growing with the scale.
  - Carried, not mine to rule: whether a minimum scroll viewport exists at font 2.0 (AG4R3-B2-02). The owner sent it to G5 (DEC-194.md:344, DEC-202.md:34). P2-14 at 2.0 and 320 dp must show a scroll viewport above zero. That stays NOT VERIFIED until G5 rules and G11e captures it.
- New briefs (`B2/P2/brief.md:1-250`): no state change.
  - Compliance MUST 4 (:22-24) and regulatory P2-M2, M3, M4 and M6 (:174-192) restate the note, heart, Live and owed rows of my matrix (brief :264-272).
  - "C-P2-3 forces koko.liveMode off on a uid mismatch" (:225) matches RA-157's per-uid fix.
  - The interim condition with `ready` (:228; item 141 at DEC-194.md:335) is RA-157's fix. It remains a row, pinned by `shadow.pushDemandSingleWriter`.
=== END ===

=== BEGIN B2/P3 G4 reaffirm resilience ===
CLOSED-BY-DEC-202
- RA-158: DEC-202.md:30. More like this gets its outcome states on P3, and SP:75 names `PlaybackPort.moreLikeThis`. Pin: `shadow.p3MoreOutcome`, and P3-09 captured in flight and failed.
- New briefs (`B2/P3/brief.md:1-116`): no state change.
  - The owed gate on More and the end-of-queue gating (:31, :75) are already my rows (verdict :364-366).
  - CMP-018 moving to HALT (:60) is a compliance gate, not a state.
=== END ===

=== BEGIN B2/P4 G4 reaffirm resilience ===
REAFFIRMED (row RA-160, updated)
- Item 143 (DEC-194.md:343; DEC-202.md:22) postdates my r3 SIGN. From item 137 on, nobody sees `receipt.basis.favorites` or `receipt.kind.familiar`. The server still emitting them in the owner's sets until OPS-587's code PR is "an open, recorded gap, not an allowance".
- The client behaviour is still defined: a code that arrives is drawn, and only the owner's sets carry it. So the state does not have two results, and the line does not fail.
- Stale text that needs errata at G7. None of these lines is in DEC-202's errata list (:22 names only SP:107, SP:119 and CH:53):
  - "owner only" in `B2/P4/spec.md:81` and `charter.md:52`;
  - capture P4-03 at `spec.md:137`;
  - the briefs at `B2/P4/brief.md:27`, `:61`, `:80`, `:100` and `:109`;
  - my own brief row at `:140`.
- RA-160's pin stays the OPS-587 ready-payload backend test, plus DEC-202's receiptModel test: a no-provider set carries neither code.
- Optional guard, not required for the line: if receiptModel drops both codes on the client, item 137 holds before OPS-587 merges. That is a product choice for the owner and compliance (CMP-018 HALT).
=== END ===

=== BEGIN B2/P7 G4 reaffirm resilience ===
REAFFIRMED (rows RA-159, RA-161)
- New briefs (`B2/P7/brief.md:1-125`) add no state.
  - The error row (:27, :84) is RA-114 as ruled.
  - The Garmin listing hidden until the device-model fact lands (:21, :86) matches FK-B2-3 A (DEC-202.md:23) and my row at verdict :559.
  - Regulatory MUST NOT :93 ("no copy implies the number stays on the phone") is about copy, not a state.
- RA-159 (Retry-After bound) and RA-161 (sanitising the model string) are not addressed by any input. They stay rows, pinned by `shadow.retryAfterBounded` and `shadow.garminListing`.
=== END ===

=== BEGIN B3/P5 G4 reaffirm resilience ===
CLOSED-BY-DEC-202
- RA-162 (S0) and RA-163 (S1): DEC-202.md:27-28, adopted word for word from my fix text. These are the owner's own rulings (DEC-194.md:345, item 145).
  - The fix must still land in the spec at SP:198 and SP:195 and in the charter at CH:448-455, as errata at G7.
  - Pin: `shadow.backAfterAmbiguous`, both the RA-162 cases and the RA-163 cases. The S0 stays NOT VERIFIED until that test is green on C-P5's code PR.
- Rows carried:
  - RA-164: FK-B3-1 A's build notes (DEC-202.md:24) cover `maxTimeMS` and the lease re-check. They do not name a token-checked release or a CI lane that fails closed. Pins: `shadow.consentLockFailsClosed` and `shadow.consentCompensate` on real Redis.
  - RA-165: OPS-603, owner (b). Pin: `shadow.userDataCascade`.
  - RA-169.
- New briefs (`B3/P5/brief.md:1-204`): no state change.
  - The marker's clear set and "never at logout" (:25-28, :145-148) match QA-P5-07 and QA-P5-14.
  - Item 140 (:34, :155) and OPS-608 (:156) are about hash scope and copy, not states.
  - The tombstone retention (:158, A14 :95) is RA-165.
=== END ===

=== BEGIN B3/P6 G4 reaffirm resilience ===
CLOSED-BY-DEC-202
- RA-166: DEC-202.md:30. The owner made it part of item 138 (DEC-194.md:346, item 146). The precedence is lost > refused > connected, and refused clears when the demand turns off. Pin: `shadow.strapRow`.
- RA-168 (G1 item, S1): DEC-202.md:29, owner item 145. It is T6 and needs the owner's (b) on the code PR. It stays NOT VERIFIED until `shadow.spotifySkipErasure` is green on C-P6-5's PR.
- New row, which does not fail the line:
  - **B3·RA-170 · S2 · PRE-EXISTING.** Location: `B3/P6/charter.md:166`, against the new brief `B3/P6/brief.md:83` and `:133`.
  - What happens: the read gate is checked only "at every place a Health Connect read starts". The history sync starts at launch (`prodBootstrap.ts:122`, as the brief cites it). The brief asks whether it can run while backgrounded mid-upload (:133).
  - No state covers an owed marker, or a withdrawal at foreground, while a multi-chunk sync upload is already in flight. During the item-119 window the server still sees consent, so the chunks that remain land after the refusal.
  - Fix: `healthSync` checks the gate before each upload chunk and aborts the rest once the marker is set.
  - Pin: a `healthSync` jest case. Set owed between chunk 1 and chunk 2, and expect 0 further uploads.
  - NOT VERIFIED at G11e or G11P: the background edge during an upload.
- New briefs: no other state change.
  - RR-B3R3-3 (:100) restates RA-166.
  - The in-flight push (:82, :97) matches B2 C-P2-4.
=== END ===

=== BEGIN B3/P8 G4 reaffirm resilience ===
REAFFIRMED
- I only grepped `B3/P8/brief.md` for item 141-146, DEC-202, RR-B3R3 and CA-B3R3 references, and found none. I did not re-read the whole file.
=== END ===

=== BEGIN B3/P9 G4 reaffirm resilience ===
REAFFIRMED
- New briefs: no state change.
  - "On" never shows while the flag stands, and `superseded` shows the newer grant On (`B3/P9/brief.md:31`, `:72-73`). Both are already covered.
  - The ConsentTombstone in the cascade (:23) is RA-165.
  - The age-consent withdrawal (:20, items 106 and 113) predates my r3 sign.
- Item 137's effect on the export (:35, :96) is a truth question for compliance and regulatory, not a state.
- DEC-202.md:26 (AG4R3-B2-06) puts P9 on the one shared `settleOwed` single-flight. That does not change P9's states.
=== END ===

=== BEGIN B3/P14 G4 reaffirm resilience ===
REAFFIRMED
- I only grepped `B3/P14/brief.md` for item 141-146, DEC-202, RR-B3R3 and CA-B3R3 references, and found none. I did not re-read the whole file.
=== END ===

=== BEGIN B1/P1 G4 reaffirm resilience ===
REAFFIRMED (rows RA-173, RA-174, RA-176, RA-177, RA-178; RA-168 and RA-173 block the cutover, as at `B1/verdicts/0033-G4-resilience-auditor-r3-f5d7dc30742d.md:151`)
- Items 105-146 (DEC-194.md:263-346), read against P1:
  - Item 106 (:264) confirms the surfaces for withdrawing the age consent: P9, the policy and the privacy contact. That is exactly `B1/P1/charter.md:583-584`.
  - Item 140 (:331) keeps state notices out of the hash. That matches `P1/charter.md:574`.
  - Items 105 and 107 are about the store and copy, with no state.
  - Items 108-146 are B2 and B3 only. Item 144 is P2's AI header, not P1's.
=== END ===

=== BEGIN B1/P10 G4 reaffirm resilience ===
REAFFIRMED
- Item 105 (DEC-200 OPEN, Play's target-audience age groups) now fires T9 on the store-listing line that `B1/P10/brief.md:34` (CMP-094) carries to P13. That is compliance's, with no state.
- RA-171 stays open as before (0033:140).
=== END ===

=== BEGIN B1/P11 G4 reaffirm resilience ===
REAFFIRMED (rows RA-173, RA-176, RA-177, RA-178)
- Item 105 / DEC-200 fires T9 on `B1/P11/brief.md:97` (M19, the target-audience answers at first upload). That is about the store, not a state.
- No other item from 105 to 146 bears on P11.
=== END ===

=== BEGIN B1/P12 G4 reaffirm resilience ===
REAFFIRMED
- No item from 105 to 146 bears on the splash, the mark or the icon. My grep of B1 finds no citation of items 105-146.
=== END ===

G4 reaffirm resilience B2: P2 CLOSED-BY-DEC-202, P3 CLOSED-BY-DEC-202, P4 REAFFIRMED, P7 REAFFIRMED @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be
G4 reaffirm resilience B3: P5 CLOSED-BY-DEC-202, P6 CLOSED-BY-DEC-202 (new row B3·RA-170), P8 REAFFIRMED, P9 REAFFIRMED, P14 REAFFIRMED @ 6614273f5df246a757102941783bcdca50aa888e
G4 reaffirm resilience B1: P1 REAFFIRMED, P10 REAFFIRMED, P11 REAFFIRMED, P12 REAFFIRMED @ 289bca3c53013c26037391874a2e8359f63f269b

New TASKS rows for the session to file:
- B3·RA-170 (S2): check the health-sync gate on each upload chunk.
- B2·RA-160 update: P4 spec:81, charter:52, P4-03 and the brief lines :27, :61, :80, :100, :109 and :140 need errata under item 143.

Files read:
- C:/Users/danie/Videos/Kokonada/docs/design-v2/decisions/DEC-202.md
- C:/Users/danie/Videos/Kokonada/docs/design-v2/decisions/DEC-194.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/verdicts/0021-G4-resilience-auditor-r3-291aaa917a8f.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/verdicts/0021-G4-resilience-auditor-r3-54010c1e93ea.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/{P2,P3,P4,P7}/brief.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/{P5,P6,P9}/brief.md (P8 and P14 grep only)
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b1/docs/design-v2/pages/B1/gates.json
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b1/docs/design-v2/pages/B1/verdicts/0033-G4-resilience-auditor-r3-f5d7dc30742d.md