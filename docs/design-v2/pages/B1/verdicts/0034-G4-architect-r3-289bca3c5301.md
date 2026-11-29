G4 staleness re-affirmation, architect. Delta only. I re-read the changed inputs, not the whole specs. Every line stands: B2 4/4, B3 5/5 and B1 4/4 are REAFFIRMED. Some brief lines are out of date against later rulings; those carry binding readings below and do not change a verdict.

What I could not check: I have no shell. Each HEAD below is the loose ref file of the worktree's branch, which its `.git/worktrees/<name>/HEAD` points at. I did not confirm that any tree is clean. DEC-202 and DEC-194 were read in the v2-b2 and v2-b1 worktrees, where main 40526c8 is merged in.

=== BEGIN B2/P2 G4 reaffirm architect ===
REAFFIRMED. Input: `docs/design-v2/pages/B2/P2/brief.md` (rewritten at 5b54729) against my r3 co-sign `verdicts/0020-G4-architect-r3-291aaa917a8f.md:13-79`.
- **RA-155** (brief:315-326) asks for the same thing as my AG4R3-B2-01: a band at each font scale, reserved in every Well mode. DEC-202 records it (`DEC-202.md:20`, errata :30).
  - Binding reading 1: the band is measured with the platform's real scaled metrics, never the 1.0 line height × s. The brief's "line budget × ui.meta line height" (brief:322) yields to `DEC-202.md:20`.
  - Binding reading 2: H_free uses only the font-1.0 band, so D never changes with font scale.
  - The `wellHeight()` test (brief:523-541) may take the measured band as an input; its header allows the argument shape to change.
- **P2-M1, "pinned above the scroll region"** (brief:173), leans against my AG4R3-B2-02 option A. That fork is now the owner's at G5 (item 144, `DEC-194.md:344`; `DEC-202.md:34`). My SIGN never depended on option A: options B and C stay buildable, so feasibility holds whichever way G5 rules.
- **RA-157** (brief:340-350): `DEC-202.md:21` already writes item 141's `ready` into the interim.
  - The brief's "when the playback adapter exposes it" (brief:347) would let the interim run without `ready`. Binding reading: if the composition root cannot read availability, L1 stops and the question goes back to the owner (item 141, `DEC-194.md:335`).
  - The per-uid and single-writer conditions are build notes, not rulings (`DEC-202.md:36`). They only reduce sends, so L1 stays feasible.
- **RA-153 and RA-154** (brief:296-313) are adopted (`DEC-202.md:30`). RA-154's "clears on `settleOwed()` resolving `clear`" is my AG4R3-B2-06 A (`DEC-202.md:26`). The owed flag clearing does not make the grant current: after `superseded`, P2 renders by the fresh grant fact (AG4R3-B3-01).
- **RA-156** (brief:328-338) is not adopted by DEC-202; it is a TASKS row. The age bound on `oneShot()` can be built under either reading. The "obtainable once" reachability changes spec:79's heart-mode condition, so it needs a ruling before G7.
- No compliance or regulatory must or must-not contradicts a feasibility I signed. MUST 7's `openSpotifyStoreListingAlone()` sits behind `PlaybackPort.openStoreListing()`, as I signed it.
=== END ===

=== BEGIN B2/P3 G4 reaffirm architect ===
REAFFIRMED. Input: `docs/design-v2/pages/B2/P3/brief.md`.
- **RA-158** (brief:150-161; adopted, `DEC-202.md:30`) changes `PlaybackPort.moreLikeThis.request()` from void to an outcome, `started | failed{kind}`, delegated to SessionPort's commit and single-flight.
  - This is a port-contract change inside B2, and it can be built. SessionPort's commit must return its outcome instead of rendering only in P2's voice box.
  - It keeps E-P3-3, which I signed: More goes through SessionPort's commit path, so the owed gate applies.
- The rest of the brief (no listening events, `autoContinue` off, CMP-018 HALT) matches what I signed.
=== END ===

=== BEGIN B2/P4 G4 reaffirm architect ===
REAFFIRMED, with one binding reading. Input: `docs/design-v2/pages/B2/P4/brief.md`.
- **The problem:** the briefs still say the two receipt codes show "to the owner only until OPS-587". This appears at:
  - compliance brief:27;
  - regulatory brief:61, :79-81, :100 and :109;
  - resilience brief:140.
- **Why it is out of date:** item 143 overrules that, and my own AG4R3-B2-03 erratum said the same thing. From item 137 on, nobody sees `receipt.basis.favorites` or `receipt.kind.familiar`, the owner included (`DEC-194.md:343`, scribe note :352; `DEC-202.md:22`, "read under item 143 (UI-351)").
- **Binding reading:**
  - The client catalog carries neither key now, and the receiptModel drops both codes for every account.
  - The server stops emitting them at OPS-587's PR.
  - Pins: my no-provider receiptModel test, plus an owner-account set that carries both codes and draws neither.
  - This is a smaller build than "by construction", so feasibility holds.
- These brief lines should be corrected (a TASKS row for G5). They are not a feasibility block.
- **P4-M3, `watch` only for a real activity** (regulatory brief:71), is carried from round 2 (RB2-R2-P4-1). It is not new.
=== END ===

=== BEGIN B2/P7 G4 reaffirm architect ===
REAFFIRMED. Input: `docs/design-v2/pages/B2/P7/brief.md`.
- **RA-159** (brief:157-164) matches my AG4R3-B2-05 (`0020…md:134-138`): both forms are parsed, the value is clamped to one ceiling of at most 300 s, and it is not persisted. The brief's "invalid or absent gives the default backoff" (`null`, brief:205) is the default path in RA-114, the same as my "ignored".
- **RA-161** (brief:166-170) fits FK-B2-3 A, which I signed (`DEC-202.md:23`). Build note: `DEVICE_NAME_MAX` goes in a shared module, not imported from P6's slice.
- Compliance MUST 3-4 and P7-M11 (hidden in app builds until the device-model fact lands) match AG4R3-B2-04.
=== END ===

G4 reaffirm architect B2: REAFFIRMED @ 5668932cab77b8dd30a613b1dd13c3ca8992e6be

=== BEGIN B3/P5 G4 reaffirm architect ===
REAFFIRMED, with binding readings. Input: `docs/design-v2/pages/B3/P5/brief.md` (rewritten at 95b8e69).
- **QA-P5-01 and QA-P5-11** (brief:217, :227) say `superseded` leads straight to `ready` and `proceed`. That is the unconditional reading my AG4R3-B3-01 corrected, and DEC-202 adopts the correction (`DEC-202.md:30`). Binding reading: after `superseded`, the fresh GET decides, and a stale grant gives `consent_stale`.
- **RA-162** (brief:247-258; owner item 145): Back or Close after an unanswered Agree takes the `declining` path. This can be built.
  - Binding reading: `dismissAfterAmbiguous` uses the same per-uid single-flight as `ConsentPort.settleOwed()` (AG4R3-B2-06). There is never a second path for the compensating call.
- **RA-163** (brief:260-267; item 145) refines my AG4R3-B3-03. The lock's 503 must carry the app's typed code (`consent_busy`). An untyped 503 from the edge is ambiguous and is never read as "not recorded".
- **RA-164 and RA-165** (brief:269-289) match my lock and tombstone build notes, with a token-checked release and a unique `{userId, requestId}` index (T5).
  - Checked at this head: all 14 models with a `userId` path are already in `backend/app/services/privacy/erasure.js:65-99`. So `shadow.userDataCascade` goes red only on the new tombstone, not on old debt.
  - Blast radius: the new `config/server.js` request-timeout constant is in J4.
=== END ===

=== BEGIN B3/P6 G4 reaffirm architect ===
REAFFIRMED. Input: `docs/design-v2/pages/B3/P6/brief.md`.
- **RA-166 and RA-167** (brief:183-199; item 146) match the strap model I signed (AG4-B3-10 and -12). Binding reading: `strapRow`'s `live` input (brief:254-261) is the lane's push demand from its single writer, not the stored Live preference.
- **RA-168** (brief:201-211; item 145): filter on `{userId, musicProvider:'spotify'}` only. `purgeSpotifyData` exists (`backend/app/services/privacy/spotifyErasure.js:37`). This is T6, owner (b), at the code PR.
- The compliance and regulatory musts (Bluetooth link stopped in the background, lazy `whr_` mint, sends only under item 124) are what I signed.
=== END ===

=== BEGIN B3/P8 G4 reaffirm architect ===
REAFFIRMED. `docs/design-v2/pages/B3/P8/brief.md` has no new finding. Its allowlist and banner signal are the SHARED BASE delta I signed.
=== END ===

=== BEGIN B3/P9 G4 reaffirm architect ===
REAFFIRMED. Input: `docs/design-v2/pages/B3/P9/brief.md`.
- **QA-P9-04** (brief:111): a stale re-read after `superseded` shows `.stale`, never On (AG4R3-B3-01, P9-24 as I signed it).
- **QA-P9-05's `blocked`** (brief:115) is `settleOwed()`'s outcome, not a logout block. Logout proceeds and the marker stays (`docs/design-v2/pages/B3/P9/charter.md:195`).
=== END ===

=== BEGIN B3/P14 G4 reaffirm architect ===
REAFFIRMED. `docs/design-v2/pages/B3/P14/brief.md:84` QA-P14-17, the Garmin line gated on the tile, is consistent with P6.
=== END ===

G4 reaffirm architect B3: REAFFIRMED @ 6614273f5df246a757102941783bcdca50aa888e

=== BEGIN B1/P1 G4 reaffirm architect ===
REAFFIRMED. Input: DEC-194 items 105-146 (`DEC-194.md:263-346`) against `docs/design-v2/pages/B1/P1/charter.md` and the r3 co-sign `verdicts/0032-G4-architect-r3-f5d7dc30742d.md`.
- **Item 106** (:264) confirms the charter as written: the age-consent withdrawal surfaces are P9, the policy and the privacy contact, and B1 draws none of them (charter:583-585).
- **Item 105** (:263) moves Play's target-audience groups to DEC-200, which is OPEN. No B1 charter or spec line presumes them (I searched and found none), so T9 does not fire on B1.
- **Item 140** (:331) matches the age-consent hash I signed: a transient notice is not hashed (charter:574).
- **Item 141, coordination only:** B1's C2 edits `src/prodBootstrap.ts` (charter:256), and L1 puts the interim push demand in the same file.
  - The interim must be wired into the boot path that runs at the cutover (`startAppLocalFirst`) as well as v1's `startApp`.
  - If it is not, live heart rate silently stops at the cutover. That is the safe direction, but it is a regression.
  - This decides merge order; it does not contradict B1's feasibility.
=== END ===

=== BEGIN B1/P10 G4 reaffirm architect ===
REAFFIRMED.
- **Items 115, 120 and 139** (`DEC-194.md:279`, :290, :330) put `legal.aiDisclosure.short` inside the health-consent hash and lock it to the consent version.
- P10 renders that key as a held slot it never re-types (`P10/charter.md:63`, `spec.md:142`), so P10 only reads a version-locked constant.
- Any later B1 edit to that key is a consent-version change, owner (c), pinned by the lockstep test. Feasibility does not change.
- P10 sends nothing, so items 119 and 124 do not apply.
=== END ===

=== BEGIN B1/P11 G4 reaffirm architect ===
REAFFIRMED. The same reading of items 115, 120 and 139 applies to P11's copy of the AI constant (`P11/charter.md:322`, `spec.md:34`, :175): it is bound, never re-typed, and its own element. P11's age-consent hash does not cover the AI line, and no item changes that.
=== END ===

=== BEGIN B1/P12 G4 reaffirm architect ===
REAFFIRMED. No item from 105 to 146 bears on the splash or the icon.
=== END ===

G4 reaffirm architect B1: REAFFIRMED @ 289bca3c53013c26037391874a2e8359f63f269b

Findings to file as TASKS rows. None changes a verdict.
1. B2/P4 briefs: the "owner only until OPS-587" lines are out of date against item 143, at compliance :27, regulatory :61, :80-81, :100 and :109, and resilience :140.
2. B2/P2 brief:347: "when the adapter exposes it" weakens item 141. The record is `DEC-202.md:21`.
3. B3/P5 brief:217 and :227: the `superseded` rows need my AG4R3-B3-01's stale case.
4. RA-156 has no ruling yet. Its reachability part changes P2 spec:79 and needs a ruling before G7.
5. Merge-order coordination between L1 and B1's C2 on `mobile/KokonadaHealth/src/prodBootstrap.ts`.