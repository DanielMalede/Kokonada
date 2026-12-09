# P1 charter: Shell and system states, with the pre-sign-in age step (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, branch `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root.
- (R2b) Input SHA (J1b): `2b1d03a38241f0661d345424c56872dbaf0b46e0`. "(R2b)" marks this revision's changes, each next to the ID it answers. R2b line references were read at J1 (`0e10032fec60ed32d97c93209f64b864fb6d7847`). J1b changes only `docs/design-v2/decisions/DEC-194.md` and its row in `docs/design-v2/DECISIONS.md`, so those references hold at J1b.
- (R3) Input SHA (L2): `a12b6c2a55d056d681612ac74deb86a39d9b49c4`. "(R3)" marks this revision's changes, each next to the item or finding it answers. R3 line references were read at L2. This round is limited to DEC-194 items 91–97 (item 98).
- (R2) Line references were read at Y (`ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3`) unless marked "at G".
- "(Y)" marks the round-1 changes against 2026-11-24. "(R2)" marks the round-2 changes, with the finding they answer.
- "(planned)" marks a path that does not exist at G.

G0 inputs: `docs/design-v2/pages/B1/P1/row.md`. The row cites no L1 registry ID. (R2b) Also:
- `docs/design-v2/decisions/DEC-194.md` Rounds 12, 13 and 14 (DEC-194 items 80–88), read at J1b;
- DEC-194 items 89–90 (Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md Round 15);
- the G1 round-2 texts `Kokonada-private/design-v2/B1_round2/compliance_G1_at_118e7fd.txt`, `Kokonada-private/design-v2/B1_round2/regulatory_G1_at_118e7fd.txt` and `Kokonada-private/design-v2/B1_round2/resilience_G1_at_118e7fd.txt`.
- (R3) `docs/design-v2/decisions/DEC-194.md` Rounds 16, 17 and 18 (items 91–98) and `docs/design-v2/decisions/DEC-196.md`, read at L2;
- (R3) the round-2 wave-2 verdicts in `docs/design-v2/pages/B1/verdicts/`: 0021 (compliance, P1-D1 to P1-D10), 0022 (regulatory, REG-P1-G5R2-1 to -8), 0023 (the architect's co-sign, P1-R2-1 to -7, with its build note) and 0024 (resilience, RA-166 to RA-172).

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
  - (R2b, DEC-194 items 88 and 89) Nor does it reach the bundled legal documents (`src/legal/documents/**`, planned). The reader's lab scenes use a neutral sample document (§12).
- **(R2, X-LTR A, DEC-195; architect G4 P1-8) LTR captures.** A launch-argument direction lands in the lab, as its own PR, before any G8d capture. It touches `android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt` (J6) and `src/design/lab/LabRoot.tsx`. The manifest records the observed `isRTL` and tier, and refuses a shot whose observed state differs from the requested column. Today the lab forces RTL (`DesignLabActivity.kt:36-37`) and `LabRoot.tsx:289-291` refuses LTR.
- **What the lab cannot capture (RA-14):** deep links, the native splash and its handoff, process death and real ports. `gates.json` lists each of these by id as owed at the cutover's G11e on the real activity. (R2b, RA-159) So are the pre-sign-in exit-and-relaunch runs (§12).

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
  - (R2b, RA-158) The gate is not opt-in.
    - Each page's `copy/keys.ts` classes every key N or R.
    - A route's `regulatedKeys` is required and derived from its page's R keys, never hand-listed.
    - A test asserts that every route's set equals its page's R keys, and that the gate refuses a planted undeclared R key.
    - The test also carries a planted route, so it cannot pass on an empty route table before the cutover.
    - Pin: `shadow.regulatedSlots`.
  - (R2b, DEC-194 item 88) The legal reader's route counts each bundled document as an R key, under the same gate.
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
- **(R2b, compliance R2-2) The per-page lists are the batch record's job.** The scribe writes them into `docs/design-v2/pages/B1/gates.json`, as the compliance G1 round-2 text states them, and B1's G1 counts as passed only once they are there:
  - P1: CMP-008, CMP-026, CMP-081;
  - P12: CMP-120;
  - P11: CMP-026, CMP-081, CMP-099;
  - P10: CMP-086.
  - Each page's own HALT section points to that list and does not restate it as the source.
- **Lines in `docs/design-v2/registry/INDEX.md`:** CMP-026 `:128`, CMP-081 `:183`, CMP-086 `:188`, CMP-099 `:201`, CMP-120 `:222`.
- **CMP-008 (`:110`) and CMP-021 close on OPS-501.** (R2b, compliance R2-4) CMP-021 sits on no B1 surface. CMP-008 is listed under P1, because P1 hosts the strip on every main route (P1-L B). The v2 strip's own link-back clears at B2 G8-6 and G12, and the cutover's G1 refresh reads P1's list.
- (R2) **No new HALT.** P1-L B is ruled, so its conditional HALT does not arise (compliance P1-C1). (R2b) The G1 round-2 re-run opened none either. Whether the in-app reader (DEC-194 items 88 and 89) affects CMP-026 is a G5 question (§7).

### 0.8 Rulings this batch presumes (T9)
- (R2) **Recorded at G:**
  - DEC-192 (rulings 6–17);
  - DEC-193;
  - DEC-194 (the owner's items 1–6 and 21–79, verbatim). That includes the age step, items 22, 26, 28, 30–34, 38, 43, 44 and 49, and items 66–79;
  - DEC-195 (B1's non-legal forks).
- (R2b) **Recorded at J1:** DEC-194 Rounds 12 and 13, items 80–85 (RA-154, compliance R2-1, REG-P1-R2-1).
  - Item 85: the DEC-194/195 records PR marks DEC-050 and DEC-075 decided and points DEC-044 and DEC-056 at their interim rulings (DEC-147, DEC-148), under owner (c) at that PR's merge.
  - Until that PR merges, the DEC-075 line below and T9 on DEC-050, DEC-044 and DEC-056 stand.
  - No other charter change follows from item 85.
- (R2b) **Recorded at J1b:** DEC-194 Round 14, DEC-194 items 86–88. Item 86 rules F-AC1 B, item 87 rules F-AC2 B, and item 88 rules the in-app reader.
- (R2b) **Ruled, and to be recorded in DEC-194 after the round-2 record:** DEC-194 items 89–90 (Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md Round 15).
  - Item 89 rules F-READ A.
  - Item 90 rules the age-consent record for accounts that have none.
  - A batch PR or a gate verdict that presumes them waits until they are in `docs/design-v2/decisions/DEC-194.md`.
- (R3) **Recorded at L2:**
  - DEC-194 items 89–98, in `docs/design-v2/decisions/DEC-194.md`. The wait in the bullet above is over for items 89 and 90.
  - DEC-196: F-EXIT A with its conditions RA-162 and RA-163, F-WAIT B, and item 84's surface.
  - Items 91, 94 and 95 rule the reset on the Google step and its line. Items 92, 96 and 97 rule the policy notice. Item 93 rules the terms language. Item 98 allows this round.
- (R2) **Still to record before a batch PR or a gate verdict presumes them** (architect G4 P1-9):
  - M1's DEC-065 ("no report"; OPEN at `DECISIONS.md:98`);
  - DEC-075 ("Kokonada"; `:108`; DEC-195 says "to be recorded");
  - DEC-066's existence for P10 (`:99`). Items 74 and 75 rule only how the place renders;
  - the orchestrator's X-2 and X-3;
  - the designer's F10 rulings 6b and 9 (`Kokonada-private/design-v2/F10_G8_hero_designer_rulings_2026-11-25.md`);
  - the DEC-087 values (§16);
  - (R2b) the orchestrator's rulings, under DEC-142, on F-EXIT (§14) and on P11's F-WAIT, which reopens a non-legal DEC-195 row (P11-G A, FY-3; RA-160).
  - (R3) F-EXIT and F-WAIT are recorded (DEC-196). Still to record: the rulings on this round's forks F-95E, F-96K, F-97P and F-ABANDON (§14) and on P11's F-93.

## 1. Page

**ONE JOB, as the designer named it:** keep every person in the right place inside one quiet, uncoloured frame, and when the connection or the session fails, say so plainly and without blame. (Y) P1 now draws the age step, so the designer re-states the ONE JOB if it no longer covers it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P1/ShellRoot.tsx`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P1`, with:
- `ShellRoot.tsx`;
- `navigation/`: `contract.ts`, `RootStack.tsx`, `MainTabs.tsx`, `screenOptions.ts`, `linking.ts`, `linkHold.ts`, `useScreenFocus.ts`, `useChromeRects.ts`, `ChromeHost.tsx`, `StripSlot.tsx`, (R2b, DEC-194 item 88) `LegalDocRoute.tsx`;
- `boot/`: `bootMachine.ts`, `useBoot.ts`, `BootFrame.tsx`, `teardownHold.ts`;
- `age/`: `AgePage.tsx`, `AgeBlockedPage.tsx`, `ageInput.ts`. (R2, P1-I B, DEC-195) The age route's pack is P1's: its states, copy and evidence live in this charter and in P1's spec;
- `system/`: `SystemStateHost.tsx`, `connectionDisplay.ts`, `ingestNotice.ts`, `PageErrorBoundary.tsx`, `foregroundReturn.ts`, `monogram.ts`, (R3, items 92 and 96) `policyNotice.ts`, a pure reducer;
- `copy/keys.ts` and `__tests__/`;
- lab files under `mobile/KokonadaHealth/src/design/lab/pages/P1/`: `scenes.tsx`, `PlaceholderPage.tsx`, `FakeStrip.tsx`, `labRouteTable.ts`, `fakePorts.ts`, `fakeAgePort.ts`, (R2b, DEC-194 item 88) `sampleLegalDoc.ts`, (R3, item 92) `fakePolicyPort.ts`.

The shell lane also writes the `src/app/**` files of §0.5 and `mobile/KokonadaHealth/src/app/__tests__/`. That directory holds:
- a Q1 contract test per port;
- route-table completeness;
- the strip invariant;
- "no lab path in the real route table's closure";
- (R2) the regulated-slot gate (RA-121);
- (R2b, RA-158) the derived-`regulatedKeys` equality test with its planted undeclared key.

`firstBoot.ts` purges the legacy MMKV key `koko.onboarding.seen` (`src/onboarding/onboardingStore.ts:16`) and the Keychain service `com.kokonadahealth.jwt` (`src/experience/profile/profileServices.ts:24`).

**SHARED BASE:** §0.5 and §0.6, plus:
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `Icon/Icon.tsx`, `Button/Button.tsx`, `IconButton/IconButton.tsx`;
  - `NavBar/NavBar.tsx`, `NavItem/NavItem.tsx`, `TopBar/TopBar.tsx`, `Avatar/Avatar.tsx`;
  - `ConnectionBanner/ConnectionBanner.tsx`, `InlineNotice/InlineNotice.tsx`, `StatusMark/StatusMark.tsx`, `ErrorState/ErrorState.tsx`;
  - `ProgressText/ProgressText.tsx`, `Heading/Heading.tsx`;
  - `TextField/TextField.tsx`, `LegalLinks/LegalLinks.tsx`, `Link/Link.tsx`, `ReservedSlot/ReservedSlot.tsx`;
  - (R2, item 79) `Checkbox/Checkbox.tsx`;
  - (R2b, DEC-194 item 88) `LegalReader/LegalReader.tsx`, the one reader that P1, P11, P9 and P14 share.
- The Well and its closure, as built at G:
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`
  - `mobile/KokonadaHealth/src/design/v2/field/crossfade.ts`
- `mobile/KokonadaHealth/src/legal/legalLinks.ts`, read-only (J18).
- (R2b, DEC-194 items 80, 83 and 87) (planned) `mobile/KokonadaHealth/src/legal/terms.ts`, read-only (J18): the age-consent version and text-hash constants the age adapter reads. P11 §1 owns the file.
- (R2b, DEC-194 items 88 and 89) (planned) `mobile/KokonadaHealth/src/legal/documents/privacy.en.ts`, `privacy.he.ts`, `terms.en.ts`, `terms.he.ts` and `index.ts`, read-only (J18, (c)): the bundled documents, filled by the held branch.
  - (R3, P1-R2-3) No file of the PAGE SLICE imports them. They reach the reader through the injected resolver (§5), which `src/app/**` binds. They stay listed here on purpose: a change to them makes P1's build-gate verdict stale.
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
  - (R2b, REG-P1-R2-1) `age` on the device stays `{over16, on}`. The age consent's version, language and hash travel only in the exchange and are never written to the device.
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
- (R3, items 92 and 97) **The policy version rides on `/me`.** Phase 2 step 1 hands the response's `policy.version` to the policy port (C10 below). It makes no request of its own, and phase 1 reads nothing from the network.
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
  - (R3, item 96) That includes the policy notice's key (C10). A logout and an involuntary end keep it, as they keep the other per-account flags.
- **The record goes with the tokens, so the age pass goes too** (R2, item 67).
- **Spotify playback is paused before App Remote is severed** (`src/experience/player/spotifyController.ts:255-259`).
- **Review:** J5, J2.

**(R3, items 92, 96 and 97; RA-168, P1-D2, REG-P1-G5R2-2, P1-R2-2) C10, the policy version and its notice.** This replaces the stateless trigger of the round-2 co-sign's F-92.
- **The wire contract (T8, additive; architect).** The response gains `policy:{version}`, a positive integer:
  - on GET `/api/auth/me` (`backend/app/controllers/authController.js:181-182`; route `backend/app/routes/auth.js:25`);
  - on the 200 of the sign-in exchange (`authController.js:92-96` and `:104`; POST `/api/auth/google`, `routes/auth.js:11`).
  - The value is `PRIVACY_POLICY_VERSION` in `backend/app/config/terms.js` (planned), null until M4. While it is null the field is omitted, so today's bodies are unchanged byte for byte.
  - The backend half rides in P11's LG-B1-1 PR, which owns both files (P11 §2). Review: J3, J4, J13, J2.
  - No new route, no new request and no new recipient (T3 does not fire). No request is made before sign-in (item 97; §0.4; invariant 10).
- **The bundled side.** `src/legal/documents/index.ts` exports the privacy document's own version, an integer. It reaches the shell through the injected resolver (§5), and it is null until the held branch.
- **The device key (item 96; T4 does not fire: no server field).**
  - One per-account key holds the last policy version whose notice the person dismissed: an integer and nothing else.
  - It lives in the same store and under the same per-account prefix as the per-account flags (C2 phase 1), and it is read with them.
  - It is written only at a dismissal, only for the record's uid, and never lowered.
  - It needs an entry in `docs/design-v2/registry/REG-206.md` (J12: the regulatory-researcher, then owner (c)). The route does not enter navigation before that entry exists.
  - Whether the key is per account or per device is fork F-96K (§14). Recommended and chartered: per account.
- **The rule (`system/policyNotice.ts`, pure and total).** With S the server's version, B the bundled version and L the key:
  - show when S is a positive integer, B is a positive integer, S > B, and L is absent or S > L;
  - otherwise show nothing. That covers S equal to B, S lower than B (a server rollback), S absent, null or malformed, B null, and S ≤ L;
  - a malformed L reads as absent, which fails toward showing;
  - a failed write shows the notice again at the next launch;
  - an unreachable server gives no S and no notice. Nothing waits for S: no route, no splash hide (P12 §4) and no boot deadline depends on it;
  - a first install on a current build has S equal to B and shows nothing. A first install of an old build shows it right after sign-in, from the exchange response (item 97);
  - S is held in memory only. It is never a machine fact and never routes (§4).
- **Parity (REG-P11-G5R2-3, P1-D6).** At every commit, the bundled privacy document's version equals `PRIVACY_POLICY_VERSION`. `shadow.termsVersionParity` (P11 C7) carries the check, on the held branch for the real documents. Across builds there is no parity: the server is meant to run ahead of an installed build.
- **Review of the client half:** J13 (`src/state/**` is not touched; the port is in `contract.ts`), J9, J2.

**Optional backend, LG-B1-2** (J3, J13, J2).
- A `code` field on `connection_error` (`backend/app/sockets/biometricHandler.js:1911,1916`).
- `data.code:'unauthorized'` (`backend/app/sockets/index.js:42-71`).
- A refresh limiter of its own (`backend/app/routes/auth.js:17`; `backend/app/middleware/rateLimiter.js:23-25`).

**Native (LA, J6):**
- `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/MainActivity.kt` (`:20-26`) clears the intent data on a launch from history.
- (R2, resilience P12 carried) LA also owns RA-25's native half, the `configChanges` investigation (`AndroidManifest.xml:65`).
- (R2b, F-EXIT A) No native exit signal. If the orchestrator rules F-EXIT B instead, LA adds it to `MainActivity.kt` under J6.
  - (R3) DEC-196 ruled F-EXIT A. No native exit signal is built.

**Age contract.** File: `mobile/KokonadaHealth/src/auth/ageGate.ts` and its test.
- It is pure: a normalised month and year, plus a trusted "today", give a boolean.
- (R2, item 68) **The boundary month blocks:** the current month, 16 years back, counts as not yet 16.
- **Trusted "today":** the device clock, floored at a committed date and capped at the floor plus 3 years.
- (R2, regulatory P11-2) **`yearBounds()` never reveals the threshold:** `max` is the trusted current year and `min` is that year minus 120. A test pins that changing the threshold constant leaves `yearBounds()` unchanged.
- **Review:** J3, J11, J2. The regulatory-researcher reviews it at G5, which no jurisdiction row requires (finding). (R2b, regulatory note) Widening a row is class (a) and the owner's; until he does, that review is by dispatch and not a merge requirement.

**(R2b, items 80 and 83; DEC-194 item 87; RA-154, REG-P1-R2-1) Age-consent wiring (`src/app/adapters/ageAdapter.ts`, `src/app/adapters/signInAdapter.ts`; review J13, J2).**
- While `AGE_ATTESTATION_RECORDING` is on, the age adapter adds `consent:{version, language, hash}` to the in-memory attestation at a pass.
  - `version` and `hash` are the constants of `src/legal/terms.ts` for the rendered language.
  - `language` is the catalog the age page rendered, passed by the page in `submit`.
- While it is off, the attestation is `{over16:true, on}` alone, and nothing of the consent is built.
- The exchange body, the server record and the echo are P11's (C7, LG-B1-1).

**(R3, items 91 and 94; RA-166, P11-R2-2) The settle classification (`src/app/adapters/signInAdapter.ts`; review J13, J2).**
- One pure function maps the sign-in port's typed outcome to `SIGN_IN_PENDING(off{signedIn, resetAge})` (§4). It reads the outcome's `stage`, which P11's C7 sets where the outcome is produced. No page reads `stage`.
- This table is the only place that decides a reset. A later ruling changes this table and nothing else.

| Outcome | `stage` | `signedIn` | `resetAge` |
|---|---|---|---|
| A valid 200, installed | `exchange` | true | false |
| A cancel in Google's chooser (`auth.ts:102`) | `google` | false | true |
| An error of `hasPlayServices` or of `GoogleSignin.signIn` (`auth.ts:96-101`), the Play services dialog dismissed and DEVELOPER_ERROR included | `google` | false | true |
| A Google result with no idToken (`auth.ts:106`): no request is made | `google` | false | true |
| Any failure of the exchange (`auth.ts:112`): network, the deadline, a 4xx or 5xx, a refusal code, a missing or wrong echo, a malformed 200 | `exchange` | false | false |
| IN_PROGRESS | — | false | false |

**(R2b, DEC-194 items 88 and 89) The legal reader route.** A modal route `P1.legalDoc{doc:'privacy'|'terms'}`, owned by P1's navigation and shared with P9 and P14.
- It is reachable in every session state, including before sign-in.
- It renders `LegalReader` over the bundled document (DEC-194 item 89) and carries no data.
- (R3, P1-R2-3) `LegalDocRoute.tsx` gets the document from the injected `resolveLegalDoc` (§5) and never imports `src/legal/documents/**`. `src/app/**` binds the real documents, and the lab binds `sampleLegalDoc.ts`.
- (R3, P1-R2-5) The document type has no address field. `LegalDocRoute.tsx` passes the bound `PRIVACY_POLICY_URL` or `TERMS_OF_USE_URL` to the reader as a prop, so `legalLinks.ts` stays the one source of the address.
- Review: J9, J13, J2. The documents themselves are J18 and (c).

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
| End notice | `route.notice`, drawn by the age page in its own layout, once. (R2, P1-K B, DEC-195) BootFrame draws nothing but the ground. (R2b, item 81) A pre-sign-in exit clears it |
| (R3, item 95; RA-166 hole 2) Sign-in-incomplete line | `route.notice === 'signInIncomplete'`, drawn by the age page in the same InlineNotice place as the end notice, above the question. The N key `shell.notice.signInIncomplete`. It shows after a Google step that was cancelled or failed while the app was in the foreground. The next pass, block or pre-sign-in exit clears it; no timer does |
| (R3, items 92, 96 and 97; RA-168) Policy notice | `ShellPorts.policy.view()` (C10): the R key `shell.notice.policyChanged` with the bound `PRIVACY_POLICY_URL`, and a dismiss. Only with an active session, on `main` (F-97P, §14). Never on a pre-sign-in root, on the splash or over the reader |
| Error fallback | `PageErrorBoundary`: catalog copy only; (R2, RA-135) an Error's `message` is never rendered or logged |
| Strip | (R2, architect G4 P1-5) `ShellPorts.nowPlaying.Strip`, injected, owns its own presence. ChromeHost reads only its laid-out height. (R2, compliance P1-C4) P1 defines the slot only; the strip's tap and its link back belong to B2 G8-6. `FakeStrip` in the lab |
| Chrome rects | measured by `ChromeHost`, published by `useChromeRects()` |
| Age fields | page state only; `ageInput.ts` (`\p{Nd}` to ASCII, trimmed, month 1–12, a 4-digit year within `AgePort.yearBounds()`); autofill and autocorrect off; the number pad; digits LTR-isolated; cleared on submit and on unmount; never logged |
| (R2, item 79) Age consent | the F10 Checkbox, labelled by the R key `age.consent.label`. Page memory only, never pre-ticked, cleared on submit and on unmount. (R2b, item 82) Tickable in the lab and at G11P; nothing is recorded until M4 |
| Age result | never shown. `AgePort.submit({month, year, consented:true, language})` leads the machine to `signIn` or `ageBlocked`. The adapter ignores a submit without `consented` (0 effects). (R2b, RA-154) `language` is the catalog the page rendered. `consented` is read from the box at press time, never from the Well |
| (R2, items 71 and 78) Age notice and controller line | R `heldCopy` slots: `age.notice`, and `age.controller` (⟦controller⟧ · ⟦privacy contact⟧, bound constants). (R2b, item 83) Both, with `age.consent.label`, are the text the consent hash covers |
| Blocked lines | R `heldCopy` slots |
| Privacy row | `PRIVACY_POLICY_*` (`src/legal/legalLinks.ts:15-25`) through LegalLinks; `openURL` only. (R2, item 73) Hebrew twins on the held branch. (R2b, DEC-194 item 88) On the age page it opens `P1.legalDoc{doc:'privacy'}` inside the app, not `openURL`. The age page stays mounted underneath, so its fields, its tick and the notice are kept |
| Contact row | `legal.privacyContact`, added by the held branch. (R2, compliance P11-C7) A bare constant: `openURL` receives exactly that string, with no query, subject or body and nothing appended, and a jest pin checks it. (R2b, item 81) Opening it puts the app in the background, so the age state resets; item 88 does not cover it (§7). (R3, O-9 answered at G5) On the age ask the contact is selectable text inside `age.controller`. The tappable row remains on `ageBlocked` only, where a reset loses nothing |
| (R2b, DEC-194 items 88 and 89) Legal reader | `LegalReader` over the bundled, approved document of the rendered language (`src/legal/documents/**`), shown offline. The version and date show at the top. The hosted address shows as selectable text, not as a link. (R3, item 97; REG-P1-G5R2-6) The top line always says where the current text is: the R key `legal.reader.online` with the address. It needs no request, so it also serves a person who has not signed in. (R3, P1-R2-3, P1-R2-5) The document comes from the injected resolver and the address from the route's prop |

## 4. Boot route machine (`src/pages/P1/boot/bootMachine.ts`, pure and total)

```ts
type EndReason = 'none'|'loggedOut'|'sessionEnded'|'accountDeleted';
type AgeNotice = EndReason|'signInIncomplete';          // (R3, item 95) what the age page may draw above the question
type AgeState  = 'unasked'|'passed'|'blocked';          // process memory only (item 66); (R2b, item 81) reset at every pre-sign-in exit
type AgeConsent = { version: string; language: 'en'|'he'; hash: string };  // (R2b, items 80 and 83) built only while recording is on
type Attestation = { over16: true; on: string; consent?: AgeConsent };      // (R2b, RA-154) memory only until SIGNED_IN
type ExitCause = 'back'|'close'|'background';                               // (R2b, item 81)
type SignInSettle = { signedIn: boolean; resetAge: boolean };               // (R3, items 91 and 94) from the adapter's table (§2)
type BootFacts = {
  phase: 'reading'|'ready'; session: 'none'|'active'|'ending'; uid: string|null;
  flags: { uid: string; onboardingSeen: boolean; connectResolved: boolean }|null;
  age: AgeState; endReason: EndReason;
  signInPending: boolean;                                // (R2b, RA-159) the Google step is in flight; (R3, RA-162) from before the Play services check to the port's typed outcome
  signInIncomplete: boolean;                             // (R3, items 94 and 95) a Google step was cancelled or failed in the foreground
};
type Route = {name:'boot'} | {name:'age'; notice: AgeNotice} | {name:'ageBlocked'}   // (R3, item 95) notice widened from EndReason
  | {name:'signIn'} | {name:'onboarding'} | {name:'connect'} | {name:'main'};
```

`age` gives `P1.age` and `ageBlocked` gives `P1.ageBlocked`; `signIn` gives `P11.signIn`. (R2b, DEC-194 item 88) `P1.legalDoc` is a modal over whatever the machine resolves. It is never a machine route and never changes a fact.
- (R3, P1-R2-4) The store also keeps `ageEpoch`, a counter that is not a fact and never changes a route. Every reset of the age state bumps it (§5).
- (R3, item 92) The policy version and its notice are never machine facts and never route.

**Resolution, in order:**
1. `phase==='reading'` gives `boot`.
2. `session==='ending'` gives `boot`: a ground-only hold.
3. No active session, or no uid, gives the pre-sign-in flow, and never onboarding, connect or main: `blocked` gives `ageBlocked`, `unasked` gives `age{notice:endReason}`, and `passed` gives `signIn`.
   - (R3, item 95) With `unasked` and `signInIncomplete`, the notice is `'signInIncomplete'`, ahead of `endReason`. The two never hold together in a reachable state, because the reset that sets one clears the other.
4. `flags===null || flags.uid!==uid` gives `boot`, bounded by the deadline; then the machine fails toward onboarding.
5. `!onboardingSeen` gives `onboarding`.
6. `!connectResolved` gives `connect`.
7. Otherwise `main`.

**Events:**
- **`LOCAL_READ`.** A v1-era record without a uid holds `reading` once, until /me or the deadline.
- **`DEADLINE`.**
- **`AGE_PASSED{attestation}`.** Only with no session and `unasked`. The attestation `{over16:true, on}` stays in memory only (R2, item 66). (R2b, RA-154, items 80 and 83) While `AGE_ATTESTATION_RECORDING` is on, it also carries `consent:{version, language, hash}` (§2, age-consent wiring), under the same zeros (invariant 10). (R3, item 95) It clears `signInIncomplete`.
- **`AGE_BLOCKED`.** Only with no session. Nothing is written or sent. (R3, item 95) It clears `signInIncomplete`.
- **(R2b, RA-159, item 81) `PRE_SIGNIN_EXIT{cause}`.** Only with no session, on `age`, `ageBlocked` or `signIn`. It sets `age:'unasked'`, discards the attestation and sets `endReason:'none'`. (R3) It also clears `signInIncomplete` and bumps `ageEpoch`.
  - `back`: hardware or predictive back on any of the three roots, dispatched before the default handler exits. Back inside `P1.legalDoc` pops the reader and is not an exit.
  - `close`: Close on `ageBlocked`, dispatched before it does what back does.
  - `background`: the lifecycle port reports the app in the background on any of the three, with or without the reader over it. A configuration recreation passes through the background and counts as an exit (F-EXIT A, §14).
  - (R3, items 91 and 94; RA-166, REG-P1-G5R2-1, P1-D1, P1-R2-1; this replaces the R2b deferral bullet, which applied the exit only if the app was still in the background) While `signInPending`, a `background` is deferred: never applied mid-step and never dropped. The settle decides what becomes of it (`SIGN_IN_PENDING(off)` below). The Google chooser and the Play services dialog put the app in the background, and the person has not left.
  - (R3, RA-166 hole 6) `back` and `close` are never deferred. Applied while `signInPending`, they also clear `signInPending`. The sign-in adapter then abandons the attempt and releases its single-flight latch, so a step that never settles cannot defer later exits or leave the button inert. What an abandoned attempt may still do is F-ABANDON (§14): recommended and chartered, nothing.
- **(R2b, RA-159) `SIGN_IN_PENDING(on|off)`.** From the sign-in port's latch: on before the Google step, off at its typed outcome.
  - (R3, RA-162; DEC-196) `on` is raised before `hasPlayServices`, so the Play services dialog is inside the window.
  - (R3, items 91 and 94; RA-166) `off` carries `SignInSettle`, and one dispatch does all of the following, so `signIn` is never interactive with a stale pass:
    - **`signedIn`:** nothing is discarded and a deferred background is dropped (RA-163; DEC-196). `SIGNED_IN` has already run (below).
    - **`resetAge`** (a cancel or an error of Google's own step): `age:'unasked'`, the attestation discarded, `endReason:'none'`, `ageEpoch` bumped. This holds in the foreground and in the background, whether or not a background was reported (hole 4). `signInIncomplete` is set only if the app is in the foreground at that moment; in the background the return shows the plain question.
    - **Neither** (an exchange failure): the pass is kept and the error shows on sign-in (item 94). A deferred background applies as `PRE_SIGNIN_EXIT{cause:'background'}` only if the app is still in the background then.
      - A bound, stated: a person who leaves during the exchange and returns before it fails keeps the pass. The window is at most the 15 s exchange deadline.
    - **IN_PROGRESS** is not a settle (hole 3). The adapter's single-flight latch answers a second press while a step is in flight with a silent typed no-op, without reaching the SDK and without an `off`. If the SDK itself answers IN_PROGRESS, the call releases only the latch it raised: no reset and no line.
  - (R3, hole 5) An `off` for an attempt that an exit already abandoned changes nothing.
- **`SIGNED_IN{uid, epoch}`.** `completeSignIn`: validate; one record (`age` present only while `AGE_ATTESTATION_RECORDING` is on, which is off until M4 and flipped in the same PR as the approved copy, R2 item 69); hydrate flags; `replaceFor(epoch)`; `setUser`; `onSignedIn`; dispatch. Afterwards `age` resets to `unasked`. `completeSignIn` without `passed` makes 0 requests. (R2b, RA-157) That guard is the second line; the first is the sign-in adapter's refusal before the Google step (invariant 15).
  - (R3, RA-166 hole 5; RA-163) On success `SIGNED_IN` is dispatched before `SIGN_IN_PENDING(off{signedIn:true})`. Once the install's first write has begun, the attempt is committed: `SIGNED_IN` is accepted whatever `age` is by then, and a later exit is a no-op because the session is active.
  - (R3) It clears `signInIncomplete`.
- **`ENDED{reason, epoch}`.** It maps to `SESSION_DEAD` unless an end of the same epoch is already running.
- **`LOGGED_OUT` and `ACCOUNT_DELETED`.** `ACCOUNT_DELETED` only after a 2xx. Precedence: `accountDeleted` over `loggedOut` over `sessionEnded`, with one teardown per epoch.
- **`TEARDOWN_DONE{epoch}`,** or its deadline. It sets `session:'none'` and `age:'unasked'` at every end (R2, item 67), and clears the flags, the profile, the notice and the pending link. (R3) It also clears `signInIncomplete` and the in-memory policy version.
- **`NOTICE_SHOWN`.**
- **`ONBOARDING_DONE(uid)` and `CONNECT_RESOLVED(uid)`.** Ignored for another uid.
- **`PROFILE(user)`.** It never routes. An id that differs from the uid takes the `dead` path.
- **`LINK(url)`.** It never routes.
- **(R2, DEC-195 late facts; architect G4 P1-4) Late facts never re-route the running process.** A late record is discarded, and a late flag applies at the next launch.

**Invariants:**
1. All 1944 fact combinations: no active session or no uid never gives onboarding, connect or main. (R2b) `signInPending` doubles the space to 3888, and the property holds over all of it. (R3) `signInIncomplete` doubles it again to 7776, and the property holds over all of it.
2. Onboarding appears only for an active session whose own flags say "not seen".
3. A uid change discards the flags, the profile, the notice and the link.
4. The route resolves while the API hangs, except for the bounded v1 migration.
5. A hung secure store still leaves `boot` within the deadline, and the tokens are kept.
6. While `ending`, no interactive route shows.
7. Boot routes never stack.
8. One splash hide per native showing.
9. `signIn` shows only after `passed` in this process.
10. An under-16 answer makes 0 key-value writes, 0 Keychain writes, 0 requests and 0 log lines carrying the input. A pass makes the same zeros until `SIGNED_IN` (QA-173; R2 RA-140 and REG-P1-G5-2). (R2b, RA-154) The age consent's version, language and hash are held to the same zeros. (R3, items 96 and 97) The policy notice keeps them: no request and no key write before `SIGNED_IN`.
11. A held link is delivered once, only on connect or main, and only to its uid.
12. (R2, RA-127; R2b, RA-159, item 81) The machine lives in a module-level store.
    - A JS remount with no exit keeps `blocked`, `passed` and the notice.
    - Every pre-sign-in exit (Back, Close, or the app going to the background on `age`, `ageBlocked` or `signIn`) resets `age` to `unasked`, discards the attestation and clears the notice, before the default back handler runs. A block therefore lasts until the person leaves the screen.
    - A new process, a new module graph, also asks again.
    - This replaces round 2's premise that the state lasts until the process ends.
    - Pin: the remount, exit and `isolateModules` cases of `shadow.ageNoTrace`, with every mock required inside the isolated scope.
13. (R2, RA-137) A /me id that differs from the record's uid goes through `boot` (ending) to `age{notice:'sessionEnded'}`.
14. (R2, RA-144) A process death while Google's chooser is open lands on `age` with `unasked`.
15. (R2b, RA-157) The sign-in adapter refuses before `GoogleSignin.signIn` unless `age==='passed'` in this process: a silent typed no-op with 0 Google calls, 0 requests and 0 accounts. Pin: `shadow.signInAttestation` "no pass".
16. (R3, items 91 and 94; RA-166; this replaces the R2b text, which reset only when a background was still in force) A Google step that settles without a sign-in, by a cancel or by an error of the Play services check or of the chooser, leaves `age` at `unasked`, in the foreground or the background, whether or not a background was reported. An exchange failure leaves `age` at `passed`, unless a deferred background is still in force at the settle. IN_PROGRESS changes nothing. Pin: the adapter-driven cases of `shadow.ageNoTrace` (§12).
17. (R2b, DEC-194 item 88) Opening the privacy policy or the terms from `age` or `signIn` never puts the app in the background. The reader pops back to the same mounted screen, with the fields, the tick, the age state and the notice unchanged. Pin: the reader cases of `shadow.ageNoTrace`, with 0 `openURL` calls and 0 lifecycle transitions.
18. (R3, RA-163, RA-167; DEC-196) A sign-in that succeeds is never discarded by a deferred exit: a success while the app is in the background ends signed in, and the route leaves for onboarding, connect or main, never `age`.
19. (R3, RA-166 hole 6) After any applied exit, `signInPending` is false and the port's latch is free.
20. (R3, item 95) `signInIncomplete` is true only on `age` with `unasked`, only after a foreground settle with `resetAge`, and never survives a pass, a block, an exit, a sign-in or a teardown.
21. (R3, P1-R2-4) Every reset of the age state bumps `ageEpoch`. The age screen is keyed by it, so a reset from `age` to `age` remounts it empty and unticked, with no reader over it.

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
  - `PageRoute{name, group, component, tab?, boot?, field?, showsNowPlaying?, regulatedKeys?}` (R2: `regulatedKeys` for RA-121). (R2b, RA-158) `regulatedKeys` becomes required, typed from the page's `copy/keys.ts` R class, and derived, never hand-listed (§0.3);
  - `Rect`, `ChromeRects`;
  - `ShellPorts{auth, connection, ingest, lifecycle, links, splash, flags, motion, nowPlaying?, age}`.
  - (R2) `AgePort{yearBounds(): {min, max}; submit({month, year, consented}): void}`.
  - (R2b, RA-154, RA-159) `AgePort.submit` gains `language`, and `AgePort` gains `exit(cause: ExitCause): void`. The lifecycle port's background report feeds `PRE_SIGNIN_EXIT{cause:'background'}` in the shell adapter, so no page reads `AppState`.
  - (R2b, DEC-194 item 88) `LegalDocName = 'privacy'|'terms'` and a `ShellPorts.links.openLegalDoc(doc)` that navigates to `P1.legalDoc`. Pages call it instead of `openURL` for the two documents.
  - (R3, P1-R2-3) `ShellPorts.links.resolveLegalDoc(doc, language)` returns the structured document, or nothing while none is bundled. `src/app/**` binds the real documents and the lab binds the sample. In the batch, the pin "every `LegalDocName` × language resolves" runs on the injected resolver's type; the pin on the real documents arrives with the held branch.
  - (R3, item 95) `AgeNotice` is exported for the age page. `ExitCause` is unchanged: no page can ask for the sign-in reset, which only the adapter's settle dispatches.
  - (R3, items 92 and 96) `ShellPorts` gains `policy{view(): {show: boolean; version: number|null}; dismiss(): void}`. The shell adapter binds it over `policyNotice.ts`, the `/me` and exchange versions, the bundled version and the device key. No page other than the shell reads it.
- **`RootStack.tsx`:**
  - The auth-flow pattern, with the pushed group (`P9.you`, `P6.integrations`, `P14.about`, `P3.playing`) and the modal group (`P4.receipt`, `P5.consent`).
  - (R2b, DEC-194 item 88) `P1.legalDoc` joins the modal group. It is the one modal allowed over the boot group, so it opens over `age` and `signIn` with no session.
    - It is pushed, never a reset, so the screen underneath stays mounted.
    - Its back and Close pop it (`beforeRemove` observed, never prevented).
    - A machine route change closes it.
    - (R3, P1-R2-4) A change of `ageEpoch` also closes it, and the age screen is keyed by `ageEpoch`. A reset that leaves the route at `age` therefore still gives an empty, unticked page with no reader, by remount and with no page-side `AppState` read.
  - Group `screenLayout`s: the boot group gets `BootFrame`, ground only (R2, P1-K B). The pushed and modal groups add the strip slot unless `showsNowPlaying` is set (P1-L B). Every layout provides the focus and chrome-rects contexts.
  - Options: no header; the ground colour; `'none'` at the still tier, otherwise `'fade'`.
  - `NavigationContainer`: the latched direction; a token theme; no automatic `linking`.
- **`MainTabs.tsx`:**
  - Session, Body and Archive; `backBehavior:'none'`; `lazy:true`.
  - `ChromeHost` places the TopBar (the avatar at the end, which opens `P9.you`) and `[StripSlot, NavBar]`, transparent over a `field` tab and in flow otherwise.
  - `useChromeRects()` is null before layout, republishes on change, de-duplicated. A static test pins its imports.
- **Focus:** a running field stops on blur.
- **Modals:** back is observed as `beforeRemove` and never prevented (CMP-111).
- **Banner:** never over a legal line (CMP-110), only on connect and main, in quiet slot 5 on field tabs. (R2b) Never over the reader.
- (R3, items 92 and 97; RA-168) **Policy notice:** in the shell's notice slot on `main`. Precedence in that slot: the connection banner, then the link notice, then the policy notice, then the readings notice. One shows at a time, and a waiting one shows when the slot frees. It is ink only, with no alert role, and it never blocks use. Never over the reader.

## 6. State matrix

| Area | States |
|---|---|
| Boot | native splash · the ending hold · `P1.age` (first run; after a logout, with no notice; after a session end or a deletion, with the notice) · `P1.ageBlocked` · `signIn` after a pass · onboarding · connect · main · (R2, RA-137) the one-time v1-record hold · (R2, RA-137) the /me-mismatch path · (R3, items 91, 94 and 95) `P1.age` with the sign-in-incomplete line, after the Google step was cancelled or failed |
| (R2) Age, ask | empty · partial · date valid with the box unticked (the Well keeps the hint; item 79) · date valid and ticked (the Well crossfades to Continue, at most once per 400 ms) · untick after valid (Continue leaves) · invalid.month / invalid.year / invalid.future (FY-2, one line at a time) · keyboard open (the Well rides on the keyboard) · with notice: sessionEnded (worded without "account", item 72) or accountDeleted ("account" allowed) · privacy open failed · contact open failed · remount keeps the state (RA-127) · submitted · (R2b, RA-159) a JS remount keeps the state; back, or the app going to the background, then a return: asked again, the notice gone · (R2b, DEC-194 items 88 and 89) the privacy reader open over the ask, then back: everything as it was · "privacy open failed" no longer arises · (R3, item 95) with the sign-in-incomplete line: empty and unticked, the line above the question; then a pass, a block, back or a background: the line gone · (R3, P1-R2-4) a reset while the reader is open over the ask: the reader closes and the ask is empty · (R3, O-9) "contact open failed" no longer arises on the ask: the contact is selectable text |
| (R2) Age, blocked | one calm state · Close does what back does · contact open failed · no retry, threshold, "yet", or entered values · remount: still blocked · `am force-stop`, then relaunch: asked again (RA-127) · (R2b, item 81, RA-159) Close and back first dispatch the exit, so Close, back or the app going to the background, then a return in the same process: asked again · (R2b, item 81) the mistake line's intent changes to match (§8) · a JS remount: still blocked · (R3, REG-P1-R2b-3) struck: the round-2 state that worded the mistake line as asking again only after the app is shut and opened; item 81 replaced it (§8) |
| (R2b, DEC-194 item 88) Legal reader | privacy and terms, in both languages · the top of the document · scrolled · the end · font 2.0 reflow · RTL and LTR · back and Close pop it · TalkBack moves heading by heading · offline: the same document · the app going to the background while it is open on a pre-sign-in root: the exit of §4 applies, and the return lands on `age` · (R3, item 97) the top line with the current-text address, in every state · (R3, RA-172) over `main` while the connection is down: no banner |
| Main | tabs; the avatar as a monogram or the pending glyph · (R3, items 92, 96 and 97; RA-168) `policyNotice`: hidden · shown · shown behind the down banner (the banner wins) · dismissed (gone, and not shown again for that version) · not dismissed, then a relaunch: shown again |
| Chrome | in flow · transparent over a field · rects null, published, republished |
| Strip | (R2, RA-131) absent · above the NavBar on tabs · at the bottom of pushed screens · at the bottom of modals, with `useChromeRects().strip` clearance · hidden on `showsNowPlaying` |
| Connection | (R2, RA-130; P1-N A) hidden · down (cause-neutral copy, one state for every cause) with Try again · reconnecting · back online (only after a visible banner) · retry failed (R2, RA-136) · offline cold start with a session (main plus banner) · Try again inside the hold goes to retry failed with no request (R2, RA-136) · storm cap: down, plus one /me probe (R2, RA-136) |
| Readings notice | at most once per window |
| Errors | tab · (R2, RA-135) pushed · modal · root error (the splash hides, then ErrorState) · no message text |
| Deep link | as round 1 · (R2, RA-138) the `shell.link.notConnected` notice on main |
| Foreground and remount | as round 1 · (R2b, item 81) on the three pre-sign-in roots, a foreground return after any background lands on `age`, unasked · (R3, items 91 and 94) a return from Google's chooser or the Play services dialog by a cancel or an error: `age`, unasked, with the line · a return from the chooser with an account chosen, then an exchange failure: still `signIn`, with its error · (R3, RA-163) the exchange succeeds while the app is in the background: signed in |

These hold in both faces, at font 1.0 and 2.0, LTR (once X-LTR lands) and RTL, under reduced motion and battery saver, and at 320 dp and at 600 dp or more.

## 7. Permissions, consent, providers, links, ADRs
- **OS permissions:** none.
- **(R2, item 79) Consent:** the age answer is consent to processing. The age screen carries a separate explicit consent action, the Checkbox, before Continue. Its text is R and is approved at M4 with (c). Nothing is recorded before sign-in (item 66), and nothing at all while recording is off (item 69). (R3, P1-D9, REG-P1-R2b-3) The sentence that left the consent record to O-7 is struck: item 80 closed O-7 (next bullet).
- **(R2b, items 80 and 83; DEC-194 items 86, 87 and 90; RA-154, compliance R2-1, REG-P1-R2-1) The full age-consent record. O-7 is closed by item 80.**
  - Once recording is on (M4), the account keeps the age consent as a full consent record: purpose, text version, language and text hash, with a server-clock time.
  - The record is a User subdocument, erased with the account (DEC-194 item 86).
  - It is written once:
    - when the account is created (item 86);
    - for an account that has none, at its first valid sign-in after recording is on, and never again (DEC-194 item 90; P11 LG-B1-1).
  - The hash covers everything on the age screen before the tick (item 83): the checkbox sentence `age.consent.label`, the age notice `age.notice` and the controller line `age.controller`, with their bound constants resolved, as rendered.
    - Its form is fixed in P11 C7.
    - The server refuses a hash that does not match the approved text's hash (DEC-194 item 87).
    - (R3, item 95) The sign-in-incomplete line and the end notices are not in the hash: they are not part of the consent text.
  - The language is the language of the catalog the age page rendered, never the device setting (REG-P1-R2-1 (d)).
  - The version is a constant in `src/legal/terms.ts`, null until M4. It flips with `AGE_ATTESTATION_RECORDING` in the same PR as the approved copy (item 69; REG-P1-R2-1 (e)).
  - The device keeps only `{over16, on}` in the session record (§2 C1).
  - It stays off until M4. It is T4 and owner (c).
- **(R2b, item 82) Testing.** Items 58 and 61 and DEC-192 ruling 16 govern the health consent only.
  - The age checkbox is tickable in the lab and at G11P, with no "not in force" marking beyond §0.3's slot status.
  - Nothing is recorded server-side until M4.
  - This supersedes the interim of REG-P1-R2-3.
- **(R2b, item 84; REG-P1-R2-5) Withdrawal.** A request to withdraw the age consent is answered with an explanation that the app cannot be used without the age check, and an offer to delete the account.
  - The surfaces are P9 (deletion and withdrawals live there, `docs/plans/DESIGN_V2_PLAN.md:261`), the privacy policy, and a request sent to `legal.privacyContact`. B1 draws none of them.
  - No withdrawal record is kept; deletion erases the record with the account.
- **(R2b, DEC-194 items 88 and 89) The privacy policy and the terms open inside the app.** The app does not go to the background, so the age state is kept, and item 81 has no exemption. The reader's constraints:
  - **Source (DEC-194 item 89):** the approved text, bundled and shown offline. Never a WebView or a Custom Tab, and no new dependency. The hosted URL remains the address for the store listing and the OAuth consent screen. The reader shows it on its top line as selectable text, not as a link.
  - **Back:** back and Close pop the reader to the same mounted screen, with the tick and the age state intact (invariant 17).
  - **No new recipient (T3):** the reader makes no network request. No link inside it is tappable, because an external open would put the app in the background. Addresses inside the documents are selectable text.
  - **One reader, shared with P9 and P14:** the F10 `LegalReader` and the route `P1.legalDoc`. P9 and P14 call the same `openLegalDoc` and never build a second reader.
  - **Lab:** a neutral sample document, `sampleLegalDoc.ts`, marked "SAMPLE · not the policy", with headings, lists and a long paragraph in both directions. No legal text enters the batch (§0.3). The real documents are R and arrive with the held branch, under the RA-121 gate.
    - (R3, P1-D10) The sample passes a reserved example-domain address to the reader, never the real hosted one.
  - **Versioning:** each bundled document carries its version and date, shown at its top. The hosted page is published from the same source, and its publication is owner (c). Until M4 the documents do not exist, so the route cannot enter navigation.
  - (R3, item 97; REG-P1-G5R2-6) **The top line.** It always says that the current text is at the hosted address, through the R key `legal.reader.online`. It is worded to stay true on a build older than a policy update, so it never calls the bundled text the same as the online one. It needs no request.
  - (R3, P1-D7) **Labelling.** The bundled privacy document's title contains "Privacy policy" and its Hebrew twin. A jest pin on the held branch checks both.
  - (R3, P1-D5; CMP-122) **Typeface.** The reader's closure renders no voice-role text. A jest pin with a planted control checks it.
- **(R3, items 92, 96 and 97; RA-168, P1-D2, REG-P1-G5R2-2) The policy-changed notice.** The mechanism is C10 (§2); this is what it may be.
  - **When:** right after sign-in and at each later launch, once S is known, until the person dismisses it. Then never again for that version (item 96).
  - **Never before sign-in (item 97):** no request, no notice and no key write on `age`, `ageBlocked` or `signIn`. A person on an old build who has not signed in has the reader's top line instead.
  - **Where:** on `main` (F-97P, §14). It never draws on the native splash and never delays its hide.
  - **What it says:** only that the privacy policy changed, and the hosted address. It never says or implies that continuing accepts the new policy. It is a notice, not an acceptance, and it never blocks use.
  - **The address:** the bound `PRIVACY_POLICY_URL`. With a session, a link is allowed: `openURL` receives exactly that constant, with nothing appended (T2). The designer chooses a link or selectable text. It never opens the in-app reader, which holds the older text.
  - **Copy:** the R key `shell.notice.policyChanged` (J18, owner (c), M4). It joins the `regulatedKeys` of the `main` routes, so the RA-121 gate covers it.
  - **Storage:** the per-account device key of C10, with its REG-206 entry. No server field (item 96).
  - **Scope:** the privacy policy only. A change of the terms reaches a signed-in person at the next sign-in, through `termsOutdated`. That case is unruled, and is carried with the note on the first version bump (P11 §2).
  - **Cutover condition (compliance, regulatory):** the first build anyone receives carries the mechanism. A build without it can never show the notice.
- **(R2b) Questions for G5, raised by DEC-194 items 88 and 89:**
  - Compliance: does an in-app copy meet Play's "within the app" privacy-policy duty, and Google's OAuth and brand terms for the sign-in screen's links? Does CMP-026 still close on hosting alone, or does it also need the in-app copy to match the hosted one?
  - Compliance and regulatory: an installed build keeps its bundled text after the hosted policy changes. The owner accepted this trade-off in item 89. What notice duty does a policy update carry for people who have not updated the app?
  - Regulatory: the s.11 notice and the item-38 AI line both point to the policy. Does a reader with no tappable links (no Google privacy link, no mailto) still satisfy the layered notice?
  - Regulatory: item 88 covers the policy and the terms only. The contact row (`openURL` of `legal.privacyContact`) still puts the app in the background and resets a pass on `signIn`. Is that acceptable under item 81, or should the contact show as selectable text on the pre-sign-in screens? The second option would be an owner question.
  - J18, (c): `PRIVACY_POLICY_HINT` ("Opens in your browser", `legalLinks.ts:21`, a locked string) becomes false on v2 surfaces. The held branch needs a v2 hint key, and v1 keeps its own hint until the cutover.
- **(R3) The answers G5 gave (verdicts 0021 and 0022):**
  - The in-app copy meets Play's duty. Selectable text is acceptable, and the store field and the OAuth consent screen keep the hosted URL.
  - CMP-026 does not close on hosting alone (§13).
  - The notice duty for older builds is ruled by items 92, 96 and 97.
  - The contact: no store or provider rule requires it to be tappable, and the regulatory side does not raise O-9. It is selectable text on the age ask and on sign-in (O-9, §15).
  - The v2 hint key is `legal.reader.hint`.
  - Dormant and UNVERIFIED (compliance R2b-4): whether selectable text meets a provider's "link" duty. It is re-checked before YouTube is unsealed or the Garmin keys open.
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
  - (R2b, DEC-194 items 88 and 89) The F10 `LegalReader` and its tokens are owed by LB, as their own additive F10 PR before any B1 G8. It is a native text renderer over a structured document (headings, paragraphs, lists). Designer review under J9.
  - (R3) The sign-in-incomplete line and the policy notice use the F10 `InlineNotice` already in the SHARED BASE. No new component.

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
  - (R2b, DEC-194 item 88) `legal.reader.close`, and the lab's sample document (lab only).
  - (R3, P1-R2-6) `legal.reader.version` (ICU: the version and the document's own date label).
  - (R3, item 95; RA-166 hole 2) `shell.notice.signInIncomplete`, proposed N; G5 confirms the class.
    - Intent: the sign-in was not completed, so the question shows again.
    - It never uses the word "account", never hints at the threshold or at age, and names no provider and no cause.
    - One wording serves a cancel and a Google-step error (F-95E, §14).
    - Budget, proposed: EN ≤ 80, HE ≤ 80.
  - (R3, item 92) The policy notice's dismiss reuses the shell's dismiss key.
- **R:**
  - `shell.notice.accountDeleted` ("account" allowed, item 72; true only after a 2xx);
  - `age.title`;
  - (R2, regulatory P11-1, item 71) `age.notice`, which carries:
    - that everyone is asked;
    - the purpose, "to check that the app is open to you";
    - that answering is voluntary, and what follows without an answer;
    - that only a yes-or-no and today's date are kept, never the month or the year;
    - where they are kept, true for the build: approved together with the recording switch (item 69).
    - (R2b, REG-P1-R2-4) once recording is on, either "where" names the account copy and its place, or P11's first layer names the age consent record among what is kept (P11 §6). Both are approved with the switch. The recommendation is both.
    - (R2b, REG-P1-R2-5, item 84) that the consent is withdrawn by deleting the account. This goes in the policy at least, and on the notice too at EU grade if the regulatory-researcher so finds at G5.
    - (R2b, item 83) its exact text enters the consent hash, so any change to it bumps the age-consent version.
    - Budget EN ≤ 300, HE ≤ 330.
    - (R3, REG-P1-G5R2-3; item 84, item 49) G5 found it: the notice carries a short withdrawal clause that points to the policy and does not use the word "account". The budget becomes EN ≤ 320, HE ≤ 350, which replaces the line above. The age captures are taken at that budget.
    - (R3, REG-P1-G5R2-4, P1-D8) "Only" is scoped to the answer: from the answer, only a yes-or-no and today's date are kept. Once recording is on, the consent record (purpose, text version, language, text hash) is also kept and is named, here or in P11's `who`. The Data safety answers must match.
    - (R3, REG-P1-G5R2-7) The purpose says "the app", as item 71 rules, not the product's name. Where the account copy is kept is worded so that it claims no more than is true of the database provider (item 43).
  - (R2, item 78) `age.controller`. (R2b, item 83) In the hash.
  - (R2, item 79) `age.consent.label`. (R2b, items 82 and 83) In the hash; tickable in the lab and at G11P.
  - `age.blocked.title`, `age.blocked.body`, (R2, item 76) `age.blocked.mistake`.
    - (R2b, item 81, RA-159) The mistake line's intent is now: leaving this screen and coming back asks again, since nothing was kept. The wording is open (R slot), and it must be true on every Android level the app ships to.
    - (R2b, compliance R2-5) A carried risk, not a HALT. The line is re-reviewed against Spotify Policy III.8 at G1 of any PR that re-activates Spotify or adds a provider with a child-blocking term, and before any US launch (item 4).
    - (R3, REG-P1-G5R2-5) It is true only once the cutover's runs 1 and 3 (§12) pass on every API level shipped.
  - (R2b, DEC-194 items 88 and 89) the bundled documents `src/legal/documents/**` and a v2 privacy hint key (§7), on the held branch.
  - (R3, P1-R2-6) That hint key is `legal.reader.hint`.
  - (R3, item 97; REG-P1-G5R2-6) `legal.reader.online` (ICU: the address), with the intent of §7's top line. It is R and on the (c) list.
  - (R3, items 92 and 96; REG-P1-G5R2-2) `shell.notice.policyChanged` (ICU: the address), with the intent of §7. Budget, as the regulatory-researcher proposed: EN ≤ 110, HE ≤ 120.
- **Bound:** `PRIVACY_POLICY_*`, with (R2, item 73) Hebrew twins on the held branch, and `legal.privacyContact`. (R2b, DEC-194 items 88 and 89) On v2 surfaces, `PRIVACY_POLICY_URL` is shown as text inside the reader, and `PRIVACY_POLICY_HINT` and `PRIVACY_POLICY_OPEN_FAILED` are not used. (R3, item 92) `PRIVACY_POLICY_URL` is also the address in the policy notice.
- **Removed:** `shell.notice.ageBlocked`; (R2, RA-130) `shell.offline.title`, `shell.offline.still`, and the offline glyph and state.
- (R2b, compliance R2-6) **Carried:** at the first Play upload, the ⟦controller⟧ constant in `age.controller`, the policy and the Play developer account name match (item 29; the DAN row item 29 names).
- (R3, REG-P1-G5R2-8) **The "account" rule's scope** is the `age` and `ageBlocked` routes (item 72, §10). It does not bind P11's first layer or its error copy.

## 9. Back
- Roots, including age and ageBlocked, exit the app. Pushed screens pop, and modals dismiss.
- (R2b, item 81, RA-159) On `age`, `ageBlocked` and `signIn`, back first dispatches `PRE_SIGNIN_EXIT{cause:'back'}`, then returns false so the default handler exits. It is never prevented. The listener acts only while its root is focused, so back inside `P1.legalDoc` pops the reader and dispatches nothing.
- (R3, RA-166 hole 6) Back on `signIn` while a sign-in is pending does the same, and also abandons the attempt (§4). Back inside Google's chooser never reaches this listener: it is a cancel, which resets when the step settles (items 91 and 94).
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
- the final age copy;
- (R2b, item 84) the withdrawal answer and its deletion offer (P9);
- (R2b, DEC-194 items 88 and 89) the real policy and terms text, and a tappable link inside the reader.
- (R3, item 95) on the age route: a cause for the sign-in-incomplete line, a provider's name in it, or an error kind;
- (R3, items 92 and 97) the policy notice before sign-in, on the splash or over the reader; any wording that continuing accepts the new policy; a notice that blocks use;
- (R3, item 97) a reader top line that calls the bundled text the same as the online one.

## 11. Socket events and routes
As round 1. The age step consumes no route. (R2b, DEC-194 item 89) The reader consumes none either.
- (R3, item 92; T8) The shell consumes one new response field, `policy.version`, on GET `/api/auth/me`; P11's exchange carries the same field (§2 C10). No route, event or request is added.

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
  - (R2b, item 82) the ticked states with the box actually ticked;
  - (R2b, DEC-194 item 88) the reader over the age ask with the sample document, at 1.0 and 2.0, RTL and LTR, then back: the ask frame pixel-equal to before;
  - the blocked state;
  - the monogram on Hermes;
  - the bounds at 1.3 and 1.5;
  - the announcement log for the single down path (R2, RA-130);
  - back on API 36.
  - (R3, item 95; RA-166 hole 2) the age ask with the sign-in-incomplete line, at 1.0 and 2.0;
  - (R3, items 92 and 96; RA-168) the policy notice on the fake policy port, with the sample marker: alone, and with the down banner (the banner wins); both faces, at 2.0 and RTL;
  - (R3, P1-D4; CMP-110) the reader on API 36 with 3-button and gesture navigation: the top line with Close, and the last line above the inset;
  - (R3, RA-172) the reader over `main` with the connection down: no banner;
  - (R3, P1-R2-4) a reset while the reader is open over the ask: the reader gone, the ask empty and unticked.
- **(R2b) Jest:**
  - `shadow.ageNoTrace`:
    - the remount, `isolateModules` and RA-159 exit cases: back, Close and background;
    - the background exit deferred while `signInPending`, then applied at the outcome;
      - (R3, RA-166; this replaces the line above) the settle cases, driven through the sign-in adapter with the Google module's own mocks, never by a hand-dispatched `SIGN_IN_PENDING`:
        - a cancel in the foreground: `unasked`, with the line;
        - an error of the Play services check and an error of the chooser, in the foreground: `unasked`, with the line;
        - a cancel after a reported background and a return: `unasked`;
        - a Google-step error that settles in the background: `unasked`, no line;
        - a result with no idToken: `unasked`, 0 requests;
        - each exchange failure in the foreground: `passed`, still `signIn`;
        - an exchange failure while still in the background: `unasked`;
        - IN_PROGRESS on a second press: `passed`, 0 SDK calls, no `off`;
        - (RA-163) a success in the background: signed in, nothing discarded;
        - (hole 5) on success `SIGNED_IN` precedes the `off`;
        - (hole 6) back while pending: `unasked`, `signInPending` false, the latch free, and a late 200 installs nothing (F-ABANDON A).
    - (DEC-194 item 88) the reader cases.
  - the age page test:
    - the box gates Continue;
    - the box is cleared on submit and unmount;
    - Close and hardware back (through the BackHandler fake) dispatch the exit;
    - the privacy row calls `openLegalDoc` and never `openURL`;
    - the contact `openURL` gets the exact constant.
    - (R3, item 95) the line shows for `notice:'signInIncomplete'` and is gone after a pass, a block and an exit;
    - (R3, P1-R2-4) a change of `ageEpoch` remounts the page empty.
  - `shadow.regulatedSlots` (RA-158), with its planted undeclared key and planted route;
  - (RA-154) with recording on, the attestation carries the consent triple for the rendered language, and with recording off, none;
  - (DEC-194 item 89) the reader's closure imports no network module and no `Linking`, and its document text renders no pressable.
  - (R3, P1-D5) the reader's closure renders no voice-role text, with a planted control;
  - (R3, P1-R2-3) `LegalDocRoute.tsx` imports nothing under `src/legal/documents`, and the injected resolver covers every `LegalDocName` × language;
  - (R3, items 92 and 96; RA-168) the `policyNotice.ts` table: S equal to B; S greater; S lower; S null, absent and malformed; B null; the server unreachable; a first install; dismissed (the key is written, and the next launch shows nothing); S greater than B but not greater than L; a malformed L; a failed write; another uid's key ignored; 0 requests and 0 key writes before `SIGNED_IN`.
- **Owed at the cutover on the real activity:**
  - the link logs, including a link held through the age route (RA-138);
  - airplane mode;
  - a cold start past the TTL;
  - `am kill`, then Recents; (R3, RA-172) on a pre-sign-in root the expected outcome is `age`, unasked, and the same after `am force-stop` and a relaunch;
  - "Don't keep activities" (R2, RA-133);
  - a font change in the foreground;
  - keyevent 4;
  - TalkBack output;
  - (R2, RA-133) a server-side family revoke mid-session, with logcat showing one teardown and the health lane stopped;
  - (R2b, RA-159, REG-P1-R2-2) six runs on API 30, 34 and 36, each started from the launcher with no force-stop:
    1. Block, Close, relaunch: asked again.
    2. Pass, back on sign-in, relaunch: age, not sign-in.
    3. Pass, Home, return: age.
    4. Pass, open the Google chooser, return by cancel: still sign-in.
       - (R3, items 91, 94 and 95; RA-166, P1-D1, P1-R2-1; this replaces the expected result above) Return by cancel: `age`, asked again, with the sign-in-incomplete line.
    5. Block, a font_scale change by adb: the observed outcome is recorded. F-EXIT A expects asked again; either outcome breaks no ruling.
    6. (DEC-194 items 88 and 89) Pass, tick, open the terms and the policy (also in airplane mode), back: still sign-in with the tick, and the app log shows no background transition.
    7. (R3, REG-P1-G5R2-1) Pass, open the chooser, Home, return, cancel: `age`.
    8. (R3) Pass, open the chooser, choose an account: signed in, and not asked again.
    9. (R3, RA-167) Pass, choose an account, Home during the exchange, then success: signed in.
    10. (R3, item 94) Pass, choose an account, the exchange fails (airplane mode after the chooser): still sign-in, with its error and the pass.
    - NOT VERIFIED until they run.
  - (R3, items 92, 96 and 97; P1-D2) the policy notice with the server's version above the bundled one: shown right after sign-in, dismissed, and absent at the next launch. It is also part of CMP-026's closure evidence (§13).
  - (R3, P1-D6) G12F compares the bundled version and date with the hosted page; the server's policy version equals the bundled version in the build at upload; and no disclosure-changing server change goes live before the hosted page and a release carrying that version are both live.
- **G11P:**
  - the release deep link;
  - predictive back;
  - the leak loop;
  - a cold start;
  - (R2, RA-133) a real network loss;
  - the Google chooser after an involuntary end, cross-referenced to P11;
  - (R2b, item 82) the age box is ticked on the way to sign-in, and nothing is recorded server-side before M4.
  - (R3, items 91 and 95) a cancel in the real chooser lands on the age route with the line.
  - DEC-192 ruling 7 applies after the cutover.

## 13. HALTs
- The shell has none. (R2b, compliance R2-4) It carries CMP-008 through the hosted strip.
- The age route lists CMP-081 (`INDEX.md:183`) and CMP-026 (`:128`).
- (R2b, compliance R2-2) The binding list is P1's entry in `docs/design-v2/pages/B1/gates.json` (§0.7): CMP-008, CMP-026, CMP-081.
- (R2, compliance P1-C6) Under P1-I B, the age-route compliance items are cleared in P1's pack.
- (R3, compliance G5, verdict 0021) No new HALT. CMP-026 does not close on hosting alone. Its closure needs: hosting at the DEC-186 address; the bundled copy equal to the hosted page in version and date; the reader captures in EN and HE; and the policy-notice capture of §12.

## 14. Forks
(R2) DEC-195 rules every non-legal fork. The rulings: P1-A B′, P1-B B′, P1-C A, P1-D B, P1-E C, P1-F B′, P1-G not drawn, P1-H as chartered, P1-I B, P1-K B, P1-L B, P1-M as chartered, P1-N A, late facts (the charter's rule), X-LTR A, P1-P B, FY-2 three lines. The owner ruled P1-J A (item 66). The tables of round 1 stand as the record of the options. Two items stay open:
- **(R2) P1-O, the order of the age screen's controls (non-legal; designer and orchestrator).** Recommended: notice, controller line, privacy row, fields, invalid line, consent box, Well. The box comes after the fields, so the person consents to what they have just entered.
  - (R2b, regulatory P1-O position) No objection, on two conditions: the box sits after the notice and the controller line it rests on, and at font 2.0 the label is never separated from its box.
- **(R2b) F-EXIT, how the app detects a pre-sign-in exit (item 81, RA-159; non-legal mechanism; the orchestrator's under DEC-142).** The ruling fixes what resets; this fork is only how the build sees it.
  - (R3) Ruled: A (DEC-196), on two conditions: the pending window also covers the Play services check (RA-162), and a deferred exit never discards a sign-in that has already succeeded (RA-163). Both are in §4 (the `on` bullet, and invariant 18). The table stands as the record of the options.

| | A. JS only: back and Close dispatch, plus the lifecycle port's background | B. JS back and Close, plus a native "left" signal from `MainActivity` (`onStop` when not `isChangingConfigurations()`) |
|---|---|---|
| Impact | Every exit the ruling names is seen. A configuration recreation (fontScale and locale are not in `configChanges`, `AndroidManifest.xml:65` at J1) also resets | Exact: a recreation keeps the state; a real leave resets |
| Blast radius | P1 slice, `src/app/adapters/shellAdapter.ts`, the lifecycle port; no native | Adds `MainActivity.kt` (J6: security and compliance), a native event, LA's lane; the lab cannot capture it (RA-14) |
| Tech debt | None new | A native-to-JS event to keep in parity with RN's own lifecycle |
| Reversibility | Full | Full, but a J6 change to undo |
| Failure modes | Over-resets: a font or locale change on a pre-sign-in screen asks again. That is the privacy-safe direction and breaks no ruling | A missed or late signal keeps a pass for the next person: the unsafe direction |
| Chooser and dialog | Covered by the `signInPending` deferral | Same deferral still needed if the chooser triggers `onStop` |

Recommendation: A. Item 81 already lets a blocked person re-answer by leaving, so RA-127's remount protection no longer guards anything a ruling requires, and A fails only toward asking again. It needs no native change. Take B only if the cutover's case (5) shows a recreation that the designer finds disruptive.

- **(R2b) F-READ, the in-app reader's source (DEC-194 item 88). Ruled: A, by DEC-194 item 89: the approved text is bundled and shown offline, with no new recipient and no new dependency.** The table stands as the record of the options.

| | A. Bundled text in a native reader (`LegalReader` over `src/legal/documents/**`) | B. A WebView of the hosted URL, locked to its origin, JavaScript off, no storage | C. A Custom Tab or the system browser |
|---|---|---|---|
| Impact | Works offline; the app process makes no request; the text is the one the build shipped | Always the current hosted text | Rejected: a separate activity puts the app in the background, which item 88 exists to avoid |
| Blast radius | F10 component (J9), the documents (J18, (c)), P1's route (J13) | A new native package `react-native-webview` (J7, J6 autolinking), a new outbound host from the app process (T3: security, compliance, regulatory, owner (c)), WebView hardening (security-auditor) | — |
| Tech debt | The hosted page and the bundle must come from one source | WebView patching, offline and error states | — |
| Reversibility | Full | Moderate (a dependency and a T3 recipient to retire) | — |
| Failure modes | A build older than a policy update shows outdated text; mitigated by the version and date at the top and the hosted address shown | Offline, or the host down: no policy; a redirect or a link escaping the origin; at J1 the host is `kokonada.github.io` (`legalLinks.ts:15`) until DEC-186's address lands | — |

- **(R3) F-91, which settle resets the age state. Ruled: A, by DEC-194 item 94.** Only a cancel or an error of Google's own step resets. An exchange failure after an account was chosen keeps the pass and shows its error on sign-in. The options are recorded in verdict 0023. The classification is the table in §2.

- **(R3) F-92, where the policy version comes from. A stands for the wire (an additive field on `/me` and on the exchange response; T8, the architect's). Its stateless trigger is withdrawn:** item 96 rules once per version with a device key, and item 97 rules no request before sign-in. C10 (§2) is the result.

- **(R3) F-95E, whether item 95's line also shows after a Google-step error (the reach of an owner ruling on privacy; the owner's to confirm).** Item 95's question described a cancel. Its recorded answer says "after such a reset", and item 94 defines such a reset as a cancel or an error.

| | A. One line for a cancel and for an error | B. The line for a cancel only; an error returns to the question with no words | C. Two wordings: one for a cancel, one that names a failure |
|---|---|---|---|
| Impact | Every reset by the Google step is explained by the same neutral sentence | A person whose Google step fails loops age, tick, Google, age with no reason (RA-166 hole 2) | More specific help after a failure |
| Blast radius | One N key, one notice value, `AgePage.tsx` | The same, plus a branch in the adapter's table | Two keys, a second notice value, a cause carried to the age route |
| Tech debt | None | An unexplained state | A cause on the age route, which invites provider names and error kinds there |
| Reversibility | Full: one table | Full | Full |
| Failure modes | The line does not say what to do about broken Play services; Google's own dialog does | The silent loop | A wording drifts toward blame or toward "account" (item 72) |

Recommendation: A, and the charter is written on A. It matches the recorded answer, closes hole 2, and keeps every cause off the age route. The lab build proceeds on A; B or C changes one table and the notice type.

- **(R3) F-96K, the scope of the "last version shown" key (item 96; non-legal mechanism, the orchestrator's under DEC-142; its REG-206 entry is J12 and owner (c) either way).**

| | A. Per account, under the per-account flags' prefix | B. One key for the device |
|---|---|---|
| Impact | Each person who signs in on the phone is told once per version | The first person's dismissal hides the notice from the next account on that phone |
| Blast radius | The flags store and its prefix, `shellAdapter.ts`, C9's prefix removal | The same store, plus a rule for when the key is cleared |
| Tech debt | None: it follows the per-account flags | A device key that outlives every account, with its own clearing rule |
| Reversibility | Full | Full |
| Failure modes | After an account deletion and a new sign-in, the notice shows again: toward showing | A second person is never told: toward silence |

Recommendation: A. Item 96 asks only that the key be on the device, and A fails toward showing.

- **(R3) F-97P, where the policy notice shows (the reach of item 97's "right after sign-in"; the owner's to confirm).**

| | A. On `main` only | B. On every session route: onboarding, connect and `main` |
|---|---|---|
| Impact | An existing account sees it at once. A new person on an old build sees it after onboarding and connect, in the same launch | Everyone sees it on the first screen after sign-in |
| Blast radius | P1's notice slot on `main` | The boot group's layout, which P1-K B fixed as ground only (DEC-195), and P10's frame and captures. P10 is outside this round (item 98) |
| Tech debt | None | A notice band in the onboarding ritual |
| Reversibility | Full | Moderate: P10's evidence is re-taken |
| Failure modes | A new person who quits during onboarding has not seen it yet; it shows on their next launch | The notice competes with the onboarding's first step |

Recommendation: A. It is the only option inside this round's limits, and the notice still shows in the same launch. If the owner reads "right after" as "before onboarding", B is a P10 change for a later round.

- **(R3) F-ABANDON, what an attempt may do after back or Close abandoned it (RA-166 hole 6; non-legal mechanism, the orchestrator's under DEC-142).**

| | A. Abort: the exchange is aborted, and a late 200 installs nothing | B. Let it finish: a late success still signs in |
|---|---|---|
| Impact | Leaving ends the attempt. The latch is free at once | The person who pressed back may find themselves signed in at the next launch |
| Blast radius | `signInAdapter.ts` (an attempt id and the abort), `bootMachine.ts` | The same, plus `SIGNED_IN` accepted from an abandoned attempt, and a rule for two attempts in flight |
| Tech debt | None | A second concurrent-attempt rule |
| Reversibility | Full | Full |
| Failure modes | If the server answered before the abort reached it, a session exists that no device holds; it expires unused. With recording on, the account and its records were written for a person who passed, ticked and chose the account | Two exchanges can race, and the later install orphans the earlier session |

Recommendation: A. It is deterministic and fails closed on the device. RA-163 protects a sign-in that has already succeeded from a deferred exit; A keeps that, because an attempt is committed once its install begins (§4).

## 15. Owner questions
- O-1: closed by item 68. O-2: closed by item 69.
- **(R2) O-7, the age consent's record.** When recording is switched on at M4, is the item-79 consent also recorded as a consent record on the account (purpose, version, language and text hash, as item 53 does for consent)? Or does the attestation alone suffice? The recommendation is the regulatory-researcher's to prepare. Owner (c), T4.
  - (R2b) Closed by:
    - item 80 (a full consent record);
    - item 83 (the hash covers the checkbox sentence, the age notice and the controller line);
    - DEC-194 items 86, 87 and 90 (a User subdocument, written once at creation or at an existing account's first valid sign-in after recording is on; the server refuses a hash that is not the approved one).
- (R2b) Items 81, 82 and 84 close REG-P1-R2-2, REG-P1-R2-3 and REG-P1-R2-5. Item 85 answers REG-P1-R2-6 (§0.8). DEC-194 items 88 and 89 close the link-opening question.
- (R2b) **O-9, the contact row before sign-in** (§7, the G5 questions). Raised only if G5 finds the reset on `signIn` unacceptable. Owner (c).
  - (R3) Not raised. G5 found no rule that requires a tappable contact (verdicts 0021 and 0022), and the contact is selectable text on the age ask and on sign-in.
- (R3) Items 91 and 94 close the Google-step question, and item 95 its line. Items 92, 96 and 97 close the policy-notice questions. Item 93 is P11's.
- (R3) **To confirm, each with a recommendation in §14:** F-95E (the line after a Google-step error: A) and F-97P (the notice on `main`: A). Both are the reach of a ruling he has already made.
- (R3) **For his (c) on the PRs that carry them:** the REG-206 entry for the policy notice's device key, and the R keys `shell.notice.policyChanged` and `legal.reader.online`.

## 16. Orchestrator values (DEC-087)
As round 1: banner grace 1400 ms and hold 1600 ms; boot deadline 3000 ms; readings notice once per 10 min; refresh deadline 15 s; the hold as built; REST deadline 15 s; transport retry 1–30 s with full jitter; teardown 3000 ms, 1500 ms per step; link time-to-live 15 min, debounce 2 s; storm cap 5 per 60 s; the age-clock floor plus 3 years; the Well hold 400 ms.
- (R2) Add: the year floor of 120 years.
- (R2b) No new value. The pre-sign-in exit has no timer, its deferral ends on the Google step's outcome, and the reader has no timer either.
- (R3) No new value in P1. The reset on the Google step has no timer (the owner chose against the timed option in item 91), and the policy notice has none. P11's wait values are in P11 §2.
