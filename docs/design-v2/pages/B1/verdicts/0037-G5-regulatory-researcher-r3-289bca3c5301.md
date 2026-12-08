G5 staleness re-affirmation for B1, B2 and B3. I read files only and ran no git commands. I took each HEAD from the worktree's loose ref: B2 `design/v2-b2` = 5668932cab77b8dd30a613b1dd13c3ca8992e6be, B3 `design/v2-b3` = 6614273f5df246a757102941783bcdca50aa888e, B1 `design/v2-b1` = 289bca3c53013c26037391874a2e8359f63f269b. I fetched no statute this pass, so every source keeps the status it had in 0019 and 0031. I prepare the file and the owner decides. BRIEFED is not APPROVE.

**What changed in brief.md.** At 5b54729 (B2) and 95b8e69 (B3), each page's brief.md was rebuilt from three agents' round-2 G1 sections: compliance, mine and resilience. My own section matches my 0016/0019 G1 text word for word. The delta that matters is the other two sections, and the resilience findings above all. DEC-194 items 141–146 also post-date my G5 r3, and several of them answer or change points in it. I applied them, because a briefing against superseded rulings would be wrong.

=== BEGIN B2/P2 G5 reaffirm regulatory ===
CHANGED. The briefing stays BRIEFED. Nothing blocks the lab build.
1. **RR-B2R3-1 is answered by item 141** (`docs/design-v2/decisions/DEC-194.md:335`, option a).
   - L1's interim send condition is v1's Live preference ∧ foreground ∧ `availability==='ready'`.
   - If the composition root cannot read availability, the question goes back to the owner before L1 merges.
   - It is closed as an owner question. It stays as a condition on L1.
2. **New, from the rewritten brief: RA-157** (`.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P2/brief.md:340-350`).
   - v1's Live preference is not stored per account.
   - On a shared phone, account B inherits A's Live on, so B's heart rate leaves the phone without B's own choice.
   - Item 141 covers availability, not this.
   - My reading for the owner: item 124's "only while Live is on" reads as the person's own Live choice. The per-uid variant RA-157 proposes would conform, and would be mechanism only.
   - If L1 ships without it, a second account's heart rate is sent outside A12. That makes it the owner's question (see Q1).
   - Before the cutover it reaches only accounts signed in on the owner's phone.
3. **RA-156** (`P2/brief.md:328-338`).
   - A heart press can send an hours-old Health Connect sample. The press trigger is inside A12, so this is not a send-rule exposure.
   - It is a truth and accuracy point (A7; Art. 5(1)(d) at EU grade).
   - P2-M4 should read: "carries `oneShot()`'s value only if within the age limit; otherwise no number." This is a row, not lab-blocking.
4. **Item 144 sends AG4R3-B2-02 back to me at G5.** The question is whether the AI line may stop being pinned and scroll at font 2.0.
   - At this HEAD the charter still says "Pinned above the scroll region (DEC-140)" (`P2/charter.md:250`), and so does the spec (`P2/spec.md:30`, "Header, pinned").
   - Branch map:
     - (i) **Pinned.** The line stays visible for the whole exposure. P2 is where the estimate runs continuously while Live is on. This meets any reading of AI Act Art. 50(3) and (5).
     - (ii) **First frame, then it scrolls.** This meets Art. 50(5)'s "at the latest at the time of the first interaction or exposure" read literally. I am quoting that from the Commission page retrieved on 2026-11-24, not re-fetched; the OJ text is U2.
   - What would settle it is the Art. 50 Guidelines (U1, UNRETRIEVED), which may say whether visibility must continue. Israel has no AI-specific disclosure statute in force. The PPA's AI guidance is a draft and UNRETRIEVED (U3). Consumer Protection Law s.2 is not engaged by a line sitting at the top of the scroll (REPRODUCTION).
   - The EU is build grade only (item 49).
   - The strongest case for (ii) is the literal timing words. What it must overcome: the unread Guidelines, the continuous operation on this page, and P10's pinned line (`B1/P10/spec.md:19`), so two pages would treat the line differently.
   - This is the owner's call (Q2).
5. **Stale in my §0.6.**
   - Items 108–146 are now on main (#317 and #324; main 40526c8), so T9 on those items is closed.
   - DEC-087 is partly ruled by item 147. Item 147 is only in the private record, so T9 still fires until it is recorded (#325).
   - P2-M6's `T_timeout` against item 147's 60 s withdrawal deadline: I did not verify whether they are the same value.
=== END ===

=== BEGIN B2/P3 G5 reaffirm regulatory ===
REAFFIRMED, with one condition from the rewritten brief.
- RA-158 (`.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P3/brief.md:150-161`) draws More-like-this commit failures on P3.
- An owed-withdrawal failure shown there uses the same closed codes as P2-M6 (`session.failure.offline` or `.generic`). It never names consent and never nudges (items 112 and 119; DEC-201 RA-111; REG-041).
- Compliance moved CMP-018 to HALT (`P3/brief.md:60`). That agrees with RR-B2R3-2 and item 137.
=== END ===

=== BEGIN B2/P4 G5 reaffirm regulatory ===
CHANGED. The briefing stays BRIEFED, but one rule now touches the lab.
1. **Item 143 corrects item 137** (`DEC-194.md:343`; scribe's note `:352`).
   - From item 137 on, nobody sees `receipt.basis.favorites` or `receipt.kind.familiar`, the owner included.
   - The server stops emitting them at OPS-587's code PR (#322). Until then this is an open, recorded gap, and the §III.13 risk is not accepted.
   - Superseded text: my P4 lines (`.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P4/brief.md:61`, `:79-81`, `:100`, `:109`, "owner only until the PR"), compliance's MUST NOT (`P4/brief.md:27`) and RA-160's state row (`P4/brief.md:140`).
   - Private items 152 to 154: 152 reversed item 137, then 153 and 154 restored it, and #322 is back in review. Items 137 and 143 therefore stand. Anything that presumes items 152–154 fires T9 until they are recorded.
   - **Lab bearing (blocking under my round-2 definition):** the render rule of the N key `receipt.kind.familiar` and the R key `receipt.basis.favorites` becomes "never". The receipt model and the lab fixture draw neither, for any account. RA-160's fix and pin carry it.
2. **RA-56** names me (`P4/brief.md:164`, `:182`): `tempoBand` on a heart-shaped set.
   - P4-M6 already holds: coarse codes only, and no tempo next to heart wording (REG-227).
   - Showing a band to the person themselves discloses it to no one else (PPL s.13, REPRODUCTION).
   - I did not verify that the spec keeps the band apart from the readings line.
   - Separately, I did not verify that the `tempoBand` now kept in the server log (#319) counts as health-derived data. That is the security-auditor's under T1.
=== END ===

=== BEGIN B2/P7 G5 reaffirm regulatory ===
REAFFIRMED.
- Compliance's "never sent to show it" (`.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P7/brief.md:7`) is accurate under items 109 and 116. It is brief wording, and my MUST NOT stands: no P7 copy may imply that the number stays on the phone.
- RA-159 (Retry-After) and RA-161 (sanitising the Garmin model) have no regulatory bearing.
=== END ===

G5 reaffirm regulatory B2: BRIEFED (P3 and P7 REAFFIRMED; P2 and P4 CHANGED; P4 carries one lab-affecting render rule from items 137/143) @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be

=== BEGIN B3/P5 G5 reaffirm regulatory ===
CHANGED. The briefing stays BRIEFED. Nothing blocks the lab build.
1. **RA-162 (S0) and RA-163** (`.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P5/brief.md:247-267`) are the owner's own rulings.
   - Item 145 (`DEC-194.md:345`) ruled them. Item 151 (private) confirmed RA-163 as written: an app-typed 4xx/5xx counts as a received answer.
   - They join A13. Back or Close after an unanswered Agree takes the declining path.
   - This changes the consent state machine, but on fakes and as ruled, so it is not a finding of mine. The build implements it exactly.
2. **RA-169** (`P5/brief.md:291-296`).
   - `consent.error.submit.renew` is false in three of the four confirmation branches. A7; s.2 (REPRODUCTION); Art. 7(3) at EU grade.
   - **Row:** extend `OPS-588` (owner, M4) beside my "readings" definition residual.
3. **RA-165** (`P5/brief.md:283-289`) proposes a TTL of at least 2 × the server request timeout.
   - The floor is consistent with RR-B3R3 FK-B3-2.
   - The value stays the owner's in OPS-603's PR (T5, owner (b)). The unique index is also T5.
   - Whether the server request timeout equals item 147's 15 s: not verified.
4. **Hashing and T9.**
   - Compliance's "no state notice hashed" (`P5/brief.md:34`) matches item 140.
   - The what-changed block (RR-B3R3-2, `OPS-608`) stays the owner's.
   - §0.6's "items 108–140 only on #317" is stale: they are on main now.
=== END ===

=== BEGIN B3/P6 G5 reaffirm regulatory ===
CHANGED. The briefing stays BRIEFED. Nothing blocks the lab build.
- **RA-166** (`.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P6/brief.md:183-193`) is my RR-B3R3-3 mechanism.
  - Item 146 makes it part of item 138 (owner).
  - The strings stay `OPS-602`, M4.
- **RA-168** (`P6/brief.md:201-211`) is ruled by item 145. It is T6 and needs the owner's (b) at its code PR.
  - P6-M4's Spotify disconnect confirm ("the skips go too") is true only once C-P6-5 also erases skips on sessions the 29-day trim already stripped.
  - That is a G12F truth check (A7; s.2).
- RA-167 has no regulatory bearing.
=== END ===

=== BEGIN B3/P8 G5 reaffirm regulatory ===
REAFFIRMED. The compliance and resilience sections (`.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P8/brief.md:1-34`; QA P8 OK) add nothing with regulatory bearing.
=== END ===

=== BEGIN B3/P9 G5 reaffirm regulatory ===
REAFFIRMED, with one point not verified.
- QA-P9-05 (`.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P9/brief.md:115`): at logout with an owed flag, a typed 503 gives `blocked`.
  - If "blocked" only means the flag is kept, it matches P5-M4 and items 119 and 146.
  - If it means logout itself is prevented, a person cannot leave their account during a server outage. That would be a new owner question.
  - The session should read the charter row before G7.
- Item 150 (private: an end is never undone, and the outcome is read from the server, as an M4 condition) supports P9-M5 and P9-M6.
- Compliance's CA-B3R3-03 (the tombstone in the cascade) is A14.
=== END ===

=== BEGIN B3/P14 G5 reaffirm regulatory ===
REAFFIRMED (`.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P14/brief.md:1-40`; QA P14 OK). Nothing new has regulatory bearing.
=== END ===

G5 reaffirm regulatory B3: BRIEFED (P8, P9 and P14 REAFFIRMED; P5 and P6 CHANGED, none lab-blocking) @ 6614273f5df246a757102941783bcdca50aa888e

=== BEGIN B1/P1 G5 reaffirm regulatory ===
CHANGED. The briefing stays BRIEFED. Nothing blocks the lab build. My G5 r3 (verdicts/0031) used DEC-194 items up to 101.
1. **Item 107** (`DEC-194.md:265`).
   - 0031:10's "Israel is the only market of policy v1 (items 26, 27)" must read: item 27 is the owner's own statement of fact, unverified.
   - If it is wrong, the EU, UK and US lines return. In particular, the HBNR's citizenship-or-residence test and GDPR Art. 3(2) for a tester located in the EU.
2. **Item 106** (`:264`): the age consent's withdrawal is offered on P9, in the privacy policy and at the privacy contact.
   - REG-P1-G5R3-8's "To withdraw your agreement, see the privacy policy" is true but names one surface of three. That is an M4 wording point, the owner's (c).
   - G12F checks that P9's row (item 113) exists at the cutover head.
3. **Item 148** (private): `on` holds the day the person passed the gate, on the trusted clock, with a pin that it is never derived from the birth input.
   - `.claude/worktrees/v2-b1/docs/design-v2/pages/B1/P1/spec.md:173` and `:451` store `{over16, on}` without defining `on`.
   - My age.notice draft ("only yes or no and today's date") is true only under item 148.
   - Row. T9 fires until item 148 is recorded (#325).
4. **Item 149** (private) accepts the forward clock window of `yearBounds()` (`P1/spec.md:233`). That answers RR320-6. T9 until recorded.
5. **Item 150** (private): a Keychain clear failure must never undo a session end. This is an M4 condition.
   - It bears on the session record that holds the age pass (`P1/spec.md:451`, `:579`).
6. **Item 105:** DEC-200 (Play target-audience groups) is OPEN. No B1 copy or config may presume its answer (T9).
7. **Item 140** rules only the health-consent hash.
   - `shell.notice.signInIncomplete` stays outside the age-consent hash only on item 83's three-text reading, as carried at 0031:69.
=== END ===

=== BEGIN B1/P10 G5 reaffirm regulatory ===
REAFFIRMED.
- The AI line is pinned and present in step 1's first frame (`.claude/worktrees/v2-b1/docs/design-v2/pages/B1/P10/spec.md:15-19`). Item 144's P2 question does not reach P10. If the owner rules that first frame is enough on P2, P10's pinned line stays the stricter treatment.
- The inert lab consent place (`P10/spec.md:59-61`) is consistent with item 114.
- Item 108 (server processing without consent) is a pre-cutover backend condition that P10's copy depends on. It changes nothing in this spec.
=== END ===

=== BEGIN B1/P11 G5 reaffirm regulatory ===
CHANGED, minor. The briefing stays BRIEFED.
- **Item 147** (private) makes the 15 s request deadline, the 60 s hold and the 900 s ceiling the owner's own DEC-087 values.
  - `.claude/worktrees/v2-b1/docs/design-v2/pages/B1/P11/spec.md:163` ("a new DEC-087 value for the orchestrator to record") should cite item 147 once it is recorded. T9 until then.
- REG-P11-G5R3-3 ("Try again later.") stands.
- Item 150 (session end, M4) and item 107 (market) apply as on P1.
=== END ===

=== BEGIN B1/P12 G5 reaffirm regulatory ===
REAFFIRMED. Nothing in items 105–154 bears on the splash, the mark or the icon.
=== END ===

G5 reaffirm regulatory B1: BRIEFED (P10 and P12 REAFFIRMED; P1 and P11 CHANGED, none lab-blocking) @ 289bca3c53013c26037391874a2e8359f63f269b

**Rows to file (the scribe takes the IDs)**
- NEW:
  - RA-157's per-uid gap as a condition on L1;
  - P2-M4's age-bounded value (RA-156);
  - B1 P1 spec: define `on` under item 148.
- EXTEND:
  - `OPS-588` with RA-169;
  - `OPS-603` with RA-165's floor proposal;
  - RA-160 and UI-351 with item 143's "never";
  - REG-P1-G5R3-8 with item 106's three surfaces;
  - P11/spec.md:163 cites item 147.

**Questions for the owner (only what no ruling answers; I recommend nothing)**
1. RA-157: in the interim, before C-P2-3, does "while Live is on" mean the signed-in person's own Live choice? If the per-account variant cannot be built in L1, do you accept that a second account on the same phone sends heart rate under the first account's Live choice until C-P2-3?
2. Item 144 / AG4R3-B2-02: at font 2.0 on P2, must the AI line stay pinned, or is it enough that it appears in the first frame at the top of the scroll and is never clipped? The branch map is in B2/P2 item 4.

בעברית:
1. ‏RA-157: בתקופת הביניים עד C-P2-3, האם "כש־Live דולק" פירושו הבחירה של האדם המחובר עצמו? אם אי אפשר לבנות ב־L1 גרסה לפי חשבון, האם אתה מקבל שחשבון שני באותו טלפון שולח דופק לפי בחירת ה־Live של החשבון הראשון, עד C-P2-3?
2. פריט 144, ‏AG4R3-B2-02: בגודל גופן 2.0 במסך P2, האם שורת ה־AI חייבת להישאר נעוצה למעלה? או שמספיק שהיא מופיעה במסך הראשון, בראש הגלילה, ולא נחתכת? מפת ההסתעפויות נמצאת בסעיף B2/P2, נקודה 4.

**Unretrieved (unchanged, and still what would settle Q2)**
- U1: the Art. 50 Guidelines PDF. Route: open it in a browser.
- U2: the OJ text of Reg. 2024/1689. Route: EUR-Lex.
- U3: the PPA's draft AI guidance.

**What I am not saying**
- That any page is compliant.
- That "first frame" is or is not enough.
- That the interim is lawful.
- That a tempo band is or is not health data.
- That items 147–154 bind before they are recorded in the repo.

**Files read**
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/{P2,P3,P4,P7}/brief.md`, `B2/gates.json`, `B2/verdicts/0016`, `0019`
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/{P5,P6,P8,P9,P14}/brief.md`, `B3/verdicts/0019`
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b1/docs/design-v2/pages/B1/gates.json`, `B1/verdicts/0022`, `0031`, `B1/P1/spec.md`, `B1/P10/spec.md`, `B1/P11/spec.md`
- `C:/Users/danie/Videos/Kokonada/docs/design-v2/decisions/DEC-194.md:255-354`
- `C:/Users/danie/Videos/Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md:326-351`

VERDICT: BRIEFED @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be (B2) · BRIEFED @ 6614273f5df246a757102941783bcdca50aa888e (B3) · BRIEFED @ 289bca3c53013c26037391874a2e8359f63f269b (B1)