RUN: Opus 5.5 · effort low · H ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 · 2026-11-26 UTC (no shell, so no time of day)
EVIDENCE: backend not handed (pre-build brief, no B1 code under review) · mobile not handed (same) · CI on H: not applicable, none handed · NOT EXERCISED: every B1 hop. Nothing for P1, P12, P11 or P10 exists to run. Every statement comes from reading Y (ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3) in the page worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) at the cited lines, the hero lab at 13635c2 in `.claude/worktrees/v2-hero-lab` where it says so, and the private sources named below.

COVERING NOTE (outside the markers)

Path roots used inside the artefacts:
- `m/` = `mobile/KokonadaHealth/` at Y in the page worktree
- `be/` = `backend/` at Y in the page worktree
- `hl:m/` = `mobile/KokonadaHealth/` in `.claude/worktrees/v2-hero-lab` (at 13635c2)
- `CH:` = `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md`
- `SP:` = `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`
- `OR:` = `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` (items 1–65)
- `R24:` = `Kokonada-private/design-v2/B1_PK_resilience_QA_2026-11-24.md` (my 11-24 brief)
- `F10A:` and `F10D:` = `Kokonada-private/design-v2/F10_G8_hero_architect_rulings_2026-11-25.md` and `Kokonada-private/design-v2/F10_G8_hero_designer_rulings_2026-11-25.md`

What changed since R24:
1. #309 rewrote `src/net/socketClient.ts` and `src/auth/*`. Every RA that cited them is re-checked in the table below; each one is now closed (FIXED with a file:line) or re-cited at Y.
2. The owner's rulings moved the age step before sign-in (OR:9) and made it month plus year (OR:17). A block lasts until the app closes and stores nothing (OR:21). The 16+ result is kept on the device, copied to the account, and cleared at logout (OR:13). Terms of use come with a separate checkbox, and their version and time are stored (OR:126-128). P10 therefore loses its age stage, and the age routes move to P11 (`P11.age`, `P11.ageBlocked`), placed by P1's machine (CH:356-420). RA-37 and RA-44 move from P10 to P11.
3. #310 stops storing Google's picture (be/app/controllers/authController.js:22,67). `publicUser` still returns `avatarUrl` (:38), so a value stored before #310 still reaches the phone (RA-125).
4. DEC-192 / #307: device evidence is emulator (G11e) plus one real-phone pass (G11P). The 16 KB check may come from an emulator (OR:162). G3 and G6 are gone, G8d is added. The evidence lines below use that split.
5. 13635c2 (hero lab, not yet in Y): FieldView now has an `active` input and fallback starts (hl:m/src/design/v2/field/FieldView.tsx:27-31). That bears on RA-41 and RA-129. P10 depends on that merge.
6. RA-id collision (RA-124): the comments #309 left in the code use #309's own review ids ("RA-6" at socketClient.ts:178 means the dropped socket; in this brief RA-6 is the refresh timeout). Read every "RA-n" in Y's code as #309's id, not this brief's.

Re-check of every RA that cited `src/net/socketClient.ts` or `src/auth/*`:

| RA | 11-24 citation | Status at Y | Evidence at Y |
|---|---|---|---|
| RA-1 S0 | session.ts:11-22 (a uid in MMKV) | RE-CITED. At Y no uid is stored anywhere. The Keychain holds only `{access, refresh}` (m/src/auth/session.ts:61-70; m/src/auth/authSession.ts:7-10), and the identity comes from /me (m/src/prodBootstrap.ts:73-79). The defect does not exist at Y. It is a constraint on C1/C3, and CH:36,238-241,276 resolve it in design (one validated record). | Pin owed: QA-165. setSession validates nothing today (authSession.ts:141-147). |
| RA-5 S1 | session.ts:30,33-35; apiClient.ts; socketClient.ts; authSession.ts | MOSTLY FIXED. The tri-state is at session.ts:71-95 and authSession.ts:12-19,31-44; 429 carries a wait (session.ts:47-59,82-85); an unreadable or empty 200 is unavailable (session.ts:86-90); an empty refresh is dead (authSession.ts:158). Pinned by authSession.test.ts:141-228,381-452. Still OPEN: apiClient's bare 401 (m/src/net/apiClient.ts:47-49) cannot tell "kept" from "dead". | shadow.apiClient401 (P1) |
| RA-6 S1 | session.ts:25-29; authSession.ts:41,45-58; socketClient.ts:273-287 | FIXED. 15 s deadline with abort that settles even if fetch ignores the abort (session.ts:25-41,76-80); latches released (authSession.ts:163-166; socketClient.ts:133-141). Not pinned: no test drives a never-settling fetch to the deadline (authSession.test.ts:437-444 only throws). | shadow.refreshNeverSettles (P1), green expected at Y: a regression pin |
| RA-7 S1 | socketClient.ts:89-91,101-105 | OPEN. connect() with no token still calls onLoggedOut (socketClient.ts:110), which runs authSession.clear() (m/src/experience/playback/playbackServices.ts:70). With no held pair that bumps the epoch and resets the Keychain (authSession.ts:194-202). A bootstrap still reading then discards its load (authSession.ts:107-109), so the stored session is erased on disk. v1 does not reach this (startPlayback awaits bootstrap, playbackServices.ts:111-115); local-first does. | shadow.tokenlessConnect (P1), RED at Y |
| RA-8 S1 | authSession.ts:26-29 | FIXED @ authSession.ts:101-111 (epoch guard). Pinned by authSession.test.ts:75-100. | R24's shadow.bootstrapRace is withdrawn |
| RA-9 S1 | socketClient.ts:101-102,164-167 | PARTIAL. A refused handshake now drops the socket and sets needsRefresh (socketClient.ts:210-221), and the next ensureOpen() refreshes first (:120-122). Nothing reopens on its own (:131-132 hands the trigger to v2-b1). A local-first cold start past the 15 min TTL still sits down until some request or trigger arrives. The backend adds no `data.code` (be/app/sockets/index.js:42-71). | shadow.socketStaleToken (P1), RED at Y |
| RA-12 S1→S2 | socketClient.ts:107-138 | PARTIAL. The total listener counter is in use (m/src/__tests__/shadow.socketSessionSwitch.test.ts:110; m/src/testing/__tests__/socket.test.ts:151 counts 9 events). Still missing: the planted dropped-detach proof, and C4's connection_error. Downgraded to S2. | shadow.socketListenerParity (R24:558-611, unchanged; green at Y) |
| RA-17 S2 | socketClient.ts:119,164-167,268-271 | RE-CITED, OPEN. 'connecting' is reported only in open() (socketClient.ts:156); connect_error and reconnect_failed report 'disconnected' (:213,:229). The warm store's initial value is unchanged. | connectionDisplay.test.ts |
| RA-18 S2 | (ConnectionPort) | OPEN. onConnectionChange carries 3 statuses and no cause (socketClient.ts:53). | as R24 |
| RA-19 S2 | apiClient.ts:47-55 | OPEN. A 401 on the retry with a just-rotated token returns 401 and keeps the session (apiClient.ts:50-57). rotate() still never checks the user (be/app/services/auth/tokenService.js:64). | shadow.apiClient401 (P1), RED at Y |
| RA-21 S1 | auth.ts:112-115 | RE-CITED, OPEN. signOut() with GoogleSignin.signOut exists (m/src/auth/auth.ts:165-168), but no end path calls it. The logout teardown has no provider step (m/src/experience/profile/profileServices.ts:26-44; sessionTeardown.ts:24-40), and nothing in src subscribes to AuthSession's end (grep: no `authSession.subscribe` outside tests). | sessionTeardown.test.ts; G11P |
| RA-22 S2 | auth.ts:49-60 | PARTIAL. A 200 without a user or with an empty id now throws (auth.ts:64-68). Still open: an id that is not 24-hex passes; a 200 with no token returns the user with no session (auth.ts:120-123), and SignInScreen then routes in (SignInScreen.tsx:42-45); a missing refresh installs `''` (auth.ts:121), pinned the wrong way by loginFlow.test.ts:88. | shadow.loginResponse (P11), RED at Y |
| RA-32 S1 | auth.ts:39-43 | FIXED @ auth.ts:21-41,48. 15 s, started after the Google step, abort. A late answer installs nothing because the race already rejected. Pinned by loginFlow.test.ts:238. The charter says 20 s (CH:849) and the code 15 s; the P11 port pins one constant. | — |
| RA-33 S2 | SignInScreen.tsx:29; jest.setup.js:30-37 | RE-CITED, OPEN. IN_PROGRESS and "10" (DEVELOPER_ERROR) map to 'unknown', which shows an error (auth.ts:12-19; pinned that way at loginFlow.test.ts:209-210). The latch is still per mount (SignInScreen.tsx:30,37-38). The global mock still lacks statusCodes and isErrorWithCode (m/jest.setup.js:30-37). loginFlow.test.ts:18-33 hand-types the constants. | authErrors table (P11) |
| RA-34 S2 | loginFlow.test.ts:77-81 | RE-CITED. `message` still carries the server's text (auth.ts:54-56; authErrors.ts:3). v1 reads only `kind` (signInWords.ts:19-22). For P11 the static guard is owed. | P11 static guard |
| RA-35 S2 | rateLimiter.js | RE-CITED, OPEN. AuthError has no wait (authErrors.ts:11-20); the exchange reads no header (auth.ts:52-57). v1's copy promises a fixed "15 minutes" (signInWords.ts:13). | authErrors.test.ts with 429 + Retry-After |
| RA-45 S0 PRE-EXISTING | socketClient.ts:323 | FIXED @ socketClient.ts:413-414. Pinned by socketClient.test.ts:549. The repo-wide guard is still owed. R24's guard would wrongly flag `heartRate != null`, so it is amended below. | shadow.noVitalInLogs (P1, amended) |
| RA-46 S2 PRE-EXISTING | socketClient.ts:57-58,250-255 | RE-CITED, OPEN. Socket-driven refresh is now bounded by the hold (authSession.ts:46-53,161) and the storm cap (socketClient.ts:62-63,323). Refresh still shares sign-in's per-IP limiter of 10 per 15 min (be/app/routes/auth.js:11-17; be/app/middleware/rateLimiter.js:23-25). | backend test as R24 |
| RA-47 S3 PRE-EXISTING | socketClient.ts:165 | FIXED @ socketClient.ts:71-77,211-212. Pinned by socketClient.test.ts:559. | — |

Forks I take:
- R24's shadow.socketListenerParity and shadow.v1OnboardingPersist are carried UNCHANGED, by reference to R24:558-611 and R24:661-765 (green at Y; regression pins). Every test that changed, and every new one, is in full inside its page block.
- R24's shadow.refreshTriState and shadow.bootstrapRace are withdrawn, because #309's own pins cover them (table above).
- Tests written against modules that do not exist yet bind to the charter's planned paths (CH:833, CH:343, CH:743). Only an import binding or an export name may be adapted; the assertions may not.

What I could not verify:
- The architect's and designer's Y revisions of the charters and specs: I judged the 11-24 revs plus OR.
- Whether R24's RA rows and QA-165..173 are filed. Grepping the batch TASKS.md for `QA-165` found nothing; the registry holds no QA-16x file.
- The copy port's location at Y (it is not under m/src/design/v2/). RA-121's test binds to a planned path.
- Whether ruling 34 ("Spotify dormant") binds P1's ignition, or only the policy text. I ask the architect: does Phase 2 step 4 (CH:257) connect App Remote in version 1?
- Whether 13635c2 lands in the batch before P10's G9.

=== BEGIN P1 brief-resilience ===
P1 · shell, boot machine, ignition, session end, connection banner, deep links, error boundary — resilience constraint brief @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

Roots: m/ = mobile/KokonadaHealth/ at Y; be/ = backend/ at Y (both in the page worktree, repository-relative); CH = Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md; SP = Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md; OR = Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md. QA ids marked (p) are proposals while the registry is frozen; each needs a TASKS row.

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160, QA-168(p) | loading: local facts reading | `boot` (native splash) only; no network before the route resolves; route resolves while the API fake hangs forever | totality test; prodBootstrap local-first "/me never settles" |
| QA-168(p) | loading: Keychain or secure store hung | `boot` within the deadline, then a pre-sign-in route; tokens kept (non-destructive) | useBoot test with a never-resolving loadTokens |
| QA-106 | empty: no session | age, ageBlocked or signIn only; never onboarding, connect or main | totality inv 1 |
| QA-157 | partial: session, flags of another uid or unread | `boot` until the deadline, then fail toward onboarding, never main | totality inv 2 and the main rule |
| QA-019, QA-165(p) | stale: stored record's uid ≠ /me id | SESSION_DEAD before any socket, health, cold-lane or emit work | prodBootstrap local-first "mismatched record" |
| QA-007, QA-167(p) | stale: access token past the 15 min TTL (cold or warm) | one refresh, one reopen, no "offline" banner past the grace period | shadow.socketStaleToken; cutover G11e TTL run |
| QA-007, QA-166(p) | offline cold start with a session | main; session kept; 0 mints, 0 Health Connect reads; banner after grace; Retry single-flight | prodBootstrap local-first offline; G11e airplane mode |
| QA-006 | offline → online flap | hysteresis; no "Back online." on the first connect; capped announcements; monotonic clock | connectionDisplay.test.ts seeded flap |
| RA-18 | server unreachable or 429 while the network is up | "unreachable", never "You're offline." | connectionDisplay.test.ts |
| QA-174(p) | error: refresh dead mid-session | one teardown, `sessionEnded` notice once, Google sign-out, health lane stopped before resetWarm | shadow.sessionEndBridge; sessionTeardown race |
| QA-121 | error: render crash | PageErrorBoundary with catalog copy; no Error.message rendered or logged; splash hidden first | PageErrorBoundary.test.tsx |
| QA-009-class | slow: /me, refresh or teardown slow | refresh bounded 15 s (session.ts:28); each teardown step bounded 1500 ms (CH:309); ending hold bounded | shadow.refreshNeverSettles; teardown deadline test |
| QA-010, QA-035 | reduced motion / battery saver | route fade → fadeReduced; no frame callback at still; low tier under power save; an unanswered signal reads 'low' (m/src/design/v2/motion/useMotionPolicy.ts:27-28) | motion fake; manifest records the observed tier |
| QA-013 | 200% font | no numberOfLines, adjustsFontSizeToFit or maxFontSizeMultiplier on nav labels or banner; a font change at runtime does not strand the splash (P12 RA-25) | static check; cutover G11e font_scale 2.0 |
| QA-038, QA-088 | RTL | tabs and back mirror; banner text start-aligned; LTR column needs RA-48's launch argument | harness refuses a capture when the requested and observed direction differ |
| QA-028 | width 320 dp | 48 dp targets; banner and Retry fit | G11e 320 dp AVD |
| — | large screen (≥600 dp) | the 560 column; chrome rects via useChromeRects | G11e 600 dp AVD |
| QA-017 | process death (any route) | a fresh module graph over the persisted record resolves the same route; no replayed link | jest.resetModules case; cutover G11e am kill + Recents |
| QA-169(p) | activity recreation (remount) | ignition once per process; the machine's facts kept (module store, CH:420); splash hidden again if shown | ShellRoot remount test |
| QA-170(p), QA-120 | deep link cold, warm, signed out, malformed, replayed from history | held through boot, delivered once on connect/main to its uid, dropped otherwise | linking.test.ts; cutover G11e am start |
| QA-086 | back on a root / pushed / modal | root exits (BackHandler false); push pops; modal beforeRemove never prevented | MainTabs tests |
| QA-103, QA-018 | blur / unmount of every route | teardown parity per route; 0 frame callbacks blurred | ROUTE_FIXTURE per route (needs RA-13) |

FAILURE MODES (id · severity · origin · where · what happens · fix · pin; status at Y)
- RA-1 S0 INTRODUCED-if-built-as-11-23 · m/src/auth/authSession.ts:7-10,141-147 · RESOLVED IN CHARTER (CH:36,238-241,260), not built. The risk: identity and tokens written apart mix accounts, and A's health lane then serves B. Fix as charter: one Keychain record {v:2, access, refresh, uid, age?}; setSession validates non-empty tokens and uid ^[a-f0-9]{24}$; a /me id mismatch → SESSION_DEAD first. Pin: QA-165; prodBootstrap.test.ts over both ignitions, case "mismatched record → never main as A, 0 health requests, 0 emits".
- RA-2 S1 · m/src/experience/profile/sessionTeardown.ts:24-40 · RESOLVED IN CHARTER (CH:312). Pin: sessionTeardown.test.ts "every end reason clears the record (uid and age result) before clearCurrentUser".
- RA-3 S1 · m/src/experience/profile/profileServices.ts:30 (unscoped clear) · RESOLVED IN CHARTER (CH:242,308,366). Pin: totality inv 6 (below); a race test with a deferred disposePlayer and a sign-in inside the window.
- RA-4 S1 · CH:343-420 · RESOLVED IN CHARTER (age: unasked|passed|blocked; routes age and ageBlocked). Pin: totality test below (1944 facts).
- RA-5 S1 (remainder) INTRODUCED-if-unfixed · m/src/net/apiClient.ts:47-49 · After an unavailable refresh a 401 is indistinguishable from dead; any P1 consumer reading `status:401` as "ended" signs a user out over a network blip. Fix: `sessionKept:true` (CH:245). Pin: shadow.apiClient401 (RED at Y).
- RA-6 S1 · FIXED @ m/src/auth/session.ts:25-41,76-80 and authSession.ts:163-166. Pin owed: shadow.refreshNeverSettles (green expected at Y; a regression pin).
- RA-7 S1 INTRODUCED-if-unfixed · m/src/net/socketClient.ts:110; m/src/experience/playback/playbackServices.ts:70; m/src/auth/authSession.ts:194-202,107-109 · Under local-first, a foreground or a request before the Keychain read lands erases the stored session from disk. Fix: no token at connect = "not ready", never onLoggedOut; onLoggedOut only for a session that really ended (CH:288-289,299). Pin: shadow.tokenlessConnect (RED at Y).
- RA-8 S1 · FIXED @ m/src/auth/authSession.ts:101-111, pinned by authSession.test.ts:75-100.
- RA-9 S1 INTRODUCED-if-unfixed · m/src/net/socketClient.ts:131-132,210-221; be/app/sockets/index.js:42-71 · A refused handshake waits for an outside trigger, so the banner shows down while online. Fix: one single-flight refresh and reopen per refusal, counted by the storm cap; foreground and Retry take the same path; additive `data.code`. Pin: shadow.socketStaleToken (RED at Y), including a deleted account (refused forever) that stays bounded.
- RA-10 S2 · CH:403-406 · RESOLVED IN CHARTER. Pin: useBoot test with a deferred KV; a late record after an age submit is discarded (an adult's old session never opens under a child who just answered).
- RA-11 S0 · m/src/__tests__/prodBootstrap.test.ts · RESOLVED IN CHARTER (CH:264-268). Pin: describe.each over both ignitions; QA-098 amendment.
- RA-12 S2 (from S1) · m/src/__tests__/shadow.socketSessionSwitch.test.ts:110 counts totals · The planted proof is still owed, and C4 adds connection_error. Pin: shadow.socketListenerParity (R24:558-611, unchanged).
- RA-13 S1 · m/src/testing/teardown.ts:169-189,199 · OPEN. The manifest reads only literal `name="…"`, so a route-table navigator is invisible. Pin: teardown.test.tsx planted "a table route without a fixture fails".
- RA-14 S1 · m/android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt:36-37 (forces RTL); the lab has no MainActivity or BootSplash · OPEN as an evidence constraint. Fix: owed hops listed per id in gates.json and proven at the cutover G11e on the real activity. Pin: gates.json (QA-031, QA-037).
- RA-15 S2 · m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:20-23 (no from-history clear) · OPEN. Pin: linking.test.ts; QA-170(p).
- RA-16 S2 · be/app/controllers/integrationsController.js (producer formats) · OPEN. Pin: linking table generated from the producer.
- RA-17, RA-18 S2 · m/src/net/socketClient.ts:53,156,213,229 · OPEN. Pin: connectionDisplay.test.ts.
- RA-19 S2 · m/src/net/apiClient.ts:50-57; be/app/services/auth/tokenService.js:64 · OPEN. A deactivated user's refresh succeeds and the retry 401s, so the session becomes a zombie. Fix: a 401 on the retried request ends the session as dead. Pin: shadow.apiClient401 (RED at Y).
- RA-20 S2 · RESOLVED IN CHARTER (CH:396). Pin: precedence table over all 6 orders → one teardown, one notice of the right kind.
- RA-21 S1 EXPOSED · m/src/auth/auth.ts:165-168 unused by m/src/experience/profile/profileServices.ts:26-44 · OPEN in code, RESOLVED IN CHARTER (CH:307). Pin: sessionTeardown.test.ts "each end reason calls GoogleSignin.signOut once before the token clear; revokeAccess on accountDeleted". The device half is G11P.
- RA-23 S2 · TopBar monogram · OPEN. Pin: monogram.test.ts with Intl.Segmenter deleted; G11e P1-18 on the Hermes release build.
- RA-24 S2 · PageErrorBoundary · OPEN. Pin: a marker message absent from the tree and from console spies.
- RA-45 S0 PRE-EXISTING · FIXED @ m/src/net/socketClient.ts:413-414. The repo-wide guard is owed: shadow.noVitalInLogs (amended below).
- RA-46 S2 PRE-EXISTING · be/app/routes/auth.js:11-17; be/app/middleware/rateLimiter.js:23-25 · OPEN. Pin: backend "refresh does not consume the sign-in budget".
- RA-47 S3 · FIXED @ m/src/net/socketClient.ts:71-77,211-212.
- RA-48 S2 · m/android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt:36-37; m/src/design/v2/motion/useMotionPolicy.ts:27-28 · OPEN. Pin: harness "requested LTR, observed RTL → capture refused".
- RA-49 S3 · G9 madge on the judged head · OPEN.
- RA-117 S1 PRE-EXISTING · m/src/auth/authSession.ts:135-139,203-207 emits `ended`; nothing in m/src subscribes (no `authSession.subscribe` outside tests) · A refresh the server refuses mid-session (a revoked family, reuse detection) clears the tokens and nothing else. v1 stays on the tabs with no session: currentUser is set, the cold writer is attached, and the health lane keeps streaming on its own credential after the session has ended; every REST call then fails. P1 must own the bridge: on `ended{reason:'dead'}`, ENDED → SESSION_DEAD → the teardown (CH:394). `reason:'cleared'` is the teardown's own clear and never starts another. · fix: a single subscription at ignition, unsubscribed on process teardown; reason filter. · pin: shadow.sessionEndBridge (RED until P1 lands); QA-174(p).
- RA-118 S2 INTRODUCED-risk · m/src/auth/authSession.ts:24,194-207 · end() bumps the epoch (:196) before the listeners run (:204), and the event carries no epoch. If C1 adds `epoch: this.epoch` at the emit (CH:236), the event names the NEXT session. "An end of the same epoch is already running" then never matches, so a logout's own clear starts a second teardown and can show "You've been signed out" after a voluntary logout. · fix: capture the epoch before the bump and emit `{type, reason, epoch: endedEpoch}`. · pin: shadow.endedEpoch (RED at Y).
- RA-119 S2 PRE-EXISTING · m/src/auth/authSession.ts:79-81,93,161; m/src/net/socketClient.ts:312-315 · The refresh hold is measured on the wall clock. Set the phone's clock back by N hours during a hold and refresh sends nothing for N hours: the socket stays down and REST 401s while the session "stands". The storm window has the same class. · fix: a monotonic source for the hold, or clamp it (a hold whose remaining time exceeds its own length is over). · pin: shadow.refreshHoldClock (RED at Y); QA-178(p).
- RA-121 S2 INTRODUCED · OR:57-58,74-76 (rulings 10, 14) · No page may enter navigation while a regulated slot it renders shows anything but the final approved text. No guard exists; a route-table entry added at the cutover with a proposed or placeholder AI line, first layer or age notice would ship it. · fix: each regulated key carries a status; the production ROUTE_TABLE accepts a route only if every regulated key it renders is 'approved'; the lab renders 'proposed' only with its "not in force" mark (OR:153). · pin: shadow.regulatedSlots (below); QA-177(p).
- RA-124 S3 · comments at m/src/net/socketClient.ts:178,223,336,351,433; m/src/auth/session.ts:25,43; m/src/auth/authSession.ts:28,46,128; m/src/prodBootstrap.ts:69; m/src/auth/auth.ts:21,53,64 · #309's RA ids collide with this brief's, so a reader can close the wrong finding. · fix: B1 pins and comments cite `B1-RA-<n>`. · pin: none (hygiene).
- RA-125 S2 PRE-EXISTING · be/app/controllers/authController.js:38; m/src/experience/profile/ProfileScreen.tsx:305-306 · A picture stored before #310 is still returned and loaded as a remote image: an outbound request to the provider's image host on each render. It is bounded to accounts created before #310; OR:139 plans the deletion. · fix for B1: P1's avatar reads displayName only. · pin: shadow.noAvatarUrl (below).

STRESS CASES (write RED first where a defect is suspected)
- 20 foregrounds in 10 s with a refused token → ≤ 1 refresh per refusal, bounded opens, no logout.
- A deleted account (handshake refused forever, refresh succeeding, RA-19) → refreshes ≤ the storm cap (5 per 60 s, socketClient.ts:62-63), then stays down and asks for one /me probe; never an unbounded loop.
- Logout, SESSION_DEAD and ACCOUNT_DELETED in all 6 arrival orders → one teardown per epoch, the right notice once (RA-20, RA-118).
- A sign-in tapped while the teardown runs → impossible: `ending` holds `boot` (CH:366); the teardown deadline releases it.
- A Keychain read landing after an age submit → discarded; the tokens are kept for the next launch (CH:405).
- Clock jumps: wall clock back 2 h and forward 2 h during a hold, a banner grace or a notice window → no stretch and no early fire (RA-119, RA-17).
- A 429 with Retry-After 900, an HTTP date, a garbage value and none → hold ≤ 15 min (authSession.ts:53); "unreachable", not offline.
- A captive portal answering 200 HTML to /me and refresh → unavailable, session kept, no install.
- A process kill during the teardown → next launch: the record is gone or intact, never half (one Keychain item); the boot resolves.
- A deep link: 512/513 characters, a trailing slash, duplicate parameters, percent-encoded or uppercase forms, and code/token/state anywhere including the fragment → dropped or a neutral notice; replay from Recents → nothing.
- Activity recreation via a font-scale or locale change mid-boot → one ignition, splash hidden, age and blocked facts kept.

RED-FIRST TESTS (owned by P1)
1. shadow.bootMachine.totality.test.ts (updated to CH:343-420; full source below).
2. shadow.tokenlessConnect.test.ts (updated; RED at Y).
3. shadow.socketStaleToken.test.ts (updated; RED at Y).
4. shadow.socketListenerParity.test.ts (R24:558-611 unchanged; green at Y).
5. shadow.endedEpoch.test.ts (new; RED at Y). 6. shadow.sessionEndBridge.test.ts (new; RED until P1).
7. shadow.refreshHoldClock.test.ts (new; RED at Y). 8. shadow.apiClient401.test.ts (new; RED at Y).
9. shadow.refreshNeverSettles.test.ts (updated for the hold; green expected at Y: a regression pin).
10. shadow.noVitalInLogs.test.ts (amended; result at Y unknown). 11. shadow.regulatedSlots.test.ts (new). 12. shadow.noAvatarUrl.test.ts (new).
13. As R24 items 1–9 (prodBootstrap over both ignitions, sessionTeardown, linking, connectionDisplay, ShellRoot, PageErrorBoundary, MainTabs, monogram), unchanged in substance.

EVIDENCE PLAN (DEC-192)
- jest at B1: the tests above, with real modules over the Q3 fakes (FakeApi, FakeSocketServer, teardown, focus, motion, mutant).
- G11e at B1 (lab, fake ports; the manifest names the AVD, its API level and its GPU renderer): frames P1-01..P1-23 by the column rule at font 1.0, 1.5 and 2.0; 320 dp and ≥600 dp AVDs; LTR only after RA-48.
- G11e at the cutover (real activity, real ports, local evidence backend, OR:98): airplane-mode cold start; a cold start past the TTL (AUTH_ACCESS_TTL=1m on the local backend); `am start -W` deep links (cold, warm, signed out, malformed); `am kill` + Recents; "Don't keep activities"; font_scale 2.0 in the foreground; keyevent 4; TalkBack's own announcement log; a server-side family revoke mid-session (RA-117), with logcat showing the teardown and the lane stopped.
- G11P only (never from an emulator): the 50-transition leak loop, frame timing, cold start ≤ 1000 ms, a real network loss, a deep link on the release build, Google sign-in on the release client, the chooser after an involuntary end (RA-21).

FALSE-GREEN TRAPS
- An app-written P1-20 log proves the call was made, not that TalkBack spoke.
- jest.setup.js:130 makes BootSplash.isVisible resolve false, so a "hide if visible" branch never runs unless the test sets it.
- FakeApi ignores AbortSignal; use a fetch that honours it.
- Modern fake timers fake Date too, so a banner driven by Date.now passes timer tests.
- loginFlow.test.ts mocks `../session` whole (:35-38), so it proves nothing about the token plane.
- A route-table navigator makes assertRouteManifest pass vacuously (RA-13).
- Each of RA-11, RA-12, RA-13 and RA-14.

PROPOSED TESTS (P1) — each file goes in m/src/__tests__/; read as untrusted; only fakes and import bindings may adapt.

=== shadow.bootMachine.totality.test.ts ===
// RA-3, RA-4, RA-127 · QA-106, QA-157, QA-168 (proposed): P1's boot route machine (CH rev 11-24, "P1's boot
// route machine") is total over its fact space and holds invariants 1, 2, 6 and 9. RED until
// src/pages/P1/boot/bootMachine.ts exists. Only the import binding may be adapted; the fact names are the charter's.
export {};

import { resolveBootRoute } from '../pages/P1/boot/bootMachine';

type Facts = Parameters<typeof resolveBootRoute>[0];
type Flags = { uid: string; onboardingSeen: boolean; connectResolved: boolean } | null;
type Shape = { phase: string; session: string; uid: string | null; flags: Flags; age: string; endReason: string };
const A = 'a'.repeat(24);
const B = 'b'.repeat(24);
const INTERACTIVE = new Set(['age', 'ageBlocked', 'signIn', 'onboarding', 'connect', 'main']);
const x = (f: Facts) => f as unknown as Shape;
const patch = (f: Facts, p: Partial<Shape>) => ({ ...(f as object), ...p }) as unknown as Facts;

function factSpace(): Facts[] {
  const out: Facts[] = [];
  for (const phase of ['reading', 'ready'])
    for (const session of ['none', 'active', 'ending'])
      for (const uid of [null, A, B])
        for (const flagsUid of [null, A, B])
          for (const onboardingSeen of [false, true])
            for (const connectResolved of [false, true]) {
              if (flagsUid === null && (onboardingSeen || connectResolved)) continue;
              const flags = flagsUid === null ? null : { uid: flagsUid, onboardingSeen, connectResolved };
              for (const age of ['unasked', 'passed', 'blocked'])
                for (const endReason of ['none', 'loggedOut', 'sessionEnded', 'accountDeleted'])
                  out.push({ phase, session, uid, flags, age, endReason } as unknown as Facts);
            }
  return out;
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
    Object.freeze(o);
  }
  return o;
}

const ALL = factSpace();
const name = (f: Facts) => resolveBootRoute(f).name as string;

describe('shadow · P1 boot route machine · total, pure, and holding its invariants', () => {
  it("the space is the whole product of the charter's fact values (2·3·3·9·3·4)", () => {
    expect(ALL).toHaveLength(1944);
  });

  it('every fact set resolves to a named route without throwing, mutating or varying', () => {
    for (const f of ALL) {
      const frozen = deepFreeze(JSON.parse(JSON.stringify(f)) as Facts);
      const first = resolveBootRoute(frozen);
      expect(typeof first.name).toBe('string');
      expect(resolveBootRoute(frozen)).toStrictEqual(first);
    }
  });

  it('local facts still being read hold the boot route', () => {
    for (const f of ALL) if (x(f).phase === 'reading') expect(name(f)).toBe('boot');
  });

  it('invariant 1 (QA-106): no active session, or no uid, never reaches onboarding, connect or main', () => {
    for (const f of ALL) {
      if (x(f).session === 'active' && x(f).uid !== null) continue;
      expect(['onboarding', 'connect', 'main']).not.toContain(name(f));
    }
  });

  it('invariant 6 (RA-3): while a session is ending, no interactive route shows, age and sign-in included', () => {
    for (const f of ALL) if (x(f).session === 'ending') expect(INTERACTIVE.has(name(f))).toBe(false);
  });

  it('invariant 9 (RA-4): sign-in shows only after the age step passed in this process', () => {
    for (const f of ALL) if (name(f) === 'signIn') expect(x(f).age).toBe('passed');
  });

  it('before sign-in, blocked gives ageBlocked and unasked gives age with the end notice', () => {
    let checked = 0;
    for (const f of ALL) {
      if (x(f).phase !== 'ready' || x(f).session !== 'none') continue;
      if (x(f).age === 'blocked') expect(name(f)).toBe('ageBlocked');
      if (x(f).age === 'unasked') expect(resolveBootRoute(f)).toStrictEqual({ name: 'age', notice: x(f).endReason });
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('an age fact never moves an active session with an identity (an answer never ends or opens a session)', () => {
    for (const f of ALL) {
      if (x(f).phase !== 'ready' || x(f).session !== 'active' || x(f).uid === null) continue;
      const base = resolveBootRoute(patch(f, { age: 'unasked' }));
      expect(resolveBootRoute(patch(f, { age: 'passed' }))).toStrictEqual(base);
      expect(resolveBootRoute(patch(f, { age: 'blocked' }))).toStrictEqual(base);
    }
  });

  it('invariant 2 (QA-157): onboarding only for an active session whose own flags say not seen', () => {
    for (const f of ALL) {
      if (name(f) !== 'onboarding') continue;
      expect(x(f).session).toBe('active');
      expect(x(f).flags).toMatchObject({ uid: x(f).uid, onboardingSeen: false });
    }
  });

  it('main only for the account the flags belong to, with onboarding seen and connect resolved', () => {
    for (const f of ALL) {
      if (name(f) !== 'main') continue;
      expect(x(f).phase).toBe('ready');
      expect(x(f).session).toBe('active');
      expect(x(f).flags).toStrictEqual({ uid: x(f).uid, onboardingSeen: true, connectResolved: true });
    }
  });
});

=== shadow.tokenlessConnect.test.ts ===
// RA-7: a connect attempt before the token plane is read is "not ready", never "the session ended".
// RED at ba8c303: src/net/socketClient.ts:110 calls onLoggedOut, which the app wires to authSession.clear()
// (src/experience/playback/playbackServices.ts:70); with no held pair, clear() still bumps the epoch and resets
// the Keychain (src/auth/authSession.ts:194-202), so the pending bootstrap discards its load (:107-109).
export {};

import { KokonadaSocket } from '../net/socketClient';
import { AuthSession, type TokenPair } from '../auth/authSession';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const intent = () => ({ taps: [], textPrompt: '', activity: null });

describe('shadow · RA-7 · no token yet is not a session end', () => {
  it('connect() and ensureOpen() with no token neither end the session nor open a socket', () => {
    const server = new FakeSocketServer();
    const onLoggedOut = jest.fn();
    const c = new KokonadaSocket({
      createSocket: server.createSocket,
      getAccessToken: () => null,
      refreshToken: jest.fn(async () => null),
      isSessionActive: () => false,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut,
    });
    c.connect();
    c.ensureOpen();
    expect(onLoggedOut).not.toHaveBeenCalled();
    expect(server.sockets).toHaveLength(0);
  });

  it("the app's wiring: a request before the Keychain read lands never wipes the stored session", async () => {
    let land!: (p: TokenPair | null) => void;
    const deps = {
      loadTokens: jest.fn(() => new Promise<TokenPair | null>((r) => { land = r; })),
      saveTokens: jest.fn(async () => {}),
      clearTokens: jest.fn(async () => {}),
      refreshEndpoint: jest.fn(async () => ({ kind: 'unavailable' as const })),
    };
    const session = new AuthSession(deps);
    const server = new FakeSocketServer({ validTokens: ['access-1'] });
    const sock = new KokonadaSocket({ // playbackServices.ts:57-70
      createSocket: server.createSocket,
      getAccessToken: () => session.getAccessToken(),
      refreshToken: () => session.refresh(),
      isSessionActive: () => session.hasSession(),
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: () => { void session.clear(); },
    });
    const boot = session.bootstrap();
    sock.ensureOpen(); // a foreground or a request before the read lands (local-first)
    land({ access: 'access-1', refresh: 'krt-1' });
    await boot;
    expect(deps.clearTokens).not.toHaveBeenCalled();
    expect(session.hasSession()).toBe(true);
    sock.ensureOpen();
    server.flush();
    expect(server.latest().token).toBe('access-1');
    expect(server.latest().state).toBe('connected');
  });
});

=== shadow.socketStaleToken.test.ts ===
// RA-9 · QA-167 (proposed), QA-007: a handshake refused as 'unauthorized' (backend/app/sockets/index.js:42-71)
// is refreshed once and reopened, with no outside trigger. RED at ba8c303: src/net/socketClient.ts:210-221 drops
// the socket and sets needsRefresh, and nothing reopens until a request (:131-132).
export {};

import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)); };

function client(server: FakeSocketServer, first: string, next: () => string | null) {
  let token: string | null = first;
  const refreshToken = jest.fn(async () => { token = next(); return token; });
  const onLoggedOut = jest.fn();
  const c = new KokonadaSocket({
    createSocket: server.createSocket,
    getAccessToken: () => token,
    refreshToken,
    isSessionActive: () => token !== null,
    getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
    onPlaylist: jest.fn(),
    onLoggedOut,
  });
  return { c, refreshToken, onLoggedOut };
}

describe('shadow · RA-9 · a refused handshake refreshes once and reconnects', () => {
  it('cold start on an expired stored token: one refresh, then a connected socket on the fresh token', async () => {
    const server = new FakeSocketServer({ validTokens: ['access-2'] });
    const { c, refreshToken, onLoggedOut } = client(server, 'access-1', () => 'access-2');
    c.connect();
    server.flush(); // access-1 refused → connect_error 'unauthorized'
    await settle();
    server.flush(); // the reopened socket's handshake
    expect(refreshToken).toHaveBeenCalledTimes(1);
    expect(server.latest().token).toBe('access-2');
    expect(server.latest().state).toBe('connected');
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it("a warm return after the token expired: the manager's reconnect is refused, then refreshed once", async () => {
    const server = new FakeSocketServer({ validTokens: ['access-1', 'access-2'] });
    const { c, refreshToken, onLoggedOut } = client(server, 'access-1', () => 'access-2');
    c.connect();
    server.flush();
    server.expire('access-1');
    server.drop();
    server.flush();
    await settle();
    server.flush();
    expect(refreshToken).toHaveBeenCalledTimes(1);
    expect(server.latest().token).toBe('access-2');
    expect(server.latest().state).toBe('connected');
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it('a deleted account (every handshake refused, every refresh "succeeds", RA-19): bounded, never a loop', async () => {
    const server = new FakeSocketServer({ validTokens: [] });
    let n = 0;
    const { c, refreshToken, onLoggedOut } = client(server, 'access-0', () => `access-${(n += 1)}`);
    c.connect();
    for (let i = 0; i < 30; i += 1) { server.flush(); await settle(); }
    expect(refreshToken.mock.calls.length).toBeGreaterThan(0);
    expect(refreshToken.mock.calls.length).toBeLessThanOrEqual(5); // DEFAULT_MAX_AUTH_REFRESHES, socketClient.ts:62
    expect(server.sockets.length).toBeLessThanOrEqual(6);
    expect(onLoggedOut).not.toHaveBeenCalled(); // the session still stands; the shell probes /me (CH C4)
  });
});

=== shadow.endedEpoch.test.ts ===
// RA-118 · QA-174 (proposed): AuthSession's end event names the epoch of the session that ENDED, so the shell can
// tell its own teardown's clear from a new end. RED at ba8c303: src/auth/authSession.ts:24 has no epoch, and
// end() bumps the epoch (:196) before the listeners run (:204).
export {};

import { AuthSession, type RefreshOutcome } from '../auth/authSession';

function make(outcome: RefreshOutcome) {
  return new AuthSession({
    loadTokens: async () => null,
    saveTokens: async () => {},
    clearTokens: async () => {},
    refreshEndpoint: async () => outcome,
  });
}

describe('shadow · RA-118 · the ended event carries the ended epoch', () => {
  it('a dead refresh', async () => {
    const session = make({ kind: 'dead' });
    await session.setSession({ access: 'a1', refresh: 'r1' });
    const ended = session.sessionEpoch();
    const events: unknown[] = [];
    session.subscribe((e) => events.push(e));
    await session.refresh();
    expect(events).toEqual([{ type: 'ended', reason: 'dead', epoch: ended }]);
    expect(session.sessionEpoch()).not.toBe(ended);
  });

  it('a clear()', async () => {
    const session = make({ kind: 'unavailable' });
    await session.setSession({ access: 'a1', refresh: 'r1' });
    const ended = session.sessionEpoch();
    const events: unknown[] = [];
    session.subscribe((e) => events.push(e));
    await session.clear();
    expect(events).toEqual([{ type: 'ended', reason: 'cleared', epoch: ended }]);
  });
});

=== shadow.sessionEndBridge.test.ts ===
// RA-117 · QA-174 (proposed): a refresh the server refuses mid-session starts the teardown, once, as sessionEnded;
// the teardown's own clear() never starts a second one. RED at ba8c303: nothing in src subscribes to AuthSession.
// Only the import binding may adapt (CH: ENDED{reason, epoch} → SESSION_DEAD).
export {};

import { AuthSession } from '../auth/authSession';
import { bindSessionEnd } from '../pages/P1/boot/sessionEnd';

describe('shadow · RA-117 · the shell owns the end signal', () => {
  it('dead → one teardown as sessionEnded; cleared → none; unbinding stops delivery', async () => {
    const session = new AuthSession({
      loadTokens: async () => null,
      saveTokens: async () => {},
      clearTokens: async () => {},
      refreshEndpoint: async () => ({ kind: 'dead' }),
    });
    await session.setSession({ access: 'a1', refresh: 'r1' });
    const startTeardown = jest.fn();
    const unbind = bindSessionEnd(session, startTeardown);
    await session.refresh();
    expect(startTeardown).toHaveBeenCalledTimes(1);
    expect(startTeardown).toHaveBeenCalledWith(expect.objectContaining({ reason: 'sessionEnded' }));
    await session.setSession({ access: 'a2', refresh: 'r2' });
    await session.clear(); // the teardown's own credential clear
    expect(startTeardown).toHaveBeenCalledTimes(1);
    unbind();
    await session.setSession({ access: 'a3', refresh: 'r3' });
    await session.refresh();
    expect(startTeardown).toHaveBeenCalledTimes(1);
  });
});

=== shadow.refreshHoldClock.test.ts ===
// RA-119 · QA-178 (proposed): a wall clock set back during the refresh hold never stretches the hold past its own
// length. RED at ba8c303: src/auth/authSession.ts:93,161 compare the wall clock to holdUntil. If the fix moves the hold
// to a monotonic dependency, inject it here advancing 2001 ms while `now` jumps back; the assertions do not change.
export {};

import { AuthSession } from '../auth/authSession';

describe('shadow · RA-119 · the hold is measured in elapsed time', () => {
  function make() {
    let wall = Date.UTC(2026, 10, 26, 12, 0, 0);
    const refreshEndpoint = jest.fn(async () => ({ kind: 'unavailable' as const }));
    const session = new AuthSession({
      loadTokens: async () => null, saveTokens: async () => {}, clearTokens: async () => {},
      refreshEndpoint, now: () => wall, random: () => 1, // first hold: exactly 2000 ms (BACKOFF_FIRST_MS)
    });
    return { session, refreshEndpoint, move: (ms: number) => { wall += ms; } };
  }

  it('control: inside the hold nothing is sent', async () => {
    const { session, refreshEndpoint, move } = make();
    await session.setSession({ access: 'a1', refresh: 'r1' });
    await session.refresh();
    move(500);
    await session.refresh();
    expect(refreshEndpoint).toHaveBeenCalledTimes(1);
  });

  it('the clock set back two hours, then more than the hold elapses: the next refresh reaches the server', async () => {
    const { session, refreshEndpoint, move } = make();
    await session.setSession({ access: 'a1', refresh: 'r1' });
    await session.refresh();
    move(-2 * 3_600_000);
    move(2_001);
    await session.refresh();
    expect(refreshEndpoint).toHaveBeenCalledTimes(2);
    expect(session.hasSession()).toBe(true);
  });
});

=== shadow.apiClient401.test.ts ===
// RA-5 (remainder), RA-19: through the production singletons. A 401 whose refresh reached no verdict says the
// session was kept (CH C1 `sessionKept`); a 401 on the retry with a just-rotated token ends the session as dead.
// RED at ba8c303: src/net/apiClient.ts:47-57.
export {};

import { apiClient } from '../net/apiClient';
import { authSession } from '../auth/session';
import { BACKEND_URL } from '../health/config';

type Reply = { status: number; body?: unknown };

function serve(routes: Record<string, Reply[]>) {
  const calls: string[] = [];
  (global as any).fetch = jest.fn(async (url: string, init?: { method?: string }) => {
    const p = url.replace(BACKEND_URL, '');
    calls.push(`${init?.method ?? 'GET'} ${p}`);
    const r = routes[p]?.shift();
    if (!r) throw new TypeError('Network request failed');
    return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(), json: async () => r.body ?? {} };
  });
  return calls;
}

beforeEach(async () => { await authSession.clear(); });

describe('shadow · RA-5 / RA-19 · what a 401 means after a refresh', () => {
  it('RA-5: 401, then a 503 refresh → not ok, the session kept, and the result says so', async () => {
    await authSession.setSession({ access: 'a1', refresh: 'r1' });
    serve({ '/api/x': [{ status: 401 }], '/api/auth/refresh': [{ status: 503 }] });
    const res = await apiClient.get('/api/x');
    expect(res.ok).toBe(false);
    expect(authSession.hasSession()).toBe(true);
    expect((res as { sessionKept?: boolean }).sessionKept).toBe(true);
  });

  it('RA-19: 401, refresh 200, the retry 401 → the session ends as dead, once', async () => {
    await authSession.setSession({ access: 'a1', refresh: 'r1' });
    const events: unknown[] = [];
    const off = authSession.subscribe((e) => events.push(e));
    const calls = serve({
      '/api/x': [{ status: 401 }, { status: 401 }],
      '/api/auth/refresh': [{ status: 200, body: { token: 'a2', refreshToken: 'r2' } }],
    });
    const res = await apiClient.get('/api/x');
    off();
    expect(calls).toEqual(['GET /api/x', 'POST /api/auth/refresh', 'GET /api/x']);
    expect(res.ok).toBe(false);
    expect(authSession.hasSession()).toBe(false);
    expect(events).toEqual([expect.objectContaining({ type: 'ended', reason: 'dead' })]);
  });
});

=== shadow.refreshNeverSettles.test.ts ===
// RA-6 · QA-166 (proposed): a refresh that never settles still ends as "unavailable", keeps the pair, and frees the
// single flight. Expected GREEN at ba8c303 (src/auth/session.ts:25-41 bounds it at 15 s): a regression pin, since no
// test drives the deadline path. The fetch honours AbortSignal; FakeApi.never() does not.
export {};

import { AuthSession } from '../auth/authSession';
import { keychainSession } from '../auth/session';

const CEILING_MS = 30_000;
const PAST_FIRST_HOLD_MS = 2_001; // authSession.ts:51 BACKOFF_FIRST_MS: an unavailable answer holds ≤ 2000 ms

describe('shadow · RA-6 · a hung refresh ends and frees the latch', () => {
  afterEach(() => { jest.useRealTimers(); });

  it('settles within the ceiling, keeps the pair, and after the hold a refresh reaches the network again', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const fetchHung = jest.fn((_url: string, init?: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
    }));
    (global as any).fetch = fetchHung;
    const deps = {
      loadTokens: jest.fn(async () => ({ access: 'access-1', refresh: 'krt-1' })),
      saveTokens: jest.fn(async () => {}),
      clearTokens: jest.fn(async () => {}),
      refreshEndpoint: keychainSession.refreshEndpoint,
    };
    const session = new AuthSession(deps);
    await session.bootstrap();

    let settled = false;
    void session.refresh().then(() => { settled = true; }, () => { settled = true; });
    await jest.advanceTimersByTimeAsync(CEILING_MS);
    expect(settled).toBe(true);
    expect(deps.clearTokens).not.toHaveBeenCalled();
    expect(session.getAccessToken()).toBe('access-1');

    await jest.advanceTimersByTimeAsync(PAST_FIRST_HOLD_MS);
    void session.refresh();
    await jest.advanceTimersByTimeAsync(0);
    expect(fetchHung).toHaveBeenCalledTimes(2);
  });
});

=== shadow.noVitalInLogs.test.ts ===
// RA-45 (PRE-EXISTING S0, fixed at src/net/socketClient.ts:413-414) · QA-096, T1: no console call in app source passes
// a vital, a credential or an identifier. A presence check (x != null, typeof x, !x) passes no value and is allowed;
// R24's version flagged socketClient.ts:414. The planted cases prove the walk is not blind.
export {};

import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, parseSource, readSource } from '../testing/guards/sourceFiles';

const CONSOLE = new Set(['log', 'warn', 'info', 'error', 'debug']);
const SENSITIVE = /^(hr|heartRate|liveHr|restingHr|hrv|bpm|beatsPerMinute|spo2|token|accessToken|refreshToken|idToken|identityToken|password|email|userId|uid|displayName|month|year|birthMonth|birthYear)$/i;
const PRESENCE = new Set([ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken]);
const nullish = (n: ts.Node) => n.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(n) && n.text === 'undefined');

function sensitiveNames(node: ts.Node, out: string[]): void {
  if (ts.isBinaryExpression(node) && PRESENCE.has(node.operatorToken.kind) && (nullish(node.left) || nullish(node.right))) return;
  if (ts.isTypeOfExpression(node)) return;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) return;
  if (ts.isIdentifier(node) && SENSITIVE.test(node.text)) out.push(node.text);
  if (ts.isPropertyAccessExpression(node) && SENSITIVE.test(node.name.text)) out.push(node.name.text);
  ts.forEachChild(node, (child) => sensitiveNames(child, out));
}

function offencesIn(source: string, label: string): string[] {
  const sf = parseSource(source, label);
  const found: string[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
      && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'console'
      && CONSOLE.has(n.expression.name.text)) {
      const names: string[] = [];
      for (const arg of n.arguments) sensitiveNames(arg, names);
      if (names.length) found.push(`${label}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} (${[...new Set(names)].join(', ')})`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}

describe('shadow · RA-45 · no log line carries a vital, a credential or an identifier', () => {
  it('planted: a value is flagged, a presence check is not', () => {
    expect(offencesIn("console.log('x', heartRate);", 'planted.ts')).toHaveLength(1);
    expect(offencesIn("console.warn('x', user.email);", 'planted.ts')).toHaveLength(1);
    expect(offencesIn("console.log('x', heartRate != null, typeof token, !uid);", 'planted.ts')).toEqual([]);
  });

  it('every console call in src (tests and the harness excluded) passes none of them', () => {
    const files = walkSources(SRC_ROOT).filter((f) => !isTestFile(f) && !f.split(path.sep).includes('testing'));
    expect(files.length).toBeGreaterThan(100);
    const rel = (f: string) => path.relative(SRC_ROOT, f).split(path.sep).join('/');
    expect(files.flatMap((f) => offencesIn(readSource(f), rel(f)))).toEqual([]);
  });
});

=== shadow.regulatedSlots.test.ts ===
// RA-121 · QA-177 (proposed), owner rulings 10 and 14: no route enters production navigation while a regulated slot it
// renders shows anything but the final approved text. Green while no v2 page is in the route table; it is the gate the
// cutover meets. Only the import bindings may adapt (the copy port's status and the route table's copy keys).
export {};

import { ROUTE_TABLE } from '../app/routeTable';
import { REGULATED_KEYS, copyStatus } from '../app/copy/regulated';

describe('shadow · RA-121 · regulated slots gate navigation', () => {
  it('the regulated set is not empty and names the B1 slots', () => {
    expect(REGULATED_KEYS.length).toBeGreaterThan(0);
    expect(REGULATED_KEYS).toEqual(expect.arrayContaining(['legal.aiDisclosure.short']));
  });

  it('every regulated key a production route renders is approved', () => {
    const offending = ROUTE_TABLE.flatMap((r: { name: string; copyKeys: readonly string[] }) =>
      r.copyKeys.filter((k) => REGULATED_KEYS.includes(k) && copyStatus(k) !== 'approved').map((k) => `${r.name}: ${k}`));
    expect(offending).toEqual([]);
  });
});

=== shadow.noAvatarUrl.test.ts ===
// RA-125: no v2 shell or page reads the provider picture (#310; the stored value is still returned by
// backend/app/controllers/authController.js:38). It fails while src/app or src/pages is missing, so it cannot pass empty.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, readSource } from '../testing/guards/sourceFiles';

describe('shadow · RA-125 · no remote picture in v2', () => {
  it('no file under src/app or src/pages names avatarUrl', () => {
    const roots = ['app', 'pages'].map((d) => path.join(SRC_ROOT, d));
    for (const r of roots) expect(fs.existsSync(r)).toBe(true);
    const files = roots.flatMap((r) => walkSources(r)).filter((f) => !isTestFile(f));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => /\bavatarUrl\b/.test(readSource(f)))).toEqual([]);
  });
});

STABILITY: Read at Y, not run. #309 holds: the tri-state refresh, the bounded refresh, the epoch-guarded bootstrap, the Keychain issue-order chain and socket recovery as single-flight, each pinned by its own suite. Nothing in B1 is pinned yet. Accepted: none.
=== END P1 brief-resilience ===

=== BEGIN P12 brief-resilience ===
P12 · native splash, mark, launcher icon, handoff — resilience constraint brief @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160 | loading: cold start | native splash until the first routed layout plus one frame, or the deadline | splashHandoff.test.ts; G11P median |
| QA-161 | night yes / no / undefined | ground = token per qualifier; undefined reads values/ (dark); no values-night/ defines bootsplash_background | resource test; G11e `cmd uimode night yes|no` pair |
| QA-169(p) | activity recreation (font, locale, density) | a splash shown again is hidden again; one ignition | splashHandoff remount; cutover G11e |
| RA-26 | error: hide throws, rejects or hangs | the latch flips only on a resolved hide; one retry at the deadline; routing is never blocked | splashHandoff.test.ts |
| QA-121 | error: root crash before routing | hide before the fallback renders | splashHandoff.test.ts |
| — | slow: JS late | the deadline hides; windowBackground on the ground means no DayNight flash (RA-31) | resource test |
| QA-010 | reduced motion / still tier | `{fade:false}`; same marker semantics | splashHandoff.test.ts |
| QA-035 | battery saver | low tier: fade 250 ms; marker at the hide call, not resolve | marker fields |
| QA-013 | 200% font | the mark has no Text and no font-scaled geometry | BrandMark test |
| QA-038 | RTL | the mark is not mirrored | BrandMark test; G11e |
| — | width / large screen | mark 128±1 dp centred at any width | G11e P12-01/02 at 320 dp and ≥600 dp |
| QA-161 | themed icon (API 33+) | ic_launcher carries `<monochrome>` | resource test; G11e P12-04 on 34/36 |
| — | 16 KB pages | `zipalign -c -P 16 -v 4`; every .so ELF LOAD ≥ 0x4000; launches on a 16 KB AVD (API 35+) | G11e log in the manifest (allowed from an emulator, OR:162) |

FAILURE MODES
- RA-25 S1 INTRODUCED-if-unfixed · m/android/app/src/main/AndroidManifest.xml:65 (configChanges omits fontScale, locale, layoutDirection and density); m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:22 · OPEN at Y; RESOLVED IN CHARTER on the JS side (CH:416,495). A font or language change recreates the activity, and RNBootSplash's init shows the splash again. A process-wide "hide once" latch then never hides it. Fix: at most one hide per native showing; on every root mount, if isVisible() is true, hide after the first routed layout; idempotent ignition. Pin: splashHandoff.test.ts "remount with the latch set and isVisible true hides again" (set the isVisible mock to true: jest.setup.js:130 resolves false); QA-169(p). Cutover G11e: font_scale 2.0 in the foreground, then `dumpsys activity top` shows no RNBootSplashView.
- RA-26 S2 · hide throws, rejects or never settles · OPEN. Pin as matrix.
- RA-27 S2 · the marker at resolve differs by tier, and `am start -W` TotalTime times the splash · OPEN. Fix: record hideCalledAt, hideResolvedAt, the tier and the reason; QA-160 reads hideCalledAt for reason=routed only. Pin: marker fields; the G11P harness reads a Perfetto slice.
- RA-28 S2 · m/android/app/src/main/res/values/colors.xml:2 is the only definer at Y (#060b11) · the light face splashes dark. Pin: resource test (below).
- RA-29 S2 · drawable-notnight-<dpi>/bootsplash_logo is required, not optional · Pin: resource test (below).
- RA-30 S2 · the S22+ has 4 KB pages, so it cannot fail the 16 KB check · Pin: a G11e step on a 16 KB AVD.
- RA-31 S3 · m/android/app/src/main/res/values/styles.xml AppTheme has no windowBackground on the ground · Pin: resource test (below).
- RA-14 S1 · the lab has no BootSplash · captures P12-01..05 come from the real app variant (BootTheme), never the lab.

STRESS CASES
- Font scale 1.0 → 2.0 → 1.0 in the foreground within 2 s → no stranded splash, one ignition.
- Locale en → he while backgrounded, then resume → recreation; splash hidden; direction applied.
- hide() pending forever (INITIALIZING re-posts every 100 ms) → the deadline routes; the overlay is gone once hide resolves.
- 10 cold starts with the network blackholed → the route resolves (local-first) and the hide marker is reason=routed.
- Process death during the splash → the next launch shows it once.

RED-FIRST TESTS
1. splashHandoff.test.ts (planned module, CH:743): hide after onLayout plus requestAnimationFrame; {fade:false} at still; hide at the deadline; on a root error, hide before the fallback; at most one successful hide per showing; one retry after a throw or rejection; a remount with isVisible true hides again; the marker fields. (QA-160 JS half, QA-169)
2. shadow.bootsplashResources.test.ts (full source below).
3. BrandMark: no Text, no geometry that depends on font scale or direction; decorative next to the wordmark, labelled when alone.
4. The dwell constant imports no motion token (a static check).

EVIDENCE PLAN (DEC-192)
- jest at B1: items 1–4.
- G11e at B1, from the real app variant: P12-01/02 on API 28, 30, 34 and 36 with `cmd uimode night yes|no` (sampled ground = token, mark 128±1 dp); P12-03..05 launcher icons; P12-04 themed icons on 34/36; the 16 KB check.
- G11e at the cutover: P12-07 filmstrips; RA-25's font change; `am kill` + Recents.
- G11P only: a median of 10 cold starts ≤ 1000 ms on the phone at the hide-call marker, routed runs only.

FALSE-GREEN TRAPS
- RA-27: `am start -W` and "Displayed" time the splash.
- RA-28: a unit pin on useTokens says nothing about Android's night resolution.
- RA-30, and RA-14 (no splash in the lab).
- jest.setup.js:130 (isVisible false).

PROPOSED TESTS (P12) — m/src/__tests__/

=== shadow.bootsplashResources.test.ts ===
// RA-28, RA-29, RA-31 · QA-161: the native splash resolves the ground per night qualifier. RED at ba8c303:
// only res/values/colors.xml defines bootsplash_background, there is no values-notnight/, and AppTheme sets no
// windowBackground. The token-equality half (each hex equals the ground token per face) is added with F2.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../testing/guards/productionImports';

const RES = path.join(APP_ROOT, 'android', 'app', 'src', 'main', 'res');
const DENSITIES = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];
const read = (...p: string[]) => fs.readFileSync(path.join(RES, ...p), 'utf8');
const colourIn = (dir: string, name: string): string | null => {
  const f = path.join(RES, dir, 'colors.xml');
  if (!fs.existsSync(f)) return null;
  const m = new RegExp(`<color name="${name}">([^<]+)</color>`).exec(fs.readFileSync(f, 'utf8'));
  return m ? m[1].trim().toLowerCase() : null;
};

describe('shadow · P12 · the splash ground per qualifier', () => {
  it('RA-28: exactly values/ and values-notnight/ define bootsplash_background, and they differ', () => {
    const definers = fs.readdirSync(RES).filter((d) => d.startsWith('values') && colourIn(d, 'bootsplash_background') !== null).sort();
    expect(definers).toEqual(['values', 'values-notnight']);
    expect(colourIn('values', 'bootsplash_background')).not.toBe(colourIn('values-notnight', 'bootsplash_background'));
  });

  it('RA-29: the logo exists at 5 densities in both drawable-<dpi> and drawable-notnight-<dpi>, and each pair differs', () => {
    for (const d of DENSITIES) {
      const dark = path.join(RES, `drawable-${d}`, 'bootsplash_logo.png');
      const light = path.join(RES, `drawable-notnight-${d}`, 'bootsplash_logo.png');
      expect(fs.existsSync(dark)).toBe(true);
      expect(fs.existsSync(light)).toBe(true);
      expect(fs.readFileSync(dark).equals(fs.readFileSync(light))).toBe(false);
    }
  });

  it('RA-31: AppTheme draws its window on a colour both qualifiers define', () => {
    const styles = read('values', 'styles.xml');
    const theme = /<style name="AppTheme"[\s\S]*?<\/style>/.exec(styles)?.[0] ?? '';
    const ref = /<item name="android:windowBackground">@color\/([\w_]+)<\/item>/.exec(theme)?.[1];
    expect(ref).toBeDefined();
    expect(colourIn('values', ref!)).not.toBeNull();
    expect(colourIn('values-notnight', ref!)).not.toBeNull();
  });

  it('QA-161: the adaptive icon carries a monochrome layer', () => {
    expect(read('mipmap-anydpi-v26', 'ic_launcher.xml')).toMatch(/<monochrome\b/);
  });
});

STABILITY: Read at Y, not run. Nothing in P12 is pinned yet. RA-25's native half (configChanges) is routed to the architect; the JS half is required regardless.
=== END P12 brief-resilience ===

=== BEGIN P11 brief-resilience ===
P11 · the age step (P11.age, P11.ageBlocked), sign-in with the terms checkbox — resilience constraint brief @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

Inputs that bind: OR:9 (age before sign-in), OR:13 (the result on the device and the account, cleared at logout), OR:17 (month and year), OR:21 (blocked until the app closes, nothing stored), OR:27 (no age line on P11), OR:126-128 (terms: separate checkbox, version and time stored, 16+ with a parent's consent under 18). The boundary month is owner question O-1 (CH:1118-1120), still OPEN: code must not presume it (T9).

STATE MATRIX — age
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-173(p) | empty | hint shown, Continue hidden (never disabled); no default value | age page test |
| QA-173(p) | partial: month only or year only | hint; the IME done key does not submit | age page test |
| QA-173(p) | invalid: month 0/13, year out of bounds, future | the matching invalid line; nothing submitted | shadow.ageGate |
| QA-173(p) | valid → pass | `age: passed` in process memory; 0 KV, 0 Keychain, 0 requests, 0 logs carrying the input | shadow.ageNoTrace |
| QA-173(p) | valid → block | `ageBlocked` for the process; same zeros; no copy says "yet", none mentions an account | shadow.ageNoTrace |
| RA-127 | remount (font or locale change) | blocked and passed survive (a module store, CH:420) | shadow.ageNoTrace remount case |
| RA-127 | process death | blocked and passed reset to unasked (accepted by OR:21) | shadow.ageNoTrace isolateModules case |
| — | withReason (sessionEnded, accountDeleted) | the end notice once, above the age step | totality "age carries notice" |
| QA-013 | 200% font | fields and lines reflow; no truncation | static check; G11e A-frames at 2.0 |
| QA-038 | RTL | month on the right, year on the left, LTR digits isolated (SP:166,649) | G11e |
| RA-44 | non-ASCII digits, pasted whitespace | normalised (\p{Nd} → ASCII), trimmed | shadow.ageGate |
| RA-44 | device clock wrong (1970, 2000) | "today" floored at the build date; no adult blocked | shadow.ageGate |
| — | offline | the age step needs no network | ageNoTrace (0 requests) |
| — | width 320 / large | the fields keep min widths 96 / 144 (SP:128) | G11e |

STATE MATRIX — sign-in
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-176(p) | terms unticked | no Google sheet, no request; the button's state is explicit and announced | shadow.signInAttestation |
| QA-176(p) | ticked → busy | one Google call, one exchange; ProgressText after 400 ms, never before | signInModel.test.ts |
| QA-009 | slow: exchange hangs | network error at 15 s (auth.ts:25); a late answer installs nothing | loginFlow.test.ts:238; signInModel |
| QA-171(p) | cancelled | silent; 0 requests (auth.ts:102) | loginFlow.test.ts:173 |
| QA-171(p) | IN_PROGRESS | silent, never "Sign-in failed" (today 'unknown', auth.ts:18) | authErrors table |
| QA-171(p) | DEVELOPER_ERROR "10" | a distinct, logged code kind; G11P release key | authErrors table; G11P |
| QA-171(p) | playServices / network / noEmail / rejected / server | the matching key; never `message` | authErrors table; RA-34 guard |
| RA-35 | rateLimited (429, Retry-After up to 900 s) | carries retryAfterSec; the copy promises no fixed duration | authErrors.test.ts |
| QA-175(p) | success | the record is installed only after the server echoes the stored terms version; the age result and the date travel in the exchange | shadow.signInAttestation |
| RA-22 | malformed 200 (no token, no refresh, non-hex id) | persists nothing | shadow.loginResponse |
| QA-017 | process death in the chooser | a fresh graph → age step (unasked), no error | jest.resetModules case |
| QA-008 | error announcement | polite live region; no alert role (v1 uses alert, SignInScreen.tsx:103) and no Alert.alert | SignInPage.test.tsx |
| RA-36 | privacy or terms link fails to open | OPEN_FAILED plus the URL as selectable text; never canOpenURL (<queries> lists only Spotify, AndroidManifest.xml:46-50) | LegalLinks test; G11e P11-09 |
| QA-159, QA-111 | 200% font / RTL | Google image bounds equal at 1.0 and 2.0 (±0.5 dp); not mirrored | G11e |

FAILURE MODES
- RA-22 S2 PARTIAL · m/src/auth/auth.ts:64-68,120-123; m/src/auth/SignInScreen.tsx:42-45; loginFlow.test.ts:88 · A 200 without a token routes in with no session; a non-hex id passes; a missing refresh installs '' and dies 15 min later. Fix: validate the token, the refresh and user.id ^[a-f0-9]{24}$ before any write, otherwise AuthError 'server'; retire loginFlow.test.ts:88 with a signed RETIRE entry (QA-041). Pin: shadow.loginResponse (RED at Y).
- RA-32 S1 · FIXED @ m/src/auth/auth.ts:21-41,48; pinned loginFlow.test.ts:238. The P11 port keeps one constant: 15 s in code, 20 s in CH:849; the architect picks one.
- RA-33 S2 · m/src/auth/auth.ts:12-19; m/src/auth/SignInScreen.tsx:30,37-38; m/jest.setup.js:30-37 · OPEN. Fix: map from string literals equal to the native constants; IN_PROGRESS silent; the latch in the port module. Pin: authErrors table plus a guard that the global mock's statusCodes, if exported, equals the literals.
- RA-34 S2 · m/src/auth/auth.ts:54-56 · OPEN for P11. Pin: a static guard that nothing under src/pages/P11/** reads `.message`; a marker message absent for every kind.
- RA-35 S2 · m/src/auth/authErrors.ts:11-20; auth.ts:52-57; signInWords.ts:13 · OPEN. Pin: a 429 with Retry-After 900 → retryAfterSec 900.
- RA-36 S2 · m/android/app/src/main/AndroidManifest.xml:46-50 · OPEN. Pin: no canOpenURL under src/design/v2/** or src/pages/**.
- RA-37 S1 · CLOSED by owner ruling OR:9 and CH:343-420 (age before any account). Pin: QA-173(p) via shadow.ageNoTrace.
- RA-44 S2 (moved from P10; updated to month and year) · planned m/src/auth/ageGate.ts (CH:153,859) · Fix: an injected "today" floored at the build date, \p{Nd} normalisation, trim, and the boundary-month rule as one exported constant tied to O-1's DEC once decided. Pin: shadow.ageGate.
- RA-120 S1 INTRODUCED · be/app/controllers/authController.js:46 (handleSso reads only deviceToken, platform and client); CH:384-392 (completeSignIn writes the result locally only) · The owner requires the age result on the account (OR:13), and the terms version and time stored (OR:128). As drafted nothing is sent. Any extra field the client adds is silently dropped by the server, the client cannot tell, and a follow-up call after sign-in can be lost to a kill. · fix: the exchange body carries `age:{over16:true,on:'YYYY-MM-DD'}` and `terms:{version}`, never the month or year; the server stores both in the write that creates or updates the account, stamps the time with its own clock, and echoes the stored terms version; the client installs nothing when the echo is missing or differs. Backend half is T4, owner (c), on its own PR; until then the lab runs against the fake port. · pin: shadow.signInAttestation (below); a G7 backend contract test "POST /api/auth/google with client:mobile persists the terms version, a server timestamp and the age result, and rejects a mobile-v2 request without them" (QA-175(p)). NOT VERIFIED until both exist.
- RA-123 S1 INTRODUCED · SP:238-240,849,934 (a reserved terms link only, no checkbox) vs OR:127 · As drafted, every sign-in proceeds without the terms acceptance the owner requires before sign-in. · fix: P11 gains a checkbox state (unticked, ticked) in the port; while unticked, no Google call and no request; the tick survives a remount, resets at process death and at every session end; the version is one constant that the exchange sends and the server echoes. · pin: shadow.signInAttestation "unticked"; SignInPage.test.tsx a11y (checkbox role, checked state announced); QA-176(p).
- RA-127 S2 INTRODUCED · CH:347,420 · "Until the app closes" must mean the process. Swiping from Recents does not always end the process, and a remount (font or locale) must not reset it. · fix: module store, no persistence; documented semantics. · pin: shadow.ageNoTrace remount and isolateModules cases; cutover G11e: block, change font_scale, still blocked; `am force-stop`, then relaunch → asked again.
- RA-21 S1 EXPOSED (device half) · after an involuntary end the next tap may skip the chooser · G11P.

STRESS CASES
- A double tap, a tap during the chooser, and a remount mid-flight → exactly 1 Google call and 1 exchange.
- A captive portal answering 200 HTML → unknown, nothing installed.
- 11 sign-in attempts in 15 min from one IP (the shared limiter, RA-46) → rateLimited with retryAfterSec; refreshes on the same IP are counted.
- Dec 31 23:59:59 and Jan 1 00:00:00 local time for someone born in December 16 years earlier → the boundary rule, deterministic.
- Year '١٩٩٠', '۱۹۹۰', '１９９０', ' 1990\n'; month '０٣'.
- A phone clock at 1970-01-01 → today floored at the build date.
- An under-16 answer, then a second answer of 1990 in the same process → still blocked.
- A Keychain read landing after the age submit (adult A's old session) → discarded (CH:405); the child never reaches A's account.
- Sign-in success whose response lacks the terms echo → nothing installed, the server error key shown.

RED-FIRST TESTS
1. shadow.loginResponse.test.ts (updated, RED at Y; below).
2. shadow.ageGate.test.ts (new; RED until ageGate lands).
3. shadow.ageNoTrace.test.ts (new). 4. shadow.signInAttestation.test.ts (new).
5. authErrors table per RA-33 and RA-35 (QA-171): cancel silent with 0 requests; IN_PROGRESS silent; 400/401 rejected; 422 noEmail; 429 rateLimited with retryAfterSec; 5xx server; a thrown fetch network; "10" distinct.
6. signInModel: single flight in the port; ProgressText after 400 ms on the fake clock; no success screen.
7. SignInPage: one polite announcement, no alert role, focus to the status; order reason notice → wordmark → tagline → first layer → links → checkbox → status → Google button; the image 180×40 inside a ≥180×48 target, exact label "Sign in with Google", no Apple node on Android, no mirroring under RTL; no `.message` read.
8. LegalLinks: a rejection or a synchronous throw → OPEN_FAILED plus the URL; never disabled.
9. Process death in the chooser → age step, no error.

EVIDENCE PLAN (DEC-192)
- jest: items 1–9.
- G11e at B1 (lab, fake SignInPort and fake age port): the age frames (ask states, invalid, blocked, withReason) and the sign-in frames P11-01..12, 02b, 02c and 08b (unticked, ticked, busy, each error); font 2.0 (image bounds ±0.5 dp); RTL (image pixel-equal to the asset); the TalkBack order; P11-09 with the browser disabled (`pm disable-user --user 0 com.android.chrome`).
- G11e at the cutover: the local evidence backend (OR:98) with the backend half of RA-120. A capture of the stored account fields is quoted by kind, never by value.
- G11P only: Google sign-in on the release client (DEVELOPER_ERROR "10" can only show there); a silent cancel by back on the chooser; the Play services dialog; the chooser after an involuntary end (RA-21).

FALSE-GREEN TRAPS
- RA-33: the hand-typed mock constants at loginFlow.test.ts:18-33.
- RA-34.
- A fake SignInPort says nothing about the release key.
- A test that renders the terms checkbox but mocks the port proves no request was gated.
- loginFlow.test.ts:88 pins the access-only install that RA-22 removes.

PROPOSED TESTS (P11) — m/src/__tests__/

=== shadow.loginResponse.test.ts ===
// RA-22 · QA-171 (proposed): a sign-in answer that does not carry a usable session and identity persists nothing and
// routes nowhere. RED at ba8c303 for: no token (auth.ts:120-123 returns the user), a token without a refresh
// (auth.ts:121 installs '', pinned the other way at loginFlow.test.ts:88: retire that pin with a signed RETIRE entry),
// and an id that is not an account id (auth.ts:66 checks only non-empty).
export {};

import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Keychain from 'react-native-keychain';
import { signInWithGoogle } from '../auth/auth';
import { FakeApi } from '../testing/api';

const GOOGLE = '/api/auth/google';
const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };

beforeEach(() => {
  jest.clearAllMocks();
  (GoogleSignin.signIn as jest.Mock).mockResolvedValue({ type: 'success', data: { idToken: 'id-1' } });
});

describe('shadow · RA-22 · sign-in answers that cannot make a session persist nothing', () => {
  it('a cancel resolves null: no request, no session', async () => {
    const api = new FakeApi();
    (global as any).fetch = api.fetch;
    (GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({ type: 'cancelled', data: null });
    await expect(signInWithGoogle()).resolves.toBeNull();
    expect(api.log).toHaveLength(0);
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['no token', { refreshToken: 'krt', user: USER }],
    ['a token without a refresh token', { token: 'acc', user: USER }],
    ['no user', { token: 'acc', refreshToken: 'krt' }],
    ['a user without an id', { token: 'acc', refreshToken: 'krt', user: { displayName: 'D', email: 'd@x.io' } }],
    ["the id 'undefined'", { token: 'acc', refreshToken: 'krt', user: { ...USER, id: 'undefined' } }],
    ['an id that is not 24 hex', { token: 'acc', refreshToken: 'krt', user: { ...USER, id: 'u1' } }],
  ])('a 200 with %s rejects and writes nothing', async (_label, body) => {
    const api = new FakeApi();
    api.on('POST', GOOGLE).reply(200, body);
    (global as any).fetch = api.fetch;
    await expect(signInWithGoogle()).rejects.toBeDefined();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });

  it('a 200 whose body is not JSON (a captive portal) rejects and writes nothing', async () => {
    const api = new FakeApi();
    api.on('POST', GOOGLE).malformedJson(200);
    (global as any).fetch = api.fetch;
    await expect(signInWithGoogle()).rejects.toBeDefined();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });
});

=== shadow.ageGate.test.ts ===
// RA-44 · QA-173 (proposed): the pure age evaluator (CH: src/auth/ageGate.ts) over month and year (owner ruling 3).
// The boundary month is owner question O-1 (OPEN): the test reads the rule from one exported constant and never
// presumes it. RED until the module lands. Only the import bindings may adapt.
export {};

import { evaluateAge, BOUNDARY_MONTH_PASSES, BUILD_DATE_FLOOR } from '../auth/ageGate';

const TODAY = new Date(2026, 10, 15, 12, 0, 0); // 15 Nov 2026, device local time
const boundary = BOUNDARY_MONTH_PASSES ? 'pass' : 'block';

describe('shadow · RA-44 · month and year, evaluated against a trusted today', () => {
  it.each([
    ['born Oct 2010 (16 last month)', { month: '10', year: '2010' }, 'pass'],
    ['born Nov 2010 (the boundary month)', { month: '11', year: '2010' }, boundary],
    ['born Dec 2010', { month: '12', year: '2010' }, 'block'],
    ['born Jan 2011', { month: '1', year: '2011' }, 'block'],
    ['born Jan 1990', { month: '01', year: '1990' }, 'pass'],
  ])('%s', (_l, input, expected) => {
    expect(evaluateAge(input, TODAY)).toBe(expected);
  });

  it.each([
    ['month 0', { month: '0', year: '1990' }],
    ['month 13', { month: '13', year: '1990' }],
    ['a three-digit year', { month: '5', year: '199' }],
    ['a future month', { month: '12', year: '2026' }],
    ['letters', { month: 'ab', year: '1990' }],
    ['empty', { month: '', year: '' }],
  ])('%s is invalid, never a pass or a block', (_l, input) => {
    expect(evaluateAge(input, TODAY)).toBe('invalid');
  });

  it.each([
    ['Arabic-Indic', { month: '٠١', year: '١٩٩٠' }],
    ['Persian', { month: '۰۱', year: '۱۹۹۰' }],
    ['full-width', { month: '０１', year: '１９９０' }],
    ['pasted whitespace', { month: ' 1 ', year: ' 1990\n' }],
  ])('%s digits normalise to the same answer as ASCII', (_l, input) => {
    expect(evaluateAge(input, TODAY)).toBe('pass');
  });

  it('the year boundary in local time: Dec 31 23:59:59 versus Jan 1 00:00:00', () => {
    const dec = { month: '12', year: '2010' };
    expect(evaluateAge(dec, new Date(2026, 11, 31, 23, 59, 59))).toBe(boundary);
    expect(evaluateAge(dec, new Date(2027, 0, 1, 0, 0, 0))).toBe('pass');
  });

  it('a device clock before the build date is floored, so an adult is never blocked by a wrong clock', () => {
    expect(BUILD_DATE_FLOOR.getTime()).toBeGreaterThan(new Date(2026, 0, 1).getTime());
    expect(evaluateAge({ month: '1', year: '1990' }, new Date(1970, 0, 1))).toBe('pass');
    expect(evaluateAge({ month: '1', year: '2000' }, new Date(2000, 5, 1))).toBe('pass');
  });
});

=== shadow.ageNoTrace.test.ts ===
// QA-173 (proposed), RA-127, owner rulings 1, 3 and 4: an answer to the age step leaves no trace: no KV write, no
// Keychain write, no request, no log carrying the input. A block holds for the process (a remount keeps it) and a new
// process asks again. RED until the age port (CH: src/app/ports/age.ts) and P1's store land; only bindings may adapt.
export {};

import * as Keychain from 'react-native-keychain';
import { MMKV } from 'react-native-mmkv';

const LOGS = ['log', 'warn', 'info', 'error', 'debug'] as const;

function spies() {
  const fetchSpy = jest.fn();
  (global as any).fetch = fetchSpy;
  const kv = jest.spyOn(MMKV.prototype as any, 'set');
  const logs = LOGS.map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
  return { fetchSpy, kv, logs };
}

afterEach(() => { jest.restoreAllMocks(); jest.clearAllMocks(); });

describe('shadow · QA-173 · the age step stores and sends nothing', () => {
  it('an under-16 answer: blocked, zeros everywhere, and a second answer in the same process stays blocked', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { bootStore } = require('../pages/P1/boot/bootStore');
      const { fetchSpy, kv, logs } = spies();
      await submit({ month: '6', year: '2020' });
      expect(bootStore.getState().age).toBe('blocked');
      await submit({ month: '6', year: '1990' });
      expect(bootStore.getState().age).toBe('blocked');
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(kv).not.toHaveBeenCalled();
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      for (const s of logs) for (const call of s.mock.calls) expect(JSON.stringify(call)).not.toMatch(/2020|1990/);
    });
  });

  it('a passing answer: passed in memory, with the same zeros until sign-in', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { bootStore } = require('../pages/P1/boot/bootStore');
      const { fetchSpy, kv } = spies();
      await submit({ month: '1', year: '1990' });
      expect(bootStore.getState().age).toBe('passed');
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(kv).not.toHaveBeenCalled();
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
    });
  });

  it('RA-127: a new process (a fresh module graph) asks again', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      await submit({ month: '6', year: '2020' });
    });
    await jest.isolateModulesAsync(async () => {
      const { bootStore } = require('../pages/P1/boot/bootStore');
      expect(bootStore.getState().age).toBe('unasked');
    });
  });
});

=== shadow.signInAttestation.test.ts ===
// RA-120, RA-123 · QA-175, QA-176 (proposed), owner rulings 2, 3, 31 and 33: no sign-in leaves without a passed age
// step and a ticked terms box; the exchange carries the age result, its date and the terms version (never the month
// or year, never a client time); a 200 that does not echo the stored terms version installs nothing. RED until the
// P11 ports land; only bindings may adapt (CH: SignInPort; the terms version constant).
export {};

import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Keychain from 'react-native-keychain';

const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };

function exchangeServer(reply: (body: any) => { status: number; body: unknown }) {
  const bodies: any[] = [];
  (global as any).fetch = jest.fn(async (_url: string, init?: { body?: string }) => {
    const body = JSON.parse(init?.body ?? '{}');
    bodies.push(body);
    const r = reply(body);
    return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(), json: async () => r.body };
  });
  return bodies;
}

beforeEach(() => {
  jest.clearAllMocks();
  (GoogleSignin.signIn as jest.Mock).mockResolvedValue({ type: 'success', data: { idToken: 'id-1' } });
});

describe('shadow · RA-120 / RA-123 · what a sign-in carries and when it may leave', () => {
  it('without a passed age step in this process: 0 Google calls, 0 requests', async () => {
    await jest.isolateModulesAsync(async () => {
      const { signIn } = require('../app/ports/signIn');
      const bodies = exchangeServer(() => ({ status: 500, body: {} }));
      await signIn({ termsAccepted: true });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it('RA-123: with the terms box unticked, no Google sheet opens and no request leaves', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { signIn } = require('../app/ports/signIn');
      await submit({ month: '1', year: '1990' });
      const bodies = exchangeServer(() => ({ status: 500, body: {} }));
      await signIn({ termsAccepted: false });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it('RA-120: the exchange carries the age result, its date and the terms version, and nothing it must not', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { signIn } = require('../app/ports/signIn');
      const { TERMS_VERSION } = require('../legal/terms');
      await submit({ month: '1', year: '1990' });
      const bodies = exchangeServer(() => ({ status: 200, body: { token: 'acc', refreshToken: 'krt', user: USER, terms: { version: TERMS_VERSION } } }));
      await signIn({ termsAccepted: true });
      expect(bodies).toHaveLength(1);
      expect(bodies[0].age).toEqual({ over16: true, on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
      expect(bodies[0].terms).toEqual({ version: TERMS_VERSION });
      expect(JSON.stringify(bodies[0])).not.toMatch(/1990|"month"|"year"|acceptedAt/);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('RA-120: a 200 that does not echo the stored terms version installs nothing', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { signIn } = require('../app/ports/signIn');
      await submit({ month: '1', year: '1990' });
      exchangeServer(() => ({ status: 200, body: { token: 'acc', refreshToken: 'krt', user: USER } }));
      await signIn({ termsAccepted: true });
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
    });
  });
});

STABILITY: Read at Y, not run. Holding today: #309's typed errors, the silent cancel and the bounded exchange (pinned in loginFlow.test.ts). The age step and the terms gate have no code and no pin. O-1 is open (T9).
=== END P11 brief-resilience ===

=== BEGIN P10 brief-resilience ===
P10 · onboarding (three plate steps, the AI line, the reserved consent slot; no age stage) — resilience constraint brief @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

Inputs that bind: SP:1000-1158 (P10 rev 11-24: the age stage removed, SP:1117,1154); F10D ruling 6b (plate anchored) and ruling 9 (PlateEntry opens the list through onOpenList); F10A F1 and F5; OR:57 and OR:74-76 (no placeholder regulated text in navigation); OR:133 (one AI sentence true for all); OR:52-58 (no consent grant before M4; the lab shows only proposed text, no choice buttons). F10A = Kokonada-private/design-v2/F10_G8_hero_architect_rulings_2026-11-25.md; F10D = Kokonada-private/design-v2/F10_G8_hero_designer_rulings_2026-11-25.md; hl:m/ = mobile/KokonadaHealth/ in .claude/worktrees/v2-hero-lab (at 13635c2).

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| — | loading: entry from P11 or boot | the route fade brings the whole page with the AI line; no separate fade (QA-126) | AiDisclosure test |
| QA-087 | empty: step 1, 0 beads | rest glow only; hint; CTA hidden | page test |
| QA-087, QA-090 | partial: 1 bead, 3 beads, a 4th tap evicts the oldest, remove the latest | page-local taps only; at most 3; only the latest removable; screenToCircumplex unchanged | shadow.p10Closure + behaviour test |
| RA-128 | list path (PlateEntry → EmotionListSheet) | the same onPlace and the same cap of 3; back closes the sheet before stepping back; Sheet teardown parity | page test |
| RA-42 | error: KV write of the seen flag fails | completes in memory, shows again next launch, no UI | onboardingPersistence.test.ts |
| QA-072 | error: field builder throws | FieldFallback; the CTA still shows (F1, RA-129); no report call | page test with forced fallback |
| RA-122 | consent slot on (lab dial) | inert: no pressables, no consent API, no copy; plate inert | shadow.p10Closure; slot test |
| — | stale: a seen flag of another uid | ignored (C8 per account) | accountOnboarding.test.ts |
| — | offline | needs no network; emits nothing | behaviour test: FakeSocketServer.received [] |
| — | slow: JS loaded | a late bead exit is compressed, never skipped (hl:m/src/design/v2/components/Bead/beadTimeline.ts:11) | Bead tests in the hero group |
| QA-010, QA-018 | reduced motion / blur / background | still tier: a fixed clock at t*, 0 frame callbacks; blur → 0; background → 0 | motion fake; G11P Perfetto |
| QA-035 | battery saver | low tier; an unanswered power-save reads 'low' (useMotionPolicy.ts:27-28) | motion fake |
| QA-013 | 200% font | step line ≤ 4 lines; content scrolls between fixed rows; no truncation props on the step line, AI line, hint or CTA | static check; G11e P10-D |
| QA-088, QA-110 | RTL | the plate root stays LTR; 4 quadrants plus the centre equal LTR (toStrictEqual); the gesture half is never claimed from the proxy | jest half; G11P Hebrew-locale phone |
| — | width 320 / large | the 560 column; the plate scales by the short side; the plate centre is pixel-equal across steps and the slot (F10D 6b) | G11e P10-N, P10-W |
| QA-086, QA-103 | back | steps 2–3 go to the previous step and keep the beads; step 1 exits with no sign-out; BackHandler subscriptions back to baseline on unmount | page test |

FAILURE MODES
- RA-38 S1 EXPOSED · m/src/onboarding/onboardingStore.ts; m/src/prodBootstrap.ts:57 · RESOLVED IN CHARTER (CH:1024, additive C8; the legacy key deleted only from src/app/firstBoot.ts, CH:1103). Pin: shadow.v1OnboardingPersist (R24:661-765, unchanged; green at Y; AppFlow still takes dwellMs and start, m/src/navigation/AppFlow.tsx:34-40).
- RA-39 S1 · PlateTouch is callbacks-only, with a closure guard at the component (m/src/design/v2/components/PlateTouch/__tests__/plateTouchClosure.test.ts:98-141) · The page-level closure is still owed. Pin: shadow.p10Closure (below) and a behaviour test: 3 taps + Continue + Begin → FakeSocketServer.received is [] and only the per-account seen key is written (QA-172(p)).
- RA-40 S1 · covered at the component level by the AST walk; owed at the page. Pin: shadow.p10Closure.
- RA-41 S1 · m/src/design/v2/clock/fieldClock.ts:66-80 (the caller owns `active`); at Y, FieldView has no `active` input. 13635c2 adds it (hl:m/src/design/v2/field/FieldView.tsx:31; F10A F5). · Fix: P10 passes active = focused && appActive && tier !== 'still', and a fixed clock at t* at still. Pin: motion-fake tests (still, blur, background, tier change → 0 callbacks); G11P.
- RA-42 S2 · SecureStore never throws (it returns false). Pin: onboardingPersistence.test.ts with the real SecureStore over a throwing backend.
- RA-43 S2 · uiautomator dumps never idle while the field runs. Fix: dumps with the field paused; record dumpMode in the manifest; screenshots at the running tier.
- RA-48 S2 · the lab forces RTL (DesignLabActivity.kt:36-37), so no LTR column and no 'full' capture before F3.
- RA-122 S2 INTRODUCED · SP:1036-1039 (two blank 48 dp pills) · If the pills are pressable, or focusable as buttons, TalkBack meets two dead controls, and the lab shows "choice buttons" before M4 against OR:153. · fix: decorative placeholders (not accessible, no onPress); the plate inert while the slot shows; no consent module in the closure. · pin: shadow.p10Closure (bans consent modules); slot render test: 0 accessible actions, onPlace never called.
- RA-126 S2 INTRODUCED · OR:133 · The AI line is one sentence, true for everyone. A branch on consent, link or health state would make it false for one group and reveal that state on screen. · fix: AiDisclosure renders one key with no state input. · pin: render it under every fake-port combination (mood-only, linked, consented, withdrawn) → identical text and node; present in the first render, not a live region, read before the plate.
- RA-128 S2 INTRODUCED · F10D ruling 9 (PlateEntry → onOpenList → EmotionListSheet) · The list is a second way to place points, and it can bypass the cap or the page-local rule if it writes elsewhere. · fix: the sheet calls the same onPlace; back closes the sheet first. · pin: page test "3 list placements + 1 more evicts the oldest; FakeSocketServer.received is []; the Sheet's BackHandler is gone after close".
- RA-129 S1 EXPOSED · F10A F1 ("No CTA starts in fallback"); fixed at 13635c2 (hl:m/src/design/v2/field/FieldView.tsx:27-30), not at Y · In fallback the CTA never shows, so the user can only Skip: onboarding cannot be completed as designed. · fix: merge 13635c2 into the batch before P10's G7. · pin: P10 page test "forced fallback: one tap shows Continue; Begin completes"; NOT VERIFIED at Y.

STRESS CASES
- A seeded tap storm of 60 taps in 3 s → at most 3 beads; the CTA changes ≤ 5 times and flashes ≤ 2 times per second (DEC-174); a late exit is compressed, not skipped; 0 packets to the socket fake.
- Tap, blur, background and return mid-crossfade → 0 frame callbacks while not focused; no dt jump (frameDt clamp).
- A tier change full → still → full mid-life → teardown and re-arm without leaking a frame callback.
- A KV write failing on Begin → onboarding completes in memory; the next launch shows it again.
- Back pressed 10 times fast on step 3 → steps 2, 1, then exit; no sign-out; the beads kept on 2.
- Font 2.0 at 320 dp with the consent slot on → content scrolls; the plate centre fixed.
- Field builder throws on the first frame → fallback, the CTA works, no report call.

RED-FIRST TESTS
1. shadow.p10Closure.test.ts (below; RED until the page lands).
2. The behaviour half of RA-39/RA-128 (taps and list placements → received [], only the seen key written).
3. RA-41 / QA-010 / QA-018 with the QA-046 motion fake.
4. AiDisclosure per RA-126 (QA-126).
5. CommitCTA under a seeded storm (state machine only; pixels are G11P).
6. RA-42 and RA-38: markSeen for a uid that is no longer current never changes the route.
7. Back per the matrix; BackHandler subscriptions to baseline (QA-086, QA-103).
8. QA-088 jest half with the platform fake's isRTL.
9. Font 2.0 static check (QA-013).
10. RA-129 forced-fallback page test.

EVIDENCE PLAN (DEC-192)
- jest: items 1–10.
- G11e at B1 (the lab): S1, S1b, S2, S3 ★; P1, P3, E; C; F at full, low, still and fallback ('full' only after F3 or with power-save forced); D (the AI line at 2.0) ★; R ★ (needs an LTR capture to compare, RA-48); K (the consent slot); L; N; W; filmstrips normal and reduced; taps via `adb shell input tap` at the 4 quadrant points; dumps with the field paused.
- G11P only: the field, ring, dither and never-red over the live field; Perfetto frame timing; QA-088 on a Hebrew-locale phone; 0 Skia frames over 10 s while still or blurred.

FALSE-GREEN TRAPS
- RA-40's import-only walk.
- RA-41 with `active:true`.
- RA-42's throwing KV, a path production never takes.
- RA-43's still-tier dumps.
- The gesture proxy (QA-110), the Skia stub (QA-108), and any "full" capture taken before F3.
- plateReadingOrder.test.tsx models Android, not Android (hl:m/src/design/v2/components/Plate/__tests__/plateReadingOrder.test.tsx:26); the order is proven by a device dump.

PROPOSED TESTS (P10) — m/src/__tests__/ (plus shadow.v1OnboardingPersist from R24:661-765, unchanged)

=== shadow.p10Closure.test.ts ===
// RA-39, RA-40, RA-122, RA-128 · QA-172, QA-156 (proposed): nothing P10's page reaches may write the cold lane, open a
// socket, reach a consent, health, permission or native back door, or persist anything but the per-account seen flag
// through its port. Walks the TypeScript syntax tree of every file in the page's relative closure (the component guard,
// plateTouchClosure.test.ts, covers PlateTouch alone). Planted sources prove the walk is not blind. RED until
// src/pages/P10/OnboardingPage.tsx exists; only ENTRY may adapt.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';

const ENTRY = path.join(SRC_ROOT, 'pages', 'P10', 'OnboardingPage.tsx');
const BANNED_MODULES: readonly RegExp[] = [
  /socket\.io/, /react-native-mmkv/, /react-native-keychain/, /async-storage/, /react-native-ble-plx/,
  /react-native-health-connect/, /(^|\/)(net|health|storage)(\/|$)/, /(^|\/)state\/cold(\/|$)/,
  /socketClient|emotionSlice|laneCommit|secureStore|consent|playbackServices|healthLane/i,
];
const BANNED_RN_NAMES = new Set(['PermissionsAndroid', 'NativeModules', 'TurboModuleRegistry', 'Linking']);
const BANNED_IDENTIFIERS = new Set(['NativeModules', 'TurboModuleRegistry', 'PermissionsAndroid', 'requestPermission', 'requestMultiple', 'emitEmotion']);

type Scan = { modules: string[]; rnNames: string[]; identifiers: string[] };

function scan(source: string, fileName: string): Scan {
  const kind = fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
  const out: Scan = { modules: [], rnNames: [], identifiers: [] };
  const visit = (n: ts.Node) => {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) {
      const spec = n.moduleSpecifier.text;
      out.modules.push(spec);
      const b = ts.isImportDeclaration(n) ? n.importClause?.namedBindings : undefined;
      if (spec === 'react-native' && b && ts.isNamedImports(b)) for (const e of b.elements) out.rnNames.push((e.propertyName ?? e.name).text);
    }
    if (ts.isCallExpression(n) && n.arguments.length > 0 && ts.isStringLiteral(n.arguments[0])) {
      const c = n.expression;
      if ((ts.isIdentifier(c) && c.text === 'require') || c.kind === ts.SyntaxKind.ImportKeyword) out.modules.push(n.arguments[0].text);
    }
    if (ts.isIdentifier(n)) out.identifiers.push(n.text);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

const offences = (s: Scan) => [
  ...s.modules.filter((m) => BANNED_MODULES.some((re) => re.test(m))).map((m) => `module ${m}`),
  ...s.rnNames.filter((n) => BANNED_RN_NAMES.has(n)).map((n) => `react-native ${n}`),
  ...s.identifiers.filter((n) => BANNED_IDENTIFIERS.has(n)).map((n) => `identifier ${n}`),
];

function resolveFile(from: string, spec: string): string {
  const base = path.resolve(path.dirname(from), spec);
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  throw new Error(`${path.relative(SRC_ROOT, from)} names ${spec}, which does not resolve`);
}

function closure(entry: string): Map<string, Scan> {
  const seen = new Map<string, Scan>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    const s = scan(fs.readFileSync(file, 'utf8'), file);
    seen.set(file, s);
    for (const spec of s.modules) if (spec.startsWith('.')) queue.push(resolveFile(file, spec));
  }
  return seen;
}

describe('shadow · P10 · the page keeps its taps and asks for nothing', () => {
  it('the walk sees a real closure that includes the hero group', () => {
    const files = [...closure(ENTRY).keys()].map((f) => path.relative(SRC_ROOT, f).split(path.sep).join('/'));
    expect(files.length).toBeGreaterThan(10);
    expect(files.some((f) => f.includes('design/v2/components/PlateTouch/PlateTouch.tsx'))).toBe(true);
  });

  it('no file in it reaches a banned module, name or identifier', () => {
    const found = [...closure(ENTRY).entries()].flatMap(([f, s]) => offences(s).map((o) => `${path.relative(SRC_ROOT, f)}: ${o}`));
    expect(found).toEqual([]);
  });

  const q = String.fromCharCode(39);
  it.each([
    ['a consent API', 'import { grant } from ' + q + '../../health/consent' + 'Api' + q + ';', 'module'],
    ['the cold lane', 'import { addTap } from ' + q + '../../state/cold/emotion' + 'Slice' + q + ';', 'module'],
    ['the socket client', 'import { kokoSocket } from ' + q + '../../experience/playback/playback' + 'Services' + q + ';', 'module'],
    ['a permission prompt', 'import { Permissions' + 'Android } from ' + q + 'react-native' + q + ';', 'react-native'],
  ])('flags a planted file that reaches %s', (_l, source, kind) => {
    expect(offences(scan(source, path.join(SRC_ROOT, 'pages', 'P10', 'planted.ts'))).some((o) => o.startsWith(kind))).toBe(true);
  });
});

STABILITY: Read at Y, not run. Holding today: the component-level closure guard for PlateTouch and PlateEntry, the field clock's clamp and pause laws (fieldClock.ts:7-12), and v1's persisted onboarding flag (R24 pin, green). Owed at the batch head: 13635c2's FieldView `active` input and fallback starts.
=== END P10 brief-resilience ===

FINDINGS (index; full text inside the page blocks)
- New since R24: RA-117 S1 PRE-EXISTING m/src/auth/authSession.ts:135-139,203-207 (no subscriber); RA-118 S2 INTRODUCED-risk authSession.ts:24,196,204; RA-119 S2 PRE-EXISTING authSession.ts:93,161; RA-120 S1 INTRODUCED be/app/controllers/authController.js:46 and CH:384-392; RA-121 S2 INTRODUCED (rulings 10, 14); RA-122 S2 INTRODUCED SP:1036-1039; RA-123 S1 INTRODUCED SP:238-240,934 vs OR:127; RA-124 S3 (id collision); RA-125 S2 PRE-EXISTING authController.js:38, ProfileScreen.tsx:305-306; RA-126 S2 INTRODUCED (AI line); RA-127 S2 INTRODUCED CH:347,420; RA-128 S2 INTRODUCED (list path); RA-129 S1 EXPOSED (F10A F1, fixed at 13635c2 only).
- New QA proposals (TASKS rows owed; the registry is frozen): QA-174 the end signal reaches one teardown (P0); QA-175 the age result and terms acceptance are recorded with the account, the time on the server (P0); QA-176 no sign-in while the terms box is unticked (P0); QA-177 no route enters navigation with an unapproved regulated slot (P1); QA-178 the refresh hold is measured in elapsed time (P2). QA-165..173 from R24 stand.

BLOCKING IDS: RA-120, RA-123 (INTRODUCED S1: the drafts carry no terms gate, and nothing records the age result and the terms acceptance on the account), RA-129 (EXPOSED S1: P10 needs 13635c2 in the batch). Not blocking but counted by /review-pr step 4 and /page G13, so they must reach the owner: RA-117 (PRE-EXISTING S1, the v1 zombie session after a dead refresh) and RA-45 (PRE-EXISTING S0, FIXED @ socketClient.ts:413-414 with the repo-wide guard owed).

NOT VERIFIED:
- RA-1 S0: the record design under C1/C3. Needs prodBootstrap.test.ts over both ignitions with the mismatched-record case.
- RA-11 S0: QA-098 under local-first. Needs that suite green.
- RA-7 S1: needs shadow.tokenlessConnect green.
- RA-9 S1: needs shadow.socketStaleToken green, then a cutover G11e cold start past the TTL (AUTH_ACCESS_TTL=1m on the local backend) showing a connected socket and no banner past the grace period.
- RA-117 S1: needs shadow.sessionEndBridge green, then a cutover G11e run that revokes the refresh family server-side mid-session, with logcat showing one teardown and the lane stopped.
- RA-120 S1: needs the backend contract test (G7) and shadow.signInAttestation green; the backend half is owner (c), T4.
- RA-123 S1: needs shadow.signInAttestation's unticked case and the P11 spec revision.
- RA-129 S1: needs 13635c2 merged and the P10 forced-fallback test.
- RA-21 S1: needs G11P (the chooser after an involuntary end).
- RA-25 S1: needs a cutover G11e font_scale run with `dumpsys activity top`.
- RA-41 S1: needs G11P Perfetto, 0 Skia frames over 10 s while still or blurred.
- RA-14 S1: needs the cutover G11e on the real activity.
- RA-23 S2: needs G11e P1-18 on the Hermes release build.

PRIOR FINDINGS (R24, 2026-11-24 at 306b746):
- FIXED: RA-6 @ m/src/auth/session.ts:25-41 (pin owed); RA-8 @ m/src/auth/authSession.ts:101-111; RA-32 @ m/src/auth/auth.ts:21-41; RA-45 @ m/src/net/socketClient.ts:413-414 (guard owed); RA-47 @ m/src/net/socketClient.ts:71-77.
- PARTIAL: RA-5 (the apiClient remainder is open); RA-9; RA-12 (now S2); RA-22.
- CLOSED BY RULING: RA-37 (OR:9).
- RESOLVED IN CHARTER, pin owed: RA-1, RA-2, RA-3, RA-4, RA-10, RA-11, RA-20, RA-38, RA-39, RA-40.
- OPEN: RA-7, RA-13, RA-14, RA-15, RA-16, RA-17, RA-18, RA-19, RA-21, RA-23, RA-24, RA-25, RA-26, RA-27, RA-28, RA-29, RA-30, RA-31, RA-33, RA-34, RA-35, RA-36, RA-41, RA-42, RA-43, RA-44 (moved to P11), RA-46, RA-48, RA-49.

PROPOSED TESTS: in full inside each page block. P1: totality, tokenlessConnect, socketStaleToken, endedEpoch, sessionEndBridge, refreshHoldClock, apiClient401, refreshNeverSettles, noVitalInLogs, regulatedSlots, noAvatarUrl. P12: bootsplashResources. P11: loginResponse, ageGate, ageNoTrace, signInAttestation. P10: p10Closure. Carried unchanged from R24: shadow.socketListenerParity (R24:558-611) and shadow.v1OnboardingPersist (R24:661-765).

STABILITY: #309's session and socket fixes hold at Y, each pinned by its own suite (authSession.test.ts, socketClient.test.ts, shadow.socketSessionSwitch.test.ts, loginFlow.test.ts). Nothing in B1 is pinned, because no B1 code exists. Nothing is accepted: every RA stays open until it has a TASKS row and either a charter or spec amendment or its named test.

VERDICT: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 — blocking IDs: RA-120 (P11), RA-123 (P11), RA-129 (P10). P1 and P12 carry no INTRODUCED or EXPOSED S0 or S1 that the 11-24 charter leaves unresolved. Their open S1s (RA-7, RA-9, RA-13, RA-14, RA-21, RA-25) are resolved in the charter and owe their pins before G7.