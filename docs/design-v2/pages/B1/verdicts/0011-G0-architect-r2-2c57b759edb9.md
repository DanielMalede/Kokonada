Covering note (outside the markers; not for the scribe's artefacts)

**Basis.** I read G, `45a6c7998087609c3df3218391761b3368b45b49`, in `.claude/worktrees/v2-b1` (branch `design/v2-b1`). The ref file `.git/refs/heads/design/v2-b1` confirms that SHA.
- **Read at G:** verdicts 0003, 0005, 0007, 0008, 0009 and 0010 under `docs/design-v2/pages/B1/verdicts/`, `docs/design-v2/decisions/DEC-194.md` (items 66–79 read in full) and `docs/design-v2/decisions/DEC-195.md`.
- **Line references re-checked at G:**
  - `src/design/v2/components/Well/Well.tsx:54-59,103-105,156`;
  - `src/design/v2/field/FieldView.tsx:27-33,102-106,121,258,263-282`;
  - `src/net/socketClient.ts:110`, `src/auth/authSession.ts:24`, `src/auth/auth.ts:25,85` and `src/net/apiClient.ts:47`.
- **Not re-checked:** every other line reference is carried from Y. Whether anything moved between Y and G in those files is UNVERIFIED (no shell, no diff).
- **The copy port is still absent at G:** there is no `src/design/v2/copy/`.

**What I changed.** Every change is marked "(R2)", with the finding ID beside it. The (Y) marks from round 1 stay.
- **DEC-195 applied in full.** P1-I B moves the age route, the age states and the age evidence into P1's charter. P1-K B, P1-L B and P1-N A are applied, along with late facts, X1-B, X-LTR A, P1-P B, FY-1…FY-6, P12-I A, P12-J no, P10-A A, P10-E A and the CTA wiring.
- **DEC-194 items 66–79 applied.** O-1 and O-2 are closed (items 68 and 69), and item 69 also answers O-6.
  - Item 79 adds the age consent checkbox. I raise one new owner question, O-7: whether the age consent is recorded as a consent record once recording is switched on.
  - Item 70 adds `signIn.parental`, and item 78 adds `age.controller`. Items 71, 72, 73, 74, 75, 76 and 77 are applied where they land.
- **Already built at G, now stated as facts rather than as debts:** the F1 fallback ledger, FieldView's `active` input, and the Well's `'button'` host with `hintAlign`. The page tests bind to them.
- **13635c2 is now a merge precondition before P10's G7,** either 13635c2 itself or the integration branch's successor that contains it (RA-152, RA-129).
- **The terms echo-and-refuse rule, with its G7 backend contract test, is added to P11** (RA-120). Being required for new accounts at the cutover is now a requirement with its own test, not only a failure-mode cell.
- **The OPS-506 release proof is added to §0.2** (compliance P1-C3).
- **My own G4 findings are absorbed:**
  - P1: 1, 2, 3, 4, 5, 6, 7, 8, 9.
  - P11: 2, 3, 4, 5, 6, 7.
  - P12: 1, 2, 3, 5.
  - P10: 1, 2, 3, 4, 5, 6.
- **The resilience auditor's findings are absorbed:** RA-117, 118, 119, 121, 125–153. RA-145 renames the unticked-box pin to QA-176.
- **Compliance findings absorbed:** P1-C3, P1-C4, P1-C5 (by item 72), P1-C6, P11-C2, P11-C3, P11-C4, P11-C5, P11-C6, P11-C7, P11-C8, P11-C9, P10-C1, P10-C2, P10-C3, P10-C4 and P10-C5.
- **Regulatory items absorbed:** REG-P1-G5-1, REG-P1-G5-2, P11-1, 2, 4, 5, 6, 7, 9 and 10, and P10-1 and 2.

**Answered rather than absorbed, with reasons:**
- **RA-120's wire names.** The resilience pin's `age:{over16,on}` and `terms:{version}` are kept as bindings only. The server stamps the date, so the client sends no date: "never a client time" is the stronger rule. The pin's `on` expectation adapts, which its own header allows.
- **The `shell.ending` key.** "Signing out…" is untrue after an involuntary end. I chart the key as N with a cause-neutral intent; the designer words it and G1 confirms.
- **RA-124, the RA-id collision.** B1 pins and comments cite `B1-RA-<n>`. I write that as a rule in §0.4 and do not touch #309's comments.

**Findings to file as TASKS rows** (new since round 1; the scribe checks for existing rows first):
1. Credential Manager. The legacy Google Sign-In API is deprecated. File a decision row before the cutover, plus an explicit pin of the `play-services-auth` version (compliance P11-C4).
2. BE-256 needs an amendment, or a new row: POST `/signup` and `/login` bypass the age step and the terms tick (RA-120 observation).
3. RA-119: the refresh hold and the storm window run on the wall clock.
4. RA-121: no guard keeps a regulated key that is not approved out of the production route table.
5. RA-117: no subscriber to `ended` in v1, the zombie session (a pre-existing S1).
6. The F10 Checkbox and the `checkbox.*` tokens do not exist. Neither does `brand.mark.splashCanvas` (LB).
7. The Well's `hintAccessibilityLabel` is missing (FY-4). It lands as its own F10 PR before any B1 G8.
8. X-LTR: the lab's launch-argument direction, which lands before any G8d capture (J6).
9. The DEC-186 address change on the held branch: `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together.
10. O-7, the age-consent record (owner, (c)).

**What does not move:** the build DAG of round 1, except for these additions.
- The X-LTR PR, the FY-4 PR and the F10 Checkbox join wave 0.
- 13635c2, or its successor, is merged into `design/v2-b1` before P10's G7.
- LG-B1-1 gains the echo and the cutover requirement.

Plan ready — approve before implementation.

=== BEGIN P1 charter ===
# P1 charter: Shell and system states, with the pre-sign-in age step (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, branch `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root.
- (R2) Line references were read at Y (`ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3`) unless marked "at G".
- "(Y)" marks the round-1 changes against 2026-11-24. "(R2)" marks the round-2 changes, with the finding they answer.
- "(planned)" marks a path that does not exist at G.

G0 inputs: `docs/design-v2/pages/B1/P1/row.md`. The row cites no L1 registry ID.

## 0. B1 common rules (identical in the four B1 charters)

### 0.1 Seam rule (DEC-088)
- **A page may import:**
  - `src/design/v2/**`;
  - its own `src/pages/<P>/**`;
  - P1's leaf seam files `src/pages/P1/navigation/contract.ts`, `useScreenFocus.ts` and `useChromeRects.ts`;
  - the type-only port files `src/app/ports/*.ts`;
  - pure logic modules and constants.
- **A page never imports:**
  - `src/prodBootstrap.ts`, `src/experience/playback/playbackServices.ts` (`:15` imports v1 haptics), `src/experience/profile/profileServices.ts`, `src/health/healthLaneServices.ts` or `AppLifecycle.tsx`;
  - `src/app/adapters/**`;
  - `src/auth/auth.ts`, `src/auth/session.ts` or `src/auth/authSession.ts`;
  - `src/health/config.ts`, which is the lab build's premise (`src/design/lab/__tests__/labExclusion.test.ts:95-96`);
  - (R2) `src/legal/legalCopy.ts` (P10-E A);
  - the v1 views `src/legal/PrivacyPolicyLink.tsx` and `src/auth/GoogleSignInButton.tsx`.
- **Only P1 imports `@react-navigation/*`.**
- **The composition root `mobile/KokonadaHealth/src/app/**` is a navigation file.** It is unreachable from `index.js` until the cutover. It adapts the singletons to the ports. Adapters live in `src/app/adapters/**`.
- **The ban is checked on the madge closure** of each page entry.

### 0.2 Lab-only
- **No B1 page PR touches `App.tsx`, `index.js` or `src/navigation/**`.**
- **Where lab files live.** Page lab files live in `mobile/KokonadaHealth/src/design/lab/pages/<P>/` (X1-B, DEC-195), and LE registers them once in `src/design/lab/sceneGroups/pages.ts` (planned). The existing guard fails any import edge into the lab (`scripts/lab/importGraph.mjs:95,167-175`). A static test pins "no `lab/` directory under `src/pages`".
- **(R2, compliance P1-C3, OPS-506) The release proof.** Before the cutover, no release bundle built from `mobile/KokonadaHealth/index.js` contains any `mobile/KokonadaHealth/src/pages/**` module.
  - It is proven on a planted import: a test fixture imports a page entry through a shared module, and the check must fail on it.
  - It runs on every batch PR, and a batch PR is lab-only only while it passes (`/page` G13).
- **(Y, P0) F-4 must widen before any B1 lab capture.**
  - Today the lab may reach only lab files, `src/design/v2/**`, `wheelGeometry.ts`, `laneCommit.ts`, `src/design/v2FaceSources.ts` and the five font files. Its only packages are react, react-native, reanimated and Skia (`importGraph.mjs:104-126`). `labExclusion.test.ts:106-108` plants `src/legal/legalCopy.ts` as a violation.
  - B1 needs these added, each one pinned and each class with a planted control: `src/pages/**`, the copy catalogs, `src/legal/legalLinks.ts`, `src/auth/authErrors.ts`, `src/app/ports/*.ts`, and for P1 `@react-navigation/*` and `react-native-screens`.
  - The lab never reaches `src/health/config.ts`, `src/legal/legalCopy.ts`, the Spotify module, or a health, Bluetooth or auth package.
- **(R2, X-LTR A, DEC-195; architect G4 P1-8) LTR captures.** A launch-argument direction lands in the lab, as its own PR, before any G8d capture. It touches `android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt` (J6) and `src/design/lab/LabRoot.tsx`. The manifest records the observed `isRTL` and tier, and refuses a shot whose observed state differs from the requested column. Today the lab forces RTL (`DesignLabActivity.kt:36-37`) and `LabRoot.tsx:289-291` refuses LTR.
- **What the lab cannot capture (RA-14):** deep links, the native splash and its handoff, process death and real ports. `gates.json` lists each of these by id as owed at the cutover's G11e on the real activity.

### 0.3 Copy and slots
- **Every string goes through the copy port** (D2-A). (R2) The copy port is not built at G either; there is no `src/design/v2/copy/`.
- **N** (neutral) copy ships in the batch.
- **R** (regulated) copy goes to the held branch (F3-B), which merges with the cutover PR (DEC-192 ruling 15). R covers: T11, CMP-086, REG-070, REG-075, legal text, and every slot with a legal duty (OPS-522).
- **(R2) Each regulated key carries a status** (`proposed` or `approved`) (RA-121).
- **`ReservedSlot` has two kinds:**
  - `heldCopy`: the held branch fills it.
  - `reservedPlace`: space kept for a later ruling. (R2, items 74 and 75; architect G4 P10-4) In app builds it renders nothing and takes no space. In the lab it may show inert outlines with no role, no label, no action and no focus, marked "RESERVED · not final".
- **(Y) A page enters navigation only when every regulated slot it renders shows the final approved text** (DEC-192 rulings 9 and 12). An empty place, a neutral stand-in and a marked preview all count as not approved.
  - (R2, RA-121) The production `ROUTE_TABLE` accepts a route only when every regulated key it renders is `approved`, and a test in `src/app/__tests__/` pins this.
  - (R2) A `reservedPlace` that renders nothing does not block navigation (item 74).
- **No new legal text enters a batch PR.**
- **RTL evidence:** forced RTL plus the pseudo-locale. (R2) LTR comes from X-LTR. Hebrew joins with the held branch; that includes the Hebrew twins of `PRIVACY_POLICY_*` (item 73).
- **(R2, compliance P11-C5 and P10-C3) A catalog guard on every voice-role key** checks EN and HE against Bellefair's cmap: no U+05F4. A planted ״ must fail it.

### 0.4 Always
- No spinner (R5), no disabled state (R9), never red (R4).
- No tint from an inferred state (REG-057). Colour never carries a state alone (QA-022).
- Targets of at least 48 dp (QA-028). Reflow at font 2.0 (QA-013).
- Reduced motion shows the designed still, plus crossfades of 150 ms or less (QA-010). Battery saver uses the low tier (QA-011).
- No analytics (DEC-030). No log line carries a payload, an id, a token, free text or an age input (T1).
- Before sign-in nothing is persisted and nothing is sent, except what the sign-in exchange itself carries.
- (R2, RA-124) B1 pins and comments cite `B1-RA-<n>`, because #309's code comments use their own RA ids.

### 0.5 COMMON SHARED BASE
- `design-tokens/base.tokens.json`
- `design-tokens/direction.abyss.tokens.json`
- `mobile/KokonadaHealth/src/design/v2/tokens/tokens.generated.ts`
- `mobile/KokonadaHealth/src/design/v2/tokens/tokens.extensions.generated.ts`
- `mobile/KokonadaHealth/src/design/v2/tokens/tokens.statics.generated.ts`
- `mobile/KokonadaHealth/src/design/v2/tokens/useTokens.ts`
- `mobile/KokonadaHealth/src/design/v2/tokens/DirectionProvider.tsx`
- `mobile/KokonadaHealth/src/design/v2/motion/useMotionPolicy.ts`
- `mobile/KokonadaHealth/src/design/v2/motion/ports.ts`
- (planned) `mobile/KokonadaHealth/src/pages/P1/navigation/contract.ts`. For P1 it is in the PAGE SLICE instead.
- `mobile/KokonadaHealth/App.tsx`
- `mobile/KokonadaHealth/index.js`
- `mobile/KokonadaHealth/src/navigation/AppFlow.tsx`
- `mobile/KokonadaHealth/src/navigation/RootNavigator.tsx`
- `mobile/KokonadaHealth/src/navigation/routeMachine.ts`
- `mobile/KokonadaHealth/src/navigation/tabRoutes.ts`
- `mobile/KokonadaHealth/src/navigation/EmotionTabBar.tsx`
- `mobile/KokonadaHealth/src/navigation/SystemStateDock.tsx`
- `mobile/KokonadaHealth/src/navigation/TabIcon.tsx`
- (planned) `mobile/KokonadaHealth/src/app/AppRoot.tsx`
- (planned) `mobile/KokonadaHealth/src/app/routeTable.ts`
- (planned) `mobile/KokonadaHealth/src/app/firstBoot.ts`
- (planned) `mobile/KokonadaHealth/src/app/adapters/shellAdapter.ts`
- (planned) `mobile/KokonadaHealth/src/app/adapters/ageAdapter.ts`
- (planned) `mobile/KokonadaHealth/src/app/adapters/signInAdapter.ts`
- (planned) `mobile/KokonadaHealth/src/app/adapters/onboardingAdapter.ts`
- `mobile/KokonadaHealth/package.json`
- `mobile/KokonadaHealth/package-lock.json`
- `mobile/KokonadaHealth/babel.config.js`
- `mobile/KokonadaHealth/index.lab.js`
- `mobile/KokonadaHealth/src/design/lab/LabRoot.tsx`
- `mobile/KokonadaHealth/android`

### 0.6 COPY BASE (P1, P10 and P11)
- (planned) `mobile/KokonadaHealth/src/design/v2/copy/CopyPort.ts`
- (planned) `mobile/KokonadaHealth/src/design/v2/copy/useCopy.ts`
- (planned) `mobile/KokonadaHealth/src/i18n/catalog.en.ts`
- (planned) `mobile/KokonadaHealth/src/i18n/catalog.he.ts`
- `mobile/KokonadaHealth/assets/fonts/Heebo-Light.ttf`
- `mobile/KokonadaHealth/assets/fonts/Heebo-Regular.ttf`
- `mobile/KokonadaHealth/assets/fonts/Heebo-Medium.ttf`
- `mobile/KokonadaHealth/assets/fonts/Heebo-SemiBold.ttf`
- `mobile/KokonadaHealth/assets/fonts/Bellefair-Regular.ttf`
- `mobile/KokonadaHealth/src/design/v2FaceSources.ts`
- `mobile/KokonadaHealth/src/design/v2/typeface/faces.ts`
- `mobile/KokonadaHealth/src/design/v2/typeface/typefaces.ts`
- `mobile/KokonadaHealth/src/design/v2/typeface/TypefaceProvider.tsx`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`: `ScreenFrame/ScreenFrame.tsx`, `Text/Text.tsx`, `Announcer/Announcer.tsx`.

### 0.7 HALTs (DEC-192 ruling 6, refining DEC-097; recorded at `docs/design-v2/DECISIONS.md:130`)
- **A lab-only batch passes G1 with its open HALTs listed per page in `docs/design-v2/pages/B1/gates.json`.** The list binds at the cutover: G1 refresh and G12F need each listed HALT closed before anyone but the owner receives a build.
- **Lines in `docs/design-v2/registry/INDEX.md`:** CMP-026 `:128`, CMP-081 `:183`, CMP-086 `:188`, CMP-099 `:201`, CMP-120 `:222`.
- **CMP-008 (`:110`) and CMP-021 close on OPS-501.** Neither sits on a B1 surface.
- (R2) **No new HALT.** P1-L B is ruled, so its conditional HALT does not arise (compliance P1-C1).

### 0.8 Rulings this batch presumes (T9)
- (R2) **Recorded at G:**
  - DEC-192 (rulings 6–17);
  - DEC-193;
  - DEC-194 (the owner's items 1–6 and 21–79, verbatim). That includes the age step, items 22, 26, 28, 30–34, 38, 43, 44 and 49, and items 66–79;
  - DEC-195 (B1's non-legal forks).
- (R2) **Still to record before a batch PR or a gate verdict presumes them** (architect G4 P1-9):
  - M1's DEC-065 ("no report"; OPEN at `DECISIONS.md:98`);
  - DEC-075 ("Kokonada"; `:108`; DEC-195 says "to be recorded");
  - DEC-066's existence for P10 (`:99`). Items 74 and 75 rule only how the place renders;
  - the orchestrator's X-2 and X-3;
  - the designer's F10 rulings 6b and 9 (`Kokonada-private/design-v2/F10_G8_hero_designer_rulings_2026-11-25.md`);
  - the DEC-087 values (§16).

## 1. Page

**ONE JOB, as the designer named it:** keep every person in the right place inside one quiet, uncoloured frame, and when the connection or the session fails, say so plainly and without blame. (Y) P1 now draws the age step, so the designer re-states the ONE JOB if it no longer covers it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P1/ShellRoot.tsx`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P1`, with:
- `ShellRoot.tsx`;
- `navigation/`: `contract.ts`, `RootStack.tsx`, `MainTabs.tsx`, `screenOptions.ts`, `linking.ts`, `linkHold.ts`, `useScreenFocus.ts`, `useChromeRects.ts`, `ChromeHost.tsx`, `StripSlot.tsx`;
- `boot/`: `bootMachine.ts`, `useBoot.ts`, `BootFrame.tsx`, `teardownHold.ts`;
- `age/`: `AgePage.tsx`, `AgeBlockedPage.tsx`, `ageInput.ts`. (R2, P1-I B, DEC-195) The age route's pack is P1's: its states, copy and evidence live in this charter and in P1's spec;
- `system/`: `SystemStateHost.tsx`, `connectionDisplay.ts`, `ingestNotice.ts`, `PageErrorBoundary.tsx`, `foregroundReturn.ts`, `monogram.ts`;
- `copy/keys.ts` and `__tests__/`;
- lab files under `mobile/KokonadaHealth/src/design/lab/pages/P1/`: `scenes.tsx`, `PlaceholderPage.tsx`, `FakeStrip.tsx`, `labRouteTable.ts`, `fakePorts.ts`, `fakeAgePort.ts`.

The shell lane also writes the `src/app/**` files of §0.5 and `mobile/KokonadaHealth/src/app/__tests__/`. That directory holds:
- a Q1 contract test per port;
- route-table completeness;
- the strip invariant;
- "no lab path in the real route table's closure";
- (R2) the regulated-slot gate (RA-121).

`firstBoot.ts` purges the legacy MMKV key `koko.onboarding.seen` (`src/onboarding/onboardingStore.ts:16`) and the Keychain service `com.kokonadahealth.jwt` (`src/experience/profile/profileServices.ts:24`).

**SHARED BASE:** §0.5 and §0.6, plus:
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `Icon/Icon.tsx`, `Button/Button.tsx`, `IconButton/IconButton.tsx`;
  - `NavBar/NavBar.tsx`, `NavItem/NavItem.tsx`, `TopBar/TopBar.tsx`, `Avatar/Avatar.tsx`;
  - `ConnectionBanner/ConnectionBanner.tsx`, `InlineNotice/InlineNotice.tsx`, `StatusMark/StatusMark.tsx`, `ErrorState/ErrorState.tsx`;
  - `ProgressText/ProgressText.tsx`, `Heading/Heading.tsx`;
  - `TextField/TextField.tsx`, `LegalLinks/LegalLinks.tsx`, `Link/Link.tsx`, `ReservedSlot/ReservedSlot.tsx`;
  - (R2, item 79) `Checkbox/Checkbox.tsx`.
- The Well and its closure, as built at G:
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`
  - `mobile/KokonadaHealth/src/design/v2/field/crossfade.ts`
- `mobile/KokonadaHealth/src/legal/legalLinks.ts`, read-only (J18).
- (planned, DT-10) the icon set under `design-tokens/icons/` and its generated renderer. G9 declares their file names.
- The strip component is injected through the ports, so no media component and no `ports/playback.ts` enters P1's closure.

## 2. CONTRACT paths
#309 is the baseline. Each delta is test-first and additive, and goes to main as its own small PR, never inside the batch PR. v1 call sites keep working.

**Baseline:**
- **Tri-state refresh.** Only a 401 is `dead` (`src/auth/session.ts:74-95`), with a 15 s deadline (`:25-41`) and the server's wait parsed (`:43-59`).
- **AuthSession:**
  - the epoch (`src/auth/authSession.ts:66-72,128-133`);
  - the hold after `unavailable`: 2–60 s, equal jitter, the server's wait capped at 15 min (`:46-53,83-94,159-161`);
  - `bootstrap` never replaces a held session or a newer epoch (`:101-111`);
  - an access-only session that tries to refresh is dead (`:156-158`);
  - `ended` fires after the in-memory end (`:194-209`);
  - Keychain calls run in issue order (`session.ts:13-23`).
- **Boot.** The `/me` recovery keeps the session on anything but `dead`, guarded by the boot epoch (`src/prodBootstrap.ts:63-82`).
- **Socket:**
  - single-flight `reconnect()` (`src/net/socketClient.ts:127-141`);
  - a refused handshake drops the socket and sets `needsRefresh` (`:210-221`);
  - `reconnect_failed` and a server disconnect drop the socket (`:223-230,338-342`);
  - the storm cap keeps a live session down (`:305-331,369-377`, ruling B);
  - log codes only (`:71-77,413-414`).

**C1, delta.** Files: `mobile/KokonadaHealth/src/auth/authSession.ts`, `mobile/KokonadaHealth/src/auth/session.ts`, `mobile/KokonadaHealth/src/net/apiClient.ts`, `mobile/KokonadaHealth/src/auth/__tests__/authSession.test.ts`, (new) `mobile/KokonadaHealth/src/auth/__tests__/session.test.ts`, `mobile/KokonadaHealth/src/net/__tests__/apiClient.test.ts`.
- **`ended` carries the ended epoch.** `SessionEvent` has none (`authSession.ts:24`, at G). (R2, RA-118) The epoch is captured before `end()` bumps it (`:196`) and emitted as `{type, reason, epoch: endedEpoch}`, so the event never names the next session. Pin: `shadow.endedEpoch`.
- **One session record:** `{v:2, access, refresh, uid, age?}` as one Keychain item.
  - `setSession` validates it: non-empty tokens, and a uid matching `^[a-f0-9]{24}$`.
  - A rotation keeps `uid` and `age`. Today `rotate` saves the pair only (`:184-186`).
  - `getSessionUid()` reads the record's uid.
  - A stored pair without a uid reads as `v:1`.
- **`clear({onlyIfEpoch})`.**
- **A read-only `refreshHold()`** for the connection port's `retryAfterMs`.
- (R2, RA-119) **The hold and the storm window run on a monotonic source.** A hold whose remaining time exceeds its own length is over. Pin: `shadow.refreshHoldClock`.
- **apiClient:**
  - A 401 whose refresh returned null while the session is still held returns `{ok:false, status:401, sessionKept:true}`. Today it is a bare 401 (`apiClient.ts:47-49`).
  - A 401 on a request retried with a just-rotated token ends the session as `dead`. Today it falls to `:57`.
  - A per-request deadline of 15 s. Today there is none (`:34-38`).
- **Review:** J3, J11, J13, J2.

**C2, delta.** Files: `mobile/KokonadaHealth/src/prodBootstrap.ts`, `mobile/KokonadaHealth/src/__tests__/prodBootstrap.test.ts`. It adds `startAppLocalFirst()` and `completeSignIn()`; v1's `startApp` (`:41-123`) and `onSignedIn` (`:127-156`) stay until the cutover.
- **Phase 1 is local only:** the secure store, then the record (with the generation guard), then the per-account flags, then `LOCAL_READ`.
- **Phase 2, in v1's order:**
  1. /me, refreshing on a 401;
  2. the /me id must equal the record's uid, or `SESSION_DEAD` fires before any socket, health or emit work (RA-1);
  3. the socket;
  4. the player if linked;
  5. the health lane;
  6. the medical sync.
- **A network error, a 5xx, a 429 or a timeout keeps the session,** and the shell retries.
- **One ignition per process.**
- (R2, RA-117) **One subscription to `authSession` at ignition,** removed at process teardown.
  - `ended{reason:'dead'}` maps to ENDED, then to SESSION_DEAD, then to the teardown.
  - `reason:'cleared'` is the teardown's own clear and never starts another.
  - Pin: `shadow.sessionEndBridge`.
- **Tests:** every QA-098 case runs over both ignitions. The local-first cases add an offline cold start, /me answering 5xx, /me never settling, and a mismatched uid.
- **Review:** J5, J2.

**C3.** Files: `mobile/KokonadaHealth/src/auth/currentUser.ts` and its tests.
- The identity is `getSessionUid()`.
- `getCurrentUserId()` (`:26-28`) keeps v1's semantics until the cutover.
- **Review:** J3, J11, J2.

**C4, delta.** Files: `mobile/KokonadaHealth/src/net/socketClient.ts`, `mobile/KokonadaHealth/src/net/__tests__/socketClient.test.ts`, and the shadow pins.
- **`connection_error`** is added to `open()` (`:143-159`) and to `teardown()` (`:164-176`). It calls `onReadingRejected()` with no arguments, and listener parity is checked with a planted dropped detach.
- **Refusal recovery:** one shell-driven `reconnect()` per refusal; the storm window counts refusals; after the cap, one /me probe through an optional `onAuthStorm`.
- **A tokenless `connect()` means "not ready".** Today it calls `onLoggedOut` (`:110`, at G), which clears the session (`playbackServices.ts:70`) (RA-7).
- **The socket records its epoch,** and `replaceFor(epoch)` swaps out an older one.
- **`onConnectionChange` gains an optional cause.**
- **Review:** J3, J13, J2.

**C5, wiring** (`mobile/KokonadaHealth/src/experience/playback/playbackServices.ts`).
- `onReadingRejected` goes to the ingest-notice store.
- The cause is passed through (`:77`).
- `onLoggedOut` fires only for an ended session (`:70`).
- **Review:** J2.

**C6.** (new) `mobile/KokonadaHealth/src/state/warm/ingestNoticeStore.ts` and its test.
- A pure store, rate-limited on a monotonic clock.
- Registered in `APP_STORE_SINGLETONS` (`mobile/KokonadaHealth/src/testing/stores.ts`).
- **Review:** J13, J2.

**C9, teardown.** Files: `mobile/KokonadaHealth/src/experience/profile/sessionTeardown.ts`, `mobile/KokonadaHealth/src/experience/profile/profileServices.ts`, (new) `mobile/KokonadaHealth/src/experience/profile/__tests__/sessionTeardown.test.ts`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`.
- **A `signOutProvider` step** before the credential clear: `GoogleSignin.signOut`, plus `revokeAccess` on `accountDeleted`. `auth.ts:165-168` exists but nothing calls it (`deadList.ts:10`, MB-018), and its entry is retired.
- **The clear is scoped to the ended epoch.** Today it is unscoped (`profileServices.ts:30`).
- **Each step is bounded at 1500 ms.**
- **The teardown is idempotent per epoch.**
- **On `accountDeleted`,** the per-account device keys are removed by prefix.
- **The record goes with the tokens, so the age pass goes too** (R2, item 67).
- **Spotify playback is paused before App Remote is severed** (`src/experience/player/spotifyController.ts:255-259`).
- **Review:** J5, J2.

**Optional backend, LG-B1-2** (J3, J13, J2).
- A `code` field on `connection_error` (`backend/app/sockets/biometricHandler.js:1911,1916`).
- `data.code:'unauthorized'` (`backend/app/sockets/index.js:42-71`).
- A refresh limiter of its own (`backend/app/routes/auth.js:17`; `backend/app/middleware/rateLimiter.js:23-25`).

**Native (LA, J6):**
- `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/MainActivity.kt` (`:20-26`) clears the intent data on a launch from history.
- (R2, resilience P12 carried) LA also owns RA-25's native half, the `configChanges` investigation (`AndroidManifest.xml:65`).

**Age contract.** File: `mobile/KokonadaHealth/src/auth/ageGate.ts` and its test.
- It is pure: a normalised month and year, plus a trusted "today", give a boolean.
- (R2, item 68) **The boundary month blocks:** the current month, 16 years back, counts as not yet 16.
- **Trusted "today":** the device clock, floored at a committed date and capped at the floor plus 3 years.
- (R2, regulatory P11-2) **`yearBounds()` never reveals the threshold:** `max` is the trusted current year and `min` is that year minus 120. A test pins that changing the threshold constant leaves `yearBounds()` unchanged.
- **Review:** J3, J11, J2. The regulatory-researcher reviews it at G5, which no jurisdiction row requires (finding).

**Pinned, unchanged:**
- `backend/app/routes/auth.js:25`.
- The deep-link format: `backend/app/controllers/integrationsController.js:57-66,81-85`, with producers at `:141,144,176,184,344-415,460,487-528`.
- `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:62-84`.

## 3. Where each displayed field comes from

| Field | Source |
|---|---|
| Nav labels and icons | `shell.nav.session`, `.body`, `.archive`; the DT-10 icon port |
| Active destination | bottom-tabs state |
| Avatar | a monogram from `profile.displayName` only (`monogram.ts`), a person glyph while pending. Never `avatarUrl`, which `/me` still returns (`backend/app/controllers/authController.js:38`). (R2, RA-125) Pin: `shadow.noAvatarUrl` |
| Banner | ConnectionView: `up`, `connecting`, or `down` with a cause and `retryAfterMs`. `connectionDisplay.ts` is a pure reducer on a monotonic clock |
| Retry | `ConnectionPort.reconnect()` |
| Readings notice | the ingest port, rate-limited |
| End notice | `route.notice`, drawn by the age page in its own layout, once. (R2, P1-K B, DEC-195) BootFrame draws nothing but the ground |
| Error fallback | `PageErrorBoundary`: catalog copy only; (R2, RA-135) an Error's `message` is never rendered or logged |
| Strip | (R2, architect G4 P1-5) `ShellPorts.nowPlaying.Strip`, injected, owns its own presence. ChromeHost reads only its laid-out height. (R2, compliance P1-C4) P1 defines the slot only; the strip's tap and its link back belong to B2 G8-6. `FakeStrip` in the lab |
| Chrome rects | measured by `ChromeHost`, published by `useChromeRects()` |
| Age fields | page state only; `ageInput.ts` (`\p{Nd}` to ASCII, trimmed, month 1–12, a 4-digit year within `AgePort.yearBounds()`); autofill and autocorrect off; the number pad; digits LTR-isolated; cleared on submit and on unmount; never logged |
| (R2, item 79) Age consent | the F10 Checkbox, labelled by the R key `age.consent.label`. Page memory only, never pre-ticked, cleared on submit and on unmount |
| Age result | never shown. `AgePort.submit({month, year, consented:true})` leads the machine to `signIn` or `ageBlocked`. The adapter ignores a submit without `consented` (0 effects) |
| (R2, items 71 and 78) Age notice and controller line | R `heldCopy` slots: `age.notice`, and `age.controller` (⟦controller⟧ · ⟦privacy contact⟧, bound constants) |
| Blocked lines | R `heldCopy` slots |
| Privacy row | `PRIVACY_POLICY_*` (`src/legal/legalLinks.ts:15-25`) through LegalLinks; `openURL` only. (R2, item 73) Hebrew twins on the held branch |
| Contact row | `legal.privacyContact`, added by the held branch. (R2, compliance P11-C7) A bare constant: `openURL` receives exactly that string, with no query, subject or body and nothing appended, and a jest pin checks it |

## 4. Boot route machine (`src/pages/P1/boot/bootMachine.ts`, pure and total)

```ts
type EndReason = 'none'|'loggedOut'|'sessionEnded'|'accountDeleted';
type AgeState  = 'unasked'|'passed'|'blocked';          // process memory only (item 66)
type BootFacts = {
  phase: 'reading'|'ready'; session: 'none'|'active'|'ending'; uid: string|null;
  flags: { uid: string; onboardingSeen: boolean; connectResolved: boolean }|null;
  age: AgeState; endReason: EndReason;
};
type Route = {name:'boot'} | {name:'age'; notice: EndReason} | {name:'ageBlocked'}
  | {name:'signIn'} | {name:'onboarding'} | {name:'connect'} | {name:'main'};
```

`age` gives `P1.age` and `ageBlocked` gives `P1.ageBlocked`; `signIn` gives `P11.signIn`.

**Resolution, in order:**
1. `phase==='reading'` gives `boot`.
2. `session==='ending'` gives `boot`: a ground-only hold.
3. No active session, or no uid, gives the pre-sign-in flow, and never onboarding, connect or main: `blocked` gives `ageBlocked`, `unasked` gives `age{notice:endReason}`, and `passed` gives `signIn`.
4. `flags===null || flags.uid!==uid` gives `boot`, bounded by the deadline; then the machine fails toward onboarding.
5. `!onboardingSeen` gives `onboarding`.
6. `!connectResolved` gives `connect`.
7. Otherwise `main`.

**Events:**
- **`LOCAL_READ`.** A v1-era record without a uid holds `reading` once, until /me or the deadline.
- **`DEADLINE`.**
- **`AGE_PASSED{attestation}`.** Only with no session and `unasked`. The attestation `{over16:true, on}` stays in memory only (R2, item 66).
- **`AGE_BLOCKED`.** Only with no session. Nothing is written or sent.
- **`SIGNED_IN{uid, epoch}`.** `completeSignIn`: validate; one record (`age` present only while `AGE_ATTESTATION_RECORDING` is on, which is off until M4 and flipped in the same PR as the approved copy, R2 item 69); hydrate flags; `replaceFor(epoch)`; `setUser`; `onSignedIn`; dispatch. Afterwards `age` resets to `unasked`. `completeSignIn` without `passed` makes 0 requests.
- **`ENDED{reason, epoch}`.** It maps to `SESSION_DEAD` unless an end of the same epoch is already running.
- **`LOGGED_OUT` and `ACCOUNT_DELETED`.** `ACCOUNT_DELETED` only after a 2xx. Precedence: `accountDeleted` over `loggedOut` over `sessionEnded`, with one teardown per epoch.
- **`TEARDOWN_DONE{epoch}`,** or its deadline. It sets `session:'none'` and `age:'unasked'` at every end (R2, item 67), and clears the flags, the profile, the notice and the pending link.
- **`NOTICE_SHOWN`.**
- **`ONBOARDING_DONE(uid)` and `CONNECT_RESOLVED(uid)`.** Ignored for another uid.
- **`PROFILE(user)`.** It never routes. An id that differs from the uid takes the `dead` path.
- **`LINK(url)`.** It never routes.
- **(R2, DEC-195 late facts; architect G4 P1-4) Late facts never re-route the running process.** A late record is discarded, and a late flag applies at the next launch.

**Invariants:**
1. All 1944 fact combinations: no active session or no uid never gives onboarding, connect or main.
2. Onboarding appears only for an active session whose own flags say "not seen".
3. A uid change discards the flags, the profile, the notice and the link.
4. The route resolves while the API hangs, except for the bounded v1 migration.
5. A hung secure store still leaves `boot` within the deadline, and the tokens are kept.
6. While `ending`, no interactive route shows.
7. Boot routes never stack.
8. One splash hide per native showing.
9. `signIn` shows only after `passed` in this process.
10. An under-16 answer makes 0 key-value writes, 0 Keychain writes, 0 requests and 0 log lines carrying the input. A pass makes the same zeros until `SIGNED_IN` (QA-173; R2 RA-140 and REG-P1-G5-2).
11. A held link is delivered once, only on connect or main, and only to its uid.
12. (R2, RA-127) The machine lives in a module-level store. A remount (font or locale) keeps `blocked`, `passed` and the notice. A new process, a new module graph, asks again. Pin: the remount and `isolateModules` cases of `shadow.ageNoTrace`.
13. (R2, RA-137) A /me id that differs from the record's uid goes through `boot` (ending) to `age{notice:'sessionEnded'}`.
14. (R2, RA-144) A process death while Google's chooser is open lands on `age` with `unasked`.

## 5. Navigation seam
- **D0 (LA; J7, J2).** Add `@react-navigation/native-stack` on the 7.x line that matches `@react-navigation/native` ^7.3.5 (`package.json:18`). React Native is 0.86.0 (`:22`). Acceptance:
  - one copy each of native and elements;
  - a smoke test `mobile/KokonadaHealth/src/__tests__/nativeStack.smoke.test.tsx`;
  - the release bundle builds;
  - `assertLabExcluded` stays green;
  - native-stack and screens 4.x confirmed on the F2-B target.
- **`contract.ts`:**
  - `RouteGroup`, and `BootRouteName = 'age'|'ageBlocked'|'signIn'|'onboarding'|'connect'`;
  - an augmentable `PageRoutes`;
  - `PageRoute{name, group, component, tab?, boot?, field?, showsNowPlaying?, regulatedKeys?}` (R2: `regulatedKeys` for RA-121);
  - `Rect`, `ChromeRects`;
  - `ShellPorts{auth, connection, ingest, lifecycle, links, splash, flags, motion, nowPlaying?, age}`.
  - (R2) `AgePort{yearBounds(): {min, max}; submit({month, year, consented}): void}`.
- **`RootStack.tsx`:**
  - The auth-flow pattern, with the pushed group (`P9.you`, `P6.integrations`, `P14.about`, `P3.playing`) and the modal group (`P4.receipt`, `P5.consent`).
  - Group `screenLayout`s: the boot group gets `BootFrame`, ground only (R2, P1-K B). The pushed and modal groups add the strip slot unless `showsNowPlaying` is set (P1-L B). Every layout provides the focus and chrome-rects contexts.
  - Options: no header; the ground colour; `'none'` at the still tier, otherwise `'fade'`.
  - `NavigationContainer`: the latched direction; a token theme; no automatic `linking`.
- **`MainTabs.tsx`:**
  - Session, Body and Archive; `backBehavior:'none'`; `lazy:true`.
  - `ChromeHost` places the TopBar (the avatar at the end, which opens `P9.you`) and `[StripSlot, NavBar]`, transparent over a `field` tab and in flow otherwise.
  - `useChromeRects()` is null before layout, republishes on change, de-duplicated. A static test pins its imports.
- **Focus:** a running field stops on blur.
- **Modals:** back is observed as `beforeRemove` and never prevented (CMP-111).
- **Banner:** never over a legal line (CMP-110), only on connect and main, in quiet slot 5 on field tabs.

## 6. State matrix

| Area | States |
|---|---|
| Boot | native splash · the ending hold · `P1.age` (first run; after a logout, with no notice; after a session end or a deletion, with the notice) · `P1.ageBlocked` · `signIn` after a pass · onboarding · connect · main · (R2, RA-137) the one-time v1-record hold · (R2, RA-137) the /me-mismatch path |
| (R2) Age, ask | empty · partial · date valid with the box unticked (the Well keeps the hint; item 79) · date valid and ticked (the Well crossfades to Continue, at most once per 400 ms) · untick after valid (Continue leaves) · invalid.month / invalid.year / invalid.future (FY-2, one line at a time) · keyboard open (the Well rides on the keyboard) · with notice: sessionEnded (worded without "account", item 72) or accountDeleted ("account" allowed) · privacy open failed · contact open failed · remount keeps the state (RA-127) · submitted |
| (R2) Age, blocked | one calm state · Close does what back does · the mistake line says that closing and reopening the app asks again, since nothing was kept (item 76) · contact open failed · no retry, threshold, "yet", or entered values · remount: still blocked · `am force-stop`, then relaunch: asked again (RA-127) |
| Main | tabs; the avatar as a monogram or the pending glyph |
| Chrome | in flow · transparent over a field · rects null, published, republished |
| Strip | (R2, RA-131) absent · above the NavBar on tabs · at the bottom of pushed screens · at the bottom of modals, with `useChromeRects().strip` clearance · hidden on `showsNowPlaying` |
| Connection | (R2, RA-130; P1-N A) hidden · down (cause-neutral copy, one state for every cause) with Try again · reconnecting · back online (only after a visible banner) · retry failed (R2, RA-136) · offline cold start with a session (main plus banner) · Try again inside the hold goes to retry failed with no request (R2, RA-136) · storm cap: down, plus one /me probe (R2, RA-136) |
| Readings notice | at most once per window |
| Errors | tab · (R2, RA-135) pushed · modal · root error (the splash hides, then ErrorState) · no message text |
| Deep link | as round 1 · (R2, RA-138) the `shell.link.notConnected` notice on main |
| Foreground and remount | as round 1 |

These hold in both faces, at font 1.0 and 2.0, LTR (once X-LTR lands) and RTL, under reduced motion and battery saver, and at 320 dp and at 600 dp or more.

## 7. Permissions, consent, providers, links, ADRs
- **OS permissions:** none.
- **(R2, item 79) Consent:** the age answer is consent to processing. The age screen carries a separate explicit consent action, the Checkbox, before Continue. Its text is R and is approved at M4 with (c). Nothing is recorded before sign-in (item 66), and nothing at all while recording is off (item 69). Whether the age consent also needs a consent record on the account once recording is on is O-7.
- **Providers:** the Kokonada backend; Google only as P11's injected page; Spotify (dormant in policy v1, item 34), YouTube and Garmin only as link values and through the injected strip.
- **Deep link:** yes (`AndroidManifest.xml:78-83`).
- **Exported activity:** MainActivity (`:68`), with the history fix.
- **Token in a URL:** no; a token-like parameter drops the link (T2).
- **File export:** none.
- **G9:** the security-auditor runs on P1.
- **ADR-0005:** no vital.
- **ADR-0013:** no state label, no tint.
- **New components:** none page-specific. The F10 parts are those of the SHARED BASE.
  - (R2, at G) The Well's `'button'` host and `hintAlign` are built (`src/design/v2/components/Well/Well.tsx:54-59,103-105`).
  - (R2, FY-4) The Well's optional `hintAccessibilityLabel` lands as its own additive F10 PR before any B1 G8.
  - (R2) The F10 Checkbox and the `checkbox.*` tokens are owed by LB.

## 8. Copy
- **N:**
  - `shell.nav.*`;
  - (R2, P1-N A) `shell.unreachable.title`, `shell.unreachable.still`, `shell.offline.body`, `shell.offline.retry`;
  - `shell.reconnecting`, `shell.backOnline`;
  - `shell.notice.readingsRejected`, `.dismiss`;
  - (R2, item 72) `shell.notice.sessionEnded`, worded without "account";
  - `shell.error.*`, `shell.link.notConnected`, `shell.back`, `shell.modal.close`;
  - (R2, architect G4 P1-7) `shell.ending`, with a cause-neutral intent: it shows after both a logout and an involuntary end, so "Signing out…" is not true for the second. The designer words it, and G1 confirms;
  - `age.field.month`, `age.field.year`, `age.continue`, `age.hint`, `age.invalid.month`, `age.invalid.year` (ICU), `age.invalid.future`, `age.blocked.close`. (R2, regulatory P11-10) These names are final.
- **R:**
  - `shell.notice.accountDeleted` ("account" allowed, item 72; true only after a 2xx);
  - `age.title`;
  - (R2, regulatory P11-1, item 71) `age.notice`, which carries:
    - that everyone is asked;
    - the purpose, "to check that the app is open to you";
    - that answering is voluntary, and what follows without an answer;
    - that only a yes-or-no and today's date are kept, never the month or the year;
    - where they are kept, true for the build: approved together with the recording switch (item 69).
    - Budget EN ≤ 300, HE ≤ 330.
  - (R2, item 78) `age.controller`;
  - (R2, item 79) `age.consent.label`;
  - `age.blocked.title`, `age.blocked.body`, (R2, item 76) `age.blocked.mistake`.
- **Bound:** `PRIVACY_POLICY_*`, with (R2, item 73) Hebrew twins on the held branch, and `legal.privacyContact`.
- **Removed:** `shell.notice.ageBlocked`; (R2, RA-130) `shell.offline.title`, `shell.offline.still`, and the offline glyph and state.

## 9. Back
- Roots, including age and ageBlocked, exit the app. Pushed screens pop, and modals dismiss.
- (R2) Logs on API 36 are mandatory (compliance).

## 10. Cannot be drawn
- a forced-update gate (TASKS row, DEC-195);
- REG-222;
- offline playback;
- the name or photo before /me;
- integration results;
- any inferred tint;
- Body and Archive content;
- any claim of "offline";
- the real strip;
- on the age route: the threshold or a hint of it, a default value, "account" outside the end notices (item 72), a retry, an AI line, and a pre-ticked consent box (R2);
- the final age copy.

## 11. Socket events and routes
As round 1. The age step consumes no route.

## 12. Evidence the charter requires
(spec.md owns the IDs; R2, P1-I B: the age evidence is P1's.)
- **Lab:**
  - every row of §6;
  - (R2, RA-131) the strip on a tab, on a pushed screen, on a modal with clearance, and absent on a `showsNowPlaying` route;
  - (R2, P1-P B) the rects drawn over a ground stand-in, plus a jest pin on the published rects. The field-inside-the-bands pass belongs to the field pages;
  - (R2, RA-139) the ending hold at 2.0;
  - (R2, RA-139) 320 dp with the down banner and Try again;
  - (R2, RA-136) retry failed at 2.0, the longest string;
  - (R2, RA-135) pushed and root errors;
  - (R2, RA-138) the link notice;
  - (R2, compliance P11-C6) the age ask and IME states on API 36 with 3-button and gesture navigation, as well as API 30 and 34;
  - the blocked state;
  - the monogram on Hermes;
  - the bounds at 1.3 and 1.5;
  - the announcement log for the single down path (R2, RA-130);
  - back on API 36.
- **Owed at the cutover on the real activity:**
  - the link logs, including a link held through the age route (RA-138);
  - airplane mode;
  - a cold start past the TTL;
  - `am kill`, then Recents;
  - "Don't keep activities" (R2, RA-133);
  - a font change in the foreground;
  - keyevent 4;
  - TalkBack output;
  - (R2, RA-133) a server-side family revoke mid-session, with logcat showing one teardown and the health lane stopped.
- **G11P:**
  - the release deep link;
  - predictive back;
  - the leak loop;
  - a cold start;
  - (R2, RA-133) a real network loss;
  - the Google chooser after an involuntary end, cross-referenced to P11.
  - DEC-192 ruling 7 applies after the cutover.

## 13. HALTs
- The shell has none.
- The age route lists CMP-081 (`INDEX.md:183`) and CMP-026 (`:128`).
- (R2, compliance P1-C6) Under P1-I B, the age-route compliance items are cleared in P1's pack.

## 14. Forks
(R2) DEC-195 rules every non-legal fork. The rulings: P1-A B′, P1-B B′, P1-C A, P1-D B, P1-E C, P1-F B′, P1-G not drawn, P1-H as chartered, P1-I B, P1-K B, P1-L B, P1-M as chartered, P1-N A, late facts (the charter's rule), X-LTR A, P1-P B, FY-2 three lines. The owner ruled P1-J A (item 66). The tables of round 1 stand as the record of the options. Two items stay open:
- **(R2) P1-O, the order of the age screen's controls (non-legal; designer and orchestrator).** Recommended: notice, controller line, privacy row, fields, invalid line, consent box, Well. The box comes after the fields, so the person consents to what they have just entered.

## 15. Owner questions
- O-1: closed by item 68. O-2: closed by item 69.
- **(R2) O-7, the age consent's record.** When recording is switched on at M4, is the item-79 consent also recorded as a consent record on the account (purpose, version, language and text hash, as item 53 does for consent)? Or does the attestation alone suffice? The recommendation is the regulatory-researcher's to prepare. Owner (c), T4.

## 16. Orchestrator values (DEC-087)
As round 1: banner grace 1400 ms and hold 1600 ms; boot deadline 3000 ms; readings notice once per 10 min; refresh deadline 15 s; the hold as built; REST deadline 15 s; transport retry 1–30 s with full jitter; teardown 3000 ms, 1500 ms per step; link time-to-live 15 min, debounce 2 s; storm cap 5 per 60 s; the age-clock floor plus 3 years; the Well hold 400 ms.
- (R2) Add: the year floor of 120 years.
=== END P1 charter ===

=== BEGIN P12 charter ===
# P12 charter: Splash, mark and icon (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y unless marked "at G". "(R2)" marks the round-2 changes.

G0 inputs: `docs/design-v2/pages/B1/P12/row.md`. The row cites no L1 ID.

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

What P12 needs from them:
- §0.2, including (R2) OPS-506 and X-LTR;
- §0.4;
- §0.5 in full;
- §0.7 (CMP-120);
- §0.8 (DEC-075 is still to be recorded).

## 1. Page
**ONE JOB, as the designer named it:** open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second. Never a second splash.

**Page entry:** `mobile/KokonadaHealth/src/pages/P12/index.ts`

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P12/index.ts`, `mobile/KokonadaHealth/src/pages/P12/splashHandoff.ts`, `mobile/KokonadaHealth/src/pages/P12/__tests__/`;
- `mobile/KokonadaHealth/src/design/lab/pages/P12/scenes.tsx`, BrandMark only;
- `mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts`;
- `mobile/KokonadaHealth/src/design/v2/components/BrandMark/BrandMark.tsx`: Views only, with an `ltr` root;
- `mobile/KokonadaHealth/scripts/brand/renderBrandV2.mjs` and `mobile/KokonadaHealth/scripts/brand/__tests__/renderBrandV2.test.ts`;
- `mobile/KokonadaHealth/scripts/brand/__tests__/bootsplash.test.ts`, re-pinned. Retire `:14` and `:19-20`. (R2, RA-148) The re-pinned case asserts one vector per qualifier and that no `drawable-<dpi>/bootsplash_logo.png` remains to beat it;
- resources (R2, P12-I A, DEC-195: one vector per face):
  - `mobile/KokonadaHealth/android/app/src/main/res/values/colors.xml` (`#030C15`);
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/values-notnight/colors.xml` (`#EFF7F8`);
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/drawable/bootsplash_logo.xml`;
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/drawable-notnight/bootsplash_logo.xml`;
  - deleted (J14):
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-mdpi/bootsplash_logo.png`
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-hdpi/bootsplash_logo.png`
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-xhdpi/bootsplash_logo.png`
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-xxhdpi/bootsplash_logo.png`
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-xxxhdpi/bootsplash_logo.png`
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_foreground.xml`, with `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` and `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml` repointed. The five `mipmap-<dpi>/ic_launcher_foreground.png` are deleted (J14);
  - `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_background.xml`;
  - `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml`.
- **Not in the slice:**
  - (R2, P12-J no, DEC-195) the legacy `mipmap-<dpi>/ic_launcher*.png`, unreachable at minSdk 26 (`android/build.gradle:4`). The custodian proves their death under J14;
  - `assets/bootsplash/*`;
  - `values/strings.xml`;
  - `values/styles.xml`;
  - iOS.
- **Lane:** LA, its own PR to main.

**SHARED BASE:** §0.5 only.

## 2. CONTRACT paths
None.

## 3. Where each field comes from
- **The ground:** `tokens.generated.ts:230` (`#030C15`) and `:413` (`#EFF7F8`).
- **The mark, interim:**
  - lens radius R;
  - a bead of 0.22R at (+0.354R, +0.354R), in the lower right;
  - dark: `field.restGlow` and `text.primary`; light: `plate.rim.base` and `bead.setting`;
  - 128 dp splash, 80 dp in-app, a 60 dp adaptive lens.
  - (R2, architect G4) The tokens hold no `brand.mark.splashCanvas` at G. LB owes it before G8.
- **One vector serves API 31 and above and API 26–30.** BootSplash is initialised at `MainActivity.kt:22`.
- (R2, architect G4 P12-5) **`windowBackground` per qualifier depends on F2's `styles.xml`,** which must land before the splash captures.

## 4. Handoff
As round 1.
- (R2, architect G4 P12-1; RA-149) A cold start routes first to `age`, `onboarding`, `connect` or `main`, never to `signIn`, because a pass lives in process memory. Every one of them paints the same ground.
- (R2) A cold start reaches `ageBlocked` only inside a process that already blocked, so a cold start never reaches it.

## 5. State matrix
As round 1, plus:
- (R2, RA-146) the splash at 320 dp and at 600 dp or more, with the mark 128 ± 1 dp, centred;
- (R2, RA-147) a locale change from en to he while backgrounded, then resume: no RNBootSplashView, with the direction applied.

## 6. Permissions, providers, links, ADRs
None. CMP-029 and CMP-129 apply. BrandMark is F10 group H.

## 7. Copy
`brand.mark.a11y` "Kokonada" (N). The launcher label is R and J18 (DEC-075), at the cutover.

## 8. Cannot be drawn
As round 1.

## 9. Evidence the charter requires
- **From the real app variant:**
  - the splash in both faces at API 28, 30, 34 and 36;
  - (R2, RA-146) at 320 dp and at 600 dp or more;
  - the adaptive icon on 28 and 34;
  - the monochrome on 34 and 36;
  - (R2, architect G4 P12-2) the API 28 round mask, as part of the adaptive capture; there is no legacy capture;
  - the badge check.
- **From the lab:** BrandMark. (R2) Its direction-identity half needs an LTR shot (X-LTR).
- **At the cutover:**
  - the handoff filmstrips;
  - the font-scale change;
  - (R2, RA-147) the locale change.
- **The 16 KB checks.**
- **G11P:** the cold-start median, 1000 ms or less.

## 10. HALTs
CMP-120.

## 11. Forks
(R2) Ruled by DEC-195: P12-A to P12-E, P12-G and P12-H (A), P12-I (A), P12-J (no). P12-F (DEC-075, CMP-137) is the owner's.
=== END P12 charter ===

=== BEGIN P11 charter ===
# P11 charter: Sign-in (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y unless marked "at G". "(R2)" marks the round-2 changes.

G0 inputs: `docs/design-v2/pages/B1/P11/row.md`. The row cites no L1 ID.

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

## 1. Page
**ONE JOB (proposed, for the designer to name):** let a person start with one official Google button, having read first what is kept and who receives it, and having accepted the terms of use by their own separate tick.

**Scope (R2, P1-I B, DEC-195).** The age route, its states, its copy and its evidence are P1's. P11 is the `signIn` route only, reached only after a pass in this process. (R2, architect G4 P11-4; RA-143) There is no `idle.reason` state: every end routes to the age page first.

**Page entry:** `mobile/KokonadaHealth/src/pages/P11/route.ts`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P11` (`route.ts`, `SignInPage.tsx`, `signInModel.ts`, `copy/keys.ts`, `__tests__/`), plus `mobile/KokonadaHealth/src/design/lab/pages/P11/scenes.tsx` and `fakeSignInPort.ts`.

**SHARED BASE:** §0.5 and §0.6, plus:
- `mobile/KokonadaHealth/src/legal/legalLinks.ts`;
- `mobile/KokonadaHealth/src/auth/authErrors.ts`, the kind type;
- (planned) `mobile/KokonadaHealth/src/app/ports/signIn.ts`;
- (planned) `mobile/KokonadaHealth/src/legal/terms.ts` (R2, RA-120): `TERMS_VERSION`, null until M4;
- `mobile/KokonadaHealth/src/design/v2/components/BrandMark/BrandMark.tsx` and `mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts` (planned);
- the six Google images:
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark@2x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark@3x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light@2x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light@3x.png`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`: `GoogleSignInButton/GoogleSignInButton.tsx`, `AppleSignInSlot/AppleSignInSlot.tsx`, `LegalLinks/LegalLinks.tsx`, `Link/Link.tsx`, `ReservedSlot/ReservedSlot.tsx`, `InlineNotice/InlineNotice.tsx`, `ProgressText/ProgressText.tsx`, `Heading/Heading.tsx`, `VoiceText/VoiceText.tsx`, `Icon/Icon.tsx`, `Checkbox/Checkbox.tsx`, `AiDisclosure/AiDisclosure.tsx`. (R2) AiDisclosure is added because the first layer binds the shared AI constant;
- the Well as built at G (FY-1 A, DEC-195):
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`
  - `mobile/KokonadaHealth/src/design/v2/field/crossfade.ts`

## 2. CONTRACT paths

**C7, delta.** Files: `mobile/KokonadaHealth/src/auth/auth.ts`, `mobile/KokonadaHealth/src/auth/authErrors.ts`, (new) `mobile/KokonadaHealth/src/net/serverWait.ts`, `mobile/KokonadaHealth/src/auth/__tests__/loginFlow.test.ts`, `mobile/KokonadaHealth/src/auth/__tests__/authErrors.test.ts`.
- **Baseline:**
  - the typed kinds (`authErrors.ts:9,22-28`);
  - the silent cancel (`auth.ts:102`);
  - the 15 s exchange deadline after the Google step (`:25`, at G). (R2, architect G4 P11-3; RA-142) 15 s, never 20 s. `busy` ends only on the port's typed outcome, and the deadline arrives as `network`; no page timer exists;
  - a 200 without `user.id` installs nothing.
- **`exchangeGoogle` has no side effects.** It requires both tokens. (R2, RA-144) A malformed 200 (no token, no refresh, or an id that is not 24 hex) installs nothing and maps to `server`.
- **Native codes as literals owned by `authErrors.ts`; IN_PROGRESS silent.** A guard checks the global mock (`jest.setup.js:30-37`). (R2, architect G4 P11-7) The `generic` key maps `unknown` plus DEVELOPER_ERROR.
- **`rateLimited` carries `retryAfterSec`,** clamped to 1–15 (P11-G A, DEC-195).
- (R2, compliance P11-C8) **A pin: `GoogleSignin.configure` (`auth.ts:85`, at G) carries only `webClientId`.** No `scopes`, `offlineAccess` or `forceCodeForRefreshToken`.
- (R2) **The adapter sends `ageAttestation` and `termsVersion` only when their switches are on.** Both are off until M4, by item 69.
- (R2, RA-120) **The echo-and-refuse rule, client half.** If the exchange sent `termsVersion` v (or `ageAttestation`), a 200 must echo `terms:{version:v}` (or `ageAttestation:{over16:true}`). Otherwise the client installs nothing, makes 0 Keychain writes, and the outcome is `server`. Pin: `shadow.signInAttestation`, with these cases (only bindings may adapt):
  - unticked;
  - no pass;
  - what the exchange carries;
  - a missing echo.
- (R2, RA-145) The unticked-box pin is QA-176 (proposed).
- **v1's `signInWithGoogle` keeps its behaviour.**
- **Review:** J3, J11, J2.

**LG-B1-1, backend.** Files:
- `backend/app/controllers/authController.js`;
- `backend/app/models/User.js`;
- (new) `backend/app/config/terms.js`;
- `backend/app/services/privacy/userDataExport.js`;
- `backend/tests/auth.controller.test.js`, `backend/tests/shadow.auth.test.js`;
- `docs/PRIVACY_DECLARATIONS.md`.

**Changes:**
- **`handleSso` (`:46-105`):**
  - (R2, RA-120) **Server half of echo-and-refuse:**
    - A non-null `termsVersion` that differs from `TERMS_VERSION`, or a `termsVersion` while `TERMS_VERSION` is null, gets 409 `terms_version_mismatch`, and nothing is created or updated.
    - An equal one records `termsAcceptance{version, at}`, with `at` from the server's clock, and echoes `terms:{version}`.
    - `ageAttestation:{over16:true}` is recorded as `ageAttestation{over16:true, at}` and echoed only while the server's `AGE_ATTESTATION_RECORDING` (`config/terms.js`) is on. If it arrives while that is off, the answer is 409.
    - Both switches flip with the approved copy in the M4 PR (item 69).
  - **Recorded at creation and at each sign-in that carries them.** The month and the year are never accepted.
- (R2, RA-120) **Required for new accounts at the cutover.** `config/terms.js` holds `REQUIRE_SIGNUP_ATTESTATION` (false). The cutover PR flips it, when v1 sign-in retires. While it is true, a new account without both fields gets 422 and nothing is created.
- **`User.js`** gains both paths (T4). `avatarUrl` (`:18`) stays until BE-277's (b) purge before publication (item 44). `publicUser` (`:38`) keeps it until the cutover.
- **The export** (`userDataExport.js:56`) adds both fields.
- **The declarations** (`PRIVACY_DECLARATIONS.md:50`, BE-278) change under (c).

**(R2, RA-120) The G7 backend contract test** (`backend/tests/auth.controller.test.js`, on a real mongod):
- equal version: persists `{version, at}` with a server timestamp, and echoes it;
- mismatch, or version while null: 409, no document written;
- attestation while recording is on: persists `{over16:true, at}` and echoes it;
- attestation while off: 409;
- month or year fields in the body: ignored and never stored;
- `REQUIRE_SIGNUP_ATTESTATION` true: a new account without either field gets 422; a returning account is unaffected;
- all switches at their defaults: v1's body behaves exactly as today.

**Review and owner classes:**
- T4: regulatory-researcher, architect, security-auditor and owner (c).
- Paths: J3, J4, J13, J5, J2, J12 and J18.
- The Data safety update needs (c).
- (R2) BE-256 is amended, or a new row is filed: POST `/signup` and `/login` (`routes/auth.js:15-16`) bypass both fields.

**Pinned:** `routes/auth.js:11`; the 422 at `:57-61`; the pair at `:90-97`; no `deviceToken` (CMP-115).

## 3. Where each field comes from

| Field | Source |
|---|---|
| Mark, wordmark | BrandMark, `brand.wordmark` |
| Tagline | R `heldCopy`, collapsible |
| First layer | R `heldCopy`, required, above the button. (R2) Its parts are in §6 |
| (R2, item 70) Parental line | R `heldCopy` `signIn.parental`, for everyone, required, between the first layer and the terms row. Budget EN ≤ 90, HE ≤ 100 |
| Terms box | the F10 Checkbox, labelled `signIn.terms.label` (R). Page memory, cleared on unmount, never pre-ticked |
| (R2, architect G4 P11-5) Terms link | `TERMS_OF_USE_URL`, `_LABEL`, `_HINT` and `_OPEN_FAILED`, added to `legalLinks.ts` by the held branch (J18, (c)), with Hebrew twins; a reserved place until then |
| Google button | the official image. (R2, compliance P11-C2) Every settled frame is at opacity 1 and native scale, with no dimmed resting state (FY-1 A, DEC-195) |
| Apple | iOS only |
| Busy | the port's latch; ProgressText after 400 ms; it ends only on the outcome |
| Error | a typed outcome mapped to a key; nothing reads `message` |
| Privacy link | `PRIVACY_POLICY_*`, `openURL` only. (R2, item 73) Hebrew twins. (R2, compliance P11-C3) The held branch changes `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together (DEC-186, J18, (c)); `legalLinks.test.ts` pins the two equal; the same address goes in the Play Console and on the OAuth consent screen |
| Contact | `legal.privacyContact`, bare (P1 §3) |
| Reason notice | none |

## 4. State matrix
- terms unticked: the hint holds the button's place;
- ticked: the button crossfades in (≤ 1 per 400 ms), and every settled frame is at full opacity;
- untick after tick;
- idle, busy, cancelled;
- errors: network (including the deadline), playServices, noEmail, rateLimited, server, rejected, unknown or generic;
- (R2, RA-141) success without the echo (or with a different one): installs nothing and shows `signIn.error.server`;
- (R2, RA-144) a malformed 200: the same;
- success;
- the privacy and terms links open, or fail to open;
- the slots at their budget.
- Both faces, font 2.0, LTR (X-LTR) and RTL, reduced motion, battery saver, 320 dp, and 600 dp or more.
- (R2, RA-144) A process death in the chooser lands on the age route, unasked (P1 invariant 14).

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none.
- **Consent:** none at sign-in. Sign-in is kept apart from consent (REG-035), and the terms tick is acceptance of the terms.
- **Providers:** Google Sign-In; Apple as an iOS slot.
- (R2, compliance P11-C4) **The legacy Google Sign-In API is deprecated.** A TASKS row and a decision come before the cutover, with an explicit `play-services-auth` version pin.
- **No deep link, exported activity, token in a URL or file export.**
- **G9:** the security-auditor runs on P11.
- **ADRs:** not applicable.
- **New components:** none page-specific. The F10 Checkbox is new; LB owes `checkbox.*`.

## 6. Copy
- **N:**
  - `brand.wordmark`;
  - `signIn.google.a11y`;
  - `signIn.busy`;
  - `signIn.error.*` (rateLimited with `retryAfterSec`, clamped 1–15);
  - the terms hint (G1 classifies it);
  - (R2, regulatory P11-9) `signIn.terms.openFailed`.
- **R (held branch):**
  - `signIn.tagline`, a voice role under the U+05F4 guard (R2, compliance P11-C5).
  - `signIn.notice.firstLayer.*`:
    - (R2, regulatory P11-4, REG-217) `who`: "Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧", plus what Kokonada keeps ("keeps", not "shares"): the Google name, the email address and the Google account ID, and why;
    - (R2, regulatory P11-5) `use`: the recipients line (hosting, the database in Sydney with no backup, error reports, email) plus the shared AI constant `legal.aiDisclosure.short`, bound and never re-typed. The health clause stays optional and truth-gated on BE-264 (item 37). Budget EN ≤ 310, HE ≤ 340; the first layer totals about 730 EN and 800 HE, and the designer re-cuts it;
    - (R2, regulatory P11-6) `choice`: "Signing in is your choice and no law requires it". No "at any time";
    - the rights of access and correction, and the GDPR set, at EU grade.
  - (R2, item 70) `signIn.parental`.
  - `signIn.terms.label`.
- **Bound:** `PRIVACY_POLICY_*` and `TERMS_OF_USE_*`, with Hebrew twins, and `legal.privacyContact`.
- **Removed:** `signIn.notice.age`; every `age.*` key (P1's); (R2) `idle.reason`.
- (R2, item 77) **v1 keeps its own AI line until the cutover.** The shared constant enters with the held branch.

## 7. Back
Back exits the app. In the chooser, back is a cancel.

## 8. Cannot be drawn
As round 1. (R2) Also: no tint on the Google image at any settled frame.

## 9. Socket events and routes
- **Consumed:** POST `/api/auth/google`, through SignInPort only.
- **Not consumed:** `/signup` and `/login`.
- **P11 emits nothing.**

## 10. Evidence the charter requires
- idle on 28 and 34, and (R2, compliance P11-C6) on API 36 with 3-button and gesture navigation;
- unticked, and ticked on 36. (R2, compliance P11-C2) The settled ticked frame is pixel-equal to the asset;
- busy;
- every error kind;
- (R2, RA-141 and RA-144) the missing-echo case and the malformed case;
- the open failures;
- the slots at their budget at 2.0, including `signIn.parental`;
- 320 dp and a large screen;
- image bounds at 2.0 equal to those at 1.0;
- RTL pixel equality.
- **Jest:**
  - `shadow.signInAttestation` (RA-120, QA-176);
  - the `configure` pin;
  - the voice-role guard;
  - the exact-string pin on the contact `openURL`.
- **G11P:** a release sign-in, a silent cancel, the Play services dialog, and the chooser after an involuntary end.
- **At the cutover:** the local evidence backend with the backend half of RA-120, and the stored fields quoted by kind, never by value.

## 11. HALTs
CMP-026, CMP-081, CMP-099.

## 12. Forks
(R2) Ruled by DEC-195: P11-A (the English image), P11-B and P11-C as built, P11-G A, P11-H / FY-1 A.
- **The owner's:** P11-E (the exchange body, T4, (c)) and the recording switches (item 69).
- O-6: closed by item 69 for the switch. The terms text and the version value come at M4.
=== END P11 charter ===

=== BEGIN P10 charter ===
# P10 charter: Onboarding (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y unless marked "at G". "(R2)" marks the round-2 changes.

G0 inputs: `docs/design-v2/pages/B1/P10/row.md`. The row still reads "a reserved slot for an age step". Q1 moved the age step to P1, and amending the plan row is J16, owner (a).

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

## 1. Page
**ONE JOB:** in three calm steps on the real plate, let a person feel that a placed point becomes their music and that an AI does the reading, while asking for nothing.

**Page entry:** `mobile/KokonadaHealth/src/pages/P10/OnboardingPage.tsx`

**PAGE SLICE:** `mobile/KokonadaHealth/src/pages/P10` (`OnboardingPage.tsx`, `route.ts`, `OnboardingPanel.tsx`, `onboardingModel.ts`, `copy/keys.ts`, `__tests__/`), plus `mobile/KokonadaHealth/src/design/lab/pages/P10/scenes.tsx`.

**(R2, RA-152, RA-129) Merge precondition.** 13635c2, or the integration branch's successor that contains it, is merged into `design/v2-b1` before P10's G7. Until then the late-exit rule, the structural reading order (`readingOrder.ts`) and the "late exit under a loaded JS thread" states have no source. Once it is merged, `readingOrder.ts` loses its "planned" mark.

**SHARED BASE:** §0.5 and §0.6, plus the following (traced from imports; G9 re-declares it from madge):
- **Field:** `mobile/KokonadaHealth/src/design/v2/field/`: `FieldView.tsx`, `FieldSurface.tsx`, `FieldFallback.tsx`, `fieldImage.tsx`, `effect.ts`, `blueNoise.ts`, `blueNoise.generated.ts`, `fieldShader.ts`, `fieldLaw.ts`, `uniforms.ts`, `fallbackDraw.ts`, `fallbackModel.ts`, `fallbackReport.ts`, `fieldDriver.ts`, `fieldFrame.ts`, `placementLedger.ts`, `crossfade.ts`, `statics.ts`, `firstFrameReport.ts`, `surfaceDrawReport.ts`.
- **Clock, motion and colour:**
  - `mobile/KokonadaHealth/src/design/v2/clock/fieldClock.ts`, `mobile/KokonadaHealth/src/design/v2/clock/frameDt.ts`;
  - `mobile/KokonadaHealth/src/design/v2/motion/breathPhaser.ts`, `mobile/KokonadaHealth/src/design/v2/motion/breathLaw.ts`;
  - `mobile/KokonadaHealth/src/design/v2/color/oklab.ts`, `mobile/KokonadaHealth/src/design/v2/color/mixSafe.ts`, `mobile/KokonadaHealth/src/design/v2/color/redBand.ts`, `mobile/KokonadaHealth/src/design/v2/color/sweepConvert.ts`.
- **The hero group:**
  - `mobile/KokonadaHealth/src/design/v2/components/Plate/Plate.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Plate/geometry.ts`, `mobile/KokonadaHealth/src/design/v2/components/Plate/rim.ts`, `mobile/KokonadaHealth/src/design/v2/components/Plate/index.ts`;
  - (planned, 13635c2) `mobile/KokonadaHealth/src/design/v2/components/Plate/readingOrder.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/RimLabels/RimLabels.tsx`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/arc.ts`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/draw.ts`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/index.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/Bead/BeadLayer.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Bead/Bead.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadModel.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadTimeline.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadPresence.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/useBeadPresence.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/PlateTouch.tsx`, `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/PlateEntry.tsx`, `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/plateTouchModel.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`, `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/CommitCTA.tsx`, `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/ctaState.ts`.
- **Logic:** `mobile/KokonadaHealth/src/experience/wheel/wheelGeometry.ts`, `mobile/KokonadaHealth/src/state/hot/laneCommit.ts`.
- `mobile/KokonadaHealth/src/pages/P1/navigation/useScreenFocus.ts` (planned).
- (planned) `mobile/KokonadaHealth/src/app/ports/onboarding.ts`. (R2, architect G4 P10-2) It carries `haptics: PlateHaptics`, which PlateTouch requires (`components/PlateTouch/PlateTouch.tsx:28-45`). `onboardingAdapter.ts` wraps the device haptics, the lab injects a recording fake, and the page never imports `playbackServices.ts`.
- **(planned, F10):** `Button/Button.tsx`, `VoiceText/VoiceText.tsx`, `PagerDots/PagerDots.tsx`, `AiDisclosure/AiDisclosure.tsx`, `ReservedSlot/ReservedSlot.tsx`, `EmotionListSheet/EmotionListSheet.tsx`, `Sheet/Sheet.tsx`, `Heading/Heading.tsx`, `Icon/Icon.tsx`, under `mobile/KokonadaHealth/src/design/v2/components/`.
- (R2, FY-6, DEC-195; architect G4 P10-5) **ListEntry leaves the SHARED BASE,** because PlateEntry is the only path to the list.
- **Never:** `mobile/KokonadaHealth/src/legal/legalCopy.ts`.

## 2. CONTRACT paths
**C8.** (new) `mobile/KokonadaHealth/src/onboarding/accountOnboarding.ts` and its test.
- `hydrate`, `isSeen`, `markSeen` and `forget` per uid, with the key `koko.onboarding.<uid>.seen`. Writes return their results.
- v1 (`onboardingStore.ts:16`, its pin at `onboardingStore.test.ts:33`) is retired at the cutover.
- The legacy key is deleted only in `firstBoot.ts`.
- `forget` runs in C9 on deletion.
- (R2, P10-A A, DEC-195) A REG-206 entry.
- **Review:** J2.

**Backend gap:** none.

## 3. Where each field comes from
- **Step lines:** R, voice role, under the U+05F4 guard (R2, compliance P10-C3).
- **Plate and rim words:** F10, with the rim words R and under the same guard.
- **Beads:**
  - page-local, at most 3, never written, emitted or persisted;
  - the page passes `screenToCircumplex` as `toPoint` (the QA-087 and QA-088 amended lines);
  - (R2, RA-128) the list path (PlateEntry → `onOpenList` → EmotionListSheet) calls the same `onPlace` with the same cap.
- **Field:** FieldView (abyss, `useTokens`, `staticsFor`, local taps, `stress:0`, `confidence:null`, `genesis:false`).
  - The tier comes through P1's motion port, with a fixed clock at 11 000 ms at the still tier.
  - (R2, at G; RA-151) FieldView has an `active` input (`src/design/v2/field/FieldView.tsx:102-106,121`) that gates every frame (`:258`). P10 passes `active = focused && appActive`, and the motion-fake tests (blur, background, still → 0 callbacks) bind to the real prop.
  - (R2, at G; RA-150, architect G4 P10-3) F1's JS ledger runs in fallback (`FieldView.tsx:27-30,263-282`), so the CTA starts in fallback too.
- **(R2, P10-E A, DEC-195; regulatory P10-1; compliance P10-C1; RA-126) AI line:**
  - `AiDisclosure` holds the R `heldCopy` slot `legal.aiDisclosure.short`, which never collapses and never imports `legalCopy.ts`;
  - it is one key with no state input, shared with P11's first layer;
  - its final text is the item-38 sentence, approved at M4 and entering only with the new interface (item 77);
  - budget EN ≤ 140, HE ≤ 150 (regulatory P10-2), with the plate not moving at that budget;
  - shown on the first frame, not a live region, read before the plate.
- **Pager:** PagerDots.
- **(R2, CTA wiring, DEC-195) CTA:** CommitCTA with `onStart={cta.start}` directly. Continue moves to the next step. Begin and Skip call `markSeen(uid)` through the flags port.
- **(R2, items 74 and 75; compliance P10-C2; RA-122) Consent place:** a `reservedPlace`.
  - It renders nothing and takes no space in app builds, so it does not block navigation.
  - In the lab, inert outlines are allowed: no role, no label, no action, not focusable, marked "RESERVED · not final".
  - The plate stays inert while the outlines show.
  - Its existence is DEC-066, still to be recorded.
- **Plate anchoring:** per the designer's ruling 6b.
- **Completion:** `markSeen(uid)`.

## 4. State matrix
- each step;
- 0, 1 and 3 beads; replace; remove the latest;
- (R2, RA-128) the list sheet open;
- the field at full, low, still and fallback, and (R2, RA-150) fallback with the CTA: one tap shows Continue, and Begin completes;
- Skip, Continue, Begin, completion;
- a key-value write failure;
- the lab reserved outlines;
- both faces, 2.0, LTR and RTL, 320 dp, large screens;
- UI idle within 5 s;
- (R2, RA-152) the late exit under a loaded JS thread, once 13635c2 is merged.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none; the AST guard with its planted file (QA-156). (R2, RA-122) `shadow.p10Closure` also bans consent modules.
- **Consent:** the reserved place only.
- **Providers:** none.
- **No deep link, exported activity, token in a URL or file export.**
- **ADR-0005 and ADR-0013:** as round 1.
- **Components:** OnboardingPanel (page-specific). The rest are F10.

## 6. Copy
- **N:** `onboarding.continue`, `.begin`, `.skip`, `.pager.a11y`. `onboarding.plate.hint`: no duty found by the regulatory-researcher.
- **R:** the step lines (step 3 truth-gated at M4, DAN-135); the rim words and `plate.a11y.*` (shared with P2, classified at P2's G1); `legal.aiDisclosure.short`.
- **Removed:** `onboarding.age.*`; any binding to `legalCopy.ts`.

## 7. Back
- (R2, RA-153) Back first closes an open EmotionListSheet.
- Then, on steps 2 and 3, back goes to the previous step and keeps the beads.
- On step 1, back exits the app.

## 8. Analytics
None (DEC-065, still to be recorded).

## 9. Cannot be drawn
As round 1.

## 10. Socket events and routes
None.

## 11. Evidence the charter requires
- each step;
- the plate at 0, 1 and 3 beads, at the hardest placement;
- four tiers in both faces;
- (R2, RA-150) the forced fallback with the CTA;
- (R2, compliance P10-C4) the AI line and Skip at 2.0 on API 36;
- the AI line at the raised budget;
- the plate LTR under RTL;
- the plate centre pixel-equal across steps;
- the Skip and completion filmstrips;
- (R2, RA-152) the late-exit filmstrip after 13635c2.
- **Jest:**
  - (R2, RA-150) "forced fallback: one tap shows Continue; Begin completes";
  - (R2, RA-128) "3 list placements + 1 evicts the oldest; nothing sent; the sheet's BackHandler is gone after close";
  - (R2, RA-126) the AI line is identical under every fake-port combination;
  - (R2) the voice-role guard.
- **G11P:** as round 1, including 0 Skia frames over 10 s while blurred, now buildable at G.

## 12. HALTs
CMP-086.

## 13. Forks
(R2) Ruled by DEC-195: P10-A A, P10-C (`firstBoot.ts` only), P10-E A, FY-6, the CTA wiring.
- **The owner's:** P10-B / DEC-066 (existence), and items 74 and 75 (rendering).
- P10-D was removed.
=== END P10 charter ===

AUTHORED @ 45a6c7998087609c3df3218391761b3368b45b49