RUN: Opus 5.5 · effort low · H 118e7fd25b246d41965236c83f5c3ff97d64eb8e · 2026-11-26 UTC (no shell, so no time of day). If the committed record must not name a model, the scribe drops this one line. It is here because my agent file requires it.
EVIDENCE: backend not handed (a pre-build planning brief: no B1 code exists) · mobile not handed (same) · CI on H: not applicable, none handed · NOT EXERCISED: every B1 hop. Nothing for P1, P12, P11 or P10 exists to run. Every statement below comes from reading I (118e7fd25b246d41965236c83f5c3ff97d64eb8e) in `.claude/worktrees/v2-b1` at the cited lines.

COVERING NOTE (outside the markers)

Roots used inside the blocks: `m/` = `mobile/KokonadaHealth/`, `be/` = `backend/`. Code lines are at Y (ba8c303) unless marked "at I". "Charter" means `docs/design-v2/pages/B1/<Pn>/charter.md` at I (R2, G = 45a6c79). Rulings: DEC-194 items 66–80 and DEC-195. This is a delta: text that did not change is carried as it was, and every change is marked (R2).

How the blocks carry text:
- Every matrix row, failure mode, stress case, evidence line and trap that did not change is carried in full.
- Proposed tests that did not change are carried by reference to their exact lines in the committed `brief.md` at I. The scribe keeps those lines verbatim. This is how round 1 carried R24's tests.
- Every proposed test that changed, and every new one, is given in full.

Corrections to my own round-1 tests (R2). Both were binding errors, so the assertions are re-cut and the intent is unchanged:
1. Round 1's `shadow.ageNoTrace` and `shadow.signInAttestation` bound to runtime functions in `src/app/ports/*.ts`. Charter §0.1 makes those files type-only. They now bind to the adapters in `src/app/adapters/`.
2. Those two tests imported `react-native-keychain`, the Google module and MMKV at the top of the file, then required the code under test inside `jest.isolateModulesAsync`. The isolated registry builds fresh mock instances, so every `not.toHaveBeenCalled()` on the outer instance passed whatever the code did. That is a false-green in my own proposal. The R2 sources require every mock inside the isolated scope.

The P1-I B move: the age matrix, B1-RA-44, B1-RA-127 and the tests `shadow.ageGate` and `shadow.ageNoTrace` leave P11's block for P1's. P11's block is now sign-in only.

Status of every round-1 finding. Each one is CLOSED (with the charter section or ruling that closes it), STILL OPEN or CHANGED. "Pin owed" means the closing test is named but has not run, so the hop stays NOT VERIFIED.

From G1 round 1 (verdict 0005):

| RA | Status | Closed by, or what changed |
|---|---|---|
| RA-1 S0 | CLOSED in charter; pin owed | P1 §2 C1 (one validated record), §4 invariant 13 |
| RA-2 | CLOSED | P1 §2 C9; `TEARDOWN_DONE`; item 67 |
| RA-3 | CLOSED | P1 C9 scoped clear; invariant 6 |
| RA-4 | CLOSED | item 66; P1 invariants 9 and 10 |
| RA-5 | CLOSED in charter | P1 C1 `sessionKept` |
| RA-6 | FIXED @ `m/src/auth/session.ts:25-41`; pin owed | — |
| RA-7 | CLOSED in charter | P1 C4 and C5 |
| RA-8 | FIXED | — |
| RA-9 | CLOSED in charter | P1 C4 refusal recovery |
| RA-10 | CLOSED | DEC-195, late facts |
| RA-11 S0 | CLOSED in charter | P1 C2, both ignitions |
| RA-12 | CLOSED in charter | P1 C4, planted dropped detach |
| RA-13 | STILL OPEN | LE's (verdict 0001:99); absent from the R2 charter |
| RA-14 | STILL OPEN | an evidence constraint, P1 §0.2 |
| RA-15 | CLOSED in charter | P1 §2 Native (LA) |
| RA-16, RA-17 | STILL OPEN | — |
| RA-18 | CLOSED | P1-N A, DEC-195 |
| RA-19 | CLOSED in charter | P1 C1 |
| RA-20 | CLOSED | P1 §4 precedence |
| RA-21 | CLOSED in charter | P1 C9; the device half stays G11P |
| RA-22 | CHANGED | bound to `exchangeGoogle`; v1 keeps the defect until the cutover |
| RA-23 | STILL OPEN | — |
| RA-24 | CLOSED in charter; pin owed | P1 §3 |
| RA-25 | CHANGED | the native half is now owned by LA (P1 §2 Native) |
| RA-26, RA-27, RA-30 | STILL OPEN | — |
| RA-28 | CLOSED in charter | P12 slice |
| RA-29 | CHANGED | one vector per face; pin rewritten |
| RA-31 | STILL OPEN | waits on F2's `styles.xml` (P12 §3) |
| RA-32 | CLOSED | P11 C7, 15 s |
| RA-33 | CLOSED in charter | P11 C7 |
| RA-34 | CLOSED in charter; pin owed | P11 §3 |
| RA-35 | CHANGED | now RA-160 |
| RA-36 | STILL OPEN | — |
| RA-37 | CLOSED | by ruling |
| RA-38 | CLOSED | P10 C8, P10-A A |
| RA-39, RA-40 | CLOSED in charter; pins owed | P10 §3 and §5 |
| RA-41 | CHANGED | `active` exists at I (`FieldView.tsx:106,121,258`); pin and G11P owed |
| RA-42, RA-43 | STILL OPEN | pins and evidence rule |
| RA-44 | CHANGED | moved to P1; item 68; the parser and the evaluator are split |
| RA-45 S0 | FIXED; guard owed | — |
| RA-46 | STILL OPEN | — |
| RA-47 | FIXED | — |
| RA-48 | CLOSED | X-LTR A, DEC-195 |
| RA-49 | STILL OPEN | — |
| RA-117 | CLOSED in charter; NOT VERIFIED | P1 C2 |
| RA-118, RA-119 | CLOSED in charter | P1 C1 |
| RA-120 | CHANGED | design closed in P11 C7, LG-B1-1 and the G7 list; reopened in part by RA-154 and RA-161 |
| RA-121 | CLOSED in charter | P1 §0.3; gap RA-158 |
| RA-122 | CLOSED | items 74 and 75, P10 §3; pin re-cut |
| RA-123 | CLOSED | P11 §3, §4, §10; QA-176 |
| RA-124 | CLOSED | P1 §0.4 |
| RA-125 | CLOSED in charter; pin owed | P1 §3 |
| RA-126 | CLOSED | P10 §3, §11 |
| RA-127 | CHANGED | P1 invariant 12; gap RA-159 |
| RA-128 | CLOSED | P10 §3, §7, §11 |
| RA-129 | CLOSED @ `m/src/design/v2/field/FieldView.tsx:27-30` at I | P10 §3, §4, §11; pin owed. The late-exit half moved to the RA-152 precondition (P10 §1) |

From the G4 co-sign (verdict 0010):

| RA | Status | Closed by |
|---|---|---|
| RA-130 | CLOSED | P1 §6 Connection, §8; P1-N A |
| RA-131 | CLOSED | P1 §6 Strip, §12 |
| RA-132 | CLOSED | P1 §3 End notice, §4; P1-K B; item 67 |
| RA-133 | CLOSED | P1 §12 |
| RA-134 | CLOSED | P1-I B; P1 §1, §12 |
| RA-135 | CLOSED | P1 §3, §6, §12 |
| RA-136 | CLOSED | P1 §6, §12 |
| RA-137 | CLOSED | P1 §6; invariant 13 |
| RA-138 | CLOSED | P1 §6, §12 |
| RA-139 | CLOSED | P1 §12 |
| RA-140 | CLOSED | item 66; P1 §4 `AGE_PASSED`, invariant 10 |
| RA-141 | CLOSED | P11 §4, §10; P11-E is the owner's |
| RA-142 | CLOSED | P11 C7 |
| RA-143 | CLOSED | P11 §1, §6 |
| RA-144 | CLOSED | P11 C7, §4; P1 invariant 14; P1 §6 |
| RA-145 | CLOSED | P11 C7 |
| RA-146, RA-147 | CLOSED | P12 §5, §9 |
| RA-148 | CLOSED | P12 slice |
| RA-149 | CLOSED | P12 §4 |
| RA-150 | CLOSED | P10 §3, §4, §11 |
| RA-151 | CLOSED | P10 §3 |
| RA-152 | CLOSED | P10 §1 precondition |
| RA-153 | CLOSED | P10 §7 |

New in round 2. Each finding has an id, a severity on my scale with the brief's P-scale in brackets, and its origin.
- **RA-154 · S1 (P1) · INTRODUCED.** Item 80 is not in the charters. P1 §0.8 lists DEC-194 items up to 79, and P1 §7 and §15 still call O-7 open. P11 LG-B1-1 records only `ageAttestation{over16:true, at}`, and its G7 list pins that.
- **RA-155 · S2 (P2) · INTRODUCED.** The two new refusals arrive on statuses the client already reads as something else: 422 is read as `noEmail` and 409 as `unknown` (`m/src/auth/authErrors.ts:22-28` at I). Nothing pins the client's and the server's `TERMS_VERSION` to one value.
- **RA-156 · S2 (P2) · INTRODUCED.** The refusals must come before `User.create` (`be/app/controllers/authController.js:62`), the push-token save (`:72-77`) and the Identity upsert (`:82-86`), all at I. The G7 cases must count every one of those writes.
- **RA-157 · S2 (P2) · INTRODUCED.** The age guard is placed in `completeSignIn`, which runs after the exchange that creates the account. It has no home before the Google step.
- **RA-158 · S2 (P2) · INTRODUCED.** `PageRoute.regulatedKeys?` is optional (P1 §5), so the RA-121 gate is opt-in.
- **RA-159 · S1 (P1) · INTRODUCED.** Back and Close on a pre-sign-in root do not end the process, so the module store keeps `blocked` and `passed`. Item 76's mistake line is then false, and item 66's shared-phone risk returns.
- **RA-160 · S2 (P2) · INTRODUCED.** The FY-3 clamp to 1–15 s makes the shown wait false. The sign-in limiter's window is 15 min (`be/app/middleware/rateLimiter.js:23-29` at I).
- **RA-161 · S0 (P0) · INTRODUCED.** LG-B1-1 puts its "real mongod" G7 test in `be/tests/auth.controller.test.js`. That file replaces User and Identity with fakes whose `create` stores any field (`:25-81` at I). A path missing from the schema would pass there and be dropped silently in production.

Per page:
- P1: blocking RA-154 and RA-159.
- P11: blocking RA-154 and RA-161.
- P12: nothing blocking.
- P10: nothing blocking.

What I could not verify:
- The R2 specs: I judged the charters against the rulings.
- Whether the QA-165 to QA-178 TASKS rows are filed.
- On a device: whether the JS runtime survives a back exit. RA-159 names the capture that settles it.

=== BEGIN P1 brief-resilience ===
P1 · shell, boot machine, (R2) the pre-sign-in age step (`P1.age`, `P1.ageBlocked`, P1-I B), ignition, session end, connection banner, deep links, error boundary — resilience constraint brief, round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e (round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

Roots: m/ = mobile/KokonadaHealth/; be/ = backend/ (repository-relative). Code lines are at Y unless marked "at I". (R2) "Charter" means docs/design-v2/pages/B1/P1/charter.md at I. QA ids marked (p) are proposals while the registry is frozen; each needs a TASKS row. (R2) Pins and comments cite B1-RA-<n> (charter §0.4).

(R2) Inputs that bind:
- DEC-194 items 66 (memory only), 67 (every end clears), 68 (the boundary month blocks), 69 (recording off until M4), 71, 72, 76 (the mistake line), 78, 79 (the consent box) and 80 (the full consent record);
- DEC-195: P1-I B, P1-K B, P1-L B, P1-N A, late facts, X-LTR A, P1-P B, FY-2.

STATE MATRIX — shell
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160, QA-168(p) | loading: local facts reading | `boot` (native splash) only; no network before the route resolves; the route resolves while the API fake hangs forever | totality test; prodBootstrap local-first "/me never settles" |
| QA-168(p) | loading: Keychain or secure store hung | `boot` within the deadline, then a pre-sign-in route; tokens kept (non-destructive) | useBoot test with a never-resolving loadTokens |
| QA-106 | empty: no session | (R2) `P1.age`, `P1.ageBlocked` or `signIn` only; never onboarding, connect or main | totality inv 1 |
| QA-157 | partial: session, flags of another uid or unread | `boot` until the deadline, then fail toward onboarding, never main | totality inv 2 and the main rule |
| QA-019, QA-165(p) | stale: the stored record's uid ≠ the /me id | SESSION_DEAD before any socket, health, cold-lane or emit work; (R2, RA-137) then `boot` (ending), then `age{notice:'sessionEnded'}` | prodBootstrap local-first "mismatched record" |
| QA-007, QA-167(p) | stale: access token past the 15 min TTL (cold or warm) | one refresh, one reopen, (R2) no down banner past the grace period | shadow.socketStaleToken; cutover G11e TTL run |
| QA-007, QA-166(p) | offline cold start with a session | main; session kept; 0 mints, 0 Health Connect reads; (R2, P1-N A) the cause-neutral down banner after the grace period; Retry single-flight | prodBootstrap local-first offline; G11e airplane mode |
| QA-006 | offline → online flap | hysteresis; no "Back online." on the first connect; capped announcements; monotonic clock | connectionDisplay.test.ts seeded flap |
| RA-18 | (R2, P1-N A) no network, server unreachable, or 429 while the network is up | one cause-neutral down state (`shell.unreachable.*`); no key, glyph or copy claims "offline" | connectionDisplay.test.ts; a static check that `shell.offline.title` and `shell.offline.still` are absent from both catalogs |
| (R2, RA-136) | Try again inside the hold | retry failed, with 0 requests | connectionDisplay.test.ts with the hold fake |
| (R2, RA-136) | storm cap reached | down, plus exactly one /me probe | shadow.socketStaleToken deleted-account case |
| QA-174(p) | error: refresh dead mid-session | one teardown; the `sessionEnded` notice once, (R2, P1-K B) drawn by the age page from `route.notice`; Google sign-out; health lane stopped before resetWarm; (R2, item 67) age reset to unasked | shadow.sessionEndBridge; sessionTeardown race |
| QA-121 | error: render crash | PageErrorBoundary with catalog copy; no Error.message rendered or logged; splash hidden first; (R2, RA-135) on a tab, a pushed screen, a modal and at the root | PageErrorBoundary.test.tsx |
| QA-009-class | slow: /me, refresh or teardown slow | refresh bounded at 15 s (session.ts:28); (R2, C1) REST requests bounded at 15 s; each teardown step bounded at 1500 ms; the ending hold bounded | shadow.refreshNeverSettles; teardown deadline test; apiClient deadline test |
| QA-010, QA-035 | reduced motion / battery saver | route fade → fadeReduced; no frame callback at still; low tier under power save; an unanswered signal reads 'low' (m/src/design/v2/motion/useMotionPolicy.ts:27-28) | motion fake; the manifest records the observed tier |
| QA-013 | 200% font | no numberOfLines, adjustsFontSizeToFit or maxFontSizeMultiplier on nav labels or the banner; a font change at runtime does not strand the splash (P12 RA-25) | static check; cutover G11e font_scale 2.0 |
| QA-038, QA-088 | RTL | tabs and back mirror; banner text start-aligned; (R2) LTR comes from X-LTR | the harness refuses a capture whose requested and observed direction differ |
| QA-028 | width 320 dp | 48 dp targets; (R2, RA-139) the down banner and Try again fit | G11e 320 dp AVD |
| — | large screen (≥600 dp) | the 560 column; chrome rects via useChromeRects | G11e 600 dp AVD |
| (R2, RA-131) | strip | absent; above the NavBar on tabs; at the bottom of pushed screens and of modals with `useChromeRects().strip` clearance; hidden on `showsNowPlaying` | composition-root strip test; G11e |
| QA-017 | process death (any route) | a fresh module graph over the persisted record resolves the same route; no replayed link | jest.resetModules case; cutover G11e am kill + Recents |
| QA-169(p) | activity recreation (remount) | ignition once per process; the machine's facts kept (module store, invariant 12); splash hidden again if shown | ShellRoot remount test |
| QA-170(p), QA-120 | deep link cold, warm, signed out, malformed, replayed from history; (R2, RA-138) held through the age route | held through boot, delivered once on connect/main to its uid, dropped otherwise; the `shell.link.notConnected` notice on main | linking.test.ts; cutover G11e am start |
| QA-086 | back on a root / pushed / modal | root exits (BackHandler false); push pops; modal beforeRemove never prevented; (R2, RA-159) an exit from a pre-sign-in root resets age | MainTabs tests; shadow.ageNoTrace exit case |
| QA-103, QA-018 | blur / unmount of every route | teardown parity per route; 0 frame callbacks while blurred | ROUTE_FIXTURE per route (needs RA-13) |

STATE MATRIX — age (R2, moved from P11 under P1-I B; charter §3, §6, §8)
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-173(p) | empty | the Well holds the hint; Continue absent (never disabled); no default value | age page test |
| QA-173(p) | partial: month only or year only | the hint; the IME done key does not submit | age page test; shadow.ageGate "incomplete" |
| (R2, item 79) | date valid, consent box unticked | the Well keeps the hint; 0 effects | age page test |
| (R2, item 79) | date valid, box ticked | Continue crossfades in, at most one Well change per 400 ms | age page test on the Well clock |
| (R2) | untick after valid; or the date edited to partial or invalid while ticked | Continue leaves; the box keeps its own state | age page test |
| QA-173(p) | invalid.month / invalid.year / invalid.future (FY-2) | one line at a time; nothing submitted | shadow.ageGate |
| QA-173(p) | valid + ticked → pass | `age: passed` in process memory; 0 KV writes, 0 Keychain writes, 0 requests, 0 logs carrying the input; fields and box cleared | shadow.ageNoTrace |
| QA-173(p) | valid + ticked → block | `ageBlocked` for the process; the same zeros; no "yet", threshold, retry or entered values; the item-76 mistake line | shadow.ageNoTrace |
| (R2, item 79) | a submit without `consented` | 0 effects; age stays unasked | shadow.ageNoTrace |
| RA-127 | remount (font or locale change) | blocked, passed and the notice survive (module store, invariant 12) | shadow.ageNoTrace remount case |
| RA-127 | process death | blocked and passed reset to unasked | shadow.ageNoTrace isolateModules case |
| (R2, RA-159) | exit by Close or back on `ageBlocked`, or back on `age` or `signIn`, then a relaunch in the same process | unasked: the mistake line is true, and the next person on the phone is asked | shadow.ageNoTrace exit case; cutover G11e |
| — | with notice: sessionEnded, accountDeleted | drawn by the age page from `route.notice`, once; (R2, item 72) sessionEnded worded without "account" | totality "age carries notice"; copy guard |
| QA-013 | 200% font | fields, lines and the box reflow; no truncation | static check; G11e A-frames at 2.0 |
| QA-038 | RTL | month on the right, year on the left, LTR digits isolated | G11e |
| RA-44 | non-ASCII digits, pasted whitespace | normalised (\p{Nd} → ASCII), trimmed | shadow.ageGate |
| RA-44 | device clock wrong (1970, 2099) | (R2, charter §2) today floored at the committed date and capped at floor + 3 years; no adult blocked | shadow.ageGate |
| (R2, regulatory P11-2) | year bounds | `[trusted year − 120, trusted year]`, never the threshold | shadow.ageGate |
| — | offline | the age step needs no network | shadow.ageNoTrace (0 requests) |
| — | width 320 / large | the fields keep their min widths | G11e |
| (R2, items 73 and 78) | privacy, controller and contact rows; open failed | `openURL` only; the contact receives exactly the constant; OPEN_FAILED plus the URL as selectable text; never canOpenURL | exact-string pin; LegalLinks test |

FAILURE MODES (id · severity · origin · where · what happens · fix · pin; (R2) status at I)
- RA-1 S0 · m/src/auth/authSession.ts:7-10,141-147 · (R2) CLOSED in charter (§2 C1: one record {v:2, access, refresh, uid, age?}, validated; §4 invariant 13). Pin owed: QA-165; prodBootstrap.test.ts over both ignitions, case "mismatched record → never main as A, 0 health requests, 0 emits".
- RA-2 S1 · (R2) CLOSED (C9 "the record goes with the tokens, so the age pass goes too"; TEARDOWN_DONE; item 67). Pin: sessionTeardown.test.ts "every end reason clears the record (uid and age result) before clearCurrentUser".
- RA-3 S1 · (R2) CLOSED (C9 clear scoped to the ended epoch; invariant 6). Pin: totality inv 6; a race test with a deferred disposePlayer and a sign-in inside the window.
- RA-4 S1 · (R2) CLOSED by item 66 and invariants 9 and 10. Pin: totality test (1944 facts).
- RA-5 S1 (remainder) · m/src/net/apiClient.ts:47-49 · (R2) CLOSED in charter (C1 `sessionKept:true`). Pin: shadow.apiClient401.
- RA-6 S1 · FIXED @ m/src/auth/session.ts:25-41,76-80 and authSession.ts:163-166. Pin owed: shadow.refreshNeverSettles.
- RA-7 S1 · m/src/net/socketClient.ts:110 · (R2) CLOSED in charter (C4 "a tokenless connect() means not ready"; C5). Pin: shadow.tokenlessConnect (RED at Y).
- RA-8 S1 · FIXED @ m/src/auth/authSession.ts:101-111.
- RA-9 S1 · (R2) CLOSED in charter (C4 refusal recovery; LG-B1-2's `data.code` optional). Pin: shadow.socketStaleToken (RED at Y).
- RA-10 S2 · (R2) CLOSED by DEC-195 (late facts never re-route the running process). Pin: useBoot test with a deferred KV.
- RA-11 S0 · (R2) CLOSED in charter (C2: every QA-098 case over both ignitions). Pin: describe.each over both ignitions.
- RA-12 S2 · (R2) CLOSED in charter (C4: a planted dropped detach). Pin: shadow.socketListenerParity (R24:558-611, unchanged).
- RA-13 S1 · m/src/testing/teardown.ts:169-189,199 · (R2) STILL OPEN; the R2 charter does not name it, and verdict 0001:99 gives it to LE. Pin: teardown.test.tsx planted "a table route without a fixture fails".
- RA-14 S1 · the lab has no MainActivity or BootSplash · STILL OPEN as an evidence constraint (charter §0.2). Each owed hop is listed by id in gates.json (QA-031, QA-037) and proven at the cutover G11e.
- RA-15 S2 · m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:20-26 at I · (R2) CLOSED in charter (§2 Native, LA). Pin: linking.test.ts; QA-170(p).
- RA-16 S2 · STILL OPEN. Pin: a linking table generated from the producer.
- RA-17 S2 · m/src/net/socketClient.ts:156,213,229 · STILL OPEN. Pin: connectionDisplay.test.ts.
- RA-18 S2 · (R2) CLOSED by P1-N A (one cause-neutral down state; charter §6, §8).
- RA-19 S2 · (R2) CLOSED in charter (C1: a 401 on the retried request ends the session as dead). Pin: shadow.apiClient401.
- RA-20 S2 · CLOSED (charter §4 precedence). Pin: a precedence table over all 6 orders.
- RA-21 S1 EXPOSED · (R2) CLOSED in charter (C9 `signOutProvider`, retiring deadList.ts:10). Pin: sessionTeardown.test.ts. The device half is G11P.
- RA-23 S2 · TopBar monogram · STILL OPEN. Pin: monogram.test.ts with Intl.Segmenter deleted; G11e on the Hermes release build.
- RA-24 S2 · (R2) CLOSED in charter (§3: a message is never rendered or logged). Pin owed: a marker message absent from the tree and from the console spies.
- RA-44 S2 (R2: moved from P11) · planned m/src/auth/ageGate.ts and m/src/pages/P1/age/ageInput.ts · (R2) CHANGED. The boundary month is ruled (item 68: it blocks). The charter splits the parser (FY-2's three invalid lines; `incomplete` is never invalid) from the evaluator (a boolean over a trusted today, floored and capped at floor + 3 years), and `yearBounds()` hides the threshold. Pin: shadow.ageGate (R2, below).
- RA-45 S0 PRE-EXISTING · FIXED @ m/src/net/socketClient.ts:413-414. The repo-wide guard is owed: shadow.noVitalInLogs.
- RA-46 S2 PRE-EXISTING · be/app/routes/auth.js:11-17; be/app/middleware/rateLimiter.js:23-29 at I · STILL OPEN (LG-B1-2 is optional). Pin: backend test "refresh does not consume the sign-in budget".
- RA-47 S3 · FIXED.
- RA-48 S2 · (R2) CLOSED by X-LTR A, its own PR before any G8d (charter §0.2).
- RA-49 S3 · G9 madge on the judged head · STILL OPEN.
- RA-117 S1 PRE-EXISTING · m/src/auth/authSession.ts:135-139,203-207 · (R2) CLOSED in charter (C2: one subscription at ignition; dead → ENDED → SESSION_DEAD; cleared never starts another). Pin: shadow.sessionEndBridge; the cutover revoke capture (§12).
- RA-118 S2 · (R2) CLOSED in charter (C1: the ended epoch is captured before the bump). Pin: shadow.endedEpoch.
- RA-119 S2 PRE-EXISTING · (R2) CLOSED in charter (C1: a monotonic source for the hold and the storm window). Pin: shadow.refreshHoldClock.
- RA-121 S2 · (R2) CLOSED in charter (§0.3 statuses; the ROUTE_TABLE gate), with a gap (RA-158). Pin: shadow.regulatedSlots (R2, below).
- RA-124 S3 · (R2) CLOSED (charter §0.4).
- RA-125 S2 PRE-EXISTING · (R2) CLOSED in charter (§3 Avatar). Pin: shadow.noAvatarUrl.
- RA-127 S2 (R2: moved from P11) · (R2) CHANGED. Invariant 12 adopts the module store and "a new process asks again", but that does not make "closing the app" true (RA-159). Pin: shadow.ageNoTrace remount and isolateModules cases.
- RA-154 S1 (P1) INTRODUCED (R2) · charter §0.8 (DEC-194 items only to 79), §7 ("whether the age consent also needs a consent record … is O-7"), §15 (O-7 open), §4 `AGE_PASSED{attestation}` = `{over16:true, on}`.
  - What happens: item 80 rules a full consent record for the age consent once recording is on: purpose, text version, language and text hash, as item 53. The attestation P1 holds carries none of these, so the record cannot be built at M4 from what the device kept. P11's LG-B1-1 then records `{over16, at}` alone.
  - Fix:
    - Close O-7 by item 80 in §7 and §15, and add item 80 to §0.8.
    - `AGE_PASSED` carries `{over16:true, consent:{version, language, hash}}`, where `hash` is over the exact text shown with the box (the regulatory-researcher names which keys it covers). It stays in memory under the same zeros (invariant 10).
    - P11 sends it only while the recording switch is on (RA-154 in P11's block).
  - Pin: shadow.signInAttestation (P11, R2) "switches on" cases; the be shadow.ssoAttestation case.
- RA-158 S2 (P2) INTRODUCED (R2) · charter §5 `PageRoute{…, regulatedKeys?}`.
  - What happens: the RA-121 gate reads only what a route declares. A route that omits `regulatedKeys` passes with `age.notice` or `legal.aiDisclosure.short` still `proposed`, so the gate is opt-in.
  - Fix: `regulatedKeys` is required and derived from each page's `copy/keys.ts` (each key classed N or R). A test asserts that every route's set equals its page's R keys, and the gate refuses a planted undeclared key.
  - Pin: shadow.regulatedSlots (R2, below).
- RA-159 S1 (P1) INTRODUCED (R2) · charter §4 invariant 12 (a module store; only "a new process" asks again), §6 Age blocked ("Close does what back does"; the mistake line "closing and reopening the app asks again", item 76), §9 ("roots, including age and ageBlocked, exit the app"); m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:12-34 at I (no back override).
  - What happens: back on a root, and so Close, exits through the default handler. On API 31 and above the system moves the task to the back. Below that the activity finishes, and the process and its JS runtime stay. Either way the module store keeps `blocked`.
    - A person who answered by mistake follows the owner's line, presses Close, reopens, and is blocked again; the line is false.
    - The same holds for `passed`. Back on `signIn` exits, and the next person who opens the app on that phone lands on sign-in without being asked: item 66's shared-phone risk, through memory instead of disk.
    - `am force-stop` (round 1's pin) cannot catch this.
  - Fix: define "closing" as the exit path. On Close or back from `age`, `ageBlocked` or `signIn`, dispatch a pre-sign-in exit that resets `age` to `unasked` before the default handler runs. Optionally reset on an activity destroy that is not a configuration change, a native signal from MainActivity (LA, J6). A remount by font or locale (no exit) still keeps `blocked`. The architect specifies the event. The ruling's wording stands, and the build is made to match it.
  - Pin: shadow.ageNoTrace "RA-159" cases (below), plus the age page test that presses Close and fires hardware back through the BackHandler fake.
  - Device: cutover G11e. (1) Block, press Close, relaunch from the launcher with no force-stop: asked again. (2) Pass, press back on sign-in, relaunch: age, not sign-in. (3) Block, change font_scale: still blocked. NOT VERIFIED until those run.

STRESS CASES (write RED first where a defect is suspected)
- 20 foregrounds in 10 s with a refused token → ≤ 1 refresh per refusal, bounded opens, no logout.
- A deleted account (handshake refused forever, refresh succeeding, RA-19) → refreshes ≤ the storm cap (5 per 60 s), then down and (R2) exactly one /me probe; never an unbounded loop.
- Logout, SESSION_DEAD and ACCOUNT_DELETED in all 6 arrival orders → one teardown per epoch, the right notice once (RA-20, RA-118).
- A sign-in tapped while the teardown runs → impossible: `ending` holds `boot`; the teardown deadline releases it.
- A Keychain read landing after an age submit → discarded; the tokens are kept for the next launch.
- Clock jumps: wall clock back 2 h and forward 2 h during a hold, a banner grace or a notice window → no stretch and no early fire (RA-119, RA-17).
- A 429 with Retry-After 900, an HTTP date, a garbage value and none → hold ≤ 15 min; (R2) the one down state.
- A captive portal answering 200 HTML to /me and refresh → unavailable, session kept, no install.
- A process kill during the teardown → next launch: the record gone or intact, never half; the boot resolves.
- A deep link: 512/513 characters, a trailing slash, duplicate parameters, percent-encoded or uppercase forms, code/token/state anywhere including the fragment → dropped or a neutral notice; replay from Recents → nothing.
- Activity recreation via a font-scale or locale change mid-boot → one ignition, splash hidden, age and blocked facts kept.
- (R2, RA-159) Block, Close, relaunch; pass, back on sign-in, relaunch; block, font_scale 2.0 → asked, asked, still blocked.
- (R2, item 79) 10 box toggles in 1 s with a valid date → the Well settles to the box's last state. A Continue press while the Well still shows Continue but the box is already unticked → 0 effects (the submit reads `consented` from the box at press time, never from the Well).
- (R2) An under-16 answer, then a second answer of 1990 in the same process → still blocked.
- (R2) Device clock at 1970-01-01 and at 2099 → floored and capped; an adult passes either way.

RED-FIRST TESTS (owned by P1)
1. shadow.bootMachine.totality.test.ts (unchanged; P1/brief.md:376-491).
2. shadow.tokenlessConnect.test.ts (unchanged; :492-558).
3. shadow.socketStaleToken.test.ts (unchanged; :559-631).
4. shadow.socketListenerParity.test.ts (R24:558-611, unchanged).
5. shadow.endedEpoch.test.ts (unchanged; :632-671).
6. shadow.sessionEndBridge.test.ts (unchanged; :672-704). (R2) The subscription lives in C2's ignition, so the `bindSessionEnd` binding may adapt to it.
7. shadow.refreshHoldClock.test.ts (unchanged; :705-744).
8. shadow.apiClient401.test.ts (unchanged; :745-797).
9. shadow.refreshNeverSettles.test.ts (unchanged; :798-841).
10. shadow.noVitalInLogs.test.ts (unchanged; :842-898).
11. shadow.regulatedSlots.test.ts (R2, below).
12. shadow.noAvatarUrl.test.ts (unchanged; :921-941).
13. (R2, moved from P11) shadow.ageGate.test.ts (R2, below).
14. (R2, moved from P11) shadow.ageNoTrace.test.ts (R2, below).
15. As R24 items 1–9 (prodBootstrap over both ignitions, sessionTeardown, linking, connectionDisplay, ShellRoot, PageErrorBoundary, MainTabs, monogram), unchanged in substance.
16. (R2) The age page test: the box gates Continue, the box is cleared on submit and unmount, Close and back dispatch the RA-159 exit, and the contact `openURL` gets the exact constant.

EVIDENCE PLAN (DEC-192)
- jest at B1: the tests above, with real modules over the Q3 fakes.
- G11e at B1 (lab, fake ports; the manifest names the AVD, its API level and its GPU renderer):
  - the shell frames by the column rule at font 1.0, 1.5 and 2.0; 320 dp and ≥600 dp AVDs; LTR after X-LTR;
  - (R2) the age ask, consent box and IME states on API 30, 34 and 36, with 3-button and gesture navigation on 36;
  - the blocked state; with-notice frames.
- G11e at the cutover (real activity, real ports, local evidence backend):
  - airplane-mode cold start; a cold start past the TTL; `am start -W` deep links (including one held through the age route);
  - `am kill` + Recents; "Don't keep activities"; font_scale 2.0 in the foreground; keyevent 4; TalkBack's own log;
  - a server-side family revoke mid-session, with logcat showing one teardown and the lane stopped (RA-117);
  - (R2, RA-159) the three exit-and-relaunch runs above.
- G11P only (never from an emulator): the 50-transition leak loop, frame timing, cold start ≤ 1000 ms, a real network loss, a deep link on the release build, Google sign-in on the release client, the chooser after an involuntary end (RA-21).

FALSE-GREEN TRAPS
- An app-written announcement log proves the call was made, not that TalkBack spoke.
- jest.setup.js:130 makes BootSplash.isVisible resolve false.
- FakeApi ignores AbortSignal.
- Modern fake timers fake Date too.
- loginFlow.test.ts mocks `../session` whole (:35-38).
- A route-table navigator makes assertRouteManifest pass vacuously (RA-13).
- RA-11, RA-12, RA-13, RA-14.
- (R2) `am force-stop` proves a new process asks again; it says nothing about Close or back (RA-159).
- (R2) A mock imported at the top of a file that tests inside `jest.isolateModules` is a different instance from the one the code under test sees, so `not.toHaveBeenCalled()` passes vacuously. Require every mock inside the isolated scope.
- (R2) shadow.regulatedSlots passes on an empty route table; only its planted case carries the gate before the cutover.

PROPOSED TESTS (P1) — m/src/__tests__/; read as untrusted; only fakes and import bindings may adapt. Unchanged sources are as listed above, verbatim at their lines in docs/design-v2/pages/B1/P1/brief.md at I.

=== shadow.ageGate.test.ts (R2) ===
// B1-RA-44 · QA-173 (proposed); DEC-194 items 3 and 68. Moved to P1 (P1-I B). The evaluator src/auth/ageGate.ts (a
// normalised month and year plus a trusted today give a boolean; the boundary month blocks) and the page's parser
// src/pages/P1/age/ageInput.ts (FY-2: three invalid lines; partial input is incomplete, never invalid). RED until
// both land. Only the import bindings and export names may adapt.
export {};

import { isOver16, trustedToday, yearBounds, AGE_CLOCK_FLOOR } from '../auth/ageGate';
import { parseAge } from '../pages/P1/age/ageInput';

const TODAY = new Date(2026, 10, 15, 12, 0, 0); // 15 Nov 2026, device local time
const BOUNDS = yearBounds(TODAY);
const THREE_YEARS_MS = 3 * 366 * 24 * 3_600_000;

describe('shadow · B1-RA-44 · month and year against a trusted today', () => {
  it.each([
    ['born Oct 2010 (16 last month)', 10, 2010, true],
    ['born Nov 2010 (the boundary month, item 68: blocks)', 11, 2010, false],
    ['born Dec 2010', 12, 2010, false],
    ['born Jan 2011', 1, 2011, false],
    ['born Jan 1990', 1, 1990, true],
  ])('%s', (_l, month, year, expected) => {
    expect(isOver16({ month, year }, TODAY)).toBe(expected);
  });

  it('the year boundary in local time: Dec 31 23:59:59 versus Jan 1 00:00:00', () => {
    expect(isOver16({ month: 12, year: 2010 }, new Date(2026, 11, 31, 23, 59, 59))).toBe(false);
    expect(isOver16({ month: 12, year: 2010 }, new Date(2027, 0, 1, 0, 0, 0))).toBe(true);
  });

  it.each([
    ['month 0', { month: '0', year: '1990' }, 'month'],
    ['month 13', { month: '13', year: '1990' }, 'month'],
    ['letters in the month', { month: 'ab', year: '1990' }, 'month'],
    ['a three-digit year', { month: '5', year: '199' }, 'year'],
    ['a year below the 120-year floor', { month: '5', year: String(BOUNDS.min - 1) }, 'year'],
    ['a year after this one', { month: '1', year: String(BOUNDS.max + 1) }, 'year'],
    ['a later month of this year', { month: '12', year: '2026' }, 'future'],
  ])('%s is one invalid line, never a pass or a block', (_l, raw, reason) => {
    expect(parseAge(raw, TODAY)).toEqual({ kind: 'invalid', reason });
  });

  it.each([
    ['empty', { month: '', year: '' }],
    ['month only', { month: '5', year: '' }],
    ['year only', { month: '', year: '1990' }],
  ])('%s is incomplete: the hint, no invalid line', (_l, raw) => {
    expect(parseAge(raw, TODAY)).toEqual({ kind: 'incomplete' });
  });

  it.each([
    ['Arabic-Indic', { month: '٠١', year: '١٩٩٠' }],
    ['Persian', { month: '۰۱', year: '۱۹۹۰' }],
    ['full-width', { month: '０１', year: '１９９０' }],
    ['pasted whitespace', { month: ' 1 ', year: ' 1990\n' }],
  ])('%s digits normalise to the ASCII answer', (_l, raw) => {
    expect(parseAge(raw, TODAY)).toEqual({ kind: 'valid', month: 1, year: 1990 });
  });

  it('the trusted today is floored at the committed date and capped at the floor plus 3 years', () => {
    expect(AGE_CLOCK_FLOOR.getTime()).toBeGreaterThan(new Date(2026, 0, 1).getTime());
    expect(trustedToday(new Date(1970, 0, 1)).getTime()).toBe(AGE_CLOCK_FLOOR.getTime());
    expect(trustedToday(new Date(2099, 0, 1)).getTime()).toBeLessThanOrEqual(AGE_CLOCK_FLOOR.getTime() + THREE_YEARS_MS);
    expect(isOver16({ month: 1, year: 1990 }, trustedToday(new Date(1970, 0, 1)))).toBe(true);
  });

  it('regulatory P11-2: yearBounds is 120 years up to this year and carries nothing of the threshold', () => {
    expect(BOUNDS).toStrictEqual({ min: 2026 - 120, max: 2026 });
  });
});

=== shadow.ageNoTrace.test.ts (R2) ===
// B1-RA-127, B1-RA-159 · QA-173 (proposed); DEC-194 items 4, 66, 67, 76 and 79. An answer leaves no trace (no KV
// write, no Keychain write, no request, no log carrying the input); a submit without the consent tick does nothing;
// a block or a pass survives a remount; an exit from a pre-sign-in root, or a new process, asks again. Every mock is
// required inside the isolated registry: a top-level import would be another instance and every
// `not.toHaveBeenCalled` would pass vacuously. RED until P1's age adapter and boot store land. Only the bindings may
// adapt: the adapter's module and export, the store's module and export, and the exit event's name.
export {};

const LOGS = ['log', 'warn', 'info', 'error', 'debug'] as const;

function load() {
  const Keychain = require('react-native-keychain');
  const { MMKV } = require('react-native-mmkv');
  const fetchSpy = jest.fn();
  (global as any).fetch = fetchSpy;
  const kv = jest.spyOn(MMKV.prototype as any, 'set');
  const logs = LOGS.map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
  const { ageAdapter } = require('../app/adapters/ageAdapter');
  const { bootStore } = require('../pages/P1/boot/useBoot');
  const zeros = () => {
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(kv).not.toHaveBeenCalled();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  };
  return { submit: (a: { month: string; year: string; consented?: boolean }) => ageAdapter.submit(a), bootStore, logs, zeros };
}

afterEach(() => { jest.restoreAllMocks(); jest.clearAllMocks(); });

describe('shadow · QA-173 · the age step stores and sends nothing, and closing the app asks again', () => {
  it('an under-16 answer: blocked, zeros everywhere, and a second answer in the same process stays blocked', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, bootStore, logs, zeros } = load();
      await submit({ month: '6', year: '2020', consented: true });
      expect(bootStore.getState().age).toBe('blocked');
      await submit({ month: '6', year: '1990', consented: true });
      expect(bootStore.getState().age).toBe('blocked');
      zeros();
      for (const s of logs) for (const call of s.mock.calls) expect(JSON.stringify(call)).not.toMatch(/2020|1990/);
    });
  });

  it('a passing answer: passed in memory, with the same zeros until sign-in', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, bootStore, zeros } = load();
      await submit({ month: '1', year: '1990', consented: true });
      expect(bootStore.getState().age).toBe('passed');
      zeros();
    });
  });

  it('item 79: a submit without the consent tick has no effect at all', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, bootStore, zeros } = load();
      await submit({ month: '1', year: '1990' });
      await submit({ month: '6', year: '2020', consented: false });
      expect(bootStore.getState().age).toBe('unasked');
      zeros();
    });
  });

  it('RA-127: a remount keeps the answer, and a new process asks again', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = load();
      await submit({ month: '6', year: '2020', consented: true });
      expect(require('../pages/P1/boot/useBoot').bootStore.getState().age).toBe('blocked'); // a remount: same graph
    });
    await jest.isolateModulesAsync(async () => {
      expect(require('../pages/P1/boot/useBoot').bootStore.getState().age).toBe('unasked');
    });
  });

  it.each([
    ['a block, then Close on the blocked page', { month: '6', year: '2020' }],
    ['a pass, then back on sign-in', { month: '1', year: '1990' }],
  ])('RA-159: %s, then a relaunch in the same process: asked again', async (_l, answer) => {
    await jest.isolateModulesAsync(async () => {
      const { submit, bootStore } = load();
      await submit({ ...answer, consented: true });
      expect(bootStore.getState().age).not.toBe('unasked');
      bootStore.dispatch({ type: 'PRE_SIGN_IN_EXIT' }); // what Close and back on a pre-sign-in root dispatch
      expect(bootStore.getState().age).toBe('unasked');
    });
  });
});

=== shadow.regulatedSlots.test.ts (R2) ===
// B1-RA-121, B1-RA-158 · QA-177 (proposed); DEC-192 rulings 9 and 12; DEC-194 item 74. A route enters production
// navigation only when every regulated key its page renders is 'approved', and no route can leave a key out of its
// declared set (an optional `regulatedKeys` makes the gate opt-in). A reservedPlace that renders nothing has no key.
// While the route table holds no page (B1 is lab-only), cases 2 and 3 pass on an empty table; case 4 plants. Only the
// import bindings may adapt: the route table, the gate, the catalog status and each page's declared copy keys.
export {};

import { ROUTE_TABLE, acceptRoute } from '../app/routeTable';
import { REGULATED_KEYS, copyStatus } from '../app/copy/regulated';
import { PAGE_COPY_KEYS } from '../app/copy/pageKeys';

type Key = { key: string; cls: 'N' | 'R' };
type Route = { name: string; regulatedKeys: readonly string[] };
const declaredR = (name: string) =>
  ((PAGE_COPY_KEYS as Record<string, Key[]>)[name] ?? []).filter((k) => k.cls === 'R').map((k) => k.key).sort();

describe('shadow · B1-RA-121 / B1-RA-158 · regulated slots gate navigation', () => {
  it('the regulated set names the B1 slots', () => {
    expect(REGULATED_KEYS).toEqual(expect.arrayContaining(['legal.aiDisclosure.short', 'age.notice', 'age.consent.label', 'signIn.parental']));
  });

  it('every production route declares exactly the regulated keys its page renders', () => {
    for (const r of ROUTE_TABLE as readonly Route[]) expect([...r.regulatedKeys].sort()).toEqual(declaredR(r.name));
  });

  it('every regulated key a production route renders is approved', () => {
    const offending = (ROUTE_TABLE as readonly Route[]).flatMap((r) =>
      r.regulatedKeys.filter((k) => copyStatus(k) !== 'approved').map((k) => `${r.name}: ${k}`));
    expect(offending).toEqual([]);
  });

  it('planted: the gate refuses a proposed key and a route that leaves out a key its page declares', () => {
    const approved = () => 'approved' as const;
    const proposed = () => 'proposed' as const;
    expect(acceptRoute({ name: 'planted', regulatedKeys: ['age.notice'] }, { statusOf: proposed, declaredR: ['age.notice'] })).toBe(false);
    expect(acceptRoute({ name: 'planted', regulatedKeys: [] }, { statusOf: approved, declaredR: ['age.notice'] })).toBe(false);
    expect(acceptRoute({ name: 'planted', regulatedKeys: ['age.notice'] }, { statusOf: approved, declaredR: ['age.notice'] })).toBe(true);
  });
});

STABILITY: Read at I, not run. #309 holds: the tri-state refresh, the bounded refresh, the epoch-guarded bootstrap, the Keychain issue-order chain and socket recovery as single-flight, each pinned by its own suite. The R2 charter resolves every round-1 P1 S1 in design, and each owes its named pin before G7. Accepted: none. Open blockers: RA-154, RA-159.
=== END P1 brief-resilience ===

=== BEGIN P12 brief-resilience ===
P12 · native splash, mark, launcher icon, handoff — resilience constraint brief, round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e (round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

(R2) Inputs that bind: DEC-195 P12-A to P12-E, P12-G, P12-H A (one vector source), P12-I A (one vector per face under `drawable/` and `drawable-notnight/`), P12-J no.

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160 | loading: cold start | the native splash until the first routed layout plus one frame, or the deadline; (R2, charter §4) the first route is `age`, `onboarding`, `connect` or `main`, never `signIn` or `ageBlocked` | splashHandoff.test.ts; G11P median |
| QA-161 | night yes / no / undefined | ground = token per qualifier (#030C15 / #EFF7F8); undefined reads values/ (dark); no values-night/ defines bootsplash_background | resource test; G11e `cmd uimode night yes\|no` pair |
| QA-169(p) | activity recreation (font, locale, density) | a splash shown again is hidden again; one ignition; (R2, RA-147) en → he while backgrounded, then resume: no RNBootSplashView, direction applied | splashHandoff remount; cutover G11e |
| RA-26 | error: hide throws, rejects or hangs | the latch flips only on a resolved hide; one retry at the deadline; routing never blocked | splashHandoff.test.ts |
| QA-121 | error: root crash before routing | hide before the fallback renders | splashHandoff.test.ts |
| — | slow: JS late | the deadline hides; windowBackground on the ground means no DayNight flash (RA-31; (R2) needs F2's styles.xml first) | resource test |
| QA-010 | reduced motion / still tier | `{fade:false}`; same marker semantics | splashHandoff.test.ts |
| QA-035 | battery saver | low tier: fade 250 ms; the marker at the hide call, not at resolve | marker fields |
| QA-013 | 200% font | the mark has no Text and no font-scaled geometry | BrandMark test |
| QA-038 | RTL | the mark is not mirrored; (R2) its direction-identity half needs an LTR shot (X-LTR) | BrandMark test; G11e |
| — | width / large screen | (R2, RA-146) the mark 128 ± 1 dp, centred, at 320 dp and ≥600 dp | G11e P12-01/02 @320 and @600 |
| QA-161 | themed icon (API 33+) | ic_launcher carries `<monochrome>` | resource test; G11e P12-04 on 34/36 |
| — | 16 KB pages | `zipalign -c -P 16 -v 4`; every .so ELF LOAD ≥ 0x4000; launches on a 16 KB AVD (API 35+) | G11e log in the manifest (allowed from an emulator) |
| (R2) | one vector per face on API 26–30 and 31+ | the same drawable resolves on both splash paths | G11e P12-01/02 on API 28 and 30 as well as 34 and 36 |

FAILURE MODES
- RA-25 S1 · m/android/app/src/main/AndroidManifest.xml:65; MainActivity.kt:22 at I · (R2) CHANGED. The JS half stays required. The native half (`configChanges`) now has an owner, LA (P1 charter §2 Native). Pin: splashHandoff.test.ts "remount with the latch set and isVisible true hides again" (set the isVisible mock to true); QA-169(p). Cutover G11e: font_scale 2.0 and (R2) an en → he locale change, then `dumpsys activity top` shows no RNBootSplashView.
- RA-26 S2 · STILL OPEN. Pin as matrix.
- RA-27 S2 · STILL OPEN. Fix: record hideCalledAt, hideResolvedAt, the tier and the reason; QA-160 reads hideCalledAt for reason=routed only. Pin: marker fields; the G11P harness reads a Perfetto slice.
- RA-28 S2 · (R2) CLOSED in charter (slice: values/colors.xml #030C15 and a new values-notnight/colors.xml #EFF7F8). Pin: resource test.
- RA-29 S2 · (R2) CHANGED by P12-I A. The density PNGs are deleted under J14 in favour of one vector per face. Pin: the resource test's RA-29 case is rewritten (below): exactly `drawable/` and `drawable-notnight/` hold `bootsplash_logo.xml`, each a `<vector>`, the two differ, and no other `drawable*` directory holds any `bootsplash_logo.*`.
- RA-30 S2 · STILL OPEN. Pin: a G11e step on a 16 KB AVD.
- RA-31 S3 · STILL OPEN. (R2) It depends on F2's `styles.xml`, which lands before the splash captures (charter §3). Pin: resource test.
- RA-14 S1 · the lab has no BootSplash · captures P12-01..05 come from the real app variant, never the lab.
- RA-146..RA-149 · (R2) CLOSED (charter §4, §5, §9, slice).

STRESS CASES
- Font scale 1.0 → 2.0 → 1.0 in the foreground within 2 s → no stranded splash, one ignition.
- Locale en → he while backgrounded, then resume → recreation; splash hidden; direction applied.
- hide() pending forever → the deadline routes; the overlay is gone once hide resolves.
- 10 cold starts with the network blackholed → the route resolves (local-first) and the hide marker is reason=routed.
- Process death during the splash → the next launch shows it once.
- (R2) A cold start inside a process that already passed the age step (RA-159 path) → `age` after the R2 fix, never `signIn`.

RED-FIRST TESTS
1. splashHandoff.test.ts (planned module): hide after onLayout plus requestAnimationFrame; {fade:false} at still; hide at the deadline; on a root error, hide before the fallback; at most one successful hide per showing; one retry after a throw or rejection; a remount with isVisible true hides again; the marker fields.
2. shadow.bootsplashResources.test.ts (R2, below). It also serves as the re-pinned scripts/brand/__tests__/bootsplash.test.ts case the charter names.
3. BrandMark: no Text, no geometry that depends on font scale or direction; decorative next to the wordmark, labelled when alone.
4. The dwell constant imports no motion token (a static check).

EVIDENCE PLAN (DEC-192)
- jest at B1: items 1–4.
- G11e at B1, from the real app variant:
  - P12-01/02 on API 28, 30, 34 and 36 with `cmd uimode night yes|no`, and (R2) at 320 dp and ≥600 dp;
  - P12-03..05 launcher icons, with the API 28 round mask in the adaptive capture;
  - P12-04 themed icons on 34/36;
  - the 16 KB check.
- G11e at the cutover: the handoff filmstrips; RA-25's font change; (R2) the locale change; `am kill` + Recents.
- G11P only: a median of 10 cold starts ≤ 1000 ms at the hide-call marker, routed runs only.

FALSE-GREEN TRAPS
- RA-27: `am start -W` and "Displayed" time the splash.
- RA-28: a unit pin on useTokens says nothing about Android's night resolution.
- RA-30, and RA-14 (no splash in the lab).
- jest.setup.js:130 (isVisible false).
- (R2) A density PNG left in any `drawable-<dpi>/` directory beats the vector at that density. A test that checks only that the vector exists passes over it.

PROPOSED TESTS (P12) — m/src/__tests__/

=== shadow.bootsplashResources.test.ts (R2) ===
// B1-RA-28, B1-RA-29, B1-RA-31 · QA-161. (R2, P12-I A) One vector per face under drawable/ and drawable-notnight/,
// and no density bitmap left to beat it. RED at 118e7fd: only res/values/colors.xml defines bootsplash_background,
// the logo is five density PNGs, and AppTheme sets no windowBackground (RA-31 waits on F2's styles.xml).
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../testing/guards/productionImports';

const RES = path.join(APP_ROOT, 'android', 'app', 'src', 'main', 'res');
const read = (...p: string[]) => fs.readFileSync(path.join(RES, ...p), 'utf8');
const colourIn = (dir: string, name: string): string | null => {
  const f = path.join(RES, dir, 'colors.xml');
  if (!fs.existsSync(f)) return null;
  const m = new RegExp(`<color name="${name}">([^<]+)</color>`).exec(fs.readFileSync(f, 'utf8'));
  return m ? m[1].trim().toLowerCase() : null;
};
const logoFilesIn = (dir: string) => fs.readdirSync(path.join(RES, dir)).filter((f) => /^bootsplash_logo\./.test(f)).sort();

describe('shadow · P12 · the splash ground and mark per qualifier', () => {
  it('B1-RA-28: exactly values/ and values-notnight/ define bootsplash_background, and they differ', () => {
    const definers = fs.readdirSync(RES).filter((d) => d.startsWith('values') && colourIn(d, 'bootsplash_background') !== null).sort();
    expect(definers).toEqual(['values', 'values-notnight']);
    expect(colourIn('values', 'bootsplash_background')).not.toBe(colourIn('values-notnight', 'bootsplash_background'));
  });

  it('B1-RA-29: exactly drawable/ and drawable-notnight/ hold the logo, each one vector, and the two differ', () => {
    const holders = fs.readdirSync(RES).filter((d) => d.startsWith('drawable') && logoFilesIn(d).length > 0).sort();
    expect(holders).toEqual(['drawable', 'drawable-notnight']);
    for (const d of holders) expect(logoFilesIn(d)).toEqual(['bootsplash_logo.xml']);
    const dark = read('drawable', 'bootsplash_logo.xml');
    const light = read('drawable-notnight', 'bootsplash_logo.xml');
    expect(dark).toMatch(/<vector\b/);
    expect(light).toMatch(/<vector\b/);
    expect(dark).not.toBe(light);
  });

  it('B1-RA-31: AppTheme draws its window on a colour both qualifiers define', () => {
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

STABILITY: Read at I, not run. Nothing in P12 is pinned yet. RA-25's native half now has an owner (LA). The JS half is required regardless. No blocker.
=== END P12 brief-resilience ===

=== BEGIN P11 brief-resilience ===
P11 · sign-in with the terms checkbox (R2: the `signIn` route only; the age step is P1's under P1-I B) — resilience constraint brief, round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e (round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

(R2) Inputs that bind:
- DEC-194 items 1, 2, 31, 32, 33, 66, 69 (the switches are off until M4), 70 (`signIn.parental`), 77 and 80;
- DEC-195 FY-1 / P11-H A (the Well hides the button until the box is ticked; every settled frame of the button at opacity 1 and native scale), FY-3 / P11-G A, P11-A, P11-B and P11-C;
- P11-E and O-6 are the owner's (T4, (c)).

STATE MATRIX — sign-in
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-176(p) | terms unticked | no Google sheet, no request; the Well keeps the hint in the button's place | shadow.signInAttestation |
| QA-176(p) | ticked | the button crossfades in (≤ 1 change per 400 ms); every settled frame at opacity 1 and native scale, pixel-equal to the asset | G11e on API 36 |
| (R2) | untick after tick, then a press during the fade-out | 0 Google calls (the press reads the box, never the Well's lagging state) | SignInPage test on the Well clock |
| QA-176(p) | ticked → busy | one Google call, one exchange; ProgressText after 400 ms, never before; it ends only on the port's typed outcome | signInModel.test.ts |
| QA-009 | slow: exchange hangs | `network` at 15 s (C7); no page timer; a late answer installs nothing | loginFlow.test.ts:238; signInModel |
| QA-171(p) | cancelled | silent; 0 requests | loginFlow.test.ts:173 |
| QA-171(p) | IN_PROGRESS | silent, never an error | authErrors table |
| QA-171(p) | DEVELOPER_ERROR "10" | (R2, C7) `generic` copy, plus a log code (no payload) that tells it apart; G11P release key | authErrors table; G11P |
| QA-171(p) | playServices / network / noEmail / rejected / server | the matching key; never `message` | authErrors table; the `.message` static guard |
| (R2, RA-155) | 422 `attestation_required` / 409 `terms_version_mismatch` | their own kinds, never `noEmail` or `unknown` | shadow.authRefusalCodes |
| RA-35 → (R2) RA-160 | rateLimited (429; Retry-After up to 900 s, authLimiter's 15 min window) | the wait shown is true, and no Google call while it runs | authErrors.test.ts; signInModel |
| QA-175(p) | success, switches at their defaults | v1's body ({idToken, platform, client}); no echo required; installs | shadow.signInAttestation |
| QA-175(p) | (R2) success, switches on | the body carries termsVersion, ageAttestation {over16:true} and (RA-154) the age consent's version, language and hash; never the month, the year or a client time; installs only when every field sent is echoed exactly | shadow.signInAttestation |
| RA-141 | (R2) success without an echo, or with a different one | installs nothing; `signIn.error.server` | shadow.signInAttestation |
| RA-22 / RA-144 | (R2) malformed 200 (no token, no refresh, an id that is not 24 hex, non-JSON) | `exchangeGoogle` is `server` and writes nothing | shadow.loginResponse (R2) |
| (R2, RA-157) | the sign-in adapter called without a pass in this process | 0 Google calls, 0 requests, 0 accounts | shadow.signInAttestation |
| QA-017 | process death in the chooser | a fresh graph → P1's age route (unasked), no error (P1 invariant 14) | jest.resetModules case |
| (R2, RA-159) | back on sign-in (exit), then a relaunch in the same process | P1's age route, never sign-in | P1 shadow.ageNoTrace |
| QA-008 | error announcement | polite live region; no alert role and no Alert.alert | SignInPage.test.tsx |
| RA-36 | privacy or terms link fails to open | OPEN_FAILED plus the URL as selectable text; never canOpenURL | LegalLinks test; G11e P11-09 |
| (R2, item 70) | `signIn.parental` at its budget (EN ≤ 90, HE ≤ 100) at font 2.0 | reflows between the first layer and the terms row; no truncation | G11e at 2.0 |
| QA-159, QA-111 | 200% font / RTL | Google image bounds equal at 1.0 and 2.0 (±0.5 dp); not mirrored | G11e |

FAILURE MODES
- RA-22 S2 · (R2) CHANGED. C7 makes the new `exchangeGoogle` side-effect-free: a malformed 200 installs nothing and maps to `server`. v1's `signInWithGoogle` keeps its behaviour until the cutover (C7), so its defect (m/src/auth/auth.ts:120-123, pinned the wrong way by loginFlow.test.ts:88) is PRE-EXISTING and retires with v1. Charter §10's jest list does not name the pin. Fix: add shadow.loginResponse (R2, bound to exchangeGoogle) to §10. Pin: below.
- RA-32 S1 · (R2) CLOSED (C7: 15 s; no page timer).
- RA-33 S2 · (R2) CLOSED in charter (C7: literals owned by authErrors.ts; IN_PROGRESS silent; a guard on the global mock). Pin: the authErrors table plus the mock guard.
- RA-34 S2 · (R2) CLOSED in charter (§3: nothing reads `message`). Pin owed: a static guard that nothing under src/pages/P11/** reads `.message`.
- RA-35 S2 · (R2) CHANGED → RA-160.
- RA-36 S2 · STILL OPEN. Pin: no canOpenURL under src/design/v2/** or src/pages/**.
- RA-37 S1 · CLOSED by ruling (item 1).
- RA-44, RA-127 · (R2) moved to P1's block (P1-I B).
- RA-120 S1 · (R2) CHANGED. The design is closed in the charter: C7 echo-and-refuse (client half), LG-B1-1 (server half: 409 on a mismatch, server-clock `at`, the recording switch, `REQUIRE_SIGNUP_ATTESTATION` at the cutover), and the G7 list. Two parts reopen: the contract misses item 80 (RA-154), and the G7 test as placed cannot catch a dropped path (RA-161). Pin: shadow.signInAttestation (R2) and be shadow.ssoAttestation (below). NOT VERIFIED until both run.
- RA-123 S1 · (R2) CLOSED (charter §3 Terms box, §4, §8, §10; QA-176). Residual accepted in round 1: the tick is cleared on unmount.
- RA-141..RA-145 · (R2) CLOSED (C7, §1, §4, §10; P1 invariant 14).
- RA-21 S1 EXPOSED (device half) · after an involuntary end the next tap may skip the chooser · G11P (charter §10).
- RA-154 S1 (P1) INTRODUCED (R2) · charter §2 LG-B1-1 ("ageAttestation:{over16:true} is recorded as ageAttestation{over16:true, at}"), the G7 list ("attestation while recording is on: persists {over16:true, at}"), C7 (the adapter sends only `ageAttestation` and `termsVersion`).
  - What happens: item 80 requires a full consent record for the age consent once recording is on: purpose, text version, language and text hash. As chartered, the M4 PR flips the switch and stores `{over16, at}` alone. The G7 test then passes on exactly that, so nothing catches the gap, and the account cannot show what the person consented to.
  - Fix:
    - The exchange carries `ageConsent:{version, language, hash}` with `ageAttestation`, only while the recording switch is on.
    - The server stores purpose, version, language, hash and a server-clock `at` in the same write that creates or updates the account. If the record lives in its own collection, both are written in one transaction or neither.
    - The server echoes `ageConsent:{version}`, the client refuses to install without that echo, and `REQUIRE_SIGNUP_ATTESTATION` covers it.
    - The G7 list gains the case; T4, owner (c).
  - Pin: shadow.signInAttestation "switches on" cases; be shadow.ssoAttestation "B1-RA-154".
- RA-155 S2 (P2) INTRODUCED (R2) · m/src/auth/authErrors.ts:22-28 at I; LG-B1-1 (409 `terms_version_mismatch`; 422 while `REQUIRE_SIGNUP_ATTESTATION`).
  - What happens: the client reads the kind from the status alone. A 422 attestation refusal becomes `noEmail` ("your account did not share an email"), which is what an installed v1 client shows after the cutover flip. A 409 becomes `unknown`.
  - A server `TERMS_VERSION` bump also refuses every installed client still sending the older version (no forced-update gate, P1-G not drawn), and a client/server constant drift at one commit refuses every v2 sign-in.
  - Fix:
    - The server sends a `code` on 409 and 422 (and `no_email` on the existing 422). The client reads `code` first on those two statuses only, giving the kinds `attestationRequired` and `termsOutdated` with N copy.
    - A cross-tree pin keeps the two `TERMS_VERSION` constants equal.
    - A server bump waits until an update path exists, or accepts the previous version for a named window.
  - Pin: shadow.authRefusalCodes and shadow.termsVersionParity (below).
- RA-156 S2 (P2) INTRODUCED (R2) · be/app/controllers/authController.js:52-86 at I (`User.create` :62, push-token save :72-77, Identity upsert :82-86, all before any check LG-B1-1 adds).
  - What happens: a 409 or 422 placed after any of those writes leaves an account, a push token or a moved `lastLoginAt` behind, although the charter says "nothing is created or updated". A G7 case that counts only users misses the Identity upsert and the returning account's writes.
  - Fix: every refusal runs before line 52's lookup result is written. The two paths go inside the `User.create` document itself (one write, not a later `save`). The G7 cases assert counts and whole raw documents for User and Identity, for a new and a returning account.
  - Pin: be shadow.ssoAttestation "B1-RA-156".
- RA-157 S2 (P2) INTRODUCED (R2) · P1 charter §4 `SIGNED_IN` ("completeSignIn without passed makes 0 requests"); P11 §1 ("reached only after a pass").
  - What happens: the only guard named in code sits in `completeSignIn`, which runs after the exchange has created the account on the server. Route invariant 9 keeps the UI from reaching sign-in without a pass, but the adapter itself does not refuse. A wiring change, a deep path, or a test harness calling it starts the Google step and creates an account for a person who never passed: item 1's premise.
  - Fix: the sign-in adapter refuses before `GoogleSignin.signIn` when `age !== 'passed'`, with a typed no-op outcome.
  - Pin: shadow.signInAttestation "no pass" (0 Google calls, 0 requests).
- RA-160 S2 (P2) INTRODUCED (R2) · DEC-195 FY-3 / P11-G A ("retryAfterSec, clamped to 1–15 s"); P11 C7, §6; be/app/middleware/rateLimiter.js:23-29 at I (authLimiter: 10 per 15 min, `standardHeaders`).
  - What happens: the server's wait is up to 900 s. Clamped to 15 s, the copy promises a retry that the server refuses for up to 885 s more. Each retry opens Google's chooser first and then meets another 429. The unit is also ambiguous between the charter ("1–15") and DEC-195 ("s").
  - Fix: state the unit. Carry the server's wait unclamped up to 900 s, and either word it in whole minutes (ceil) or show no number. While the wait runs, the Well keeps the hint in the button's place, so no Google call happens for a certain 429. This reopens a non-legal DEC-195 row, so it is the orchestrator's.
  - Pin: authErrors table: Retry-After 900 → 900; 30 → 30; garbage → none; signInModel: a press inside the wait makes 0 Google calls.
- RA-161 S0 (P0) INTRODUCED (R2) · charter §2 "The G7 backend contract test (backend/tests/auth.controller.test.js, on a real mongod)"; be/tests/auth.controller.test.js:25-81 at I (User and Identity replaced by in-memory fakes whose `create` spreads every field it receives).
  - What happens: the file named cannot run on a real mongod without dropping its fakes. Any "persists {version, at}" assertion in it passes whether or not `User.js` declares the path. In production, Mongoose's strict mode silently drops an undeclared path, so the legally required record of the terms acceptance and the age consent is lost with a green test. This is the "silent drop" RA-120 named, now hidden by the test meant to catch it.
  - Fix: the G7 contract test is its own file on `MongoMemoryServer.create()` with the real User and Identity models, the provider SDK alone mocked, and every persistence assertion read through the driver (the raw collection). The cases stay as listed in LG-B1-1, plus RA-154's and RA-156's.
  - Pin: be shadow.ssoAttestation (below). NOT VERIFIED until it runs.

STRESS CASES
- A double tap, a tap during the chooser, and a remount mid-flight → exactly 1 Google call and 1 exchange.
- A captive portal answering 200 HTML → (R2) `server`, nothing installed.
- 11 sign-in attempts in 15 min from one IP (the shared limiter, RA-46) → rateLimited with the true wait; refreshes on the same IP are counted.
- A Keychain read landing after the age submit (adult A's old session) → discarded; the person never reaches A's account.
- Sign-in success whose response lacks an echo of any field sent → nothing installed, the server error key.
- (R2) Switches on, a 200 echoing `terms.version` as 1 (a number) when "1" was sent → strict equality refuses.
- (R2) Server `TERMS_VERSION` "2" while the client sends "1" → 409 → `termsOutdated`, never `unknown`.
- (R2) `REQUIRE_SIGNUP_ATTESTATION` on, a new account from a v1 body → 422 `attestation_required`, 0 users, 0 identities; a returning account → 200.
- (R2) Tick, untick and press inside one 400 ms Well window → 0 Google calls.

RED-FIRST TESTS
1. shadow.loginResponse.test.ts (R2: rebound to exchangeGoogle; below).
2. shadow.signInAttestation.test.ts (R2; below).
3. shadow.authRefusalCodes.test.ts (new, RA-155; below).
4. shadow.termsVersionParity.test.ts (new, RA-155; below).
5. be/tests/shadow.ssoAttestation.test.js (new, RA-120, RA-154, RA-156, RA-161; below).
6. authErrors table per RA-33 and RA-160 (QA-171): cancel silent with 0 requests; IN_PROGRESS silent; 400/401 rejected; 422 noEmail; 429 rateLimited with the true wait; 5xx server; a thrown fetch network; "10" generic with its own log code.
7. signInModel: single flight in the port; ProgressText after 400 ms on the fake clock; no success screen; no Google call inside a rate-limit wait.
8. SignInPage: one polite announcement, no alert role; the order wordmark → tagline → first layer → parental line → terms row → status → Google button (charter §3); the image 180×40 inside a ≥180×48 target, the exact label "Sign in with Google", no Apple node on Android, no mirroring under RTL; no `.message` read; (R2) a press during the Well's fade-out is ignored.
9. LegalLinks: a rejection or a synchronous throw → OPEN_FAILED plus the URL; never disabled.
10. (R2) The `GoogleSignin.configure` pin (only `webClientId`), the voice-role guard (no U+05F4) and the exact-string pin on the contact `openURL` (charter §10).

EVIDENCE PLAN (DEC-192)
- jest: items 1–10.
- G11e at B1 (lab, fake SignInPort):
  - idle on API 28 and 34, and on 36 with 3-button and gesture navigation;
  - unticked and ticked on 36, the settled ticked frame pixel-equal to the asset;
  - busy; every error kind, including (R2) termsOutdated and attestationRequired;
  - the missing-echo and malformed cases;
  - the open failures (`pm disable-user --user 0 com.android.chrome`);
  - the slots at their budget at 2.0, including `signIn.parental`;
  - 320 dp and a large screen; image bounds at 2.0 equal to those at 1.0; RTL pixel equality; the TalkBack order.
- G11e at the cutover: the local evidence backend with LG-B1-1. A capture of the stored account fields, including (R2) the age consent record, is quoted by kind, never by value.
- G11P only: Google sign-in on the release client (DEVELOPER_ERROR "10" can only show there); a silent cancel by back on the chooser; the Play services dialog; the chooser after an involuntary end (RA-21).

FALSE-GREEN TRAPS
- RA-33: the hand-typed mock constants at loginFlow.test.ts:18-33.
- RA-34.
- A fake SignInPort says nothing about the release key.
- A test that renders the terms checkbox but mocks the port proves no request was gated.
- loginFlow.test.ts:88 pins the access-only install; (R2) it stays for v1 until the cutover, and the new pin binds to exchangeGoogle.
- (R2, RA-161) be/tests/auth.controller.test.js's model fakes store any field: a persistence claim made there proves nothing about the schema.
- (R2) A test whose mocks are imported outside `jest.isolateModules` asserts on the wrong instance.
- (R2) An echo test run only with the switches on misses the opposite mutation: an echo required unconditionally, which would refuse every sign-in before M4. Both directions are pinned below.

PROPOSED TESTS (P11) — m/src/__tests__/ unless named; read as untrusted; only the bindings named in each header may adapt.

=== shadow.loginResponse.test.ts (R2) ===
// B1-RA-22 · QA-171 (proposed). (R2) Rebound from v1's signInWithGoogle, which keeps its behaviour until the cutover
// (P11 charter §2 C7), to the new side-effect-free exchange: a 200 that does not carry a usable session and identity
// is `server` and writes nothing. RED until exchangeGoogle lands. Only the import binding and its argument may adapt.
export {};

import * as Keychain from 'react-native-keychain';
import { exchangeGoogle } from '../auth/auth';
import { AuthError } from '../auth/authErrors';
import { FakeApi } from '../testing/api';

const GOOGLE = '/api/auth/google';
const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };

async function kindOf(p: Promise<unknown>): Promise<string> {
  try { await p; return 'resolved'; } catch (e) { return e instanceof AuthError ? e.kind : 'untyped'; }
}

beforeEach(() => { jest.clearAllMocks(); });

describe('shadow · B1-RA-22 · exchange answers that cannot make a session are `server` and write nothing', () => {
  it("control: a well-formed 200 resolves and still writes nothing (installing is completeSignIn's)", async () => {
    const api = new FakeApi();
    api.on('POST', GOOGLE).reply(200, { token: 'acc', refreshToken: 'krt', user: USER });
    (global as any).fetch = api.fetch;
    expect(await kindOf(exchangeGoogle({ idToken: 'id-1' }))).toBe('resolved');
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['no token', { refreshToken: 'krt', user: USER }],
    ['a token without a refresh token', { token: 'acc', user: USER }],
    ['no user', { token: 'acc', refreshToken: 'krt' }],
    ['a user without an id', { token: 'acc', refreshToken: 'krt', user: { displayName: 'D', email: 'd@x.io' } }],
    ["the id 'undefined'", { token: 'acc', refreshToken: 'krt', user: { ...USER, id: 'undefined' } }],
    ['an id that is not 24 hex', { token: 'acc', refreshToken: 'krt', user: { ...USER, id: 'u1' } }],
  ])('a 200 with %s is `server`', async (_label, body) => {
    const api = new FakeApi();
    api.on('POST', GOOGLE).reply(200, body);
    (global as any).fetch = api.fetch;
    expect(await kindOf(exchangeGoogle({ idToken: 'id-1' }))).toBe('server');
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });

  it('a 200 whose body is not JSON (a captive portal) is `server` and writes nothing', async () => {
    const api = new FakeApi();
    api.on('POST', GOOGLE).malformedJson(200);
    (global as any).fetch = api.fetch;
    expect(await kindOf(exchangeGoogle({ idToken: 'id-1' }))).toBe('server');
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });
});

=== shadow.signInAttestation.test.ts (R2) ===
// B1-RA-120, B1-RA-123, B1-RA-154, B1-RA-157 · QA-175, QA-176 (proposed); DEC-194 items 1, 31, 33, 66, 69 and 80.
// Through the composition root's adapters:
// - no pass in this process, or an unticked box: 0 Google calls, 0 requests (the guard sits before the Google step);
// - switches at their defaults (off until M4): v1's body, no echo required, installs;
// - switches on: termsVersion, ageAttestation {over16:true} and the age consent's version, language and hash, never the
//   month, the year or a client time; a 200 that does not echo each field sent, exactly, installs nothing and is `server`.
// Every mock is required inside the isolated registry. RED until the adapters land. Only the bindings may adapt: the
// adapter modules and exports, `../legal/terms`'s switch names, the age-consent field's name, the outcome's shape.
export {};

const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };
const OFF = { TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false };
const ON = { TERMS_VERSION: 't-test-1', AGE_ATTESTATION_RECORDING: true };
type Reply = { status: number; body: unknown };
type Ctx = { signInAdapter: any; bodies: any[]; Keychain: any; GoogleSignin: any };

async function run(switches: object, passAge: boolean, exchange: (b: any) => Reply, f: (c: Ctx) => Promise<void>) {
  await jest.isolateModulesAsync(async () => {
    jest.doMock('../legal/terms', () => switches);
    const Keychain = require('react-native-keychain');
    const { GoogleSignin } = require('@react-native-google-signin/google-signin');
    (GoogleSignin.signIn as jest.Mock).mockResolvedValue({ type: 'success', data: { idToken: 'id-1' } });
    const bodies: any[] = [];
    (global as any).fetch = jest.fn(async (url: string, init?: { body?: string }) => {
      if (!String(url).endsWith('/api/auth/google')) return { ok: false, status: 503, headers: new Headers(), json: async () => ({}) };
      const body = JSON.parse(init?.body ?? '{}');
      bodies.push(body);
      const r = exchange(body);
      return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(), json: async () => r.body };
    });
    const { ageAdapter } = require('../app/adapters/ageAdapter');
    const { signInAdapter } = require('../app/adapters/signInAdapter');
    if (passAge) await ageAdapter.submit({ month: '1', year: '1990', consented: true });
    await f({ signInAdapter, bodies, Keychain, GoogleSignin });
  });
}

const session = { token: 'acc', refreshToken: 'krt', user: USER };
const echoAll = (b: any): Reply => ({ status: 200, body: { ...session,
  ...(b.termsVersion !== undefined ? { terms: { version: b.termsVersion } } : {}),
  ...(b.ageAttestation ? { ageAttestation: { over16: true } } : {}),
  ...(b.ageConsent ? { ageConsent: { version: b.ageConsent.version } } : {}) } });

beforeEach(() => { jest.clearAllMocks(); });

describe('shadow · what a sign-in carries and when it may leave', () => {
  it('B1-RA-157: without a pass in this process, 0 Google calls and 0 requests', async () => {
    await run(ON, false, echoAll, async ({ signInAdapter, bodies, GoogleSignin }) => {
      await signInAdapter.signIn({ termsAccepted: true });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it('B1-RA-123: with the box unticked, 0 Google calls and 0 requests', async () => {
    await run(ON, true, echoAll, async ({ signInAdapter, bodies, GoogleSignin }) => {
      await signInAdapter.signIn({ termsAccepted: false });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it("switches at their defaults (item 69): v1's body, no echo required, one install", async () => {
    await run(OFF, true, () => ({ status: 200, body: session }), async ({ signInAdapter, bodies, Keychain }) => {
      await signInAdapter.signIn({ termsAccepted: true });
      expect(bodies).toHaveLength(1);
      expect(Object.keys(bodies[0]).sort()).toEqual(['client', 'idToken', 'platform']);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-120 / B1-RA-154: switches on, the body carries what item 33 and item 80 need and nothing it must not', async () => {
    await run(ON, true, echoAll, async ({ signInAdapter, bodies, Keychain }) => {
      await signInAdapter.signIn({ termsAccepted: true });
      expect(bodies).toHaveLength(1);
      expect(bodies[0].termsVersion).toBe('t-test-1');
      expect(bodies[0].ageAttestation).toEqual({ over16: true });
      expect(bodies[0].ageConsent).toEqual({
        version: expect.stringMatching(/\S/), language: expect.stringMatching(/^(en|he)$/), hash: expect.stringMatching(/^\S{16,}$/),
      });
      expect(JSON.stringify(bodies[0])).not.toMatch(/1990|"month"|"year"|acceptedAt|"at"|"on"/);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  const drop = (k: string) => (b: any): Reply => { const r = echoAll(b); delete (r.body as any)[k]; return r; };
  it.each([
    ['no terms echo', drop('terms')],
    ['a different terms version', (b: any): Reply => ({ status: 200, body: { ...(echoAll(b).body as object), terms: { version: 't-other' } } })],
    ['the terms version as another type', (b: any): Reply => ({ status: 200, body: { ...(echoAll(b).body as object), terms: { version: 1 } } })],
    ['no age attestation echo', drop('ageAttestation')],
    ['no age consent echo (item 80)', drop('ageConsent')],
    ['a different age consent version', (b: any): Reply => ({ status: 200, body: { ...(echoAll(b).body as object), ageConsent: { version: 'other' } } })],
  ])('B1-RA-120: switches on, a 200 with %s installs nothing and is `server`', async (_l, reply) => {
    await run(ON, true, reply, async ({ signInAdapter, Keychain }) => {
      const outcome = await signInAdapter.signIn({ termsAccepted: true });
      expect(outcome).toMatchObject({ kind: 'server' });
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
    });
  });
});

=== shadow.authRefusalCodes.test.ts ===
// B1-RA-155 · QA-171 (proposed). LG-B1-1's two refusals reuse statuses the client already reads as something else:
// 422 is `noEmail` and 409 is `unknown` (src/auth/authErrors.ts:22-28 at 118e7fd). On 409 and 422 only, the kind
// comes from the body's `code` first; any other status keeps its kind whatever the body says. RED at 118e7fd. Only the
// function's name and the two new kinds' names may adapt.
export {};

import { authErrorKindFor } from '../auth/authErrors';

describe('shadow · B1-RA-155 · a refusal is read by its code', () => {
  it.each([
    [422, { code: 'attestation_required' }, 'attestationRequired'],
    [409, { code: 'terms_version_mismatch' }, 'termsOutdated'],
    [422, { code: 'no_email' }, 'noEmail'],
    [422, { error: 'no email shared' }, 'noEmail'],
    [422, null, 'noEmail'],
    [409, null, 'unknown'],
    [429, { code: 'attestation_required' }, 'rateLimited'],
    [503, { code: 'terms_version_mismatch' }, 'server'],
  ])('%i with %j → %s', (status, body, kind) => {
    expect(authErrorKindFor(status as number, body)).toBe(kind);
  });
});

=== shadow.termsVersionParity.test.ts ===
// B1-RA-155. The client's and the server's terms version are one value at every commit: a drift refuses every v2
// sign-in with 409. Reads both sources as text. RED until both files exist.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../testing/guards/productionImports';

const REPO = path.resolve(APP_ROOT, '..', '..');
function valueIn(file: string, re: RegExp): string {
  expect(fs.existsSync(file)).toBe(true);
  const m = re.exec(fs.readFileSync(file, 'utf8'));
  expect(m).not.toBeNull();
  return m![1].replace(/"/g, "'");
}

describe('shadow · B1-RA-155 · one terms version on both sides', () => {
  it('src/legal/terms.ts and backend/app/config/terms.js hold the same TERMS_VERSION', () => {
    const client = valueIn(path.join(APP_ROOT, 'src', 'legal', 'terms.ts'), /TERMS_VERSION\s*(?::[^=]+)?=\s*(null|'[^']*'|"[^"]*")/);
    const server = valueIn(path.join(REPO, 'backend', 'app', 'config', 'terms.js'), /TERMS_VERSION\s*[:=]\s*(null|'[^']*'|"[^"]*")/);
    expect(client).toBe(server);
  });
});

=== backend/tests/shadow.ssoAttestation.test.js ===
'use strict';

// B1-RA-120, B1-RA-154, B1-RA-156, B1-RA-161 · QA-175 (proposed); DEC-194 items 2, 33, 69 and 80. LG-B1-1's G7
// contract on a real mongod. backend/tests/auth.controller.test.js fakes User and Identity (their `create` spreads any
// field), so a path the schema lacks would "persist" there and be dropped by Mongoose's strict mode in production:
// every persistence assertion here reads the raw collection through the driver. RED until LG-B1-1 lands. Only the
// bindings may adapt: config/terms.js's switch names (read at call time, never destructured at load), the response
// codes, and where the age consent record lives (embedded here; if it is its own collection, the case asserts both
// documents or neither).

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })),
}));
jest.mock('apple-signin-auth', () => ({ verifyIdToken: jest.fn() }));
jest.mock('../app/utils/tokenDenylist', () => ({
  revoke: jest.fn().mockResolvedValue(true),
  isRevoked: jest.fn().mockResolvedValue(false),
}));
jest.mock('../app/sockets/index', () => ({ getIo: () => null }));
const mockTerms = { TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, REQUIRE_SIGNUP_ATTESTATION: false };
jest.mock('../app/config/terms', () => mockTerms);

const User = require('../app/models/User');
const Identity = require('../app/models/Identity');
const ctrl = require('../app/controllers/authController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_sso_attestation' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const raw = (model) => mongoose.connection.db.collection(model.collection.name);
const profile = (sub, email) => ({ getPayload: () => ({ sub, email, name: 'Dan', picture: '' }) });

beforeEach(async () => {
  Object.assign(mockTerms, { TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, REQUIRE_SIGNUP_ATTESTATION: false });
  await raw(User).deleteMany({});
  await raw(Identity).deleteMany({});
  mockVerifyIdToken.mockResolvedValue(profile('g-sso-1', 'sso@example.com'));
});

function buildRes() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    cookie: jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
  };
}
const next = (err) => { if (err) throw err; };

async function signIn(extra) {
  const res = buildRes();
  await ctrl.googleAuth({ body: { idToken: 'valid-google-token', client: 'mobile', ...extra } }, res, next);
  const calls = res.json.mock.calls;
  return { status: res.status.mock.calls[0] && res.status.mock.calls[0][0], body: calls.length ? calls[calls.length - 1][0] : undefined };
}
async function counts() {
  return { users: await raw(User).countDocuments(), identities: await raw(Identity).countDocuments() };
}

describe('shadow · LG-B1-1 · what the sign-in records, on a real mongod', () => {
  it("all switches at their defaults: v1's body creates the account and records neither path", async () => {
    const r = await signIn({ platform: 'android' });
    expect(r.status).toBe(200);
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc).toBeTruthy();
    expect(doc.termsAcceptance).toBeUndefined();
    expect(doc.ageAttestation).toBeUndefined();
    expect(r.body.terms).toBeUndefined();
  });

  it('B1-RA-156: a termsVersion while the server holds none is 409 and writes nothing, new or returning', async () => {
    const r1 = await signIn({ termsVersion: 't-1' });
    expect(r1.status).toBe(409);
    expect(r1.body.code).toBe('terms_version_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });

    expect((await signIn({})).status).toBe(200); // a returning account, made under the defaults
    const identityBefore = await raw(Identity).findOne({ providerUserId: 'g-sso-1' });
    const userBefore = await raw(User).findOne({ ssoId: 'g-sso-1' });
    const r2 = await signIn({ termsVersion: 't-1', deviceToken: 'fcm-1', platform: 'android' });
    expect(r2.status).toBe(409);
    expect(await raw(Identity).findOne({ providerUserId: 'g-sso-1' })).toEqual(identityBefore);
    expect(await raw(User).findOne({ ssoId: 'g-sso-1' })).toEqual(userBefore);
  });

  it('a mismatched version while the server holds one is 409 and writes nothing', async () => {
    mockTerms.TERMS_VERSION = 't-2';
    const r = await signIn({ termsVersion: 't-1' });
    expect(r.status).toBe(409);
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('an equal version persists {version, at} on the server clock and echoes it; a client time is ignored', async () => {
    mockTerms.TERMS_VERSION = 't-1';
    const t0 = Date.now();
    const r = await signIn({ termsVersion: 't-1', acceptedAt: '1999-01-01T00:00:00Z' });
    const t1 = Date.now();
    expect(r.status).toBe(200);
    expect(r.body.terms).toEqual({ version: 't-1' });
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc.termsAcceptance.version).toBe('t-1');
    expect(doc.termsAcceptance.at.getTime()).toBeGreaterThanOrEqual(t0);
    expect(doc.termsAcceptance.at.getTime()).toBeLessThanOrEqual(t1);
  });

  it('an age attestation while recording is off is 409 and writes nothing', async () => {
    const r = await signIn({ ageAttestation: { over16: true } });
    expect(r.status).toBe(409);
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('B1-RA-154: recording on, the attestation and the full age consent record persist with the account and are echoed', async () => {
    Object.assign(mockTerms, { TERMS_VERSION: 't-1', AGE_ATTESTATION_RECORDING: true });
    const consent = { version: 'age-c-1', language: 'he', hash: 'f'.repeat(64) };
    const r = await signIn({ termsVersion: 't-1', ageAttestation: { over16: true }, ageConsent: consent, month: 1, year: 1990, birthYear: 1990 });
    expect(r.status).toBe(200);
    expect(r.body.ageAttestation).toEqual({ over16: true });
    expect(r.body.ageConsent).toEqual({ version: 'age-c-1' });
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc.ageAttestation.over16).toBe(true);
    expect(doc.ageAttestation.at).toBeInstanceOf(Date);
    expect(doc.ageAttestation.consent).toMatchObject({ purpose: expect.any(String), version: 'age-c-1', language: 'he', hash: 'f'.repeat(64) });
    expect(JSON.stringify(doc)).not.toMatch(/1990|"month"|"year"|birthYear/);
  });

  it('REQUIRE_SIGNUP_ATTESTATION: a new account without both is 422 attestation_required and nothing is created; a returning one is unaffected', async () => {
    expect((await signIn({})).status).toBe(200); // the returning account, before the flip
    Object.assign(mockTerms, { TERMS_VERSION: 't-1', AGE_ATTESTATION_RECORDING: true, REQUIRE_SIGNUP_ATTESTATION: true });
    expect((await signIn({})).status).toBe(200);
    mockVerifyIdToken.mockResolvedValue(profile('g-sso-2', 'new@example.com'));
    const r = await signIn({ termsVersion: 't-1' });
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('attestation_required');
    expect(await raw(User).countDocuments({ ssoId: 'g-sso-2' })).toBe(0);
    expect(await raw(Identity).countDocuments({ providerUserId: 'g-sso-2' })).toBe(0);
  });
});

STABILITY: Read at I, not run. Holding today: #309's typed errors, the silent cancel and the bounded exchange (loginFlow.test.ts). The terms gate and echo-and-refuse are designed in the charter, and none of it is pinned. Accepted: the tick cleared on unmount (round 1). Open blockers: RA-154, RA-161.
=== END P11 brief-resilience ===

=== BEGIN P10 brief-resilience ===
P10 · onboarding (three plate steps, the AI line, the reserved consent place; no age stage) — resilience constraint brief, round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e (round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

(R2) Inputs that bind:
- DEC-194 items 38 and 77 (the AI line: one sentence, the new interface only), 74 and 75 (the reserved place renders nothing in app builds; inert outlines in the lab only);
- DEC-195 P10-A A, P10-C, P10-E A, FY-6, the CTA wiring;
- P10 charter §1 merge precondition (13635c2 before G7).
- Round-1 inputs stand: F10D ruling 6b, F10D ruling 9, F10A F1 and F5.

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| — | loading: entry from P11 or boot | the route fade brings the whole page with the AI line; no separate fade (QA-126) | AiDisclosure test |
| QA-087 | empty: step 1, 0 beads | rest glow only; hint; CTA hidden | page test |
| QA-087, QA-090 | partial: 1 bead, 3 beads, a 4th tap evicts the oldest, remove the latest | page-local taps only; at most 3; only the latest removable; screenToCircumplex unchanged | shadow.p10Closure + behaviour test |
| RA-128 | list path (PlateEntry → EmotionListSheet; (R2) FY-6: the only path) | the same onPlace and the same cap of 3; back closes the sheet before stepping back; Sheet teardown parity | page test |
| RA-42 | error: KV write of the seen flag fails | completes in memory, shows again next launch, no UI | onboardingPersistence.test.ts |
| QA-072 | error: field builder throws | FieldFallback; (R2, at I) the CTA starts in fallback: one tap shows Continue, Begin completes; no report call | page test with forced fallback |
| RA-122 | (R2, items 74 and 75) consent place | app builds: renders nothing and takes no space, whatever `__DEV__` is; lab: inert outlines (no role, label, action or focus) marked "RESERVED · not final", the plate inert while they show; no consent module | shadow.reservedPlace; shadow.p10Closure |
| — | stale: a seen flag of another uid | ignored (C8 per account) | accountOnboarding.test.ts |
| — | offline | needs no network; emits nothing | behaviour test: FakeSocketServer.received [] |
| — | slow: JS loaded | a late bead exit is compressed, never skipped; (R2) its source arrives only with 13635c2 (charter §1 precondition) | Bead tests in the hero group |
| QA-010, QA-018 | reduced motion / blur / background | (R2, at I) `active = focused && appActive` on FieldView's real prop; still tier: a fixed clock at 11 000 ms, no running frame loop; blur → 0; background → 0 | motion fake on the real `active`; G11P Perfetto |
| QA-035 | battery saver | low tier; an unanswered power-save reads 'low' | motion fake |
| QA-013 | 200% font | step line ≤ 4 lines; content scrolls between fixed rows; no truncation props on the step line, AI line, hint or CTA; (R2) the AI line at its budget (EN ≤ 140, HE ≤ 150) does not move the plate | static check; G11e P10-D on API 36 |
| QA-088, QA-110 | RTL | the plate root stays LTR; 4 quadrants plus the centre equal LTR (toStrictEqual); the gesture half is never claimed from the proxy | jest half; G11P Hebrew-locale phone |
| — | width 320 / large | the 560 column; the plate scales by the short side; the plate centre pixel-equal across steps | G11e P10-N, P10-W |
| QA-086, QA-103 | back | (R2) first closes an open sheet; steps 2–3 go to the previous step and keep the beads; step 1 exits with no sign-out; BackHandler subscriptions back to baseline on unmount | page test |
| (R2) | haptics | through `ports/onboarding.ts` `haptics: PlateHaptics` only; the lab injects a recording fake; the page never reaches playbackServices | shadow.p10Closure |

FAILURE MODES
- RA-38 S1 EXPOSED · (R2) CLOSED (C8; P10-A A; the legacy key deleted only in firstBoot.ts, P10-C). Pin: shadow.v1OnboardingPersist (R24:661-765, unchanged).
- RA-39 S1 · (R2) CLOSED in charter (§3 Beads). Pin owed: shadow.p10Closure and the behaviour test (QA-172(p)).
- RA-40 S1 · (R2) CLOSED in charter (§5). Pin owed: shadow.p10Closure.
- RA-41 S1 · (R2) CHANGED. FieldView's `active` input exists at I (m/src/design/v2/field/FieldView.tsx:106,121) and gates every frame (`:258`, `running = drawing && active && (tier !== 'still' || awake)`). P10 passes `active = focused && appActive` (charter §3). The still tier is handled inside FieldView. Pin: motion-fake tests bound to the real prop (still, blur, background, tier change → 0 callbacks); G11P.
- RA-42 S2 · STILL OPEN (the state is in charter §4). Pin: onboardingPersistence.test.ts with the real SecureStore over a throwing backend.
- RA-43 S2 · STILL OPEN. Fix: dumps with the field paused; record dumpMode in the manifest.
- RA-48 S2 · (R2) CLOSED by X-LTR A (P1 charter §0.2).
- RA-122 S2 · (R2) CLOSED by items 74 and 75 (charter §3). (R2) Pin re-cut: the place's lab mode comes from a provider the lab root mounts, never from `__DEV__`. Otherwise a debug app build would draw the outlines in navigation. Pin: shadow.reservedPlace (below) plus shadow.p10Closure (consent modules banned).
- RA-126 S2 · (R2) CLOSED (§3 AI line: one key with no state input, shared with P11; §11 jest). Pin: rendered under every fake-port combination → identical text and node.
- RA-128 S2 · (R2) CLOSED (§3, §7, §11 jest).
- RA-129 S1 EXPOSED · (R2) CLOSED @ m/src/design/v2/field/FieldView.tsx:27-30,263-282 at I (F1's JS ledger runs in fallback). The charter absorbs it (§3, §4, §11). Pin owed: "forced fallback: one tap shows Continue; Begin completes".
- RA-150..RA-153 · (R2) CLOSED (charter §1 precondition, §3, §4, §7, §11).

STRESS CASES
- A seeded tap storm of 60 taps in 3 s → at most 3 beads; the CTA changes ≤ 5 times and flashes ≤ 2 times per second (DEC-174); a late exit compressed, not skipped (after 13635c2); 0 packets to the socket fake; (R2) haptics only through the injected port.
- Tap, blur, background and return mid-crossfade → 0 frame callbacks while not focused; no dt jump (frameDt clamp).
- A tier change full → still → full mid-life → teardown and re-arm without leaking a frame callback.
- A KV write failing on Begin → onboarding completes in memory; the next launch shows it again.
- Back pressed 10 times fast on step 3 with the sheet open → the sheet closes, then steps 2, 1, then exit; no sign-out; the beads kept on 2.
- Font 2.0 at 320 dp with the lab outlines on → content scrolls; the plate centre fixed.
- Field builder throws on the first frame → fallback, the CTA works, no report call.

RED-FIRST TESTS
1. shadow.p10Closure.test.ts (unchanged; P10/brief.md:272-368).
2. The behaviour half of RA-39/RA-128 (taps and list placements → received [], only the seen key written).
3. RA-41 / QA-010 / QA-018 with the QA-046 motion fake, bound to FieldView's real `active`.
4. AiDisclosure per RA-126 (QA-126).
5. CommitCTA under a seeded storm (state machine only; pixels are G11P).
6. RA-42 and RA-38: markSeen for a uid that is no longer current never changes the route.
7. Back per the matrix; BackHandler subscriptions to baseline (QA-086, QA-103).
8. QA-088 jest half with the platform fake's isRTL.
9. Font 2.0 static check (QA-013).
10. RA-129 forced-fallback page test.
11. (R2) shadow.reservedPlace.test.ts (below).
12. (R2) The voice-role guard over the step lines and rim words (no U+05F4).

EVIDENCE PLAN (DEC-192)
- jest: items 1–12.
- G11e at B1 (the lab):
  - S1, S1b, S2, S3 ★; P1, P3, E; C;
  - F at full, low, still and fallback, and (R2) the forced fallback with the CTA;
  - D (the AI line and Skip at 2.0 on API 36) ★; R ★ with an LTR capture to compare (X-LTR);
  - K (the lab outlines); L; N; W;
  - filmstrips normal and reduced, and (R2) the late-exit filmstrip after 13635c2;
  - taps via `adb shell input tap` at the 4 quadrant points; dumps with the field paused.
- G11P only: the field, ring, dither and never-red over the live field; Perfetto frame timing; QA-088 on a Hebrew-locale phone; 0 Skia frames over 10 s while still or blurred.

FALSE-GREEN TRAPS
- RA-40's import-only walk.
- RA-41 with `active:true` hard-coded.
- RA-42's throwing KV, a path production never takes.
- RA-43's still-tier dumps.
- The gesture proxy (QA-110), the Skia stub (QA-108), and any "full" capture taken before F3.
- plateReadingOrder.test.tsx models Android in jest; the order is proven only by a device dump.
- (R2) A reservedPlace test run with the lab provider mounted proves nothing about app builds.

PROPOSED TESTS (P10) — m/src/__tests__/ (plus shadow.v1OnboardingPersist from R24:661-765, unchanged, and shadow.p10Closure at P10/brief.md:272-368, unchanged)

=== shadow.reservedPlace.test.ts ===
// B1-RA-122 · DEC-194 items 74 and 75. A reservedPlace renders nothing and takes no space outside the lab, whatever
// `__DEV__` is; inside the lab it draws inert outlines only (no role, label, action or focus). RED until the F10
// ReservedSlot lands. Only the bindings may adapt: the component's module, its props, and the lab-mode provider.
export {};

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ReservedSlot } from '../design/v2/components/ReservedSlot/ReservedSlot';
import { LabModeProvider } from '../design/v2/components/ReservedSlot/labMode';

function mount(el: React.ReactElement): TestRenderer.ReactTestRenderer {
  let r!: TestRenderer.ReactTestRenderer;
  act(() => { r = TestRenderer.create(el); });
  return r;
}
const place = () => React.createElement(ReservedSlot, { kind: 'reservedPlace', id: 'p10.consent' });

describe('shadow · B1-RA-122 · the reserved consent place', () => {
  it.each([true, false])('outside the lab (__DEV__ %s): no node at all', (dev) => {
    const g = global as any;
    const was = g.__DEV__;
    g.__DEV__ = dev;
    try {
      expect(mount(place()).toJSON()).toBeNull();
    } finally {
      g.__DEV__ = was;
    }
  });

  it('inside the lab: outlines with no role, label, action or focus', () => {
    const r = mount(React.createElement(LabModeProvider, { value: true }, place()));
    const nodes = r.root.findAll((n) => typeof n.type === 'string');
    expect(nodes.length).toBeGreaterThan(0);
    for (const n of nodes) {
      expect(n.props.accessibilityRole).toBeUndefined();
      expect(n.props.role).toBeUndefined();
      expect(n.props.accessibilityLabel).toBeUndefined();
      expect(n.props.onPress).toBeUndefined();
      expect(n.props.focusable).not.toBe(true);
      expect(n.props.accessible).not.toBe(true);
    }
  });
});

STABILITY: Read at I, not run. Holding at I: FieldView's F1 fallback starts and its F5 `active` gate (m/src/design/v2/field/FieldView.tsx:27-33,102-121,258-282), the component-level closure guard for PlateTouch and PlateEntry, the field clock's clamp and pause laws, and v1's persisted onboarding flag (R24 pin). Owed before G7: 13635c2 merged (charter §1). No blocker.
=== END P10 brief-resilience ===

FINDINGS (index; full text inside the page blocks)
- RA-154 S1 INTRODUCED (P1 charter §0.8, §4, §7, §15; P11 charter §2 LG-B1-1, C7) — item 80's full age consent record is missing · fix: as in the P11 block · pin: shadow.signInAttestation; be shadow.ssoAttestation.
- RA-155 S2 INTRODUCED (m/src/auth/authErrors.ts:22-28 at I) — 422 and 409 are read as noEmail and unknown; the two terms constants can drift · fix: a `code` read on 409/422, two new kinds, a parity pin · pin: shadow.authRefusalCodes, shadow.termsVersionParity.
- RA-156 S2 INTRODUCED (be/app/controllers/authController.js:52-86 at I) — refusals after writes · fix: refuse first, one write · pin: be shadow.ssoAttestation.
- RA-157 S2 INTRODUCED (P1 charter §4 SIGNED_IN) — the age guard sits after the exchange · fix: the adapter refuses before the Google step · pin: shadow.signInAttestation "no pass".
- RA-158 S2 INTRODUCED (P1 charter §5) — optional regulatedKeys · fix: required and derived · pin: shadow.regulatedSlots (R2).
- RA-159 S1 INTRODUCED (P1 charter §4 inv 12, §6, §9; MainActivity.kt:12-34 at I) — Close and back keep blocked and passed, so item 76's line is false · fix: a pre-sign-in exit resets age · pin: shadow.ageNoTrace (R2), cutover G11e.
- RA-160 S2 INTRODUCED (DEC-195 FY-3; be/app/middleware/rateLimiter.js:23-29 at I) — a false wait · fix: the true wait, no Google call during it · pin: authErrors table, signInModel.
- RA-161 S0 INTRODUCED (P11 charter §2 G7; be/tests/auth.controller.test.js:25-81 at I) — the "real mongod" test sits on model fakes · fix: its own file on MongoMemoryServer with raw reads · pin: be shadow.ssoAttestation.

BLOCKING IDS: RA-161 (S0, P11), RA-154 (S1, P1 and P11), RA-159 (S1, P1). Counted by /review-pr step 4 and /page G13, so the owner sees them: RA-117 (PRE-EXISTING S1, closed in charter, pin owed) and RA-45 (PRE-EXISTING S0, FIXED, guard owed).

NOT VERIFIED:
- RA-1 S0: needs prodBootstrap.test.ts over both ignitions with the mismatched-record case.
- RA-11 S0: needs QA-098 green under local-first.
- RA-161 S0, RA-120 S1, RA-154 S1: need be shadow.ssoAttestation and shadow.signInAttestation green; the backend half is T4, owner (c).
- RA-159 S1: needs shadow.ageNoTrace's RA-159 cases and the age page's Close/back test green, then the three cutover G11e exit-and-relaunch runs.
- RA-7, RA-9 S1: need shadow.tokenlessConnect and shadow.socketStaleToken green, then the cutover TTL run.
- RA-117 S1: needs shadow.sessionEndBridge green, then the cutover family-revoke capture.
- RA-129 S1: needs the forced-fallback page test.
- RA-21 S1: needs G11P.
- RA-25 S1: needs the cutover font_scale and locale runs with `dumpsys activity top`.
- RA-41 S1: needs G11P Perfetto.
- RA-14 S1: needs the cutover G11e on the real activity.
- RA-13 S1: needs teardown.test.tsx's planted table route.

PRIOR FINDINGS: every id from my round-1 G1 verdict (0005) and G4 co-sign (0010) is stated in the covering-note tables. FIXED: RA-6 @ m/src/auth/session.ts:25-41; RA-8 @ m/src/auth/authSession.ts:101-111; RA-32 @ m/src/auth/auth.ts:21-41; RA-45 @ m/src/net/socketClient.ts:413-414; RA-47 @ m/src/net/socketClient.ts:71-77; RA-129 @ m/src/design/v2/field/FieldView.tsx:27-30 (at I). Every other id is CLOSED in the charter with its pin owed, STILL OPEN, or CHANGED as listed.

PROPOSED TESTS: in full inside each page block.
- New or changed in R2:
  - P1: shadow.ageGate, shadow.ageNoTrace, shadow.regulatedSlots;
  - P12: shadow.bootsplashResources;
  - P11: shadow.loginResponse, shadow.signInAttestation, shadow.authRefusalCodes, shadow.termsVersionParity, backend/tests/shadow.ssoAttestation.test.js;
  - P10: shadow.reservedPlace.
- Carried unchanged, by line, in each page's committed brief.md: P1's ten and P10's p10Closure.
- Carried unchanged from R24: shadow.socketListenerParity and shadow.v1OnboardingPersist.

STABILITY: #309's session and socket fixes hold at I, each pinned by its own suite. The R2 charters close 50 of my round-1 findings in design or by ruling (all 24 from the G4 co-sign among them), but none of their pins has run, because no B1 code exists. Accepted: the terms tick cleared on unmount (round 1, verdict 0010). Nothing else is accepted.

VERDICT: BLOCK @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e — blocking IDs: RA-161 (P11), RA-154 (P1, P11), RA-159 (P1). P12 and P10 carry no INTRODUCED or EXPOSED S0 or S1 that their R2 charters leave open.
Open HALTs by page (the charters'; I raise none):
- P1: none for the shell; the age route lists CMP-081 and CMP-026 (P1 charter §13).
- P12: CMP-120.
- P11: CMP-026, CMP-081, CMP-099.
- P10: CMP-086.