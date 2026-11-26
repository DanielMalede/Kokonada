RUN: Opus 5.5 · effort low · D 279aeee337f27ec994c0ab27ada417a7148289bc · 2026-11-26 UTC (if the committed record must not name a model, the scribe drops this one line; it is here because my agent file requires it)

G4 co-sign, resilience-auditor, B1 PK round 1 wave 2. Each page's `spec.md` is checked against the resilience-auditor section of its `brief.md`, with `charter.md` read alongside, all at D. I confirmed D from `.git` (refs/heads/design/v2-b1 = 279aeee…). I ran nothing, so every jest and capture claim below is NOT VERIFIED until it runs. Paths are relative to the repository root.

## P1 · Shell and system states

- **RA-130 · P1 · RA-18, CMP-098 M9, charter P1-N A.**
  - Spec §1 (the "refresh `unavailable`, the network offline" row), §3 (`offline`, `offline.coldStart`, `retryFailed` → "Still offline."), §7 (`shell.offline.title` "You're offline.", `shell.offline.still`) and §10 (P1-05, P1-08) all draw an "offline" state.
  - That state needs a network fact no source provides. The charter rejects NetInfo (P1-N B), lists `shell.offline.title` as Removed in §8, and lists "a claim of 'offline'" under Cannot be drawn in §10.
  - Result: P1-05 and P1-08 cannot be built from the charter, and the only true down states are P1-08b and P1-23.
  - Fix:
    - one cause-neutral down state (`shell.unreachable.*` plus `shell.offline.body` and `.retry`);
    - drop the offline title, the offline "still" key and the offline/unreachable split in §1;
    - re-point P1-05 and P1-08 to the unreachable state, or delete them;
    - P1-20's announcement log covers the single path.
- **RA-131 · P1 · CMP-010 M1, charter P1-L B and §6 Strip, §12.**
  - Spec §2 says the strip "Shows on every main tab". P1-21 is captured only on a tab.
  - The charter's state matrix and evidence require the strip at the bottom of pushed and modal screens, hidden only on `showsNowPlaying`, plus "the strip on a tab and on a pushed screen".
  - Fix: §2 strip rule "every main-group screen unless the route sets `showsNowPlaying`". Add P1-21b (pushed screen, Base, plus a modal with `useChromeRects().strip` clearance) and P1-21c (a `showsNowPlaying` route, strip absent).
- **RA-132 · P1 · RA-2, charter P1-K B, `TEARDOWN_DONE`, invariant 9.**
  - Spec §1 says BootFrame draws the end notice (P1-K A), and that the first route after an end is "the age step, or P11 if the attestation survived the end".
  - The charter's `TEARDOWN_DONE` sets `age:'unasked'`, and "every end clears the attestation, so the age route is always first after an end". My RA-2 pin is "every end reason clears the record (uid and age result)".
  - So the spec describes a reachable sign-in-with-notice state that the machine forbids, and puts the notice where the charter does not.
  - Fix: the notice is drawn by the age route from `route.notice` (P1-K B). Delete the "or P11" clause. P1-12 stays an alias of the age capture.
- **RA-133 · P1 · QA-174(p), RA-117 (S1 zombie session), RA-21.**
  - The spec's "Owed at the cutover" list omits two items:
    - the server-side family revoke mid-session, with logcat showing one teardown and the health lane stopped (brief, evidence plan);
    - "Don't keep activities" (charter §12).
  - The G11P list omits "a real network loss" and "the Google chooser after an involuntary end" (charter §12). The chooser item is in P11's list, so cross-reference it.
  - RA-117 has no real-behaviour proof without the revoke capture.
  - Fix: add the three items to §10 with IDs (for example P1-C1..C3) and list them in gates.json.
- **RA-134 · P1 · charter P1-I B, §12 "(Y) the age states and the blocked state".**
  - Spec §1 maps `age` to "P11·AGE (P11's slice)". The P1 charter (line 301: P1's own `age/` directory) and the P11 charter ("Scope change. The age step moved to P1") put it in P1.
  - The age capture IDs (P11-A0..A9, B0, B1) live in a pack whose charter no longer owns the age step. P1's charter requires them, but P1's spec has none.
  - Each page's G11e will judge the other page's captures, or neither will.
  - Fix: move §A of the P11 spec into P1's pack (P1-AGE-*), or have both specs state the alias explicitly with the judging gate named. The ruling belongs to the architect.
- **RA-135 · P2 · QA-121, RA-24.**
  - `rootError` and `pageError.pushed` have no capture ID. P1-11 is modal only.
  - The spec does not state "no `Error.message` rendered or logged" (charter §6 Errors).
  - Fix: add P1-11b (pushed, Base) and P1-27 (rootError: the splash hides first, then ErrorState). Add the no-message rule to §3.
- **RA-136 · P2 · charter §6 Connection.**
  - No spec state covers "Try again inside the hold goes to retry failed with no request", or "storm cap: down, plus one /me probe" (the brief's deleted-account stress case).
  - `retryFailed` has only a log (P1-20) and no visual capture.
  - Fix: add both states to §3, and add P1-28 (retryFailed at `-D2`, the longest "still" string).
- **RA-137 · P2 · QA-019/QA-165 (RA-1), charter §6 Boot.**
  - The §1 session-facts table has no row for "/me id ≠ stored uid", which goes the dead path to `boot.ending` and then `age` with the `sessionEnded` notice.
  - There is no state for the "one-time v1-record hold".
  - Fix: add both rows. They need no capture, because the logic is pinned by the brief's prodBootstrap cases.
- **RA-138 · P2 · QA-170(p).**
  - The `link` state (`shell.link.notConnected` InlineNotice on main) has no capture.
  - The cutover list omits "a link held through the age route for the same uid" (charter §12).
  - Fix: add P1-29 (Base), and add the held-through-age link to the cutover list.
- **RA-139 · P2 · QA-028, QA-013.**
  - P1-13 (narrow320) does not name the down banner with Try again. The brief requires "banner and Retry fit".
  - P1-24 (boot.ending) has no `-D2`.
  - Fix: P1-13 at 320 dp with the unreachable banner shown. Add `-D2` to P1-24.

All other P1 matrix rows map to a spec state and a capture, or to a named jest pin: boot, empty, stale TTL, flap, reduced motion and battery saver (★), RTL (§0 refusal rule), large screen (P1-14), process death, back (P1-26), monogram (P1-18), regulated slots (§7 O1) and no remote avatar (§2).

## P11 · Sign-in (and the age screens the spec still holds)

- **RA-140 · P1 · QA-173 invariant 10, RA-4, RA-127, charter P1-J A, O-2.**
  - Spec §A says "a pass → … AgePort keeps a yes-or-no result and today's date on the device" and "a pass: one AgePort write". It also routes "no session and no device attestation → `age`", which makes the pass survive process death, and "logout clears the attestation", which covers logout only.
  - The charter says: the attestation is in memory until `SIGNED_IN`, then inside the one session record; "A pass makes the same zeros until SIGNED_IN"; nothing is recorded while `AGE_ATTESTATION_RECORDING` is off; and every end clears it.
  - As specified, the next person on a shared phone inherits a pass (RA-4), and the M14 data-safety claim changes.
  - Fix:
    - a pass sets `age:'passed'` in process memory with 0 KV writes, 0 Keychain writes and 0 requests;
    - process death asks again;
    - every end reason clears it.
  - Pin: shadow.ageNoTrace (pass and block cases, remount, isolateModules).
- **RA-141 · P1 · RA-120, QA-175(p).**
  - S.2 has no state for "success whose response lacks, or differs in, the terms echo", which should install nothing and show `signIn.error.server`.
  - The Data note defers transport to a new "FY-5", although the charter has already chosen P11-E A.
  - Fix: add the state and drop FY-5 in favour of P11-E A. See the RA-120 status below.
- **RA-142 · P2 · RA-32, charter §2 C7.** S.2 busy is "Bounded at 20 s", but the charter says "The 11-24 delta of a 20 s exchange timer is withdrawn: 15 s is built". Fix: 15 s in S.2 and in P11-08c's fake clock.
- **RA-143 · P2 · charter §3 "Reason notice: none".** States `idle.reason`, P11-02 and P11-02b describe a state that cannot be reached (RA-132). Fix: delete them, or keep them only if P1-K A is ruled.
- **RA-144 · P2 · RA-22, QA-017, RA-127.**
  - There is no state for a malformed 200 (no token, no refresh, or an id that is not 24 hex).
  - There is no jest or capture item for process death in the chooser (should land on the age step, unasked).
  - For the age step there is no remount case ("block, change font_scale, still blocked; `am force-stop` → asked again").
  - Fix: add all three to S.2, §A and the jest and cutover lists.
- **RA-145 · P2 · QA id collision.** P11 charter §10 pins the unticked-box jest as "QA-174, proposed". QA-174(p) is P1's refresh-dead-mid-session state, and the terms gate is QA-176(p) in my brief. Fix: QA-176.

## P12 · Splash, mark, icon

- **RA-146 · P2 · brief width/large row.** P12-01 and P12-02 run at API 28, 30, 34 and 36 but not at 320 dp or at 600 dp or more. Fix: add `@320` and `@600` frames of P12-01 and P12-02, with the mark at 128 ± 1 dp centred.
- **RA-147 · P2 · QA-169(p), RA-25 stress.** P12-10 covers a font-scale change only. Fix: add a locale change from en to he while backgrounded, then resume, with no RNBootSplashView and the direction applied.
- **RA-148 · P2 · RA-29 (my own brief's pin).**
  - The spec retires the density PNGs for one VectorDrawable, with `drawable/` and `drawable-notnight/` or `@color` fills per qualifier. That is sound.
  - My proposed shadow.bootsplashResources RA-29 case still demands PNGs at 5 densities.
  - Fix, for the developer adapting the test: assert one vector per qualifier (or one vector whose `@color` fills both qualifiers define), and no `drawable-<dpi>/bootsplash_logo.png` left that would beat it. The deletion needs J14 evidence.
- **RA-149 · P2 · spec §4.** "The first routed screen is P11·AGE, P11, P10 or main" omits `connect`. Fix: list every route the boot machine can produce on a cold start.
- Carried, not a spec defect: RA-25's native half (`configChanges` at `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:65`) has no owner in this charter or spec. The architect names one.

The remaining P12 matrix rows map:

| Matrix row | Spec state or capture |
|---|---|
| night yes/no | P12-01, P12-02 |
| recreation | P12-10 |
| hide fallbacks | §4 and §5, jest |
| still tier | P12-07 `-LM` |
| 200% and RTL | P12-06 |
| themed icon | P12-04 |
| 16 KB pages | P12-09 |
| cold start | G11P |

## P10 · Onboarding

- **RA-150 · P1 · RA-129, QA-072.**
  - Spec §2 field tier says "fallback (no CTA start in fallback unless F1's JS ledger lands)". P10-F captures the field in fallback with no CTA requirement, and the RA-129 page pin is missing.
  - At D the F1 JS ledger is already in the shared FieldView: `mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx:27-30` and `:263-282`, with component tests at `mobile/KokonadaHealth/src/design/v2/field/__tests__/FieldView.test.tsx:875-970`. I did not run them.
  - Fix:
    - §2 reads "the CTA starts in fallback (F1)";
    - add P10-F2 (forced fallback: one tap shows Continue; Begin completes; Base);
    - add the brief's page test 10 to the spec's jest list.
- **RA-151 · P2 · RA-41, charter §3 and §11.**
  - The charter says "FieldView itself has no `active` input yet" and "needs hero B 5b".
  - At D, `active` exists: `FieldView.tsx:102-106` and `:121`, and it gates frames at `:258`.
  - Fix: the charter restates the fact at D. The motion-fake tests (blur, background, still → 0 callbacks) bind to the real `active` prop.
- **RA-152 · P1 · 13635c2 dependency.**
  - The spec relies on parts of 13635c2 that are absent at D:
    - §3 bead exit "`EXIT_MIN_MS`, 13635c2" (no match under `mobile/KokonadaHealth/src`; `beadTimeline.ts` has no late-exit rule);
    - §5 order "structural at 13635c2" (`mobile/KokonadaHealth/src/design/v2/components/Plate/readingOrder.ts` does not exist at D);
    - the "late exit under a loaded JS thread" filmstrip, and the brief's "slow: JS loaded" row.
  - The charter lists `readingOrder.ts` as planned, but neither document makes the merge a precondition.
  - Fix: the charter names 13635c2, or its successor on main, as a merge precondition before P10's G7. Until then those states have no source.
- **RA-153 · P2 · RA-128.** Spec §1 Back does not say that back closes the open EmotionListSheet before stepping back. Fix: add it. Pin: the brief's RA-128 page test.

The remaining P10 matrix rows map:

| Matrix row | Spec state or capture |
|---|---|
| entry | filmstrip |
| empty and partial | S1, S1b, S2, plus the place/replace/remove filmstrip |
| list | P10-L, P10-L2 |
| KV failure | §2 Failures, jest |
| consent slot inert | §1 ruling 58, P10-K |
| per-uid flag | "Reached only" |
| offline | never emitted |
| reduced motion, battery saver, 200% | ★, P10-D2 |
| RTL | P10-R, G11P |
| 320 and large | P10-N, P10-W |
| back | §1 |
| AI line single key | RA-126, §1 |
| dumps with the field paused | RA-43 |

## RA-120, RA-123, RA-129: are they absorbed

- **RA-120 (the age result and terms on the account) · PARTIAL, stays OPEN and NOT VERIFIED.**
  - Absorbed by the P11 charter:
    - §2 C7 passes `ageAttestation` and `termsVersion`;
    - LG-B1-1 has `handleSso` record `ageAttestation{over16,at}` and `termsAcceptance{version,at}`, stamped by the server at creation and at each sign-in;
    - P11-E A keeps both atomic with the account.
  - Not absorbed:
    - The server does not echo the stored terms version, and the client does not refuse to install without that echo. The charter's "a null or a mismatch records nothing" is the silent drop RA-120 names.
    - "Required for new accounts at the cutover" lives only in a fork's failure-mode cell, not as a requirement or test.
    - The G7 backend contract test (persists the version, a server timestamp and the age result; rejects a mobile-v2 request without them) is not in charter §10.
    - The spec contradicts the device-side half (RA-140) and still carries FY-5 (RA-141).
  - Under O-2 and O-6 (owner (c)), B1 records nothing.
  - Carried observation: the P11 charter §9 notes that `/api/auth/signup` and `/login` create accounts that never pass the age step or the terms tick. BE-256 in TASKS.md covers those routes for a policy reason, not for this bypass, so it needs an amendment or a new row.
- **RA-123 (P11's terms gate) · ABSORBED.**
  - Charter §3, §4 (unticked, ticked, untick), §8 (no pre-ticked box, no Google start without the tick) and §10 (jest: an unticked box makes 0 requests and 0 Google calls).
  - Spec S.1 item 3, S.2 `idle.ticked`, P11-01, P11-01b, P11-15, the X a11y rule (checkbox role and checked state), and the jest item "press ignored while unticked, including during a held hide".
  - Residuals:
    - The tick is cleared on unmount. My brief said it survives a remount; clearing is stricter and fails toward asking again, so I accept it.
    - The version echo is carried under RA-120.
    - The QA id collision (RA-145).
- **RA-129 (P10 needs 13635c2) · the code half is present at D, the documents have not absorbed it.**
  - Fallback starts are in `FieldView.tsx:27-30`, which corrects my brief's "not at Y" for this half. The spec and charter still state the opposite (RA-150, RA-151).
  - The page pin is still owed.
  - The rest of 13635c2 (late exit, `readingOrder.ts`) is not at D, so P10 still needs it for those states (RA-152).

## Fork positions

- **P1-I · B, P1 owns `age` and `ageBlocked`.** One machine, one pack: the totality test, the captures and G9 judge one slice. Non-legal, so it is an orchestrator DEC.
- **P1-J · A, memory until `SIGNED_IN`, then the one record, cleared at every end.** It is the only option that holds invariant 10 and RA-4 and cannot be half-written. Privacy and consent, so it goes to the owner for confirmation of ruling 2.
- **P1-K · B, the age route draws the notice.** It removes an unreachable state (RA-132, RA-143). Non-legal.
- **P1-L · B, every main-group screen.** CMP-010 holds, and the composition-root test pins it. Non-legal; A is a compliance HALT.
- **P1-N · A, one cause-neutral down copy.** It is always true, with no native risk (RA-18, RA-130). Non-legal.
- **P1-A B′, P1-B B′, P1-E C, P1-F B′, P1-C A, P1-D B.** As my brief: each is pinned by a named RED test. Non-legal.
- **X1-B, the lab path for page scenes.** Support it, conditional on the static test that no `lab/` exists under `src/pages/` and on OPS-506's planted-import release check. Non-legal.
- **FY-1 · A, the Well hides the button until ticked.** No disabled state, and the jest gate pins 0 requests either way. Non-legal; the compliance-auditor confirms Google's rules.
- **FY-2 · three invalid lines.** Each maps to one `ageGate` result, which shadow.ageGate checks. Non-legal.
- **FY-5 / P11-E · A, in the exchange body, plus the echo-and-refuse rule.** It is atomic, and the client can tell when the server dropped a field. T4, owner (c).
- **P11-H · A.** Same reason as FY-1. The placement is non-legal; the ruling behind it is the owner's.
- **O-1, O-2, O-6.** The owner's (privacy). No position on the values; the code must read each from one constant and never presume it (T9).
- **P10-A · A, the per-uid device flag.** No backend, and RA-38 is pinned. Non-legal.
- **P10-E · A, the held AI slot.** RA-126 needs one key with no state input. The legal text is the owner's; the slot mechanism is non-legal.

## Verdicts

G4-cosign P1: REVISE @ 279aeee337f27ec994c0ab27ada417a7148289bc (RA-130, RA-131, RA-132, RA-133, RA-134; P2s RA-135..139)
G4-cosign P12: SIGN @ 279aeee337f27ec994c0ab27ada417a7148289bc (P2s RA-146..149 carried to G11e; the RA-25 native-half owner to be named)
G4-cosign P11: REVISE @ 279aeee337f27ec994c0ab27ada417a7148289bc (RA-140, RA-141; RA-120 stays OPEN; P2s RA-142..145)
G4-cosign P10: REVISE @ 279aeee337f27ec994c0ab27ada417a7148289bc (RA-150, RA-152; P2s RA-151, RA-153)

STABILITY: Documents only, read at D; no suite was run. FieldView's F1 fallback starts and its F5 `active` gate are in the tree at D (`mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx:27-33`, `:102-121`, `:258-282`), with component tests at `FieldView.test.tsx:875-970`, not run by me. Nothing B1-page-level is pinned yet. Accepted: the terms tick is cleared on unmount (RA-123 residual), recorded here.
