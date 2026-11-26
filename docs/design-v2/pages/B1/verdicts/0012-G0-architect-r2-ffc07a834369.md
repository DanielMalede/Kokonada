=== BEGIN P1 charter ===
# P1 charter: Shell and system states, with the pre-sign-in age step (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, branch `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root.
- (R2b) Input SHA (J1b): `2b1d03a38241f0661d345424c56872dbaf0b46e0`. "(R2b)" marks this revision's changes, each next to the ID it answers. R2b line references were read at J1 (`0e10032fec60ed32d97c93209f64b864fb6d7847`). J1b changes only `docs/design-v2/decisions/DEC-194.md` and its row in `docs/design-v2/DECISIONS.md`, so those references hold at J1b.
- (R2) Line references were read at Y (`ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3`) unless marked "at G".
- "(Y)" marks the round-1 changes against 2026-11-24. "(R2)" marks the round-2 changes, with the finding they answer.
- "(planned)" marks a path that does not exist at G.

G0 inputs: `docs/design-v2/pages/B1/P1/row.md`. The row cites no L1 registry ID. (R2b) Also:
- `docs/design-v2/decisions/DEC-194.md` Rounds 12, 13 and 14 (DEC-194 items 80–88), read at J1b;
- DEC-194 items 89–90 (Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md Round 15);
- the G1 round-2 texts `Kokonada-private/design-v2/B1_round2/compliance_G1_at_118e7fd.txt`, `Kokonada-private/design-v2/B1_round2/regulatory_G1_at_118e7fd.txt` and `Kokonada-private/design-v2/B1_round2/resilience_G1_at_118e7fd.txt`.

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
- (R2) **Still to record before a batch PR or a gate verdict presumes them** (architect G4 P1-9):
  - M1's DEC-065 ("no report"; OPEN at `DECISIONS.md:98`);
  - DEC-075 ("Kokonada"; `:108`; DEC-195 says "to be recorded");
  - DEC-066's existence for P10 (`:99`). Items 74 and 75 rule only how the place renders;
  - the orchestrator's X-2 and X-3;
  - the designer's F10 rulings 6b and 9 (`Kokonada-private/design-v2/F10_G8_hero_designer_rulings_2026-11-25.md`);
  - the DEC-087 values (§16);
  - (R2b) the orchestrator's rulings, under DEC-142, on F-EXIT (§14) and on P11's F-WAIT, which reopens a non-legal DEC-195 row (P11-G A, FY-3; RA-160).

## 1. Page

**ONE JOB, as the designer named it:** keep every person in the right place inside one quiet, uncoloured frame, and when the connection or the session fails, say so plainly and without blame. (Y) P1 now draws the age step, so the designer re-states the ONE JOB if it no longer covers it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P1/ShellRoot.tsx`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P1`, with:
- `ShellRoot.tsx`;
- `navigation/`: `contract.ts`, `RootStack.tsx`, `MainTabs.tsx`, `screenOptions.ts`, `linking.ts`, `linkHold.ts`, `useScreenFocus.ts`, `useChromeRects.ts`, `ChromeHost.tsx`, `StripSlot.tsx`, (R2b, DEC-194 item 88) `LegalDocRoute.tsx`;
- `boot/`: `bootMachine.ts`, `useBoot.ts`, `BootFrame.tsx`, `teardownHold.ts`;
- `age/`: `AgePage.tsx`, `AgeBlockedPage.tsx`, `ageInput.ts`. (R2, P1-I B, DEC-195) The age route's pack is P1's: its states, copy and evidence live in this charter and in P1's spec;
- `system/`: `SystemStateHost.tsx`, `connectionDisplay.ts`, `ingestNotice.ts`, `PageErrorBoundary.tsx`, `foregroundReturn.ts`, `monogram.ts`;
- `copy/keys.ts` and `__tests__/`;
- lab files under `mobile/KokonadaHealth/src/design/lab/pages/P1/`: `scenes.tsx`, `PlaceholderPage.tsx`, `FakeStrip.tsx`, `labRouteTable.ts`, `fakePorts.ts`, `fakeAgePort.ts`, (R2b, DEC-194 item 88) `sampleLegalDoc.ts`.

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
- (R2b, F-EXIT A) No native exit signal. If the orchestrator rules F-EXIT B instead, LA adds it to `MainActivity.kt` under J6.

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

**(R2b, DEC-194 items 88 and 89) The legal reader route.** A modal route `P1.legalDoc{doc:'privacy'|'terms'}`, owned by P1's navigation and shared with P9 and P14.
- It is reachable in every session state, including before sign-in.
- It renders `LegalReader` over the bundled document (DEC-194 item 89) and carries no data.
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
| Error fallback | `PageErrorBoundary`: catalog copy only; (R2, RA-135) an Error's `message` is never rendered or logged |
| Strip | (R2, architect G4 P1-5) `ShellPorts.nowPlaying.Strip`, injected, owns its own presence. ChromeHost reads only its laid-out height. (R2, compliance P1-C4) P1 defines the slot only; the strip's tap and its link back belong to B2 G8-6. `FakeStrip` in the lab |
| Chrome rects | measured by `ChromeHost`, published by `useChromeRects()` |
| Age fields | page state only; `ageInput.ts` (`\p{Nd}` to ASCII, trimmed, month 1–12, a 4-digit year within `AgePort.yearBounds()`); autofill and autocorrect off; the number pad; digits LTR-isolated; cleared on submit and on unmount; never logged |
| (R2, item 79) Age consent | the F10 Checkbox, labelled by the R key `age.consent.label`. Page memory only, never pre-ticked, cleared on submit and on unmount. (R2b, item 82) Tickable in the lab and at G11P; nothing is recorded until M4 |
| Age result | never shown. `AgePort.submit({month, year, consented:true, language})` leads the machine to `signIn` or `ageBlocked`. The adapter ignores a submit without `consented` (0 effects). (R2b, RA-154) `language` is the catalog the page rendered. `consented` is read from the box at press time, never from the Well |
| (R2, items 71 and 78) Age notice and controller line | R `heldCopy` slots: `age.notice`, and `age.controller` (⟦controller⟧ · ⟦privacy contact⟧, bound constants). (R2b, item 83) Both, with `age.consent.label`, are the text the consent hash covers |
| Blocked lines | R `heldCopy` slots |
| Privacy row | `PRIVACY_POLICY_*` (`src/legal/legalLinks.ts:15-25`) through LegalLinks; `openURL` only. (R2, item 73) Hebrew twins on the held branch. (R2b, DEC-194 item 88) On the age page it opens `P1.legalDoc{doc:'privacy'}` inside the app, not `openURL`. The age page stays mounted underneath, so its fields, its tick and the notice are kept |
| Contact row | `legal.privacyContact`, added by the held branch. (R2, compliance P11-C7) A bare constant: `openURL` receives exactly that string, with no query, subject or body and nothing appended, and a jest pin checks it. (R2b, item 81) Opening it puts the app in the background, so the age state resets; item 88 does not cover it (§7) |
| (R2b, DEC-194 items 88 and 89) Legal reader | `LegalReader` over the bundled, approved document of the rendered language (`src/legal/documents/**`), shown offline. The version and date show at the top. The hosted address shows as selectable text, not as a link |

## 4. Boot route machine (`src/pages/P1/boot/bootMachine.ts`, pure and total)

```ts
type EndReason = 'none'|'loggedOut'|'sessionEnded'|'accountDeleted';
type AgeState  = 'unasked'|'passed'|'blocked';          // process memory only (item 66); (R2b, item 81) reset at every pre-sign-in exit
type AgeConsent = { version: string; language: 'en'|'he'; hash: string };  // (R2b, items 80 and 83) built only while recording is on
type Attestation = { over16: true; on: string; consent?: AgeConsent };      // (R2b, RA-154) memory only until SIGNED_IN
type ExitCause = 'back'|'close'|'background';                               // (R2b, item 81)
type BootFacts = {
  phase: 'reading'|'ready'; session: 'none'|'active'|'ending'; uid: string|null;
  flags: { uid: string; onboardingSeen: boolean; connectResolved: boolean }|null;
  age: AgeState; endReason: EndReason;
  signInPending: boolean;                                // (R2b, RA-159) the Google step is in flight
};
type Route = {name:'boot'} | {name:'age'; notice: EndReason} | {name:'ageBlocked'}
  | {name:'signIn'} | {name:'onboarding'} | {name:'connect'} | {name:'main'};
```

`age` gives `P1.age` and `ageBlocked` gives `P1.ageBlocked`; `signIn` gives `P11.signIn`. (R2b, DEC-194 item 88) `P1.legalDoc` is a modal over whatever the machine resolves. It is never a machine route and never changes a fact.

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
- **`AGE_PASSED{attestation}`.** Only with no session and `unasked`. The attestation `{over16:true, on}` stays in memory only (R2, item 66). (R2b, RA-154, items 80 and 83) While `AGE_ATTESTATION_RECORDING` is on, it also carries `consent:{version, language, hash}` (§2, age-consent wiring), under the same zeros (invariant 10).
- **`AGE_BLOCKED`.** Only with no session. Nothing is written or sent.
- **(R2b, RA-159, item 81) `PRE_SIGNIN_EXIT{cause}`.** Only with no session, on `age`, `ageBlocked` or `signIn`. It sets `age:'unasked'`, discards the attestation and sets `endReason:'none'`.
  - `back`: hardware or predictive back on any of the three roots, dispatched before the default handler exits. Back inside `P1.legalDoc` pops the reader and is not an exit.
  - `close`: Close on `ageBlocked`, dispatched before it does what back does.
  - `background`: the lifecycle port reports the app in the background on any of the three, with or without the reader over it. A configuration recreation passes through the background and counts as an exit (F-EXIT A, §14).
  - While `signInPending`, a `background` is deferred, not dropped. It applies when the Google step settles, if the app is still in the background then. The Google chooser and the Play services dialog put the app in the background, and the person has not left.
- **(R2b, RA-159) `SIGN_IN_PENDING(on|off)`.** From the sign-in port's latch: on before the Google step, off at its typed outcome.
- **`SIGNED_IN{uid, epoch}`.** `completeSignIn`: validate; one record (`age` present only while `AGE_ATTESTATION_RECORDING` is on, which is off until M4 and flipped in the same PR as the approved copy, R2 item 69); hydrate flags; `replaceFor(epoch)`; `setUser`; `onSignedIn`; dispatch. Afterwards `age` resets to `unasked`. `completeSignIn` without `passed` makes 0 requests. (R2b, RA-157) That guard is the second line; the first is the sign-in adapter's refusal before the Google step (invariant 15).
- **`ENDED{reason, epoch}`.** It maps to `SESSION_DEAD` unless an end of the same epoch is already running.
- **`LOGGED_OUT` and `ACCOUNT_DELETED`.** `ACCOUNT_DELETED` only after a 2xx. Precedence: `accountDeleted` over `loggedOut` over `sessionEnded`, with one teardown per epoch.
- **`TEARDOWN_DONE{epoch}`,** or its deadline. It sets `session:'none'` and `age:'unasked'` at every end (R2, item 67), and clears the flags, the profile, the notice and the pending link.
- **`NOTICE_SHOWN`.**
- **`ONBOARDING_DONE(uid)` and `CONNECT_RESOLVED(uid)`.** Ignored for another uid.
- **`PROFILE(user)`.** It never routes. An id that differs from the uid takes the `dead` path.
- **`LINK(url)`.** It never routes.
- **(R2, DEC-195 late facts; architect G4 P1-4) Late facts never re-route the running process.** A late record is discarded, and a late flag applies at the next launch.

**Invariants:**
1. All 1944 fact combinations: no active session or no uid never gives onboarding, connect or main. (R2b) `signInPending` doubles the space to 3888, and the property holds over all of it.
2. Onboarding appears only for an active session whose own flags say "not seen".
3. A uid change discards the flags, the profile, the notice and the link.
4. The route resolves while the API hangs, except for the bounded v1 migration.
5. A hung secure store still leaves `boot` within the deadline, and the tokens are kept.
6. While `ending`, no interactive route shows.
7. Boot routes never stack.
8. One splash hide per native showing.
9. `signIn` shows only after `passed` in this process.
10. An under-16 answer makes 0 key-value writes, 0 Keychain writes, 0 requests and 0 log lines carrying the input. A pass makes the same zeros until `SIGNED_IN` (QA-173; R2 RA-140 and REG-P1-G5-2). (R2b, RA-154) The age consent's version, language and hash are held to the same zeros.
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
16. (R2b, RA-159) A deferred background exit is never lost: a Google step that settles while the app is in the background leaves `age` at `unasked` unless it signed in.
17. (R2b, DEC-194 item 88) Opening the privacy policy or the terms from `age` or `signIn` never puts the app in the background. The reader pops back to the same mounted screen, with the fields, the tick, the age state and the notice unchanged. Pin: the reader cases of `shadow.ageNoTrace`, with 0 `openURL` calls and 0 lifecycle transitions.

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
- **`RootStack.tsx`:**
  - The auth-flow pattern, with the pushed group (`P9.you`, `P6.integrations`, `P14.about`, `P3.playing`) and the modal group (`P4.receipt`, `P5.consent`).
  - (R2b, DEC-194 item 88) `P1.legalDoc` joins the modal group. It is the one modal allowed over the boot group, so it opens over `age` and `signIn` with no session.
    - It is pushed, never a reset, so the screen underneath stays mounted.
    - Its back and Close pop it (`beforeRemove` observed, never prevented).
    - A machine route change closes it.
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

## 6. State matrix

| Area | States |
|---|---|
| Boot | native splash · the ending hold · `P1.age` (first run; after a logout, with no notice; after a session end or a deletion, with the notice) · `P1.ageBlocked` · `signIn` after a pass · onboarding · connect · main · (R2, RA-137) the one-time v1-record hold · (R2, RA-137) the /me-mismatch path |
| (R2) Age, ask | empty · partial · date valid with the box unticked (the Well keeps the hint; item 79) · date valid and ticked (the Well crossfades to Continue, at most once per 400 ms) · untick after valid (Continue leaves) · invalid.month / invalid.year / invalid.future (FY-2, one line at a time) · keyboard open (the Well rides on the keyboard) · with notice: sessionEnded (worded without "account", item 72) or accountDeleted ("account" allowed) · privacy open failed · contact open failed · remount keeps the state (RA-127) · submitted · (R2b, RA-159) a JS remount keeps the state; back, or the app going to the background, then a return: asked again, the notice gone · (R2b, DEC-194 items 88 and 89) the privacy reader open over the ask, then back: everything as it was · "privacy open failed" no longer arises |
| (R2) Age, blocked | one calm state · Close does what back does · the mistake line says that closing and reopening the app asks again, since nothing was kept (item 76) · contact open failed · no retry, threshold, "yet", or entered values · remount: still blocked · `am force-stop`, then relaunch: asked again (RA-127) · (R2b, item 81, RA-159) Close and back first dispatch the exit, so Close, back or the app going to the background, then a return in the same process: asked again · (R2b, item 81) the mistake line's intent changes to match (§8) · a JS remount: still blocked |
| (R2b, DEC-194 item 88) Legal reader | privacy and terms, in both languages · the top of the document · scrolled · the end · font 2.0 reflow · RTL and LTR · back and Close pop it · TalkBack moves heading by heading · offline: the same document · the app going to the background while it is open on a pre-sign-in root: the exit of §4 applies, and the return lands on `age` |
| Main | tabs; the avatar as a monogram or the pending glyph |
| Chrome | in flow · transparent over a field · rects null, published, republished |
| Strip | (R2, RA-131) absent · above the NavBar on tabs · at the bottom of pushed screens · at the bottom of modals, with `useChromeRects().strip` clearance · hidden on `showsNowPlaying` |
| Connection | (R2, RA-130; P1-N A) hidden · down (cause-neutral copy, one state for every cause) with Try again · reconnecting · back online (only after a visible banner) · retry failed (R2, RA-136) · offline cold start with a session (main plus banner) · Try again inside the hold goes to retry failed with no request (R2, RA-136) · storm cap: down, plus one /me probe (R2, RA-136) |
| Readings notice | at most once per window |
| Errors | tab · (R2, RA-135) pushed · modal · root error (the splash hides, then ErrorState) · no message text |
| Deep link | as round 1 · (R2, RA-138) the `shell.link.notConnected` notice on main |
| Foreground and remount | as round 1 · (R2b, item 81) on the three pre-sign-in roots, a foreground return after any background lands on `age`, unasked |

These hold in both faces, at font 1.0 and 2.0, LTR (once X-LTR lands) and RTL, under reduced motion and battery saver, and at 320 dp and at 600 dp or more.

## 7. Permissions, consent, providers, links, ADRs
- **OS permissions:** none.
- **(R2, item 79) Consent:** the age answer is consent to processing. The age screen carries a separate explicit consent action, the Checkbox, before Continue. Its text is R and is approved at M4 with (c). Nothing is recorded before sign-in (item 66), and nothing at all while recording is off (item 69). Whether the age consent also needs a consent record on the account once recording is on is O-7.
- **(R2b, items 80 and 83; DEC-194 items 86, 87 and 90; RA-154, compliance R2-1, REG-P1-R2-1) The full age-consent record. O-7 is closed by item 80.**
  - Once recording is on (M4), the account keeps the age consent as a full consent record: purpose, text version, language and text hash, with a server-clock time.
  - The record is a User subdocument, erased with the account (DEC-194 item 86).
  - It is written once:
    - when the account is created (item 86);
    - for an account that has none, at its first valid sign-in after recording is on, and never again (DEC-194 item 90; P11 LG-B1-1).
  - The hash covers everything on the age screen before the tick (item 83): the checkbox sentence `age.consent.label`, the age notice `age.notice` and the controller line `age.controller`, with their bound constants resolved, as rendered.
    - Its form is fixed in P11 C7.
    - The server refuses a hash that does not match the approved text's hash (DEC-194 item 87).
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
  - **Versioning:** each bundled document carries its version and date, shown at its top. The hosted page is published from the same source, and its publication is owner (c). Until M4 the documents do not exist, so the route cannot enter navigation.
- **(R2b) Questions for G5, raised by DEC-194 items 88 and 89:**
  - Compliance: does an in-app copy meet Play's "within the app" privacy-policy duty, and Google's OAuth and brand terms for the sign-in screen's links? Does CMP-026 still close on hosting alone, or does it also need the in-app copy to match the hosted one?
  - Compliance and regulatory: an installed build keeps its bundled text after the hosted policy changes. The owner accepted this trade-off in item 89. What notice duty does a policy update carry for people who have not updated the app?
  - Regulatory: the s.11 notice and the item-38 AI line both point to the policy. Does a reader with no tappable links (no Google privacy link, no mailto) still satisfy the layered notice?
  - Regulatory: item 88 covers the policy and the terms only. The contact row (`openURL` of `legal.privacyContact`) still puts the app in the background and resets a pass on `signIn`. Is that acceptable under item 81, or should the contact show as selectable text on the pre-sign-in screens? The second option would be an owner question.
  - J18, (c): `PRIVACY_POLICY_HINT` ("Opens in your browser", `legalLinks.ts:21`, a locked string) becomes false on v2 surfaces. The held branch needs a v2 hint key, and v1 keeps its own hint until the cutover.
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
  - (R2, item 78) `age.controller`. (R2b, item 83) In the hash.
  - (R2, item 79) `age.consent.label`. (R2b, items 82 and 83) In the hash; tickable in the lab and at G11P.
  - `age.blocked.title`, `age.blocked.body`, (R2, item 76) `age.blocked.mistake`.
    - (R2b, item 81, RA-159) The mistake line's intent is now: leaving this screen and coming back asks again, since nothing was kept. The wording is open (R slot), and it must be true on every Android level the app ships to.
    - (R2b, compliance R2-5) A carried risk, not a HALT. The line is re-reviewed against Spotify Policy III.8 at G1 of any PR that re-activates Spotify or adds a provider with a child-blocking term, and before any US launch (item 4).
  - (R2b, DEC-194 items 88 and 89) the bundled documents `src/legal/documents/**` and a v2 privacy hint key (§7), on the held branch.
- **Bound:** `PRIVACY_POLICY_*`, with (R2, item 73) Hebrew twins on the held branch, and `legal.privacyContact`. (R2b, DEC-194 items 88 and 89) On v2 surfaces, `PRIVACY_POLICY_URL` is shown as text inside the reader, and `PRIVACY_POLICY_HINT` and `PRIVACY_POLICY_OPEN_FAILED` are not used.
- **Removed:** `shell.notice.ageBlocked`; (R2, RA-130) `shell.offline.title`, `shell.offline.still`, and the offline glyph and state.
- (R2b, compliance R2-6) **Carried:** at the first Play upload, the ⟦controller⟧ constant in `age.controller`, the policy and the Play developer account name match (item 29; the DAN row item 29 names).

## 9. Back
- Roots, including age and ageBlocked, exit the app. Pushed screens pop, and modals dismiss.
- (R2b, item 81, RA-159) On `age`, `ageBlocked` and `signIn`, back first dispatches `PRE_SIGNIN_EXIT{cause:'back'}`, then returns false so the default handler exits. It is never prevented. The listener acts only while its root is focused, so back inside `P1.legalDoc` pops the reader and dispatches nothing.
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

## 11. Socket events and routes
As round 1. The age step consumes no route. (R2b, DEC-194 item 89) The reader consumes none either.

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
- **(R2b) Jest:**
  - `shadow.ageNoTrace`:
    - the remount, `isolateModules` and RA-159 exit cases: back, Close and background;
    - the background exit deferred while `signInPending`, then applied at the outcome;
    - (DEC-194 item 88) the reader cases.
  - the age page test:
    - the box gates Continue;
    - the box is cleared on submit and unmount;
    - Close and hardware back (through the BackHandler fake) dispatch the exit;
    - the privacy row calls `openLegalDoc` and never `openURL`;
    - the contact `openURL` gets the exact constant.
  - `shadow.regulatedSlots` (RA-158), with its planted undeclared key and planted route;
  - (RA-154) with recording on, the attestation carries the consent triple for the rendered language, and with recording off, none;
  - (DEC-194 item 89) the reader's closure imports no network module and no `Linking`, and its document text renders no pressable.
- **Owed at the cutover on the real activity:**
  - the link logs, including a link held through the age route (RA-138);
  - airplane mode;
  - a cold start past the TTL;
  - `am kill`, then Recents;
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
    5. Block, a font_scale change by adb: the observed outcome is recorded. F-EXIT A expects asked again; either outcome breaks no ruling.
    6. (DEC-194 items 88 and 89) Pass, tick, open the terms and the policy (also in airplane mode), back: still sign-in with the tick, and the app log shows no background transition.
    - NOT VERIFIED until they run.
- **G11P:**
  - the release deep link;
  - predictive back;
  - the leak loop;
  - a cold start;
  - (R2, RA-133) a real network loss;
  - the Google chooser after an involuntary end, cross-referenced to P11;
  - (R2b, item 82) the age box is ticked on the way to sign-in, and nothing is recorded server-side before M4.
  - DEC-192 ruling 7 applies after the cutover.

## 13. HALTs
- The shell has none. (R2b, compliance R2-4) It carries CMP-008 through the hosted strip.
- The age route lists CMP-081 (`INDEX.md:183`) and CMP-026 (`:128`).
- (R2b, compliance R2-2) The binding list is P1's entry in `docs/design-v2/pages/B1/gates.json` (§0.7): CMP-008, CMP-026, CMP-081.
- (R2, compliance P1-C6) Under P1-I B, the age-route compliance items are cleared in P1's pack.

## 14. Forks
(R2) DEC-195 rules every non-legal fork. The rulings: P1-A B′, P1-B B′, P1-C A, P1-D B, P1-E C, P1-F B′, P1-G not drawn, P1-H as chartered, P1-I B, P1-K B, P1-L B, P1-M as chartered, P1-N A, late facts (the charter's rule), X-LTR A, P1-P B, FY-2 three lines. The owner ruled P1-J A (item 66). The tables of round 1 stand as the record of the options. Two items stay open:
- **(R2) P1-O, the order of the age screen's controls (non-legal; designer and orchestrator).** Recommended: notice, controller line, privacy row, fields, invalid line, consent box, Well. The box comes after the fields, so the person consents to what they have just entered.
  - (R2b, regulatory P1-O position) No objection, on two conditions: the box sits after the notice and the controller line it rests on, and at font 2.0 the label is never separated from its box.
- **(R2b) F-EXIT, how the app detects a pre-sign-in exit (item 81, RA-159; non-legal mechanism; the orchestrator's under DEC-142).** The ruling fixes what resets; this fork is only how the build sees it.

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

## 15. Owner questions
- O-1: closed by item 68. O-2: closed by item 69.
- **(R2) O-7, the age consent's record.** When recording is switched on at M4, is the item-79 consent also recorded as a consent record on the account (purpose, version, language and text hash, as item 53 does for consent)? Or does the attestation alone suffice? The recommendation is the regulatory-researcher's to prepare. Owner (c), T4.
  - (R2b) Closed by:
    - item 80 (a full consent record);
    - item 83 (the hash covers the checkbox sentence, the age notice and the controller line);
    - DEC-194 items 86, 87 and 90 (a User subdocument, written once at creation or at an existing account's first valid sign-in after recording is on; the server refuses a hash that is not the approved one).
- (R2b) Items 81, 82 and 84 close REG-P1-R2-2, REG-P1-R2-3 and REG-P1-R2-5. Item 85 answers REG-P1-R2-6 (§0.8). DEC-194 items 88 and 89 close the link-opening question.
- (R2b) **O-9, the contact row before sign-in** (§7, the G5 questions). Raised only if G5 finds the reset on `signIn` unacceptable. Owner (c).

## 16. Orchestrator values (DEC-087)
As round 1: banner grace 1400 ms and hold 1600 ms; boot deadline 3000 ms; readings notice once per 10 min; refresh deadline 15 s; the hold as built; REST deadline 15 s; transport retry 1–30 s with full jitter; teardown 3000 ms, 1500 ms per step; link time-to-live 15 min, debounce 2 s; storm cap 5 per 60 s; the age-clock floor plus 3 years; the Well hold 400 ms.
- (R2) Add: the year floor of 120 years.
- (R2b) No new value. The pre-sign-in exit has no timer, its deferral ends on the Google step's outcome, and the reader has no timer either.
=== END P1 charter ===

=== BEGIN P11 charter ===
# P11 charter: Sign-in (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y unless marked "at G". "(R2)" marks the round-2 changes.
- (R2b) Input SHA (J1b): `2b1d03a38241f0661d345424c56872dbaf0b46e0`. "(R2b)" marks this revision's changes, each next to the ID it answers. R2b line references were read at J1 (`0e10032fec60ed32d97c93209f64b864fb6d7847`). J1b changes only `docs/design-v2/decisions/DEC-194.md` and its row in `docs/design-v2/DECISIONS.md`, so those references hold at J1b.

G0 inputs: `docs/design-v2/pages/B1/P11/row.md`. The row cites no L1 ID. (R2b) Also:
- `docs/design-v2/decisions/DEC-194.md` Rounds 12, 13 and 14 (DEC-194 items 80–88), read at J1b;
- DEC-194 items 89–90 (Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md Round 15);
- the G1 round-2 texts `Kokonada-private/design-v2/B1_round2/compliance_G1_at_118e7fd.txt`, `Kokonada-private/design-v2/B1_round2/regulatory_G1_at_118e7fd.txt` and `Kokonada-private/design-v2/B1_round2/resilience_G1_at_118e7fd.txt`.

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

## 1. Page
**ONE JOB (proposed, for the designer to name):** let a person start with one official Google button, having read first what is kept and who receives it, and having accepted the terms of use by their own separate tick.

**Scope (R2, P1-I B, DEC-195).** The age route, its states, its copy and its evidence are P1's. P11 is the `signIn` route only, reached only after a pass in this process. (R2, architect G4 P11-4; RA-143) There is no `idle.reason` state: every end routes to the age page first.
- (R2b, RA-157) The sign-in adapter also refuses before the Google step without a pass (P1 invariant 15), so the route guard is never the only guard.
- (R2b, item 81) Back, or the app going to the background outside an in-flight Google step, resets the pass (P1 invariant 12).
- (R2b, DEC-194 items 88 and 89) The privacy policy and the terms open in P1's in-app reader as bundled text, so reading them keeps the pass and the tick (P1 invariant 17).

**Page entry:** `mobile/KokonadaHealth/src/pages/P11/route.ts`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P11` (`route.ts`, `SignInPage.tsx`, `signInModel.ts`, `copy/keys.ts`, `__tests__/`), plus `mobile/KokonadaHealth/src/design/lab/pages/P11/scenes.tsx` and `fakeSignInPort.ts`.

**SHARED BASE:** §0.5 and §0.6, plus:
- `mobile/KokonadaHealth/src/legal/legalLinks.ts`;
- `mobile/KokonadaHealth/src/auth/authErrors.ts`, the kind type;
- (planned) `mobile/KokonadaHealth/src/app/ports/signIn.ts`;
- (planned) `mobile/KokonadaHealth/src/legal/terms.ts` (R2, RA-120): `TERMS_VERSION`, null until M4;
  - (R2b, items 80 and 83; DEC-194 item 87; RA-154) also `AGE_CONSENT_VERSION`, null until M4, and `AGE_CONSENT_TEXT_HASHES`, one SHA-256 per rendered language, empty until M4 (J18, (c));
- (R2b, DEC-194 items 88 and 89) P1's reader:
  - `mobile/KokonadaHealth/src/design/v2/components/LegalReader/LegalReader.tsx` (planned, F10), reached through `ShellPorts.links.openLegalDoc` in `mobile/KokonadaHealth/src/pages/P1/navigation/contract.ts`;
  - the bundled documents `mobile/KokonadaHealth/src/legal/documents/privacy.en.ts`, `privacy.he.ts`, `terms.en.ts`, `terms.he.ts` and `index.ts` (planned, J18);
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

**C7, delta.** Files: `mobile/KokonadaHealth/src/auth/auth.ts`, `mobile/KokonadaHealth/src/auth/authErrors.ts`, (new) `mobile/KokonadaHealth/src/net/serverWait.ts`, `mobile/KokonadaHealth/src/auth/__tests__/loginFlow.test.ts`, `mobile/KokonadaHealth/src/auth/__tests__/authErrors.test.ts`. (R2b) Also `mobile/KokonadaHealth/src/legal/terms.ts` (planned, J18), and the new pins `mobile/KokonadaHealth/src/__tests__/shadow.authRefusalCodes.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.termsVersionParity.test.ts` and `mobile/KokonadaHealth/src/__tests__/shadow.ageConsentHash.test.ts`.
- **Baseline:**
  - the typed kinds (`authErrors.ts:9,22-28`);
  - the silent cancel (`auth.ts:102`);
  - the 15 s exchange deadline after the Google step (`:25`, at G). (R2, architect G4 P11-3; RA-142) 15 s, never 20 s. `busy` ends only on the port's typed outcome, and the deadline arrives as `network`; no page timer exists;
  - a 200 without `user.id` installs nothing.
- **`exchangeGoogle` has no side effects.** It requires both tokens. (R2, RA-144) A malformed 200 (no token, no refresh, or an id that is not 24 hex) installs nothing and maps to `server`.
- **Native codes as literals owned by `authErrors.ts`; IN_PROGRESS silent.** A guard checks the global mock (`jest.setup.js:30-37`). (R2, architect G4 P11-7) The `generic` key maps `unknown` plus DEVELOPER_ERROR.
- **`rateLimited` carries `retryAfterSec`,** clamped to 1–15 (P11-G A, DEC-195).
  - (R2b, RA-160) The orchestrator's ruling on F-WAIT (§12) supersedes this. The recommendation is B:
    - The unit is seconds.
    - The server's wait is carried unclamped up to 900 s, the auth limiter's 15-minute window (`backend/app/middleware/rateLimiter.js:23-29` at J1).
    - A missing or garbage value gives no number and a 60 s hold.
    - The copy shows whole minutes, rounded up, at least 1.
    - While the wait runs, the Well keeps the hint in the button's place, so a press makes 0 Google calls.
    - Pin: the authErrors table (Retry-After 900 gives 900; 30 gives 30; garbage gives none) and signInModel (a press inside the wait makes 0 Google calls).
- (R2, compliance P11-C8) **A pin: `GoogleSignin.configure` (`auth.ts:85`, at G) carries only `webClientId`.** No `scopes`, `offlineAccess` or `forceCodeForRefreshToken`.
- (R2) **The adapter sends `ageAttestation` and `termsVersion` only when their switches are on.** Both are off until M4, by item 69.
  - (R2b, items 80 and 83; RA-154, REG-P11-R2-1 (a)) While `AGE_ATTESTATION_RECORDING` is on, the exchange also carries `ageConsent:{version, language, hash}` with `ageAttestation`, taken from the in-memory attestation (P1 §4). It never carries the month, the year or a client time.
  - (R2b, item 83; DEC-194 item 87) **The hash.**
    - It is SHA-256, in lowercase hex, over the UTF-8 bytes of the NFC forms of `age.notice`, `age.controller` (bound constants resolved) and `age.consent.label`, in that order, joined by U+000A, from the catalog of the rendered language.
    - It is computed at build time into `AGE_CONSENT_TEXT_HASHES`, never at run time.
    - `shadow.ageConsentHash` recomputes it from the catalogs and fails on any drift, so a text change without a version bump cannot merge.
- (R2b, RA-157) **The adapter refuses before the Google step without a pass.** If the shell's `age` is not `passed`, `start()` returns a silent typed no-op: 0 `GoogleSignin.signIn` calls, 0 requests. The adapter raises `SIGN_IN_PENDING(on)` before the Google step and `(off)` at its typed outcome (P1 §4).
- (R2, RA-120) **The echo-and-refuse rule, client half.** If the exchange sent `termsVersion` v (or `ageAttestation`), a 200 must echo `terms:{version:v}` (or `ageAttestation:{over16:true}`). Otherwise the client installs nothing, makes 0 Keychain writes, and the outcome is `server`. Pin: `shadow.signInAttestation`, with these cases (only bindings may adapt):
  - unticked;
  - no pass;
  - what the exchange carries;
  - a missing echo.
  - (R2b, RA-154) If it sent `ageConsent`, the 200 must echo `ageConsent:{version, language, hash}` equal by strict comparison, or the same refusal applies. The "switches on" cases cover it.
  - (R2b, resilience false-green trap) Both directions are pinned. With the switches off, a 200 without any echo installs normally. An echo required unconditionally would refuse every sign-in before M4.
- (R2, RA-145) The unticked-box pin is QA-176 (proposed).
- **(R2b, RA-155) Refusals are read by their code.** On 409 and 422 only, the client reads the body's `code` first:
  - `terms_version_mismatch`, `age_consent_mismatch` and `recording_off` give the kind `termsOutdated`;
  - `attestation_required` gives `attestationRequired`;
  - `no_email`, or a 422 without a code (a v1 server), gives `noEmail`;
  - a 409 without a code gives `unknown`.
  - Pin: `shadow.authRefusalCodes`.
- **(R2b, RA-155) One version on both sides.** `shadow.termsVersionParity` keeps `TERMS_VERSION`, `AGE_CONSENT_VERSION` and `AGE_CONSENT_TEXT_HASHES` equal between `mobile/KokonadaHealth/src/legal/terms.ts` and `backend/app/config/terms.js` at every commit.
- **v1's `signInWithGoogle` keeps its behaviour.**
- **Review:** J3, J11, J2. (R2b) `src/legal/terms.ts` adds J18; the parity pin reads a J4 file.

**LG-B1-1, backend.** Files:
- `backend/app/controllers/authController.js`;
- `backend/app/models/User.js`;
- (new) `backend/app/config/terms.js`;
- `backend/app/services/privacy/userDataExport.js`;
- `backend/tests/auth.controller.test.js`, `backend/tests/shadow.auth.test.js`;
- (R2b, RA-161) (new) `backend/tests/shadow.ssoAttestation.test.js`;
- `docs/PRIVACY_DECLARATIONS.md`.

**Changes:**
- **`handleSso` (`:46-105`):**
  - (R2, RA-120) **Server half of echo-and-refuse:**
    - A non-null `termsVersion` that differs from `TERMS_VERSION`, or a `termsVersion` while `TERMS_VERSION` is null, gets 409 `terms_version_mismatch`, and nothing is created or updated.
    - An equal one records `termsAcceptance{version, at}`, with `at` from the server's clock, and echoes `terms:{version}`.
    - `ageAttestation:{over16:true}` is recorded as `ageAttestation{over16:true, at}` and echoed only while the server's `AGE_ATTESTATION_RECORDING` (`config/terms.js`) is on. If it arrives while that is off, the answer is 409.
    - Both switches flip with the approved copy in the M4 PR (item 69).
    - (R2b, RA-155) The 409 for an attestation while recording is off carries `code:'recording_off'`.
  - (R2b, items 80 and 83; DEC-194 items 86, 87 and 90; RA-154, REG-P11-R2-1) **The full age-consent record.**
    - `config/terms.js` holds `AGE_CONSENT_VERSION` (null until M4) and `AGE_CONSENT_TEXT_HASHES` beside `TERMS_VERSION`. The M4 PR flips all of them with the approved copy.
    - While recording is on, an `ageAttestation` must come with `ageConsent:{version, language, hash}`. Any of these gets 409 `age_consent_mismatch`, and nothing is created or updated:
      - a version that differs from `AGE_CONSENT_VERSION`;
      - a language outside `en` and `he`;
      - a hash that is not the approved text's hash for that version and language (DEC-194 item 87).
    - An `ageConsent` while recording is off gets 409 `recording_off`.
    - An accepted one is written as `ageConsent{purpose:'age_check', version, language, textHash, at}`. The server sets `purpose`, and `at` comes from the server's clock. It is written only when the account holds none:
      - in the `User.create` document that creates the account (DEC-194 item 86);
      - or, for an existing account without one, in the same single `save` as that sign-in's other accepted paths, at its first valid sign-in after recording is on (DEC-194 item 90).
    - An existing record is never overwritten. A later sign-in's consent is checked the same way and echoed.
    - The response echoes `ageConsent:{version, language, hash}`.
  - **Recorded at creation and at each sign-in that carries them.** The month and the year are never accepted. (R2b, DEC-194 items 86 and 90) That holds for `termsAcceptance` and `ageAttestation`. `ageConsent` is written once, as above.
  - (R2b, RA-156) **Refuse first, write once.** Every refusal (the existing 422 for no email, both 409s, and the 422 below) runs after the lookup (`:52` at J1) and before any write.
    - For a new account, the accepted paths go inside the `User.create` document itself (`:62-68`), not into a later `save`.
    - For a returning account, the accepted paths and a new push token go in one `save` (`:71-78`). The accepted paths are `termsAcceptance` and `ageAttestation`, plus `ageConsent` under DEC-194 item 90.
    - The Identity upsert (`:82-86`) runs only after that.
    - A refusal leaves no User, no push token, no Identity and no moved `lastLoginAt`.
  - (R2b, RA-155) The existing 422 for no email (`:57-61`) gains `code:'no_email'`; its message is unchanged.
- (R2, RA-120) **Required for new accounts at the cutover.** `config/terms.js` holds `REQUIRE_SIGNUP_ATTESTATION` (false). The cutover PR flips it, when v1 sign-in retires. While it is true, a new account without both fields gets 422 and nothing is created.
  - (R2b, RA-154, RA-155) "Both fields" means `termsVersion` and `ageAttestation`, plus `ageConsent` while `AGE_CONSENT_VERSION` is non-null. The 422 carries `code:'attestation_required'`.
- (R2b, RA-155) **A server bump of `TERMS_VERSION` or `AGE_CONSENT_VERSION` waits until a forced-update path exists** (P1-G is not drawn; DEC-195's TASKS row). Accepting a previous version for a named window would accept consent to older text, so it is an owner (c) question.
- **`User.js`** gains both paths (T4). `avatarUrl` (`:18`) stays until BE-277's (b) purge before publication (item 44). `publicUser` (`:38`) keeps it until the cutover.
  - (R2b, DEC-194 items 86 and 90) Three paths, each `default: null`:
    - `termsAcceptance{version: String, at: Date}`;
    - `ageAttestation{over16: Boolean, at: Date}`;
    - `ageConsent{purpose: enum ['age_check'], version: String, language: enum ['en','he'], textHash: String matching ^[a-f0-9]{64}$, at: Date}`, written once.
    - None is encrypted, so no T7 shape arises.
  - (R2b, DEC-194 item 86; REG-P11-R2-1 (g)) Account deletion erases them with the User document (`authController.js:225`, `User.deleteOne`). The G7 file asserts this on the raw collection.
- **The export** (`userDataExport.js:56`) adds both fields. (R2b, RA-154) `_publicProfile` (`:52-64` at J1) adds `termsAcceptance`, `ageAttestation` and `ageConsent`.
- **The declarations** (`PRIVACY_DECLARATIONS.md:50`, BE-278) change under (c). (R2b, item 80) They add the age consent record: its fields, its purpose, that it is kept with the account and erased with it.

**(R2, RA-120) The G7 backend contract test** (`backend/tests/auth.controller.test.js`, on a real mongod):
- (R2b, RA-161, S0) **It moves to its own file, `backend/tests/shadow.ssoAttestation.test.js`.**
  - `auth.controller.test.js` replaces User and Identity with fakes whose `create` stores any field (`:25-81`, per the resilience text). A path missing from the schema would pass there, then be dropped silently in production by strict mode.
  - The new file runs on `MongoMemoryServer.create()` (`mongodb-memory-server` ^11.2.0, `backend/package.json:50` at J1), with the real User and Identity models and only the provider SDK mocked.
  - Every persistence assertion is read through the driver's raw collection, as whole documents and counts for User and Identity.
  - No case below may sit on the model fakes.
- equal version: persists `{version, at}` with a server timestamp, and echoes it;
- mismatch, or version while null: 409, no document written;
- attestation while recording is on: persists `{over16:true, at}` and echoes it;
- attestation while off: 409;
- month or year fields in the body: ignored and never stored;
- `REQUIRE_SIGNUP_ATTESTATION` true: a new account without either field gets 422; a returning account is unaffected;
- all switches at their defaults: v1's body behaves exactly as today.
- (R2b, RA-154; DEC-194 item 86) recording on, a new account with the matching `ageConsent`: the raw User document holds `ageConsent{purpose:'age_check', version, language, textHash, at}` with a server timestamp, written in the creating document, and it is echoed;
- (R2b, DEC-194 item 90) recording on, an existing account with no `ageConsent` signs in with a valid one: the record is written in that sign-in's single save. A second valid sign-in leaves it byte-for-byte unchanged and still echoes the sent one;
- (R2b, DEC-194 items 86 and 90) an account that already holds an `ageConsent` signs in with a valid one: the stored record is byte-for-byte unchanged, and the sent one is echoed;
- (R2b, RA-154; DEC-194 item 87) a wrong version, a wrong language or a hash that is not the approved one: 409 `age_consent_mismatch`, no document written. An `ageConsent` while recording is off: 409 `recording_off`;
- (R2b, RA-156) for each refusal, for a new and a returning account: 0 new Users, an unchanged returning User document (including `pushTokens`), and 0 Identity writes (no upsert, no moved `lastLoginAt`);
- (R2b, RA-155) each refusal carries its `code`;
- (R2b, REG-P11-R2-1 (g)) after account deletion, no User document holds the three paths;
- (R2b) a schema-drop control: a planted undeclared path is absent from the raw document, proving the file sees strict mode.

**Review and owner classes:**
- T4: regulatory-researcher, architect, security-auditor and owner (c).
- Paths: J3, J4, J13, J5, J2, J12 and J18.
- The Data safety update needs (c).
- (R2) BE-256 is amended, or a new row is filed: POST `/signup` and `/login` (`routes/auth.js:15-16`) bypass both fields.
- (R2b) T8: the new error codes and the `ageConsent` field are a wire-contract addition (architect). DEC-194 items 86, 87 and 90 fix the storage shape, the hash check and the write rule. The owner's (c) on this PR approves the code that implements them.

**Pinned:** `routes/auth.js:11`; the 422 at `:57-61`; the pair at `:90-97`; no `deviceToken` (CMP-115).

## 3. Where each field comes from

| Field | Source |
|---|---|
| Mark, wordmark | BrandMark, `brand.wordmark` |
| Tagline | R `heldCopy`, collapsible |
| First layer | R `heldCopy`, required, above the button. (R2) Its parts are in §6 |
| (R2, item 70) Parental line | R `heldCopy` `signIn.parental`, for everyone, required, between the first layer and the terms row. Budget EN ≤ 90, HE ≤ 100. (R2b, REG-P11-R2-3) It names 18, never 16. It states a condition, never a representation the person makes, and never implies that Kokonada checks for a parent's consent. It is never joined to the terms box |
| Terms box | the F10 Checkbox, labelled `signIn.terms.label` (R). Page memory, cleared on unmount, never pre-ticked. (R2b, DEC-194 item 88) The reader opens over the mounted page, so reading the terms keeps the tick |
| (R2, architect G4 P11-5) Terms link | `TERMS_OF_USE_URL`, `_LABEL`, `_HINT` and `_OPEN_FAILED`, added to `legalLinks.ts` by the held branch (J18, (c)), with Hebrew twins; a reserved place until then. (R2b, DEC-194 items 88 and 89) It opens `P1.legalDoc{doc:'terms'}` inside the app, never `openURL`. `TERMS_OF_USE_URL` is shown inside the reader as text. `_HINT` and `_OPEN_FAILED` are not needed |
| Google button | the official image. (R2, compliance P11-C2) Every settled frame is at opacity 1 and native scale, with no dimmed resting state (FY-1 A, DEC-195) |
| Apple | iOS only |
| Busy | the port's latch; ProgressText after 400 ms; it ends only on the outcome |
| Error | a typed outcome mapped to a key; nothing reads `message` |
| Privacy link | `PRIVACY_POLICY_*`, `openURL` only. (R2, item 73) Hebrew twins. (R2, compliance P11-C3) The held branch changes `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together (DEC-186, J18, (c)); `legalLinks.test.ts` pins the two equal; the same address goes in the Play Console and on the OAuth consent screen. (R2b, DEC-194 items 88 and 89) On this page it opens `P1.legalDoc{doc:'privacy'}` inside the app, not `openURL`. The hosted address is still the one the store and the OAuth consent screen name |
| Contact | `legal.privacyContact`, bare (P1 §3). (R2b, item 81) Opening it puts the app in the background and resets the pass (P1 §7 G5 questions) |
| Reason notice | none |
| (R2b, RA-160) Rate-limit wait | the port's typed `rateLimited` with the server's wait; whole minutes, rounded up; the Well holds the hint until the wait ends on a monotonic clock |

## 4. State matrix
- terms unticked: the hint holds the button's place;
- ticked: the button crossfades in (≤ 1 per 400 ms), and every settled frame is at full opacity;
- untick after tick;
- idle, busy, cancelled;
- errors: network (including the deadline), playServices, noEmail, rateLimited, server, rejected, unknown or generic;
  - (R2b, RA-155) termsOutdated and attestationRequired;
  - (R2b, RA-160) rateLimited with the true wait, and a press inside it ignored;
- (R2, RA-141) success without the echo (or with a different one): installs nothing and shows `signIn.error.server`;
- (R2, RA-144) a malformed 200: the same;
- success;
- the privacy and terms links open, or fail to open;
  - (R2b, DEC-194 items 88 and 89) They open in the reader as bundled text, offline too, and cannot fail. Back from the reader returns to sign-in with the tick and the pass intact. Only the contact row keeps an open-failed state;
- the slots at their budget.
- Both faces, font 2.0, LTR (X-LTR) and RTL, reduced motion, battery saver, 320 dp, and 600 dp or more.
- (R2, RA-144) A process death in the chooser lands on the age route, unasked (P1 invariant 14).
- (R2b, item 81, RA-159) Back, or the app going to the background outside an in-flight Google step, then a return: P1's age route, unasked, never sign-in.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none.
- **Consent:** none at sign-in. Sign-in is kept apart from consent (REG-035), and the terms tick is acceptance of the terms. (R2b, item 80) The age consent is P1's screen; P11 only carries its record in the exchange.
- **Providers:** Google Sign-In; Apple as an iOS slot. (R2b, DEC-194 item 89) The reader adds none: it makes no request (P1 §7).
- (R2, compliance P11-C4) **The legacy Google Sign-In API is deprecated.** A TASKS row and a decision come before the cutover, with an explicit `play-services-auth` version pin.
  - (R2b, compliance R2-3) This is LA's lane. At J1 neither a row nor a pin exists. The row it needs is a new MB- row, with the next free ID from the `TASKS.md` header, filed by the scribe:
    - "Google Sign-In: the Credential Manager migration decision and an explicit `play-services-auth` version pin in the root Gradle ext the Google Sign-In package reads (LA verifies the property name)";
    - where: `mobile/KokonadaHealth/android/build.gradle`, `mobile/KokonadaHealth/package.json`;
    - review: J7 (security-auditor), and J6 if a native file changes (security-auditor, compliance-auditor);
    - done when: the decision is recorded and the pin is in the tree, before the cutover;
    - src: compliance G1 round 2, R2-3.
- **No deep link, exported activity, token in a URL or file export.**
- **G9:** the security-auditor runs on P11.
- **ADRs:** not applicable.
- **New components:** none page-specific. The F10 Checkbox is new; LB owes `checkbox.*`. (R2b, DEC-194 item 88) The F10 `LegalReader` is P1's (P1 §7).
- (R2b, DEC-194 items 88 and 89) **G5 questions:** as in P1 §7. For this page, two weigh most: whether the in-app copies satisfy Google's sign-in and OAuth link duties, and whether the contact row's reset on `signIn` is acceptable.

## 6. Copy
- **N:**
  - `brand.wordmark`;
  - `signIn.google.a11y`;
  - `signIn.busy`;
  - `signIn.error.*` (rateLimited with `retryAfterSec`, clamped 1–15);
    - (R2b, RA-160) on F-WAIT B: rateLimited takes whole `minutes` (ICU plural), or no number;
    - (R2b, RA-155) `signIn.error.termsOutdated` and `signIn.error.attestationRequired`, proposed N with a neutral intent (this version of the app cannot sign in; update it), G1 confirms the class;
  - the terms hint (G1 classifies it);
  - (R2, regulatory P11-9) `signIn.terms.openFailed`. (R2b, DEC-194 item 89) Retired: the terms cannot fail to open.
- **R (held branch):**
  - `signIn.tagline`, a voice role under the U+05F4 guard (R2, compliance P11-C5).
  - `signIn.notice.firstLayer.*`:
    - (R2, regulatory P11-4, REG-217) `who`: "Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧", plus what Kokonada keeps ("keeps", not "shares"): the Google name, the email address and the Google account ID, and why;
      - (R2b, REG-P11-R2-2, item 80) once recording is on, a truth-gated clause also names the terms version accepted and the age check's yes-or-no with its consent record. The clause is approved with the switches (item 69); the regulatory-researcher's proposal is the starting text.
    - (R2, regulatory P11-5) `use`: the recipients line (hosting, the database in Sydney with no backup, error reports, email) plus the shared AI constant `legal.aiDisclosure.short`, bound and never re-typed. The health clause stays optional and truth-gated on BE-264 (item 37). Budget EN ≤ 310, HE ≤ 340; the first layer totals about 730 EN and 800 HE, and the designer re-cuts it;
      - (R2b, P11-Q5; DEC-194 Round 13's checked fact) the hosting is named in the US: the production backend runs on Railway in region `sfo` (US West).
    - (R2, regulatory P11-6) `choice`: "Signing in is your choice and no law requires it". No "at any time";
    - the rights of access and correction, and the GDPR set, at EU grade.
  - (R2, item 70) `signIn.parental`.
  - `signIn.terms.label`.
  - (R2b, DEC-194 items 88 and 89) the bundled terms of use and privacy policy (`src/legal/documents/**`), shared with P1, P9 and P14.
- **Bound:** `PRIVACY_POLICY_*` and `TERMS_OF_USE_*`, with Hebrew twins, and `legal.privacyContact`.
- **Removed:** `signIn.notice.age`; every `age.*` key (P1's); (R2) `idle.reason`; (R2b, DEC-194 item 89) `signIn.terms.openFailed`.
- (R2, item 77) **v1 keeps its own AI line until the cutover.** The shared constant enters with the held branch.
- (R2b, compliance R2-6 and R2-7) **Carried to the first Play upload and P13:** the ⟦controller⟧ in `who` matches the Play developer account name (item 29), and the store's target-audience answers are consistent with the 16+ gate and `signIn.parental`.

## 7. Back
Back exits the app. In the chooser, back is a cancel.
- (R2b, item 81, RA-159) Back on `signIn` first dispatches P1's `PRE_SIGNIN_EXIT{cause:'back'}`, so the pass is gone. Back in the chooser is a cancel and not an exit: P1 §4's deferral holds while the Google step is in flight.
- (R2b, DEC-194 item 88) Back in the reader pops it back to sign-in and is not an exit.

## 8. Cannot be drawn
As round 1. (R2) Also: no tint on the Google image at any settled frame. (R2b, RA-160) Also: a promised wait shorter than the server's. (R2b, DEC-194 items 88 and 89) Also: the real terms and policy text, until the held branch.

## 9. Socket events and routes
- **Consumed:** POST `/api/auth/google`, through SignInPort only.
- **Not consumed:** `/signup` and `/login`.
- **P11 emits nothing.**
- (R2b, RA-155, T8) POST `/api/auth/google` gains the response `code`s `no_email`, `terms_version_mismatch`, `age_consent_mismatch`, `recording_off` and `attestation_required`, and the request field `ageConsent`. All are additive.

## 10. Evidence the charter requires
- idle on 28 and 34, and (R2, compliance P11-C6) on API 36 with 3-button and gesture navigation;
- unticked, and ticked on 36. (R2, compliance P11-C2) The settled ticked frame is pixel-equal to the asset;
- busy;
- every error kind; (R2b, RA-155) including termsOutdated and attestationRequired;
- (R2, RA-141 and RA-144) the missing-echo case and the malformed case;
- the open failures; (R2b, DEC-194 item 89) the contact row's only;
- (R2b, DEC-194 item 88) ticked, the terms reader open with the sample document, then back: the ticked frame pixel-equal to before;
- the slots at their budget at 2.0, including `signIn.parental`;
- 320 dp and a large screen;
- image bounds at 2.0 equal to those at 1.0;
- RTL pixel equality.
- **Jest:**
  - `shadow.signInAttestation` (RA-120, QA-176); (R2b, RA-154, RA-157) with the "switches on", "switches off" and "no pass" cases;
  - (R2b, RA-155) `shadow.authRefusalCodes` and `shadow.termsVersionParity`;
  - (R2b, item 83; DEC-194 item 87) `shadow.ageConsentHash`;
  - (R2b, RA-160) the authErrors wait table and the signInModel press-inside-the-wait case;
  - (R2b, DEC-194 item 88) the privacy and terms links call `openLegalDoc` and never `openURL`;
  - the `configure` pin;
  - the voice-role guard;
  - the exact-string pin on the contact `openURL`.
- **(R2b, RA-161) Backend:** `backend/tests/shadow.ssoAttestation.test.js` on MongoMemoryServer with raw reads (§2). NOT VERIFIED until it runs.
- **G11P:** a release sign-in, a silent cancel, the Play services dialog, and the chooser after an involuntary end. (R2b, item 82) The age box is ticked on the way; before M4 nothing is recorded server-side.
- **At the cutover:**
  - the local evidence backend with the backend half of RA-120, and the stored fields quoted by kind, never by value. (R2b, RA-154; DEC-194 items 86 and 90) Including the age consent record: written once, both for a new account and for an existing one;
  - (R2b, RA-159) back on sign-in, then a relaunch in the same process: P1's age route (P1 §12 case 2);
  - (R2b, DEC-194 items 88 and 89) P1 §12 case 6.

## 11. HALTs
CMP-026, CMP-081, CMP-099. (R2b, compliance R2-2) The binding list is P11's entry in `docs/design-v2/pages/B1/gates.json` (P1 §0.7).

## 12. Forks
(R2) Ruled by DEC-195: P11-A (the English image), P11-B and P11-C as built, P11-G A, P11-H / FY-1 A.
- **The owner's:** P11-E (the exchange body, T4, (c)) and the recording switches (item 69).
- O-6: closed by item 69 for the switch. The terms text and the version value come at M4.
- (R2b) Item 80 rules the record's content. The owner has ruled the rest:
  - DEC-194 item 86: F-AC1 B;
  - DEC-194 item 87: F-AC2 B;
  - DEC-194 item 88: the in-app reader;
  - DEC-194 item 89: F-READ A (P1 §14);
  - DEC-194 item 90: the record for existing accounts.
  - The tables below stand as the record of the options.

**(R2b) F-AC1, where the age consent record lives (item 80; RA-154, RA-156, REG-P11-R2-1). Ruled: B (DEC-194 item 86), a User subdocument written once and erased with the account. For an existing account without a record, DEC-194 item 90 sets the one write at its first valid sign-in after recording is on.**

| | A. `ConsentRecord` with a new purpose `age_check` | B. A `User` subdocument `ageConsent`, beside `termsAcceptance` and `ageAttestation` | C. A `User` array, appended when the version, language or hash changes |
|---|---|---|---|
| Impact | Append-only history, as the health consent has | One write with the account (RA-156 by construction) | History inside the account document |
| Blast radius | `backend/app/models/ConsentRecord.js:16-19` enum widened (J4, J13, and the J12 files around it); a `textHash` field and a string version beside the Number `consentVersion`; every `latestFor` reader re-checked (`services/privacy/consentState.js:39`, `consent.js:98,250,274`, `sessionHealthSweep.js:39`, `sessionHealthErasure.js:64`; all filter by purpose at J1); `erasure.js:99` and the export already cover the collection | `User.js` (J4, J13), `authController.js` (J3), `userDataExport.js` `_publicProfile` (J5); erased by `User.deleteOne` (`authController.js:225`) | As B, plus array bounds and an append rule |
| Tech debt | Two semantics in one collection (withdrawal rows exist only for health; item 84 keeps no age withdrawal) | None beyond the write-once rule (DEC-194 item 90 covers accounts created before recording) | Grows by versions times languages |
| Reversibility | Hard: rows in a shared consent ledger | Easy: additive nullable paths | Moderate |
| Failure modes | Two writes: the account without its record unless a transaction wraps both (tests then need a replica set); an unfiltered future reader would mix purposes | A later version's consent is checked and echoed but not stored | Unbounded growth if the append rule is wrong |

**(R2b) F-AC2, whether the server trusts the client's hash (item 83; cross-package contract). Ruled: B (DEC-194 item 87).**

| | A. Store what the client sends, checking only its form | B. The server holds the approved hash per version and language and refuses any other (409 `age_consent_mismatch`) |
|---|---|---|
| Impact | The record names whatever text a client claims | The record proves the approved text was the one shown, for the version and language |
| Blast radius | `authController.js`, `User.js` | Adds `AGE_CONSENT_TEXT_HASHES` to `config/terms.js` and `src/legal/terms.ts`, under `shadow.termsVersionParity` |
| Tech debt | None | One more constant set the M4 PR flips |
| Reversibility | Full | Full |
| Failure modes | A modified or stale client records a hash for no approved text | A catalog edit without a version bump refuses sign-in, which `shadow.ageConsentHash` catches before merge |

**(R2b) F-WAIT, the rate-limit wait (RA-160; it reopens DEC-195 P11-G A and FY-3, a non-legal row; the orchestrator's under DEC-142).**

| | A. As ruled: `retryAfterSec` clamped to 1–15 | B. Unclamped up to 900 s, shown in whole minutes rounded up, the Well holding the hint until the wait ends | C. No number: "try again later", the Well holding the hint until the wait ends |
|---|---|---|---|
| Impact | Shows a wait up to 885 s shorter than the server's; each retry opens Google's chooser, then meets another 429 | True and specific; no Google call during a certain 429 | True; less specific |
| Blast radius | None | `authErrors.ts`, `serverWait.ts`, `signInModel.ts`, one ICU key | As B, without the ICU parameter |
| Tech debt | A false promise in copy | None | None |
| Reversibility | Full | Full | Full |
| Failure modes | The person is told to wait 15 s and then refused | A garbage header: no number and a 60 s hold (a new DEC-087 value) | The same garbage handling |

Recommendation: B. The auth limiter's window is 15 minutes (`backend/app/middleware/rateLimiter.js:24`), so only an unclamped wait is true. Holding the hint also spares the person a chooser that cannot succeed.
=== END P11 charter ===

## Covering note: what changed since the J1b re-issue

**Sources.** I checked DEC-194 items 89–90 in Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md Round 15. The text matches what you relayed. Both Input SHA lines quote J1b, and the G0 inputs cite Round 15.

**Item 89, F-READ A:**
- **P1 §14:** F-READ is marked as ruled, with its table kept as the record.
- **P1 §0.8:** F-READ moves out of the list of rulings still owed, into a new bullet for items 89–90. That bullet says they are ruled but not yet in DEC-194, so a batch PR or a gate verdict that presumes them waits until they land.
- **The reader is now bundled, offline text** throughout P1 (§0.2, §1, §2, §3, §6, §7, §8, §10, §11, §12) and P11 (§1, §3, §4, §5, §10).
- **Cutover run 6** adds airplane mode.
- **G5 question:** the stale-copy question now notes that the owner accepted the trade-off in item 89. It asks only about the notice duty when the policy changes.
- **`signIn.terms.openFailed` is retired.**

**Item 90:**
- **P11 LG-B1-1:** an account without a record gets one at its first valid sign-in after recording is on. It is written in that sign-in's single save (RA-156 still holds), and an existing record is never overwritten.
- **User.js, the G7 list and the cutover evidence** are updated to match. The G7 list has a new existing-account case that also checks a second sign-in.
- **Removed:** the "open for G5" interim and the tech-debt note in the F-AC1 table.
- **P1 §7 and §15** describe both write points.

**Unchanged.** F-EXIT and F-WAIT still wait for the orchestrator. P12's and P10's charters need no change. The stray end marker from my last text is gone.

AUTHORED @ 2b1d03a38241f0661d345424c56872dbaf0b46e0