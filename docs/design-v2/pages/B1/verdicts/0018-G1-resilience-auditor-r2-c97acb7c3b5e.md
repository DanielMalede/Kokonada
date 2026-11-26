EVIDENCE: backend not handed (a pre-build planning brief: no B1 code exists) · mobile not handed (same) · CI on J2: not applicable, none handed · NOT EXERCISED: every B1 hop. Nothing for P1, P12, P11 or P10 exists to run. Every statement below comes from reading J2 (ffc07a83436946ab6869fdee4f29a8140199e360) in `.claude/worktrees/v2-b1`: the R2b charters of P1 and P11 and `docs/design-v2/decisions/DEC-194.md` items 80–88. Items 89–90 are as the charters quote them, from `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` Round 15.

COVERING NOTE (outside the markers)

The three blockers from round 2 are now closed in the R2b charters. Their proposed tests are below; nothing has run yet.

| Finding | Status | Where the charter closes it |
|---|---|---|
| RA-161 (S0) | CLOSED | P11 §2 LG-B1-1: the G7 contract moves to `backend/tests/shadow.ssoAttestation.test.js` on `MongoMemoryServer.create()`, with the real User and Identity models, raw-collection reads and a schema-drop control. P11 §10 Backend. |
| RA-154 (S1) | CLOSED | P1 §7 (O-7 closed by item 80; items 83, 86, 87, 90), P1 §2 age-consent wiring and §4 `AGE_PASSED`; P11 §2 C7 (`ageConsent` in the exchange, the hash's exact form, echo-and-refuse) and LG-B1-1 (a once-written `ageConsent` subdocument, 409 `age_consent_mismatch`, the item-90 write, the export and the declarations). |
| RA-159 (S1) | CLOSED | P1 §4 `PRE_SIGNIN_EXIT{cause}` and `SIGN_IN_PENDING`, invariants 12, 16 and 17; §9 Back; §12 runs 1–6; item 81; P11 §1, §4, §7. |

The rest of my round-2 findings:

| Finding | Status | Where the charter closes it |
|---|---|---|
| RA-155 | CLOSED | P11 C7 (refusals read by code; parity extended to the consent version and hashes); LG-B1-1 (codes; a server version bump waits for a forced-update path) |
| RA-156 | CLOSED | P11 LG-B1-1 "Refuse first, write once", with its G7 cases |
| RA-157 | CLOSED | P11 C7; P1 invariant 15 |
| RA-158 | CLOSED | P1 §0.3, §5 (`regulatedKeys` required and derived), §1 test list |
| RA-160 | CLOSED in the charter's recommendation, pending the F-WAIT ruling | P11 C7, §3, §4, §6, §8, §12 |

Changed or reopened:
- RA-127 is CHANGED. Under F-EXIT A, a configuration recreation on a pre-sign-in root counts as an exit, so only a pure JS remount keeps the answer (P1 invariant 12, §12 run 5).
- RA-36 is CHANGED. On v2's age and sign-in screens the privacy and terms links no longer call `openURL` (item 88). Only the contact row still opens outside the app.

New findings at J2 (none is S0 or S1, so none blocks):
- **RA-162 · S2 (P2).** The pending window must cover the Play services check (`hasPlayServices`), not only `GoogleSignin.signIn`.
- **RA-163 · S2 (P2).** If the deferred exit is applied before `completeSignIn` runs, a sign-in that succeeded while the app was in the background is discarded.
- **RA-164 · S2 (P2).** Nothing keeps the bundled terms document's version equal to the `TERMS_VERSION` the person accepts.
- **RA-165 · S3 (P2).** P1 charter §7 (J2 line 484) still says O-7 is open, directly above the R2b line that closes it.

Corrections to my own proposed tests:
- The totality test now covers `signInPending`: 3888 facts, and the route never depends on that fact.
- `shadow.ageNoTrace`, `shadow.signInAttestation`, `shadow.authRefusalCodes`, `shadow.termsVersionParity` and `shadow.ssoAttestation` are re-cut to the R2b names and shapes.
- `shadow.ageConsentHash`, which the charter names, is written in full.
- Where a proposed test did not change, its source is carried by reference to its lines in the committed `brief.md` at I (118e7fd), as at I.

Fork positions (both forks are non-legal; I see no legal fork in either):
- **F-EXIT: A**, on two conditions: RA-162 and RA-163 are fixed. A fails only toward asking again, which item 81 allows. B's failure mode, a missed native signal, keeps a pass for the next person on the phone, which is the unsafe direction, and B adds a J6 surface the lab cannot capture (RA-14). The rule that resets is the owner's (item 81); only the detection mechanism is open.
- **F-WAIT: B.** Only an unclamped wait is true against the 15-minute auth limiter (`backend/app/middleware/rateLimiter.js:23-29`). Holding the hint removes a Google chooser that is certain to meet a 429. C is acceptable but less specific. The garbage-header hold of 60 s is a new DEC-087 value for the orchestrator to record.

Questions for G5 that the in-app reader raises (in addition to P1 §7's list):
1. Regulatory and compliance: P11 stores `termsAcceptance{version, at}` with no language. The terms now ship in two bundled languages, and the age consent records its language (item 53, item 80). Does the terms acceptance also need the language the person read? Item 33 says only version and time, so the answer would be the owner's (c).
2. Regulatory: an installed build keeps its bundled terms. After a terms bump, an old client is refused with `termsOutdated` (P11 LG-B1-1). Is refusal with an "update the app" message enough notice of the change, given that no forced-update path exists yet (P1-G)?
3. Compliance: the reader shows the hosted address as selectable text, not as a link. Do Google's OAuth and branding terms for the sign-in screen accept a privacy link that is not tappable? This sharpens P1 §7's first question.
4. Regulatory: on `signIn`, opening the contact row resets the pass and the age consent the person just gave (item 81). Is a repeated consent prompt after contacting the controller acceptable? This is O-9's trigger.

=== BEGIN P1 brief-resilience ===
P1 · shell, boot machine, (R2) the pre-sign-in age step (`P1.age`, `P1.ageBlocked`, P1-I B), (R2b) the in-app legal reader route `P1.legalDoc`, ignition, session end, connection banner, deep links, error boundary — resilience constraint brief, round 2b @ ffc07a83436946ab6869fdee4f29a8140199e360 (round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

Roots: m/ = mobile/KokonadaHealth/; be/ = backend/ (repository-relative). Code lines are at Y unless marked "at I". (R2) "Charter" means docs/design-v2/pages/B1/P1/charter.md at I; (R2b) at J2. QA ids marked (p) are proposals while the registry is frozen; each needs a TASKS row. (R2) Pins and comments cite B1-RA-<n> (charter §0.4).

(R2) Inputs that bind:
- DEC-194 items 66 (memory only), 67 (every end clears), 68 (the boundary month blocks), 69 (recording off until M4), 71, 72, 76 (the mistake line), 78, 79 (the consent box) and 80 (the full consent record);
- (R2b) DEC-194 items 81 (leaving the age route resets: Back, Close, background), 82 (the box is tickable in the lab and at G11P), 83 (the hash covers the checkbox sentence, the notice and the controller line), 84, 86, 87, 88 (the policy and the terms open inside the app), 89 (as bundled offline text) and 90;
- DEC-195: P1-I B, P1-K B, P1-L B, P1-N A, late facts, X-LTR A, P1-P B, FY-2;
- (R2b) F-EXIT, open (charter §14; recommended A).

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
| QA-169(p) | activity recreation (remount) | ignition once per process; the machine's facts kept (module store, invariant 12); splash hidden again if shown; (R2b, F-EXIT A) on a pre-sign-in root, a configuration recreation passes through the background and counts as an exit: asked again | ShellRoot remount test; cutover run 5 |
| QA-170(p), QA-120 | deep link cold, warm, signed out, malformed, replayed from history; (R2, RA-138) held through the age route | held through boot, delivered once on connect/main to its uid, dropped otherwise; the `shell.link.notConnected` notice on main | linking.test.ts; cutover G11e am start |
| QA-086 | back on a root / pushed / modal | root exits (BackHandler false); push pops; modal beforeRemove never prevented; (R2, RA-159) an exit from a pre-sign-in root resets age; (R2b, charter §9) the listener acts only while its root is focused, so back inside `P1.legalDoc` pops the reader and dispatches nothing | MainTabs tests; shadow.ageNoTrace exit cases |
| QA-103, QA-018 | blur / unmount of every route | teardown parity per route; 0 frame callbacks while blurred | ROUTE_FIXTURE per route (needs RA-13) |
| (R2b, items 88 and 89) | legal reader `P1.legalDoc` (privacy, terms; both languages; top, scrolled, end; font 2.0; RTL and LTR; offline) | a modal over whatever the machine resolves, never a machine route; 0 requests; no pressable inside the document; back and Close pop it to the same mounted screen with every fact unchanged; never under the down banner; a background while it is open on a pre-sign-in root applies the exit, and the return shows `age` with the reader dismissed | shadow.ageNoTrace reader case; the reader closure test (no network module, no `Linking`); navigation test "background exit with the reader open → age, reader gone"; cutover run 6 |

STATE MATRIX — age (R2, moved from P11 under P1-I B; charter §3, §6, §8)
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-173(p) | empty | the Well holds the hint; Continue absent (never disabled); no default value | age page test |
| QA-173(p) | partial: month only or year only | the hint; the IME done key does not submit | age page test; shadow.ageGate "incomplete" |
| (R2, item 79) | date valid, consent box unticked | the Well keeps the hint; 0 effects | age page test |
| (R2, item 79) | date valid, box ticked | Continue crossfades in, at most one Well change per 400 ms; (R2b, item 82) tickable in the lab and at G11P | age page test on the Well clock |
| (R2) | untick after valid; or the date edited to partial or invalid while ticked | Continue leaves; the box keeps its own state | age page test |
| QA-173(p) | invalid.month / invalid.year / invalid.future (FY-2) | one line at a time; nothing submitted | shadow.ageGate |
| QA-173(p) | valid + ticked → pass | `age: passed` in process memory; 0 KV writes, 0 Keychain writes, 0 requests, 0 logs carrying the input; fields and box cleared; (R2b, RA-154) with recording on, the attestation also carries `consent{version, language, hash}` for the rendered catalog, under the same zeros; with recording off, none | shadow.ageNoTrace; the attestation jest case (charter §12) |
| QA-173(p) | valid + ticked → block | `ageBlocked`; the same zeros; no "yet", threshold, retry or entered values; the item-76 mistake line, (R2b, item 81) worded "leaving this screen and coming back asks again" | shadow.ageNoTrace |
| (R2, item 79) | a submit without `consented` | 0 effects; age stays unasked | shadow.ageNoTrace |
| RA-127 | (R2b) a pure JS remount, no lifecycle transition | blocked, passed and the notice survive (module store, invariant 12) | shadow.ageNoTrace remount case |
| RA-127 | process death | blocked and passed reset to unasked | shadow.ageNoTrace isolateModules case |
| (R2, RA-159; R2b, item 81) | exit by Back on `age`, `ageBlocked` or `signIn`, by Close on `ageBlocked`, or the app going to the background on any of the three (with or without the reader over it) | `PRE_SIGNIN_EXIT{cause}`: age unasked, the attestation discarded, the notice cleared, before the default back handler runs | shadow.ageNoTrace exit cases; cutover runs 1–3 |
| (R2b, invariant 16) | a background while the Google step (Play services check included, RA-162) is in flight | deferred, never dropped: applied at the step's outcome if the app is still in the background then; never applied before a successful outcome installs (RA-163) | shadow.ageNoTrace deferral case; shadow.signInAttestation RA-162/RA-163 cases; cutover run 4 |
| — | with notice: sessionEnded, accountDeleted | drawn by the age page from `route.notice`, once; (R2, item 72) sessionEnded worded without "account"; (R2b) cleared by a pre-sign-in exit | totality "age carries notice"; copy guard |
| QA-013 | 200% font | fields, lines and the box reflow; no truncation; (R2b, P1-O condition) the label is never separated from its box | static check; G11e A-frames at 2.0 |
| QA-038 | RTL | month on the right, year on the left, LTR digits isolated | G11e |
| RA-44 | non-ASCII digits, pasted whitespace | normalised (\p{Nd} → ASCII), trimmed | shadow.ageGate |
| RA-44 | device clock wrong (1970, 2099) | (R2, charter §2) today floored at the committed date and capped at floor + 3 years; no adult blocked | shadow.ageGate |
| (R2, regulatory P11-2) | year bounds | `[trusted year − 120, trusted year]`, never the threshold | shadow.ageGate |
| — | offline | the age step needs no network; (R2b) the reader works offline too | shadow.ageNoTrace (0 requests) |
| — | width 320 / large | the fields keep their min widths | G11e |
| (R2, items 73 and 78; R2b, items 81 and 88) | privacy row, controller line, contact row | privacy opens `P1.legalDoc{doc:'privacy'}`, never `openURL`, and the page stays mounted; the contact `openURL` receives exactly the constant, and its trip to the background resets the age state (item 81; O-9 if G5 objects); contact open failed: OPEN_FAILED plus the address as selectable text; never canOpenURL | age page test; exact-string pin; LegalLinks test |

FAILURE MODES (id · severity · origin · where · what happens · fix · pin; (R2) status at I; (R2b) status at J2)
- RA-1 S0 · m/src/auth/authSession.ts:7-10,141-147 · (R2) CLOSED in charter (§2 C1: one record {v:2, access, refresh, uid, age?}, validated; §4 invariant 13). Pin owed: QA-165; prodBootstrap.test.ts over both ignitions, case "mismatched record → never main as A, 0 health requests, 0 emits".
- RA-2 S1 · (R2) CLOSED (C9 "the record goes with the tokens, so the age pass goes too"; TEARDOWN_DONE; item 67). Pin: sessionTeardown.test.ts "every end reason clears the record (uid and age result) before clearCurrentUser".
- RA-3 S1 · (R2) CLOSED (C9 clear scoped to the ended epoch; invariant 6). Pin: totality inv 6; a race test with a deferred disposePlayer and a sign-in inside the window.
- RA-4 S1 · (R2) CLOSED by item 66 and invariants 9 and 10. Pin: totality test (R2b: 3888 facts).
- RA-5 S1 (remainder) · m/src/net/apiClient.ts:47-49 · (R2) CLOSED in charter (C1 `sessionKept:true`). Pin: shadow.apiClient401.
- RA-6 S1 · FIXED @ m/src/auth/session.ts:25-41,76-80 and authSession.ts:163-166. Pin owed: shadow.refreshNeverSettles.
- RA-7 S1 · m/src/net/socketClient.ts:110 · (R2) CLOSED in charter (C4 "a tokenless connect() means not ready"; C5). Pin: shadow.tokenlessConnect (RED at Y).
- RA-8 S1 · FIXED @ m/src/auth/authSession.ts:101-111.
- RA-9 S1 · (R2) CLOSED in charter (C4 refusal recovery; LG-B1-2's `data.code` optional). Pin: shadow.socketStaleToken (RED at Y).
- RA-10 S2 · (R2) CLOSED by DEC-195 (late facts never re-route the running process). Pin: useBoot test with a deferred KV.
- RA-11 S0 · (R2) CLOSED in charter (C2: every QA-098 case over both ignitions). Pin: describe.each over both ignitions.
- RA-12 S2 · (R2) CLOSED in charter (C4: a planted dropped detach). Pin: shadow.socketListenerParity (R24:558-611, unchanged).
- RA-13 S1 · m/src/testing/teardown.ts:169-189,199 · (R2) STILL OPEN; the R2 charter does not name it, and verdict 0001:99 gives it to LE. Pin: teardown.test.tsx planted "a table route without a fixture fails". (R2b) STILL OPEN; the new `P1.legalDoc` modal route also needs its fixture.
- RA-14 S1 · the lab has no MainActivity or BootSplash · STILL OPEN as an evidence constraint (charter §0.2). Each owed hop is listed by id in gates.json (QA-031, QA-037) and proven at the cutover G11e. (R2b) The pre-sign-in exit-and-relaunch runs join that list (charter §0.2).
- RA-15 S2 · m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:20-26 at I · (R2) CLOSED in charter (§2 Native, LA). Pin: linking.test.ts; QA-170(p).
- RA-16 S2 · STILL OPEN. Pin: a linking table generated from the producer.
- RA-17 S2 · m/src/net/socketClient.ts:156,213,229 · STILL OPEN. Pin: connectionDisplay.test.ts.
- RA-18 S2 · (R2) CLOSED by P1-N A (one cause-neutral down state; charter §6, §8).
- RA-19 S2 · (R2) CLOSED in charter (C1: a 401 on the retried request ends the session as dead). Pin: shadow.apiClient401.
- RA-20 S2 · CLOSED (charter §4 precedence). Pin: a precedence table over all 6 orders.
- RA-21 S1 EXPOSED · (R2) CLOSED in charter (C9 `signOutProvider`, retiring deadList.ts:10). Pin: sessionTeardown.test.ts. The device half is G11P.
- RA-23 S2 · TopBar monogram · STILL OPEN. Pin: monogram.test.ts with Intl.Segmenter deleted; G11e on the Hermes release build.
- RA-24 S2 · (R2) CLOSED in charter (§3: a message is never rendered or logged). Pin owed: a marker message absent from the tree and from the console spies.
- RA-44 S2 (R2: moved from P11) · planned m/src/auth/ageGate.ts and m/src/pages/P1/age/ageInput.ts · (R2) CHANGED. The boundary month is ruled (item 68: it blocks). The charter splits the parser (FY-2's three invalid lines; `incomplete` is never invalid) from the evaluator (a boolean over a trusted today, floored and capped at floor + 3 years), and `yearBounds()` hides the threshold. Pin: shadow.ageGate (R2, below). (R2b) Unchanged.
- RA-45 S0 PRE-EXISTING · FIXED @ m/src/net/socketClient.ts:413-414. The repo-wide guard is owed: shadow.noVitalInLogs.
- RA-46 S2 PRE-EXISTING · be/app/routes/auth.js:11-17; be/app/middleware/rateLimiter.js:23-29 at I · STILL OPEN (LG-B1-2 is optional). Pin: backend test "refresh does not consume the sign-in budget".
- RA-47 S3 · FIXED.
- RA-48 S2 · (R2) CLOSED by X-LTR A, its own PR before any G8d (charter §0.2).
- RA-49 S3 · G9 madge on the judged head · STILL OPEN.
- RA-117 S1 PRE-EXISTING · m/src/auth/authSession.ts:135-139,203-207 · (R2) CLOSED in charter (C2: one subscription at ignition; dead → ENDED → SESSION_DEAD; cleared never starts another). Pin: shadow.sessionEndBridge; the cutover revoke capture (§12).
- RA-118 S2 · (R2) CLOSED in charter (C1: the ended epoch is captured before the bump). Pin: shadow.endedEpoch.
- RA-119 S2 PRE-EXISTING · (R2) CLOSED in charter (C1: a monotonic source for the hold and the storm window). Pin: shadow.refreshHoldClock.
- RA-121 S2 · (R2) CLOSED in charter (§0.3 statuses; the ROUTE_TABLE gate), with a gap (RA-158). Pin: shadow.regulatedSlots (R2, below). (R2b) The reader's route counts each bundled document as an R key under the same gate (charter §0.3).
- RA-124 S3 · (R2) CLOSED (charter §0.4).
- RA-125 S2 PRE-EXISTING · (R2) CLOSED in charter (§3 Avatar). Pin: shadow.noAvatarUrl.
- RA-127 S2 (R2: moved from P11) · (R2) CHANGED: invariant 12 adopted the module store and "a new process asks again". (R2b) CHANGED again by item 81. Every pre-sign-in exit resets. Under F-EXIT A a configuration recreation is an exit, so only a pure JS remount keeps the answer. This fails toward asking again and breaks no ruling. Pin: shadow.ageNoTrace remount case (pure JS) and cutover run 5 (the observed outcome recorded).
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
- RA-162 S2 (P2) INTRODUCED (R2b) · P11 charter §2 C7 ("raises `SIGN_IN_PENDING(on)` before the Google step"); P1 §4 ("the Google chooser and the Play services dialog put the app in the background"); m/src/auth/auth.ts:97-98 (`hasPlayServices`, then `signIn`).
  - What happens: §4 counts on the deferral covering the Play services dialog, but C7 ties the latch only to "the Google step". If the latch is raised between `hasPlayServices` and `signIn`, a Play services update dialog backgrounds the app with no pending flag. The exit applies, and the person returns from Google's own dialog to the age step with the pass and the tick gone.
  - Fix: C7 states that `SIGN_IN_PENDING(on)` is raised before `hasPlayServices` and lowered at the port's typed outcome, after `completeSignIn` (RA-163).
  - Pin: shadow.signInAttestation "B1-RA-162" (P11 block).
- RA-163 S2 (P2) INTRODUCED (R2b) · P1 charter §4 `SIGN_IN_PENDING(on|off)` ("off at its typed outcome"), invariant 16 ("leaves age at unasked unless it signed in"), `SIGNED_IN` ("completeSignIn without passed makes 0 requests").
  - What happens: the charter does not order the deferred exit against `completeSignIn`. If `off` is dispatched first on a success while the app is in the background (the person pressed Home during the exchange), the deferred exit sets `age:'unasked'`. `completeSignIn` then finds no pass and refuses, so a sign-in the server completed is discarded (the account exists, the client asks again). A later sign-in with that account is still fine, which bounds the effect.
  - Fix:
    - On a success, `SIGNED_IN` (with `completeSignIn`) runs first and `SIGN_IN_PENDING(off)` after it.
    - On any other outcome, `off` applies the deferred exit.
    - Invariant 16 states the order.
  - Pin: shadow.signInAttestation "B1-RA-163" (P11 block); the deferral cases of shadow.ageNoTrace (below).
- RA-165 S3 (P2) INTRODUCED (R2b) · charter §7 line 484 at J2 ("Whether the age consent also needs a consent record on the account once recording is on is O-7"), directly above the R2b line that closes O-7 · Two contradicting sentences in one section; a reader can implement the stale one. Fix: strike the R2 sentence, or mark it "(superseded by item 80)". Pin: none (hygiene).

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
- (R2b, RA-162) Pass, tap the Google button on an AVD whose Play services ask for an update → the dialog appears and is dismissed → still sign-in with the tick.
- (R2b, items 88 and 89) Pass, tick, open the terms, scroll to the end, back; then open the policy in airplane mode, back → sign-in with the tick, 0 requests, no background transition. Press back twice fast on the reader → first press pops, second exits with the reset.
- (R2b) The reader open on `signIn`, then Home, then return → `age`, the reader dismissed.
- (R2, item 79) 10 box toggles in 1 s with a valid date → the Well settles to the box's last state. A Continue press while the Well still shows Continue but the box is already unticked → 0 effects (the submit reads `consented` from the box at press time, never from the Well).
- (R2) An under-16 answer, then a second answer of 1990 in the same process → still blocked.
- (R2) Device clock at 1970-01-01 and at 2099 → floored and capped; an adult passes either way.

RED-FIRST TESTS (owned by P1)
1. (R2b) shadow.bootMachine.totality.test.ts (R2b, below: the fact space gains `signInPending`).
2. shadow.tokenlessConnect.test.ts (unchanged; P1/brief.md:492-558 at I).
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
14. (R2, moved from P11) shadow.ageNoTrace.test.ts (R2b, below).
15. As R24 items 1–9 (prodBootstrap over both ignitions, sessionTeardown, linking, connectionDisplay, ShellRoot, PageErrorBoundary, MainTabs, monogram), unchanged in substance.
16. (R2) The age page test: the box gates Continue, the box is cleared on submit and unmount, Close and back dispatch the RA-159 exit, and the contact `openURL` gets the exact constant. (R2b) The privacy row calls `openLegalDoc` and never `openURL` (charter §12).
17. (R2b) The reader closure test: `LegalReader`'s closure imports no network module and no `Linking`, and a rendered document has no pressable node (charter §12).
18. (R2b) The attestation case: recording on → the triple for the rendered catalog; recording off → `{over16, on}` alone (charter §12).

EVIDENCE PLAN (DEC-192)
- jest at B1: the tests above, with real modules over the Q3 fakes.
- G11e at B1 (lab, fake ports; the manifest names the AVD, its API level and its GPU renderer):
  - the shell frames by the column rule at font 1.0, 1.5 and 2.0; 320 dp and ≥600 dp AVDs; LTR after X-LTR;
  - (R2) the age ask, consent box and IME states on API 30, 34 and 36, with 3-button and gesture navigation on 36; (R2b, item 82) with the box actually ticked;
  - the blocked state; with-notice frames;
  - (R2b) the reader over the age ask with the sample document, at 1.0 and 2.0, RTL and LTR, then back: the ask frame pixel-equal to before.
- G11e at the cutover (real activity, real ports, local evidence backend):
  - airplane-mode cold start; a cold start past the TTL; `am start -W` deep links (including one held through the age route);
  - `am kill` + Recents; "Don't keep activities"; font_scale 2.0 in the foreground; keyevent 4; TalkBack's own log;
  - a server-side family revoke mid-session, with logcat showing one teardown and the lane stopped (RA-117);
  - (R2b, RA-159) the charter's six runs (§12) on API 30, 34 and 36, from the launcher, no force-stop, plus the RA-162 Play services dialog and the RA-163 background success.
- G11P only (never from an emulator): the 50-transition leak loop, frame timing, cold start ≤ 1000 ms, a real network loss, a deep link on the release build, Google sign-in on the release client, the chooser after an involuntary end (RA-21); (R2b, item 82) the age box ticked on the way, nothing recorded server-side before M4.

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

PROPOSED TESTS (P1) — m/src/__tests__/; read as untrusted; only fakes and import bindings may adapt. Unchanged sources are as listed above, verbatim at their lines in docs/design-v2/pages/B1/P1/brief.md at I (118e7fd).

=== shadow.bootMachine.totality.test.ts (R2b) ===
// RA-3, RA-4, RA-127, B1-RA-159 · QA-106, QA-157, QA-168 (proposed): P1's boot route machine (charter §4 at ffc07a8) is
// total over its fact space and holds invariants 1, 2, 6 and 9. (R2b) The space gains `signInPending` (3888 facts),
// which only defers an exit and never changes a route. RED until src/pages/P1/boot/bootMachine.ts exists. Only the
// import binding may be adapted; the fact names are the charter's.
export {};

import { resolveBootRoute } from '../pages/P1/boot/bootMachine';

type Facts = Parameters<typeof resolveBootRoute>[0];
type Flags = { uid: string; onboardingSeen: boolean; connectResolved: boolean } | null;
type Shape = { phase: string; session: string; uid: string | null; flags: Flags; age: string; endReason: string; signInPending: boolean };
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
                    out.push({ phase, session, uid, flags, age, endReason, signInPending } as unknown as Facts);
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
  it("the space is the whole product of the charter's fact values (2·3·3·9·3·4·2)", () => {
    expect(ALL).toHaveLength(3888);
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

=== shadow.ageNoTrace.test.ts (R2b) ===
// B1-RA-127, B1-RA-159 · QA-173 (proposed); DEC-194 items 4, 66, 67, 79, 81 and 88; P1 charter §4 invariants 10, 12,
// 16 and 17 at ffc07a8. An answer leaves no trace (no KV write, no Keychain write, no request, no log carrying the
// input); a submit without the tick does nothing; a pure JS remount keeps the answer; every pre-sign-in exit (back,
// close, background) resets it; a background while the Google step is in flight is deferred to its outcome and never
// lost; opening the policy or the terms is not an exit. Every mock is required inside the isolated registry: a
// top-level import would be another instance. RED until P1's age adapter, shell adapter and boot store land. Only the
// bindings may adapt: the modules and exports, the lifecycle report's name and the pending event's shape.
export {};

const LOGS = ['log', 'warn', 'info', 'error', 'debug'] as const;

function load() {
  const Keychain = require('react-native-keychain');
  const { MMKV } = require('react-native-mmkv');
  const { Linking } = require('react-native');
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const fetchSpy = jest.fn();
  (global as any).fetch = fetchSpy;
  const kv = jest.spyOn(MMKV.prototype as any, 'set');
  const logs = LOGS.map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
  const { ageAdapter } = require('../app/adapters/ageAdapter');
  const { shellAdapter } = require('../app/adapters/shellAdapter');
  const { bootStore } = require('../pages/P1/boot/useBoot');
  const zeros = () => {
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(kv).not.toHaveBeenCalled();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  };
  const submit = (a: { month: string; year: string; consented?: boolean }) => ageAdapter.submit({ language: 'en', ...a });
  const age = () => bootStore.getState().age as string;
  const report = (s: 'background' | 'active') => shellAdapter.lifecycle.report(s);
  const pending = (on: boolean) => bootStore.dispatch({ type: 'SIGN_IN_PENDING', on });
  return { submit, age, report, pending, ageAdapter, shellAdapter, openURL, logs, zeros };
}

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
      const { submit, age, zeros } = load();
      await submit({ month: '1', year: '1990', consented: true });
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

  it('invariant 16: a background during the Google step is deferred; back in front before the outcome, the pass stays', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, report, pending } = load();
      await submit({ month: '1', year: '1990', consented: true });
      pending(true);
      report('background'); // the chooser or the Play services dialog
      expect(age()).toBe('passed');
      report('active');
      pending(false); // a cancel, with the app in front
      expect(age()).toBe('passed');
    });
  });

  it('invariant 16: a deferred background is never lost: an outcome that lands in the background resets', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, report, pending } = load();
      await submit({ month: '1', year: '1990', consented: true });
      pending(true);
      report('background');
      pending(false); // a cancel or a failure while still in the background
      expect(age()).toBe('unasked');
    });
  });

  it('invariant 17 (items 88 and 89): opening the terms or the policy keeps the pass and never calls openURL', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, shellAdapter, openURL, zeros } = load();
      await submit({ month: '1', year: '1990', consented: true });
      shellAdapter.links.openLegalDoc('terms');
      shellAdapter.links.openLegalDoc('privacy');
      expect(age()).toBe('passed');
      expect(openURL).not.toHaveBeenCalled();
      zeros();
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

STABILITY: Read at J2, not run. #309 holds: the tri-state refresh, the bounded refresh, the epoch-guarded bootstrap, the Keychain issue-order chain and socket recovery as single-flight, each pinned by its own suite. (R2b) The R2b charter closes RA-154, RA-158 and RA-159 in design. RA-162, RA-163 (S2) and RA-165 (S3) are open, and none blocks. Every S0 and S1 pin is owed before G7. Accepted: F-EXIT A's over-reset on a configuration recreation, if the orchestrator rules A (charter §14).
=== END P1 brief-resilience ===

=== BEGIN P11 brief-resilience ===
P11 · sign-in with the terms checkbox (R2: the `signIn` route only; the age step is P1's under P1-I B) — resilience constraint brief, round 2b @ ffc07a83436946ab6869fdee4f29a8140199e360 (round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

(R2) Inputs that bind:
- DEC-194 items 1, 2, 31, 32, 33, 66, 69 (the switches are off until M4), 70 (`signIn.parental`), 77 and 80;
- (R2b) DEC-194 items 81 (an exit resets the pass), 83 and 87 (the hash's text and the server's check), 86 and 90 (the record written once, at creation or at the first valid sign-in after recording starts), 88 and 89 (the policy and the terms in P1's reader, as bundled text);
- DEC-195 FY-1 / P11-H A (the Well hides the button until the box is ticked; every settled frame of the button at opacity 1 and native scale), FY-3 / P11-G A (R2b: reopened as F-WAIT, recommended B), P11-A, P11-B and P11-C;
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
| (R2, RA-155) | 422 `attestation_required` / 409 `terms_version_mismatch` | their own kinds, never `noEmail` or `unknown`; (R2b) 409 `age_consent_mismatch` and `recording_off` → `termsOutdated` | shadow.authRefusalCodes (R2b) |
| RA-35 → (R2) RA-160 | rateLimited (429; Retry-After up to 900 s, authLimiter's 15 min window) | the wait shown is true, and no Google call while it runs; (R2b, F-WAIT B) whole minutes rounded up, at least 1; a missing or garbage value: no number and a 60 s hold; the hold on a monotonic clock | authErrors.test.ts; signInModel |
| QA-175(p) | success, switches at their defaults | v1's body ({idToken, platform, client}); no echo required; installs | shadow.signInAttestation |
| QA-175(p) | (R2) success, switches on | the body carries termsVersion, ageAttestation {over16:true} and (RA-154) the age consent's version, language and hash; never the month, the year or a client time; installs only when every field sent is echoed exactly; (R2b) the hash is the build-time constant for the rendered language, never computed at run time | shadow.signInAttestation; shadow.ageConsentHash |
| RA-141 | (R2) success without an echo, or with a different one | installs nothing; `signIn.error.server` | shadow.signInAttestation |
| RA-22 / RA-144 | (R2) malformed 200 (no token, no refresh, an id that is not 24 hex, non-JSON) | `exchangeGoogle` is `server` and writes nothing | shadow.loginResponse (R2) |
| (R2, RA-157) | the sign-in adapter called without a pass in this process | 0 Google calls, 0 requests, 0 accounts | shadow.signInAttestation |
| (R2b, RA-162) | the Play services check opens its dialog (the app goes to the background) | inside the pending window: the pass and the tick survive | shadow.signInAttestation "B1-RA-162" |
| (R2b, RA-163) | the app goes to the background during the exchange, and the exchange succeeds | signed in; the deferred exit never undoes the install | shadow.signInAttestation "B1-RA-163" |
| (R2b, invariant 16) | the app goes to the background during the chooser, and the step is cancelled while it is still in the background | P1's age route, unasked, on return | shadow.signInAttestation; P1 cutover run 4 |
| QA-017 | process death in the chooser | a fresh graph → P1's age route (unasked), no error (P1 invariant 14) | jest.resetModules case |
| (R2, RA-159) | back on sign-in (exit), then a relaunch in the same process | P1's age route, never sign-in | P1 shadow.ageNoTrace |
| QA-008 | error announcement | polite live region; no alert role and no Alert.alert | SignInPage.test.tsx |
| RA-36 | (R2b) the contact row fails to open | OPEN_FAILED plus the address as selectable text; never canOpenURL. The privacy and terms rows open P1's reader and cannot fail (items 88 and 89) | LegalLinks test; G11e |
| (R2b, items 88 and 89) | ticked, the terms or the policy opened in the reader, then back | sign-in with the tick and the pass intact; 0 `openURL`; 0 requests; offline too | SignInPage test (`openLegalDoc`, never `openURL`); G11e ticked frame pixel-equal before and after |
| (R2, item 70) | `signIn.parental` at its budget (EN ≤ 90, HE ≤ 100) at font 2.0 | reflows between the first layer and the terms row; no truncation | G11e at 2.0 |
| QA-159, QA-111 | 200% font / RTL | Google image bounds equal at 1.0 and 2.0 (±0.5 dp); not mirrored | G11e |

FAILURE MODES
- RA-22 S2 · (R2) CHANGED. C7 makes the new `exchangeGoogle` side-effect-free: a malformed 200 installs nothing and maps to `server`. v1's `signInWithGoogle` keeps its behaviour until the cutover (C7), so its defect (m/src/auth/auth.ts:120-123, pinned the wrong way by loginFlow.test.ts:88) is PRE-EXISTING and retires with v1. Charter §10's jest list does not name the pin. Fix: add shadow.loginResponse (R2, bound to exchangeGoogle) to §10. Pin: below. (R2b) STILL OPEN as a list entry: §10 at J2 still does not name shadow.loginResponse.
- RA-32 S1 · (R2) CLOSED (C7: 15 s; no page timer).
- RA-33 S2 · (R2) CLOSED in charter (C7: literals owned by authErrors.ts; IN_PROGRESS silent; a guard on the global mock). Pin: the authErrors table plus the mock guard.
- RA-34 S2 · (R2) CLOSED in charter (§3: nothing reads `message`). Pin owed: a static guard that nothing under src/pages/P11/** reads `.message`.
- RA-35 S2 · (R2) CHANGED → RA-160.
- RA-36 S2 · (R2b) CHANGED. On v2's age and sign-in screens the privacy and terms rows open P1's reader (P11 §3, §4), so only the contact row still calls `openURL`. Pin: no canOpenURL under src/design/v2/** or src/pages/**, and no `openURL` for the two documents under src/pages/** (charter §10).
- RA-37 S1 · CLOSED by ruling (item 1).
- RA-44, RA-127 · (R2) moved to P1's block (P1-I B).
- RA-120 S1 · (R2) CHANGED, with two parts reopened (RA-154, RA-161). (R2b) CLOSED in charter: C7 (both halves of echo-and-refuse, including `ageConsent` echoed as the full triple, and both switch directions pinned) and LG-B1-1 (server half, refuse first, the G7 file). Pin: shadow.signInAttestation (R2b) and be shadow.ssoAttestation (R2b). NOT VERIFIED until both run.
- RA-123 S1 · (R2) CLOSED (charter §3 Terms box, §4, §8, §10; QA-176). Residual accepted in round 1: the tick is cleared on unmount. (R2b) The reader opens over the mounted page, so reading the terms keeps the tick (§3).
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
- RA-156 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter (LG-B1-1 "Refuse first, write once": every refusal after the lookup at `:52` and before any write; new-account paths inside `User.create`; a returning account's accepted paths and push token in one `save`; the Identity upsert only after that; G7 cases for each refusal on new and returning accounts). Pin: be shadow.ssoAttestation (R2b).
- RA-157 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter (C7 "the adapter refuses before the Google step"; P1 invariant 15; §1). Pin: shadow.signInAttestation "no pass".
- RA-160 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in the charter's recommendation (C7, §3, §4, §6, §8; F-WAIT B in §12), pending the orchestrator's ruling. Pin: the authErrors wait table and signInModel's press-inside-the-wait case (charter §10). If F-WAIT rules A, RA-160 reopens.
- RA-161 S0 (P0) INTRODUCED (R2) · (R2b) CLOSED in charter: the G7 contract moves to `backend/tests/shadow.ssoAttestation.test.js` on `MongoMemoryServer.create()`, with the real User and Identity models, only the provider SDK mocked, raw-collection reads (whole documents and counts), no case on the model fakes, and a schema-drop control (LG-B1-1; §10 Backend). Pin: be shadow.ssoAttestation (R2b, below). NOT VERIFIED until it runs.
- RA-162 S2 (P2) INTRODUCED (R2b) · C7 ("raises `SIGN_IN_PENDING(on)` before the Google step"); m/src/auth/auth.ts:97-98 · The latch has to cover `hasPlayServices` (full text in P1's block). Fix: C7 names it. Pin: shadow.signInAttestation "B1-RA-162".
- RA-163 S2 (P2) INTRODUCED (R2b) · C7 ("`(off)` at its typed outcome"); P1 §4 · On a success, `completeSignIn` must run before `off`, or a sign-in that succeeded in the background is discarded (full text in P1's block). Fix: C7 and P1 invariant 16 state the order. Pin: shadow.signInAttestation "B1-RA-163".
- RA-164 S2 (P2) INTRODUCED (R2b) · P11 §1 SHARED BASE (`src/legal/documents/terms.en.ts`, `terms.he.ts`, each carrying "its version and date", P1 §7) beside `TERMS_VERSION` in `src/legal/terms.ts` (C7).
  - What happens: the person ticks to accept `TERMS_VERSION`, and the server records that version, but what they read is the bundled document, whose version is a separate value. Nothing keeps the two equal. A held-branch edit that updates the document without the constant, or the reverse, records acceptance of a version the person never saw. The reader has no network fallback that could reveal the drift.
  - Fix: `shadow.termsVersionParity` also asserts that each bundled terms document's version equals `TERMS_VERSION`, and that no document exists while `TERMS_VERSION` is null.
  - Pin: shadow.termsVersionParity (R2b, below).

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

RED-FIRST TESTS
1. shadow.loginResponse.test.ts (R2: rebound to exchangeGoogle; unchanged since my reply at I; carried by reference to that reply, `Kokonada-private/design-v2/B1_round2/resilience_G1_at_118e7fd.txt`, P11 block).
2. shadow.signInAttestation.test.ts (R2b; below).
3. shadow.authRefusalCodes.test.ts (R2b; below).
4. shadow.termsVersionParity.test.ts (R2b; below).
5. (R2b) shadow.ageConsentHash.test.ts (new; below).
6. be/tests/shadow.ssoAttestation.test.js (R2b; below).
7. authErrors table per RA-33 and RA-160 (QA-171): cancel silent with 0 requests; IN_PROGRESS silent; 400/401 rejected; 422 noEmail; 429 rateLimited with the true wait (900 → 900, 30 → 30, garbage → none); 5xx server; a thrown fetch network; "10" generic with its own log code.
8. signInModel: single flight in the port; ProgressText after 400 ms on the fake clock; no success screen; no Google call inside a rate-limit wait.
9. SignInPage: one polite announcement, no alert role; the order wordmark → tagline → first layer → parental line → terms row → status → Google button (charter §3); the image 180×40 inside a ≥180×48 target, the exact label "Sign in with Google", no Apple node on Android, no mirroring under RTL; no `.message` read; (R2) a press during the Well's fade-out is ignored; (R2b) the privacy and terms rows call `openLegalDoc` and never `openURL`.
10. LegalLinks: a rejection or a synchronous throw → OPEN_FAILED plus the URL; never disabled. (R2b) Only the contact row reaches this path on v2's pre-sign-in screens.
11. (R2) The `GoogleSignin.configure` pin (only `webClientId`), the voice-role guard (no U+05F4) and the exact-string pin on the contact `openURL` (charter §10).

EVIDENCE PLAN (DEC-192)
- jest: items 1–11.
- G11e at B1 (lab, fake SignInPort):
  - idle on API 28 and 34, and on 36 with 3-button and gesture navigation;
  - unticked and ticked on 36, the settled ticked frame pixel-equal to the asset;
  - busy; every error kind, including (R2) termsOutdated and attestationRequired;
  - the missing-echo and malformed cases;
  - (R2b) the contact row's open failure only (`pm disable-user --user 0` of the mail and browser apps);
  - (R2b) ticked, the terms reader open with the sample document, then back: the ticked frame pixel-equal to before;
  - the slots at their budget at 2.0, including `signIn.parental`;
  - 320 dp and a large screen; image bounds at 2.0 equal to those at 1.0; RTL pixel equality; the TalkBack order.
- G11e at the cutover: the local evidence backend with LG-B1-1. A capture of the stored account fields, including (R2) the age consent record, is quoted by kind, never by value. (R2b) The record is shown written once, for a new account and for an existing one (item 90). Also: back on sign-in, then a relaunch (P1 run 2), and P1 run 6.
- G11P only: Google sign-in on the release client (DEVELOPER_ERROR "10" can only show there); a silent cancel by back on the chooser; the Play services dialog; the chooser after an involuntary end (RA-21); (R2b, item 82) the age box ticked on the way, nothing recorded server-side before M4.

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

PROPOSED TESTS (P11) — m/src/__tests__/ unless named; read as untrusted; only the bindings named in each header may adapt.

=== shadow.signInAttestation.test.ts (R2b) ===
// B1-RA-120, B1-RA-123, B1-RA-154, B1-RA-157, B1-RA-162, B1-RA-163 · QA-175, QA-176 (proposed); DEC-194 items 1, 31,
// 33, 66, 69, 80, 81, 83 and 87. Through the composition root's adapters:
// - no pass in this process, or an unticked box: 0 Google calls, 0 requests (the guard sits before the Google step);
// - switches at their defaults (off until M4): v1's body, no echo required, installs;
// - switches on: termsVersion, ageAttestation {over16:true} and ageConsent {version, language, hash} (the build-time
//   constant for the rendered language), never the month, the year or a client time; a 200 that does not echo each
//   field sent, exactly, installs nothing and is `server`;
// - the pending window covers the Play services check (RA-162), and a background success is never undone (RA-163).
// Every mock is required inside the isolated registry. RED until the adapters land. Only the bindings may adapt: the
// adapter modules and exports, `../legal/terms`'s names, the lifecycle report's name, the outcome's shape.
export {};

const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };
const OFF = { TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, AGE_CONSENT_VERSION: null, AGE_CONSENT_TEXT_HASHES: {} };
const ON = {
  TERMS_VERSION: 't-test-1', AGE_ATTESTATION_RECORDING: true, AGE_CONSENT_VERSION: 'age-c-test',
  AGE_CONSENT_TEXT_HASHES: { en: 'a'.repeat(64), he: 'b'.repeat(64) },
};
type Reply = { status: number; body: unknown };
type Ctx = { start: (o: { termsAccepted: boolean }) => Promise<any>; bodies: any[]; Keychain: any; GoogleSignin: any; report: (s: string) => void; age: () => string; session: () => string };

async function run(switches: object, passAge: boolean, exchange: (b: any) => Reply, f: (c: Ctx) => Promise<void>) {
  await jest.isolateModulesAsync(async () => {
    jest.doMock('../legal/terms', () => switches);
    const Keychain = require('react-native-keychain');
    const { GoogleSignin } = require('@react-native-google-signin/google-signin');
    (GoogleSignin.hasPlayServices as jest.Mock).mockResolvedValue(true);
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
    const { shellAdapter } = require('../app/adapters/shellAdapter');
    const { bootStore } = require('../pages/P1/boot/useBoot');
    if (passAge) await ageAdapter.submit({ month: '1', year: '1990', consented: true, language: 'en' });
    await f({
      start: (o) => signInAdapter.start(o), bodies, Keychain, GoogleSignin,
      report: (s) => shellAdapter.lifecycle.report(s),
      age: () => bootStore.getState().age, session: () => bootStore.getState().session,
    });
  });
}

const session = { token: 'acc', refreshToken: 'krt', user: USER };
const echoAll = (b: any): Reply => ({ status: 200, body: { ...session,
  ...(b.termsVersion !== undefined ? { terms: { version: b.termsVersion } } : {}),
  ...(b.ageAttestation ? { ageAttestation: { over16: true } } : {}),
  ...(b.ageConsent ? { ageConsent: { ...b.ageConsent } } : {}) } });
const withBody = (b: any, patch: object): Reply => ({ status: 200, body: { ...(echoAll(b).body as object), ...patch } });
const drop = (k: string) => (b: any): Reply => { const r = echoAll(b); delete (r.body as any)[k]; return r; };

beforeEach(() => { jest.clearAllMocks(); });

describe('shadow · what a sign-in carries and when it may leave', () => {
  it('B1-RA-157: without a pass in this process, 0 Google calls and 0 requests', async () => {
    await run(ON, false, echoAll, async ({ start, bodies, GoogleSignin }) => {
      await start({ termsAccepted: true });
      expect(GoogleSignin.hasPlayServices).not.toHaveBeenCalled();
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it('B1-RA-123: with the box unticked, 0 Google calls and 0 requests', async () => {
    await run(ON, true, echoAll, async ({ start, bodies, GoogleSignin }) => {
      await start({ termsAccepted: false });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it("switches at their defaults (item 69): v1's body, no echo required, one install", async () => {
    await run(OFF, true, () => ({ status: 200, body: session }), async ({ start, bodies, Keychain }) => {
      await start({ termsAccepted: true });
      expect(bodies).toHaveLength(1);
      expect(Object.keys(bodies[0]).sort()).toEqual(['client', 'idToken', 'platform']);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-120 / B1-RA-154: switches on, the body carries what items 33, 80 and 83 need and nothing it must not', async () => {
    await run(ON, true, echoAll, async ({ start, bodies, Keychain }) => {
      await start({ termsAccepted: true });
      expect(bodies).toHaveLength(1);
      expect(bodies[0].termsVersion).toBe('t-test-1');
      expect(bodies[0].ageAttestation).toEqual({ over16: true });
      expect(bodies[0].ageConsent).toEqual({ version: 'age-c-test', language: 'en', hash: 'a'.repeat(64) });
      expect(JSON.stringify(bodies[0])).not.toMatch(/1990|"month"|"year"|acceptedAt|"at"|"on"/);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it.each([
    ['no terms echo', drop('terms')],
    ['a different terms version', (b: any) => withBody(b, { terms: { version: 't-other' } })],
    ['the terms version as another type', (b: any) => withBody(b, { terms: { version: 1 } })],
    ['no age attestation echo', drop('ageAttestation')],
    ['no age consent echo (item 80)', drop('ageConsent')],
    ['a different age consent version', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, version: 'other' } })],
    ['a different age consent language', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, language: 'he' } })],
    ['a different age consent hash', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, hash: 'c'.repeat(64) } })],
  ])('B1-RA-120: switches on, a 200 with %s installs nothing and is `server`', async (_l, reply) => {
    await run(ON, true, reply as (b: any) => Reply, async ({ start, Keychain }) => {
      const outcome = await start({ termsAccepted: true });
      expect(outcome).toMatchObject({ kind: 'server' });
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
    });
  });

  it('B1-RA-162: the Play services dialog backgrounds the app inside the pending window, and the pass survives', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, Keychain }) => {
      (GoogleSignin.hasPlayServices as jest.Mock).mockImplementation(async () => { report('background'); report('active'); return true; });
      await start({ termsAccepted: true });
      expect(GoogleSignin.signIn).toHaveBeenCalledTimes(1);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-163: the app goes to the background during the step and the exchange succeeds: signed in, not reset', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, Keychain, session: s }) => {
      (GoogleSignin.signIn as jest.Mock).mockImplementation(async () => { report('background'); return { type: 'success', data: { idToken: 'id-1' } }; });
      await start({ termsAccepted: true });
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
      expect(s()).toBe('active');
    });
  });

  it('invariant 16: the app goes to the background during the step and it is cancelled there: asked again', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, age, bodies }) => {
      (GoogleSignin.signIn as jest.Mock).mockImplementation(async () => { report('background'); return { type: 'cancelled', data: null }; });
      await start({ termsAccepted: true });
      expect(bodies).toHaveLength(0);
      expect(age()).toBe('unasked');
    });
  });
});

=== shadow.authRefusalCodes.test.ts (R2b) ===
// B1-RA-155 · QA-171 (proposed); P11 charter §2 C7 at ffc07a8. LG-B1-1's refusals reuse statuses the client already reads
// as something else: 422 is `noEmail` and 409 is `unknown` (src/auth/authErrors.ts:22-28). On 409 and 422 only, the
// kind comes from the body's `code` first; any other status keeps its kind whatever the body says. RED until C7 lands.
// Only the function's name and the two new kinds' names may adapt.
export {};

import { authErrorKindFor } from '../auth/authErrors';

describe('shadow · B1-RA-155 · a refusal is read by its code', () => {
  it.each([
    [422, { code: 'attestation_required' }, 'attestationRequired'],
    [409, { code: 'terms_version_mismatch' }, 'termsOutdated'],
    [409, { code: 'age_consent_mismatch' }, 'termsOutdated'],
    [409, { code: 'recording_off' }, 'termsOutdated'],
    [422, { code: 'no_email' }, 'noEmail'],
    [422, { error: 'no email shared' }, 'noEmail'],
    [422, null, 'noEmail'],
    [409, null, 'unknown'],
    [409, { code: 'something_new' }, 'unknown'],
    [429, { code: 'attestation_required' }, 'rateLimited'],
    [503, { code: 'terms_version_mismatch' }, 'server'],
  ])('%i with %j → %s', (status, body, kind) => {
    expect(authErrorKindFor(status as number, body)).toBe(kind);
  });
});

=== shadow.termsVersionParity.test.ts (R2b) ===
// B1-RA-155, B1-RA-164; P11 charter §2 C7 "One version on both sides" at ffc07a8. At every commit the client and the
// server hold the same TERMS_VERSION, AGE_CONSENT_VERSION and AGE_CONSENT_TEXT_HASHES (a drift refuses every v2 sign-in
// with 409), and each bundled terms document carries the TERMS_VERSION the person accepts (no document while it is
// null). Reads every source as text. RED until the files exist. Only the paths and the constants' layout may adapt.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../testing/guards/productionImports';

const REPO = path.resolve(APP_ROOT, '..', '..');
const CLIENT = path.join(APP_ROOT, 'src', 'legal', 'terms.ts');
const SERVER = path.join(REPO, 'backend', 'app', 'config', 'terms.js');
const termsDoc = (lang: string) => path.join(APP_ROOT, 'src', 'legal', 'documents', `terms.${lang}.ts`);

function read(file: string): string {
  expect(fs.existsSync(file)).toBe(true);
  return fs.readFileSync(file, 'utf8');
}
function scalar(src: string, name: string): string {
  const m = new RegExp(`${name}\\s*(?::[^=,]+)?[:=]\\s*(null|'[^']*'|"[^"]*")`).exec(src);
  expect(m).not.toBeNull();
  return m![1].replace(/"/g, "'");
}
function hashes(src: string): Record<string, string> {
  const start = src.indexOf('AGE_CONSENT_TEXT_HASHES');
  expect(start).toBeGreaterThanOrEqual(0);
  const block = src.slice(start, src.indexOf('}', start) + 1);
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/\b(en|he)\s*:\s*['"]([a-f0-9]{64})['"]/g)) out[m[1]] = m[2];
  return out;
}

describe('shadow · B1-RA-155 / B1-RA-164 · one version on both sides and in the bundled text', () => {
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

  it('B1-RA-164: each bundled terms document carries the TERMS_VERSION the person accepts', () => {
    const v = scalar(client, 'TERMS_VERSION');
    for (const lang of ['en', 'he']) {
      if (v === 'null') { expect(fs.existsSync(termsDoc(lang))).toBe(false); continue; }
      expect(scalar(read(termsDoc(lang)), 'version')).toBe(v);
    }
  });
});

=== shadow.ageConsentHash.test.ts ===
// DEC-194 items 83 and 87; P11 charter §2 C7 "The hash" at ffc07a8. The approved hash per language is the SHA-256, in
// lowercase hex, of the UTF-8 bytes of the NFC forms of age.notice, age.controller (bound constants resolved) and
// age.consent.label, in that order, joined by U+000A, from that language's catalog. It is recomputed here with node's
// crypto, independently of any build helper, so a catalog edit without a new hash fails before merge. Until M4 the
// version is null and the table empty. RED until the constants and catalogs exist. Only the bindings may adapt: the
// catalog modules and the bound-constant resolver.
/// <reference types="node" />
export {};

import { createHash } from 'crypto';
import { AGE_CONSENT_VERSION, AGE_CONSENT_TEXT_HASHES } from '../legal/terms';
import { catalogEn } from '../i18n/catalog.en';
import { catalogHe } from '../i18n/catalog.he';
import { resolveBound } from '../design/v2/copy/CopyPort';

const KEYS = ['age.notice', 'age.controller', 'age.consent.label'] as const;
const hashOf = (cat: Record<string, string>, resolve: (s: string) => string = resolveBound) =>
  createHash('sha256').update(KEYS.map((k) => resolve(cat[k]).normalize('NFC')).join('\n'), 'utf8').digest('hex');
const TABLE = AGE_CONSENT_TEXT_HASHES as Record<string, string>;

describe('shadow · item 83 · the age consent hash is the hash of the approved text', () => {
  it('the version and the table switch together', () => {
    if (AGE_CONSENT_VERSION === null) expect(TABLE).toEqual({});
    else expect(Object.keys(TABLE).sort()).toEqual(['en', 'he']);
  });

  it('each stored hash is recomputed from its catalog', () => {
    for (const [lang, cat] of [['en', catalogEn], ['he', catalogHe]] as const) {
      if (AGE_CONSENT_VERSION === null) { expect(TABLE[lang]).toBeUndefined(); continue; }
      for (const k of KEYS) expect(typeof (cat as Record<string, string>)[k]).toBe('string');
      expect(TABLE[lang]).toBe(hashOf(cat as Record<string, string>));
    }
  });

  it('planted: one changed character changes the hash, and NFC makes composed and decomposed forms one', () => {
    const id = (s: string) => s;
    const cat = { 'age.notice': 'Notice é', 'age.controller': 'Controller', 'age.consent.label': 'Label' };
    const base = hashOf(cat, id);
    expect(base).toMatch(/^[a-f0-9]{64}$/);
    expect(hashOf({ ...cat, 'age.consent.label': 'Label.' }, id)).not.toBe(base);
    expect(hashOf({ ...cat, 'age.notice': 'Notice é' }, id)).toBe(base);
  });
});

=== backend/tests/shadow.ssoAttestation.test.js (R2b) ===
'use strict';

// B1-RA-120, B1-RA-154, B1-RA-155, B1-RA-156, B1-RA-161 · QA-175 (proposed); DEC-194 items 2, 33, 69, 80, 86, 87 and
// 90; P11 charter §2 LG-B1-1 at ffc07a8. LG-B1-1's G7 contract on a real mongod. backend/tests/auth.controller.test.js
// fakes User and Identity (their `create` spreads any field), so a path the schema lacks would "persist" there and be
// dropped by Mongoose's strict mode in production: every persistence assertion here reads the raw collection through
// the driver. Account deletion's erasure case stays in the charter's G7 list (it needs eraseUserChildData's harness).
// RED until LG-B1-1 lands. Only the bindings may adapt: config/terms.js's names (read at call time, never destructured
// at load) and the codes.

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
  AGE_CONSENT_VERSION: null, AGE_CONSENT_TEXT_HASHES: {},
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
  });

  it('B1-RA-155: the existing no-email 422 carries its code', async () => {
    mockVerifyIdToken.mockResolvedValue(profile('g-sso-x', undefined));
    const r = await signIn({});
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('no_email');
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('B1-RA-156: a termsVersion while the server holds none is 409 and writes nothing, new or returning', async () => {
    const r1 = await signIn({ termsVersion: 't-1' });
    expect(r1.status).toBe(409);
    expect(r1.body.code).toBe('terms_version_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });

    expect((await signIn({})).status).toBe(200); // a returning account, made under the defaults
    const before = await snapshot();
    const r2 = await signIn({ termsVersion: 't-1', deviceToken: 'fcm-1', platform: 'android' });
    expect(r2.status).toBe(409);
    expect(await snapshot()).toEqual(before);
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
    const r = await signIn({ termsVersion: 't-1', ageAttestation: { over16: true }, ageConsent: goodConsent(), month: 1, year: 1990, birthYear: 1990 });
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
    const r = await signIn({ termsVersion: 't-1', ageAttestation: { over16: true }, ageConsent });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('age_consent_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('item 90: an account made before recording gets its record at its first valid sign-in, then never again', async () => {
    expect((await signIn({})).status).toBe(200); // before M4
    recordingOn();
    const body = { termsVersion: 't-1', ageAttestation: { over16: true }, ageConsent: goodConsent() };
    const r1 = await signIn(body);
    expect(r1.status).toBe(200);
    const first = (await raw(User).findOne({ ssoId: 'g-sso-1' })).ageConsent;
    expect(first).toMatchObject({ purpose: 'age_check', version: 'age-c-1', language: 'en', textHash: HASH_EN });
    const r2 = await signIn(body);
    expect(r2.status).toBe(200);
    expect(r2.body.ageConsent).toEqual(goodConsent());
    expect((await raw(User).findOne({ ssoId: 'g-sso-1' })).ageConsent).toEqual(first);
  });

  it('REQUIRE_SIGNUP_ATTESTATION: a new account without all three is 422 attestation_required and nothing is created; a returning one is unaffected', async () => {
    expect((await signIn({})).status).toBe(200); // the returning account, before the flip
    recordingOn();
    mockTerms.REQUIRE_SIGNUP_ATTESTATION = true;
    expect((await signIn({})).status).toBe(200);
    mockVerifyIdToken.mockResolvedValue(profile('g-sso-2', 'new@example.com'));
    const r = await signIn({ termsVersion: 't-1', ageAttestation: { over16: true } }); // no ageConsent
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('attestation_required');
    expect(await raw(User).countDocuments({ ssoId: 'g-sso-2' })).toBe(0);
    expect(await raw(Identity).countDocuments({ providerUserId: 'g-sso-2' })).toBe(0);
  });
});

STABILITY: Read at J2, not run. Holding today: #309's typed errors, the silent cancel and the bounded exchange (loginFlow.test.ts). (R2b) The R2b charter closes RA-154, RA-155, RA-156, RA-157 and RA-161 in design, and RA-160 in its recommendation. RA-162, RA-163 and RA-164 (S2) are open, and none blocks. Accepted: the tick cleared on unmount (round 1). Every S0 and S1 pin is owed before G7.
=== END P11 brief-resilience ===

P12 and P10 confirmation: my P12 and P10 blocks in my reply at I (`Kokonada-private/design-v2/B1_round2/resilience_G1_at_118e7fd.txt`) are my own text, unchanged and still valid at J2. Both charters are unchanged at J2, and nothing in the R2b P1 or P11 revisions touches the P12 handoff routes (`age`, `onboarding`, `connect`, `main`) or P10's slice.

FORK POSITIONS
- F-EXIT (P1 §14): A, on the conditions RA-162 and RA-163. A sees every exit item 81 names and fails only toward asking again. B's failure mode (a missed `onStop`) keeps a pass for the next person on the phone, and B adds a J6 surface the lab cannot capture. Not a legal fork: item 81 fixes what resets, and only the detection is open.
- F-WAIT (P11 §12): B. Only an unclamped wait is true against the 15-minute auth limiter, and holding the hint spares a chooser that is certain to meet a 429. C is acceptable but less specific. Not a legal fork; its N copy needs only G1's class check. The garbage-header 60 s hold is a new DEC-087 value for the orchestrator to record.

QUESTIONS FOR G5 (in addition to P1 §7's list)
1. Terms acceptance language (regulatory and compliance; owner (c) if yes): the terms ship in two bundled languages, and the age consent records its language (items 53 and 80). `termsAcceptance{version, at}` records none. Does the record need the language read?
2. Notice of a terms change (regulatory): an old client is refused with `termsOutdated`, and no forced-update path exists (P1-G). Is that refusal enough notice of a new version?
3. A non-tappable privacy link (compliance): does Google's OAuth and sign-in branding accept a privacy address shown as selectable text inside a reader, with no link?
4. The contact row (regulatory): on `signIn`, opening it resets the pass and the consent just given (item 81). Is a repeated consent prompt after contacting the controller acceptable? This is O-9's trigger.

BLOCKING IDS: none. RA-161 (S0), RA-154 (S1) and RA-159 (S1) are CLOSED in the R2b charters. Each stays NOT VERIFIED until its named test runs at G7, and for RA-159 until the cutover runs. Open and non-blocking: RA-162, RA-163, RA-164 (S2) and RA-165 (S3), each with its fix and pin above. Counted by /review-pr step 4 and /page G13, so the owner sees them: RA-117 (PRE-EXISTING S1, closed in the charter, pin owed) and RA-45 (PRE-EXISTING S0, FIXED, guard owed).

VERDICT: BRIEFED @ ffc07a83436946ab6869fdee4f29a8140199e360
Open HALTs by page (the charters'; I raise none):
- P1: CMP-008, CMP-026, CMP-081 (P1 charter §13; gates.json).
- P12: CMP-120.
- P11: CMP-026, CMP-081, CMP-099 (P11 charter §11; gates.json).
- P10: CMP-086.