Round 3 (PK, delta only) charter edits for B2 and B3. Input SHAs: B2 `eb6b0c9094bc708ae57deff1e79999e6728b7f63`, B3 `03ecfd9d554fdc7a5b4053357ec1039cfc838bc1`.

What I could and could not check (I have no shell):
- **Not verified:** that the worktree files on disk equal those HEADs, or what line endings they use (CRLF or LF). Every OLD below was copied from the files as read. Before applying, check them against `git show <sha>:<path>`.
- **Verified:** B3 §0 lives only in P5's charter. P6, P8, P9 and P14 cite it by reference, so every B3 common-rule edit is a P5 edit. B2 §0 likewise lives only in P2's charter.
- **Mark used:** "(r3)" marks this round's text.

Notes for the orchestrator (no fork; nothing reconciled silently):
- **N1 · DEC-201 contradicts itself on the list's auto-open.** Its errata row adopts RA-110 "as written" (strike the auto-open). Its AG4-B2-01 row rules A (one auto-open per app session) and says RA-110 "is overruled". I applied the specific AG4-B2-01 row. The scribe should strike RA-110 from DEC-201's errata row.
- **N2 · An old naming mismatch, not edited (not an adopted erratum).** B2's C-P2-3 calls the owed send `sendOwedWithdrawal()` through HealthStatePort. B3's port names it `ConsentPort.settleOwed()`. G9 should unify the two.
- **N3 · AG4-B3-09 (lab key name) is not applied.** No adopted build note carries it. Its twin RR-B3R2-7 is `OPS-592`, which DEC-203 leaves to the owner. The P5 charter cites `OPS-592` instead.

=== BEGIN B2/P2 charter edits ===
EDIT 1
OLD:
  - Client to server: the heart rate goes only to choose music, and only under a current grant. That covers `request_heart_playlist {heartRate}` and the lane's `/watch/hr` ingest.
NEW:
  - Client to server: the heart rate goes only to choose music, and only under a current grant. That covers `request_heart_playlist {heartRate}` and the lane's `/watch/hr` ingest.
  - (r3, item 124; DEC-201) The phone sends heart rate only while the effective Live mode is on (C-P2-3) or once on a heart press. With Live off nothing goes to `/watch/hr` and no `whr_` token is minted; while the lane is armed, the phone may still read (C-P2-4). The policy and the consent text still describe storing what is sent and estimating from it. Item 130 limits this to the live channel: the Health Connect history sync continues under the health consent (B3 P6).
WHY: DEC-194 items 124 and 130; DEC-201 item-124 row

EDIT 2
OLD:
- CMP-021 closes on OPS-501 (B1 §0.7).
NEW:
  - (r3, item 125; CA-B2-15) The round-2 G5 ledger adds CMP-018 with DEC-039 to P3 and P4, binding at the cutover. `OPS-587` tracks the owner's choice under item 125.
- CMP-021 closes on OPS-501 (B1 §0.7).
WHY: DEC-194 item 125; DEC-201 "Not ruled here" (OPS-587)

EDIT 3
OLD:
  - items 108–123 recorded into DEC-194 or its successor.
NEW:
  - items 108–123 recorded into DEC-194 or its successor. (r3) #317 records items 108–135 in DEC-194, with DEC-201 and DEC-203. This condition closes when #317 is on main.
WHY: DEC-194 items 108–135 (#317)

EDIT 4
OLD:
  - The scribe records them before the batch PR. Until then, every line that presumes one cites the rulings file.
NEW:
  - The scribe records them before the batch PR. Until then, every line that presumes one cites the rulings file.
- **(r3) Recorded by #317:** DEC-194 items 108–135, DEC-201 (B2's round-2 forks) and DEC-203 (B3's). B2 also applies item 124 (§0.4, C-P2-3, C-P2-4), item 125 (P3, P4), and items 128, 134 and 135. Until #317 is on main, a line that presumes one of them cites #317.
WHY: DEC-201; DEC-194 items 124, 125, 128, 134, 135

EDIT 5
OLD:
(R2) For Spotify, item 117 already settles DEC-039's answer (never). DEC-039 stays open only for a future provider.
NEW:
(R2) For Spotify, item 117 settles DEC-039's listening-event half (never). (r3, item 125; CA-B2-15) Its other half stays OPEN: the server's taste model from Spotify top artists and genres (CMP-018, Policy III.13). Item 125's interim keeps that taste for the owner only, and `receipt.basis.favorites` and `receipt.kind.familiar` show to the owner only. `OPS-587` tracks the choice. T9 still fires on every line that presumes DEC-039.
WHY: DEC-194 item 125; CA-B2-15; DEC-201 "Not ruled here"

EDIT 6
OLD:
`.../layout/useSessionLayout.ts`, `.../ContextSheet.tsx`, `.../copy/keys.ts`
NEW:
`.../layout/useSessionLayout.ts`, `mobile/KokonadaHealth/src/pages/P2/OptionsSheet.tsx` (r3, E-P2-4; was `ContextSheet.tsx`), `.../copy/keys.ts`
WHY: E-P2-4 (DEC-201 errata row)

EDIT 7
OLD:
`ReservedSlot/ReservedSlot.tsx`, `Icon/Icon.tsx`.
- **(planned, DT-10)** the icon set
NEW:
`ReservedSlot/ReservedSlot.tsx`, `Icon/Icon.tsx`.
  - (r3, E-P2-4) Also `mobile/KokonadaHealth/src/design/v2/components/RadioGroup/RadioGroup.tsx` and `mobile/KokonadaHealth/src/design/v2/components/ListRow/ListRow.tsx` (planned, F10). `ProgressText/ProgressText.tsx` stays only if the page imports it, because the Genesis line is VoiceText in the voice box (§3). G9 re-declares the SHARED BASE from madge.
- **(planned, DT-10)** the icon set
WHY: E-P2-4

EDIT 8
OLD:
    - Pin: `shadow.genesisEnds.test.ts`.
NEW:
    - Pin: `shadow.genesisEnds.test.ts`.
    - (r3, RA-115) When the lane verdict changes to `closed`, `abandon` is also called for a pending heart request, so its re-send never carries the value. Pin: `shadow.heartNeedsGrant.test.ts`.
WHY: RA-115 (DEC-201 errata row)

EDIT 9
OLD:
    - Pin: `shadow.noteNeedsGrant.test.ts`.
NEW:
    - Pin: `shadow.noteNeedsGrant.test.ts`. (r3, RA-112) It gains a case asserting that the stored note is still held after an `unknown` boot. The spec follows the charter.
WHY: RA-112

EDIT 10
OLD:
  - (RA-57) `availability ∉ {ready, disconnected}` sends `live_mode {enabled:false}`; the stored preference is unchanged.
NEW:
  - (RA-57; r3, E-P2-1, RA-109, DEC-201) `availability !== 'ready'` sends `live_mode {enabled:false}`; the stored preference is unchanged.
WHY: E-P2-1; DEC-201 RA-109 row

EDIT 11
OLD:
  - (R2, RA-96) One pure effective mode: `stored ∧ foreground ∧ availability ∈ {ready, disconnected} ∧ lane open ∧ grant current ∧ ¬owedWithdrawal`.
NEW:
  - (R2, RA-96; r3, E-P2-1, RA-109) One pure effective mode: `stored ∧ foreground ∧ availability==='ready' ∧ lane open ∧ grant current ∧ ¬owedWithdrawal`. Here "lane open" means armed (C-P2-4).
    - (r3, E-P2-3) `effectiveLiveMode.ts` names `¬owedWithdrawal` explicitly. HealthStatePort keeps `grant` and `owedWithdrawal` as two separate fields. The spec's "reports no current grant while the flag is set" means the derived predicate `grantCurrent ∧ ¬owedWithdrawal`.
    - (r3, item 124; DEC-203 AG4-B3-11 A) The composition root injects this mode into the lane as `lane.setPushDemand(boolean)`. Apart from a pending heart request, it is the lane's only reason to send (C-P2-4).
WHY: E-P2-1, E-P2-3; DEC-201 RA-109 and item-124 rows; DEC-203 AG4-B3-11

EDIT 12
OLD:
    - Pin: `shadow.liveModeEffective.test.ts`.
NEW:
    - Pin: `shadow.liveModeEffective.test.ts`. (r3, RA-109) It adds the case stored on, foreground, `disconnected` → the last `live_mode` packet is false.
WHY: RA-109

EDIT 13
OLD:
    - a commit, a heart start or Live on first calls `sendOwedWithdrawal()`;
    - on failure, no `emotion_update` content, `request_playlist`, `request_heart_playlist` or `live_mode true` leaves the phone, and the session shows `withdrawalOwed`;
NEW:
    - a commit, a heart start, Live on or (r3, E-P3-3) P3's More like this first calls `sendOwedWithdrawal()`;
    - (r3, build note) that send is bounded by DEC-087's `T_timeout` (OPEN, T9). A timeout counts as a failure and ends Genesis, so invariant 6 also covers the phase before any emit;
    - on failure, no `emotion_update` content, `request_playlist`, `request_heart_playlist` or `live_mode true` leaves the phone. The session shows the failure kind `withdrawalOwed`, which renders the existing `session.failure.offline` or `session.failure.generic` line, with the CTA as the retry (r3, E-P2-2, RA-111);
WHY: E-P3-3; B2 build note "Owed-withdrawal send"; E-P2-2; DEC-201 RA-111 row

EDIT 14
OLD:
    - Pin: a sessionAdapter table over {marker set or clear} × {send ok, fails} × {commit, heart, Live, reconnect}: 0 start packets on fail.
NEW:
    - Pin: a sessionAdapter table over {marker set or clear} × {send ok, fails, times out} × {commit, heart, Live, reconnect, More, end-of-queue}: 0 start packets on fail (r3, E-P3-3, build note). It also asserts the rendered key (RA-111).
WHY: E-P3-3; RA-111; B2 build note "Owed-withdrawal send"

EDIT 15
OLD:
  - (RA-67) A biometric READY never moves a manual Genesis.
  - The haptics port wraps the device haptics; the lab injects a recorder.
NEW:
  - (RA-67) A biometric READY never moves a manual Genesis.
  - (r3, RA-115, items 116 and 124) The heart send rule lives here, in the sessionAdapter and the `playbackServices.ts` wiring (the emit and its re-send are at `socketClient.ts:204` and `:285`, 4bc06ef):
    - `request_heart_playlist` carries a number only when the grant is current, the lane is armed and `¬owedWithdrawal`;
    - the number is the value `lane.oneShot()` returns, sent only in that payload and never to `/watch/hr`;
    - with no value, no number is sent.
    - Pin: `shadow.heartNeedsGrant.test.ts`.
  - The haptics port wraps the device haptics; the lab injects a recorder.
  - (r3, build note; P2-I A) The commit haptic fires inside SessionPort's commit, only when the commit is accepted and never on a latched press. The page wires `onStart={cta.start}` directly (DEC-195).
WHY: RA-115; DEC-194 items 116 and 124; B2 build note "The commit haptic"

EDIT 16
OLD:
  - (RA-61) The lane publishes an observable verdict: `open` (a feed is running) or `closed{withdrawn|stale|noOptIn}` or `unknown`. Live is stored off only on `withdrawn` or `noOptIn`.
NEW:
  - (RA-61) The lane publishes an observable verdict: `open`, `closed{withdrawn|stale|noOptIn}` or `unknown`. Live is stored off only on `withdrawn` or `noOptIn`.
    - (r3, DEC-203 AG4-B3-11 A) `open` means armed: opt-in ∧ a current grant (a fresh GET) ∧ `healthReadAllowed(uid)`, whether or not anything is being sent. It no longer means "a feed is running", so the effective Live mode and the lane never wait on each other.
  - (r3, item 124; DEC-201, DEC-203 AG4-B3-11 A; B3 build notes 1–5) Reading is split from sending:
    - while armed, the phone may read the chosen strap, for Body's on-phone number (item 109) and for a heart press;
    - sending (`/watch/hr`) runs only while `pushDemand` is true. The composition root sets it through `lane.setPushDemand(boolean)` (C-P2-3), and `src/health/**` never imports `src/app/**`. After Live turns off, 0 pushes start, judged by monotonic time; a push already in flight may finish;
    - the `whr_` mint is lazy and single-flight: it runs at the first push the gate allows, never at boot or pairing. A 401 forgets the token and re-mints once at the next allowed push; a second 401 shows refused. A 403 `consent_*` closes the lane;
    - `restFallback.ts` never ticks while `pushDemand` is false: no `readRecords` and no push;
    - a heart press calls `lane.oneShot()`, which takes the strap's on-phone reading within DEC-087's limit, or one Health Connect `readRecords`. Both pass `healthReadAllowed` (B3X-3).
    - Files added by the split: `mobile/KokonadaHealth/src/health/liveHr.ts` and `mobile/KokonadaHealth/src/health/restFallback.ts`. This PR is lane PR L1, together with B3's C-P6-4 and `healthReadGate.ts` (§11).
    - Pins: `shadow.liveHrSendsOnlyWhenLive.test.ts` (from the B3 round-2 resilience co-sign) and `shadow.healthReadGateCoverage`.
WHY: DEC-194 item 124; DEC-201 item-124 row; DEC-203 AG4-B3-11 row; B3 build notes 1–5 and 8

EDIT 17
OLD:
  - (RA-62) `liveHrAt` is a monotonic timestamp, cleared on the feed's `onError`. Presence uses the DEC-087 limit. A stale value is sent as null.
NEW:
  - (RA-62) `liveHrAt` is a monotonic timestamp, cleared on the feed's `onError`. Presence uses the DEC-087 limit. A stale value is sent as null. (r3, build note) Neither `liveHrAt` nor `LIVE_HR_MAX_AGE` exists at 4bc06ef. This PR introduces both; the limit is one constant from DEC-087 (OPEN, T9), read by P2 and P7.
WHY: B2 build note (P7, `LIVE_HR_MAX_AGE`)

EDIT 18
OLD:
  - (R2, item 116) A heart rate leaves the phone only to choose music, and only under a current grant.
    - `request_heart_playlist` carries a number only when the grant is current and the lane is open.
    - A verdict change to `closed` abandons a pending heart request, so its re-send (4bc06ef `socketClient.ts:204`, `:285`) never carries the value.
NEW:
  - (R2, item 116) A heart rate leaves the phone only to choose music, and only under a current grant. (r3, RA-115) The send rule has moved to C-P2-3, and the abandon on `closed` to C-P2-1's `abandon`. This PR only publishes the verdict they read.
WHY: RA-115

EDIT 19
OLD:
| List path | PlateEntry, then `onOpenList`, then EmotionListSheet. The same reducers and the same cap. Auto-opens under TalkBack (FY-6) |
NEW:
| List path | PlateEntry, then `onOpenList`, then EmotionListSheet. The same reducers and the same cap. (r3, AG4-B2-01 A, DEC-201; QA-127) On P2's first focus in each app session with a screen reader on, the EmotionListSheet opens once. Close returns focus to PlateEntry, and later focuses do not open it again. PlateEntry stays the only entry control (FY-6) |
WHY: AG4-B2-01 (DEC-201 ruling A); QA-127; see N1

EDIT 20
OLD:
Now `grant current ∧ open ∧ present ∧ taps===0 ∧ !live ∧ availability ∈ {ready, disconnected} ∧ ¬owedWithdrawal`. Its R copy says the heart rate goes to the server to choose music |
NEW:
Now `grant current ∧ open ∧ present ∧ taps===0 ∧ !live ∧ availability==='ready' ∧ ¬owedWithdrawal` (r3, E-P2-1, RA-109; "open" means armed, C-P2-4). (r3, CA-B2-16, DEC-201) The R key `session.heart.explain` is visible in the Well's heart mode next to the button, never only behind Options. Its wording, intent included, is the owner's at M4 (DEC-194 item 134) |
WHY: E-P2-1; DEC-201 RA-109 and CA-B2-16 rows; DEC-194 item 134

EDIT 21
OLD:
Now only while `grant current ∧ lane open ∧ availability ∈ {ready, disconnected} ∧ ¬owedWithdrawal` |
NEW:
Now only while `grant current ∧ lane open ∧ availability==='ready' ∧ ¬owedWithdrawal` (r3, E-P2-1, RA-109) |
WHY: E-P2-1; DEC-201 RA-109 row

EDIT 22
OLD:
| Genesis and failure | the forwarded code and reason map to `session.genesis.*` and `session.failure.*` (N; `.assembling` R) through ProgressText after 400 ms |
NEW:
| Genesis and failure | the forwarded code and reason map to `session.genesis.*` and `session.failure.*` (N; `.assembling` R) through VoiceText in the voice box after 400 ms (r3, E-P2-4) |
WHY: E-P2-4

EDIT 23
OLD:
| (R2, item 119) Withdrawal owed | `session.withdrawalOwed.*` (R, held; consent wording, T11) through InlineNotice with one action, Try again, which re-sends the withdrawal. No dead end |
NEW:
| (R2, item 119) Withdrawal owed | (r3, E-P2-2, RA-111, DEC-201) the internal failure kind `withdrawalOwed` maps to the existing `session.failure.offline` or `session.failure.generic` line. The CTA stays as the retry, which sends the withdrawal again before any start packet. No `session.withdrawalOwed.*` key, no consent wording, no T11 key. No dead end |
WHY: E-P2-2; DEC-201 RA-111 row

EDIT 24
OLD:
Store listing (`openSpotifyStoreListing`, DEC-193), sign-in
NEW:
Store listing through `PlaybackPort.openStoreListing()` (DEC-193; r3, build note: only the playback adapter imports C-P3-1's `openSpotifyStoreListingAlone()`, and no page holds an item-bound link), sign-in
WHY: B2 build note "No item-bound link from a page"

EDIT 25
OLD:
• Slots 0, 2 and 5 come from `useChromeRects()` `{avatar, navAndStrip, notice}`, translated by the field view's window origin.<br>
NEW:
• Slots 0, 2 and 5 come from `useChromeRects()` `{avatar, navAndStrip, notice}`, translated by the field view's window origin. (r3, build note) P2 reserves `strip.minHeight` (planned, 112) in its own `useSessionLayout`, and slot 2 takes the larger of the chrome rect and that reserved band. P1's lab ReservedSlot of 72 is in B1's PAGE SLICE, and B2 never edits it.<br>
WHY: B2 build note "The strip's height"

EDIT 26
OLD:
  2. `live ∧ lane open`: `liveSentence`. (R2) It also needs `grant current ∧ ¬owedWithdrawal`.
NEW:
  2. `live ∧ lane open`: `liveSentence`. (R2) It also needs `grant current ∧ ¬owedWithdrawal`. (r3, E-P2-1) It also needs `availability==='ready'`.
WHY: E-P2-1

EDIT 27
OLD:
  4. `taps === 0 ∧ open ∧ present`: `heart`. (R2) It also needs `grant current ∧ ¬live ∧ ¬owedWithdrawal`.
NEW:
  4. `taps === 0 ∧ open ∧ present`: `heart`. (R2) It also needs `grant current ∧ ¬live ∧ ¬owedWithdrawal`. (r3, E-P2-1) It also needs `availability==='ready'`.
WHY: E-P2-1

EDIT 28
OLD:
  - (R2, RA-109) One rule: heart, Live and commit share availability `∈ {ready, disconnected}`. §3 now says the same. `shadow.p2WellTotality` asserts it, with grant and owedWithdrawal added to its product.
NEW:
  - (R2, RA-109; r3, E-P2-1, DEC-201) One availability rule: a commit accepts `{ready, disconnected}`; the heart entry, Live and the effective Live mode need `ready`. §3 and C-P2-3 say the same. `shadow.p2WellTotality` asserts it, with grant and owedWithdrawal added to its product.
WHY: E-P2-1; DEC-201 RA-109 row

EDIT 29
OLD:
(R2, RA-109) This reads `availability ∉ {ready, disconnected}`. Under `disconnected`, the reconnect is non-interactive and authorizes nothing.
NEW:
(R2, RA-109) This reads `availability ∉ {ready, disconnected}`. Under `disconnected`, the reconnect is non-interactive and authorizes nothing. (r3, E-P2-1) Under `disconnected` only a commit can start a session: no heart request and no `live_mode true` leaves the phone.
WHY: E-P2-1 (invariant 5's note)

EDIT 30
OLD:
  6. Genesis always ends. READY after `failed` is ignored. The settle abandons the request (RA-60).
NEW:
  6. Genesis always ends. READY after `failed` is ignored. The settle abandons the request (RA-60). (r3, build note) This also covers the owed-withdrawal send before any emit: the send is bounded by `T_timeout`, and its failure ends Genesis.
WHY: B2 build note "Owed-withdrawal send"

EDIT 31
OLD:
· list (manual, TalkBack) ·
NEW:
· list (manual, TalkBack; r3, AG4-B2-01 A: the one auto-open per app session under a screen reader) ·
WHY: AG4-B2-01 (DEC-201 ruling A)

EDIT 32
OLD:
(R2) Plus withdrawalOwed: send failed, retry.
NEW:
(R2) Plus withdrawalOwed: send failed, retry. (r3, E-P2-2) It renders as `offline` or `generic`.
WHY: E-P2-2

EDIT 33
OLD:
  - (R2) Plus `session.withdrawalOwed.*` (item 119).
  - (R2, item 116) `session.heart.*` says the heart rate goes to the server to choose music.
NEW:
  - (R2) Plus `session.withdrawalOwed.*` (item 119). (r3, E-P2-2, RA-111, DEC-201) Struck: the owed state uses `session.failure.offline` and `.generic`, and no T11 key is added.
  - (R2, item 116; r3, CA-B2-16, DEC-201) `session.heart.*` gains the slot `session.heart.explain` (R), visible in the Well's heart mode next to the button. What it says, its intent included, is the owner's at M4 with the other R strings (DEC-194 item 134). It must be true of item 124's send rule.
WHY: E-P2-2; DEC-201 RA-111 and CA-B2-16 rows; DEC-194 items 124 and 134

EDIT 34
OLD:
- P2-05 list, manual ★ and TalkBack
NEW:
- P2-05 list, manual ★ and TalkBack. (r3, AG4-B2-01 A) Its TalkBack log shows the one auto-open on the first focus, focus back on PlateEntry after Close, and no auto-open on a later focus
WHY: AG4-B2-01 (DEC-201 ruling A)

EDIT 35
OLD:
- P2-14 heart ★
NEW:
- P2-14 heart ★ (r3, CA-B2-16) re-sized for `session.heart.explain` beside the button
WHY: DEC-201 CA-B2-16 row

EDIT 36
OLD:
- (R2) P2-25 withdrawal owed, send failed ★ (item 119)
NEW:
- (R2) P2-25 withdrawal owed, send failed ★ (item 119). (r3, E-P2-2) Renumbered as the spec's P2-35. It shows the offline or generic line, with the CTA as the retry
WHY: E-P2-2

EDIT 37
OLD:
1. Day 0, in parallel: C-P4-0 (RA-91, backend log trim; security first), C-P2-1, C-P2-4, C-B2-T.
2. C-P2-3 starts after B3's C-P5-5 marker and C-P2-1's `abandon`.
NEW:
1. Day 0, in parallel: C-P4-0 (RA-91, backend log trim; security first), C-P2-1, C-B2-T, and (r3, E-P3-3) C-P3-2's `requestMore` gate. C-P2-3's gate table cannot close without that gate.
   - (r3, DEC-203 AG4-B3-11; B3 build note 8) C-P2-4 leaves day 0. It lands as lane PR L1 (C-P2-4 + the item-124 split + B3's C-P6-4 + `healthReadGate.ts`), after B3X-3's port shape (`owed`) is frozen. B3's L2 (C-P6-2) follows L1. While they run, no other PR edits `liveHr.ts`, `restFallback.ts` or `healthLane.ts`. The push demand L1 receives before C-P2-3 lands is fork FK-B2-1 (round 3).
   - (r3, RA-120) The five `playbackServices.ts` wiring PRs land one after another, each merging main before its own review: C-P2-1, C-P3-2, C-P3-3, C-P4-2, then C-P2-3. `shadow.noHapticOnPush`, `shadow.noteNeedsGrant`, `shadow.liveModeEffective` and `shadow.genesisEnds` drive the real `playbackServices` on each one.
2. C-P2-3 starts after B3's C-P5-5 marker, C-P2-1's `abandon` and L1's armed verdict.
WHY: B2 build note "DAG addition"; RA-120; DEC-203 AG4-B3-11 row; B3 build note 8
=== END B2/P2 charter edits ===

=== BEGIN B2/P3 charter edits ===
EDIT 1
OLD:
- `NowPlayingView.restrictions: {next, previous, toggle: boolean}` (P3-F);
NEW:
- `NowPlayingView.restrictions: {next, previous, toggle: boolean}` (P3-F);
  - (r3, E-P3-4) `next` maps from the SDK's skip-next and `previous` from its skip-prev. `toggle` is false unless the SDK version C-P3-5 pins exposes a pause or play restriction; that field is not verified in the repo. Until then the spec's restricted play/pause case is lab-only.
WHY: E-P3-4

EDIT 2
OLD:
- (R2, RA-101) `openStoreListing()`, item-free, for the notInstalled notice and the no-set EmptyState.
NEW:
- (R2, RA-101) `openStoreListing()`, item-free, for the notInstalled notice and the no-set EmptyState.
  - (r3, build note) It is the only store action a page calls, on P2 and on P3. Only the Spotify adapter imports C-P3-1's `openSpotifyStoreListingAlone()`.
- (r3, E-P3-3) `moreLikeThis: {available: boolean; request(): void}`. The adapter owns RA-78's byte-equal intent check and the single-flight, and delegates `request()` to SessionPort's commit path, so the item-119 gate (P2's C-P2-3) covers it. The page never imports SessionPort, and no adapter emits `request_playlist` on its own.
- (r3, build note) The no-provider adapter's view carries `provider: 'none'`. SourceTag `provider.beta` renders only on the Spotify adapter's view; the page never infers the provider.
WHY: E-P3-3; B2 build notes (SourceTag `provider.beta`; "No item-bound link from a page")

EDIT 3
OLD:
- **C-P3-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackOrchestrator.ts` and its test.
  - `autoContinue` is false in v2 (CMP-034).
NEW:
- **C-P3-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackOrchestrator.ts` and its test, and (r3, RA-120) `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts` (wiring: removing `fireHaptic('success')` at `:69`, 4bc06ef). It lands on day 0, beside C-P2-1 (P2 §11).
  - `autoContinue` is false in v2 (CMP-034).
  - (r3, E-P3-3) Every `requestMore` is gated on `autoContinue` (`playbackOrchestrator.ts:403-407` at 4bc06ef calls `this.socket.requestPlaylist()` directly). So its two end-of-queue calls (`:261`, `:300`) never fire in v2. P2's C-P2-3 pin table carries the {More, end-of-queue} rows: 0 start packets while a withdrawal is owed.
WHY: E-P3-3; RA-120; B2 build note "DAG addition"

EDIT 4
OLD:
    - Pin: `shadow.coverFailure.test.ts`.
NEW:
    - Pin: `shadow.coverFailure.test.ts`.
  - (r3, RA-118) `positionClock` stops on blur, under P4's modal, and with the app in the background (QA-018, QA-131). Pin: `shadow.positionClock`, with 0 clock callbacks in each of the three.
WHY: RA-118 (DEC-201 errata row)

EDIT 5
OLD:
Forward `playbackRestrictions` as one additive event field.
NEW:
Forward `playbackRestrictions` as one additive event field. (r3, E-P3-4) Its first test asserts the SDK's real field names at the pinned SDK version.
WHY: E-P3-4

EDIT 6
OLD:
Also in the Up Next header.
NEW:
(r3, CA-B2-19) In Up Next it sits on the header or on the now-playing row; on the row, that row is pinned above the scrolling TrackRows. Spotify metadata is never in view without the attribution (Policy II.4.1).
WHY: CA-B2-19 (DEC-201 errata row)

EDIT 7
OLD:
Not installed: GET SPOTIFY FREE, opening the store listing (DEC-193).
NEW:
Not installed: GET SPOTIFY FREE, opening the store listing (DEC-193) through `PlaybackPort.openStoreListing()` (r3, build note).
WHY: B2 build note "No item-bound link from a page"

EDIT 8
OLD:
| More like this | offered only while the cold lane holds the set's intent byte-equal, single-flight (RA-78); otherwise it routes to P2 |
NEW:
| More like this | (r3, E-P3-3) `PlaybackPort.moreLikeThis`: offered only while `available` (the adapter's byte-equal intent check, single-flight, RA-78); otherwise it routes to P2. `request()` runs SessionPort's commit path, so the item-119 gate applies |
WHY: E-P3-3

EDIT 9
OLD:
At G5 the wording must be true of policy v1, where only the owner's existing link plays (item 34) |
NEW:
At G5 the wording must be true of policy v1, where only the owner's existing link plays (item 34). (r3, build note) `provider.beta` renders only from the Spotify adapter's view; the no-provider view carries `provider: 'none'` |
WHY: B2 build note (SourceTag `provider.beta`)

EDIT 10
OLD:
| (R2, RA-98) Cover failed | the reason line `playing.cover.failed` (N) plus Retry. A pause only per `coverFailureCommand` |
NEW:
| (R2, RA-98) Cover failed | (r3, E-P3-5, RA-119) the reason line `playing.coverFailed.body` (N) plus Retry, `playing.coverFailed.retry`; on the strip, `strip.coverFailed`. A pause only per `coverFailureCommand` |
WHY: E-P3-5; RA-119

EDIT 11
OLD:
(R2) Plus `playing.restricted.*` and `playing.cover.failed`.
NEW:
(R2) Plus `playing.restricted.*` and (r3, E-P3-5) `playing.coverFailed.body|retry` and `strip.coverFailed`. `playing.restricted.body` stays as the key.
WHY: E-P3-5; RA-119
=== END B2/P3 charter edits ===

=== BEGIN B2/P4 charter edits ===
EDIT 1
OLD:
`.../components/AttainmentBar.tsx`, `.../components/SectionRail.tsx`, `.../copy/keys.ts`
NEW:
`.../components/AttainmentBar.tsx`, `.../copy/keys.ts` (r3, E-P4-3: `SectionRail.tsx` is removed; the spec draws no rail)
WHY: E-P4-3

EDIT 2
OLD:
- The two Spotify logo assets.
NEW:
- The two Spotify logo assets.
- (r3, E-P4-3) `mobile/KokonadaHealth/src/design/v2/components/CoverArt/CoverArt.tsx` (planned, F10). `NumberText/NumberText.tsx` stays only if the page imports it. G9 re-declares the SHARED BASE from madge.
WHY: E-P4-3

EDIT 3
OLD:
    - Scalar aims (`energyCeiling`, `energyFloor`, the biases, `valenceTarget`) appear only on a set no reading shaped. `valenceTarget` appears only on a set shaped by taps.
NEW:
    - Scalar aims (`energyCeiling`, `energyFloor`, the biases, `valenceTarget`) appear only on a set no reading shaped. `valenceTarget` appears only on a set shaped by taps.
  - (r3, E-P4-1, DEC-201) "Estimate-shaped" has no field of its own: it is `aims.confidenceWord !== null`. `playlistReady.contract.test.js` asserts that `confidenceWord` is null unless the state estimate shaped the targets, and always null without a grant (item 108, BE-264). No new DTO field, so no T4.
WHY: E-P4-1; DEC-201 RA-113 row

EDIT 4
OLD:
| Kind | `codes.kind` → `receipt.kind.*` (N) |
NEW:
| Kind | `codes.kind` → `receipt.kind.*` (N). (r3, item 125) `receipt.kind.familiar` shows to the owner only, like `receipt.basis.favorites` (fork FK-B2-2, round 3) |
WHY: DEC-194 item 125; CA-B2-15

EDIT 5
OLD:
| Basis | `codes.basis` → `receipt.basis.*` (R). Favorites claims nothing about mood or heart |
NEW:
| Basis | `codes.basis` → `receipt.basis.*` (R). Favorites claims nothing about mood or heart. (r3, item 125) `receipt.basis.favorites` shows to the owner only, under item 125's interim. It presumes DEC-039 (OPEN, T9), so it stays lab-only until then (`OPS-587`) |
WHY: DEC-194 item 125; CA-B2-15; DEC-201 "Not ruled here"

EDIT 6
OLD:
→ `receipt.targetBpm` (R)
NEW:
→ `receipt.aim.tempo` (R; r3, E-P4-3, was `receipt.targetBpm`)
WHY: E-P4-3

EDIT 7
OLD:
Plus a link to Health Connect's app-permissions screen when Health Connect shaped the set (CMP-070) |
NEW:
Plus a link to Health Connect's app-permissions screen when Health Connect shaped the set (CMP-070). (r3, build note) `receipt.manageHc` is the HealthStatePort action `openHcPermissions()`, which the health-state adapter wraps. Today's wrapper is `openHealthConnectSettings` (`mobile/KokonadaHealth/src/health/healthConnect.ts:53`, 4bc06ef). It opens Health Connect's settings, not necessarily this app's permissions screen, so CMP-070's exact target is checked at G9 and G11. No page imports `react-native-health-connect` |
WHY: B2 build note (P4, `receipt.manageHc`)

EDIT 8
OLD:
**Display rule:** the why line, the confidence word and the readings line render only when HealthStatePort reports a current grant and the set was estimate-shaped. They fail closed on `unknown`.
NEW:
**Display rule** (r3, E-P4-2, RA-113, DEC-201):
- the why line and the confidence word render only when HealthStatePort reports a current grant ∧ the set was estimate-shaped ∧ `confidenceWord` ∧ `whyKey ∈ Map`;
- the readings line renders on a current grant ∧ `shapedByReadings`, so a heart-shaped set says where it came from;
- all of them fail closed on `unknown`.
Pin: the receiptModel table over {grant current, none, unknown, a mid-view flip} × {estimate-shaped, heart-shaped, music-only}.
WHY: E-P4-2; DEC-201 RA-113 row

EDIT 9
OLD:
`receipt.trust`, `receipt.targetBpm`, plus
NEW:
`receipt.trust`, `receipt.aim.tempo` (r3, E-P4-3), plus
WHY: E-P4-3

EDIT 10
OLD:
Spotify analysis, Garmin credit, a per-input origin app
NEW:
Spotify analysis, Garmin credit while ADR-0018's fence holds (r3, CA-B2-21: once DEC-047's permission lands, the readings line names Garmin as a contributing source), a per-input origin app
WHY: CA-B2-21 (DEC-201 errata row)
=== END B2/P4 charter edits ===

=== BEGIN B2/P7 charter edits ===
EDIT 1
OLD:
`.../components/MetricTile.tsx`
NEW:
`.../components/MetricRow.tsx` (r3, E-P7-1; was `MetricTile.tsx`)
WHY: E-P7-1

EDIT 2
OLD:
`Link/Link.tsx`, `SourceTag/SourceTag.tsx`, `Icon/Icon.tsx`.
NEW:
`Link/Link.tsx`, `Icon/Icon.tsx`. (r3, E-P7-1) `SourceTag/SourceTag.tsx` is dropped unless the page imports it. G9 re-declares the SHARED BASE from madge.
WHY: E-P7-1

EDIT 3
OLD:
  - (compliance X10) An additive `sources.garminLinked` fact from a Garmin credential. Until LG lands it, absent means false.
NEW:
  - (compliance X10) An additive `sources.garminLinked` fact from a Garmin credential. Until LG lands it, absent means false.
  - (r3, CA-B2-21) An additive Garmin device-model fact beside `garminLinked`, for the "Garmin {model}" listing; null or absent gives "Garmin". Its shape and source are fork FK-B2-3 (round 3): T8, and T4 if it needs a new stored field. Garmin stays hidden in app builds until the fact lands.
WHY: CA-B2-21 (DEC-201 errata row)

EDIT 4
OLD:
  - (R2, CA-B2-10, RA-99) No PackageManager label lookup anywhere. `shadow.b2Closures`' adapter scan bans `NativeModules` and `PackageManager` in `bodyAdapter.ts`.
NEW:
  - (R2, CA-B2-10, RA-99) No PackageManager label lookup anywhere. `shadow.b2Closures`' adapter scan bans `NativeModules`, `PackageManager` and (r3, build note) `react-native-health-connect` in `bodyAdapter.ts`.
  - (r3, CA-B2-21 advisory) The closed table of known apps includes "Garmin Connect", so a Garmin-origin record reads "From Garmin Connect via Health Connect", never abbreviated.
WHY: B2 build note (P7, `body.access.partial`); CA-B2-21

EDIT 5
OLD:
It needs a current grant and an open lane |
NEW:
It needs a current grant and an open lane (r3: "open" means armed, B2 C-P2-4). The DEC-087 limit is the single `LIVE_HR_MAX_AGE` constant that C-P2-4 introduces together with `liveHrAt`. Neither exists at 4bc06ef, and DEC-087 is OPEN (T9) |
WHY: B2 build note (P7, `LIVE_HR_MAX_AGE`); DEC-203 AG4-B3-11 row

EDIT 6
OLD:
attributed "Garmin" under the heading,
NEW:
attributed by one listing, "Garmin {model}" when the device-model fact gives a model and "Garmin" otherwise, placed directly beneath or beside the section heading and above the fold at 2.0, never as a separate meta line (r3, CA-B2-21). The header attribution covers every row, Body Battery™ included. The row is
WHY: CA-B2-21

EDIT 7
OLD:
| Insufficient access | a named state with an action to `P6.integrations` (CMP-071) |
NEW:
| Insufficient access | a named state with an action to `P6.integrations` (CMP-071). (r3, build note) `body.access.partial` takes its value from the health lane's last known granted set, carried to BodyPort; `bodyAdapter.ts` never calls `getGrantedPermissions` itself |
WHY: B2 build note (P7, `body.access.partial`)

EDIT 8
OLD:
- stale data · refreshing · network error (last data kept, InlineNotice "Try again") · malformed.
NEW:
- stale data · refreshing · network error (last data kept, InlineNotice "Try again") · malformed.
  - (r3, RA-114, DEC-201) One error row covers a server error, a non-consent 403, a 5xx, a 429 and a read that ended at `T_timeout`. Each shows an InlineNotice with a non-consent key (`body.error.*`) plus retry, keeps the last data with its age, and honours Retry-After on retry. A consent 403 is never shown for these. Pin: the store table (200, `consent_required`, `consent_stale`, a 403 with HTML, a 429 with Retry-After, 500, a network error, a non-JSON body), plus a P7 capture.
WHY: DEC-201 RA-114 row

EDIT 9
OLD:
- (R2, items 112 and 119) P7 starts no Health Connect read. A refresh reads only `/api/pulse/state` and the warm lane.
NEW:
- (R2, items 112 and 119) P7 starts no Health Connect read. A refresh reads only `/api/pulse/state` and the warm lane. (r3, E-P7-2) While a withdrawal is owed, no `/api/pulse/state` refresh goes out. P7-24 pins 0 BodyPort reads.
WHY: E-P7-2

EDIT 10
OLD:
the state id, the Garmin device model or logo, Garmin values while fenced,
NEW:
the state id, the Garmin logo (r3, CA-B2-21: the device model is drawn per §3), Garmin values while fenced,
WHY: CA-B2-21

EDIT 11
OLD:
- (R2, CA-B2-12) "The Garmin device model" holds only while Garmin rows stay in the lab. Before any Garmin row leaves the lab, G5 reads the official Garmin API Brand Guidelines PDF, which may require the model when the API supplies it, and rules on it. Garmin is hidden in app builds until then. That is a cutover condition.
NEW:
- (R2, CA-B2-12; r3, CA-B2-21) Ruled. G5 read the Garmin API Brand Guidelines PDF (V 6.30.2025). It requires "Garmin [device model]" when the API supplies the model, and "Garmin" otherwise. So the device model is drawn (§3), and Garmin stays hidden in app builds until C-P7-1's device-model fact lands. That is a cutover condition.
WHY: CA-B2-21
=== END B2/P7 charter edits ===

=== BEGIN B3/P5 charter edits ===
EDIT 1
OLD:
- (R2) **Ruled but in no repo file:** items 108–123 (Rounds 25 to 28). A batch PR or gate verdict that presumes any of them waits until lane L0 records it in `DEC-194.md`. The B3 charters presume items 108, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 122 and 123.
NEW:
- (R2) **Ruled but in no repo file:** items 108–123 (Rounds 25 to 28). A batch PR or gate verdict that presumes any of them waits until lane L0 records it in `DEC-194.md`. The B3 charters presume items 108, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 122 and 123.
  - (r3) #317 records items 108–135 in `DEC-194.md`, with DEC-201 and DEC-203. DEC-203 rules B3's round-2 forks under DEC-142; the rows the owner confirmed are his own (item 135). The B3 charters now also presume items 124, 126, 127, 129, 130 and 134. Until #317 is on main, a line that presumes one of them cites #317.
  - (r3) DEC-203 leaves these to the owner, and they stay open here:
    - the regulatory rows RR-B3R2-3 to -17 (`OPS-588` to `OPS-601`, ruled at M4 and G12F, item 132);
    - CA-B3W2-06 against RR-B3R2-5 (`OPS-590`, item 133);
    - every R string and disclosure wording (item 134);
    - RA-145's tombstone retention;
    - the REG-206 entries.
  - (r3) DEC-087, DEC-074, DEC-039 and DEC-080 still fire T9 on the lines that presume them (DEC-203).
WHY: DEC-203 "Not ruled here"; DEC-194 items 132–135

EDIT 2
OLD:
3. Gated starts: the four C-P6-4 read starts, `healthLane.evaluate`, the `whr_` mint and P6's Garmin Connect action. Each fails closed.
NEW:
3. Gated starts: the four C-P6-4 read starts, `healthLane.evaluate`, the `whr_` mint and P6's Garmin Connect action. (r3, build note 7) Also the lane's push start and `lane.oneShot()` (item 124). Each fails closed, and `shadow.healthReadGateCoverage` lists both new starts.
WHY: B3 build note 7

EDIT 3
OLD:
It resolves `clear` only on the server's confirmation, and `blocked` otherwise.
NEW:
It resolves `clear` on any of the server's four confirmations: `compensated`, `notRecorded`, `alreadyWithdrawn` and `superseded` (r3, item 126, build note 19, DEC-203). It resolves `blocked` otherwise: a network error, a timeout or a 401.
WHY: DEC-194 item 126; B3 build note 19; DEC-203 AG4-B3-04 row

EDIT 4
OLD:
5. The marker is removed only on the server's confirmation or by the deletion teardown (C-P9-4). It is never removed at logout (item 119). A 401 on a retry keeps it.
NEW:
5. The marker is removed only on one of those four confirmations or by the deletion teardown (C-P9-4) (r3, DEC-203 AG4-B3-04 row). It is never removed at logout (item 119), on a network error or on a 401.
WHY: DEC-203 AG4-B3-04 row; DEC-194 item 126

EDIT 5
OLD:
Pins: `shadow.owedWithdraw.test.ts` (QA-189 proposed), as the resilience brief writes it, with its RA-128 case restated by C-P5-6 and P5-G;
NEW:
Pins: `shadow.owedWithdraw.test.ts` (QA-189 proposed), in the revised form of the round-2 resilience co-sign (RA-128, RA-129, RA-130 and RA-145's client half; r3);
WHY: RA-128 (DEC-203 AG4-B3-04 row); RA-145

EDIT 6
OLD:
  - integrations: `GET /api/integrations/status`, `/wearable/status`, `/watch/status`; `POST /connect-token`;
NEW:
  - integrations: `GET /api/integrations/status`, `/wearable/status`; `POST /connect-token`;
WHY: DEC-203 AG4-B3-13 A; B3 build note 11

EDIT 7
OLD:
  - `POST /hydrate-library`, `POST /apple/push`, `/suunto/webhook`, `/garmin/webhook`, `/watch/hr` (the lane), and `DELETE /wearable/:provider`.
NEW:
  - `POST /hydrate-library`, `POST /apple/push`, `/suunto/webhook`, `/garmin/webhook`, `/watch/hr` (the lane), and `DELETE /wearable/:provider`.
  - (r3, AG4-B3-13 A, build note 11) `GET /watch/status`: the strap's status is local (P6 §3). G9 confirms it has no other consumer.
WHY: DEC-203 AG4-B3-13 row; B3 build note 11

EDIT 8
OLD:
  - (R2, item 116) `/watch/hr` stays the lane's: heart rate still goes to the server to choose music, under the health consent. No page consumes it.
NEW:
  - (R2, item 116) `/watch/hr` stays the lane's: heart rate still goes to the server to choose music, under the health consent. No page consumes it. (r3, item 124) It is sent only while B2's effective Live mode is on, or once on a heart press. The `whr_` token is minted lazily, at the first allowed push (P6 C-P6-2). Item 130 limits item 124 to this live channel.
WHY: DEC-194 items 124 and 130; DEC-203 AG4-B3-11 row

EDIT 9
OLD:
- **Item 116.** Copy describes heart rate as sent to Kokonada's server only to choose music, under the health consent, and kept as readings for up to 90 days. The number on Body is read on the phone (B2's P7). The Data safety form says the same (a TASKS row; J11 and J18).
NEW:
- **Item 116.** Copy describes heart rate as sent to Kokonada's server only to choose music, under the health consent, and kept as readings for up to 90 days. The number on Body is read on the phone (B2's P7). The Data safety form says the same (a TASKS row; J11 and J18).
- **(r3) Items 124 and 130.** A line about sending heart rate must be true of item 124's code:
  - heart rate is sent only while Live is on, or once on a heart press;
  - nothing is sent while Kokonada is in the background (P6-H A);
  - what is sent is stored and feeds the state estimate, and the policy and the consent text say so (item 124);
  - the Health Connect history sync continues under the health consent, and the consent text and the Data safety form say so (item 130).
  - Whether "only to choose music" stays is `OPS-589`. Every such wording is the owner's at M4 (item 134).
WHY: DEC-194 items 124, 130 and 134; DEC-203 "Not ruled here" (OPS-589)

EDIT 10
OLD:
  - (planned) `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`
- (R2, B3X-3) Below the adapters:
NEW:
  - (planned) `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`
  - (r3, AG4-B3-06, build note 21) (planned, B1) `mobile/KokonadaHealth/src/app/ports/shell.ts`, for `ShellPorts.links.openLegalDoc`
- (R2, B3X-3) Below the adapters:
WHY: B3 build note 21 (SHARED BASE corrections)

EDIT 11
OLD:
  - `LegalLinks/LegalLinks.tsx`
  - `Link/Link.tsx`
  - `ReservedSlot/ReservedSlot.tsx`
  - `AiDisclosure/AiDisclosure.tsx`
NEW:
  - `Link/Link.tsx`
  - `ReservedSlot/ReservedSlot.tsx`
  - (r3, AG4-B3-06, build note 21) `LegalLinks` and `AiDisclosure` are dropped. P5 renders the held slots directly, so the hashed text matches the archive byte for byte. G9 re-declares the SHARED BASE from madge.
WHY: B3 build note 21

EDIT 12
OLD:
the version line, and the controller and contact lines. Each intent's reason sentence gives its own entry.
NEW:
the version line, and the controller and contact lines. (r3, AG4-B3-07, build note 20) The scope is the union of this list and the spec's, so it also holds the privacy link's label. `consentTextLockstep` asserts `PRIVACY_POLICY_LABEL` per locale, so a change to that bound constant forces an archive revision. `OPS-591` re-checks the two lists at M4. Each intent's reason sentence gives its own entry.
WHY: B3 build note 20; DEC-194 items 120 and 135

EDIT 13
OLD:
The grant declares `{clientVersion, locale, intent, textRevision}`.
NEW:
The grant declares `{clientVersion, locale, intent, textRevision}` (r3, DEC-203 AG4-B3-01 A: `textRevision` stays, and no notice key is hashed). The declared `intent` is the framing on screen, never the route's (AG4-B3-02).
WHY: DEC-203 AG4-B3-01 and AG4-B3-02 rows

EDIT 14
OLD:
  - the latest record is a newer grant from another request → fork P5-G (the owner's).
  Each of the first three is the server's confirmation under item 112. The client then removes the marker.
NEW:
  - (r3, item 126, build note 17) otherwise, when the latest record is a newer grant from another request → nothing is written and nothing is purged → `superseded`.
  The branches are evaluated in this order. Each of the four is the server's confirmation under items 112 and 126, and the client then removes the marker.
- (r3, build note 18) The check and the write are serialised per user, for two reasons:
  - a grant that lands between the read and the write is never withdrawn (item 126);
  - `ConsentRecord.latestFor`'s fail-closed tie never reads as withdrawn.
  - The mechanism is fork FK-B3-1 (round 3), which the orchestrator rules under DEC-142 before C-P5-6's PR.
  - Test: a grant interleaved between the read and the write → `superseded`, and 0 writes.
- (r3, RA-145, DEC-203) A `compensates` call writes a per-user tombstone for that `requestId`, whatever branch it takes. A grant POST that carries a tombstoned `requestId` writes nothing and answers not granted.
  - The tombstone is new persisted personal data (T4, owner (c)). The PR that builds it sets its retention and its place in the account-deletion cascade (RR317-9).
  - Where it is stored is fork FK-B3-2 (round 3).
WHY: DEC-194 item 126; B3 build notes 17 and 18; DEC-203 AG4-B3-04 and RA-145 rows

EDIT 15
OLD:
  - "Health data after it" means any BiometricLog row, nightly summary, medical-profile sync or session heart snapshot for the user, timed at or after the grant. A row at the grant's exact time counts as after.
NEW:
  - "Health data after it" means any BiometricLog row, nightly summary, medical-profile sync or session heart snapshot for the user, inserted at or after the grant's server time. (r3, RA-147, DEC-203) The test reads the server's insertion time (the ObjectId time or a server-set `createdAt`), never the reading's device time. A row at the grant's exact time counts as after.
WHY: DEC-203 RA-147 row

EDIT 16
OLD:
  - Whether item 118 also applies at renewal is fork P5-H (the owner's).
NEW:
  - (r3, item 127) Item 118 also applies at renewal (P5-H A): the learned taste is kept, and the readings and the personal baseline from the earlier period are erased.
WHY: DEC-194 item 127; CA-B3W2-01; B3 build note 16

EDIT 17
OLD:
  - a duplicate grant POST with the same `requestId` → one row.
NEW:
  - a duplicate grant POST with the same `requestId` → one row.
  - (r3) the `superseded` branch: a newer grant from another request stands, and nothing is written;
  - (r3) the interleaving test above;
  - (r3, build note 16) a renewal case: an earlier grant with readings, the renew grant by `requestId`, no health data after it, then compensation → readings and baseline erased, `RewardEvent` and `PersonalWeights` counts unchanged;
  - (r3) RA-145's tombstone cases and RA-147's clock cases, as the round-2 resilience co-sign's `backend/tests/shadow.consentCompensate.test.js` writes them.
WHY: B3 build notes 16–18; DEC-203 RA-145 and RA-147 rows

EDIT 18
OLD:
| Privacy link | LegalLinks bound to `legalLinks.ts`, outside the document, only while `PRIVACY_POLICY_HOSTED`, at DEC-186's address (MB-142). Inert while submitting |
NEW:
| Privacy link | (r3, AG4-B3-06) `ShellPorts.links.openLegalDoc('privacy')` → P1's in-app reader (items 88 and 89), outside the document. It renders once its document is bundled at M4: compliance's round-2 G5 accepts a link or text within the app, and CMP-066 and CMP-081 keep it out of navigation until then. Its label is inside the hashed region (C-P5-3). Inert while submitting |
WHY: AG4-B3-06; B3 build notes 20 and 21; compliance round-2 G5 note on Must 4

EDIT 19
OLD:
| Intent framing | route params `{requestId, intent}`, where intent is `connectHealth`, `pairStrap`, `linkGarmin`, `enableEstimate` or `renew` |
NEW:
| Intent framing | route params `{requestId, intent}`, where intent is `connectHealth`, `pairStrap`, `linkGarmin`, `enableEstimate` or `renew`. (r3, AG4-B3-02, DEC-203) The framing on screen follows the machine, not the route: `consent_stale` shows the renew framing whatever the route's intent, and the declared `intent` (C-P5-3) is that framing |
WHY: DEC-203 AG4-B3-02 row; B3 build note 15

EDIT 20
OLD:
| (R2) Renew erase line | R `consent.error.submit.renew` (item 115): only in `submit_error` when the intent is `renew`, above the pair, before Decline can be tapped. It says what this Decline deletes; its content follows fork P5-H |
NEW:
| (R2) Renew erase line | R `consent.error.submit.renew` (item 115). (r3, AG4-B3-02) It shows only in a `submit_error` entered from `consent_stale`, whatever the route's intent, above the pair, before Decline can be tapped. (r3, item 127, CA-B3W2-01) It names only the readings and the personal baseline from the earlier period, and says nothing else. Its wording is the owner's at M4 (`OPS-588`) |
WHY: DEC-203 AG4-B3-02 row; DEC-194 item 127; CA-B3W2-01; B3 build notes 15 and 16

EDIT 21
OLD:
  - (R2, B3X-1 rule 6) A standing owed withdrawal is sent first. If it is not confirmed, the state is `check_error`.
NEW:
  - (R2, B3X-1 rule 6) A standing owed withdrawal is sent first. If it is not confirmed, the state is `check_error`. (r3, build note 19) A `superseded` answer clears the flag. The fresh GET then reads `ready`, so P5 settles `proceed` and the modal is never presented.
WHY: B3 build note 19; DEC-194 item 126

EDIT 22
OLD:
  - (R2, item 115; RA-138) With the intent `renew`, the renew erase line shows above the pair.
NEW:
  - (r3, DEC-203 AG4-B3-01 A, RA-148) The pair here is Decline + Try again, with equal geometry (DEC-074 OPEN, T9). Try again re-reads, with 0 grant POSTs. A grant is sent only from a question state.
  - (R2, item 115; RA-138; r3, AG4-B3-02) When `submit_error` was entered from `consent_stale`, the renew erase line shows above the pair.
WHY: DEC-203 AG4-B3-01 and AG4-B3-02 rows; B3 build notes 14 and 15

EDIT 23
OLD:
  - (R2, C-P5-6) It is one compensating call carrying the ambiguous grant's `requestId`. A confirmation settles `declined`. Anything else writes the marker (B3X-3) and settles `unknown`.
NEW:
  - (R2, C-P5-6) It is one compensating call carrying the ambiguous grant's `requestId`. (r3, RA-128, B3X-3 rule 1) The marker is written before that call. Any of the four confirmations clears it and settles `declined`. Anything else keeps it and settles `unknown`.
  - (r3, RA-145, DEC-203) Once an Agree's answer was not received in this presentation, every later Decline in it uses the compensating call with that `requestId`. That holds even after a Try again that re-read no grant and returned to the question state.
WHY: DEC-203 AG4-B3-04 and RA-145 rows

EDIT 24
OLD:
- **F10:** ConsentChoicePair, ConsentDocument, AiDisclosure (held slot), LegalLinks, Link, ReservedSlot,
NEW:
- **F10:** ConsentChoicePair, ConsentDocument, Link, ReservedSlot (r3, AG4-B3-06: AiDisclosure and LegalLinks are dropped; the held AI slot renders directly),
WHY: B3 build note 21

EDIT 25
OLD:
- (R2, §0.13) The document never describes learning from listening events in v1 (items 117 and 122).
NEW:
- (R2, §0.13) The document never describes learning from listening events in v1 (items 117 and 122).
- (r3, DEC-203 "Not ruled here") Open for the owner at M4, and not settled here:
  - `OPS-588`: the renew line and the document's erasure clause;
  - `OPS-589`: "only to choose music";
  - `OPS-590`: the learned-taste clause;
  - `OPS-591`: the two hash-scope lists;
  - `OPS-592`: the lab key `consent.notice.previewOnly` against the spec's `consent.notice.unavailable`;
  - `OPS-593`: `consent.title.renew`;
  - `OPS-594`: `consent.error.decline`.
WHY: DEC-203 "Not ruled here"; DEC-194 item 132

EDIT 26
OLD:
a row that Retry from `submit_error` sends 0 grant POSTs before the question state returns; `consentTextLockstep` (C-P5-3).
NEW:
a row that Retry from `submit_error` sends 0 grant POSTs before the question state returns; `consentTextLockstep` (C-P5-3). (r3) Plus these rows:
  - route intent `connectHealth` with a stale status → renew framing → `submit_error` shows the erase line (AG4-B3-02);
  - an ambiguous Agree, then Try again, then the question state, then Decline → 1 POST carrying `compensates` (RA-145);
  - `checking` with `superseded` → `ready` → `proceed`, with nothing presented (build note 19).
  - The lab fake `mobile/KokonadaHealth/src/design/lab/pages/P5/fakeConsentPort.ts` models all four confirmations.
WHY: DEC-203 AG4-B3-02 and RA-145 rows; B3 build note 19

EDIT 27
OLD:
- (R2) **Backend (held branch):** `shadow.consentHashLockstep`, the AI-line assertion in `consentVersionLockstep`, and `consentCompensatingWithdrawal`.
NEW:
- (R2) **Backend (held branch):** `shadow.consentHashLockstep`, the AI-line assertion in `consentVersionLockstep`, and `consentCompensatingWithdrawal`. (r3) Plus `shadow.consentCompensate` (RA-145, RA-147, item 126, item 127).
WHY: DEC-203 RA-145 and RA-147 rows; DEC-194 items 126 and 127

EDIT 28
OLD:
a second test account granted on another emulator meanwhile → P5-G's branch.
NEW:
a second test account granted on another emulator meanwhile → `superseded`: A's flag removed, B's grant stands (r3, item 126). (r3, AG4-B3-08, build note 20) The pre-M4 owed-flag run uses a build and a local backend made from the held branch's head. It taps no Agree (item 114), and the manifest records that build's SHA.
WHY: DEC-194 item 126; B3 build note 20

EDIT 29
OLD:
Recommend A (owner question 1).
NEW:
Recommend A (owner question 1).
- (r3) **Closed** by item 126 with option A (DEC-203 AG4-B3-04 row). `superseded` is C-P5-6's fourth branch, and `grantedAt` is dropped.
WHY: DEC-194 item 126; DEC-203 AG4-B3-04 row

EDIT 30
OLD:
Recommend A (owner question 2).
NEW:
Recommend A (owner question 2).
- (r3) **Closed** by item 127 with option A. The residual stays a TASKS row (§11).
WHY: DEC-194 item 127

EDIT 31
OLD:
The open part is P5-H.
NEW:
The open part is P5-H. (r3) Item 127 closes P5-H: at renewal too, the learned taste is kept.
WHY: DEC-194 item 127

EDIT 32
OLD:
It is recorded as a residual for the owner, with no copy change.
NEW:
It is recorded as a residual for the owner, with no copy change.
- (r3, AG4-B3-03) **Renewal, with health data from another phone after the renew grant.** The full purge runs, and the renew line understates it. It is the same residual as the first-grant one, and a TASKS row.
WHY: AG4-B3-03 (B3 build note 16; TASKS rows owed)
=== END B3/P5 charter edits ===

=== BEGIN B3/P6 charter edits ===
EDIT 1
OLD:
`GET /api/integrations/status` (`integrationsController.js:866-893`) gains `lanes:{garmin:{linked}, liveHr:{paired, lastSeenAt}}`.
NEW:
`GET /api/integrations/status` (`integrationsController.js:866-893`) gains `lanes:{garmin:{linked}}` (r3, DEC-203 AG4-B3-13 A, build note 11). There is no `liveHr` lane: the strap's status is local (§3).
WHY: DEC-203 AG4-B3-13 row; B3 build note 11

EDIT 2
OLD:
- **MB-048:** a 401 or 403 stops the feed and forgets the token, with a typed reason to the port (`health.off` for consent errors, `lost` otherwise). "Receiving" means the last accepted push is within DEC-087's limit.
NEW:
- **MB-048** (r3, build note 3, DEC-203 AG4-B3-11). The token rules:
  - a 401 forgets the token and re-mints once at the next allowed push; a second 401 shows refused;
  - a 403 `consent_*` closes the lane, with the typed reason `health.off`;
  - the mint is lazy and single-flight, at the first push the gate allows (B2 C-P2-4).
- (r3, DEC-203 AG4-B3-10 row, RA-146) The strap's states:
  - "Receiving" means the last strap reading on the phone is within DEC-087's limit, independent of any push;
  - "lost" means no reading within that limit;
  - "Refused" shows only after a push was attempted. It clears on the next accepted push or a re-consent;
  - `health.off` may also come from ConsentPort's status read;
  - with Live off and a fresh reading, the strap reads "Connected · Last signal".
WHY: DEC-203 AG4-B3-10 and AG4-B3-11 rows; B3 build notes 3 and 10

EDIT 3
OLD:
- (R2, item 116; CA-B3W1-01, RA-126, RR-B3W1-9) Item 116 rules the narrow reading of item 109. The strap's push to the server stays, to choose music only, under the health consent.
NEW:
- (R2, item 116; CA-B3W1-01, RA-126, RR-B3W1-9) Item 116 rules the narrow reading of item 109. The strap's push to the server stays, to choose music only, under the health consent. (r3, item 124; DEC-203 AG4-B3-11 A) The push runs only while B2's effective Live mode is on, or once on a heart press (C-P2-4's split). While the lane is armed, reading on the phone continues.
WHY: DEC-194 item 124; DEC-203 AG4-B3-11 row

EDIT 4
OLD:
- (R2, B3X-3) The lane start and the `whr_` mint pass `healthReadAllowed(uid)`.
NEW:
- (R2, B3X-3) The lane start and the `whr_` mint pass `healthReadAllowed(uid)`.
- (r3, DEC-203 AG4-B3-12, build note 6) `liveHr.ts` gains `AppState` handling. On background, the Bluetooth link stops and the companion association stays. On active, it reconnects by address when armed. No foreground service and no notification (DEC-064).
- (r3, build note 8) This PR is lane PR L2. It lands after L1 (B2's C-P2-4 + the item-124 split + C-P6-4 + `healthReadGate.ts`). No other PR edits `liveHr.ts`, `restFallback.ts` or `healthLane.ts` in parallel.
- (r3, build notes 10 and 12) `connectModel` and `laneOutcomes` rows:
  - paired + Live off + a fresh on-phone reading → receiving ("Connected · Last signal");
  - no reading within the limit → lost;
  - refused only after an attempt;
  - Live on with a 403 consent push → `health.off`;
  - connect mode, the first on-phone reading → resolves after the hold, with 0 `/watch` requests.
- Pin: `mobile/KokonadaHealth/src/__tests__/shadow.liveHrSendsOnlyWhenLive.test.ts` (round-2 resilience co-sign).
WHY: DEC-203 AG4-B3-12 and AG4-B3-10 rows; B3 build notes 6, 8, 10 and 12

EDIT 5
OLD:
- (R2, RA-129, B3X-3) The switch and the owed marker are one gate, `healthReadGate.ts` (C-P5-7), which this PR lands, together with `healthLane.evaluate` (`healthLaneServices.ts`) as a gated start. `shadow.healthReadGateCoverage` lists every start.
NEW:
- (R2, RA-129, B3X-3) The switch and the owed marker are one gate, `healthReadGate.ts` (C-P5-7), which this PR lands, together with `healthLane.evaluate` (`healthLaneServices.ts`) as a gated start. `shadow.healthReadGateCoverage` lists every start. (r3, build notes 4, 7 and 8) It lands in lane PR L1, with B2's C-P2-4 and the item-124 split. The gate also covers the push start and `lane.oneShot()`, and `restFallback.ts` never ticks while `pushDemand` is false.
WHY: B3 build notes 4, 7 and 8; DEC-203 AG4-B3-11 row

EDIT 6
OLD:
- Spotify disconnect, server-first;
NEW:
- Spotify disconnect, server-first, except for C-P6-5 below (r3, item 129);
WHY: DEC-194 item 129; CA-B3W2-05

EDIT 7
OLD:
- the music fence (`backend/app/services/wearable/garminMusicFence.js:25`, DEC-047).
NEW:
- the music fence (`backend/app/services/wearable/garminMusicFence.js:25`, DEC-047).

**C-P6-5** (r3, item 129, CA-B3W2-05; to main; J5; T6, so owner (b) unless an approved plan names the step; it joins CMP-139's HALT).
- File: `backend/app/services/privacy/spotifyErasure.js`, plus `backend/app/services/privacy/providerContentErasure.js` if that is where the session fields are cleared.
- A Spotify disconnect also erases the skip fields recorded on Spotify sessions (Spotify Developer Policy I.1.2).
- The header comment (`:10`, "Kokonada's own record of each moment (mood, taps, activity, skips) stays") changes with it.
- G9 names the fields from the models at the head.
- Test: a seeded Spotify session with skips → none after `purgeSpotifyData`; a YouTube session's skips are unchanged.
- It lands before the owner's item-59 disconnect.
WHY: DEC-194 item 129; CA-B3W2-05 (DEC-203 rows row)

EDIT 8
OLD:
| Strap row | `/watch/status` (`connected`, `lastSeenAt`) and the chosen device's sanitised label
NEW:
| Strap row | (r3, AG4-B3-13 A, build note 11) local only: the `koko.liveHr.<uid>.device` key and the last strap reading on the phone (states per C-P6-2), and the chosen device's sanitised label
WHY: DEC-203 AG4-B3-13 row; B3 build note 11

EDIT 9
OLD:
No Garmin surface passes G5 until Garmin's brand PDFs are read |
NEW:
No Garmin surface passes G5 until Garmin's brand PDFs are read. (r3, CA-B3W2-04; CMP-060) In every build beyond the lab with no official tile from the asset manifest, the "More readings" section and the Garmin block are absent, with no `unconfigured` row. CMP-052's 30-day notice still applies before any Garmin data appears |
WHY: CA-B3W2-04 (DEC-203 rows row)

EDIT 10
OLD:
  - (R2, RA-131) If X-3 shows that a revocation in Settings kills the process, the revoked state is derived at boot (`getGranted` compared with the stored requested set) instead of on foreground.
NEW:
  - (R2, RA-131) If X-3 shows that a revocation in Settings kills the process, the revoked state is derived at boot instead of on foreground. (r3, AG4-B3-15, build note 12) It reads the existing `koko.liveHr.<uid>.link` (`liveHrSwitch.ts:26`): linked here ∧ `getGranted` empty → revoked. The stored requested set is the static manifest list and cannot tell revoked from never granted. No new key and no REG-206 entry.
WHY: B3 build note 12

EDIT 11
OLD:
  - connecting; receiving; refused (health.off); lost;
NEW:
  - connecting; receiving; (r3, DEC-203 AG4-B3-10 row) connected · last signal (Live off, with a fresh reading on the phone); refused (health.off, only after a push was attempted); lost;
WHY: DEC-203 AG4-B3-10 row

EDIT 12
OLD:
  - unconfigured (`error=garmin_unconfigured`);
NEW:
  - unconfigured (`error=garmin_unconfigured`), (r3, CA-B3W2-04) in the lab and on X-3 only;
WHY: CA-B3W2-04

EDIT 13
OLD:
- (R2, RA-135) **Disconnect Dialogs** (strap, Garmin, Spotify) carry the open guard (§0.7). A double Disconnect makes one DELETE.
NEW:
- (R2, RA-135) **Disconnect Dialogs** (strap, Garmin, Spotify) carry the open guard (§0.7). A double Disconnect makes one DELETE.
- (r3, RA-150) The disclosure Dialogs `connect.hc.disclosure` and `connect.strap.disclosure` carry the open guard too. A double tap on Set up or Pair within 100 ms → 0 chooser calls and 0 Health Connect sheets.
WHY: RA-150 (DEC-203 rows row)

EDIT 14
OLD:
Never at boot (H2-8), and never before `proceed` (QA-099).
NEW:
Never at boot (H2-8), and never before `proceed` (QA-099). (r3, item 130) After that, the Health Connect history sync continues under the health consent. Item 124 does not reach it, and the consent text and the Data safety form say so.
WHY: DEC-194 item 130; CA-B3W2-03

EDIT 15
OLD:
→ connect by address → the live-HR token, which the server gates on consent → stream.
   - (R2, item 116) The stream goes to Kokonada's server only to choose music, under the health consent. The disclosure says so, and that readings are kept for up to 90 days (§0.13). Its background sentence follows P6-H.
NEW:
→ connect by address → readings on the phone. (r3, item 124, build note 3) No token is minted at pairing. The live-HR token, which the server gates on consent, is minted at the first push the gate allows. Pushes run only while Live is on, or once on a heart press.
   - (R2, item 116) The stream goes to Kokonada's server only to choose music, under the health consent. The disclosure says so, and that readings are kept for up to 90 days (§0.13). Its background sentence follows P6-H. (r3) P6-H is A: nothing is sent while Kokonada is in the background. What the disclosure says, the background sentence included, is the owner's at M4 (`OPS-595`, `OPS-589`; DEC-194 item 134).
WHY: DEC-194 items 124 and 134; DEC-203 AG4-B3-11 and AG4-B3-12 rows; B3 build note 3

EDIT 16
OLD:
  - `connect.hc.desc` (all five types and about 6 months of history; the origin "Health Connect on this phone");
NEW:
  - `connect.hc.desc` (all five types and about 6 months of history; the origin "Health Connect on this phone");
    - (r3, items 124 and 130; CA-B3W2-03) It says that the history is synced under the health consent (item 130), and that the near-live fallback sends only while Live is on (item 124). Its wording is the owner's at M4 (`OPS-595`).
WHY: DEC-194 items 124 and 130; CA-B3W2-03

EDIT 17
OLD:
The v1 phrase "only from the strap you choose" is dropped (P6-G B). The background sentence follows P6-H.
NEW:
The v1 phrase "only from the strap you choose" is dropped (P6-G B). The background sentence follows P6-H. (r3, item 124, CA-B3W2-03, DEC-203 AG4-B3-12) The trigger they name is item 124's: Live on, or a heart press. The background sentence states that nothing is sent while Kokonada is in the background (P6-H A). The words are the owner's at M4 (`OPS-595`, DEC-194 item 134).
WHY: DEC-194 items 124 and 134; CA-B3W2-03; DEC-203 AG4-B3-12 row

EDIT 18
OLD:
  - `connect.health.off`, `.stale`.
NEW:
  - `connect.health.off`, `.stale`.
- (r3, DEC-203 "Not ruled here") Open for the owner at M4:
  - `OPS-593`: `connect.health.stale`;
  - `OPS-595`: the trigger, baseline and estimate in `connect.hc.desc` and the strap lines;
  - `OPS-596`: `connect.disconnect.garmin.body` and BE-031;
  - `OPS-597`: `connect.strap.locationOff` and `connect.moodOnly.desc`.
WHY: DEC-203 "Not ruled here"; DEC-194 item 132

EDIT 19
OLD:
  - the per-uid sync keys; the lane-rule test (P6-G);
NEW:
  - the per-uid sync keys; the lane-rule test (P6-G), with item 124's cases (r3, AG4-B3-14): the Health Connect fallback and the strap send nothing with Live off, and send with Live on or on a heart press;
WHY: AG4-B3-14 (B3 build note 13)

EDIT 20
OLD:
`shadow.dialogOpenGuard` on each Disconnect.
NEW:
`shadow.dialogOpenGuard` on each Disconnect and (r3, RA-150) on each disclosure Dialog; (r3, RA-146) `shadow.liveHrSendsOnlyWhenLive` and C-P6-2's `connectModel` rows.
WHY: RA-150; DEC-203 AG4-B3-10 row (RA-146)

EDIT 21
OLD:
  - (R2, P6-H) With the screen off for 10 minutes during a strap session, the local log records whether pushes continue. The background sentence is written from that evidence.
NEW:
  - (R2, P6-H; r3, DEC-203 AG4-B3-12, build note 9) Live off for 10 minutes with a strap paired → 0 `/watch/hr` requests, and Body shows the on-phone number. Screen off with Live on → 0 pushes after the background edge, and pushes resume on return.
WHY: DEC-203 AG4-B3-12 row; B3 build note 9

EDIT 22
OLD:
- (R2, item 116; RA-127) Item 116 keeps both lanes possible, so B stands. It needs a DEC-142 record. The spec's copy is redrafted for B, and the lane-rule test is written against that record.
NEW:
- (R2, item 116; RA-127) Item 116 keeps both lanes possible, so B stands. It needs a DEC-142 record. The spec's copy is redrafted for B, and the lane-rule test is written against that record.
- (r3, item 124, build note 4) Under item 124, the Health Connect lane's 3-minute push runs only while Live is on. So the intent of "updates every few minutes while a session runs" becomes "while Live is on". The words are the owner's at M4 (`OPS-595`).
WHY: DEC-194 item 124; B3 build note 4

EDIT 23
OLD:
Recommend C.
NEW:
Recommend C.
- (r3) **Re-ruled A** (DEC-203 AG4-B3-12; the owner's own ruling by item 135). Under item 124 nothing is sent once Kokonada leaves the foreground. So the strap's Bluetooth link stops on background and reconnects by address on return (C-P6-2). No foreground service, no Play declaration and no notification (DEC-064). The round-1 recommendation of C is withdrawn. The disclosure sentence is the owner's at M4 (`OPS-595`).
WHY: DEC-203 AG4-B3-12 row; DEC-194 items 134 and 135
=== END B3/P6 charter edits ===

=== BEGIN B3/P8 charter edits ===
EDIT 1
OLD:
  - `Icon/Icon.tsx`
- (planned, DT-10) icons.
- (W1) `stateVocabulary.ts` leaves P8's SHARED BASE under P8-D B.
NEW:
  - `Icon/Icon.tsx`
  - (r3, AG4-B3-17, build note 21) `VoiceText/VoiceText.tsx` (the empty title)
- (r3, AG4-B3-17, build note 21) P1's down-banner signal, through (planned) `mobile/KokonadaHealth/src/app/ports/shell.ts` or `useChromeRects` (listed above). The spec hides the refresh line while P1's down banner shows. G9 re-declares the SHARED BASE from madge.
- (planned, DT-10) icons.
- (W1) `stateVocabulary.ts` leaves P8's SHARED BASE under P8-D B.
WHY: B3 build note 21; AG4-B3-17

EDIT 2
OLD:
- **F10:** EmptyState, ErrorState, InlineNotice, ProgressText, Skeleton (static), StatusMark, TopBar (root), Heading, Button, Icon, ScreenFrame, Text and Announcer.
NEW:
- **F10:** EmptyState, ErrorState, InlineNotice, ProgressText, Skeleton (static), StatusMark, TopBar (root), Heading, Button, Icon, (r3) VoiceText, ScreenFrame, Text and Announcer.
WHY: B3 build note 21; AG4-B3-17
=== END B3/P8 charter edits ===

=== BEGIN B3/P9 charter edits ===
EDIT 1
OLD:
- (R2) Item 106 is now on main at `5d36d02`. Items 113, 119 and 123 are in no repo file (P5 §0.9).
NEW:
- (R2) Item 106 is now on main at `5d36d02`. Items 113, 119 and 123 are in no repo file (P5 §0.9). (r3) #317 records them, with items 124 to 135 (P5 §0.9).
WHY: DEC-194 items 108–135 (#317)

EDIT 2
OLD:
  - (planned) `mobile/KokonadaHealth/src/app/adapters/preferencesAdapter.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`
NEW:
  - (planned) `mobile/KokonadaHealth/src/app/adapters/preferencesAdapter.ts`
  - (r3, AG4-B3-18, build note 21) (planned) `mobile/KokonadaHealth/src/app/ports/integrations.ts` and (planned) `mobile/KokonadaHealth/src/app/adapters/integrationsAdapter.ts`, for Manage access and the Connections summary
  - (planned) `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`
WHY: B3 build note 21; AG4-B3-18

EDIT 3
OLD:
  - `StatusMark/StatusMark.tsx`
  - `ReservedSlot/ReservedSlot.tsx`
NEW:
  - `StatusMark/StatusMark.tsx`
  - (r3, AG4-B3-18) `Skeleton/Skeleton.tsx` (the pending identity)
  - `ReservedSlot/ReservedSlot.tsx`
WHY: B3 build note 21; AG4-B3-18

EDIT 4
OLD:
- Garmin attribution travels with Garmin rows.
NEW:
- Garmin attribution travels with Garmin rows. (r3, CA-B3W2-04) CMP-052's 30-day notice applies before any Garmin data appears in the export.
WHY: CA-B3W2-04 (DEC-203 rows row)

EDIT 5
OLD:
The local feed stops at confirm (MB-049) |
NEW:
The local feed stops at confirm (MB-049). (r3, DEC-203 "Not ruled here") Whether the confirm names learned taste is the owner's at M4 (`OPS-590`, DEC-194 item 133). The notes clause is `OPS-598` |
WHY: DEC-203 "Not ruled here"; DEC-194 item 133

EDIT 6
OLD:
| Connections | a summary row from C-P6-1's lanes (never `biometricProvider`) → `P6.integrations` |
NEW:
| Connections | a summary row through IntegrationsPort (never `biometricProvider`) → `P6.integrations`. Garmin comes from C-P6-1's `garmin:{linked}`; (r3, AG4-B3-13 A, build note 11) the strap comes from the local `koko.liveHr.<uid>.device` key and the last on-phone reading |
WHY: DEC-203 AG4-B3-13 row; B3 build note 11

EDIT 7
OLD:
- **Bound:** `legal.privacyContact`.
NEW:
- **Bound:** `legal.privacyContact`.
- (r3, DEC-203 "Not ruled here") Open for the owner at M4:
  - `OPS-590`: the withdraw confirm's learned-taste clause;
  - `OPS-593`: `you.health.status.stale`;
  - `OPS-598`: the notes clause;
  - `OPS-599`: `you.rights.desc` and `you.delete.desc`.
WHY: DEC-203 "Not ruled here"; DEC-194 items 132 and 133

EDIT 8
OLD:
a `youModel` row (an owed marker with the server answering granted → `you.withdrawing`, never On);
NEW:
a `youModel` row (an owed marker with the server answering granted → `you.withdrawing`, never On); (r3, AG4-B3-19, item 126) a `youModel` row with an owed flag: `settleOwed()` → `superseded`, the flag cleared, a re-read → `granted`, so the row reads On;
WHY: AG4-B3-19; DEC-194 item 126; B3 build note 19
=== END B3/P9 charter edits ===

=== BEGIN B3/P14 charter edits ===
EDIT 1
OLD:
  - `Heading/Heading.tsx`
  - `Icon/Icon.tsx`
- (W1, B1 §0.1)
NEW:
  - `Heading/Heading.tsx`
  - `Icon/Icon.tsx`
  - (r3, AG4-B3-21, build note 21) `Sheet/Sheet.tsx` (the one-licence Sheet). G9 re-declares the SHARED BASE from madge.
- (W1, B1 §0.1)
WHY: B3 build note 21; AG4-B3-21

EDIT 2
OLD:
R, in Garmin's own trademark-notice form, only while a Garmin surface ships.
NEW:
R, in Garmin's own trademark-notice form, only while a Garmin surface ships (r3, CA-B3W2-04: beyond the lab, only with the official tile from the asset manifest; otherwise it is absent, like P6's Garmin block).
WHY: CA-B3W2-04

EDIT 3
OLD:
- **F10:** MedicalDisclaimer (content variant), LegalNotice, Link, ListRow, ReservedSlot, InlineNotice, TopBar, Heading, Icon, ScreenFrame, Text and Announcer, plus P12's BrandMark. No new component.
NEW:
- **F10:** MedicalDisclaimer (content variant), LegalNotice, Link, ListRow, ReservedSlot, InlineNotice, TopBar, Heading, Icon, (r3) Sheet, ScreenFrame, Text and Announcer, plus P12's BrandMark. No new component.
WHY: AG4-B3-21

EDIT 4
OLD:
- **Bound:** `legalLinks.ts` and `legal.privacyContact`.
NEW:
- **Bound:** `legalLinks.ts` and `legal.privacyContact`.
- (r3, DEC-203 "Not ruled here") Open for the owner at M4 and G12F: `OPS-600` (`about.whatItIs`) and `OPS-601` (`about.accessibility.statement`).
WHY: DEC-203 "Not ruled here"; DEC-194 item 132
=== END B3/P14 charter edits ===

FORKS (each is non-legal and the orchestrator's under DEC-142; the edits above cite them and settle none of them)

**FK-B2-1 · What the lane is told to send between L1 and C-P2-3 (a second-order effect of item 124's split).**
L1 adds `lane.setPushDemand`, but the effective Live mode arrives only with C-P2-3. C-P2-3 itself waits on B3's C-P5-5. If L1 lands on main with the demand defaulting to false, the v1 Live heart-rate path on main stops sending until C-P2-3 lands.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. L1's composition root (`prodBootstrap.ts`, J5) injects v1's existing Live preference ∧ foreground as an interim demand; C-P2-3 replaces it with the effective mode** | item 124 holds from L1 on (Live off sends nothing); v1 Live keeps working | `prodBootstrap.ts`, `healthLane.ts` (J5, J13) | one interim wire, removed by C-P2-3 | high | the interim ignores grant and owed (the lane's armed gate still covers both) |
| B. L1 and C-P2-3 land as one PR | no interim | J5 + J13 + J2 + `playbackServices.ts` in one diff, blocked on C-P5-5 | none | medium | a large PR that waits on B3's held work |
| C. The demand defaults to false; Live is dead on main until C-P2-3 | the simplest | L1 only | none | high | the owner's own v1 Live is broken between merges |

Recommend **A**.

**FK-B2-2 · How "owner only" is enforced for `receipt.basis.favorites` and `receipt.kind.familiar` (item 125).**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. By construction under item 34: only the owner has a Spotify link, so only his sets carry the codes. A receiptModel test pins that a no-provider set carries neither code. Revisit at `OPS-587` before Spotify reaches anyone else** | no new mechanism | the receiptModel test | none | high | holds only while item 34 holds; `OPS-587` must fire first |
| B. The server omits both codes unless the user is in an owner allow-list (env) | explicit | `biometricHandler.js`, a new env var (T8) | an allow-list | medium | a misconfigured env shows or hides them |
| C. A client flag | none | the client | a spoofable rule | high | wrong layer |

Recommend **A**.

**FK-B2-3 · The source and shape of P7's Garmin device-model fact (CA-B2-21).**
I did not read whether any stored Garmin data holds a device model.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. `sources.garminDevice: {model: string\|null}`, filled only from what the server already stores; null → "Garmin"** | additive; no new collection | `pulseController.js`, `pulse.test.js` (J3, J13; T8) | none | high | null always, if nothing is stored (still compliant) |
| B. A new stored field taken from the Garmin API at link time | an exact model | `User`/credential model (J4), the backfill (T4, owner (c)) | medium | medium | new personal data |

Recommend **A**, with G9 verifying the source. B only by an owner (c) PR.

**FK-B3-1 · How C-P5-6 serialises its check and its write per user (build note 18).**
A plain Mongo transaction does not stop write skew between two inserts of different documents. A per-user conflict point is needed.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. A per-user Redis lock with a TTL, which both the grant POST and the compensate take (C-P9-1's pattern); fails closed when Redis is down (answer 503; the client keeps the marker and retries)** | no schema change | `consent.js`, `consentController.js` (J12, J3), tests on `backend/tests/helpers/realRedis.js` | low | high | a TTL that expires mid-call; mitigate with a TTL well above the server's own bound plus a fencing re-check |
| B. A transaction that also bumps a per-user counter, so both writers conflict | strict | the `User` model (J4; T4 for a new schema path), replica-set tests | medium | medium | a schema change that needs owner (c) |

Recommend **A**.

**FK-B3-2 · Where RA-145's tombstone lives.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. A `ConsentRecord` row | no new collection | `ConsentRecord.js` | — | medium | `latestFor` (pinned, unchanged) would read it as the latest record and break status reads |
| **B. A new `ConsentTombstone {userId, requestId, at}` collection with a TTL index** | clean; `latestFor` untouched | new model (J4, J13; T4, T5, T8; owner (b) for the index and (c) for the path); the deletion cascade | low | high | a TTL shorter than a hung request; set it from the longest request lifetime |
| C. A capped array on `User` | no new collection | `User.js` (J4, T4) | medium | medium | contention on the user document |

Recommend **B**. Its retention is the owner's in the PR that builds it (RR317-9).

STALE (artefacts each page's edits make stale)
- **B2/P2:**
  - `docs/design-v2/pages/B2/P2/spec.md`: §3 says "No auto-open" (AG4-B2-01); §10 needs P2-05's log, P2-14 re-sized for `session.heart.explain`, and P2-35; the strip min-height; the {More, end-of-queue} gate rows.
  - `docs/design-v2/pages/B2/P2/brief.md`.
  - `docs/design-v2/pages/B2/gates.json`: P2/P3/P4 HALT and pre-distribution rows, CMP-018 on P3 and P4, the declared PAGE SLICE and SHARED BASE.
  - Designer verdict `0008-G4-designer-r2-596b10016ed4.md`: void for P2-14 (CA-B2-16).
  - B3 P5 and P6 charters, which cite C-P2-4's `open` (now consistent).
- **B2/P3:** `P3/spec.md` (`PlaybackPort.moreLikeThis`, the restrictions `toggle` lab-only, the pinned now-playing row, the `positionClock` stop line; the `showsNowPlaying` word and `playbackEvents.ts`, per R-P3-1 and R-P3-2), `P3/brief.md`, `gates.json` (CMP-018/DEC-039).
- **B2/P4:** `P4/spec.md` (owner-only lines, `openHcPermissions()`, the Garmin credit wording, the `CoverArt` import), `P4/brief.md`, `gates.json` (SectionRail out, CoverArt in, CMP-018).
- **B2/P7:** `P7/spec.md` (the RA-114 error row and its capture, the "Garmin {model}" one-listing fixture, `MetricRow`, P7-24), `P7/brief.md`, `gates.json` (PAGE SLICE and SHARED BASE, the Garmin cutover condition), C-P7-1's contract test plan.
- **B3/P5:**
  - `B3/P5/spec.md`: §0.11 removal and retry, §1 P5-G and `grantedAt` struck, §3 tuple without notice keys, §4 `submit_error` pair and the `declining` row, the §9 document row, P5-15.
  - `B3/P5/brief.md`; `B3/gates.json` (SHARED BASE).
  - `B3/P6/spec.md` (P6-27) and `B3/P9/spec.md` (P9-22), which cite P5 §0.11.
  - The lab `fakeConsentPort.ts` plan.
- **B3/P6:** `B3/P6/spec.md` (strap states and the "Connected · Last signal" capture, receiving, the P6-10 disclosure-Dialog double tap, P6-09 `health.stale` per RA-152, Garmin `unconfigured`, G11P), `B3/P6/brief.md`, `gates.json` (C-P6-5 joins CMP-139), `B3/P9/spec.md` (Connections summary), and `B2/P2/spec.md` and `B2/P7/spec.md` where they say "lane open".
- **B3/P8:** `gates.json` (SHARED BASE); `B3/P8/brief.md`. The spec already uses VoiceText.
- **B3/P9:** `B3/P9/spec.md` (the `superseded` youModel row, the Connections source), `B3/P9/brief.md`, `gates.json` (SHARED BASE).
- **B3/P14:** `B3/P14/spec.md` (the Garmin line condition; RA-151's path text), `gates.json` (SHARED BASE).
- **Both batches:** the round-2 G0 architect verdicts (`B2/verdicts/0007-…`, `B3/verdicts/0007-…`), as the text of record, are superseded by these charter edits.

AUTHORED: B2 charters r3 @ eb6b0c9094bc708ae57deff1e79999e6728b7f63; B3 charters r3 @ 03ecfd9d554fdc7a5b4053357ec1039cfc838bc1