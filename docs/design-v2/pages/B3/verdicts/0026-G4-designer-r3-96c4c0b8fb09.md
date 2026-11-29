Re-affirmation of the delta only, not a review round. Two pages fail: B2/P4, because item 143 contradicts the spec, and B3/P5, because RA-169 shows a claim in the spec is false. The other seven pages are re-affirmed.

How I checked: I have no shell, so I did not run `git diff`. I took your diff stat as given (only brief.md changed per page) and read each rewritten brief.md at the HEADs you named. I checked every new or changed MUST, MUST NOT, state row and finding against the unchanged spec.md, and against DEC-202 and DEC-194 in each worktree. Items 155 and 156 are in the private record only, so I worked from your summary of them.

=== BEGIN B2/P2 G4 reaffirm designer ===
SHIP (re-affirmed).
- **What the rewrite adds that bears on the spec:**
  - The P2 brief lists RA-153 to RA-157 under "New in round 3" (docs/design-v2/pages/B2/P2/brief.md:296-350).
  - P2-M1 says the AI line is pinned above the scroll region (brief.md:173).
  - P2-M10 says Live is off by default (brief.md:196).
- **RA-153, RA-154, RA-155:** already errata to this spec under DEC-202 (docs/design-v2/decisions/DEC-202.md:30), with F-R3-1 A at DEC-202.md:20.
  - So SP:32, :61-71 and :79 (`well.height` 56, H_free, "geometry: fork F-R3-1") are read under F-R3-1 A: the band is measured at each font scale and D stays fixed.
  - SP:123 is read as "until `settleOwed()` resolves clear on any of the four confirmations".
  - That is my own fork as ruled. I endorse it.
- **RA-156 (CH:222-223, :276) and RA-157 (CH:184, :195, :430):** these are charter mechanism (when `oneShot()` can be reached and how old a sample may be, and the interim push demand).
  - They add no new visual state. A Health Connect-only person who reaches heart mode gets the same heart-mode composition (SP:79).
  - "No value" already lands on `session.failure.noHeartRate` (SP:119, :192; P2-09 at SP:269).
  - Item 155 (per-account interim Live) is the same mechanism, in L1, with nothing on screen.
- **Item 156:** confirms SP:30 and SP:44: the AI line is pinned at every scale.
  - The labels disagree. DEC-202.md:34 calls the architect's scroll-with-the-block proposal "option A" of AG4R3-B2-02, while you call the pinned placement "option A". The records PR should quote the owner's words so the ruling reads "pinned at every font scale", not an option letter.
  - G7 and G11e must measure the scroll viewport left over with HE, at font 2.0, 320 dp and heart mode (pinned header + pinned Well with the grown explain band + strip), in P2-14 and P2-32.
- **Copy:** P2-M10 and the MUST NOT on "Live off stops all processing" find no conflicting copy in the spec.
=== END ===

=== BEGIN B2/P3 G4 reaffirm designer ===
SHIP (re-affirmed).
- **What is new:** RA-158 (docs/design-v2/pages/B2/P3/brief.md:150-161). P3's "More like this" has no outcome state. SP:75 shows only the idle end-of-set row.
- **Status:** DEC-202 adopts RA-158 as an erratum (DEC-202.md:30). I endorse it and read it under the house grammar:
  - **In flight:** `playing.more` is latched busy, with ProgressText after 400 ms and no spinner (QA-009).
  - **Failed:** the closed-code failure line replaces nothing else, and `playing.more` is offered again. The failure line reuses P2's `session.failure.offline`, `.generic` and `.timeout` keys, not new ones, so the G12 copy check runs against the existing keyed list.
  - **Served:** the new set.
  - P3-09 captures in flight and failed in both faces at 1.0 and 2.0.
- **Other changes:** the CMP-018 HALT moves to BAN RISK (brief.md:60). P3 draws neither of the two item-143 keys, so the spec is untouched. The pinned now-playing row (CA-B2-19) is already at SP:83.
=== END ===

=== BEGIN B2/P4 G4 reaffirm designer ===
REVISE (P0: CMP-018, DEC-194 item 143).

**Why:** item 143 (DEC-194.md:352; DEC-202.md:22) says that from item 137 on nobody sees `receipt.basis.favorites` or `receipt.kind.familiar`, the owner included. Until OPS-587's PR merges, the server can still send both codes in the owner's sets, and that is a recorded gap. These spec lines still say "owner only":
- docs/design-v2/pages/B2/P4/spec.md:81 (the state row)
- spec.md:107 (`.familiar` "through the adapter's owner-only fact")
- spec.md:119 (`favorites` to the owner, with a written-permission branch)
- spec.md:137 (capture P4-03 "favorites")

The charter says the same at charter.md:52-53. DEC-202's erratum (AG4R3-B2-03) names only SP:107, SP:119 and CH:53, so SP:81, SP:137 and CH:52 are left out.

The brief has the same staleness: brief.md:27, :61, :80 and :100/:109 still say "owner only until OPS-587". It was written at 291aaa9, before item 143.

**What the spec must say.** This is a DEC- errata record under DEC-142, like DEC-202; the spec file itself is not edited.
1. **SP:81, the state row:** "a `basis:'favorites'` or `kind:'familiar'` code arrives (item 143; the server-side gap until OPS-587's PR). For every account, the owner's included:
   - the basis line and the kind line are omitted, exactly as an unknown code is (SP:85);
   - no Why and no brightness;
   - the rest of the receipt renders by its own rules;
   - when 'Where it came from' has no line left, its heading `receipt.section.basis` is absent too, so no heading sits over an empty section."
2. **receiptModel:** it treats both codes as not drawable at the client and fails closed. This is the only thing that makes "nobody sees" true on screen before OPS-587 merges, and it is added to the receiptModel test that a no-provider set carries neither code (DEC-202.md:22). The architect co-signs the mechanism at charter :52-53.
3. **SP:107:** the N row is `receipt.kind.discovery` only. `.familiar` is struck from the keyed list, with no EN or HE written, and the "adapter's owner-only fact" clause is struck (RA-160).
4. **SP:119:** the R row is `receipt.basis.mood|heart`. `favorites` is struck, and so is the written-permission branch (DEC-202.md:22). T9 on DEC-039 still fires (DEC-202.md:35).
5. **SP:128, "Never drawn":** add "`receipt.basis.favorites` and `receipt.kind.familiar`, for anyone (item 143)".
6. **SP:8, HALTs:** add "CMP-018: HALT, BAN RISK until OPS-587's PR" (brief.md:44).
7. **SP:137, P4-03 becomes:** "favorites/familiar codes, on the owner's fixture and on a non-owner fixture:
   - neither key drawn;
   - the basis section without them, and its heading absent when it is empty;
   - an a11y dump with no node for either;
   - both faces, at 1.0 and 2.0."

   It is never run on the owner's fixture alone (the false-green trap at brief.md:179).

**Do I endorse it:** yes. It is the owner's ruling. It removes a surface rather than adding one, and the receipt's ONE JOB still holds, because the receipt still says honestly what it can prove and leaves out what it cannot.

**Rest of the P4 delta:** nothing else changes the spec. RA-160's SP:107 wording is folded into point 3. Display-rule rows, aims words, the Garmin fence and the HC link already match brief.md:14-27 and :63-90.
=== END ===

=== BEGIN B2/P7 G4 reaffirm designer ===
SHIP (re-affirmed).
- **RA-159** (docs/design-v2/pages/B2/P7/brief.md:157-164): a bounded `Retry-After` parser (at most 300 s; invalid or absent falls back to the default backoff).
  - This is a mechanism row, not a DEC-202 erratum. It leaves the visual rule at SP:72 unchanged: the retry stays hidden with no countdown until the wait passes, then returns in one frame.
  - It removes the "hidden for a day" dead end. I endorse it.
- **RA-161** (brief.md:166-170): the Garmin model string is sanitised and capped at P6's device-name cap.
  - Design reading of SP:34 and P7-06 (SP:106): the listing "Garmin {model}" is never truncated. When it does not fit beside the heading at 2.0 or 320 dp, it wraps directly beneath the heading, which compliance MUST 3 allows ("directly beneath or beside", brief.md:15-16).
  - P7-06 captures the capped model at 2.0 and 320 dp in both faces.
  - This is P2 polish, not blocking.
- **New MUST NOT** (brief.md:93: no copy implies the number stays on the phone): no spec copy says that, so it holds.
=== END ===

G4 reaffirm designer B2: REVISE @ 43a10c15ad0452e9ddaec257a592daf0ea9d8e71 (P2, P3, P7 re-affirmed; P4 REVISE pending the item-143 errata record above)

=== BEGIN B3/P5 G4 reaffirm designer ===
REVISE (P0: A7 / REG-217, statement truth; RA-169).

**Why:** RA-169 (docs/design-v2/pages/B3/P5/brief.md:291-296) shows that a claim the spec itself makes is false.
- docs/design-v2/pages/B3/P5/spec.md:260 gives `consent.error.submit.renew` the intent "True whether or not the grant was recorded", and says Don't agree now "also erases the readings and the personal baseline".
- spec.md:199 (`declining` at renewal) repeats "erased, as the notice said beforehand".
- Under CH:379-381, the branches `notRecorded`, `alreadyWithdrawn` and `superseded` write and purge nothing. So the line is false in three of the four branches.

**What the erratum must say (DEC- errata under DEC-142):**
- Strike "True whether or not the grant was recorded" at SP:260, and the unconditional "are erased" at SP:199.
- The key's intent becomes "pending OPS-588 (owner, M4)".
- The notice's place (above Decline + Try again, never above Agree, not hashed), its 150 · 11/12 budget and capture P5-05 stay as they are.

**A design fact the owner should have for OPS-588:** the notice renders before the Decline, so the client cannot know the branch at that moment. A line that changes by branch is therefore not buildable. The true options are:
- the server erases the earlier-period readings on a renewal Decline in every branch;
- or wording that is true in all four branches.

Which one is the owner's call; I recommend neither.

**Rest of the P5 delta:**
- RA-162 and RA-163 are adopted by DEC-202 (DEC-202.md:27-28, owner item 145). I endorse SP:198's Back column reading the `declining` path after an unanswered Agree: the modal leaves at once (CMP-111) and no new visual is added.
- RA-164 and RA-165 are backend only.
=== END ===

=== BEGIN B3/P6 G4 reaffirm designer ===
SHIP (re-affirmed).
- **RA-166:** adopted by DEC-202 (DEC-202.md:30, owner item 146). The precedence is lost > refused > connected, and refused shows the connected row plus its own notice. That is the erratum to SP:111 and :185.
- **RA-167** (docs/design-v2/pages/B3/P6/brief.md:195-199; QA-P6-10 at brief.md:162): it needs no new visual. The window from foreground to the first reading enters the existing `connecting` row (spec.md:108, `connect.status.connecting` at :177), held until the first reading or the limit, never a stale "Last signal" or a flash of `strap.lost`.
  - I endorse this as a state-entry reading. P6-13 adds the foreground-return case.
  - P2, not blocking.
- **RA-168:** backend only.
=== END ===

=== BEGIN B3/P8 G4 reaffirm designer ===
SHIP (re-affirmed). The rewritten brief adds no finding (docs/design-v2/pages/B3/P8/brief.md:82-85). Its MUSTs (brief.md:9-13, :40-46) are the ones the spec already carries. The round-3 delta is the SHARED BASE banner signal only.
=== END ===

=== BEGIN B3/P9 G4 reaffirm designer ===
SHIP (re-affirmed). QA-P9-04 (docs/design-v2/pages/B3/P9/brief.md:111) is already in the spec:
- `superseded` clears the flag, the re-read shows granted, and the row reads On (spec.md:36, P9-24 at :187).
- A re-read that fails falls into the spec's existing `unknown` + Try again state (spec.md:36), never On.

There is no new state and no copy change.
=== END ===

=== BEGIN B3/P14 G4 reaffirm designer ===
SHIP (re-affirmed). QA-P14-17 (docs/design-v2/pages/B3/P14/brief.md:84: `about.garmin.tm` beyond the lab only with the official tile) is already at spec.md:22. The locked trademark form and its isolates match spec.md:54 and :86. No new finding.
=== END ===

G4 reaffirm designer B3: REVISE @ 96c4c0b8fb09d943762ed895f65a530b3af814cb (P6, P8, P9, P14 re-affirmed; P5 REVISE pending the RA-169 errata record above)

Files cited:
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P4/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P4/charter.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P4/brief.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/decisions/DEC-202.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/decisions/DEC-194.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P5/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P5/brief.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P6/brief.md