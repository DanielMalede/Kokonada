**Bottom line:** five verdicts stand as they were and one changes. B2/P4 is now NEEDS CHANGE because of DEC-194 item 143. B2's other pages, all of B3 and all of B1 are REAFFIRMED for lab-only use. The merge-rule line stays BLOCK for B2 and B3, because the open registry HALTs still bind any build beyond the lab.

**HEAD SHAs:** I have no shell, so I read them from the branch ref files: B2 `5668932cab77b8dd30a613b1dd13c3ca8992e6be`, B3 `6614273f5df246a757102941783bcdca50aa888e`, B1 `289bca3c53013c26037391874a2e8359f63f269b`. I could not confirm the files on disk match those HEADs. Rewrite SHAs as you gave them: B2 `5b5472939e6ef15dd8540481f5327f1da88ad847`, B3 `95b8e69f823035fa9f4e1aa21799e524ba59ffd5`.

**Method:** I could not run a diff, so I read the rewritten briefs in place. The rewrite inserts the G1 r2 regulatory and resilience sections after my own section, which is unchanged. I judged only those two sections. I also read DEC-194 items 105–146 on main (`C:/Users/danie/Videos/Kokonada/docs/design-v2/decisions/DEC-194.md:263-346`) and DEC-200.

**Sources fetched today, 2026-11-29:**
- **Play User Data:** "Must require affirmative user action"; "Must not interpret navigation away from the disclosure (including tapping away or pressing the back or home button)"; "Must be granted by the user before your app can begin to collect or access the personal and sensitive user data."
- **Spotify Developer Policy, "Effective as of 15 May, 2025":**
  - I.1.2: "you agree to delete and no longer request or process any of that user's personal data".
  - III.13: "Do not analyze the Spotify Content or the Spotify Service for any purpose"; "building profiles of users".
- **Play target audience:** "this age group may be considered to include children in some locales"; "Any apps that include children in their target audience must comply with Google Play's Families Policy Requirements."
- **Garmin PDF:** not re-fetched. It is still UNVERIFIED, as recorded in round 3.

=== BEGIN B2/P2 G5 reaffirm compliance ===
**REAFFIRMED** @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be (lab-only; rows CA-B2R3-02 and -03 stand).
- **RA-155** (`docs/design-v2/pages/B2/P2/brief.md:315-326`) is my CA-B2R3-02, a band sized for each font scale. I agree; it adds nothing new.
- **RA-157** (`P2/brief.md:340-350`) narrows my round-3 "FK-B2-1 A COMPLIANT" line.
  - Item 141 (`DEC-194.md:335`) adds `availability==='ready'`.
  - The per-account gap remains: user B inherits user A's Live setting, so B's heart rate leaves the phone without B's choice. That would make `session.live.explain` and the Data safety answer untrue for B (Play: "Must describe the data being accessed or collected").
  - Today only the owner's account exists, so this is no ban or rejection risk now.
  - New condition: the interim wire must never ship in a build that reaches anyone but the owner. C-P2-3's PR deletes it, and RA-157's per-uid check is pinned before then.
- **Regulatory note on the charter** (`P2/brief.md:170`, charter lines 61 and 227 still say "only to choose music"). I agree: the M4 wording and the Data safety form must say the heart rate is stored and feeds the estimate (item 124).
- **P2-O2** (`P2/brief.md:208`, whether the note reaches the model provider abroad) belongs to the owner and the Data safety row. I did not re-fetch Play's service-provider exclusion from "sharing", so that point is UNVERIFIED here.
- **Item 144** (AG4R3-B2-02, where the AI header sits at font 2.0) is legal placement, not a store or provider rule. I have no objection.
=== END ===

=== BEGIN B2/P3 G5 reaffirm compliance ===
**REAFFIRMED** @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be (lab-only; HALT CMP-018 listed).
- **RA-158** (`P3/brief.md:150-161`, the outcome of More like this) is about states, not compliance. No objection.
- **P3-O1** (`P3/brief.md:92`): a play command sent to Spotify carries track URIs only. I know of no Spotify clause that bars it, and none is engaged here. It stays regulatory's open question.
- **CMP-018 stays HALT, BAN RISK** (III.13 re-fetched today).
  - The owner reaffirmed item 137 on 2026-11-29, but #322 is not merged.
  - NOT VERIFIED: whether #322 also purges the stored Spotify-derived MusicProfile fields. CA-B2R3-01 still asks for that purge.
=== END ===

=== BEGIN B2/P4 G5 reaffirm compliance ===
**NEEDS CHANGE** @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be. The lab build is not stopped, because the lab fixtures are synthetic.
- **Rule:**
  - Item 143 (`DEC-194.md:343`; scribe note `:352`): "from item 137 on, nobody sees `receipt.basis.favorites` or `receipt.kind.familiar`".
  - Spotify Policy III.13: showing a profile derived from Spotify is continued use of the analysis.
- **Defect:** all three sections of the rewritten brief still carry the owner-only interim that item 143 withdrew:
  - my own line at `docs/design-v2/pages/B2/P4/brief.md:27`;
  - regulatory at `:61` and `:79-81` (P4-M7);
  - resilience at `:140` and `:153-161` (RA-160's "owner only while the codes arrive").
  - My round-3 fix text for CA-B2R3-01 says the same and is also withdrawn.
- **Fix:**
  - The page renders neither key for anyone, even if the server still sends them. A client guard is pinned by a receiptModel row, and the owner's own fixture is included.
  - The charter, spec and brief cite items 137 and 143, and the written-permission branch stays struck.
  - At #322 the server emits neither code, and a backend ready-payload test pins that (RA-160).
- **TASKS:** amend the P4 alignment row from round 3 (CA-B2R3-01) to item 143.
=== END ===

=== BEGIN B2/P7 G5 reaffirm compliance ===
**REAFFIRMED** @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be (lab-only; rows CA-B2R3-04 and -05; CA-B2-09 open).
- **RA-161** (`P7/brief.md:166-170`, cleaning the Garmin model string) is compatible with "Garmin {model}", on one condition: the length cap must not drop a model the API supplied. "Garmin" alone is only for an empty or unknown model. The Garmin clause is UNVERIFIED today.
- **RB2-R2-P7-1** (`P7/brief.md:93`, no copy implies the number stays on the phone): I agree. It matches Play's "Must describe the data being accessed or collected".
- **RA-159** (Retry-After) is not a compliance matter.
=== END ===

G5 reaffirm compliance B2: NEEDS CHANGE (P4; item 143) @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be

The B2 HALT lists are unchanged:
- P2: CMP-086, CMP-008.
- P3: CMP-008, CMP-022, CMP-138, H-B2-1, CMP-018.
- P4: CMP-008, CMP-086, CMP-018.
- P7: CMP-086, CMP-008.

VERDICT: BLOCK @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be

=== BEGIN B3/P5 G5 reaffirm compliance ===
**REAFFIRMED** @ 6614273f5df246a757102941783bcdca50aa888e (lab-only; row CA-B3R3-03), with one new condition for any build beyond the lab.
- **RA-162** (`docs/design-v2/pages/B3/P5/brief.md:247-258`) and **RA-163** (`:261-267`).
  - **Problem:** after an Agree that got no answer, Back or Close records `declined` while a grant stands on the server.
  - **Rule:** that conflicts with Play User Data, fetched today: navigation away must not be interpreted as consent, and consent "Must be granted by the user before your app can begin to collect".
  - **Ruling:** item 145 (`DEC-194.md:345`) makes the fixes the owner's own.
  - **Consequence:** this is a store-policy risk only if shipped unfixed. The lab taps no Agree before M4 (item 114).
  - **New beyond-lab HALT condition on P5:** `shadow.backAfterAmbiguous` green, plus the X-3 throttled-proxy capture, before any build reaches anyone but the owner.
- **RA-165** (`:283-289`) is my CA-B3R3-03 (the tombstone's TTL, index and cascade). I agree.
- **RA-169** (`:291-296`): the renewal erase line is false in three of the four branches. I add a condition on OPS-588: the M4 wording must be true in every branch.
=== END ===

=== BEGIN B3/P6 G5 reaffirm compliance ===
**REAFFIRMED** @ 6614273f5df246a757102941783bcdca50aa888e (lab-only; row CA-B3R3-02), but CA-B3W2-05 is reopened.
- **RA-168** (`P6/brief.md:201-211`).
  - **Problem:** C-P6-5's filter misses the skips on Spotify sessions older than 29 days, which the trim has already stripped. That leaves the owner's personal data behind after a disconnect.
  - **Rule:** Spotify I.1.2, re-fetched today.
  - **Effect on my round 3:** my "CLOSED in the documents" was premature. The brief now carries the right fix, a `{userId, musicProvider:'spotify'}` filter, and item 145 rules it (T6, owner (b) at the code PR).
  - **Tracking:** it rides under the existing CMP-139 HALT; the charter still has to be amended at CH:183-188.
- **RA-166 and RA-167** (`:183-199`): item 146 ruled the precedence. It keeps the strap states truthful, and I agree.
- **Regulatory OPS-606** (Data safety for the history sync): I agree. It joins CA-B3R3-02.
=== END ===

=== BEGIN B3/P8 G5 reaffirm compliance ===
**REAFFIRMED** @ 6614273f5df246a757102941783bcdca50aa888e.
- The new sections add no external surface.
- The DTO note at `P8/brief.md:55` is a G14 row. The allowlist already drops the note.
=== END ===

=== BEGIN B3/P9 G5 reaffirm compliance ===
**REAFFIRMED** @ 6614273f5df246a757102941783bcdca50aa888e (lab-only; row CA-B3R3-01).
- `P9/brief.md:65` and `:96` (item 137 against the export and the confirm) match CA-B3R3-01. Item 143 does not change the export of a person's own stored data.
=== END ===

=== BEGIN B3/P14 G5 reaffirm compliance ===
**REAFFIRMED** @ 6614273f5df246a757102941783bcdca50aa888e.
- QA-P14-17 (`P14/brief.md:84`) pins my CA-B3W2-04 tile condition.
- RR-B3W1-19 (`:62`) is consistent with the store's developer-name field. No objection.
=== END ===

G5 reaffirm compliance B3: REAFFIRMED (lab-only) @ 6614273f5df246a757102941783bcdca50aa888e

The B3 HALT lists changed:
- **P5:** CMP-066, CMP-067, CMP-081, plus **new beyond-lab HALT condition RA-162/RA-163** (Play consent clause; no new CMP ID).
- **P6:** unchanged IDs (CMP-021, -023, -038, -046, -066, -067, -139). CMP-139 now also carries RA-168.
- **P8, P9, P14:** unchanged.

VERDICT: BLOCK @ 6614273f5df246a757102941783bcdca50aa888e

=== BEGIN B1/P1 G5 reaffirm compliance ===
**REAFFIRMED** @ 289bca3c53013c26037391874a2e8359f63f269b.
- **Item 105** (`DEC-194.md:263`) is now DEC-200, OPEN (`docs/design-v2/decisions/DEC-200.md:18-20`).
  - Play, fetched today: groups 13–15 and 16–17 "may be considered to include children in some locales", and apps that include children "must comply with Google Play's Families Policy Requirements".
  - The age step does not presume an answer: the 16+ gate is DEC-149, which is decided.
  - CMP-094 joins CMP-093 as a condition on the first upload. T9 fires on any store answer or copy that presumes DEC-200.
- **Items 106 and 113:** the age step says "To withdraw, see the privacy policy." (`docs/design-v2/pages/B1/P1/spec.md:427`). That is consistent with item 106 (P9, the policy and the privacy contact).
- P1-E2 and P1-E3 remain open as rows.
=== END ===

=== BEGIN B1/P10 G5 reaffirm compliance ===
**REAFFIRMED** @ 289bca3c53013c26037391874a2e8359f63f269b.
- Items 115, 120 and 139 (`DEC-194.md:279,290,330`) lock `legal.aiDisclosure.short` (`P10/spec.md:142`) to the health-consent version. The page already holds it as a slot that is never re-typed, so this is neutral for compliance.
- Item 105 confirms the existing M6 child-appeal check.
=== END ===

=== BEGIN B1/P11 G5 reaffirm compliance ===
**REAFFIRMED** @ 289bca3c53013c26037391874a2e8359f63f269b.
- No item from 105 to 146 touches Google sign-in, the button or the exchange.
- The AI line (`P11/spec.md:175`) is locked as on P10.
- The store target-audience answers must also respect DEC-200 (`P11/brief.md:97`, M19).
- P11-D3 still binds any release build.
=== END ===

=== BEGIN B1/P12 G5 reaffirm compliance ===
**REAFFIRMED** @ 289bca3c53013c26037391874a2e8359f63f269b.
- No item from 105 to 146 bears on P12's surfaces (fonts, CMP-120).
=== END ===

G5 reaffirm compliance B1: REAFFIRMED @ 289bca3c53013c26037391874a2e8359f63f269b

The B1 HALT lists are unchanged (P1: CMP-008, -026, -081; P12: CMP-120; P11: CMP-026, -081, -099; P10: CMP-086). CMP-094 under DEC-200 is a condition on the first upload, not a new HALT.

VERDICT: APPROVE @ 289bca3c53013c26037391874a2e8359f63f269b

**TASKS rows owed** (the scribe assigns IDs):
1. **P2:** P4 to item 143. Neither key is rendered for anyone, with a client guard plus a fixture row for the owner. Fix the three brief sections and the CA-B2R3-01 fix text.
2. **P1:** RA-162 and RA-163 as a beyond-lab HALT condition on P5 (Play consent clause).
3. **P2:** reopen CA-B3W2-05 as RA-168. Amend the charter at CH:183-188.
4. **P2:** RA-157. The interim push demand never ships beyond the owner, and the per-uid check is pinned.
5. **P3:** note on OPS-588: the renewal line is true in every branch (RA-169).
6. **P3:** CMP-094 and DEC-200 join the first-upload conditions next to CMP-093.

**Files relied on:**
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/{P2,P3,P4,P7}/brief.md`, `gates.json`, `verdicts/0018-G5-compliance-auditor-r3-291aaa917a8f.md`
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/{P5,P6,P8,P9,P14}/brief.md`, `gates.json`
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b1/docs/design-v2/pages/B1/gates.json`, `verdicts/0021-…`, `verdicts/0030-…`, and the specs for P1, P10 and P11
- `C:/Users/danie/Videos/Kokonada/docs/design-v2/decisions/DEC-194.md`, `DEC-200.md`

Sources:
- [Google Play User Data](https://support.google.com/googleplay/android-developer/answer/10144311)
- [Spotify Developer Policy](https://developer.spotify.com/policy)
- [Google Play target audience](https://support.google.com/googleplay/android-developer/answer/9867159)