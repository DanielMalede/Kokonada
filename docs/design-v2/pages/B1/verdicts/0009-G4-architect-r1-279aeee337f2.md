## B1 PK round 1, wave 2: G4 co-sign on feasibility (architect)

D = `279aeee337f27ec994c0ab27ada417a7148289bc`. For each page I read spec.md against my own charter.md at D, then checked the claims that decide feasibility against the code at D (`.claude/worktrees/v2-b1`).

**Verdicts:**
- P1: REVISE. Five P1 findings: the age pack sits on the wrong page, the "offline" state, the end notice, late facts, and LTR lab captures.
- P11: REVISE. Five P1 findings: the age data model, the 20 s busy bound, an unreachable notice state, the age screens' home, and LTR captures.
- P12: SIGN, with P2 items to fold in.
- P10: SIGN, with P2 items to fold in.

**Root cause behind most of the REVISE.** The age step went back and forth between the two documents. The 11-24 charter put it on P11. The Y charter moved it to P1 (P1-I B), partly because the designer had named the screen "P1·AGE"; `Well.tsx:18,55` still says "P1·AGE". Spec v3 then moved it back to P11 ("the architect's charter puts the age screens in P11's slice"), which is not what the charter says at D. One ruling on P1-I closes about half of the findings below.

### Ground truth checked at D
- **Lab direction.** The lab forces RTL (`android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt:36-37`), and `LabRoot.tsx:289-291` refuses any shot that is not RTL. No launch-argument direction exists, so every LTR capture (`-D1`, `-L1`, `-D2`, `-L2`) in all four specs cannot be taken today.
- **Some charter "owed" notes are already built at D:**
  - the Well's `'button'` host and `hintAlign` (`Well.tsx:54-59,103-105`);
  - FieldView's `active` input (`field/FieldView.tsx:106,121,258`), so "0 Skia frames while blurred" can be built now;
  - the F1 fallback ledger (`FieldView.tsx:27-30,263-274`), so the CTA shows in fallback too.
- **Not at D:**
  - `Well` has no `hintAccessibilityLabel` (FY-4);
  - the tokens have no `brand.mark.splashCanvas` and no `checkbox.*`; LB owes them;
  - `legalLinks.ts:15-30` holds only `PRIVACY_POLICY_*`;
  - `@react-navigation/native-stack` is absent (`package.json:17-18`); `react-native-screens` is ^4.25.2 (`:33`);
  - netinfo is not installed.
- **Also checked:**
  - `minSdkVersion = 26` (`android/build.gradle:4`);
  - `AuthErrorKind` has seven kinds (`src/auth/authErrors.ts:9`);
  - `PlateTouch` needs an injected `haptics: PlateHaptics` port (`components/PlateTouch/PlateTouch.tsx:28-45`).

## Findings per page

### P1: Shell and system states
1. **P1 · spec §1 against charter P1-I B.** The spec routes `age` and `ageBlocked` to "P11·AGE (P11's slice)", and the whole age section is in P11's pack (§A, captures P11-A0..B1). This is the failure mode P1-I was chosen to prevent: G4's spec and G9's slice end up on different pages, and each page's change stales the other's gates. **Fix:** move P11 §A into P1's spec as P1·AGE, with its captures renamed P1-A*. Nothing changes in the code paths (fork P1-I).
2. **P1 · spec §1, §3, §7 and captures P1-05, P1-08, P1-20 against charter P1-N A, §8 "Removed" and §10 "a claim of offline".** The spec keeps an `offline` state, `shell.offline.title` ("You're offline."), `shell.offline.still` and a "cloud-off" glyph, separate from `unreachable`. No charter source can tell them apart:
   - the connection port's cause is `transport`, `refused` or `unavailable`, and a transport error also happens when the server is down (RA-18);
   - telling them apart needs `@react-native-community/netinfo`, which is not in `package.json` or any CONTRACT path (that would be J7 plus native work).

   **Fix:** collapse `offline` into the cause-neutral `unreachable` state, keep `shell.offline.body` and `shell.offline.retry`, merge P1-05 into P1-23 and P1-08 into P1-08b, and re-cut the P1-20 log. The compliance brief's OQ-3 holds either way.
3. **P1 · spec §1 "The reason notice" and §3 `reasonNotice.*` against charter P1-K B.** The spec has BootFrame draw the notice "above the first pre-sign-in route". BootFrame is the boot group's `screenLayout` (ground only, no chrome). It cannot place a notice inside the age page's ScrollView, between the top row and the title, with the age layout's 24/32 rhythm (spec P11 §A.1 item 2). The age page must draw it from `route.notice`. **Fix:** the age page owns the notice, and BootFrame draws nothing. The phrase "or P11 if the attestation survived the end" is unreachable, because every end clears the attestation (charter §4, `TEARDOWN_DONE`).
4. **P1 · spec §1 "Late facts (RA-10)" against charter §4 "Late facts".** The spec defers a late route change to "a quiet moment" and then fades. The charter discards late records and applies late flags at the next launch. A deferred re-route can move a person out of age, signIn or onboarding with no action of theirs. **Fix:** adopt the charter's rule. Late facts never route in the running process.
5. **P2 · spec §2 strip slot.** "Shows ... while PlaybackPort reports a loaded item": the charter keeps `ports/playback.ts` out of P1's closure (§1 SHARED BASE, last bullet). **Fix:** the injected `ShellPorts.nowPlaying.Strip` owns its presence, and ChromeHost reads only its laid-out height. Also say "every main-group screen" (P1-L B), not "every main tab".
6. **P2 · spec §10 against charter §12.** These are missing:
   - the strip on a pushed screen, and hidden on `showsNowPlaying`;
   - capture IDs for `pageError.pushed` and `rootError`;
   - "Try again inside the hold → retry failed with no request";
   - "storm cap: down + one /me probe" (add both to P1-20);
   - P1-22 at 320 dp, at 600 dp or more, and in RTL.
7. **P2 · spec §3 `boot.ending`.** The new N key `shell.ending` ("Signing out…") is not in charter §8. It also shows on an involuntary end. **Fix:** add it to the charter's copy list, and G1 confirms "Signing out…" is true when the session died.
8. **P1 · cross-page, spec §0 "Lab limits (RA-48)".** "A capture that wants LTR uses the launch-argument direction": that path does not exist at D (see ground truth). Every Base capture in all four specs depends on it (fork X-LTR).
9. **P2 · charter §0.8 (my own).** The rulings the specs presume include items 26, 43 (Sydney, no backup), 49, and the designer's F10 rulings 6b, 9 and 58. They are not in §0.8's list for L0 to record. **Fix:** L0 adds them before a gate verdict presumes them (T9).

### P11: Sign-in
1. **P1 · spec §A against charter P1-I B.** The spec puts the age screens in P11's slice. **Fix:** move them, as in P1 finding 1.
2. **P1 · spec §A "When it shows" and "Data" against charter P1-J A, P1 §4 invariants 9-10 and QA-173.** The spec says:
   - "a pass → AgePort keeps a yes-or-no result and today's date on the device";
   - "a pass: one AgePort write";
   - "no session and no device attestation → age".

   The charter keeps the attestation in memory until `SIGNED_IN`, then writes it only into the one session record (C1/C2), and only while `AGE_ATTESTATION_RECORDING` is on (O-2). No CONTRACT path has a pre-sign-in device key. `AgePort` is `{yearBounds(), submit()}` with no write. This is the privacy fork P1-J / regulatory P1-Q2 / compliance OQ-4, and it goes to the owner. Until he rules, the spec follows the charter. `age.notice` ("…on this phone") is true only under the outcome he picks.
3. **P1 · spec §S.2 `busy` "Bounded at 20 s" against C7.** The 20 s timer is withdrawn: 15 s is built, and it starts after the Google step (`auth.ts:21-41`). A page timer would also fire while the person is still in Google's chooser. **Fix:** busy ends only on the port's typed outcome. The exchange deadline arrives as `network`. P11-08c films the port's deadline on the fake clock.
4. **P1 · spec §S.1 top, `idle.reason`, P11-02 and P11-02b against charter P11 §3 "Reason notice: none".** This state cannot be reached (see P1 finding 3). **Fix:** delete it and its captures.
5. **P2 · spec §S.1 item 2, §C "Bound", and `signIn.links.terms` / `signIn.terms.openFailed` as R keys.** The charter binds `TERMS_OF_USE_URL` and `TERMS_OF_USE_LABEL` from `legalLinks.ts`, the same single source as `PRIVACY_POLICY_*`. The spec says `TERMS_URL` and makes the label an R key. **Fix:** the held branch adds `TERMS_OF_USE_URL`, `_LABEL`, `_HINT` and `_OPEN_FAILED` to `legalLinks.ts` (J18, (c)), and the page binds them. I amend charter §3 to name all four; `legalLinks.ts` is already in the SHARED BASE.
6. **P2 · spec §C `age.month.label` / `age.year.label`.** These differ from charter P1 §8, which has `age.field.month` / `age.field.year`. Pick one when §A moves. FY-2's "the charter has a single `age.invalid`" is stale: charter P1 §8 already has the three lines.
7. **P2 · spec §S.2 `.generic`.** It maps kind `unknown` plus DEVELOPER_ERROR. This is feasible: C7 owns the native codes as literals. The pin must also cover the RA-33 mock gap (`jest.setup.js:30-37`).
8. **P1 · cross-page.** LTR Base captures (P1 finding 8).

### P12: Splash, mark and icon
1. **P2 · spec §4 "The first routed screen is P11·AGE, P11, P10 or main".** A cold start never routes to `signIn`, because a pass lives only in process memory. The set is age, onboarding, connect (lab placeholder) or main. **Fix:** correct the list. Every one of them paints the same ground, so the handoff is unchanged.
2. **P2 · spec §3 "Legacy square and round PNGs come from the same geometry" and §10 inventory against charter §1 "Not in the slice".** With minSdk 26, `mipmap-anydpi-v26/ic_launcher*.xml` always wins, so the PNGs are dead (fork P12-J). P12-05 `icon.legacy.round @28` is a state that cannot occur: on API 28 the round icon is the adaptive round mask, which P12-03 already captures at `@28`. **Fix:** drop P12-05, or rename it as the API 28 round mask.
3. **P2 · spec §2 "Either drawable/ + drawable-notnight/, or one vector with @color fills".** Pick before G8 (fork P12-I). Otherwise the slice is ambiguous.
4. **P2 · P12-06.** The direction-identity half needs an LTR lab shot (X-LTR).
5. **P2 · dependency, not a defect.** `windowBackground` per qualifier depends on F2's `styles.xml`. F2 must land before P12-01 and P12-02.

### P10: Onboarding
1. **P2 · spec §1 item 2 "On Y it is `legalCopy.ts:15`".** The spec binds `legal.aiDisclosure.short` correctly, but this line describes v1's binding, which the charter removed (P10-E A). That binding would break `legalSingleSource.test.ts:77` and is a planted lab violation (`labExclusion.test.ts:106-108`). **Fix:** say "a `heldCopy` ReservedSlot in the batch; never `legalCopy.ts`".
2. **P2 · spec §4 haptics against charter §3.** `PlateTouch` needs a `haptics` port, and my charter names no source for it. **Fix (charter amendment, no path change):** `src/app/ports/onboarding.ts` carries `haptics: PlateHaptics`. The adapter in `src/app/adapters/onboardingAdapter.ts` (already in §0.5) wraps the device haptics. The lab injects a recording fake. The page never imports `playbackServices.ts` (§0.1).
3. **P2 · spec §2 Field tier "no CTA start in fallback unless F1's JS ledger lands".** The ledger is built at D (`FieldView.tsx:27-30`), so drop the caveat. The CTA shows in fallback, and onboarding has no dead end there.
4. **P2 · spec §1 consent slot "a lab dial, default off" against charter §0.3, where `reservedPlace` is "space kept".** Ruling 6b makes the plate's centre independent of the Well's height, so keeping 108 dp of empty space in app builds buys nothing. **Position:** in app builds it renders nothing and takes no space. I amend the §0.3 wording for P10. The slot's existence stays DEC-066, which is the owner's.
5. **P2 · FY-6 (the visible ListEntry is gone).** If adopted, `components/ListEntry/ListEntry.tsx` leaves P10's SHARED BASE, because the madge closure will not contain it.
6. **P2 · FY-4 (Well `hintAccessibilityLabel`).** `Well.tsx` is in the SHARED BASE of P1, P11 and P10, so this change stales all three. It lands as its own additive F10 PR before any page G8 (fork FY-4).

## Fork positions

### Charter forks

| Fork | Kind | Position | One-line reason |
|---|---|---|---|
| P1-A boot gating | non-legal | B′ | The uid lives in the one Keychain record, so tokens and uid can never disagree. v1's `startApp` stays, so it can be reversed. |
| P1-B involuntary end | non-legal | B′ | Only a real 401 ends a session. Each teardown step is bounded. The storm cap never ends a session. |
| P1-C navigation | non-legal | A | A standard native-stack root with JS tabs. Tab state is kept. |
| P1-D import boundary | non-legal | B | `src/app/**` injects routes and ports, so closures stay small and fakes work in the lab. |
| P1-E `connection_error` | non-legal | C, plus LG-B1-2 | The payload is dropped at the boundary. A rate-limited quiet notice. |
| P1-F deep link | non-legal (T2 reviewed) | B′ | An allow-list parser that drops any token-like parameter. |
| P1-G forced update, REG-222 | non-legal | not drawn; TASKS rows | Nothing in B1 consumes it. |
| P1-H retry and foreground | non-legal | as chartered | Reuses the built hold and storm cap. |
| P1-I who draws the age step | non-legal | **B, and the spec relocates §A** | One pack for the routing fact, the lifecycle, the notice and the screen. The code paths and G9 security are already on P1. |
| P1-J the attestation's life | **privacy: owner (c)** (P1-Q2 / OQ-4) | A | Nothing touches disk before an account exists. A pre-sign-in key is inherited by the next person on the phone (RA-4). |
| P1-K where the end notice shows | non-legal | B | Only the age page can place it in its own layout. Every end clears the attestation, so age is always first after an end. |
| P1-L the strip's reach | non-legal; compliance: A is a HALT | B | CMP-010 holds on every main-group screen. C stops the music. |
| P1-M X-3 | non-legal | as chartered | ChromeHost follows the focused route's `field` flag. |
| P1-N banner truth | non-legal | A | Always true without a native dependency. "Offline" is unknowable from the port (RA-18). |
| O-1 boundary month | **law: owner** | treat the current month, 16 years back, as not yet 16 | Fails safe. |
| O-2 recording switch | **privacy, T12: owner** | off until M4 | Nothing is recorded on text that is not approved. |
| P12-A..G | A, B, C, D′, E, G non-legal; **F is brand/legal: owner (c) with CMP-137** | as chartered | — |
| P12-H format | non-legal | A | One vector source. A density PNG would win over the vector. |
| P10-A where the onboarding flag lives | non-legal (needs the REG-206 storage-exception record) | A | No T4 and no backend. Seeing onboarding again on a new phone is accepted. |
| P10-B reserved consent place | **consent: owner** (DEC-066 to be recorded) | reserved place | — |
| P10-C legacy flag | non-legal | delete it from `firstBoot.ts` only | One owner of the purge. |
| P10-E the AI line's source | mechanism non-legal (orchestrator); **the sentence is owner (c)** | A, a held slot | `legalCopy.ts:15` is untrue without health data and breaks two guards. |
| P11-A Google button in Hebrew | non-legal, with compliance consensus | the English image | Google's Hebrew asset is UNVERIFIED. |
| P11-C Apple slot | non-legal | code only | CMP-104. |
| P11-E how the account copies travel | wire shape non-legal; **recording is T4: owner (c)** | A | Atomic with account creation. No new route (no T8). |
| P11-G rateLimited wait | non-legal | A, `retryAfterSec`, clamped 1–15 | It promises nothing longer than the limiter's window. |
| P11-H, also FY-1: terms tick gate | placement non-legal; **the gating ruling is the owner's** | A, the Well | No disabled state (R9), and the official image stays untouched. The compliance-auditor confirms Google allows showing the button conditionally. |
| O-6 terms version | **owner (c)** | null until the terms are approved | A null version records nothing. |
| X1-B lab path | non-legal | `src/design/lab/pages/<P>/` | The existing import guard covers it. |
| CTA wiring (P10) | non-legal | `onStart={cta.start}` directly, with the F1 ledger covering fallback. Continue moves a step. Begin and Skip call `markSeen(uid)` through the flags port. | This is the API as built at D (`CommitCTA.tsx:92-112`). No new seam. |

### Designer forks

| Fork | Kind | Position | Reason |
|---|---|---|---|
| FY-2 three invalid lines | non-legal (G1 confirms N) | adopt | WCAG 3.3.1 and 3.3.3. Already in charter P1 §8. |
| FY-3 = P11-G | non-legal | A | — |
| FY-5 = P11-E | see P11-E | A | — |
| FY-6 PlateEntry is the only path to the list | non-legal | adopt, and drop ListEntry from P10's SHARED BASE | The plate itself takes imprecise taps. The PlateEntry node serves TalkBack, keyboard and switch access. |

### New forks from this reading

**X-LTR: how LTR captures are taken**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. Land RA-48 first: a launch-argument direction in the lab, as its own PR before any G8d capture** | every Base capture can be taken | `android/app/src/lab/.../DesignLabActivity.kt` (J6), `src/design/lab/LabRoot.tsx`. Both are already in every SHARED BASE, so landing it first stales nothing. | low | high | `isRTL` mismatch after a restart. The manifest refuses an observed state that differs from the one requested. |
| B. In the lab, Base becomes `-DR`/`-LR`; LTR goes to G11e at the cutover | no lab work | the capture grammar of all four specs | LTR goes unseen until the cutover | medium | LTR layout bugs found late |

Recommend A. Non-legal.

**P1-P: who proves "the field is 0 inside the bands" (P1-22)**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. P1-22 uses the real FieldView, and its closure joins P1's SHARED BASE | full proof on P1 | about 25 field, clock and colour files now stale P1 | high churn | high | every field PR re-opens P1's gates |
| **B. P1 proves the rects: an outline over a ground stand-in, plus a jest pin on the published rects. The field-in-band pass moves to the field pages (P2 at B2; P10 for its own quiet slots).** | each page proves what it owns | P1's capture list; P2's spec | low | high | a rect/field mismatch shows up only at P2. A jest pin on the rect contract mitigates it. |

Recommend B. Non-legal. Under B I amend P1 §12 so the "rects drawn" capture uses the stand-in.

**P12-I: one splash vector per face, or one vector with `@color` fills.** Recommend A, as chartered: two vectors under `drawable/` and `drawable-notnight/`. The slice stays as written, and each face's file pins its own colours. Non-legal.

**P12-J: re-cut the legacy launcher PNGs.** Recommend no. They are unreachable at minSdk 26, and the custodian proves their death under J14. If the orchestrator wants them re-cut anyway, the ten `mipmap-<dpi>/ic_launcher*.png` files join P12's PAGE SLICE. Non-legal.

**FY-4: Well `hintAccessibilityLabel`.** Recommend an additive optional prop through the F10 lane, merged before any B1 page G8, so it stales nothing. The alternative, a page-side label wrapper, cannot work: the Well renders the hint string itself (`Well.tsx:156`). Non-legal.

## Integration branch at 13635c2 (reading order, late exit, keyline redraw)

**No charter's SHARED BASE or PAGE SLICE has to change for it.**
- The three fixes touch only these files:
  - `components/Plate/readingOrder.ts` (new);
  - `components/Plate/Plate.tsx`;
  - `components/PlateTouch/PlateTouch.tsx` and `components/PlateTouch/PlateEntry.tsx`;
  - `components/RimLabels/RimLabels.tsx` and `components/RimLabels/arc.ts`;
  - `components/Bead/Bead.tsx`, `components/Bead/beadTimeline.ts` and `components/Bead/beadModel.ts`.
- The import edges stay inside P10's listed SHARED BASE: hero group, field, colour, motion, tokens, and `typeface/TypefaceProvider.tsx` from §0.6.
- `readingOrder.ts` is already listed as "(planned, 13635c2)". It loses that mark once the branch is merged into `design/v2-b1`.
- P1 and P11 reach only the Well, which these commits do not touch. P12 reaches none of it.
- **Sequencing.** P10's §5 reading order and its late-exit filmstrip presume 13635c2. Merge it into `design/v2-b1` before P10's G8, otherwise P10's build-gate verdicts go stale when it lands.
- **Limits of what I checked.** I had no git, so I read the `v2-hero-lab` worktree at its current head (ef57288, past 13635c2) and its reflog. The copy port it merged afterwards (`src/design/v2/copy/CopyPort.ts`, `useCopy.ts`) sits exactly at the paths §0.6 names, so that needs no change either.

**Path changes this reading does call for, apart from 13635c2:**
- P10: drop `ListEntry/ListEntry.tsx` if FY-6 is adopted.
- P1 and P11: none if P1-I B stands. If P1-I is reversed to A, the three `age/` files and `fakeAgePort.ts` move to P11's slice, `TextField` and `Button` return to P11's SHARED BASE, and P1's SHARED BASE loses `TextField`.
- P12: none under P12-I A and P12-J "no".

G4-cosign P1: REVISE @ 279aeee337f27ec994c0ab27ada417a7148289bc
G4-cosign P12: SIGN @ 279aeee337f27ec994c0ab27ada417a7148289bc
G4-cosign P11: REVISE @ 279aeee337f27ec994c0ab27ada417a7148289bc
G4-cosign P10: SIGN @ 279aeee337f27ec994c0ab27ada417a7148289bc
