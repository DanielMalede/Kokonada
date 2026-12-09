COVERING NOTE — resilience-auditor, B1 PK round 3 (targeted), P1 and P11, G1 delta @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13

EVIDENCE: planning gate; no B1 code exists, so no suite and no CI apply. NOT EXERCISED: every B1 hop. Read at M1: `docs/design-v2/pages/B1/P1/charter.md` and `docs/design-v2/pages/B1/P11/charter.md` (R3, whole), `docs/design-v2/decisions/DEC-194.md` items 91–98, `docs/design-v2/decisions/DEC-196.md`, `docs/design-v2/pages/B1/verdicts/0024-G4-resilience-auditor-r2-1f483b367914.md`, the resilience sections of `P1/brief.md` (:684-1271) and `P11/brief.md` (:543-1165), `mobile/KokonadaHealth/src/auth/auth.ts`, `authErrors.ts`, `jest.setup.js:30-37`, `backend/app/controllers/authController.js:34-183`.
- Items 99 and 100 are not in DEC-194 at M1. I take them as the dispatch states them and did not read the private record. Anything resting on them is T9 until recorded.
- The specs at M1 are still round 2 (`P1/spec.md:509` still expects "cancel: still sign-in"). The designer revises them in this wave, so every "the spec draws it" claim is NOT VERIFIED until G4.
- One source outside M1: the installed `@react-native-google-signin/google-signin` 16.1.2 Android sources, read from the main checkout's `node_modules` (`RNGoogleSigninModule.java:96-117,216-222`, `PromiseWrapper.java:18-24,73-76`). `loginFlow.test.ts:15` at M1 names the same version. RA-173 and RA-175 rest on it.

1. ROUND-2 WAVE-2 FINDINGS AGAINST THE R3 CHARTERS

| Finding | Status | Where |
|---|---|---|
| RA-166 (S1), the charter lines it named (`P1/charter.md` §4 and invariant 16) | CLOSED in charter, with two residuals (RA-173, RA-175) | P1 §2 settle classification; §4 `SIGN_IN_PENDING(off{signedIn, resetAge})`; invariants 16, 18–21; P11 §1, §2 C7, §4, §7 |
| RA-166 hole 1, the step boundary | CLOSED | DEC-194 item 94; P1 §2 table; P11 C7 "the outcome carries its stage" |
| RA-166 hole 2, no surface for a Google-step error | CLOSED in charter; its trigger is RA-173 | P1 §3 "Sign-in-incomplete line", §4 `signInIncomplete`, invariant 20, §8 key, §12 |
| RA-166 hole 3, IN_PROGRESS | CLOSED, with a wrong model of the SDK (RA-175, S3) | P1 §4 IN_PROGRESS bullet; P11 C7 |
| RA-166 hole 4, no dependence on an observed background | CLOSED | P1 §4 `resetAge` bullet; invariant 16; P11 §5 |
| RA-166 hole 5, `SIGNED_IN` before `off` | CLOSED | P1 §4 `SIGNED_IN`; P11 C7 |
| RA-166 hole 6, the latch | CLOSED on F-ABANDON A; reopens if B is ruled | P1 §4 "never deferred", invariant 19, §9; P11 C7 "An abandoned attempt", §7 |
| RA-167 (S2) | CLOSED | P1 §4 `on` bullet, invariant 18, §6, §12 runs 8 and 9; P11 §2 C7, §4, §10. RA-162's expected result is CHANGED by item 91: the dialog is a Google-stage error, so `age` |
| RA-168 (S2 at B1, S1 at the cutover) | CLOSED in charter; residual RA-174 (S3). Still a cutover blocker until its capture and the REG-206 entry exist | P1 §2 C10, §3, §5 notice slot, §6 Main, §7, §12; P11 LG-B1-1 |
| RA-169 (S2) | CLOSED | P11 C7 `termsLanguage`, the echo `terms:{version, language}`, LG-B1-1 refusals and G7 cases, the parity pin's three document checks |
| RA-170 (S2), the charter line it named (`P11/charter.md` C7) | CLOSED | P11 C7 "Where the hold lives" and "Boundaries of the wait table"; §3, §4 "Wait on return", §10 |
| RA-171 (S2, P10) | STILL OPEN; P10 is outside this round | — |
| RA-172 (S3) | P1 and P11 parts CLOSED (P1 §6 and §12: reader over `main` while down, `am force-stop`; P11 C7 and §10: DEVELOPER_ERROR's log code). The P12 line is STILL OPEN; P12 is outside this round | — |
| RA-162, RA-163 | CLOSED in charter (DEC-196; P1 §4; P11 C7) | — |
| RA-164 | CLOSED (P11 C7 parity, R3) | — |
| RA-165 | CLOSED (P1 §7, the sentence is struck) | — |
| RA-22, list entry | STILL OPEN: P11 §10 still does not name `shadow.loginResponse` | — |

2. NEW FINDINGS (full text in the blocks)

- RA-173 S2 · INTRODUCED (R3) · NOT VERIFIED · `P1/charter.md` §4 (`resetAge`: the line is set "only if the app is in the foreground at that moment"; exchange failure: the deferred background applies "only if the app is still in the background then"), invariant 20.
  - The chooser's result is delivered in `onActivityResult`, before the activity resumes, and the charter itself says the chooser puts the app in the background. If JS sees the settle before the resume, an ordinary cancel draws no line (item 95 unmet on its main path), and an exchange that fails fast resets the pass and hides its error (item 94 unmet).
  - A jest case that reports `active` before the settle is green either way. `BootFacts` holds no foreground fact, so the 7776-fact totality cannot see it.
  - Fix: set the line on every `resetAge` settle, cleared by the next exit; drop the chooser-era deferral when the Google step returns an account, so only a background reported after that can reset an exchange failure. Under F-EXIT A no JS signal separates "the chooser is on top" from "the person went Home".
  - Pin: the ordered cases of `shadow.ageNoTrace` (R3). The "settle is seen first" cases are RED against §4 as written; they stand or fall with the architect's answer. Device: cutover runs 4, 7 and 10 with the AppState log beside the settle.
- RA-174 S3 · INTRODUCED (R3) · `P1/charter.md` §2 C10 ("never lowered"). One mistaken high server version, once dismissed, silences every later real version for that account until it is deleted. Fix: state that `PRIVACY_POLICY_VERSION` only rises by 1 per publication and pin it on the backend, or show on `S > B && S !== L`. Pin: `shadow.policyNotice` "a rollback after a dismissal".
- RA-175 S3 · INTRODUCED (R3) · `P1/charter.md` §2 table row "IN_PROGRESS … false / false" against §4 "no `off`"; P11 C7. In 16.1.2 a second native call rejects the earlier promise with IN_PROGRESS and takes over. With the adapter's latch, only an abandoned attempt can receive it. Fix: say so, and drop the table row or mark it "no dispatch". Trap: a mock whose second `signIn()` rejects models nothing the SDK does.

3. PROPOSED TESTS RE-CUT

- P1: `shadow.bootMachine.totality` (7776 facts, the new notice rule), `shadow.ageNoTrace` (both old "invariant 16" cases removed; settle cases through the adapter in both delivery orders; a reducer property), new `shadow.policyNotice`. Carried by reference: `shadow.ageGate`, `shadow.regulatedSlots`.
- P11: `shadow.signInAttestation`, `shadow.termsVersionParity`, `backend/tests/shadow.ssoAttestation.test.js`. Carried by reference: `shadow.authRefusalCodes`, `shadow.ageConsentHash`.

4. FORK POSITIONS

- F-96K: A, per account. B lets one person's dismissal silence the next account on the phone, and leaves a key that outlives every account and that C9's prefix removal never reaches.
- F-ABANDON: A, abort. B signs in a person who pressed back, after the exit discarded the pass. Three conditions: the mark, not the abort, is the guard (a transport that ignores the signal must still install nothing); the commit point is pinned (back after the first write began ends signed in, with one install); a late 429 of an abandoned attempt still sets the wait.
- Not asked: F-95E A and F-97P A match items 99 and 100 as dispatched. F-93 A is what my tests are written on; B changes one body binding.

=== BEGIN P1 brief-resilience ===
## resilience-auditor
P1 · shell, boot machine, (R2) the pre-sign-in age step (`P1.age`, `P1.ageBlocked`, P1-I B), (R2b) the in-app legal reader route `P1.legalDoc`, ignition, session end, connection banner, deep links, error boundary, (R3) the reset on the Google step and the policy notice — resilience constraint brief, round 3 @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13 (round 2b @ ffc07a83436946ab6869fdee4f29a8140199e360; round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

Roots: m/ = mobile/KokonadaHealth/; be/ = backend/ (repository-relative). Code lines are at Y unless marked "at I". (R2) "Charter" means docs/design-v2/pages/B1/P1/charter.md at I; (R2b) at J2; (R3) at M1 (2ff1630). QA ids marked (p) are proposals while the registry is frozen; each needs a TASKS row. (R2) Pins and comments cite B1-RA-<n> (charter §0.4).

(R2) Inputs that bind:
- DEC-194 items 66 (memory only), 67 (every end clears), 68 (the boundary month blocks), 69 (recording off until M4), 71, 72, 76 (the mistake line), 78, 79 (the consent box) and 80 (the full consent record);
- (R2b) DEC-194 items 81 (leaving the age route resets: Back, Close, background), 82 (the box is tickable in the lab and at G11P), 83 (the hash covers the checkbox sentence, the notice and the controller line), 84, 86, 87, 88 (the policy and the terms open inside the app), 89 (as bundled offline text) and 90;
- DEC-195: P1-I B, P1-K B, P1-L B, P1-N A, late facts, X-LTR A, P1-P B, FY-2;
- (R2b) F-EXIT, open (charter §14; recommended A).
- (R3) F-EXIT is ruled A (DEC-196), with RA-162 and RA-163 as its conditions.
- (R3) DEC-194 items 91 and 94 (only a cancel or an error of Google's own step resets; an exchange failure keeps the pass), 95 (a neutral line after such a reset), 92, 96 and 97 (the policy notice: a server version, once per version, a device key, nothing before sign-in) and 98 (this round).
- (R3) Items 99 and 100, as the dispatch states them (the same line after a cancel and after a Google-step error; the notice on `main` only). They are not in DEC-194 at M1, so what rests on them is T9 until recorded.
- (R3) Open forks: F-96K and F-ABANDON (charter §14; my positions are at the end of this block).

STATE MATRIX — shell
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160, QA-168(p) | loading: local facts reading | `boot` (native splash) only; no network before the route resolves; the route resolves while the API fake hangs forever | totality test; prodBootstrap local-first "/me never settles" |
| QA-168(p) | loading: Keychain or secure store hung | `boot` within the deadline, then a pre-sign-in route; tokens kept (non-destructive) | useBoot test with a never-resolving loadTokens |
| QA-106 | empty: no session | (R2) `P1.age`, `P1.ageBlocked` or `signIn` only; never onboarding, connect or main | totality inv 1 |
| QA-157 | partial: session, flags of another uid or unread | `boot` until the deadline, then fail toward onboarding, never main | totality inv 2 and the main rule |
| QA-019, QA-165(p) | stale: the stored record's uid ≠ the /me id | SESSION_DEAD before any socket, health, cold-lane or emit work; (R2, RA-137) then `boot` (ending), then `age{notice:'sessionEnded'}` | prodBootstrap local-first "mismatched record" |
| QA-007, QA-167(p) | stale: access token past the 15 min TTL (cold or warm) | one refresh, one reopen, (R2) no down banner past the grace period | shadow.socketStaleToken; cutover G11e TTL run |
| QA-007, QA-166(p) | offline cold start with a session | main; session kept; 0 mints, 0 Health Connect reads; (R2, P1-N A) the cause-neutral down banner after the grace period; Retry single-flight; (R3, C10) no policy version arrives, so no policy notice, and nothing waits for one | prodBootstrap local-first offline; G11e airplane mode |
| QA-006 | offline → online flap | hysteresis; no "Back online." on the first connect; capped announcements; monotonic clock | connectionDisplay.test.ts seeded flap |
| RA-18 | (R2, P1-N A) no network, server unreachable, or 429 while the network is up | one cause-neutral down state (`shell.unreachable.*`); no key, glyph or copy claims "offline" | connectionDisplay.test.ts; a static check that `shell.offline.title` and `shell.offline.still` are absent from both catalogs |
| (R2, RA-136) | Try again inside the hold | retry failed, with 0 requests | connectionDisplay.test.ts with the hold fake |
| (R2, RA-136) | storm cap reached | down, plus exactly one /me probe | shadow.socketStaleToken deleted-account case |
| QA-174(p) | error: refresh dead mid-session | one teardown; the `sessionEnded` notice once, (R2, P1-K B) drawn by the age page from `route.notice`; Google sign-out; health lane stopped before resetWarm; (R2, item 67) age reset to unasked; (R3) `signInIncomplete` and the in-memory policy version cleared | shadow.sessionEndBridge; sessionTeardown race |
| QA-121 | error: render crash | PageErrorBoundary with catalog copy; no Error.message rendered or logged; splash hidden first; (R2, RA-135) on a tab, a pushed screen, a modal and at the root | PageErrorBoundary.test.tsx |
| QA-009-class | slow: /me, refresh or teardown slow | refresh bounded at 15 s (session.ts:28); (R2, C1) REST requests bounded at 15 s; each teardown step bounded at 1500 ms; the ending hold bounded | shadow.refreshNeverSettles; teardown deadline test; apiClient deadline test |
| QA-010, QA-035 | reduced motion / battery saver | route fade → fadeReduced; no frame callback at still; low tier under power save; an unanswered signal reads 'low' (m/src/design/v2/motion/useMotionPolicy.ts:27-28) | motion fake; the manifest records the observed tier |
| QA-013 | 200% font | no numberOfLines, adjustsFontSizeToFit or maxFontSizeMultiplier on nav labels or the banner; a font change at runtime does not strand the splash (P12 RA-25) | static check; cutover G11e font_scale 2.0 |
| QA-038, QA-088 | RTL | tabs and back mirror; banner text start-aligned; (R2) LTR comes from X-LTR | the harness refuses a capture whose requested and observed direction differ |
| QA-028 | width 320 dp | 48 dp targets; (R2, RA-139) the down banner and Try again fit | G11e 320 dp AVD |
| — | large screen (≥600 dp) | the 560 column; chrome rects via useChromeRects | G11e 600 dp AVD |
| (R2, RA-131) | strip | absent; above the NavBar on tabs; at the bottom of pushed screens and of modals with `useChromeRects().strip` clearance; hidden on `showsNowPlaying` | composition-root strip test; G11e |
| QA-017 | process death (any route) | a fresh module graph over the persisted record resolves the same route; no replayed link | jest.resetModules case; cutover G11e am kill + Recents |
| QA-169(p) | activity recreation (remount) | ignition once per process; the machine's facts kept (module store, invariant 12); splash hidden again if shown; (R2b, F-EXIT A) on a pre-sign-in root, a configuration recreation passes through the background and counts as an exit: asked again | ShellRoot remount test; cutover run 5 |
| QA-170(p), QA-120 | deep link cold, warm, signed out, malformed, replayed from history; (R2, RA-138) held through the age route | held through boot, delivered once on connect/main to its uid, dropped otherwise; the `shell.link.notConnected` notice on main | linking.test.ts; cutover G11e am start |
| QA-086 | back on a root / pushed / modal | root exits (BackHandler false); push pops; modal beforeRemove never prevented; (R2, RA-159) an exit from a pre-sign-in root resets age; (R2b, charter §9) the listener acts only while its root is focused, so back inside `P1.legalDoc` pops the reader and dispatches nothing; (R3, RA-166 hole 6) back on `signIn` while a sign-in is pending also clears `signInPending`, abandons the attempt and frees the latch | MainTabs tests; shadow.ageNoTrace exit cases; (R3) shadow.ageNoTrace "back while pending" |
| QA-103, QA-018 | blur / unmount of every route | teardown parity per route; 0 frame callbacks while blurred | ROUTE_FIXTURE per route (needs RA-13) |
| (R2b, items 88 and 89) | legal reader `P1.legalDoc` (privacy, terms; both languages; top, scrolled, end; font 2.0; RTL and LTR; offline) | a modal over whatever the machine resolves, never a machine route; 0 requests; no pressable inside the document; back and Close pop it to the same mounted screen with every fact unchanged; never under the down banner; a background while it is open on a pre-sign-in root applies the exit, and the return shows `age` with the reader dismissed; (R3, item 97) the top line with the current-text address in every state, with no request; (R3, P1-R2-3) the document comes from the injected resolver; (R3, P1-R2-4) a change of `ageEpoch` closes it | shadow.ageNoTrace reader case; the reader closure test (no network module, no `Linking`); navigation test "background exit with the reader open → age, reader gone"; cutover run 6; (R3) navigation test "a reset while the reader is open → the reader gone, the ask empty and unticked" |
| (R3, RA-172) | the reader over `main` while the connection is down | no banner over it | navigation test; G11e frame |
| (R3, items 92, 96 and 97; RA-168) | policy notice: hidden · shown · shown behind the down banner · dismissed · not dismissed, then a relaunch | shown only with an active session, on `main`, when S and B are positive integers, S > B, and L is absent or S > L; never on `age`, `ageBlocked`, `signIn`, the splash or over the reader; never blocks use; nothing waits for S (no route, no splash hide, no deadline); the banner wins the slot and the notice shows when it frees; a dismissal hides it at once and writes L for the record's uid only; a failed write shows it again at the next launch; 0 requests and 0 key writes before `SIGNED_IN` | shadow.policyNotice (R3, below); the policy port test (item 19 of the list); G11e P1-30 and P1-30b on the fake policy port; the cutover capture (charter §12) |
| (R3, item 96; F-96K A) | policy key across accounts and ends | another uid's key is ignored; a logout and an involuntary end keep it; `accountDeleted` removes it by prefix; a dismissal after the session ended writes nothing | the policy port test; sessionTeardown.test.ts |

STATE MATRIX — age (R2, moved from P11 under P1-I B; charter §3, §6, §8)
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-173(p) | empty | the Well holds the hint; Continue absent (never disabled); no default value | age page test |
| QA-173(p) | partial: month only or year only | the hint; the IME done key does not submit | age page test; shadow.ageGate "incomplete" |
| (R2, item 79) | date valid, consent box unticked | the Well keeps the hint; 0 effects | age page test |
| (R2, item 79) | date valid, box ticked | Continue crossfades in, at most one Well change per 400 ms; (R2b, item 82) tickable in the lab and at G11P | age page test on the Well clock |
| (R2) | untick after valid; or the date edited to partial or invalid while ticked | Continue leaves; the box keeps its own state | age page test |
| QA-173(p) | invalid.month / invalid.year / invalid.future (FY-2) | one line at a time; nothing submitted | shadow.ageGate |
| QA-173(p) | valid + ticked → pass | `age: passed` in process memory; 0 KV writes, 0 Keychain writes, 0 requests, 0 logs carrying the input; fields and box cleared; (R2b, RA-154) with recording on, the attestation also carries `consent{version, language, hash}` for the rendered catalog, under the same zeros; with recording off, none; (R3) `signInIncomplete` cleared | shadow.ageNoTrace; the attestation jest case (charter §12) |
| QA-173(p) | valid + ticked → block | `ageBlocked`; the same zeros; no "yet", threshold, retry or entered values; the item-76 mistake line, (R2b, item 81) worded "leaving this screen and coming back asks again"; (R3) `signInIncomplete` cleared | shadow.ageNoTrace |
| (R2, item 79) | a submit without `consented` | 0 effects; age stays unasked | shadow.ageNoTrace |
| RA-127 | (R2b) a pure JS remount, no lifecycle transition | blocked, passed and the notice survive (module store, invariant 12) | shadow.ageNoTrace remount case |
| RA-127 | process death | blocked and passed reset to unasked | shadow.ageNoTrace isolateModules case |
| (R2, RA-159; R2b, item 81) | exit by Back on `age`, `ageBlocked` or `signIn`, by Close on `ageBlocked`, or the app going to the background on any of the three (with or without the reader over it) | `PRE_SIGNIN_EXIT{cause}`: age unasked, the attestation discarded, the notice cleared, before the default back handler runs; (R3) `signInIncomplete` cleared and `ageEpoch` bumped | shadow.ageNoTrace exit cases; cutover runs 1–3 |
| (R2b, invariant 16) | a background while the Google step (Play services check included, RA-162) is in flight | deferred, never dropped: applied at the step's outcome if the app is still in the background then; never applied before a successful outcome installs (RA-163) | shadow.ageNoTrace deferral case; shadow.signInAttestation RA-162/RA-163 cases; cutover run 4 |
| (R3, items 91 and 94; invariant 16; this replaces the row above) | the Google step settles without a sign-in: a cancel, an error of the Play services check or of the chooser, a result with no idToken | `age` unasked, the attestation discarded, `ageEpoch` bumped, 0 requests, whether or not a background was reported; the route is `age` | shadow.ageNoTrace settle cases (R3), both delivery orders; shadow.signInAttestation; cutover runs 4 and 7 |
| (R3, item 95; RA-166 hole 2; RA-173) | `age` with the sign-in-incomplete line | drawn from `route.notice === 'signInIncomplete'` above the question; empty and unticked (keyed by `ageEpoch`); no cause, no provider, no "account"; gone after a pass, a block, an exit, a sign-in or a teardown; no timer. RA-173: it must show after an ordinary cancel whichever of the settle and the resume JS sees first | shadow.ageNoTrace settle cases; the age page test; G11e P1-A16 at 1.0 and 2.0; cutover run 4; G11P |
| (R3, item 94) | the exchange fails after an account was chosen | `age` stays passed; the route stays `signIn` with its error; no line. A background reported during the exchange and still in force at the failure resets (no line). RA-173: the chooser's own background must not count as that | shadow.ageNoTrace exchange cases, both delivery orders; cutover run 10 |
| (R3, RA-166 hole 3) | a second press while a step is in flight | 0 SDK calls, no `off`, the pass kept, still busy | shadow.ageNoTrace "second press" |
| (R3, RA-163; invariant 18) | the exchange succeeds while the app is in the background | signed in; `SIGNED_IN` before `off`; the route leaves for onboarding, connect or main, never `age` | shadow.ageNoTrace "success in the background"; cutover run 9 |
| — | with notice: sessionEnded, accountDeleted | drawn by the age page from `route.notice`, once; (R2, item 72) sessionEnded worded without "account"; (R2b) cleared by a pre-sign-in exit | totality "age carries notice"; copy guard |
| QA-013 | 200% font | fields, lines and the box reflow; no truncation; (R2b, P1-O condition) the label is never separated from its box; (R3) the sign-in-incomplete line reflows above the question | static check; G11e A-frames at 2.0 |
| QA-038 | RTL | month on the right, year on the left, LTR digits isolated | G11e |
| RA-44 | non-ASCII digits, pasted whitespace | normalised (\p{Nd} → ASCII), trimmed | shadow.ageGate |
| RA-44 | device clock wrong (1970, 2099) | (R2, charter §2) today floored at the committed date and capped at floor + 3 years; no adult blocked | shadow.ageGate |
| (R2, regulatory P11-2) | year bounds | `[trusted year − 120, trusted year]`, never the threshold | shadow.ageGate |
| — | offline | the age step needs no network; (R2b) the reader works offline too | shadow.ageNoTrace (0 requests) |
| — | width 320 / large | the fields keep their min widths | G11e |
| (R2, items 73 and 78; R2b, items 81 and 88) | privacy row, controller line, contact row | privacy opens `P1.legalDoc{doc:'privacy'}`, never `openURL`, and the page stays mounted; the contact `openURL` receives exactly the constant, and its trip to the background resets the age state (item 81; O-9 if G5 objects); contact open failed: OPEN_FAILED plus the address as selectable text; never canOpenURL; (R3, O-9 answered) on the age ask the contact is selectable text inside `age.controller`, so the ask makes 0 `openURL` calls; the tappable row and its open-failed state remain on `ageBlocked` only | age page test; exact-string pin (R3: on `ageBlocked`); LegalLinks test |

FAILURE MODES (id · severity · origin · where · what happens · fix · pin; (R2) status at I; (R2b) status at J2; (R3) status at M1)
- RA-1 S0 · m/src/auth/authSession.ts:7-10,141-147 · (R2) CLOSED in charter (§2 C1: one record {v:2, access, refresh, uid, age?}, validated; §4 invariant 13). Pin owed: QA-165; prodBootstrap.test.ts over both ignitions, case "mismatched record → never main as A, 0 health requests, 0 emits".
- RA-2 S1 · (R2) CLOSED (C9 "the record goes with the tokens, so the age pass goes too"; TEARDOWN_DONE; item 67). Pin: sessionTeardown.test.ts "every end reason clears the record (uid and age result) before clearCurrentUser".
- RA-3 S1 · (R2) CLOSED (C9 clear scoped to the ended epoch; invariant 6). Pin: totality inv 6; a race test with a deferred disposePlayer and a sign-in inside the window.
- RA-4 S1 · (R2) CLOSED by item 66 and invariants 9 and 10. Pin: totality test (R2b: 3888 facts; R3: 7776).
- RA-5 S1 (remainder) · m/src/net/apiClient.ts:47-49 · (R2) CLOSED in charter (C1 `sessionKept:true`). Pin: shadow.apiClient401.
- RA-6 S1 · FIXED @ m/src/auth/session.ts:25-41,76-80 and authSession.ts:163-166. Pin owed: shadow.refreshNeverSettles.
- RA-7 S1 · m/src/net/socketClient.ts:110 · (R2) CLOSED in charter (C4 "a tokenless connect() means not ready"; C5). Pin: shadow.tokenlessConnect (RED at Y).
- RA-8 S1 · FIXED @ m/src/auth/authSession.ts:101-111.
- RA-9 S1 · (R2) CLOSED in charter (C4 refusal recovery; LG-B1-2's `data.code` optional). Pin: shadow.socketStaleToken (RED at Y).
- RA-10 S2 · (R2) CLOSED by DEC-195 (late facts never re-route the running process). Pin: useBoot test with a deferred KV.
- RA-11 S0 · (R2) CLOSED in charter (C2: every QA-098 case over both ignitions). Pin: describe.each over both ignitions.
- RA-12 S2 · (R2) CLOSED in charter (C4: a planted dropped detach). Pin: shadow.socketListenerParity (R24:558-611, unchanged).
- RA-13 S1 · m/src/testing/teardown.ts:169-189,199 · (R2) STILL OPEN; the R2 charter does not name it, and verdict 0001:99 gives it to LE. Pin: teardown.test.tsx planted "a table route without a fixture fails". (R2b) STILL OPEN; the new `P1.legalDoc` modal route also needs its fixture. (R3) STILL OPEN; R3 adds no route.
- RA-14 S1 · the lab has no MainActivity or BootSplash · STILL OPEN as an evidence constraint (charter §0.2). Each owed hop is listed by id in gates.json (QA-031, QA-037) and proven at the cutover G11e. (R2b) The pre-sign-in exit-and-relaunch runs join that list (charter §0.2). (R3) Runs 7 to 10 and the policy-notice capture join it. The lab cannot show the order in which a real chooser's settle and the resume arrive (RA-173).
- RA-15 S2 · m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:20-26 at I · (R2) CLOSED in charter (§2 Native, LA). Pin: linking.test.ts; QA-170(p).
- RA-16 S2 · STILL OPEN. Pin: a linking table generated from the producer.
- RA-17 S2 · m/src/net/socketClient.ts:156,213,229 · STILL OPEN. Pin: connectionDisplay.test.ts.
- RA-18 S2 · (R2) CLOSED by P1-N A (one cause-neutral down state; charter §6, §8).
- RA-19 S2 · (R2) CLOSED in charter (C1: a 401 on the retried request ends the session as dead). Pin: shadow.apiClient401.
- RA-20 S2 · CLOSED (charter §4 precedence). Pin: a precedence table over all 6 orders.
- RA-21 S1 EXPOSED · (R2) CLOSED in charter (C9 `signOutProvider`, retiring deadList.ts:10). Pin: sessionTeardown.test.ts. The device half is G11P.
- RA-23 S2 · TopBar monogram · STILL OPEN. Pin: monogram.test.ts with Intl.Segmenter deleted; G11e on the Hermes release build.
- RA-24 S2 · (R2) CLOSED in charter (§3: a message is never rendered or logged). Pin owed: a marker message absent from the tree and from the console spies.
- RA-44 S2 (R2: moved from P11) · planned m/src/auth/ageGate.ts and m/src/pages/P1/age/ageInput.ts · (R2) CHANGED. The boundary month is ruled (item 68: it blocks). The charter splits the parser (FY-2's three invalid lines; `incomplete` is never invalid) from the evaluator (a boolean over a trusted today, floored and capped at floor + 3 years), and `yearBounds()` hides the threshold. Pin: shadow.ageGate (R2, below). (R2b) Unchanged. (R3) Unchanged.
- RA-45 S0 PRE-EXISTING · FIXED @ m/src/net/socketClient.ts:413-414. The repo-wide guard is owed: shadow.noVitalInLogs.
- RA-46 S2 PRE-EXISTING · be/app/routes/auth.js:11-17; be/app/middleware/rateLimiter.js:23-29 at I · STILL OPEN (LG-B1-2 is optional). Pin: backend test "refresh does not consume the sign-in budget".
- RA-47 S3 · FIXED.
- RA-48 S2 · (R2) CLOSED by X-LTR A, its own PR before any G8d (charter §0.2).
- RA-49 S3 · G9 madge on the judged head · STILL OPEN.
- RA-117 S1 PRE-EXISTING · m/src/auth/authSession.ts:135-139,203-207 · (R2) CLOSED in charter (C2: one subscription at ignition; dead → ENDED → SESSION_DEAD; cleared never starts another). Pin: shadow.sessionEndBridge; the cutover revoke capture (§12).
- RA-118 S2 · (R2) CLOSED in charter (C1: the ended epoch is captured before the bump). Pin: shadow.endedEpoch.
- RA-119 S2 PRE-EXISTING · (R2) CLOSED in charter (C1: a monotonic source for the hold and the storm window). Pin: shadow.refreshHoldClock.
- RA-121 S2 · (R2) CLOSED in charter (§0.3 statuses; the ROUTE_TABLE gate), with a gap (RA-158). Pin: shadow.regulatedSlots (R2, below). (R2b) The reader's route counts each bundled document as an R key under the same gate (charter §0.3). (R3) `shell.notice.policyChanged` joins the `main` routes' derived keys and `legal.reader.online` the reader's (charter §7, §8); the derived-equality case covers both without a source change.
- RA-124 S3 · (R2) CLOSED (charter §0.4).
- RA-125 S2 PRE-EXISTING · (R2) CLOSED in charter (§3 Avatar). Pin: shadow.noAvatarUrl.
- RA-127 S2 (R2: moved from P11) · (R2) CHANGED: invariant 12 adopted the module store and "a new process asks again". (R2b) CHANGED again by item 81. Every pre-sign-in exit resets. Under F-EXIT A a configuration recreation is an exit, so only a pure JS remount keeps the answer. This fails toward asking again and breaks no ruling. Pin: shadow.ageNoTrace remount case (pure JS) and cutover run 5 (the observed outcome recorded). (R3) F-EXIT A is ruled (DEC-196).
- RA-154 S1 (P1) INTRODUCED (R2) · item 80 missing from the charter · (R2b) CLOSED in charter:
  - §7 "The full age-consent record. O-7 is closed by item 80" (items 83, 86, 87, 90);
  - §2 age-consent wiring (recording on: `consent{version, language, hash}` from `src/legal/terms.ts` and the rendered catalog; off: none);
  - §3 Age result (`submit` gains `language`);
  - §4 `AGE_PASSED`, `Attestation`, invariant 10 (the triple under the same zeros);
  - REG-P1-R2-1: the device keeps only `{over16, on}` in the record.
  - Pin: the attestation jest case (charter §12); P11's shadow.signInAttestation and be shadow.ssoAttestation. NOT VERIFIED until they run.
- RA-158 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter (§0.3 "not opt-in"; §5 `regulatedKeys` required, typed from the page's `copy/keys.ts` R class and derived; §1 the derived-equality test with a planted undeclared key). Pin: shadow.regulatedSlots (R2, below).
- RA-159 S1 (P1) INTRODUCED (R2) · back, Close and Home kept `blocked` and `passed` in a living process · (R2b) CLOSED in charter by item 81:
  - §4 `PRE_SIGNIN_EXIT{cause}` (back, close, background, dispatched before the default handler) and `SIGN_IN_PENDING` with the background deferral;
  - invariants 12, 16 and 17;
  - §9 Back (focused-root listener; never prevented);
  - §8 the mistake line's new intent;
  - §12 cutover runs 1–6 on API 30, 34 and 36 from the launcher with no force-stop.
  - Pin: shadow.ageNoTrace (R2b, below); the age page test (Close and hardware back through the BackHandler fake). NOT VERIFIED until the six runs.
  - (R3) Its deferral part is CHANGED by items 91 and 94 (RA-166). Run 4's expected result is now `age` with the line; runs 7 to 10 are added. Pin: shadow.ageNoTrace (R3, below).
- RA-162 S2 (P2) INTRODUCED (R2b) · P11 charter §2 C7 ("raises `SIGN_IN_PENDING(on)` before the Google step"); P1 §4 ("the Google chooser and the Play services dialog put the app in the background"); m/src/auth/auth.ts:97-98 (`hasPlayServices`, then `signIn`).
  - What happens: §4 counts on the deferral covering the Play services dialog, but C7 ties the latch only to "the Google step". If the latch is raised between `hasPlayServices` and `signIn`, a Play services update dialog backgrounds the app with no pending flag. The exit applies, and the person returns from Google's own dialog to the age step with the pass and the tick gone.
  - Fix: C7 states that `SIGN_IN_PENDING(on)` is raised before `hasPlayServices` and lowered at the port's typed outcome, after `completeSignIn` (RA-163).
  - Pin: shadow.signInAttestation "B1-RA-162" (P11 block).
  - (R3) CLOSED in charter (DEC-196; §4 "`on` is raised before `hasPlayServices`"; P11 C7), and its expected result is CHANGED by item 91: a failed check is a Google-stage error, so the person lands on `age` with the line. A check that passes still goes on to the chooser with the pass kept.
  - (R3) A fact for the evidence: in google-signin 16.1.2 the check rejects as soon as it shows the dialog, not when the dialog is dismissed, and the dialog is drawn over the app's own activity. The reset and the line therefore arrive while Google's dialog is still up. "The dialog dismissed lands there" (charter §12, P11 §10) should read "the dialog shown".
- RA-163 S2 (P2) INTRODUCED (R2b) · P1 charter §4 `SIGN_IN_PENDING(on|off)` ("off at its typed outcome"), invariant 16 ("leaves age at unasked unless it signed in"), `SIGNED_IN` ("completeSignIn without passed makes 0 requests").
  - What happens: the charter does not order the deferred exit against `completeSignIn`. If `off` is dispatched first on a success while the app is in the background (the person pressed Home during the exchange), the deferred exit sets `age:'unasked'`. `completeSignIn` then finds no pass and refuses, so a sign-in the server completed is discarded (the account exists, the client asks again). A later sign-in with that account is still fine, which bounds the effect.
  - Fix:
    - On a success, `SIGNED_IN` (with `completeSignIn`) runs first and `SIGN_IN_PENDING(off)` after it.
    - On any other outcome, `off` applies the deferred exit.
    - Invariant 16 states the order.
  - Pin: shadow.signInAttestation "B1-RA-163" (P11 block); the deferral cases of shadow.ageNoTrace (below).
  - (R3) CLOSED in charter (§4 `SIGNED_IN` "dispatched before `SIGN_IN_PENDING(off{signedIn:true})`"; invariant 18; DEC-196). The second Fix bullet is superseded by the settle table (§2). Pin: shadow.ageNoTrace "success in the background" (R3), which reads the order from the store.
- RA-165 S3 (P2) INTRODUCED (R2b) · charter §7 line 484 at J2 ("Whether the age consent also needs a consent record on the account once recording is on is O-7"), directly above the R2b line that closes O-7 · Two contradicting sentences in one section; a reader can implement the stale one. Fix: strike the R2 sentence, or mark it "(superseded by item 80)". Pin: none (hygiene). (R3) CLOSED (§7: the sentence is struck).
- (R3) RA-166 S1 (P1) INTRODUCED by item 91 (round 2 wave 2, verdict 0024) · the deferral reset only while a background was still in force · CLOSED in charter, hole by hole:
  - hole 1, the step boundary: item 94; §2 settle classification (the one table that decides a reset); P11 C7 `stage`;
  - hole 2, no surface for a Google-step error: §3 "Sign-in-incomplete line"; §4 `signInIncomplete`; invariant 20; §8 `shell.notice.signInIncomplete`. Its trigger is RA-173;
  - hole 3, IN_PROGRESS: §4 "IN_PROGRESS is not a settle"; P11 C7. The SDK model is RA-175;
  - hole 4, no dependence on an observed background: §4 `resetAge` "whether or not a background was reported"; invariant 16;
  - hole 5, the order on success: §4 `SIGNED_IN`;
  - hole 6, the latch: §4 "`back` and `close` are never deferred"; invariant 19; §9; P11 C7 "An abandoned attempt". Closed on F-ABANDON A; it reopens if B is ruled.
  - Pin: shadow.ageNoTrace settle cases and reducer property (R3, below); P11's shadow.signInAttestation. NOT VERIFIED until they run and until cutover runs 4 and 7 to 10.
- (R3) RA-167 S2 · CLOSED in charter (§4 `on` bullet; invariant 18; §6 "Foreground and remount"; §12 runs 8 and 9; P11 §2, §4, §10).
- (R3) RA-168 S2 at B1, S1 at the cutover · the policy notice had no state · CLOSED in charter (§2 C10: the wire field, the bundled version, the device key, the pure rule; §3; §5 the notice slot and its precedence; §6 Main; §7; §12). It stays a cutover blocker until the capture of §12 and the REG-206 entry exist. Residual: RA-174. Pin: shadow.policyNotice (R3, below) and the policy port test.
- (R3) RA-172 S3 · the P1 parts are CLOSED (§6 and §12: the reader over `main` while down; `am force-stop` and a relaunch on a pre-sign-in root give `age`, unasked). The P12 line is outside this round and STILL OPEN.
- (R3) RA-173 S2 (P2) INTRODUCED (R3) · NOT VERIFIED · charter §4 `SIGN_IN_PENDING(off)`: `resetAge` ("`signInIncomplete` is set only if the app is in the foreground at that moment; in the background the return shows the plain question") and the exchange-failure bullet ("a deferred background applies … only if the app is still in the background then"); invariant 20 ("only after a foreground settle").
  - What happens: both rules read whether the app is in the foreground at the instant the step settles. The charter itself says the chooser puts the app in the background (§4). In google-signin 16.1.2 the chooser's result is produced in the activity-result callback, which Android delivers before the activity resumes. If JS sees the settle before the resume:
    - an ordinary cancel is a settle "in the background", so no line is set, and the person returns to an empty age question with no reason. That is hole 2 again, on item 95's main path;
    - an exchange that fails fast (no network right after the chooser) finds the chooser's own deferred background still in force, so the pass is reset and the error is never shown. That is item 94 unmet, and cutover run 10 becomes order-dependent.
  - Why nothing at B1 catches it: `BootFacts` holds no foreground fact and no event reports a return to the foreground, so the 7776-fact totality cannot see either rule. A jest case that reports `active` before the settle is green on both orders. The lab's fake port has no real chooser. The first real evidence is cutover run 4.
  - Fix, the architect's to write:
    - set `signInIncomplete` on every `resetAge` settle, whatever the lifecycle state, and let the next applied exit clear it. The line is neutral, and under F-EXIT A no JS signal separates "the chooser is on top" from "the person went Home". No ruling asks for the plain question after a settle in the background;
    - when the Google step returns an account, drop the chooser-era deferred background. Only a background reported after that moment, and not followed by a return, resets at an exchange failure;
    - carry what the adapter observed in the settle (or add a foreground fact and its event), so the pure machine decides and the totality covers it.
  - Pin: shadow.ageNoTrace settle and exchange cases in both delivery orders (R3, below). The "settle is seen first" cases are RED against §4 as written. Device: cutover runs 4, 7 and 10 with the AppState log beside the settle; G11P's cancel.
- (R3) RA-174 S3 (P2) INTRODUCED (R3) · charter §2 C10 ("written only at a dismissal … and never lowered"; show only when "L is absent or S > L").
  - What happens: one mistaken high value of `PRIVACY_POLICY_VERSION` (20 for 2), once dismissed, is stored as L. After the server is corrected, every real version up to 20 shows nothing for that account until it is deleted. The parity pin holds the constant equal to the bundled version at each commit; it does not bound its step.
  - Fix: state that the constant rises by exactly 1 per publication and pin it in the backend test that reads `config/terms.js` beside the bundled version; or show on `S > B && S !== L`, which heals itself and fails toward showing.
  - Pin: shadow.policyNotice "a rollback after a dismissal" records today's rule, so a change of rule is a visible edit.
- (R3) RA-175 S3 (P2) INTRODUCED (R3) · charter §2 settle table, row "IN_PROGRESS | — | false | false", against §4 "without an `off`"; P11 C7.
  - What happens: the table gives IN_PROGRESS a settle value while §4 says it dispatches nothing. And the SDK model is reversed: in google-signin 16.1.2 a second native call rejects the earlier call's promise with IN_PROGRESS and takes over. With the adapter's single-flight latch, the only attempt that can receive IN_PROGRESS is one an exit already abandoned, which dispatches nothing.
  - Fix: say so in §4 and C7, and drop the table row or mark it "no dispatch".
  - Pin: shadow.ageNoTrace "second press" (0 SDK calls, no `off`).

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
- Activity recreation via a font-scale or locale change mid-boot → one ignition, splash hidden; (R2b, F-EXIT A) on a pre-sign-in root the age facts reset, elsewhere they are kept.
- (R2, RA-159) Block, Close, relaunch; pass, back on sign-in, relaunch → asked, asked. (R2b) Block, font_scale 2.0 → asked again under F-EXIT A (run 5 records what is observed).
- (R2b, item 81) Pass, Home, return → age. Pass, open the chooser, cancel → sign-in. Pass, open the chooser, Home, cancel in the background → age on return. Pass, open the chooser, Home, the exchange succeeds in the background → signed in (RA-163).
  - (R3, items 91 and 94; this replaces the second case above) Pass, open the chooser, cancel → `age`, asked again, with the line. Pass, open the chooser, Home, return, cancel → `age`.
- (R2b, RA-162) Pass, tap the Google button on an AVD whose Play services ask for an update → the dialog appears and is dismissed → still sign-in with the tick.
  - (R3, item 91; this replaces the expected result above) → `age`, unasked, with the line, 0 chooser calls and 0 requests.
- (R2b, items 88 and 89) Pass, tick, open the terms, scroll to the end, back; then open the policy in airplane mode, back → sign-in with the tick, 0 requests, no background transition. Press back twice fast on the reader → first press pops, second exits with the reset.
- (R2b) The reader open on `signIn`, then Home, then return → `age`, the reader dismissed.
- (R2, item 79) 10 box toggles in 1 s with a valid date → the Well settles to the box's last state. A Continue press while the Well still shows Continue but the box is already unticked → 0 effects (the submit reads `consented` from the box at press time, never from the Well).
- (R2) An under-16 answer, then a second answer of 1990 in the same process → still blocked.
- (R2) Device clock at 1970-01-01 and at 2099 → floored and capped; an adult passes either way.
- (R3, RA-173) The same cancel with the resume seen before the settle and with the settle seen before the resume → `age` with the line both times.
- (R3, item 94) Pass, choose an account, the exchange fails at once (airplane mode after the chooser) → still sign-in with its error and the pass, in both orders. Home during the exchange and the failure while away → `age`, no line. Home, a return, then the failure → still sign-in.
- (R3, hole 6) Pass, press Google, back during the exchange, the 200 arrives 5 s later → 0 Keychain writes, no session, and the next visit starts at `age` with the button live. Back in the same tick the install's first write began → signed in, exactly one install, never half.
- (R3, hole 3) Ten presses of the Google button in 1 s → 1 Play services check, 1 chooser call, 1 exchange.
- (R3) Cancel 20 times in a row → 20 resets, `ageEpoch` up by 20, the age page empty and unticked each time, 0 requests, 0 writes.
- (R3, C10) `policy.version` as "3", 3.5, 0, −1, NaN, Infinity, 2^53, null, absent, an object → no notice and no key write. S above B by 1 and by 1000 → the notice. The same S on every `/me` of a session → one notice, and after a dismissal none.
- (R3, C10) Dismiss, then a logout and a sign-in as another account on the phone → that account sees the notice (F-96K A). Dismiss, delete the account, sign in again → shown again (toward showing). Dismiss while the key store throws → hidden now, shown at the next launch.
- (R3, C10) `/me` hangs forever at a cold start → `main` resolves, the splash hides, no notice. S arrives 30 s later → the notice appears with no route change.

RED-FIRST TESTS (owned by P1)
1. (R2b) shadow.bootMachine.totality.test.ts (R2b, below: the fact space gains `signInPending`). (R3) Re-cut below: the space gains `signInIncomplete` (7776) and the age route's notice rule.
2. shadow.tokenlessConnect.test.ts (unchanged; P1/brief.md:492-558 at I).
3. shadow.socketStaleToken.test.ts (unchanged; :559-631).
4. shadow.socketListenerParity.test.ts (R24:558-611, unchanged).
5. shadow.endedEpoch.test.ts (unchanged; :632-671).
6. shadow.sessionEndBridge.test.ts (unchanged; :672-704). (R2) The subscription lives in C2's ignition, so the `bindSessionEnd` binding may adapt to it.
7. shadow.refreshHoldClock.test.ts (unchanged; :705-744).
8. shadow.apiClient401.test.ts (unchanged; :745-797).
9. shadow.refreshNeverSettles.test.ts (unchanged; :798-841).
10. shadow.noVitalInLogs.test.ts (unchanged; :842-898).
11. shadow.regulatedSlots.test.ts (R2, below). (R3) Unchanged; carried by reference.
12. shadow.noAvatarUrl.test.ts (unchanged; :921-941).
13. (R2, moved from P11) shadow.ageGate.test.ts (R2, below). (R3) Unchanged; carried by reference.
14. (R2, moved from P11) shadow.ageNoTrace.test.ts (R2b, below). (R3) Re-cut below.
15. As R24 items 1–9 (prodBootstrap over both ignitions, sessionTeardown, linking, connectionDisplay, ShellRoot, PageErrorBoundary, MainTabs, monogram), unchanged in substance. (R3) prodBootstrap adds "phase 2 hands `policy.version` of `/me` to the policy port; phase 1 makes 0 requests". sessionTeardown adds "`accountDeleted` removes the policy key; a logout and an involuntary end keep it".
16. (R2) The age page test: the box gates Continue, the box is cleared on submit and unmount, Close and back dispatch the RA-159 exit, and the contact `openURL` gets the exact constant. (R2b) The privacy row calls `openLegalDoc` and never `openURL` (charter §12). (R3) The line shows for `notice:'signInIncomplete'` and is gone after a pass, a block and an exit; a change of `ageEpoch` remounts the page empty and unticked; the ask makes 0 `openURL` calls, and the exact-constant pin moves to `ageBlocked`.
17. (R2b) The reader closure test: `LegalReader`'s closure imports no network module and no `Linking`, and a rendered document has no pressable node (charter §12). (R3) Also: no voice-role text, with a planted control; `LegalDocRoute.tsx` imports nothing under `src/legal/documents`; the injected resolver covers every `LegalDocName` × language.
18. (R2b) The attestation case: recording on → the triple for the rendered catalog; recording off → `{over16, on}` alone (charter §12).
19. (R3) shadow.policyNotice.test.ts (new, below), and the policy port test through the shell adapter with the key-value fake: a dismissal writes one integer under the record's uid and nothing else; another uid's key is ignored; a failed write hides the notice now and shows it at the next launch; a dismissal after the session ended writes nothing; 0 requests and 0 key writes before `SIGNED_IN`; S is cleared at `TEARDOWN_DONE`.
20. (R3) The navigation tests: a reset while the reader is open closes it and leaves the ask empty; the policy notice's slot order (the banner, then the link notice, then the policy notice, then the readings notice), one at a time; the reader over `main` while down shows no banner.

EVIDENCE PLAN (DEC-192)
- jest at B1: the tests above, with real modules over the Q3 fakes.
- G11e at B1 (lab, fake ports; the manifest names the AVD, its API level and its GPU renderer):
  - the shell frames by the column rule at font 1.0, 1.5 and 2.0; 320 dp and ≥600 dp AVDs; LTR after X-LTR;
  - (R2) the age ask, consent box and IME states on API 30, 34 and 36, with 3-button and gesture navigation on 36; (R2b, item 82) with the box actually ticked;
  - the blocked state; with-notice frames;
  - (R2b) the reader over the age ask with the sample document, at 1.0 and 2.0, RTL and LTR, then back: the ask frame pixel-equal to before.
  - (R3) the age ask with the sign-in-incomplete line at 1.0 and 2.0 (P1-A16); the policy notice alone and behind the down banner, both faces, at 2.0 and RTL (P1-30, P1-30b); the reader on API 36 with 3-button and gesture navigation; the reader over `main` while down; a reset while the reader is open.
- G11e at the cutover (real activity, real ports, local evidence backend):
  - airplane-mode cold start; a cold start past the TTL; `am start -W` deep links (including one held through the age route);
  - `am kill` + Recents; "Don't keep activities"; font_scale 2.0 in the foreground; keyevent 4; TalkBack's own log;
  - a server-side family revoke mid-session, with logcat showing one teardown and the lane stopped (RA-117);
  - (R2b, RA-159) the charter's six runs (§12) on API 30, 34 and 36, from the launcher, no force-stop, plus the RA-162 Play services dialog and the RA-163 background success.
  - (R3) Run 4 now expects `age` with the line, and runs 7 to 10 are added (charter §12). For runs 4, 7 and 10 the capture carries the app's own log of AppState transitions beside the settle, in arrival order (RA-173). The policy notice with the server's version above the bundled one: shown right after sign-in, dismissed, absent at the next launch. `am kill` or `am force-stop` on a pre-sign-in root, then a relaunch: `age`, unasked.
- G11P only (never from an emulator): the 50-transition leak loop, frame timing, cold start ≤ 1000 ms, a real network loss, a deep link on the release build, Google sign-in on the release client, the chooser after an involuntary end (RA-21); (R2b, item 82) the age box ticked on the way, nothing recorded server-side before M4; (R3, items 91 and 95) a cancel in the real chooser lands on `age` with the line.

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
- (R2b) A jest lifecycle fake proves the reducer, not that the reader opens without a background transition. Only run 6's log of AppState transitions proves that.
- (R2b) A deferral test that dispatches `SIGN_IN_PENDING` by hand proves the reducer, not where the adapter raises the latch. RA-162 and RA-163 are pinned through the adapter with the Google module's own mocks.
- (R2b) A totality space without `signInPending` (round 1's 1944) leaves half of the new fact space unchecked.
- (R3) A totality space without `signInIncomplete` (3888) leaves half of the space unchecked, and no totality sees the foreground rules at all (RA-173).
- (R3, RA-173) A lifecycle fake that reports `active` before the chooser's settle models one of two delivery orders. A cancel case run only in that order proves the line on a path the device may never take.
- (R3, RA-175) A Google mock whose second `signIn()` rejects with IN_PROGRESS models nothing the SDK does: 16.1.2 rejects the earlier call. The single-flight proof is "0 SDK calls on the second press".
- (R3) jest.setup.js:30-37 mocks the Google module without `isErrorWithCode` and `statusCodes`. On that mock `auth.ts:14` throws a TypeError inside the failure mapper, so a "Google-step error resets" case can pass on an accident. The cases below mock the module whole, inside the isolated registry.
- (R3, hole 6) An abandon test whose fake transport honours the abort proves the abort, not the mark. The case below answers 200 after the abort.
- (R3, C10) Before M4 the bundled version is null and the server omits the field, so every policy-notice case is "nothing shows". The table plants B and S; a test that reads the real constants passes on an empty mechanism.
- (R3, RA-162) A Play services case that settles "when the dialog is dismissed" models the wrong moment: the check rejects when the dialog is shown.

PROPOSED TESTS (P1) — m/src/__tests__/; read as untrusted; only fakes and import bindings may adapt. Unchanged sources are as listed above, verbatim at their lines in docs/design-v2/pages/B1/P1/brief.md at I (118e7fd). (R3) Two more are carried by reference, verbatim at their lines in docs/design-v2/pages/B1/P1/brief.md at M1 (2ff1630): shadow.ageGate.test.ts (:1013-1082) and shadow.regulatedSlots.test.ts (:1230-1269). The three sources below replace or add to the round-2b ones.

=== shadow.bootMachine.totality.test.ts (R3) ===
// RA-3, RA-4, RA-127, B1-RA-159, B1-RA-166 · QA-106, QA-157, QA-168 (proposed): P1's boot route machine (charter §4 at
// 2ff1630) is total over its fact space and holds invariants 1, 2, 6 and 9. (R2b) The space gained `signInPending`.
// (R3) It gains `signInIncomplete` (7776 facts), which changes only the notice of the age route. Neither new fact ever
// changes a route's name. The space includes combinations no event sequence reaches; the machine must still be total
// there. RED until src/pages/P1/boot/bootMachine.ts exists. Only the import binding may be adapted; the fact names are
// the charter's.
export {};

import { resolveBootRoute } from '../pages/P1/boot/bootMachine';

type Facts = Parameters<typeof resolveBootRoute>[0];
type Flags = { uid: string; onboardingSeen: boolean; connectResolved: boolean } | null;
type Shape = {
  phase: string; session: string; uid: string | null; flags: Flags; age: string; endReason: string;
  signInPending: boolean; signInIncomplete: boolean;
};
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
                  for (const signInPending of [false, true])
                    for (const signInIncomplete of [false, true])
                      out.push({ phase, session, uid, flags, age, endReason, signInPending, signInIncomplete } as unknown as Facts);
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
const preSignIn = (f: Facts) => x(f).phase === 'ready' && x(f).session !== 'ending' && !(x(f).session === 'active' && x(f).uid !== null);

describe('shadow · P1 boot route machine · total, pure, and holding its invariants', () => {
  it("the space is the whole product of the charter's fact values (2·3·3·9·3·4·2·2)", () => {
    expect(ALL).toHaveLength(7776);
  });

  it('every fact set resolves to a named route without throwing, mutating or varying', () => {
    for (const f of ALL) {
      const frozen = deepFreeze(JSON.parse(JSON.stringify(f)) as Facts);
      const first = resolveBootRoute(frozen);
      expect(typeof first.name).toBe('string');
      expect(resolveBootRoute(frozen)).toStrictEqual(first);
    }
  });

  it('B1-RA-159: signInPending defers an exit and never changes a route', () => {
    for (const f of ALL) {
      if (x(f).signInPending) continue;
      expect(resolveBootRoute(patch(f, { signInPending: true }))).toStrictEqual(resolveBootRoute(f));
    }
  });

  it('B1-RA-166: signInIncomplete never changes a route name, and changes a route only on the unasked age route', () => {
    let changed = 0;
    for (const f of ALL) {
      if (x(f).signInIncomplete) continue;
      const off = resolveBootRoute(f);
      const on = resolveBootRoute(patch(f, { signInIncomplete: true }));
      expect(on.name).toBe(off.name);
      if (preSignIn(f) && x(f).age === 'unasked') {
        expect(on).toStrictEqual({ name: 'age', notice: 'signInIncomplete' });
        changed += 1;
      } else {
        expect(on).toStrictEqual(off);
      }
    }
    expect(changed).toBeGreaterThan(0);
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

  it('before sign-in: blocked gives ageBlocked, passed gives signIn, and unasked gives age with its notice (item 95 ahead of the end reason)', () => {
    let checked = 0;
    for (const f of ALL) {
      if (!preSignIn(f)) continue;
      if (x(f).age === 'blocked') expect(resolveBootRoute(f)).toStrictEqual({ name: 'ageBlocked' });
      if (x(f).age === 'passed') expect(resolveBootRoute(f)).toStrictEqual({ name: 'signIn' });
      if (x(f).age === 'unasked') {
        const notice = x(f).signInIncomplete ? 'signInIncomplete' : x(f).endReason;
        expect(resolveBootRoute(f)).toStrictEqual({ name: 'age', notice });
      }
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

=== shadow.ageNoTrace.test.ts (R3) ===
// B1-RA-127, B1-RA-159, B1-RA-166, B1-RA-167, B1-RA-173, B1-RA-175 · QA-173 (proposed); DEC-194 items 4, 66, 67, 79,
// 81, 88, 91, 94 and 95; P1 charter §2 (settle classification) and §4 invariants 10, 12 and 16 to 21 at 2ff1630.
// An answer leaves no trace (no KV write, no Keychain write, no request, no log carrying the input); a submit without
// the tick does nothing; a pure JS remount keeps the answer; every pre-sign-in exit resets it; opening the policy or
// the terms is not an exit. (R3) A Google step that settles without a sign-in resets the pass and shows the neutral
// line; an exchange failure keeps the pass; a second press reaches no SDK; a success is never discarded; back while
// pending abandons the attempt. The settle cases run through the sign-in adapter with the Google module mocked whole,
// never by a hand-dispatched SIGN_IN_PENDING; only the last case dispatches by hand, and it says so.
// Two delivery orders are run for every chooser outcome: the resume seen before the settle, and the settle seen before
// the resume (google-signin 16.1.2 settles in the activity-result callback, which comes before the resume). The
// "settle is seen first" cases are RED against charter §4 as written at 2ff1630 (B1-RA-173); they stand or fall with
// the architect's answer to it. Every mock is required inside the isolated registry. RED until P1's adapters and boot
// store land. Only the bindings may adapt: the modules and exports, the lifecycle report's name, the events' shapes,
// the store's subscribe, where `ageEpoch` is read, and the Google literals (owned by src/auth/authErrors.ts).
export {};

const LOGS = ['log', 'warn', 'info', 'error', 'debug'] as const;
const OFF = { TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, AGE_CONSENT_VERSION: null, AGE_CONSENT_TEXT_HASHES: {} };
const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };
type Reply = { status: number; body?: unknown; headers?: Record<string, string> };
const OK200: Reply = { status: 200, body: { token: 'acc', refreshToken: 'krt', user: USER } };
const ACCOUNT = { type: 'success', data: { idToken: 'id-1' } };
const coded = (code: string) => Object.assign(new Error('native'), { code });
const tick = () => new Promise<void>((r) => setImmediate(r));
type St = { age: string; session: string; signInPending: boolean; signInIncomplete: boolean; ageEpoch: number };

function load() {
  jest.doMock('../legal/terms', () => OFF);
  jest.doMock('@react-native-google-signin/google-signin', () => ({
    GoogleSignin: {
      configure: jest.fn(), hasPlayServices: jest.fn().mockResolvedValue(true), signIn: jest.fn(),
      signOut: jest.fn().mockResolvedValue(undefined), revokeAccess: jest.fn().mockResolvedValue(undefined),
    },
    statusCodes: { SIGN_IN_CANCELLED: '12501', IN_PROGRESS: 'ASYNC_OP_IN_PROGRESS', PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE', SIGN_IN_REQUIRED: '4' },
    isErrorWithCode: (e: unknown) => typeof e === 'object' && e !== null && 'code' in e,
  }));
  const Keychain = require('react-native-keychain');
  const { MMKV } = require('react-native-mmkv');
  const { Linking } = require('react-native');
  const { GoogleSignin } = require('@react-native-google-signin/google-signin');
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const net: { exchange: (init: any) => Promise<Reply> } = { exchange: async () => ({ status: 503 }) };
  const fetchSpy = jest.fn(async (_url: string, init?: any) => {
    const r = await net.exchange(init);
    return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(r.headers ?? {}), json: async () => r.body ?? {} };
  });
  (global as any).fetch = fetchSpy;
  const kv = jest.spyOn(MMKV.prototype as any, 'set');
  const logs = LOGS.map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
  const { ageAdapter } = require('../app/adapters/ageAdapter');
  const { shellAdapter } = require('../app/adapters/shellAdapter');
  const { signInAdapter } = require('../app/adapters/signInAdapter');
  const { bootStore } = require('../pages/P1/boot/useBoot');
  const { resolveBootRoute } = require('../pages/P1/boot/bootMachine');
  const zeros = () => {
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(kv).not.toHaveBeenCalled();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  };
  const submit = (a: { month: string; year: string; consented?: boolean }) => ageAdapter.submit({ language: 'en', ...a });
  const pass = () => submit({ month: '1', year: '1990', consented: true });
  const state = () => bootStore.getState() as St;
  const age = () => state().age;
  const route = () => resolveBootRoute(bootStore.getState()) as { name: string; notice?: string };
  const report = (s: 'background' | 'active') => shellAdapter.lifecycle.report(s);
  const start = (): Promise<unknown> => signInAdapter.start({ termsAccepted: true, language: 'en' });
  return { submit, pass, state, age, route, report, start, net, fetchSpy, kv, Keychain, GoogleSignin, ageAdapter, shellAdapter, bootStore, openURL, logs, zeros };
}
type Ctx = ReturnType<typeof load>;

const ORDERS = ['the resume is seen before the settle', 'the settle is seen before the resume (B1-RA-173)'] as const;
// The chooser covers the activity (a background report), then settles; the resume is reported before or after it.
function chooser(c: Ctx, order: (typeof ORDERS)[number], settle: () => unknown) {
  (c.GoogleSignin.signIn as jest.Mock).mockImplementation(async () => {
    c.report('background');
    if (order === ORDERS[0]) c.report('active');
    return settle();
  });
  return async () => { await c.start(); if (order !== ORDERS[0]) c.report('active'); };
}

const GOOGLE_STEP: [string, () => unknown][] = [
  ['a cancel', () => ({ type: 'cancelled', data: null })],
  ["Google's own network error (code 7)", () => { throw coded('7'); }],
  ['DEVELOPER_ERROR (code 10)', () => { throw coded('10'); }],
  ['an error with no code', () => { throw new Error('x'); }],
  ['a result with no idToken', () => ({ type: 'success', data: {} })],
];
const EXCHANGE_FAILS: [string, () => Promise<Reply>][] = [
  ['a thrown fetch', async () => { throw new TypeError('Network request failed'); }],
  ['a 500', async () => ({ status: 500 })],
  ['a 429', async () => ({ status: 429, headers: { 'Retry-After': '30' } })],
  ['a 422', async () => ({ status: 422, body: { code: 'no_email' } })],
  ['a 409 with a refusal code', async () => ({ status: 409, body: { code: 'terms_version_mismatch' } })],
  ['a 200 with no tokens', async () => ({ status: 200, body: { user: USER } })],
];

afterEach(() => { jest.restoreAllMocks(); jest.clearAllMocks(); });

describe('shadow · QA-173 · the age step stores and sends nothing, and leaving it asks again', () => {
  it('an under-16 answer: blocked, zeros everywhere, and a second answer in the same process stays blocked', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, logs, zeros } = load();
      await submit({ month: '6', year: '2020', consented: true });
      expect(age()).toBe('blocked');
      await submit({ month: '6', year: '1990', consented: true });
      expect(age()).toBe('blocked');
      zeros();
      for (const s of logs) for (const call of s.mock.calls) expect(JSON.stringify(call)).not.toMatch(/2020|1990/);
    });
  });

  it('a passing answer: passed in memory, with the same zeros until sign-in', async () => {
    await jest.isolateModulesAsync(async () => {
      const { pass, age, zeros } = load();
      await pass();
      expect(age()).toBe('passed');
      zeros();
    });
  });

  it('item 79: a submit without the consent tick has no effect at all', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, zeros } = load();
      await submit({ month: '1', year: '1990' });
      await submit({ month: '6', year: '2020', consented: false });
      expect(age()).toBe('unasked');
      zeros();
    });
  });

  it('RA-127: a pure JS remount keeps the answer, and a new process asks again', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = load();
      await submit({ month: '6', year: '2020', consented: true });
      expect(require('../pages/P1/boot/useBoot').bootStore.getState().age).toBe('blocked'); // same graph, no lifecycle
    });
    await jest.isolateModulesAsync(async () => {
      expect(require('../pages/P1/boot/useBoot').bootStore.getState().age).toBe('unasked');
    });
  });

  it.each([
    ['a block, then Close', { month: '6', year: '2020' }, 'close'],
    ['a block, then back', { month: '6', year: '2020' }, 'back'],
    ['a pass, then back on sign-in', { month: '1', year: '1990' }, 'back'],
  ])('RA-159: %s: asked again', async (_l, answer, cause) => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, ageAdapter, zeros } = load();
      await submit({ ...answer, consented: true });
      expect(age()).not.toBe('unasked');
      ageAdapter.exit(cause);
      expect(age()).toBe('unasked');
      zeros();
    });
  });

  it.each([
    ['a block', { month: '6', year: '2020' }],
    ['a pass', { month: '1', year: '1990' }],
  ])('item 81: %s, then the app goes to the background: asked again', async (_l, answer) => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, report } = load();
      await submit({ ...answer, consented: true });
      report('background');
      report('active');
      expect(age()).toBe('unasked');
    });
  });

  it('invariant 17 (items 88 and 89): opening the terms or the policy keeps the pass and never calls openURL', async () => {
    await jest.isolateModulesAsync(async () => {
      const { pass, age, shellAdapter, openURL, zeros } = load();
      await pass();
      shellAdapter.links.openLegalDoc('terms');
      shellAdapter.links.openLegalDoc('privacy');
      expect(age()).toBe('passed');
      expect(openURL).not.toHaveBeenCalled();
      zeros();
    });
  });
});

describe.each(ORDERS)('shadow · B1-RA-166 · the Google step settles through the adapter · %s', (order) => {
  it.each(GOOGLE_STEP)('invariant 16 (items 91, 94 and 95): %s resets the pass and shows the line, with 0 requests and 0 writes', async (_l, settle) => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      const before = c.state().ageEpoch;
      await chooser(c, order, settle)();
      expect(c.state()).toMatchObject({ age: 'unasked', signInPending: false, session: 'none' });
      expect(c.state().ageEpoch).toBeGreaterThan(before);
      expect(c.route()).toEqual({ name: 'age', notice: 'signInIncomplete' });
      c.zeros();
    });
  });

  it.each(EXCHANGE_FAILS)('item 94: an account is chosen and the exchange fails with %s: the pass is kept and sign-in stays', async (_l, fail) => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      c.net.exchange = fail;
      await chooser(c, order, () => ACCOUNT)();
      expect(c.fetchSpy).toHaveBeenCalledTimes(1);
      expect(c.state()).toMatchObject({ age: 'passed', signInPending: false, signInIncomplete: false, session: 'none' });
      expect(c.route()).toEqual({ name: 'signIn' });
      expect(c.Keychain.setGenericPassword).not.toHaveBeenCalled();
    });
  });
});

describe('shadow · B1-RA-166 / B1-RA-167 · the edges of the Google step', () => {
  it('B1-RA-162: the Play services check fails (its dialog is shown over the app): reset with the line, and the chooser is never opened', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      (c.GoogleSignin.hasPlayServices as jest.Mock).mockRejectedValue(coded('PLAY_SERVICES_NOT_AVAILABLE'));
      await c.start();
      expect(c.GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(c.route()).toEqual({ name: 'age', notice: 'signInIncomplete' });
      expect(c.state().signInPending).toBe(false);
      c.zeros();
    });
  });

  it('item 95: the line is gone after the next exit, and after the next pass', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      await chooser(c, ORDERS[0], () => ({ type: 'cancelled', data: null }))();
      expect(c.route()).toEqual({ name: 'age', notice: 'signInIncomplete' });
      c.report('background');
      c.report('active');
      expect(c.route()).toEqual({ name: 'age', notice: 'none' });
      await c.pass();
      await chooser(c, ORDERS[0], () => ({ type: 'cancelled', data: null }))();
      await c.pass();
      expect(c.state()).toMatchObject({ age: 'passed', signInIncomplete: false });
    });
  });

  it('item 81 inside the exchange: Home after the account was chosen, and the exchange fails while away: asked again, no line', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      c.net.exchange = async () => { c.report('background'); return { status: 500 }; };
      await chooser(c, ORDERS[0], () => ACCOUNT)();
      c.report('active');
      expect(c.route()).toEqual({ name: 'age', notice: 'none' });
    });
  });

  it("the charter's stated bound: Home during the exchange and a return before it fails keeps the pass", async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      c.net.exchange = async () => { c.report('background'); c.report('active'); return { status: 500 }; };
      await chooser(c, ORDERS[0], () => ACCOUNT)();
      expect(c.state().age).toBe('passed');
      expect(c.route()).toEqual({ name: 'signIn' });
    });
  });

  it('hole 3 (B1-RA-175): a second press while a step is in flight reaches no SDK, dispatches no off and keeps the pass', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      let release!: (v: unknown) => void;
      (c.GoogleSignin.signIn as jest.Mock).mockImplementation(() => new Promise((r) => { release = r; }));
      const first = c.start();
      await tick();
      await c.start();
      expect(c.GoogleSignin.hasPlayServices).toHaveBeenCalledTimes(1);
      expect(c.GoogleSignin.signIn).toHaveBeenCalledTimes(1);
      expect(c.state()).toMatchObject({ age: 'passed', signInPending: true });
      release({ type: 'cancelled', data: null });
      await first;
      expect(c.state().signInPending).toBe(false);
    });
  });

  it('B1-RA-163 and hole 5 (invariant 18): a success while the app is in the background signs in, and SIGNED_IN precedes the off', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      c.net.exchange = async () => OK200;
      (c.GoogleSignin.signIn as jest.Mock).mockImplementation(async () => { c.report('background'); return ACCOUNT; });
      const seen: St[] = [];
      const un = c.bootStore.subscribe(() => seen.push({ ...c.state() }));
      await c.start();
      un();
      expect(c.Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
      expect(seen.some((s) => s.signInPending)).toBe(true);
      const raised = seen.findIndex((s) => s.signInPending);
      const lowered = seen.slice(raised).find((s) => !s.signInPending);
      expect(lowered && lowered.session).toBe('active');
      c.report('active');
      expect(c.state().session).toBe('active');
      expect(['age', 'ageBlocked', 'signIn']).not.toContain(c.route().name);
    });
  });

  it('hole 6 (invariant 19, F-ABANDON A): back while pending resets, frees the latch, and a late 200 installs nothing', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      (c.GoogleSignin.signIn as jest.Mock).mockResolvedValue(ACCOUNT);
      let answer!: (r: Reply) => void;
      let sent: any;
      c.net.exchange = (init) => new Promise<Reply>((r) => { sent = init; answer = r; });
      const first = c.start();
      for (let i = 0; i < 10 && !c.fetchSpy.mock.calls.length; i += 1) await tick();
      expect(c.fetchSpy).toHaveBeenCalledTimes(1);
      c.ageAdapter.exit('back');
      expect(c.state()).toMatchObject({ age: 'unasked', signInPending: false, signInIncomplete: false });
      expect(sent && sent.signal && sent.signal.aborted).toBe(true);
      answer(OK200); // a transport that ignored the abort: the mark, not the abort, is the guard
      await Promise.resolve(first).catch(() => undefined);
      await tick();
      expect(c.Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(c.kv).not.toHaveBeenCalled();
      expect(c.state().session).toBe('none');
      expect(c.route()).toEqual({ name: 'age', notice: 'none' });
      await c.pass();
      (c.GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({ type: 'cancelled', data: null });
      await c.start();
      expect(c.GoogleSignin.signIn).toHaveBeenCalledTimes(2);
    });
  });

  it('reducer property, hand-dispatched (it proves the reducer, never the adapter): invariants 9, 16, 19, 20 and 21 over every event sequence up to length 5', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      const d = (e: object) => c.bootStore.dispatch(e);
      const EVENTS = ['pass', 'block', 'back', 'bg', 'fg', 'on', 'offReset', 'offKeep'] as const;
      type Ev = (typeof EVENTS)[number];
      let m = { age: 'unasked', pending: false, fg: true, deferred: false };
      const reset = () => { d({ type: 'PRE_SIGNIN_EXIT', cause: 'back' }); c.report('active'); m = { age: 'unasked', pending: false, fg: true, deferred: false }; };
      const valid = (e: Ev) =>
        e === 'pass' || e === 'block' ? m.age === 'unasked' && !m.pending
        : e === 'on' ? m.age === 'passed' && !m.pending
        : e === 'offReset' || e === 'offKeep' ? m.pending
        : true;
      function step(e: Ev) {
        const epoch = c.state().ageEpoch;
        let resets = false;
        if (e === 'pass') { d({ type: 'AGE_PASSED', attestation: { over16: true, on: '2026-11-27' } }); m.age = 'passed'; }
        if (e === 'block') { d({ type: 'AGE_BLOCKED' }); m.age = 'blocked'; }
        if (e === 'back') { d({ type: 'PRE_SIGNIN_EXIT', cause: 'back' }); m = { ...m, age: 'unasked', pending: false, deferred: false }; resets = true; }
        if (e === 'bg') { c.report('background'); m.fg = false; if (m.pending) m.deferred = true; else { m.age = 'unasked'; resets = true; } }
        if (e === 'fg') { c.report('active'); m.fg = true; }
        if (e === 'on') { d({ type: 'SIGN_IN_PENDING', on: true }); m.pending = true; }
        if (e === 'offReset') { d({ type: 'SIGN_IN_PENDING', on: false, settle: { signedIn: false, resetAge: true } }); m = { ...m, age: 'unasked', pending: false, deferred: false }; resets = true; }
        if (e === 'offKeep') {
          d({ type: 'SIGN_IN_PENDING', on: false, settle: { signedIn: false, resetAge: false } });
          if (m.deferred && !m.fg) { m.age = 'unasked'; resets = true; }
          m = { ...m, pending: false, deferred: false };
        }
        const s = c.state();
        const r = c.route();
        expect([e, s.age, s.signInPending]).toEqual([e, m.age, m.pending]);
        if (r.name === 'signIn') expect(s.age).toBe('passed'); // invariant 9
        if (s.signInIncomplete) expect([s.age, r.name, r.notice]).toEqual(['unasked', 'age', 'signInIncomplete']); // invariant 20
        if (e === 'pass' || e === 'block' || e === 'back' || (e === 'bg' && resets) || e === 'offKeep') expect(s.signInIncomplete).toBe(false);
        if (resets) expect(s.ageEpoch).toBeGreaterThan(epoch); // invariant 21
        else expect(s.ageEpoch).toBe(epoch);
      }
      let ran = 0;
      const walk = (depth: number, path: Ev[]) => {
        if (depth === 0) return;
        for (const e of EVENTS) {
          reset();
          let ok = true;
          for (const p of path) { if (!valid(p)) { ok = false; break; } step(p); }
          if (!ok || !valid(e)) continue;
          step(e);
          ran += 1;
          walk(depth - 1, [...path, e]);
        }
      };
      walk(5, []);
      expect(ran).toBeGreaterThan(1000);
      expect(c.Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(c.kv).not.toHaveBeenCalled();
      expect(c.fetchSpy).not.toHaveBeenCalled();
    });
  });
});

=== shadow.policyNotice.test.ts (R3) ===
// B1-RA-168, B1-RA-174 · DEC-194 items 92, 96 and 97; P1 charter §2 C10 at 2ff1630. The pure rule of
// src/pages/P1/system/policyNotice.ts. With S the server's version, B the bundled version and L the dismissed key:
// show only when S and B are positive integers, S > B, and L is absent, malformed or below S. Everything else shows
// nothing: equal, a rollback, an absent, null or malformed S, a null B. A dismissal stores S and never lowers the key.
// Every value is planted: before M4 the real constants are null and the rule would pass on an empty mechanism.
// RED until the module lands. Only the two exports' names and argument shapes may adapt.
export {};

import { shouldShowPolicyNotice, keyAfterDismiss } from '../pages/P1/system/policyNotice';

const show = (server: unknown, bundled: unknown, last: unknown) => shouldShowPolicyNotice({ server, bundled, last } as never);
const posInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
const BAD = [undefined, null, 0, -1, 1.5, NaN, Infinity, 2 ** 53, '3', true, {}, []];

describe('shadow · B1-RA-168 · the policy-changed notice', () => {
  it.each([
    ['S above B, never dismissed', 3, 2, undefined, true],
    ['S above B by a thousand', 1002, 2, undefined, true],
    ['S above B, an older version dismissed', 3, 2, 2, true],
    ['S above B, this version dismissed', 3, 2, 3, false],
    ['S equal to B (a first install of a current build)', 2, 2, undefined, false],
    ['S below B (a server rollback)', 1, 2, undefined, false],
    ['a rollback after a dismissal (B1-RA-174: today a higher L silences S)', 3, 2, 20, false],
    ['a malformed key reads as absent: toward showing', 3, 2, 'x', true],
    ['a zero key reads as absent', 3, 2, 0, true],
    ['the bundled version is null (before the held branch)', 3, null, undefined, false],
    ['no server version (unreachable, or omitted while null)', undefined, 2, undefined, false],
  ])('%s', (_l, s, b, l, expected) => {
    expect(show(s, b, l)).toBe(expected);
  });

  it('a malformed server or bundled version never shows, and never throws', () => {
    for (const bad of BAD) {
      expect(show(bad, 2, undefined)).toBe(false);
      expect(show(3, bad, undefined)).toBe(false);
      expect(show(bad, bad, bad)).toBe(false);
    }
  });

  it('the rule over a grid of every value: show exactly when S and B are positive integers, S > B, and L is not a positive integer at or above S', () => {
    const GRID = [...BAD, 1, 2, 3, 4];
    let shown = 0;
    for (const s of GRID) for (const b of GRID) for (const l of GRID) {
      const want = posInt(s) && posInt(b) && s > b && !(posInt(l) && l >= s);
      expect([s, b, l, show(s, b, l)]).toEqual([s, b, l, want]);
      if (want) shown += 1;
    }
    expect(shown).toBeGreaterThan(0);
  });

  it('item 96: a dismissal stores the version shown, never lowers the key, and then shows nothing for that version', () => {
    expect(keyAfterDismiss(undefined, 3)).toBe(3);
    expect(keyAfterDismiss(2, 3)).toBe(3);
    expect(keyAfterDismiss(5, 3)).toBe(5);
    expect(keyAfterDismiss('x' as never, 3)).toBe(3);
    for (const [l, s] of [[undefined, 3], [2, 3], [5, 3], [3, 3]] as const) {
      expect(show(s, 2, keyAfterDismiss(l as never, s))).toBe(false);
    }
  });
});

STABILITY: Read at M1, not run. #309 holds: the tri-state refresh, the bounded refresh, the epoch-guarded bootstrap, the Keychain issue-order chain and socket recovery as single-flight, each pinned by its own suite. (R2b) The R2b charter closes RA-154, RA-158 and RA-159 in design. (R3) The R3 charter closes RA-162, RA-163, RA-165, RA-166, RA-167 and RA-168 in design, and the P1 parts of RA-172. Open: RA-173 (S2, NOT VERIFIED: the two foreground rules against the order a real chooser delivers), RA-174 and RA-175 (S3), RA-13 (S1, round 1, LE's), RA-14 (an evidence constraint), RA-16, RA-17, RA-23 and RA-46 (S2). None stops a lab-only build; RA-173's answer comes before the settle tests are written. Every S0 and S1 pin is owed before G7. Accepted, with where it is recorded: F-EXIT A's over-reset on a configuration recreation (DEC-196); a person who chooses an account in a chooser someone else left open signs in on the earlier pass (DEC-194 item 91, the owner chose against a timed deferral); a pass kept when the person leaves during the exchange and returns before it fails, at most 15 s (charter §4). Positions on the open forks: F-96K A (per account: it fails toward showing, and a device key would outlive every account); F-ABANDON A (abort: the mark is the guard, the commit point is pinned, and a late 429 of an abandoned attempt still sets P11's wait).
=== END P1 brief-resilience ===

=== BEGIN P11 brief-resilience ===
## resilience-auditor
P11 · sign-in with the terms checkbox (R2: the `signIn` route only; the age step is P1's under P1-I B) — resilience constraint brief, round 3 @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13 (round 2b @ ffc07a83436946ab6869fdee4f29a8140199e360; round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

(R2) Inputs that bind:
- DEC-194 items 1, 2, 31, 32, 33, 66, 69 (the switches are off until M4), 70 (`signIn.parental`), 77 and 80;
- (R2b) DEC-194 items 81 (an exit resets the pass), 83 and 87 (the hash's text and the server's check), 86 and 90 (the record written once, at creation or at the first valid sign-in after recording starts), 88 and 89 (the policy and the terms in P1's reader, as bundled text);
- DEC-195 FY-1 / P11-H A (the Well hides the button until the box is ticked; every settled frame of the button at opacity 1 and native scale), FY-3 / P11-G A (R2b: reopened as F-WAIT, recommended B), P11-A, P11-B and P11-C;
- P11-E and O-6 are the owner's (T4, (c)).
- (R3) DEC-194 items 91 and 94 (a cancel or an error of Google's own step resets the pass; an exchange failure keeps it and shows its error here), 95 (the line is P1's), 93 (the terms acceptance records the language), 92 and 97 (the policy version rides on the exchange 200 and on `/me`) and 98 (this round);
- (R3) DEC-196: F-WAIT B (the true wait, a 60 s hold for a garbage or absent header) and F-EXIT A with RA-162 and RA-163;
- (R3) Open forks: F-ABANDON (P1 charter §14; my position is in P1's block) and F-93 (the architect's; the tests below are written on A, the sibling field).

STATE MATRIX — sign-in
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-176(p) | terms unticked | no Google sheet, no request; the Well keeps the hint in the button's place | shadow.signInAttestation |
| QA-176(p) | ticked | the button crossfades in (≤ 1 change per 400 ms); every settled frame at opacity 1 and native scale, pixel-equal to the asset | G11e on API 36 |
| (R2) | untick after tick, then a press during the fade-out | 0 Google calls (the press reads the box, never the Well's lagging state) | SignInPage test on the Well clock |
| QA-176(p) | ticked → busy | one Google call, one exchange; ProgressText after 400 ms, never before; it ends only on the port's typed outcome | signInModel.test.ts |
| QA-009 | slow: exchange hangs | `network` at 15 s (C7); no page timer; a late answer installs nothing | loginFlow.test.ts:238; signInModel |
| QA-171(p) | cancelled | silent; 0 requests | loginFlow.test.ts:173 |
| (R3, items 91, 94 and 95; this replaces the row above) | cancelled | no longer a state of this page: 0 requests, the pass is reset, and the person lands on P1's age route, unasked, with P1's line; the tick goes with the page; the outcome's `stage` is `google` | shadow.signInAttestation "a cancel"; P1 shadow.ageNoTrace settle cases; loginFlow.test.ts stage case |
| QA-171(p) | IN_PROGRESS | silent, never an error | authErrors table |
| (R3, RA-166 hole 3; RA-175) | a second press while a step is in flight | still busy; 0 SDK calls; no `SIGN_IN_PENDING(off)`; the pass and the tick kept | P1 shadow.ageNoTrace "second press"; signInModel single flight |
| QA-171(p) | DEVELOPER_ERROR "10" | (R2, C7) `generic` copy, plus a log code (no payload) that tells it apart; G11P release key | authErrors table; G11P |
| (R3, item 94; RA-172) | DEVELOPER_ERROR "10" | a Google-stage error: P1's age route with P1's line, never drawn here; its own log code, the code only (T1). On a release with a wrong key the person loops age → Google → age with the neutral line and nothing more, so the log code is the only signal | authErrors table (the log code); P1 shadow.ageNoTrace; G11P release key |
| QA-171(p) | playServices / network / noEmail / rejected / server | the matching key; never `message` | authErrors table; the `.message` static guard |
| (R3, item 94; RA-166 hole 1) | where each error lands | here, with the pass and the tick kept (stage `exchange`): network from the exchange and its deadline, noEmail, rateLimited and rateLimitedLater, server, rejected, termsOutdated, attestationRequired, the missing or wrong echo, the malformed 200, unknown from the exchange. On P1's age route with the line (stage `google`): playServices, a Google-origin network (code 7), DEVELOPER_ERROR, any other Google-origin unknown, a result with no idToken. `signIn.error.playServices` is retired | loginFlow.test.ts "the stage of every outcome, one case per producer"; shadow.signInAttestation exchange-failure cases; P1 shadow.ageNoTrace |
| (R2, RA-155) | 422 `attestation_required` / 409 `terms_version_mismatch` | their own kinds, never `noEmail` or `unknown`; (R2b) 409 `age_consent_mismatch` and `recording_off` → `termsOutdated` | shadow.authRefusalCodes (R2b) |
| RA-35 → (R2) RA-160 | rateLimited (429; Retry-After up to 900 s, authLimiter's 15 min window) | the wait shown is true, and no Google call while it runs; (R2b, F-WAIT B) whole minutes rounded up, at least 1; a missing or garbage value: no number and a 60 s hold; the hold on a monotonic clock; (R3, RA-170) the hold lives in `signInAdapter.ts` at module level and is read through the port's `waitUntil()`, never from page state; 1 to 900: that many seconds; 0, a negative value, a non-number or an HTTP date: no number and 60 s; above 900: no number (`rateLimitedLater`) and 900 s; the wall clock moved 2 h: unchanged | authErrors.test.ts; signInModel |
| (R3, RA-170) | wait on return: a wait, back, a new pass, sign-in again inside the wait | the wait hint in the button's place; a press makes 0 Google calls; a pre-sign-in exit does not clear the hold, a new process does | signInModel "remount inside the wait"; G11e P11-08h |
| QA-175(p) | success, switches at their defaults | v1's body ({idToken, platform, client}); no echo required; installs | shadow.signInAttestation |
| QA-175(p) | (R2) success, switches on | the body carries termsVersion, ageAttestation {over16:true} and (RA-154) the age consent's version, language and hash; never the month, the year or a client time; installs only when every field sent is echoed exactly; (R2b) the hash is the build-time constant for the rendered language, never computed at run time; (R3, item 93; RA-169) it also carries `termsLanguage`, the catalog this page rendered, never the device setting and never the age page's language | shadow.signInAttestation; shadow.ageConsentHash |
| RA-141 | (R2) success without an echo, or with a different one | installs nothing; `signIn.error.server`; (R3, RA-169) a missing or different echoed terms language is the same state | shadow.signInAttestation |
| RA-22 / RA-144 | (R2) malformed 200 (no token, no refresh, an id that is not 24 hex, non-JSON) | `exchangeGoogle` is `server` and writes nothing | shadow.loginResponse (R2) |
| (R2, RA-157) | the sign-in adapter called without a pass in this process | 0 Google calls, 0 requests, 0 accounts | shadow.signInAttestation |
| (R2b, RA-162) | the Play services check opens its dialog (the app goes to the background) | inside the pending window: the pass and the tick survive | shadow.signInAttestation "B1-RA-162" |
| (R3, item 91; this replaces the row above) | the Play services check | raised inside the pending window (`on` before `hasPlayServices`). A check that passes goes on to the chooser with the pass kept. A check that fails is a Google-stage error: 0 chooser calls, 0 requests, P1's age route with the line | shadow.signInAttestation "B1-RA-162" (both cases) |
| (R2b, RA-163) | the app goes to the background during the exchange, and the exchange succeeds | signed in; the deferred exit never undoes the install; (R3) the route leaves for onboarding, connect or main, never the age route | shadow.signInAttestation "B1-RA-163" |
| (R2b, invariant 16) | the app goes to the background during the chooser, and the step is cancelled while it is still in the background | P1's age route, unasked, on return | shadow.signInAttestation; P1 cutover run 4 |
| (R3; this widens the row above) | a cancel in any lifecycle state, in either delivery order | P1's age route, unasked (RA-173 for the line) | shadow.signInAttestation "a cancel"; P1 cutover runs 4 and 7 |
| (R3, RA-166 hole 6; F-ABANDON A) | back while busy | the app exits; the attempt is abandoned: the exchange aborted, the latch free, `signInPending` false; a late outcome dispatches nothing and a late 200 makes 0 Keychain writes; the mark is read once, immediately before the install's first write, and after it the attempt is committed | P1 shadow.ageNoTrace "back while pending"; signInModel |
| (R3, items 92 and 97) | a 200 with `policy:{version}`, and one without | handed to P1's policy port after the install; never required: a 200 without it installs normally; a malformed value is P1's rule (no notice) | signInAdapter test; be shadow.ssoAttestation |
| QA-017 | process death in the chooser | a fresh graph → P1's age route (unasked), no error (P1 invariant 14) | jest.resetModules case |
| (R2, RA-159) | back on sign-in (exit), then a relaunch in the same process | P1's age route, never sign-in | P1 shadow.ageNoTrace |
| QA-008 | error announcement | polite live region; no alert role and no Alert.alert | SignInPage.test.tsx |
| RA-36 | (R2b) the contact row fails to open | OPEN_FAILED plus the address as selectable text; never canOpenURL. The privacy and terms rows open P1's reader and cannot fail (items 88 and 89) | LegalLinks test; G11e |
| (R3, P11-R2-5; this replaces the row above) | the contact | selectable text inside `who`, never a link; no open-failed state remains; P11's closure makes 0 `openURL` calls | SignInPage test "0 openURL"; a static guard on src/pages/P11/** |
| (R2b, items 88 and 89) | ticked, the terms or the policy opened in the reader, then back | sign-in with the tick and the pass intact; 0 `openURL`; 0 requests; offline too | SignInPage test (`openLegalDoc`, never `openURL`); G11e ticked frame pixel-equal before and after |
| (R2, item 70) | `signIn.parental` at its budget (EN ≤ 90, HE ≤ 100) at font 2.0 | reflows between the first layer and the terms row; no truncation | G11e at 2.0 |
| QA-159, QA-111 | 200% font / RTL | Google image bounds equal at 1.0 and 2.0 (±0.5 dp); not mirrored | G11e |

FAILURE MODES
- RA-22 S2 · (R2) CHANGED. C7 makes the new `exchangeGoogle` side-effect-free: a malformed 200 installs nothing and maps to `server`. v1's `signInWithGoogle` keeps its behaviour until the cutover (C7), so its defect (m/src/auth/auth.ts:120-123, pinned the wrong way by loginFlow.test.ts:88) is PRE-EXISTING and retires with v1. Charter §10's jest list does not name the pin. Fix: add shadow.loginResponse (R2, bound to exchangeGoogle) to §10. Pin: below. (R2b) STILL OPEN as a list entry: §10 at J2 still does not name shadow.loginResponse. (R3) STILL OPEN as a list entry at M1.
- RA-32 S1 · (R2) CLOSED (C7: 15 s; no page timer).
- RA-33 S2 · (R2) CLOSED in charter (C7: literals owned by authErrors.ts; IN_PROGRESS silent; a guard on the global mock). Pin: the authErrors table plus the mock guard. (R3) The guard matters more now: the global mock (jest.setup.js:30-37) has no `isErrorWithCode` and no `statusCodes`, so a stage case run on it fails inside the mapper for the wrong reason.
- RA-34 S2 · (R2) CLOSED in charter (§3: nothing reads `message`). Pin owed: a static guard that nothing under src/pages/P11/** reads `.message`.
- RA-35 S2 · (R2) CHANGED → RA-160.
- RA-36 S2 · (R2b) CHANGED. On v2's age and sign-in screens the privacy and terms rows open P1's reader (P11 §3, §4), so only the contact row still calls `openURL`. Pin: no canOpenURL under src/design/v2/** or src/pages/**, and no `openURL` for the two documents under src/pages/** (charter §10). (R3) CHANGED again (P11-R2-5): the contact is selectable text here, so P11's closure makes 0 `openURL` calls. Pin: charter §10 "P11's closure makes 0 `openURL` calls".
- RA-37 S1 · CLOSED by ruling (item 1).
- RA-44, RA-127 · (R2) moved to P1's block (P1-I B).
- RA-120 S1 · (R2) CHANGED, with two parts reopened (RA-154, RA-161). (R2b) CLOSED in charter: C7 (both halves of echo-and-refuse, including `ageConsent` echoed as the full triple, and both switch directions pinned) and LG-B1-1 (server half, refuse first, the G7 file). Pin: shadow.signInAttestation (R2b) and be shadow.ssoAttestation (R2b). NOT VERIFIED until both run. (R3) The echo gains the terms language (RA-169); both pins are re-cut below.
- RA-123 S1 · (R2) CLOSED (charter §3 Terms box, §4, §8, §10; QA-176). Residual accepted in round 1: the tick is cleared on unmount. (R2b) The reader opens over the mounted page, so reading the terms keeps the tick (§3). (R3) The tick survives an exchange failure and does not survive a cancel or a Google-step error, because the page unmounts (§3).
- RA-141..RA-145 · (R2) CLOSED (C7, §1, §4, §10; P1 invariant 14).
- RA-21 S1 EXPOSED (device half) · after an involuntary end the next tap may skip the chooser · G11P (charter §10).
- RA-154 S1 (P1) INTRODUCED (R2) · item 80 missing · (R2b) CLOSED in charter:
  - C7: `ageConsent:{version, language, hash}` only while recording is on; the hash is SHA-256 hex over the NFC UTF-8 of `age.notice`, `age.controller` (bound constants resolved) and `age.consent.label`, joined by U+000A, computed at build time into `AGE_CONSENT_TEXT_HASHES`, and pinned by `shadow.ageConsentHash`; echo-and-refuse covers it.
  - LG-B1-1: 409 `age_consent_mismatch` on a wrong version, language or hash; the `ageConsent{purpose:'age_check', version, language, textHash, at}` subdocument, written once at creation or at the first valid sign-in after recording is on, never overwritten; the export; the declarations; erased with the account.
  - The G7 cases.
  - Pin: shadow.signInAttestation, shadow.ageConsentHash, shadow.termsVersionParity (R2b) and be shadow.ssoAttestation (R2b), all below. NOT VERIFIED until they run.
- RA-155 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter:
  - C7 "refusals are read by their code" (409 and 422 only);
  - C7 "one version on both sides", extended to `AGE_CONSENT_VERSION` and `AGE_CONSENT_TEXT_HASHES`;
  - LG-B1-1 codes (`no_email` added to the existing 422; `recording_off`);
  - a server version bump waits for a forced-update path, and a grace window for older text is an owner (c) question.
  - Pin: shadow.authRefusalCodes (R2b) and shadow.termsVersionParity (R2b).
- RA-156 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter (LG-B1-1 "Refuse first, write once": every refusal after the lookup at `:52` and before any write; new-account paths inside `User.create`; a returning account's accepted paths and push token in one `save`; the Identity upsert only after that; G7 cases for each refusal on new and returning accounts). Pin: be shadow.ssoAttestation (R2b). (R3) The language refusals follow the same order and are pinned for a new and a returning account.
- RA-157 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter (C7 "the adapter refuses before the Google step"; P1 invariant 15; §1). Pin: shadow.signInAttestation "no pass".
- RA-160 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in the charter's recommendation (C7, §3, §4, §6, §8; F-WAIT B in §12), pending the orchestrator's ruling. Pin: the authErrors wait table and signInModel's press-inside-the-wait case (charter §10). If F-WAIT rules A, RA-160 reopens. (R3) CLOSED: F-WAIT is ruled B (DEC-196). Its gap was RA-170.
- RA-161 S0 (P0) INTRODUCED (R2) · (R2b) CLOSED in charter: the G7 contract moves to `backend/tests/shadow.ssoAttestation.test.js` on `MongoMemoryServer.create()`, with the real User and Identity models, only the provider SDK mocked, raw-collection reads (whole documents and counts), no case on the model fakes, and a schema-drop control (LG-B1-1; §10 Backend). Pin: be shadow.ssoAttestation (R2b, below). NOT VERIFIED until it runs. (R3) Re-cut below with the terms language and the policy version.
- RA-162 S2 (P2) INTRODUCED (R2b) · C7 ("raises `SIGN_IN_PENDING(on)` before the Google step"); m/src/auth/auth.ts:97-98 · The latch has to cover `hasPlayServices` (full text in P1's block). Fix: C7 names it. Pin: shadow.signInAttestation "B1-RA-162". (R3) CLOSED in charter (C7 "`on` is raised before `hasPlayServices`"; DEC-196). Its expected result is CHANGED by item 91: a failed check lands on P1's age route. In google-signin 16.1.2 the check rejects when the dialog is shown, not when it is dismissed (P1's block).
- RA-163 S2 (P2) INTRODUCED (R2b) · C7 ("`(off)` at its typed outcome"); P1 §4 · On a success, `completeSignIn` must run before `off`, or a sign-in that succeeded in the background is discarded (full text in P1's block). Fix: C7 and P1 invariant 16 state the order. Pin: shadow.signInAttestation "B1-RA-163". (R3) CLOSED in charter (C7 "dispatches `SIGNED_IN` before `off`"; P1 invariant 18).
- RA-164 S2 (P2) INTRODUCED (R2b) · P11 §1 SHARED BASE (`src/legal/documents/terms.en.ts`, `terms.he.ts`, each carrying "its version and date", P1 §7) beside `TERMS_VERSION` in `src/legal/terms.ts` (C7).
  - What happens: the person ticks to accept `TERMS_VERSION`, and the server records that version, but what they read is the bundled document, whose version is a separate value. Nothing keeps the two equal. A held-branch edit that updates the document without the constant, or the reverse, records acceptance of a version the person never saw. The reader has no network fallback that could reveal the drift.
  - Fix: `shadow.termsVersionParity` also asserts that each bundled terms document's version equals `TERMS_VERSION`, and that no document exists while `TERMS_VERSION` is null.
  - Pin: shadow.termsVersionParity (R2b, below).
  - (R3) CLOSED in charter (C7 "One version on both sides", the three document checks). The charter does not state "no document while the constant is null"; the pin keeps it.
- (R3) RA-166 S1 (P1) INTRODUCED by item 91 (verdict 0024) · the cancelled row, the tick and the error rows drew the old rule · CLOSED in charter: §1 scope lines; C7 `stage`, "IN_PROGRESS is not a settle" and "An abandoned attempt"; §3 Terms box and Error; §4 `cancelled` struck, "Where each error lands", "Back while busy"; §7; §8; §10. The full text and the residuals (RA-173, RA-175) are in P1's block. Pin: shadow.signInAttestation (R3, below) and P1's shadow.ageNoTrace. NOT VERIFIED until they run and until P1's cutover runs 4 and 7 to 10.
- (R3) RA-167 S2 · CLOSED in charter (C7 `on` and `off`; §4 "Success while the app is in the background"; §10 filmstrip and jest list).
- (R3) RA-169 S2 · INTRODUCED by item 93 · CLOSED in charter: C7 `termsLanguage` (the catalog this page rendered, passed in `start({language})`); the echo `terms:{version, language}` under echo-and-refuse in both switch directions; LG-B1-1 `termsAcceptance{version, language, at}`, the 409 before any write for a version without a valid language or a language without a version; the G7 cases; the parity pin's document checks; the export and the declarations.
  - One gap, a row: C7 does not say what the adapter does when recording is on and `start()` carries no language. It must refuse before the Google step, never default to English or to the device setting. The case below pins that reading; the architect confirms it.
  - Pin: shadow.signInAttestation, shadow.termsVersionParity and be shadow.ssoAttestation (all R3, below).
- (R3) RA-170 S2 · CLOSED in charter (C7 "Where the hold lives" and "Boundaries of the wait table"; §3; §4 "Wait on return"; §10).
  - One gap, a row: C7 does not say whether a 429 that answers an abandoned attempt sets the hold. It should: the server's window runs whatever the device did, and the hold is neither age state nor personal data. Pin: signInModel "a late 429 of an abandoned attempt still holds".
  - A bound, accepted: a monotonic clock that stops while the device sleeps stretches the hold by the sleep. It fails toward waiting and is capped at 900 s of awake time.
- (R3) RA-172 S3 · the P11 part is CLOSED (C7 "DEVELOPER_ERROR has its own log code, pinned by a jest case"; §10).
- (R3) RA-173 S2 (P2) INTRODUCED (R3) · NOT VERIFIED · P1 charter §4 · the full text is in P1's block. For this page: an exchange that fails fast after the chooser can find the chooser's own background still in force, reset the pass and hide its error, which is item 94 unmet. Fix: drop the chooser-era deferral when the Google step returns an account. Pin: P1's shadow.ageNoTrace exchange cases in both orders; P1 cutover run 10.
- (R3) RA-175 S3 (P2) INTRODUCED (R3) · C7 "If the SDK itself answers IN_PROGRESS, the call releases only the latch it raised" · In google-signin 16.1.2 a second native call rejects the earlier call's promise with IN_PROGRESS and takes over, so with the adapter's latch only an abandoned attempt can receive it. P1's settle table still gives IN_PROGRESS a row. Fix: say so, and drop the row or mark it "no dispatch". Pin: P1's shadow.ageNoTrace "second press".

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
- (R2b) Recording on, the page rendered in Hebrew but the device set to English → `ageConsent.language` is 'he' and the hash is the Hebrew one (REG-P1-R2-1 (d)).
- (R2b) An account created before M4 signs in twice after the switch → the record is written at the first and is byte-for-byte unchanged at the second; both answers echo the sent triple (item 90).
- (R2b) A catalog edit to `age.notice` without a hash and version bump → shadow.ageConsentHash fails before merge; if shipped, every sign-in with recording on would meet 409 `age_consent_mismatch` → `termsOutdated`.
- (R2b) Home during the exchange, then success → signed in (RA-163); Home during the chooser, then cancel in the background → age on return.
- (R3, item 93) The age page answered in English, then the language changed and sign-in rendered in Hebrew → `ageConsent.language` 'en' with the English hash, `termsLanguage` 'he'. The two never copy each other.
- (R3, item 93) A 200 echoing `terms:{version}` with no language, or with 'en' when 'he' was sent → nothing installed, `server`.
- (R3, item 93) A body with `termsVersion` and `termsLanguage: 'fr'`, with no language, or with a language and no version → 409 `terms_version_mismatch`, 0 writes, for a new and a returning account.
- (R3, RA-170) A 429 with Retry-After 900, then back, a new pass and sign-in again → the wait hint, 0 Google calls. Retry-After 0, −5, "soon", an HTTP date → no number and 60 s. 901 and 86400 → no number and 900 s. The wall clock moved 2 h forward and back during the hold → unchanged.
- (R3, RA-170) A 429, then a force-stop and a relaunch → the hold is gone and the next press meets the server's own 429 again: one chooser, one 429, the true wait shown again.
- (R3, hole 6) Back during the exchange, then the 429 arrives → no dispatch, no error drawn, the hold set.
- (R3, item 94) Airplane mode switched on right after choosing the account → the exchange's `network`, still sign-in, ticked, the pass kept (RA-173 for the order).
- (R3, items 92 and 97) A 200 with `policy:{version:"3"}`, `{version:-1}` or `policy:null` → installs normally, no notice.

RED-FIRST TESTS
1. shadow.loginResponse.test.ts (R2: rebound to exchangeGoogle; unchanged since my reply at I; carried by reference to that reply, `Kokonada-private/design-v2/B1_round2/resilience_G1_at_118e7fd.txt`, P11 block).
2. shadow.signInAttestation.test.ts (R2b; below). (R3) Re-cut below.
3. shadow.authRefusalCodes.test.ts (R2b; below). (R3) Unchanged; carried by reference.
4. shadow.termsVersionParity.test.ts (R2b; below). (R3) Re-cut below.
5. (R2b) shadow.ageConsentHash.test.ts (new; below). (R3) Unchanged; carried by reference.
6. be/tests/shadow.ssoAttestation.test.js (R2b; below). (R3) Re-cut below.
7. authErrors table per RA-33 and RA-160 (QA-171): cancel silent with 0 requests; IN_PROGRESS silent; 400/401 rejected; 422 noEmail; 429 rateLimited with the true wait (900 → 900, 30 → 30, garbage → none); 5xx server; a thrown fetch network; "10" generic with its own log code. (R3, RA-170) The wait table's boundaries: 1 and 900 → themselves; 0, −5, a non-number and an HTTP date → none and a 60 s hold; 901 → none (`rateLimitedLater`) and a 900 s hold; the wall clock moved 2 h → the hold unchanged. (R3, RA-172) The log line for "10" carries the code and nothing else.
8. signInModel: single flight in the port; ProgressText after 400 ms on the fake clock; no success screen; no Google call inside a rate-limit wait. (R3) The wait is read from the port's `waitUntil()`: a remount inside the wait makes 0 Google calls; a late 429 of an abandoned attempt still holds.
9. SignInPage: one polite announcement, no alert role; the order wordmark → tagline → first layer → parental line → terms row → status → Google button (charter §3); the image 180×40 inside a ≥180×48 target, the exact label "Sign in with Google", no Apple node on Android, no mirroring under RTL; no `.message` read; (R2) a press during the Well's fade-out is ignored; (R2b) the privacy and terms rows call `openLegalDoc` and never `openURL`; (R3) `start` receives the catalog language the page rendered; the page draws no state for a cancel or a Google-stage outcome; 0 `openURL` calls.
10. LegalLinks: a rejection or a synchronous throw → OPEN_FAILED plus the URL; never disabled. (R2b) Only the contact row reaches this path on v2's pre-sign-in screens. (R3) On P11 nothing reaches it; on P1 only `ageBlocked` does.
11. (R2) The `GoogleSignin.configure` pin (only `webClientId`), the voice-role guard (no U+05F4) and the exact-string pin on the contact `openURL` (charter §10). (R3) The third is replaced here by "P11's closure makes 0 `openURL` calls".
12. (R3, P11-R2-2) loginFlow.test.ts: the `stage` of every outcome, one case per producer (the Play services check, the chooser's rejection, the cancel, no idToken; the POST's throw, the deadline, each status, each refusal code, the missing echo, the malformed 200), on a whole mock of the Google module.
13. (R3, items 92 and 97) signInAdapter: a 200 with `policy.version` hands it to P1's policy port after the install; a 200 without it installs normally; an abandoned attempt hands nothing.
14. (R3, P11-R2-7) The Hebrew plural table, 1 to 15, with the fallback to `other`.

EVIDENCE PLAN (DEC-192)
- jest: items 1–11; (R3) and 12–14.
- G11e at B1 (lab, fake SignInPort):
  - idle on API 28 and 34, and on 36 with 3-button and gesture navigation;
  - unticked and ticked on 36, the settled ticked frame pixel-equal to the asset;
  - busy; every error kind, including (R2) termsOutdated and attestationRequired; (R3) every exchange-stage kind only: the `playServices` capture is retired and the generic one shows the exchange-stage `unknown`;
  - the missing-echo and malformed cases; (R3) with a wrong echoed terms language among them;
  - (R2b) the contact row's open failure only (`pm disable-user --user 0` of the mail and browser apps); (R3) none remains on this page;
  - (R2b) ticked, the terms reader open with the sample document, then back: the ticked frame pixel-equal to before;
  - the slots at their budget at 2.0, including `signIn.parental`;
  - 320 dp and a large screen; image bounds at 2.0 equal to those at 1.0; RTL pixel equality; the TalkBack order.
  - (R3) the exit filmstrip on the fake port (P11-17): a cancel in the foreground → the age route; a cancel after a background and a return → the age route; a second press during a live step → still busy; the fake step succeeds in the background → onboarding, never the age route; an exchange failure → still sign-in, ticked, with its error;
  - (R3, RA-170) the wait on return (P11-08h).
- G11e at the cutover: the local evidence backend with LG-B1-1. A capture of the stored account fields, including (R2) the age consent record, is quoted by kind, never by value. (R2b) The record is shown written once, for a new account and for an existing one (item 90). Also: back on sign-in, then a relaunch (P1 run 2), and P1 run 6. (R3) Also the language of the terms acceptance, by kind; P1 runs 4 and 7 to 10; and the policy notice right after a sign-in on a build older than the server's version.
- G11P only: Google sign-in on the release client (DEVELOPER_ERROR "10" can only show there); a silent cancel by back on the chooser; the Play services dialog; the chooser after an involuntary end (RA-21); (R2b, item 82) the age box ticked on the way, nothing recorded server-side before M4. (R3, items 91 and 95; this replaces "a silent cancel") A cancel lands on the age route with P1's line, and so does the Play services dialog once it is shown.

FALSE-GREEN TRAPS
- RA-33: the hand-typed mock constants at loginFlow.test.ts:18-33.
- RA-34.
- A fake SignInPort says nothing about the release key.
- A test that renders the terms checkbox but mocks the port proves no request was gated.
- loginFlow.test.ts:88 pins the access-only install; (R2) it stays for v1 until the cutover, and the new pin binds to exchangeGoogle.
- (R2, RA-161) be/tests/auth.controller.test.js's model fakes store any field: a persistence claim made there proves nothing about the schema.
- (R2) A test whose mocks are imported outside `jest.isolateModules` asserts on the wrong instance.
- (R2) An echo test run only with the switches on misses the opposite mutation: an echo required unconditionally, which would refuse every sign-in before M4. Both directions are pinned below.
- (R2b) A hash test that recomputes with the same helper the build uses proves only that the helper agrees with itself. shadow.ageConsentHash recomputes independently from the catalogs with node's `crypto`, and plants a one-character change.
- (R2b) A parity test that reads only `TERMS_VERSION` passes over a drift in the consent version, the hashes or the bundled document version (RA-164).
- (R2b) Before M4 the hash table is empty and the version null. A hash test that loops over the table's own entries passes on an empty table, so the test asserts the version and the table switch together.
- (R3) A fake port that returns `{stage:'google'}` proves the adapter's table, not that `auth.ts` sets the stage where each outcome is produced. Item 12 runs the real producer over a whole mock of the Google module.
- (R3) The kinds cannot stand in for the stage: `network` and `unknown` come from both. A test that keys the reset on the kind passes for a cancel and fails silently for Google's code 7.
- (R3, RA-169) An echo helper that copies the sent language back cannot fail on a server that ignores the field. The backend file reads `termsAcceptance.language` from the raw document.
- (R3) A language test that passes 'en' on both pages cannot tell `termsLanguage` from `ageConsent.language`. The case below renders them differently.
- (R3, RA-170) A wait test on jest's modern fake timers moves `Date` with the timers, so "the wall clock moved 2 h" is not exercised unless the monotonic source is faked apart from `Date`.
- (R3, items 92 and 97) "Null: byte-equal to today's" is proven only by comparing the two bodies' key sets on the same account; a test that checks `policy` is undefined passes on a body that carries `policy: undefined` and on one that changed another field.

PROPOSED TESTS (P11) — m/src/__tests__/ unless named; read as untrusted; only the bindings named in each header may adapt. (R3) Two are carried by reference, verbatim at their lines in docs/design-v2/pages/B1/P11/brief.md at M1 (2ff1630): shadow.authRefusalCodes.test.ts (:818-843) and shadow.ageConsentHash.test.ts (:905-948). The three sources below replace the round-2b ones.

=== shadow.signInAttestation.test.ts (R3) ===
// B1-RA-120, B1-RA-123, B1-RA-154, B1-RA-157, B1-RA-162, B1-RA-163, B1-RA-166, B1-RA-169 · QA-175, QA-176 (proposed);
// DEC-194 items 1, 31, 33, 66, 69, 80, 81, 83, 87, 91, 93 and 94; P11 charter §2 C7 at 2ff1630. Through the
// composition root's adapters:
// - no pass in this process, or an unticked box: 0 Google calls, 0 requests (the guard sits before the Google step);
// - switches at their defaults (off until M4): v1's body, no echo required, installs;
// - switches on: termsVersion with termsLanguage (the catalog the sign-in page rendered), ageAttestation {over16:true}
//   and ageConsent {version, language, hash} (the age page's language), never the month, the year or a client time;
//   a 200 that does not echo each field sent, exactly, installs nothing and is `server`;
// - a cancel or an error of Google's own step: 0 requests, the pass reset, stage `google`;
// - any failure of the exchange: the pass kept, stage `exchange`;
// - the pending window covers the Play services check (RA-162), and a background success is never undone (RA-163).
// The Google module is mocked whole inside the isolated registry: the global mock has no isErrorWithCode and no
// statusCodes. RED until the adapters land. Only the bindings may adapt: the adapter modules and exports,
// `../legal/terms`'s names, the lifecycle report's name, the outcome's shape, the Google literals, and (F-93 B) the
// body's layout for the terms pair.
export {};

const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };
const OFF = { TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, AGE_CONSENT_VERSION: null, AGE_CONSENT_TEXT_HASHES: {} };
const ON = {
  TERMS_VERSION: 't-test-1', AGE_ATTESTATION_RECORDING: true, AGE_CONSENT_VERSION: 'age-c-test',
  AGE_CONSENT_TEXT_HASHES: { en: 'a'.repeat(64), he: 'b'.repeat(64) },
};
type Reply = { status: number; body: unknown };
type Lang = 'en' | 'he';
type Ctx = {
  start: (o: { termsAccepted: boolean; language?: Lang }) => Promise<any>; bodies: any[]; Keychain: any; GoogleSignin: any;
  report: (s: string) => void; age: () => string; session: () => string; route: () => string;
};
const coded = (code: string) => Object.assign(new Error('native'), { code });
const ACCOUNT = { type: 'success', data: { idToken: 'id-1' } };

async function run(switches: object, passAge: boolean, exchange: (b: any) => Reply | Promise<Reply>, f: (c: Ctx) => Promise<void>) {
  await jest.isolateModulesAsync(async () => {
    jest.doMock('../legal/terms', () => switches);
    jest.doMock('@react-native-google-signin/google-signin', () => ({
      GoogleSignin: {
        configure: jest.fn(), hasPlayServices: jest.fn().mockResolvedValue(true), signIn: jest.fn().mockResolvedValue(ACCOUNT),
        signOut: jest.fn().mockResolvedValue(undefined), revokeAccess: jest.fn().mockResolvedValue(undefined),
      },
      statusCodes: { SIGN_IN_CANCELLED: '12501', IN_PROGRESS: 'ASYNC_OP_IN_PROGRESS', PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE', SIGN_IN_REQUIRED: '4' },
      isErrorWithCode: (e: unknown) => typeof e === 'object' && e !== null && 'code' in e,
    }));
    const Keychain = require('react-native-keychain');
    const { GoogleSignin } = require('@react-native-google-signin/google-signin');
    const bodies: any[] = [];
    (global as any).fetch = jest.fn(async (url: string, init?: { body?: string }) => {
      if (!String(url).endsWith('/api/auth/google')) return { ok: false, status: 503, headers: new Headers(), json: async () => ({}) };
      const body = JSON.parse(init?.body ?? '{}');
      bodies.push(body);
      const r = await exchange(body);
      return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(), json: async () => r.body };
    });
    const { ageAdapter } = require('../app/adapters/ageAdapter');
    const { signInAdapter } = require('../app/adapters/signInAdapter');
    const { shellAdapter } = require('../app/adapters/shellAdapter');
    const { bootStore } = require('../pages/P1/boot/useBoot');
    const { resolveBootRoute } = require('../pages/P1/boot/bootMachine');
    if (passAge) await ageAdapter.submit({ month: '1', year: '1990', consented: true, language: 'en' });
    await f({
      start: (o) => signInAdapter.start(o), bodies, Keychain, GoogleSignin,
      report: (s) => shellAdapter.lifecycle.report(s),
      age: () => bootStore.getState().age, session: () => bootStore.getState().session,
      route: () => resolveBootRoute(bootStore.getState()).name,
    });
  });
}

const session = { token: 'acc', refreshToken: 'krt', user: USER };
const echoAll = (b: any): Reply => ({ status: 200, body: { ...session,
  ...(b.termsVersion !== undefined ? { terms: { version: b.termsVersion, language: b.termsLanguage } } : {}),
  ...(b.ageAttestation ? { ageAttestation: { over16: true } } : {}),
  ...(b.ageConsent ? { ageConsent: { ...b.ageConsent } } : {}) } });
const withBody = (b: any, patch: object): Reply => ({ status: 200, body: { ...(echoAll(b).body as object), ...patch } });
const drop = (k: string) => (b: any): Reply => { const r = echoAll(b); delete (r.body as any)[k]; return r; };
const EN = { termsAccepted: true, language: 'en' as Lang };

beforeEach(() => { jest.clearAllMocks(); });

describe('shadow · what a sign-in carries and when it may leave', () => {
  it('B1-RA-157: without a pass in this process, 0 Google calls and 0 requests', async () => {
    await run(ON, false, echoAll, async ({ start, bodies, GoogleSignin }) => {
      await start(EN);
      expect(GoogleSignin.hasPlayServices).not.toHaveBeenCalled();
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it('B1-RA-123: with the box unticked, 0 Google calls and 0 requests', async () => {
    await run(ON, true, echoAll, async ({ start, bodies, GoogleSignin }) => {
      await start({ termsAccepted: false, language: 'en' });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it("switches at their defaults (item 69): v1's body, no echo required, one install", async () => {
    await run(OFF, true, () => ({ status: 200, body: session }), async ({ start, bodies, Keychain }) => {
      await start(EN);
      expect(bodies).toHaveLength(1);
      expect(Object.keys(bodies[0]).sort()).toEqual(['client', 'idToken', 'platform']);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-120 / B1-RA-154 / B1-RA-169: switches on, the body carries what items 33, 80, 83 and 93 need and nothing it must not', async () => {
    await run(ON, true, echoAll, async ({ start, bodies, Keychain }) => {
      await start(EN);
      expect(bodies).toHaveLength(1);
      expect(bodies[0].termsVersion).toBe('t-test-1');
      expect(bodies[0].termsLanguage).toBe('en');
      expect(bodies[0].ageAttestation).toEqual({ over16: true });
      expect(bodies[0].ageConsent).toEqual({ version: 'age-c-test', language: 'en', hash: 'a'.repeat(64) });
      expect(JSON.stringify(bodies[0])).not.toMatch(/1990|"month"|"year"|acceptedAt|"at"|"on"/);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it("B1-RA-169 (item 93): the terms language is the sign-in page's catalog, and the age consent keeps the age page's", async () => {
    await run(ON, true, echoAll, async ({ start, bodies, Keychain }) => {
      await start({ termsAccepted: true, language: 'he' });
      expect(bodies[0].termsLanguage).toBe('he');
      expect(bodies[0].ageConsent).toEqual({ version: 'age-c-test', language: 'en', hash: 'a'.repeat(64) });
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-169: switches on and no language passed: refused before the Google step, never defaulted', async () => {
    await run(ON, true, echoAll, async ({ start, bodies, GoogleSignin }) => {
      await start({ termsAccepted: true });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it.each([
    ['no terms echo', drop('terms')],
    ['a different terms version', (b: any) => withBody(b, { terms: { version: 't-other', language: b.termsLanguage } })],
    ['the terms version as another type', (b: any) => withBody(b, { terms: { version: 1, language: b.termsLanguage } })],
    ['no terms language echoed (item 93)', (b: any) => withBody(b, { terms: { version: b.termsVersion } })],
    ['a different terms language (item 93)', (b: any) => withBody(b, { terms: { version: b.termsVersion, language: 'he' } })],
    ['no age attestation echo', drop('ageAttestation')],
    ['no age consent echo (item 80)', drop('ageConsent')],
    ['a different age consent version', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, version: 'other' } })],
    ['a different age consent language', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, language: 'he' } })],
    ['a different age consent hash', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, hash: 'c'.repeat(64) } })],
  ])('B1-RA-120: switches on, a 200 with %s installs nothing, is `server`, and keeps the pass', async (_l, reply) => {
    await run(ON, true, reply as (b: any) => Reply, async ({ start, Keychain, age }) => {
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ kind: 'server', stage: 'exchange' });
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(age()).toBe('passed');
    });
  });

  it('B1-RA-162: a Play services check that passes after its own trip to the background goes on to the chooser, and the pass survives', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, Keychain }) => {
      (GoogleSignin.hasPlayServices as jest.Mock).mockImplementation(async () => { report('background'); report('active'); return true; });
      await start(EN);
      expect(GoogleSignin.signIn).toHaveBeenCalledTimes(1);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-162 (item 91): a Play services check that fails is a Google-stage error: no chooser, no request, asked again', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, bodies, age, route }) => {
      (GoogleSignin.hasPlayServices as jest.Mock).mockRejectedValue(coded('PLAY_SERVICES_NOT_AVAILABLE'));
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ stage: 'google' });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
      expect(age()).toBe('unasked');
      expect(route()).toBe('age');
    });
  });

  it.each([
    ['in front', false],
    ['while the chooser still covers the app', true],
  ])('B1-RA-166 (items 91 and 94): a cancel %s: 0 requests, stage google, asked again', async (_l, covered) => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, age, bodies, Keychain, route }) => {
      (GoogleSignin.signIn as jest.Mock).mockImplementation(async () => {
        report('background');
        if (!covered) report('active');
        return { type: 'cancelled', data: null };
      });
      const outcome = await start(EN);
      report('active');
      expect(outcome).toMatchObject({ stage: 'google' });
      expect(bodies).toHaveLength(0);
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(age()).toBe('unasked');
      expect(route()).toBe('age');
    });
  });

  it.each([
    ['a 500', { status: 500, body: {} }],
    ['a 429', { status: 429, body: {} }],
    ['a 401', { status: 401, body: {} }],
    ['a 422 with no email', { status: 422, body: { code: 'no_email' } }],
    ['a 409 terms_version_mismatch', { status: 409, body: { code: 'terms_version_mismatch' } }],
    ['a 422 attestation_required', { status: 422, body: { code: 'attestation_required' } }],
    ['a 200 with no tokens', { status: 200, body: { user: USER } }],
  ])('B1-RA-166 (item 94): %s from the exchange keeps the pass and stays on sign-in', async (_l, reply) => {
    await run(ON, true, () => reply as Reply, async ({ start, bodies, Keychain, age, route }) => {
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ stage: 'exchange' });
      expect(bodies).toHaveLength(1);
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(age()).toBe('passed');
      expect(route()).toBe('signIn');
    });
  });

  it('B1-RA-166 (item 94): a thrown fetch is the exchange\'s network, not Google\'s: the pass is kept', async () => {
    await run(ON, true, () => { throw new TypeError('Network request failed'); }, async ({ start, age, route }) => {
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ kind: 'network', stage: 'exchange' });
      expect(age()).toBe('passed');
      expect(route()).toBe('signIn');
    });
  });

  it("B1-RA-166: Google's own network error (code 7) has the same kind and the other stage: asked again", async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, bodies, age }) => {
      (GoogleSignin.signIn as jest.Mock).mockRejectedValue(coded('7'));
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ kind: 'network', stage: 'google' });
      expect(bodies).toHaveLength(0);
      expect(age()).toBe('unasked');
    });
  });

  it('B1-RA-163: the app goes to the background during the step and the exchange succeeds: signed in, not reset, never the age route', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, Keychain, session: s, route }) => {
      (GoogleSignin.signIn as jest.Mock).mockImplementation(async () => { report('background'); return ACCOUNT; });
      await start(EN);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
      expect(s()).toBe('active');
      report('active');
      expect(['age', 'ageBlocked', 'signIn']).not.toContain(route());
    });
  });
});

=== shadow.termsVersionParity.test.ts (R3) ===
// B1-RA-155, B1-RA-164, B1-RA-169; P11 charter §2 C7 "One version on both sides" at 2ff1630; P1 charter §2 C10
// "Parity". At every commit the client and the server hold the same TERMS_VERSION, AGE_CONSENT_VERSION and
// AGE_CONSENT_TEXT_HASHES (a drift refuses every v2 sign-in with 409); each bundled terms document carries the
// TERMS_VERSION the person accepts, in every language the client can send as termsLanguage (no document while it is
// null); and each bundled privacy document carries the server's PRIVACY_POLICY_VERSION (no document while it is null;
// a drift would show the notice to everyone, or to no one). Reads every source as text. RED until the files exist.
// Only the paths and the constants' layout may adapt.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../testing/guards/productionImports';

const REPO = path.resolve(APP_ROOT, '..', '..');
const CLIENT = path.join(APP_ROOT, 'src', 'legal', 'terms.ts');
const SERVER = path.join(REPO, 'backend', 'app', 'config', 'terms.js');
const LANGS = ['en', 'he'];
const doc = (name: string, lang: string) => path.join(APP_ROOT, 'src', 'legal', 'documents', `${name}.${lang}.ts`);

function read(file: string): string {
  expect(fs.existsSync(file)).toBe(true);
  return fs.readFileSync(file, 'utf8');
}
function scalar(src: string, name: string): string {
  const m = new RegExp(`${name}\\s*(?::[^=,]+)?[:=]\\s*(null|'[^']*'|"[^"]*")`).exec(src);
  expect(m).not.toBeNull();
  return m![1].replace(/"/g, "'");
}
function integer(src: string, name: string): string {
  const m = new RegExp(`${name}\\s*(?::[^=,]+)?[:=]\\s*(null|[1-9][0-9]*)\\b`).exec(src);
  expect(m).not.toBeNull();
  return m![1];
}
function hashes(src: string): Record<string, string> {
  const start = src.indexOf('AGE_CONSENT_TEXT_HASHES');
  expect(start).toBeGreaterThanOrEqual(0);
  const block = src.slice(start, src.indexOf('}', start) + 1);
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/\b(en|he)\s*:\s*['"]([a-f0-9]{64})['"]/g)) out[m[1]] = m[2];
  return out;
}

describe('shadow · B1-RA-155 / B1-RA-164 / B1-RA-169 · one version on both sides and in the bundled text', () => {
  const client = read(CLIENT);
  const server = read(SERVER);

  it('TERMS_VERSION, AGE_CONSENT_VERSION and the hash table are equal on both sides', () => {
    expect(scalar(client, 'TERMS_VERSION')).toBe(scalar(server, 'TERMS_VERSION'));
    expect(scalar(client, 'AGE_CONSENT_VERSION')).toBe(scalar(server, 'AGE_CONSENT_VERSION'));
    expect(hashes(client)).toEqual(hashes(server));
  });

  it('the consent version and its hashes switch together', () => {
    const v = scalar(client, 'AGE_CONSENT_VERSION');
    if (v === 'null') expect(hashes(client)).toEqual({});
    else expect(Object.keys(hashes(client)).sort()).toEqual(['en', 'he']);
  });

  it('B1-RA-164 / B1-RA-169: a bundled terms document exists for every language the client can send, and carries the TERMS_VERSION the person accepts', () => {
    const v = scalar(client, 'TERMS_VERSION');
    for (const lang of LANGS) {
      if (v === 'null') { expect(fs.existsSync(doc('terms', lang))).toBe(false); continue; }
      expect(scalar(read(doc('terms', lang)), 'version')).toBe(v);
    }
  });

  it("items 89 and 92: each bundled privacy document carries the server's PRIVACY_POLICY_VERSION, a positive integer or null", () => {
    const v = integer(server, 'PRIVACY_POLICY_VERSION');
    for (const lang of LANGS) {
      if (v === 'null') { expect(fs.existsSync(doc('privacy', lang))).toBe(false); continue; }
      expect(integer(read(doc('privacy', lang)), 'version')).toBe(v);
    }
  });
});

=== backend/tests/shadow.ssoAttestation.test.js (R3) ===
'use strict';

// B1-RA-120, B1-RA-154, B1-RA-155, B1-RA-156, B1-RA-161, B1-RA-168, B1-RA-169 · QA-175 (proposed); DEC-194 items 2,
// 33, 69, 80, 86, 87, 90, 92, 93 and 97; P11 charter §2 LG-B1-1 at 2ff1630. LG-B1-1's G7 contract on a real mongod.
// backend/tests/auth.controller.test.js fakes User and Identity (their `create` spreads any field), so a path the
// schema lacks would "persist" there and be dropped by Mongoose's strict mode in production: every persistence
// assertion here reads the raw collection through the driver. (R3) The terms acceptance carries its language, a
// version without a valid language (or a language without a version) is refused before any write, and the policy
// version rides on the exchange 200 and on GET /me without storing anything. Account deletion's erasure case stays in
// the charter's G7 list (it needs eraseUserChildData's harness). RED until LG-B1-1 lands. Only the bindings may adapt:
// config/terms.js's names (read at call time, never destructured at load), the codes, and (F-93 B) the body's layout
// for the terms pair.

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
const HASH_EN = 'e'.repeat(64);
const DEFAULTS = {
  TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, REQUIRE_SIGNUP_ATTESTATION: false,
  AGE_CONSENT_VERSION: null, AGE_CONSENT_TEXT_HASHES: {}, PRIVACY_POLICY_VERSION: null,
};
const mockTerms = { ...DEFAULTS };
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
const recordingOn = () => Object.assign(mockTerms, {
  TERMS_VERSION: 't-1', AGE_ATTESTATION_RECORDING: true, AGE_CONSENT_VERSION: 'age-c-1', AGE_CONSENT_TEXT_HASHES: { en: HASH_EN, he: 'f'.repeat(64) },
});
const goodConsent = () => ({ version: 'age-c-1', language: 'en', hash: HASH_EN });
const TERMS = { termsVersion: 't-1', termsLanguage: 'en' };

beforeEach(async () => {
  Object.assign(mockTerms, DEFAULTS);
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
async function me() {
  const res = buildRes();
  await ctrl.me({ user: await User.findOne({ ssoId: 'g-sso-1' }) }, res);
  return res.json.mock.calls[0][0];
}
async function counts() {
  return { users: await raw(User).countDocuments(), identities: await raw(Identity).countDocuments() };
}
async function snapshot() {
  return { user: await raw(User).findOne({ ssoId: 'g-sso-1' }), identity: await raw(Identity).findOne({ providerUserId: 'g-sso-1' }) };
}

describe('shadow · LG-B1-1 · what the sign-in records, on a real mongod', () => {
  it('control: an undeclared path never reaches the raw document (this file sees strict mode)', async () => {
    await User.create({ ssoProvider: 'google', ssoId: 'g-plant', email: 'plant@example.com', plantedUndeclaredPath: 'x' });
    const doc = await raw(User).findOne({ ssoId: 'g-plant' });
    expect(doc).toBeTruthy();
    expect(doc.plantedUndeclaredPath).toBeUndefined();
  });

  it("all switches at their defaults: v1's body creates the account and records none of the three paths", async () => {
    const r = await signIn({ platform: 'android' });
    expect(r.status).toBe(200);
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc).toBeTruthy();
    for (const p of ['termsAcceptance', 'ageAttestation', 'ageConsent']) expect(doc[p] == null).toBe(true);
    expect(r.body.terms).toBeUndefined();
    expect(Object.keys(r.body).sort()).toEqual(['refreshToken', 'token', 'user']);
  });

  it('B1-RA-155: the existing no-email 422 carries its code', async () => {
    mockVerifyIdToken.mockResolvedValue(profile('g-sso-x', undefined));
    const r = await signIn({});
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('no_email');
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('B1-RA-156: a termsVersion while the server holds none is 409 and writes nothing, new or returning', async () => {
    const r1 = await signIn(TERMS);
    expect(r1.status).toBe(409);
    expect(r1.body.code).toBe('terms_version_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });

    expect((await signIn({})).status).toBe(200); // a returning account, made under the defaults
    const before = await snapshot();
    const r2 = await signIn({ ...TERMS, deviceToken: 'fcm-1', platform: 'android' });
    expect(r2.status).toBe(409);
    expect(await snapshot()).toEqual(before);
  });

  it('a mismatched version while the server holds one is 409 and writes nothing', async () => {
    mockTerms.TERMS_VERSION = 't-2';
    const r = await signIn(TERMS);
    expect(r.status).toBe(409);
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it.each(['en', 'he'])('B1-RA-169 (item 93): an equal version in %s persists {version, language, at} on the server clock and echoes the pair; a client time is ignored', async (language) => {
    mockTerms.TERMS_VERSION = 't-1';
    const t0 = Date.now();
    const r = await signIn({ termsVersion: 't-1', termsLanguage: language, acceptedAt: '1999-01-01T00:00:00Z' });
    const t1 = Date.now();
    expect(r.status).toBe(200);
    expect(r.body.terms).toEqual({ version: 't-1', language });
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc.termsAcceptance.version).toBe('t-1');
    expect(doc.termsAcceptance.language).toBe(language);
    expect(doc.termsAcceptance.at.getTime()).toBeGreaterThanOrEqual(t0);
    expect(doc.termsAcceptance.at.getTime()).toBeLessThanOrEqual(t1);
  });

  it.each([
    ['a version with no language', { termsVersion: 't-1' }],
    ['a version with an unknown language', { termsVersion: 't-1', termsLanguage: 'fr' }],
    ['a version with a language of another type', { termsVersion: 't-1', termsLanguage: 1 }],
    ['a language with no version', { termsLanguage: 'en' }],
  ])('B1-RA-169 / B1-RA-156: %s is 409 terms_version_mismatch and writes nothing, new or returning', async (_l, extra) => {
    mockTerms.TERMS_VERSION = 't-1';
    const r1 = await signIn(extra);
    expect(r1.status).toBe(409);
    expect(r1.body.code).toBe('terms_version_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });

    mockTerms.TERMS_VERSION = null;
    expect((await signIn({})).status).toBe(200); // a returning account, made under the defaults
    mockTerms.TERMS_VERSION = 't-1';
    const before = await snapshot();
    const r2 = await signIn({ ...extra, deviceToken: 'fcm-1', platform: 'android' });
    expect(r2.status).toBe(409);
    expect(r2.body.code).toBe('terms_version_mismatch');
    expect(await snapshot()).toEqual(before);
  });

  it.each([
    ['an age attestation', { ageAttestation: { over16: true } }],
    ['an age consent', { ageConsent: { version: 'age-c-1', language: 'en', hash: HASH_EN } }],
  ])('B1-RA-155: %s while recording is off is 409 recording_off and writes nothing', async (_l, extra) => {
    const r = await signIn(extra);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('recording_off');
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('B1-RA-154: recording on, a new account stores the full age consent record in its creating write, and echoes it', async () => {
    recordingOn();
    const t0 = Date.now();
    const r = await signIn({ ...TERMS, ageAttestation: { over16: true }, ageConsent: goodConsent(), month: 1, year: 1990, birthYear: 1990 });
    const t1 = Date.now();
    expect(r.status).toBe(200);
    expect(r.body.ageAttestation).toEqual({ over16: true });
    expect(r.body.ageConsent).toEqual(goodConsent());
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc.ageAttestation.over16).toBe(true);
    expect(doc.ageConsent).toMatchObject({ purpose: 'age_check', version: 'age-c-1', language: 'en', textHash: HASH_EN });
    expect(doc.ageConsent.at.getTime()).toBeGreaterThanOrEqual(t0);
    expect(doc.ageConsent.at.getTime()).toBeLessThanOrEqual(t1);
    expect(JSON.stringify(doc)).not.toMatch(/1990|"month"|"year"|birthYear/);
  });

  it.each([
    ['a wrong version', { version: 'age-c-0', language: 'en', hash: HASH_EN }],
    ['a language outside en and he', { version: 'age-c-1', language: 'fr', hash: HASH_EN }],
    ['the other language\'s hash', { version: 'age-c-1', language: 'en', hash: 'f'.repeat(64) }],
    ['a hash for no approved text', { version: 'age-c-1', language: 'en', hash: '0'.repeat(64) }],
  ])('item 87: %s is 409 age_consent_mismatch and writes nothing', async (_l, ageConsent) => {
    recordingOn();
    const r = await signIn({ ...TERMS, ageAttestation: { over16: true }, ageConsent });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('age_consent_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('item 90: an account made before recording gets its record at its first valid sign-in, then never again', async () => {
    expect((await signIn({})).status).toBe(200); // before M4
    recordingOn();
    const body = { ...TERMS, ageAttestation: { over16: true }, ageConsent: goodConsent() };
    const r1 = await signIn(body);
    expect(r1.status).toBe(200);
    const first = (await raw(User).findOne({ ssoId: 'g-sso-1' })).ageConsent;
    expect(first).toMatchObject({ purpose: 'age_check', version: 'age-c-1', language: 'en', textHash: HASH_EN });
    const r2 = await signIn({ ...body, termsLanguage: 'he' });
    expect(r2.status).toBe(200);
    expect(r2.body.ageConsent).toEqual(goodConsent());
    expect(r2.body.terms).toEqual({ version: 't-1', language: 'he' });
    const after = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(after.ageConsent).toEqual(first);
    expect(after.termsAcceptance.language).toBe('he');
  });

  it('REQUIRE_SIGNUP_ATTESTATION: a new account without all three is 422 attestation_required and nothing is created; a returning one is unaffected', async () => {
    expect((await signIn({})).status).toBe(200); // the returning account, before the flip
    recordingOn();
    mockTerms.REQUIRE_SIGNUP_ATTESTATION = true;
    expect((await signIn({})).status).toBe(200);
    mockVerifyIdToken.mockResolvedValue(profile('g-sso-2', 'new@example.com'));
    const r = await signIn({ ...TERMS, ageAttestation: { over16: true } }); // no ageConsent
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('attestation_required');
    expect(await raw(User).countDocuments({ ssoId: 'g-sso-2' })).toBe(0);
    expect(await raw(Identity).countDocuments({ providerUserId: 'g-sso-2' })).toBe(0);
  });

  it('B1-RA-168 (items 92 and 97): the policy version rides on the exchange 200 and on GET /me, stores nothing, and is absent while null', async () => {
    const r0 = await signIn({});
    const me0 = await me();
    expect('policy' in r0.body).toBe(false);
    expect('policy' in me0).toBe(false);

    mockTerms.PRIVACY_POLICY_VERSION = 3;
    const r1 = await signIn({});
    const me1 = await me();
    expect(r1.status).toBe(200);
    expect(r1.body.policy).toEqual({ version: 3 });
    expect(me1.policy).toEqual({ version: 3 });
    expect(Object.keys(r1.body).filter((k) => k !== 'policy').sort()).toEqual(Object.keys(r0.body).sort());
    expect(Object.keys(me1).filter((k) => k !== 'policy').sort()).toEqual(Object.keys(me0).sort());
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(JSON.stringify(Object.keys(doc))).not.toMatch(/policy/i);
  });
});

STABILITY: Read at M1, not run. Holding today: #309's typed errors, the silent cancel and the bounded exchange (loginFlow.test.ts). (R2b) The R2b charter closes RA-154, RA-155, RA-156, RA-157 and RA-161 in design, and RA-160 in its recommendation. (R3) The R3 charter closes RA-160 (DEC-196), RA-162, RA-163, RA-164, RA-166, RA-167, RA-169 and RA-170 in design, and the P11 part of RA-172. Open: RA-173 (S2, NOT VERIFIED; P1's block), RA-175 (S3), RA-22's list entry, and two unstated rules pinned on my reading (no language at `start()` while recording is on; a late 429 of an abandoned attempt). None stops a lab-only build. Accepted: the tick cleared on unmount (round 1), now also after a cancel or a Google-step error (item 91, charter §3); a wrong release key shows only P1's neutral line, with the log code as the one signal (item 94, F-95E A); the hold stretched by device sleep, capped at 900 s. Every S0 and S1 pin is owed before G7.
=== END P11 brief-resilience ===

NOT VERIFIED, with what would establish each:
- RA-173 S2 INTRODUCED: the order in which JS sees a real chooser's settle and the resume, and whether the chooser reports a background at all on the shipped API levels. Needs P1 cutover runs 4, 7 and 10 on API 30, 34 and 36 with the app's AppState log beside the settle, then the owner's G11P cancel. I did not read React Native's AppState source; the charter's own §4 is my source for "the chooser puts the app in the background".
- RA-166, RA-167, RA-168, RA-169, RA-170: closed in the charters only. Each needs its named pin to run, and P1 runs 4 and 7 to 10 plus the policy-notice capture at the cutover.
- The specs' side of every one of them: the designer's R3 specs, at G4.
- Items 99 and 100: their record in DEC-194.

PRIOR FINDINGS: RA-166: CLOSED in charter (residuals RA-173, RA-175) · RA-167: CLOSED · RA-168: CLOSED in charter, cutover blocker until captured (residual RA-174) · RA-169: CLOSED · RA-170: CLOSED · RA-171: OPEN (P10, outside this round) · RA-172: P1 and P11 parts CLOSED, P12 part OPEN (outside this round) · RA-162, RA-163, RA-164, RA-165: CLOSED · RA-22 list entry: OPEN · RA-13: OPEN.
BLOCKING IDS: none. No open S0 or S1 is introduced or exposed by R3. RA-173 is S2 and is pinned RED in the brief; its answer is owed before the settle tests are written at G7.

VERDICT: BRIEFED @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13

Open HALTs by page: resilience raises none on P1 and none on P11. The lists the charters carry are unchanged by this round and are the compliance side's to state (P1 charter §13: CMP-008, CMP-026, CMP-081; P11 charter §11: CMP-026, CMP-081, CMP-099).