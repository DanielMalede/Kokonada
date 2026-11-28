## G4 co-sign (feasibility), architect: B2 round 2, wave 2 (P2, P3, P4, P7)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`, branch `design/v2-b1`. Main is at `5d36d02`. I compared the round-2 specs (`Kokonada-private/design-v2/B2_round2/designer_G4_R2_at_4bc06ef.txt`) against my round-2 charters (`Kokonada-private/design-v2/B2_round2/architect_G0_R2_at_4bc06ef.txt`). For the two points where the texts disagree, I also checked `docs/design-v2/registry/QA-127.md`, `docs/design-v2/decisions/DEC-195.md`, the B1 P1 charter's `showsNowPlaying` contract and the code at 4bc06ef. I worked read-only with no shell.

### What fails a line
- Only **AG4-B2-01**, which fails P2.
- Every other finding below either:
  - is an erratum to my own charter text (marked E), which I record here and which binds when the charters are committed to `docs/design-v2/pages/B2/`; or
  - is a binding reading of the spec, or a TASKS row.
- None of these others stops a lab-only build.

### P2: Session
**AG4-B2-01 · S1 · fails the line. The list's auto-open under a screen reader was dropped.**
- What the spec says: §3 says the list opens "**only** through PlateEntry… No auto-open".
- What it contradicts:
  - Charter P2 §3 keeps the auto-open under TalkBack.
  - `docs/design-v2/registry/QA-127.md` is a P1-severity obligation for P2. Its rule says the list "opens automatically under a screen reader", and its pass rule is "auto-open under the screen-reader fake".
- Why FY-6 does not cover it: DEC-195 FY-6 only makes PlateEntry the sole entry control (ListEntry leaves). It does not remove the auto-open.
- The result: a builder cannot satisfy both the spec and QA-127.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. The spec adds the state.** On P2's first focus in each app session, with a screen reader on, the EmotionListSheet opens once. Close returns focus to the plate node (PlateEntry). Later focuses do not auto-open it. P2-05's TalkBack log shows it. | QA-127 holds; FY-6 holds, because PlateEntry is still the only control | P2 spec §3 and §10 (P2-05), `SessionPage.tsx`, the lab scene | none | high | A sheet that reopens on every focus would trap the user. The "once per app session" scope prevents that. |
| B. Strike the auto-open: QA-127's author amends the rule at the resilience G4 co-sign, and I strike the charter line | the spec stands | `QA-127.md` (J19), charter §3 | a weakened v1 obligation | high | A screen-reader user has to find PlateEntry without help. |

Recommend **A**. The fix is two lines of spec text and one capture.

**Other P2 findings (they do not fail the line)**
- **E-P2-1 · S2 · RA-109: one availability rule.**
  - The spec uses two rules:
    - commit needs availability ∈ {ready, disconnected};
    - heart, Live and the Live sentence need `ready`.
  - My R2 charter used {ready, disconnected} for all three.
  - The spec's rule is the better one:
    - Under item 116, a heart rate leaves the phone only to choose music that can be played.
    - A Live push or a heart one-shot sent while Spotify is disconnected spends the person's heart rate on a set the conductor will not load (RA-54).
    - A commit is the person's explicit act, and its reconnect is non-interactive.
  - Erratum: the charter adopts the spec's rule in these places:
    - §3 (heart entry and Live);
    - §4 rules 2 and 4, and the RA-109 line;
    - invariant 5's note;
    - C-P2-3's effective mode, which becomes `stored ∧ foreground ∧ availability==='ready' ∧ lane open ∧ grant current ∧ ¬owedWithdrawal`;
    - the pins `shadow.p2WellTotality` and `shadow.liveModeEffective`.
  - This answers the designer's alignment note.
- **E-P2-2 · S3 · the owed-withdrawal copy.**
  - The charter's `session.withdrawalOwed.*` notice (R, T11) is replaced by the spec's approach:
    - the existing `session.failure.offline` or `session.failure.generic` line;
    - the CTA kept as the retry, which sends the withdrawal again before any start packet.
  - This is still no dead end, adds no consent wording and no nudge (REG-041), and adds no T11 key.
  - Erratum to charter §3, §5 and §7:
    - the machine keeps `FailureKind 'withdrawalOwed'` internally and maps it to those two keys;
    - capture P2-25 is renumbered as the spec's P2-35.
  - Regulatory confirms the honesty of the generic line at G5.
- **E-P2-3 · S3 · port semantics of "reports no current grant while the flag is set".**
  - The spec's sentence is read as the derived predicate `grantCurrent ∧ ¬owedWithdrawal`.
  - HealthStatePort keeps `grant` and `owedWithdrawal` as two separate fields. The machine needs `owedWithdrawal` to trigger the send-first path.
  - `effectiveLiveMode.ts` names `¬owedWithdrawal` explicitly.
- **E-P2-4 · S3 · PAGE SLICE and SHARED BASE paths. The exact paths drive J15 staleness.**
  - Rename `ContextSheet.tsx` to `mobile/KokonadaHealth/src/pages/P2/OptionsSheet.tsx`.
  - Add to the SHARED BASE `mobile/KokonadaHealth/src/design/v2/components/RadioGroup/RadioGroup.tsx` and `.../ListRow/ListRow.tsx` (planned, F10).
  - The Genesis line is VoiceText in the voice box, not ProgressText. ProgressText stays in the SHARED BASE only if the page imports it.
- **R-P2-5 · S3 · row. Haptics.**
  - The spec's fork F-HAPTIC is the charter's fork P2-I, with the same answer (A: a commit haptic on the person's own press, no `ready` haptic).
  - The spec's sentence that "charter §0.4 allows only PlateTouch's three" is stale: R2 §0.4 already admits it.
  - The spec cites P2-I and drops F-HAPTIC.
- **R-P2-6 · S3 · row. The seeded state (P8).** It is lab-fake only in B2. SessionPort gains no seed method in B2, and P8's batch adds it with its own contract.

### P3: Playing and Up Next
- **R-P3-1 · S2 · binding reading. The `showsNowPlaying` flag is inverted.**
  - The spec (P3 §1 and P2 §8) says P3 sets `showsNowPlaying` **false**.
  - In P1's contract (B1 P1 charter §5 and §6), the strip is "hidden on `showsNowPlaying`". So P3 must **set** the flag (`showsNowPlaying: true`), as charter P3 §1 says.
  - The spec's intent (no strip on P3) is clear. The word is fixed in the spec before G7.
  - The composition-root strip test pins it.
- **R-P3-2 · S2 · binding reading. `playbackEvents.ts`.**
  - Spec base rules say "`playbackEvents.ts` is pure, and a static test pins 'no emit'".
  - Under P3-B C (items 117 and 122) the file is struck: no v1 build models or emits a listening event. Only the static ban (`shadow.b2Closures`) remains.
  - The spec drops the sentence.
- **E-P3-3 · S1 · a charter gap that the code shows. "More like this" is a fifth session-start path.**
  - The code: at 4bc06ef, `playbackOrchestrator.ts:403-407` (`requestMore`) calls `this.socket.requestPlaylist()` directly. It does that from the end-of-queue paths (`:261`, `:300`) and is the natural target of P3's `playing.more`.
  - The gap: the call bypasses the sessionAdapter's item-119 gate (P2-H A covers commit, heart, Live and the reconnect only).
  - Erratum:
    - C-P3-2 gates every `requestMore` on `autoContinue` (false in v2). The two end-of-queue calls then never fire.
    - P3's `playing.more` goes through SessionPort's commit path, delegated by the playback adapter. The page never imports SessionPort, and no adapter emits `request_playlist` on its own.
    - The P2-H pin table gains a {More, end-of-queue} row: 0 start packets while a withdrawal is owed.
    - The RA-78 byte-equal intent check lives in the adapter and is exposed as `PlaybackPort.moreLikeThis: {available; request()}`.
  - Blast radius: `playbackOrchestrator.ts` (C-P3-2, J2), the playback adapter and its port. It is additive and reversible.
  - The P3 spec needs no change.
- **E-P3-4 · S3 · PlayerRestrictions has no source for `toggle`.**
  - What I could verify: no file under `mobile/KokonadaHealth/modules/spotify-remote` or `src` names restrictions at 4bc06ef.
  - What I could not verify in the repo: as I know the Android App Remote SDK, `PlayerRestrictions` carries skip-next, skip-prev, repeat, shuffle and seek, but no pause or play flag.
  - Erratum to charter §2 and C-P3-5:
    - `next` maps from skip-next and `previous` from skip-prev;
    - `toggle` is false unless the SDK version C-P3-5 pins exposes it, and C-P3-5's first test asserts the real field names;
    - the spec's restricted play/pause case is lab-only until then.
- **E-P3-5 · S3 · key names.** The charter's `playing.cover.failed` gives way to the spec's `playing.coverFailed.body|retry` and `strip.coverFailed`. `playing.restricted.body` stands.
- **Build note.** SourceTag `provider.beta` renders only on the Spotify adapter. The no-provider adapter's view carries `provider: 'none'`, and the page never infers it.

### P4: Receipt
- **E-P4-1 · S2 · there is no wire source for "estimate-shaped".**
  - The charter's display rule and the spec's Why gate both use it, and C-P4-1's DTO has no such field.
  - Erratum to C-P4-1:
    - estimate-shaped ≡ `aims.confidenceWord !== null`;
    - `playlistReady.contract.test.js` asserts that `confidenceWord` is null unless the state estimate shaped the targets, and always null without a grant (item 108, BE-264).
  - No new DTO field, so no T4.
- **E-P4-2 · S3 · the readings-line rule.**
  - The charter adopts the spec's split:
    - Why and confidence need `grant ∧ estimate-shaped ∧ confidenceWord ∧ whyKey ∈ Map`;
    - the readings line needs `grant ∧ shapedByReadings`.
  - A heart-shaped set must be able to say where it came from. This answers the designer's alignment note.
- **E-P4-3 · S3 · path and key changes.**
  - Remove `.../components/SectionRail.tsx` from the PAGE SLICE (spec: no rail).
  - Add `mobile/KokonadaHealth/src/design/v2/components/CoverArt/CoverArt.tsx` to the SHARED BASE.
  - The key `receipt.targetBpm` becomes `receipt.aim.tempo`.
  - NumberText stays only if the page imports it.
- **Build note.** `receipt.manageHc` is a HealthStatePort action, `openHcPermissions()`, which the health-state adapter wraps.
  - Today's wrapper is `openHealthConnectSettings` (`mobile/KokonadaHealth/src/health/healthConnect.ts:53`). It opens Health Connect's settings, not necessarily this app's permissions screen.
  - CMP-070's exact target is checked at G9 and G11.
  - No page imports `react-native-health-connect`.

### P7: Body
- **E-P7-1 · S3 · page component name.** The PAGE SLICE's `MetricTile.tsx` becomes `MetricRow.tsx`. SourceTag leaves the SHARED BASE unless the page imports it.
- **E-P7-2 · S3 · no refresh read while a withdrawal is owed.** The charter adopts the spec's stricter rule: while it is owed, no `/api/pulse/state` refresh goes out. Charter §5 is amended, and P7-24 pins 0 BodyPort reads.
- **Build note.**
  - `body.access.partial` takes its value from the health lane's last known granted set, carried to BodyPort.
  - `bodyAdapter.ts` never calls `getGrantedPermissions` itself (compare `healthLaneServices.test.ts:431`, "not even the phone's grant table").
  - The `shadow.b2Closures` adapter scan adds `react-native-health-connect` to `bodyAdapter.ts`'s bans.
- **Build note.** Neither `LIVE_HR_MAX_AGE` nor `liveHrAt` exists at 4bc06ef. C-P2-4 introduces them as a single constant from DEC-087. DEC-087 is OPEN, so T9 applies.

### Build notes across the batch
- **Owed-withdrawal send.** The send before a commit must be bounded by DEC-087's `T_timeout`. Its failure ends Genesis, so invariant 6 ("Genesis always ends") also covers the phase before any emit. Add this to C-P2-3's table.
- **The commit haptic** fires inside SessionPort's commit, only when the commit is accepted. It never fires on a latched press. The page wires `onStart={cta.start}` directly (DEC-195).
- **The strip's height.**
  - P2 reserves `strip.minHeight` (planned, 112) in its own `useSessionLayout`, and quiet slot 2 takes the larger of the chrome rect and that reserved band.
  - P1's lab ReservedSlot of 72 is P1's PAGE SLICE (B1). B2 never edits it: ChromeHost reads the laid-out height, and P1's placeholder changes, if at all, in B1's batch.
- **No item-bound link from a page.** P2 and P3 call `PlaybackPort.openStoreListing()`. Only the adapter imports C-P3-1's `openSpotifyStoreListingAlone()`.
- **DAG addition.** E-P3-3's C-P3-2 change runs on day 0, beside C-P2-1. C-P2-3's gate table cannot close without it.

### Owner questions
None from me. Every fork above is non-legal and is the orchestrator's under DEC-142.

### Lines
G4-cosign P2: REVISE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (AG4-B2-01 only)
G4-cosign P3: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
G4-cosign P4: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
G4-cosign P7: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

The three SIGNs carry errata E-P2-1 to E-P2-4, E-P3-3 to E-P3-5, E-P4-1 to E-P4-3 and E-P7-1 to E-P7-2. They bind on the committed charter text and on `docs/design-v2/pages/B2/gates.json`.

Repository paths cited: `docs/design-v2/registry/QA-127.md`, `docs/design-v2/decisions/DEC-195.md`, `docs/design-v2/pages/B1/P1/charter.md`, `mobile/KokonadaHealth/src/experience/playback/playbackOrchestrator.ts`, `mobile/KokonadaHealth/src/health/healthConnect.ts`, `mobile/KokonadaHealth/src/health/__tests__/healthLaneServices.test.ts`, `mobile/KokonadaHealth/modules/spotify-remote`.

AUTHORED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
