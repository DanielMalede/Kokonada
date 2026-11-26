# P1 charter: Shell and system states, with the pre-sign-in age step (B1, G0)

Input SHA (Y): `ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3`, branch `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Every line reference is at Y unless marked otherwise. "(Y)" marks a change against the 2026-11-24 revision. "(planned)" marks a path that does not exist at Y.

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
  - the v1 views `src/legal/PrivacyPolicyLink.tsx` and `src/auth/GoogleSignInButton.tsx`.
- **Only P1 imports `@react-navigation/*`.**
- **The composition root `mobile/KokonadaHealth/src/app/**` is a navigation file.** It is unreachable from `index.js` until the cutover. It adapts the singletons to the ports. Adapters live in `src/app/adapters/**`.
- **The ban is checked on the madge closure** of each page entry.

### 0.2 Lab-only
- **No B1 page PR touches `App.tsx`, `index.js` or `src/navigation/**`.**
- **Where lab files live.** Page lab files live in `mobile/KokonadaHealth/src/design/lab/pages/<P>/` (X1-B), and LE registers them once in `src/design/lab/sceneGroups/pages.ts` (planned). The existing guard fails any import edge into the lab (`scripts/lab/importGraph.mjs:95,167-175`). A static test pins "no `lab/` directory under `src/pages`".
- **(Y, P0) F-4 must widen before any B1 lab capture.**
  - Today the lab may reach only lab files, `src/design/v2/**`, `wheelGeometry.ts`, `laneCommit.ts`, `src/design/v2FaceSources.ts` and the five font files. Its only packages are react, react-native, reanimated and Skia (`importGraph.mjs:104-126`). `labExclusion.test.ts:106-108` plants `src/legal/legalCopy.ts` as a violation.
  - B1 needs these added, each one pinned and each class with a planted control: `src/pages/**`, the copy catalogs, `src/legal/legalLinks.ts`, `src/auth/authErrors.ts`, `src/app/ports/*.ts`, and for P1 `@react-navigation/*` and `react-native-screens`.
  - The lab never reaches `src/health/config.ts`, the Spotify module, or a health, Bluetooth or auth package.
- **What the lab cannot capture (RA-14):**
  - deep links, the native splash and its handoff, process death, real ports;
  - an LTR column. (Y) The lab forces RTL at `DesignLabActivity.kt:36-37`, and `LabRoot.tsx:289-291` refuses a shot that is not RTL, until RA-48 lands.
  - `gates.json` lists each of these by id as owed at the cutover's G11e on the real activity.

### 0.3 Copy and slots
- **Every string goes through the copy port** (D2-A). (Y) The copy port is not built at Y (`src/design/lab/scenes/HeroScene.tsx:7-9`).
- **N** (neutral) copy ships in the batch.
- **R** (regulated) copy goes to the held branch (F3-B), which merges with the cutover PR (DEC-192 ruling 15). R covers: T11, CMP-086, REG-070, REG-075, legal text, and every slot with a legal duty (OPS-522).
- **`ReservedSlot` has two kinds:**
  - `heldCopy`: the held branch fills it.
  - `reservedPlace`: space kept for a later ruling. It renders empty in app builds, and only lab builds show the non-final marker.
- **(Y) A page enters navigation only when every regulated slot it renders shows the final approved text** (DEC-192 rulings 9 and 12). An empty place, a neutral stand-in and a marked preview all count as not approved. A cutover check fails on any slot without approved text.
- **No new legal text enters a batch PR.**
- **RTL evidence** is forced RTL plus the pseudo-locale. Hebrew joins with the held branch.

### 0.4 Always
- No spinner (R5), no disabled state (R9), never red (R4).
- No tint from an inferred state (REG-057). Colour never carries a state alone (QA-022).
- Targets of at least 48 dp (QA-028). Reflow at font 2.0 (QA-013).
- Reduced motion shows the designed still, plus crossfades of 150 ms or less (QA-010). Battery saver uses the low tier (QA-011).
- No analytics (DEC-030). No log line carries a payload, an id, a token, free text or an age input (T1).
- Before sign-in nothing is persisted and nothing is sent, except what the sign-in exchange itself carries.

### 0.5 COMMON SHARED BASE (Y: written out, and extended)
- `design-tokens/base.tokens.json`
- `design-tokens/direction.abyss.tokens.json`
- `mobile/KokonadaHealth/src/design/v2/tokens/tokens.generated.ts`
- `mobile/KokonadaHealth/src/design/v2/tokens/tokens.extensions.generated.ts` (Y)
- `mobile/KokonadaHealth/src/design/v2/tokens/tokens.statics.generated.ts` (Y)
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
- (planned) `mobile/KokonadaHealth/src/app/adapters/signInAdapter.ts` (Y)
- (planned) `mobile/KokonadaHealth/src/app/adapters/onboardingAdapter.ts` (Y)
- `mobile/KokonadaHealth/package.json`
- `mobile/KokonadaHealth/package-lock.json`
- `mobile/KokonadaHealth/babel.config.js` (Y: the madge closure resolves through its aliases)
- `mobile/KokonadaHealth/index.lab.js` (Y: the lab harness the captures run in)
- `mobile/KokonadaHealth/src/design/lab/LabRoot.tsx` (Y)
- `mobile/KokonadaHealth/android`

### 0.6 COPY BASE (P1, P10 and P11)
- (planned) `mobile/KokonadaHealth/src/design/v2/copy/CopyPort.ts`
- (planned) `mobile/KokonadaHealth/src/design/v2/copy/useCopy.ts`
- (planned) `mobile/KokonadaHealth/src/i18n/catalog.en.ts`
- (planned) `mobile/KokonadaHealth/src/i18n/catalog.he.ts`
- (Y, these exist at Y):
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

### 0.7 HALTs (DEC-192 ruling 6, refining DEC-097; Y: recorded at `docs/design-v2/DECISIONS.md:130`)
- **A lab-only batch passes G1 with its open HALTs listed per page in `docs/design-v2/pages/B1/gates.json`.** The list binds at the cutover: G1 refresh and G12F need each listed HALT closed before anyone but the owner receives a build.
- **Lines in `docs/design-v2/registry/INDEX.md`, at Y:** CMP-026 `:128`, CMP-081 `:183`, CMP-086 `:188`, CMP-099 `:201`, CMP-120 `:222`.
- **CMP-008 (`:110`) and CMP-021 still read HALT at Y.** They close on OPS-501, and neither sits on a B1 surface.

### 0.8 Rulings this batch presumes (T9)
- **Not recorded as DEC entries at Y**, so L0 must record them before a batch PR or a gate verdict presumes them (Y):
  - the owner's items 1–6 (the age step, Q1–Q6), which refine DEC-050 (OPEN at `DECISIONS.md:83`) and touch DEC-149 and DEC-066;
  - item 22 (the privacy contact);
  - item 28 (the controller line);
  - items 30–33 (terms of use; a separate checkbox; 16, with parental consent under 18; the version and time stored);
  - item 34 (Spotify dormant in policy v1);
  - item 38 (the AI line);
  - item 44 (delete stored picture links and push tokens before publication, under a (b) plan);
  - M1's DEC-065 (`:98`), DEC-066 for P10 (`:99`) and DEC-075 (`:108`);
  - the orchestrator's X-2 and X-3.
- **Already recorded:** DEC-192 rulings 6–17 and DEC-193.

## 1. Page

**ONE JOB, as the designer named it:** keep every person in the right place inside one quiet, uncoloured frame, and when the connection or the session fails, say so plainly and without blame. (Y) Since P1 now draws the age step, the designer re-states the ONE JOB at G0 if it no longer covers it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P1/ShellRoot.tsx`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P1`, with:
- `ShellRoot.tsx`;
- `navigation/`: `contract.ts`, `RootStack.tsx`, `MainTabs.tsx`, `screenOptions.ts`, `linking.ts`, `linkHold.ts`, `useScreenFocus.ts`, `useChromeRects.ts`, `ChromeHost.tsx`, `StripSlot.tsx`;
- `boot/`: `bootMachine.ts`, `useBoot.ts`, `BootFrame.tsx`, `teardownHold.ts`;
- (Y) `age/`: `AgePage.tsx`, `AgeBlockedPage.tsx`, `ageInput.ts`;
- `system/`: `SystemStateHost.tsx`, `connectionDisplay.ts`, `ingestNotice.ts`, `PageErrorBoundary.tsx`, `foregroundReturn.ts`, `monogram.ts`;
- `copy/keys.ts` and `__tests__/`;
- lab files under `mobile/KokonadaHealth/src/design/lab/pages/P1/`: `scenes.tsx`, `PlaceholderPage.tsx`, `FakeStrip.tsx`, `labRouteTable.ts`, `fakePorts.ts`, and (Y) `fakeAgePort.ts`.

The shell lane also writes the `src/app/**` files listed in §0.5 and `mobile/KokonadaHealth/src/app/__tests__/`. That directory holds a Q1 contract test per port, route-table completeness, the strip invariant, and "no lab path in the real route table's closure". `firstBoot.ts` purges the legacy MMKV key `koko.onboarding.seen` (`src/onboarding/onboardingStore.ts:16`) and the Keychain service `com.kokonadahealth.jwt` (`src/experience/profile/profileServices.ts:24`).

**SHARED BASE:** §0.5 and §0.6, plus:
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `Icon/Icon.tsx`, `Button/Button.tsx`, `IconButton/IconButton.tsx`;
  - `NavBar/NavBar.tsx`, `NavItem/NavItem.tsx`, `TopBar/TopBar.tsx`, `Avatar/Avatar.tsx`;
  - `ConnectionBanner/ConnectionBanner.tsx`, `InlineNotice/InlineNotice.tsx`, `StatusMark/StatusMark.tsx`, `ErrorState/ErrorState.tsx`;
  - `ProgressText/ProgressText.tsx`, `Heading/Heading.tsx`;
  - (Y) `TextField/TextField.tsx`, `LegalLinks/LegalLinks.tsx`, `Link/Link.tsx`, `ReservedSlot/ReservedSlot.tsx`.
- (Y, these exist at Y) the Well and its closure:
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`
  - `mobile/KokonadaHealth/src/design/v2/field/crossfade.ts`
- (Y) `mobile/KokonadaHealth/src/legal/legalLinks.ts`, read-only (J18), for the age route's privacy row.
- (planned, DT-10) the icon set under `design-tokens/icons/` and its generated renderer. G9 declares their file names.
- The strip component is injected through the ports, so no media component and no `ports/playback.ts` enters P1's closure.

## 2. CONTRACT paths
#309 is the baseline. Each delta is test-first and additive, and goes to main as its own small PR, never inside the batch PR. v1 call sites keep working.

**Baseline at Y (re-verified; Y):**
- **Tri-state refresh.** Only a 401 is `dead` (`src/auth/session.ts:74-95`), with a 15 s deadline (`:25-41`) and the server's wait parsed (`:43-59`).
- **AuthSession:**
  - the epoch (`src/auth/authSession.ts:66-72,128-133`);
  - the hold after `unavailable`: 2–60 s with equal jitter, the server's wait capped at 15 min (`:46-53,83-94,159-161`);
  - `bootstrap` never replaces a held session or a newer epoch (`:101-111`);
  - an access-only session that tries to refresh is dead (`:156-158`);
  - `ended` fires after the in-memory end (`:194-209`);
  - Keychain calls run in issue order (`session.ts:13-23`).
- **Boot.** The `/me` recovery keeps the session on anything but `dead`, and is guarded by the boot epoch (`src/prodBootstrap.ts:63-82`).
- **Socket:**
  - single-flight `reconnect()` (`src/net/socketClient.ts:127-141`);
  - a refused handshake drops the socket and sets `needsRefresh` (`:210-221`);
  - `reconnect_failed` and a server disconnect drop the socket (`:223-230,338-342`);
  - the storm cap keeps a live session down (`:305-331,369-377`, ruling B);
  - log codes only (`:71-77,413-414`).

**C1, delta (Y: reduced).** Files: `mobile/KokonadaHealth/src/auth/authSession.ts`, `mobile/KokonadaHealth/src/auth/session.ts`, `mobile/KokonadaHealth/src/net/apiClient.ts`, `mobile/KokonadaHealth/src/auth/__tests__/authSession.test.ts`, (new) `mobile/KokonadaHealth/src/auth/__tests__/session.test.ts`, `mobile/KokonadaHealth/src/net/__tests__/apiClient.test.ts`.
- (Y) **Withdrawn, because Y already has them:** the refresh timeout, Retry-After and the bootstrap guard (RA-6, RA-5 in part, RA-8).
- **`ended` carries the ended epoch.** `SessionEvent` has none at `authSession.ts:21-24`. Keep the order at `:194-209`.
- **One session record:** `{v:2, access, refresh, uid, age?}` as one Keychain item. Today the pair is stored as JSON at `session.ts:61-70`.
  - `setSession` validates it: non-empty tokens, and a uid matching `^[a-f0-9]{24}$`.
  - A rotation keeps `uid` and `age`. Today `rotate` saves the pair only (`authSession.ts:184-186`).
  - `getSessionUid()` reads the record's uid.
  - A stored pair without a uid reads as `v:1`.
- **`clear({onlyIfEpoch})`** (RA-3).
- (Y) **A read-only `refreshHold()`** returns the hold's end or null, so the connection port can carry `retryAfterMs`.
- **apiClient:**
  - A 401 whose refresh returned null while the session is still held returns `{ok:false, status:401, sessionKept:true}`. Today it is a bare 401 (`apiClient.ts:47-49`).
  - A 401 on a request retried with a just-rotated token ends the session as `dead`. Today it falls to `:57` (RA-19).
  - A per-request deadline of 15 s, with `setTimeout` plus `AbortController`. Today there is none (`:34-38`).
- **Review:** J3, J11, J13, J2.

**C2, delta.** Files: `mobile/KokonadaHealth/src/prodBootstrap.ts`, `mobile/KokonadaHealth/src/__tests__/prodBootstrap.test.ts`. It adds `startAppLocalFirst()` and `completeSignIn()`; v1's `startApp` (`:41-123`) and `onSignedIn` (`:127-156`) stay until the cutover.
- **Phase 1 is local only:** the secure store, then the session record with its generation guard, then the per-account flags, then `LOCAL_READ`.
- **Phase 2 is the network work, in v1's order:**
  1. /me, refreshing on a 401;
  2. confirm that /me's id equals the record's uid, or `SESSION_DEAD` fires before any socket, health or emit work (RA-1);
  3. the socket on the fresh token;
  4. the player, only if linked;
  5. the health lane;
  6. the medical sync.
- **A network error, a 5xx, a 429 or a timeout keeps the session,** and the shell retries Phase 2.
- **Cold persistence rehydrates locally under the record's uid.** Nothing leaves the device before Phase 2 confirms it.
- **One ignition per process** (RA-25, QA-169).
- **Tests:** every QA-098 case runs over both ignitions (`describe.each`). The local-first cases add: an offline cold start (main, 0 token mints, 0 Health Connect reads, the lane idle), /me answering 5xx, /me never settling, and a mismatched uid.
- (Y) **Note:** v1 starts nothing for a kept session without an identity (`:96-100`). v2 shows main with the banner instead.
- **Review:** J5, J2.

**C3.** Files: `mobile/KokonadaHealth/src/auth/currentUser.ts` and its tests.
- The identity is `getSessionUid()`.
- `getCurrentUserId()` (`:26-28`) keeps v1's profile semantics until the cutover.
- `completeSignIn` replaces any socket not opened under the new epoch.
- **Review:** J3, J11, J2.

**C4, delta.** Files: `mobile/KokonadaHealth/src/net/socketClient.ts`, `mobile/KokonadaHealth/src/net/__tests__/socketClient.test.ts`, and the shadow pins.
- **`connection_error`** is added to `open()` (`:143-159`, nine listeners today) and to `teardown()` (`:164-176`). It calls `onReadingRejected()` with no arguments. The listener-parity check counts every listener, with a planted dropped detach.
- (Y) **The refusal recovery.** A refused handshake already drops the socket and sets `needsRefresh` (`:217-220`), but nothing calls `reconnect()` until the next `ensureOpen()`. v2-b1 adds:
  - one shell-driven `reconnect()` per refusal;
  - the storm window counts refusals as well as `auth_expired` (today only `:312-316` counts);
  - after the cap, one /me probe through a new optional `onAuthStorm` dependency.
- **A `connect()` with no token means "not ready".** Today it calls `onLoggedOut` (`:108-113`), which clears the session (`src/experience/playback/playbackServices.ts:70`) (RA-7).
- **The socket records the epoch it was opened under,** and `replaceFor(epoch)` swaps out an older one.
- **`onConnectionChange` gains an optional cause** (`transport`, `refused` or `unavailable`). Today the status union has no cause (`:53`).
- **Review:** J3, J13, J2.

**C5, wiring.** File: `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts`.
- `onReadingRejected` goes to the ingest-notice store.
- The cause is passed through (`:77`).
- `onLoggedOut` fires only for a session that has really ended (`:70`).
- **Review:** J2.

**C6.** File: (new) `mobile/KokonadaHealth/src/state/warm/ingestNoticeStore.ts` and its test.
- A pure store, rate-limited on a monotonic clock.
- Registered in `APP_STORE_SINGLETONS` (`mobile/KokonadaHealth/src/testing/stores.ts`).
- **Review:** J13, J2.

**C9, teardown.** Files: `mobile/KokonadaHealth/src/experience/profile/sessionTeardown.ts`, `mobile/KokonadaHealth/src/experience/profile/profileServices.ts`, (new) `mobile/KokonadaHealth/src/experience/profile/__tests__/sessionTeardown.test.ts`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`.
- **A `signOutProvider` step** runs before the credential clear: `GoogleSignin.signOut`, plus `revokeAccess` for `accountDeleted`. (Y) `auth.ts:165-168` already signs out of Google, but nothing calls it (`deadList.ts:10`, MB-018). Its entry is retired.
- **The credential clear is scoped to the ended epoch.** Today it is unscoped (`profileServices.ts:30`).
- **Each step is bounded at 1500 ms,** so the teardown always resolves inside the ending hold.
- **The teardown is idempotent per epoch.**
- **On `accountDeleted`,** every per-account device key of that uid is removed by prefix.
- **The record goes with the tokens.**
- **Our own Spotify playback is paused before App Remote is severed.** This already holds (`src/experience/player/spotifyController.ts:255-259`).
- **Review:** J5, J2.

**Optional backend, LG-B1-2.** Reviewed by J3, J13 and J2.
- A `code` field on `connection_error` (`backend/app/sockets/biometricHandler.js:1911,1916`), so the client never reads `message`.
- `data.code:'unauthorized'` on the refusals at `backend/app/sockets/index.js:42-71`.
- A refresh limiter of its own. Today `/refresh` shares `authLimiter`, 10 requests per 15 min (`backend/app/routes/auth.js:17`; `backend/app/middleware/rateLimiter.js:23-25`).

**Native (LA, J6).** `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/MainActivity.kt` (`:20-26`) clears the intent data on a launch from history (RA-15).

**Age contract (Y: now P1's).** File: `mobile/KokonadaHealth/src/auth/ageGate.ts` and its test.
- It is pure: a normalised month and year, plus a trusted "today", give a boolean.
- Trusted "today": the device clock, floored at a date committed in the module (bumped each release) and capped at that floor plus 3 years.
- The boundary month follows O-1.
- **Review:** J3, J11, J2. The regulatory-researcher reviews it at G5, which no jurisdiction row requires (finding).

**Pinned, unchanged:**
- `backend/app/routes/auth.js:25` (GET /me).
- The deep-link format: `backend/app/controllers/integrationsController.js:57-66,81-85`. Its producers are at `:141,144,176,184,344-415,460,487-528`, and they are the source of the link fixtures.
- `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:62-84`.

## 3. Where each displayed field comes from

| Field | Source |
|---|---|
| Nav labels and icons | `shell.nav.session`, `.body`, `.archive`; the DT-10 icon port |
| Active destination | bottom-tabs state |
| Avatar | a monogram from `profile.displayName` through the auth port (`monogram.ts`: no `Intl.Segmenter`, defined outputs for empty, whitespace, ZWJ-emoji, decomposed and RLM-prefixed names), a person glyph while pending. Never a photo, even though `/me` still returns `avatarUrl` (`backend/app/controllers/authController.js:38`) |
| Banner | ConnectionView: `up`, `connecting`, or `down` with a cause and (Y) `retryAfterMs` from `refreshHold()`. `connectionDisplay.ts` is a pure reducer over (event, monotonic ms), with hysteresis and an announcement cap |
| Retry | `ConnectionPort.reconnect()` |
| Readings notice | the ingest port, rate-limited |
| End notice | `endReason`. (Y) The age screen renders it in its own layout, once (P1-K B) |
| Error fallback | `PageErrorBoundary`: catalog copy only; an Error's `message` is never rendered or logged |
| Strip | `ShellPorts.nowPlaying.Strip`, injected (B2 G8-6); `FakeStrip` in the lab |
| Chrome rects | measured by `ChromeHost`, published by `useChromeRects()` |
| (Y) Age fields | page state only; normalised by `ageInput.ts` (`\p{Nd}` to ASCII, trimmed, month 1–12, a 4-digit year within `AgePort.yearBounds()`; no threshold); autofill and autocorrect off; the number pad; digits LTR-isolated; cleared on submit and on unmount; never logged |
| (Y) Age result | never shown. `AgePort.submit()` leads the machine to `signIn` or `ageBlocked`; the page never learns the threshold |
| (Y) Age notice, blocked lines | R `heldCopy` slots |
| (Y) Privacy row | `PRIVACY_POLICY_LABEL`, `HINT` and `OPEN_FAILED` (`src/legal/legalLinks.ts:15-25`) through LegalLinks; `openURL` only, never `canOpenURL`, because `<queries>` lists only Spotify (`AndroidManifest.xml:46-51`) |
| (Y) Contact row | the bound constant `legal.privacyContact` (⟦privacy contact⟧, the owner's item 22). It does not exist in `legalLinks.ts:13-30`, and the held branch adds it (J18, (c)) |

## 4. Boot route machine (`src/pages/P1/boot/bootMachine.ts`, pure and total)

```ts
type EndReason = 'none'|'loggedOut'|'sessionEnded'|'accountDeleted';
type AgeState  = 'unasked'|'passed'|'blocked';          // process memory only
type BootFacts = {
  phase: 'reading'|'ready'; session: 'none'|'active'|'ending'; uid: string|null;
  flags: { uid: string; onboardingSeen: boolean; connectResolved: boolean }|null;
  age: AgeState; endReason: EndReason;
};
type Route = {name:'boot'} | {name:'age'; notice: EndReason} | {name:'ageBlocked'}
  | {name:'signIn'} | {name:'onboarding'} | {name:'connect'} | {name:'main'};
```

(Y) `age` gives `P1.age`, and `ageBlocked` gives `P1.ageBlocked`, both in P1's own `age/` directory. `signIn` gives `P11.signIn`.

**Resolution, in order:**
1. `phase==='reading'` gives `boot`.
2. `session==='ending'` gives `boot`: a ground-only hold until the teardown resolves or its deadline passes.
3. `session!=='active' || uid===null` gives the pre-sign-in flow, and never onboarding, connect or main:
   - `blocked` gives `ageBlocked`;
   - `unasked` gives `age{notice:endReason}`;
   - `passed` gives `signIn`.
4. `flags===null || flags.uid!==uid` gives `boot`, bounded by the boot deadline. After it, the flags read as unset, so the machine fails toward onboarding.
5. `!onboardingSeen` gives `onboarding` (DEC-025).
6. `!connectResolved` gives `connect`.
7. Otherwise `main`.

**Events:**
- **`LOCAL_READ`.** No network. A v1-era record without a uid holds `reading` until /me answers or the deadline passes; after that it reads as "no session", with the tokens kept (the owner's device only).
- **`DEADLINE`.**
- **`AGE_PASSED{attestation}`.** Accepted only with no session and `age==='unasked'`. The attestation `{over16:true, on}` stays in memory.
- **`AGE_BLOCKED`.** Accepted only with no session. Nothing is written or sent.
- **`SIGNED_IN{uid, epoch}`.** `completeSignIn` runs these steps in order: validate; write one record (`{tokens, uid, age?}`, where `age` is present only while recording is on, O-2); hydrate this uid's flags; `replaceFor(epoch)`; `setUser`; `onSignedIn`; dispatch.
  - Afterwards `age` resets to `unasked`, and the in-memory attestation is dropped.
  - `completeSignIn` without `passed` makes 0 requests.
- **`ENDED{reason, epoch}`.** It maps to `SESSION_DEAD` unless an end of the same epoch is already running.
- **`LOGGED_OUT` and `ACCOUNT_DELETED`.** `ACCOUNT_DELETED` is accepted only after a 2xx DELETE. Precedence: `accountDeleted` over `loggedOut` over `sessionEnded`, with one teardown per epoch.
- **`TEARDOWN_DONE{epoch}`,** or its deadline. It sets `session:'none'` and `age:'unasked'`, and clears the flags, the profile, the ingest notice and the pending link.
- **`NOTICE_SHOWN`.** It sets `endReason` to `none`.
- **`ONBOARDING_DONE(uid)` and `CONNECT_RESOLVED(uid)`.** Ignored for a uid that is not the current one.
- **`PROFILE(user)`.** It fills the avatar and never routes. An id that differs from the uid takes the `dead` path.
- **`LINK(url)`.** It never routes; `linkHold.ts` delivers it.
- **Late facts.** A late record never moves an interactive route while a field has focus, or after an age submit or a sign-in has started since; otherwise it is discarded. Late flags apply at the next launch.

**Invariants:**
1. A property test over all 1944 fact combinations: no active session, or no uid, never gives onboarding, connect or main.
2. Onboarding appears only for an active session whose own flags say "not seen".
3. A uid change discards the flags, the profile, the notice and the pending link.
4. The route resolves while the API hangs. The only exception is the bounded v1-record migration.
5. A hung secure store still leaves `boot` within the deadline, and the tokens are kept.
6. While `ending`, no interactive route shows.
7. Boot routes never stack, so back on a root exits the app.
8. The splash hides once per native showing.
9. `signIn` shows only after `passed` in this process.
10. An under-16 answer makes 0 key-value writes, 0 Keychain writes, 0 requests and 0 log lines carrying the input. A pass makes the same zeros until `SIGNED_IN` (QA-173).
11. The pending link is delivered at most once, only on connect or main, and only to its bound uid.
12. The machine lives in a module-level store, so a remount keeps the age, blocked and notice facts.

## 5. Navigation seam
- **D0 (lane LA; J7, J2).** Add `@react-navigation/native-stack` on the 7.x line that matches `@react-navigation/native` ^7.3.5 (`package.json:18`). (Y) It is still absent at Y, and React Native is 0.86.0 (`:22`). Acceptance:
  - one copy each of native and elements;
  - a smoke test `mobile/KokonadaHealth/src/__tests__/nativeStack.smoke.test.tsx`;
  - the release bundle builds;
  - `assertLabExcluded` stays green;
  - native-stack and screens 4.x confirmed on the F2-B target.
- **`contract.ts`:**
  - `RouteGroup = 'boot'|'tab'|'pushed'|'modal'`, and `BootRouteName = 'age'|'ageBlocked'|'signIn'|'onboarding'|'connect'`;
  - an augmentable `PageRoutes` that extends `ReactNavigation.RootParamList`;
  - `PageRoute{name, group, component, tab?, boot?, field?, showsNowPlaying?}`;
  - `Rect` and `ChromeRects{avatar, navAndStrip, strip, notice, insets}`;
  - `ShellPorts{auth, connection, ingest, lifecycle, links, splash, flags, motion, nowPlaying?, age}`. (Y) `age` is P1's own `AgePort{yearBounds(): {min, max}; submit({month, year}): void}`, so `src/app/ports/age.ts` is withdrawn. `flags` returns each write's result.
  - `AppRoot` renders `<ShellRoot routes ports direction/>`, and only the cutover wires `App.tsx` to it.
- **`RootStack.tsx`:**
  - The auth-flow pattern: only the screens of the current boot route are defined.
  - The main group adds a pushed group (`P9.you`, `P6.integrations`, `P14.about`, `P3.playing`) and a modal group (`P4.receipt`, `P5.consent`).
  - Group `screenLayout`s:
    - the boot group gets `BootFrame` (ground only, no chrome);
    - the pushed and modal groups add the strip slot unless the route sets `showsNowPlaying`;
    - every layout provides the focus and chrome-rects contexts.
  - Options: `headerShown:false`; the ground colour; animation `'none'` at the still tier, otherwise `'fade'`. Whether Android takes token durations is UNVERIFIED.
  - `NavigationContainer`: direction from the RTL latch; a token theme, never tinted; `onReady`; no automatic `linking`.
- **`MainTabs.tsx`:**
  - Session (P2), Body (P7) and Archive (P8); `backBehavior:'none'`; `lazy:true`.
  - `ChromeHost` places the TopBar (the avatar at the end, which opens `P9.you`) and `[StripSlot, NavBar]`. On a `field` tab the chrome is absolute and transparent; elsewhere it is in flow; it sits at the same place in both modes.
  - `useChromeRects()` is null before the first layout. It republishes on a layout, rotation, font-scale or inset change, de-duplicated and never per frame.
  - `useChromeRects.ts` and `useScreenFocus.ts` import only `react` and `contract.ts`, and a static test pins this.
- **Focus:** a running field stops on blur.
- **Modals:** system back reaches the page as `beforeRemove` with reason `back`; removal is never prevented (CMP-111).
- **Banner:** never over content or a legal line (CMP-110). It shows only on connect and main. It is in flow off field tabs, and in quiet slot 5 on field tabs.

## 6. State matrix

| Area | States |
|---|---|
| Boot | native splash while reading · the ending hold · (Y) `P1.age` on first run, after a logout (no notice) or after a session end or a deletion (the notice) · (Y) `P1.ageBlocked`, terminal for the process · `signIn` after a pass · onboarding · connect · main · the one-time v1-record hold |
| (Y) Age | empty · partial · valid (the Well crossfades from the hint to Continue, at most once per 400 ms) · invalid.month / invalid.year / invalid.future (one line at a time) · keyboard open (the Well rides on the keyboard, which needs F5) · with notice (sessionEnded, accountDeleted) · privacy open failed · submitted (the route changes; no result screen) |
| (Y) Age blocked | one calm state; Close does exactly what back does (exits the app); contact open failed; no retry, no threshold, no "yet", no "account", no entered values |
| Main | Session, Body, Archive; the avatar as a monogram or the pending glyph |
| Chrome | in flow · transparent over a field · rects null, then published, then republished |
| Strip | absent · above the NavBar · at the bottom of pushed and modal screens · hidden on `showsNowPlaying` · cover retrying |
| Connection | hidden (a blip shorter than the grace) · down after the grace, with Try again (P1-N copy) · reconnecting · back online (only after a visible banner) · retry failed (one polite announcement) · offline cold start with a session (main plus banner) · Try again inside the hold goes to retry failed with no request · storm cap: down, plus one /me probe |
| Readings notice | at most once per window, only for an account with an open health lane |
| Errors | tab throw: fallback with Try again · modal or pushed throw: Try again or Close · root error: the splash hides, then the fallback · no message text rendered or logged |
| Deep link | cold with a session: held, then delivered once · warm · signed out: dropped · held through ending, age, ageBlocked, signIn and onboarding for the bound uid; dropped for another uid, after 15 min or at process end · malformed: ignored · repeat within 2 s: debounced · relaunch from Recents: not re-delivered |
| Foreground | reconcile; reconnect only when ready and active; re-run Phase 2 if /me never confirmed; never starts the health lane |
| Remount | keeps the boot state, hides the splash again if it came back, never re-runs the ignition |

These hold in both faces (no display mode reads dark), at font 1.0 and 2.0, in RTL, under reduced motion and battery saver, at 320 dp and at 600 dp or more. Permission-denied does not apply.

## 7. Permissions, consent, providers, links, ADRs
- **OS permissions:** none (CMP-079). No POST_NOTIFICATIONS (CMP-115).
- **Consent dependencies:** none. P5 is hosted as a modal, and back means "no".
  - (Y) The age answer is no consent. Typing it and tapping Continue is the affirmative act. The G1 regulatory-researcher confirms.
- **Providers:**
  - the Kokonada backend;
  - Google only as P11's injected page;
  - Spotify, YouTube and Garmin only as deep-link values and through the injected strip.
  - (Y) Spotify is dormant in policy v1 (item 34), so the strip is absent for every tester. The slot stays provider-neutral (DAN-135 is open).
- **Deep link:** yes, `kokonada://integrations` (`AndroidManifest.xml:78-83`).
- **Exported activity:** yes, MainActivity (`:68`), with the history fix.
- **Token in a URL:** no. The parser drops any link carrying `code`, `token`, `access_token` or `state`, anywhere including the fragment (T2).
- **File export:** no.
- **G9:** the security-auditor runs on P1, which now includes the age route.
- **ADR-0005:** no vital is rendered, and the `connection_error` payload is dropped at the socket boundary.
- **ADR-0013:** no state label, and the chrome never tints.
- **New components:** none page-specific. F10's listed in the SHARED BASE, plus ScreenFrame, Text and Announcer. NowPlayingStrip is injected (B2 G8-6). (Y) The Well's `'button'` host (designer F3, with `well.hold`) is owed before the age route builds.

## 8. Copy
- **N:**
  - `shell.nav.session`, `.body`, `.archive`, `.you`;
  - (Y) the down state uses the designer's `shell.unreachable.title` and `shell.unreachable.still`, plus `shell.offline.body` ("Music needs a connection.") and `shell.offline.retry` (P1-N);
  - `shell.reconnecting`, `shell.backOnline`;
  - `shell.notice.readingsRejected`, `shell.notice.dismiss`, `shell.notice.sessionEnded`;
  - `shell.error.title`, `.retry`, `.close`;
  - `shell.link.notConnected`, `shell.back`, `shell.modal.close`;
  - (Y) `age.field.month`, `age.field.year`, `age.continue`, `age.hint`, `age.invalid.month`, `age.invalid.year` (ICU), `age.invalid.future`, `age.blocked.close`. G1 confirms these are N.
- **R:**
  - `shell.notice.accountDeleted`: true only after a 2xx DELETE; a `heldCopy` slot that never collapses.
  - (Y) `age.title`, `age.notice`, `age.blocked.title`, `age.blocked.body`, `age.blocked.mistake`.
  - `age.notice` says what is asked, that only a yes-or-no and today's date are kept, never the month or the year, and who keeps them. It claims the account copy only once LG-B1-1 has landed and recording is on.
- **Bound:** `PRIVACY_POLICY_*` (`legalLinks.ts:15-25`), and (Y) `legal.privacyContact` (held branch).
- **Removed:** `shell.notice.ageBlocked`, and the `shell.offline.title` "You're offline" (P1-N).
- No provider is blamed (CMP-133). Provider names are bidi-isolated (CMP-130).

## 9. Back
- Roots exit the app; that includes the age and blocked routes. Pushed screens pop, and modals dismiss.
- Predictive back on API 34 and above is UNVERIFIED on screens 4.x. Logs on API 36 are required.

## 10. Cannot be drawn
- a forced-update gate;
- a server-sent notice (REG-222);
- offline playback;
- the name or photo before /me answers;
- integration results;
- any tint from an inferred state;
- Body and Archive content;
- a claim of "offline";
- the real strip content before B2;
- (Y) on the age route: the threshold or any hint of it, a default value, the word "account", a retry on the blocked state, an AI line;
- (Y) the final age copy.

## 11. Socket events and routes (QA-093)
- **P1 newly consumes `connection_error`.**
- **Consumed through ports:** GET `/api/auth/me`, POST `/api/auth/refresh`, POST `/api/auth/google` (P11's port), GET `/api/integrations/status` after a link. DELETE `/api/auth/account` is P9's; P1 reacts only after a 2xx.
- **Not consumed in B1:** `biometric_ack` (`biometricHandler.js:1920`; P2, DEC-080), `recalibration_pending` and `recalibration_cancelled` (`:2051-2094`; P2 and P7), and `profile_progress` (`integrationsController.js:167,171`; P6).
- (Y) **The age step consumes no route.**

## 12. Evidence the charter requires
(Y) spec.md owns the capture IDs. This charter names only what must be covered.
- **Lab (G8d, G11e):**
  - every row of §6;
  - the strip on a tab and on a pushed screen;
  - a field tab under transparent chrome, with the rects drawn, at 1.0 and 2.0, RTL, 320 dp and 600 dp or more;
  - the ending hold as a filmstrip;
  - (Y) the age states and the blocked state, including the IME at API 30 and 34;
  - the monogram on the Hermes release build;
  - bounds at font 1.3 and 1.5;
  - the announcement log;
  - back on API 36.
- **Owed at the cutover on the real activity (RA-14):**
  - link logs, including a link held through the age route for the same uid;
  - an airplane-mode cold start;
  - a cold start past the access TTL;
  - `am kill`, then a relaunch from Recents;
  - "Don't keep activities";
  - a font-scale change in the foreground;
  - back via keyevent 4;
  - TalkBack's own output.
- **G11P:** the release deep link; predictive back; the 50-transition leak loop; a cold start with P12; a real network loss; the Google chooser after an involuntary end. After the cutover a change marks these NOT VERIFIED until the next pre-release pass (DEC-192 ruling 7).

## 13. HALTs on P1's surfaces (§0.7)
- The shell has none.
- (Y) The age route draws LegalLinks and the privacy link, so CMP-081 (`INDEX.md:183`) and CMP-026 (`:128`) are listed under P1 pending the compliance-auditor's G1 reading.

## 14. Forks
All P1 forks are non-legal, so the orchestrator rules them, except P1-J's confirmation.

**P1-A boot gating**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Keep the network-gated boot | none | none | QA-160 stays out of reach | — | the budget is lost on every slow /me |
| B. Local-first with an MMKV uid key (withdrawn) | — | — | two stores written apart | — | RA-1: tokens and uid disagree; RA-2: the key survives a logout |
| **B′. Local-first; the uid in the one Keychain record; network work keeps v1's order** | the 1000 ms budget becomes reachable; an offline start keeps the session | `authSession.ts`, `session.ts`, `currentUser.ts` (J3, J11); `prodBootstrap.ts` (J5); the REG-206 record | none | high, since v1 keeps `startApp` | a stale session shows main until /me ends it; a v1 record holds `boot` once |
| C. Decode the uid from the JWT | no new field | `src/auth/*` | couples the client to the token's claims | medium | a token-format change breaks routing |

Recommend B′.

**P1-B involuntary end**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. As today | — | — | a zombie session | — | tabs without a session |
| **B′. `ended` only on a dead refresh, a 401 after a just-rotated retry, or a clear; then the ending hold, one bounded epoch-scoped teardown with a Google sign-out, and the age route with the notice. The storm cap never ends a session** | QA-019 holds | `authSession.ts`, `apiClient.ts`, `socketClient.ts`, `sessionTeardown.ts`, `profileServices.ts`, the shell | — | high | a hung step: each is bounded |
| C. Poll for a token | — | the shell | — | high | misses async clears |

Recommend B′.

**P1-C navigation (Y: restated)**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. A native-stack auth-flow root plus JS bottom-tabs with the F10 NavBar** | standard; tab state kept | `package.json` (D0, J7), `src/pages/P1/navigation/*` | low | high | Skia flicker in native transitions (use `'none'` on field routes) |
| B. Native-stack only, tabs by replace | — | the same | hand-rolled tabs | medium | lost state on a switch |
| C. Screens' native bottom tabs | — | an experimental API | high | low | risk on the F2-B target |

Recommend A.

**P1-D import boundary (Y: restated)**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. The shell imports pages and singletons | — | the whole app enters P1's closure, including v1 haptics | very high | low | every change stales P1 |
| **B. `src/app/**` injects routes and ports** | small closures; fakes work | new `src/app/**` | low | high | a port drifts from its adapter (a contract test per port) |

Recommend B.

**P1-E `connection_error` (Y: restated)**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Leave it unconsumed | — | — | QA-121 stays open | — | silent failures |
| B. Map it to the banner | — | the shell | the wrong lane | high | "down" while connected |
| **C. Attach and detach a handler that drops the payload and feeds a rate-limited quiet notice** | QA-121 and QA-091 met | `socketClient.ts` (J3, J13), `ingestNoticeStore.ts`, the shell | low | high | spam is capped |

Recommend C, plus LG-B1-2.

**P1-F deep link.**
- A, an automatic `linking` config, honours unchecked parameters.
- **B′, a shell parser with an allow-list and one held link:**
  - scheme `kokonada`, host `integrations`, no path, at most 512 characters, percent-decoded;
  - one of: `music` in {spotify, youtube}, `biometric` in {garmin}, or `error` matching `^(spotify|youtube|garmin)_[a-z_]{1,40}$` (an unknown value shows the neutral notice);
  - any token-like parameter drops the link;
  - fixtures generated from the producers;
  - the hold rules of §6;
  - the native history fix.

Recommend B′.

**P1-G forced update and REG-222.** Not drawn in B1; TASKS rows (T8 when built).

**P1-H Retry and foreground (Y).** `reconnect()` stays the refusal path. v2-b1 adds:
- the triggers: a Retry tap, a foreground return when ready and active, and one per refusal;
- a transport-cause timer from 1 s to 30 s with full jitter.

AuthSession's hold already stops requests while `unavailable` (`authSession.ts:159-161`). A Retry inside it goes to "retry failed" with no request. The storm cap (5 per 60 s, `socketClient.ts:62-63`) leads to one /me probe.

**P1-I who draws the age step (Y: recommendation changed)**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. P11 owns `age` and `ageBlocked` (the 11-24 recommendation) | reuses P11's legal pack | `src/pages/P11/age/**`; a cross-page AgePort | low | high | the designer specs the screen in P1's pack (P1·AGE), so G4's spec and G9's slice sit in different pages, and one page's change stales the other's gates |
| **B. P1 owns them in `src/pages/P1/age/**`: one pack for the routing fact, the lifecycle, the notice and the screen** | no cross-page port; matches the spec | P1's slice gains three files and R copy; P1's G1 and G5 cover the age copy; G9 security already runs on P1 | low | high | P1's gates go stale on age-copy changes (accepted: it is one flow) |
| C. A new page | — | `docs/plans/DESIGN_V2_PLAN.md` (J16, owner (a)) | high | low | schedule |
| D. P10 keeps it | — | contradicts Q1 | — | — | — |

Recommend B.

**P1-J the attestation's life**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. In memory until `SIGNED_IN`; then inside the one session record, copied to the account by the exchange, and cleared with the session at every end** | nothing touches disk before an account exists; cannot be half-written | C1, C2, C7, LG-B1-1 | low | high | a death before sign-in asks again; a failed record write fails the sign-in closed |
| B. An MMKV key written at the pass | — | one more key | low | high | RA-4: the next person on the phone inherits the pass |
| C. Memory only | — | — | — | — | contradicts Q2 |

Recommend A. The regulatory-researcher confirms it implements Q2; if not, this goes to the owner.

**P1-K where the end notice shows (Y: recommendation changed)**
- A. `BootFrame` draws it above the route.
- **B. The age screen draws it in its own layout, from the route's `notice` fact,** where the designer places it above the title. Every end clears the attestation, so the age route is always first after an end.

Recommend B. P11 never draws a notice.

**P1-L the strip's reach**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. MainTabs only | — | `MainTabs.tsx`, `contract.ts` | low | high | pushed and modal screens show no cover while playing (CMP-010) |
| **B. Every main-group screen, hidden only on `showsNowPlaying`** | CMP-010 holds everywhere | plus `RootStack.tsx`; B2's P3 sets the flag; B3's P5 lays out above `strip` | low | high | a modal's actions collide (mitigated by `useChromeRects().strip`) |
| C. A, plus pausing off the tabs | compliant | the P3 adapter | none | high | the music stops on opening the profile |

Recommend B, with a composition-root test asserting it.

**P1-M X-3.** `ChromeHost` follows the focused route's `field` flag. The rects are null on boot routes.

**P1-N banner truth (Y: the designer's keys adopted)**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. One cause-neutral down copy for every cause: the designer's `shell.unreachable.*` ("Kokonada can't be reached right now."). The cause drives only the retry behaviour** | always true | copy keys | none | high | none |
| B. Add `@react-native-community/netinfo` to say "offline" | can be true | `package.json` (J7), a native module on F2-B (UNVERIFIED) | medium | medium | native risk |
| C. "You're offline" on a transport error (the designer's split) | — | — | — | — | false when the server is down and the network is up (RA-18) |

Recommend A.

## 15. Owner questions (privacy; built on the recommendation)
- **O-1, the boundary month.** Treat the current month, 16 years back, as "not yet 16".
- **O-2.** No build records the attestation, on the device or in the account, until M4 approves the age text. The switch is `AGE_ATTESTATION_RECORDING`, off; flipping it is T12. The regulatory-researcher first checks whether DEC-192 ruling 8 already covers it.

## 16. Orchestrator values (DEC-087 is OPEN at `DECISIONS.md:120`)
- banner grace 1400 ms, hold 1600 ms;
- boot deadline 3000 ms;
- readings notice once per 10 min;
- (Y) the refresh deadline 15 s, as built;
- (Y) the refresh hold 2–60 s, equal jitter, server wait at most 15 min, as built;
- the REST deadline 15 s;
- transport retry 1–30 s, full jitter;
- teardown 3000 ms, each step 1500 ms;
- link TTL 15 min, debounce 2 s;
- storm cap 5 per 60 s, then one probe (as built);
- the age-clock floor plus 3 years;
- the Well hold 400 ms.
