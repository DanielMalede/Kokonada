G4 co-sign (feasibility), batch B3 (P5, P6, P8, P9, P14), round 2, wave 2. Input SHA `4bc06ef61f4541815983d8ce86d555785bf6bfb3`.

**Verdicts: P5 and P6 REVISE; P8, P9 and P14 SIGN.** The REVISE findings each come with a written fix in the build notes below. If the orchestrator adopts those notes as the amendment of record (the DEC-201 pattern used for B2), no third round is needed. That choice is his, or the owner's, under the two-round rule.

I checked the round-2 specs (`Kokonada-private/design-v2/B3_round2/designer_G4_R2_at_4bc06ef.txt`) against my round-2 charters (`Kokonada-private/design-v2/B3_round2/architect_G0_R2_at_4bc06ef.txt`). I also applied the owner's items 124, 126 and 127 (`Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`, Rounds 29–30) and DEC-201's draft (`Kokonada-private/design-v2/B2_round2/DEC-201-draft.md`).

**What I read in code** (worktree `.claude/worktrees/v2-b1`; I have no shell, so I could not confirm its HEAD equals the dispatch SHA):
- `mobile/KokonadaHealth/src/health/liveHr.ts:24-36`: uses Bluetooth when the permission is already granted, otherwise the Health Connect fallback.
- `mobile/KokonadaHealth/src/health/restFallback.ts:7,44-69`: the fallback pushes once at start, then every 3 minutes.
- `mobile/KokonadaHealth/src/health/healthLane.ts:139-150`: `startFeed` (which mints `whr_`) runs whenever the gate is open and `allowStart` is set.
- `mobile/KokonadaHealth/src/health/healthLaneServices.ts:14`: boot calls `evaluate({allowStart:true})`.
- `mobile/KokonadaHealth/src/health/liveHrSwitch.ts:26`: the per-uid `koko.liveHr.<uid>.link` key.
- `mobile/KokonadaHealth/src/health/healthSync.ts:106-115`: uploads six months of `heart_rate` samples, among other types, on a 12 h throttle.
- `backend/app/sockets/biometricHandler.js:684-708,2272-2297`: a heart request uses the 30-minute stored average first, then the socket's `stableHR`, then the number the client sent.

So today, heart rate leaves the phone from boot whenever the lane is open, with no link to Live.

---

## 1. Findings

### P5 (Consent)

**AG4-B3-01 · S1 · fails P5's line.** The spec and the charter give `submit_error` different behaviour and different grant contracts.
- Spec: Agree in `submit_error` is the retry and re-sends the grant, the notice is inside the hash, and the client declares `(version, locale, intent, notice key)`. `textRevision` is gone.
- Charter C-P5-3 and §4 (item 120): Retry only re-reads and never re-sends a grant. A grant is sent only from a question state. The tuple is `{clientVersion, locale, intent, textRevision}`.
- `consentModel.ts` is in the PAGE SLICE and cannot be built both ways. The grant body is a T4 schema path. Dropping `textRevision` breaks item 120's rule that a wording-only change adds a revision.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. The charter's rule.** In `submit_error` the pair is Decline + "Try again" (same geometry, so DEC-074 holds). Try again re-reads, then settles `proceed` or returns to the question state with the notice gone. Tuple `{clientVersion, locale, intent, textRevision}` | A grant is only ever sent from the steady screen. Both readings of item 120 give the same hash, so no owner question | `consentModel.ts`, spec §3, §4 and §9 | none | high | Agree takes one more press after an error. That favours refusal, which is permitted |
| B. The spec's rule. Agree re-sends with the same `requestId`; the notice key joins the tuple; `textRevision` must be put back | One press fewer | The C-P5-3 archive grows by notice variants per (version, locale, intent, revision); the C-P5-6 tests | medium | high | It depends on the designer's reading of item 120 ("the notice is above the buttons"). That is the owner's to confirm, so it means a new owner question |

Recommend A. It is the orchestrator's under DEC-142, because A satisfies every reading of item 120.

**AG4-B3-02 · S2 · fails P5's line.** The erase line is chosen by route intent (`renew`), when it should follow the machine's state.
- P6 Set up and P2 can open P5 with `connectHealth` while the grant is stale. The pre-check then lands on `consent_stale` with renew framing, and a Decline after an ambiguous submit erases the earlier period's readings and baseline.
- Under the spec, that person sees the first-time notice with no erase line, which breaks item 115 and item 127.
- Fix: `consent.error.submit.renew` shows whenever `submit_error` was entered from `consent_stale`. The declared `intent` in the tuple is the framing on screen (`renew`), never the route's intent. Add a `consentModel` row: route intent `connectHealth` + stale status → renew framing → `submit_error` shows the erase line.

**AG4-B3-03 · S2 · item 127.** The renew line and the document still say that learned taste is erased.
- Today `consent.error.submit.renew` says "…deletes the readings, baseline and learned taste…". Spec §4's `declining` row and the §9 document row say the same.
- Fix: both name only the readings and the personal baseline from the earlier period, and that is all they say (item 127).
- No server change is needed. C-P5-6's item-118 condition was never limited to a first grant, so P5-H A is the charter as written.
- Residual (TASKS row): on two phones, if health data arrives after the renew grant, the full purge runs and the line under-states it. This is the same residual as the first-grant one in charter §11.

**AG4-B3-04 · S2 · item 126.** The spec's P5-G mechanism is superseded.
- The spec proposes `grantedAt` on `GET /api/consent/status` (T8). The charter's C-P5-6 `compensates: <requestId>` decides atomically on the server, with no change to the status DTO.
- Fix: the spec drops the `grantedAt` proposal. Spec §0.11 drops "until the server confirms there is no consent". The confirmations are now `compensated`, `notRecorded`, `alreadyWithdrawn` and `superseded`. Each one clears the flag.

**AG4-B3-05 · S3.** Spec §0.11 defines `healthReadAllowed(uid)` as "a current grant + the read switch + no flag".
- Charter B3X-3 rule 2: the gate is synchronous and checks presence only. It is the marker, plus the Health Connect read switch for Health Connect reads only. The grant is checked by the lane's fresh GET.
- As written, the spec would block the strap when the Health Connect read switch is off, and it implies a network call inside a synchronous gate. Fix the wording to the charter.

**AG4-B3-06 · S3 · my charter's defect.** P5's privacy link and its component list.
- Charter §3 still says "LegalLinks … only while `PRIVACY_POLICY_HOSTED`". The spec uses `openLegalDoc('privacy')` (items 88 and 89), which matches the P9 and P14 charters.
- P5's SHARED BASE must add B1's shell port (`mobile/KokonadaHealth/src/app/ports/shell.ts`) and drop `AiDisclosure` and `LegalLinks`. The spec, rightly, renders the held slot directly so the text matches the hash byte for byte.
- G9 re-declares the SHARED BASE from madge. Whether the link renders before hosting is compliance's call at G5.

**AG4-B3-07 · S3.** The two hashed-region lists differ.
- The spec adds the privacy link's label. The charter names the controller and contact lines, which the spec keeps inside the document.
- Fix: the archive scope is the union of the two lists. `consentTextLockstep` asserts `PRIVACY_POLICY_LABEL` per locale, so a change to that bound constant forces an archive revision.

**AG4-B3-08 · S3.** The pre-M4 X-3 owed-flag run is not runnable on main's backend.
- `compensates` (C-P5-6) and `consentOwedWithdrawal.ts` are on the held branch.
- Fix: that X-3 run uses a build and a local backend made from the held branch's head. It taps no Agree, so item 114 holds. Record the build's SHA in the manifest.

**AG4-B3-09 · S3.** The lab-only key is `consent.notice.unavailable` in the spec and `consent.notice.previewOnly` in the charter. Use the spec's name; I correct the charter.

### P6 (Connect services)

**AG4-B3-10 · S1 · item 124 · fails P6's line.** "Receiving" as specified can no longer be true.
- RA-108 defines receiving as "the last accepted push is within DEC-087's limit". Under item 124 nothing is pushed while Live is off, so a healthy, paired strap would read `lost`.
- Fix:
  - receiving = the last strap reading on the phone is within DEC-087's limit;
  - lost = no reading on the phone within that limit;
  - "pushes refused" (MB-048, a 401 or 403) shows only after a push was attempted, and clears on the next accepted push or a re-consent;
  - `health.off` may also come from ConsentPort's status read, not only from a refused push.

**AG4-B3-11 · S1 · item 124 · fails P6's line.** The lane contract must split reading from sending (C-P6-2, C-P6-4 and B2's C-P2-4). The mechanism is the architect's (DEC-201).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. The send gate is the effective Live mode from B2's C-P2-3 (stored ∧ foreground ∧ ready ∧ lane open ∧ grant current ∧ no owed flag), or a pending heart request** | One source of truth. Nothing leaves the phone in the background, which matches the server's `live_mode false` on background (B2 RA-54) | `healthLane.ts`, `liveHr.ts`, `restFallback.ts`, `biometricsWiring.ts` (J5, J13); the composition root injects the demand | low | high | A pocket run with the screen off has no live adaptation. B2's RA-54 already made that cut |
| B. The send gate is the stored Live preference | Pushes go on in the background while the process lives | the same files | medium | high | Readings are stored while the server's Live is off and they choose no music. That conflicts with item 116's "only to choose music" |

Recommend A. A second-order effect: B2's C-P2-4 verdict `open` ("a feed is running") must become "armed" (opt-in ∧ current grant ∧ `healthReadAllowed`), whether or not anything is being sent. Otherwise effective Live and the lane wait on each other.

**AG4-B3-12 · S2 · fork P6-H (non-legal) is re-ruled by item 124.** Under AG4-B3-11 A, nothing is sent once Kokonada leaves the foreground.
- I now recommend P6-H **A**: the strap's Bluetooth link stops on `AppState` background and reconnects by address on return. The disclosure says "only while Kokonada is open and Live is on". This withdraws my round-1 recommendation of C.
- No foreground service, no Play declaration, no notification (DEC-064 holds).
- The G11P screen-off item changes: 10 minutes with the screen off and Live on → 0 `/watch/hr` requests after the background edge; pushes resume on return.

**AG4-B3-13 · S2 · contract C-P6-1 (T8-adjacent; the field is not yet built).** `lanes.liveHr {paired, lastSeenAt}` misleads under item 124.
- With the mint deferred, the server's `paired` and `lastSeenAt` move only while Live is on.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. C-P6-1 carries `garmin:{linked}` only. The strap's status is local: the `koko.liveHr.<uid>.device` key and the last reading on the phone** | No field that nobody consumes; a smaller DTO change | C-P6-1 and its test; P9's Connections summary; `/watch/status` moves to "declared not consumed" | none | high | none known |
| B. Keep `liveHr` in the DTO, and the phone ignores it | none | the same | a dead field (QA-093) | high | a later consumer reads a stale "paired" |

Recommend A.

**AG4-B3-14 · S2 · item 124 · R copy intents** (the regulatory-researcher drafts the words):
- `connect.hc.desc`: "while a session plays" → "while Live is on".
- `connect.strap.desc` and `connect.strap.disclosure.body`:
  - heart rate goes to Kokonada only while Live is on, or when you start from your heart rate, to choose music;
  - readings are kept for up to 90 days. Charter §5 step 2 and §0.13 require the 90 days, and the spec drops them;
  - nothing is sent while Kokonada is in the background. This sentence replaces the ⟦background⟧ slot.
- The lane-rule test (P6-G B) gains item 124's cases.

**AG4-B3-15 · S3.** Deriving "revoked" at boot (RA-131) needs no new key.
- Use the existing `koko.liveHr.<uid>.link` (`liveHrSwitch.ts:26`): linked here ∧ `getGranted` is empty → revoked.
- The "stored requested set" is the static manifest list, so it cannot tell revoked from never granted. Write no new key and add no REG-206 entry.

**AG4-B3-16 · S3 · item 124's scope; an owner question.** `healthSync.ts:106-115` uploads Health Connect heart-rate history at boot on a 12 h throttle. Item 124 was asked about the live channel, but its words cover all heart rate. The question is in section 3. It does not stop the lab build.

### P8 (Archive): no blocking finding

- **AG4-B3-17 · S3.** The spec uses `VoiceText` (the empty title) and hides the refresh line while P1's down banner shows. The SHARED BASE then needs the `VoiceText` component and P1's banner signal (the shell port or `useChromeRects`). G9 re-declares them.
- Item 124 does not touch P8.

### P9 (You and Vault): no blocking finding

- **AG4-B3-18 · S3 · my charter's defect.** Manage access (any Health Connect permission granted) and the Connections summary both need `mobile/KokonadaHealth/src/app/ports/integrations.ts` and its adapter. They are missing from P9's SHARED BASE. Under AG4-B3-13 A, the strap part of the summary is local. `Skeleton` (the pending identity) must also be added.
- **AG4-B3-19 · S3 · item 126.** Add a `youModel` row: owed flag, `settleOwed()` → `superseded`, then the flag is cleared, then a re-read shows `granted`, so the row reads On.
- The designer's ש2 (logout sends the owed withdrawal) needs no owner question. Item 119 already rules what logout keeps. P9-I only adds a bounded retry.

### P14 (About): no blocking finding

- **AG4-B3-20 · S3.** Spec §7 and the covering note say `notices.generated.ts` moves out of the PAGE SLICE (RA-143). The charter did not absorb RA-143: the file stays in the PAGE SLICE. The spec aligns to the charter.
- **AG4-B3-21 · S3.** `Sheet/Sheet.tsx` (the licence Sheet) is missing from P14's F10 list. G9 adds it.

**Findings that fail a line:** AG4-B3-01 and -02 (P5), AG4-B3-10 and -11 (P6). AG4-B3-03 and -04 are fixes the owner's rulings require. They go into P5's revision, but on their own they would not stop a lab build. Every other finding is a TASKS row and fails no line.

---

## 2. Lines

```
G4-cosign P5: REVISE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
G4-cosign P6: REVISE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
G4-cosign P8: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
G4-cosign P9: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
G4-cosign P14: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
```

---

## 3. Owner question (Hebrew)

‏ש1 · היקף פריט 124 (מתי הדופק יוצא מהטלפון):
- קבעת שהטלפון שולח דופק רק כש-Live פועל או בלחיצה "מהדופק".
- השאלה עסקה בערוץ הדופק החי (הרצועה ועדכון Health Connect כל 3 דקות).
- אבל יש עוד מסלול: בפתיחת האפליקציה, פעם ב-12 שעות, הטלפון מעלה לשרת היסטוריה של 6 חודשים מ-Health Connect. ההיסטוריה כוללת דופק, דופק במנוחה, שונות דופק ושינה, ומשמשת לבניית הבסיס האישי.
- האם הפסיקה חלה גם עליה?
- האפשרויות:
  - ‏(א) רק הערוץ החי. ההיסטוריה ממשיכה לעלות בהסכמה הבריאותית, ונוסח ההסכמה והצהרת החנות אומרים זאת. (מומלץ: זה מה שנשאל, והבסיס האישי הוא מטרה שכתובה בהסכמה)
  - ‏(ב) ההיסטוריה עולה בלי דגימות הדופק עצמן. דופק במנוחה, שונות דופק ושינה ממשיכים. לא בדקתי אם הבסיס האישי צריך את דגימות הדופק.
  - ‏(ג) גם ההיסטוריה עולה רק כש-Live פועל.

No other owner question. Items 126 and 127 are applied above.

---

## 4. Build notes (the amendment of record if the orchestrator adopts them)

**Lane, item 124 (J5, J13; to main)**

*Splitting reading from sending:*
1. `healthLane.ts` separates "armed" from "sending".
   - Armed means opt-in ∧ current grant (a fresh GET) ∧ `healthReadAllowed(uid)`. B2's C-P2-4 verdict `open` means armed.
   - While armed, the phone may read: the chosen strap over Bluetooth, for Body's on-phone number (item 109) and for a heart press.
2. Sending (`/watch/hr`) runs only while `pushDemand` is true.
   - `pushDemand` = the effective Live mode (B2 C-P2-3), injected from the composition root as `lane.setPushDemand(boolean)`.
   - `src/health/**` never imports `src/app/**`.
   - Pin: after Live turns off, 0 pushes start (judged by monotonic time). A push already in flight may finish.

*The mint, the fallback and the heart press:*
3. The `whr_` mint is lazy and single-flight: it happens at the first push the gate allows, never at boot or pairing. A 401 forgets the token and re-mints once at the next allowed push; a second 401 shows refused. A 403 `consent_*` closes the lane.
4. `restFallback.ts` never ticks while `pushDemand` is false: no `readRecords`, no push.
5. A heart press calls `lane.oneShot()`. It takes the strap's on-phone reading within DEC-087's limit, or one Health Connect `readRecords`. The value goes only in `request_heart_playlist`'s payload (C-P2-4), never to `/watch/hr`. With no value, it sends no number.

*Background, the gate list and the landing order:*
6. `liveHr.ts` gains `AppState` handling. On background the Bluetooth link stops and the CDM association stays. On active it reconnects by address when armed (P6-H A, AG4-B3-12).
7. B3X-3's gated starts gain the push start and `oneShot()`. `shadow.healthReadGateCoverage` lists both.
8. Landing order. `liveHr.ts`, `restFallback.ts` and `healthLane.ts` are shared by B2's C-P2-4 and B3's C-P6-4 and C-P6-2. Doing them in parallel would conflict. So:
   - PR L1 (one PR): C-P2-4 + the item-124 split + C-P6-4 + `healthReadGate.ts`;
   - then L2: C-P6-2 (chosen strap, connection by address).
   - L1 needs B3X-3's port shape (`owed`) frozen first.
9. G11P: Live off for 10 minutes with a strap paired → 0 `/watch/hr` requests and Body shows the on-phone number. Screen off with Live on → 0 pushes after the background edge.

**P6**

10. Strap states as in AG4-B3-10. `connectModel` and `laneOutcomes` rows: paired + Live off + a fresh on-phone reading → receiving; no reading within the limit → lost; a push refused only after an attempt.
11. C-P6-1 carries `garmin:{linked}` only (AG4-B3-13 A). The strap row and P9's summary read `koko.liveHr.<uid>.device` and the last on-phone reading. `/watch/status` moves to "declared not consumed" (§0.11). G9 confirms it has no other consumer.
12. "Revoked" is derived from `koko.liveHr.<uid>.link` (AG4-B3-15). No new key.
13. R intents as in AG4-B3-14. The DEC-142 record re-rules P6-H to A, and records the lane mechanism under item 124.

**P5 and the held consent branch (J12, owner (c) on the PRs)**

14. `submit_error` per AG4-B3-01 A:
    - the pair is Decline + Try again (equal geometry);
    - Try again re-reads, with 0 grant POSTs, then settles `proceed` or returns to the question state;
    - the tuple stays `{clientVersion, locale, intent, textRevision}`.
15. The erase line follows the state `consent_stale`, not the route intent, and the declared intent is the framing on screen (AG4-B3-02).
16. Item 127: the renew line and the document name only the readings and the personal baseline from the earlier period. `consentCompensatingWithdrawal.test.js` adds a renewal case: an earlier grant with readings, then the renew grant by `requestId`, no health data after it, then compensation → readings and baseline erased, `RewardEvent` and `PersonalWeights` counts unchanged.

*C-P5-6 under item 126:*

17. The branches are evaluated in this order:
    1. the latest record is the grant with that `requestId` → `compensated`;
    2. no record carries that `requestId` → `notRecorded`;
    3. the latest record is a withdrawal → `alreadyWithdrawn`;
    4. otherwise → `superseded`: write nothing, no purge, and the client clears the flag.
18. The check and the write must be serialised per user. Use a Mongo transaction, or a per-user consent lock (the Redis TTL pattern of C-P9-1).
    - Without it, a grant landing between the read and the write gets withdrawn, which breaks item 126.
    - `ConsentRecord.latestFor` fails closed on ties, so a tie would also read as withdrawn.
    - Test: a grant interleaved between the read and the write → `superseded` and 0 writes.
19. `settleOwed()` resolves `clear` on all four confirmations. The fake port in `src/design/lab/pages/P5/fakeConsentPort.ts` models all four. P5's `checking` with `superseded` leads to `ready`, so it settles `proceed` and the modal is never presented.
20. The archive scope is the union of the two lists (AG4-B3-07). The pre-M4 owed-flag X-3 run uses a build from the held branch's head (AG4-B3-08).

**SHARED BASE corrections for G9** (my charters; G9 re-declares from madge):

21. Per page:
    - P5: add `ports/shell.ts`; drop `AiDisclosure` and `LegalLinks`.
    - P8: add `VoiceText` and P1's banner signal.
    - P9: add `ports/integrations.ts`, `adapters/integrationsAdapter.ts` and `Skeleton`.
    - P14: add `Sheet`.

**TASKS rows owed**
- AG4-B3-01 to -21, each with its status.
- The two-phone renew residual (AG4-B3-03).
- L1 and L2 as lane rows, and B2's C-P2-4 `open` → armed, on B2's list.
- The Data safety heart-rate row amended for item 124 (J11, J18).

I could not verify the following, since I have no shell:
- that the worktree's HEAD is the dispatch SHA;
- whether the personal baseline needs the `heart_rate` history samples (this matters for option ב);
- whether connecting a strap by address after a return from the background is reliable on API 34 and 36 (it needs X-3 evidence).

AUTHORED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
