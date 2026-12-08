G4 co-sign, resilience-auditor, B1 PK round 2 wave 2 (delta) @ 1f483b367914756974e4e412c53fe9703a2de6ac · 2026-11-26 UTC

**P1 and P11 are REVISE on one finding, RA-166 (DEC-194 item 91). P12 and P10 are SIGN.** Every RA-130 to RA-153 is closed in the round-2 specs.

EVIDENCE: backend and mobile suites not handed (planning gate, no B1 code exists) · CI: not applicable · NOT EXERCISED: every B1 hop. Everything below comes from reading the four `spec.md` files, the resilience section of each `brief.md`, `docs/design-v2/decisions/DEC-194.md` items 89–93 and `docs/design-v2/decisions/DEC-196.md` at K4. I did not read `gates.json` (the record is not an input), so every "listed in gates.json" claim in the specs is NOT VERIFIED.

## 1. Findings

### RA-166 · S1 (P1) · INTRODUCED by the late ruling · P1 and P11 · fails both lines

Item 91 says any settle of the Google step other than a successful sign-in (a cancel or an error) resets the age state. The specs at K4 draw the opposite.

Where the specs contradict it:
- `docs/design-v2/pages/B1/P1/spec.md:56`: a background exit is "deferred until it settles", with no reset on a non-success settle.
- `P1/spec.md:509`: P1-X4 expects "pass, the Google chooser, cancel: still sign-in".
- `P1/spec.md:481`: the jest line "deferred while `signInPending`, then applied at the outcome".
- `docs/design-v2/pages/B1/P11/spec.md:66`: "cancelled, inProgress → back to idle silently".
- `P11/spec.md:38`: the tick "survives a cancelled or failed attempt within the mount".
- `P11/spec.md:76` and `:212`: P11-17 expects "settling as cancel after the return to the foreground: still sign-in".
- `docs/design-v2/pages/B1/P1/charter.md:394` and invariant 16 (`:427`): the exit applies only "if the app is still in the background then".
- My own proposed test asserts the old rule: `shadow.ageNoTrace`, first "invariant 16" case, in `P1/brief.md` (resilience section).

It blocks part of a lab-only build. The boot reducer's `SIGN_IN_PENDING(off)` transition, the sign-in adapter and P11's cancelled row are B1 code built test-first, and the tests as written would pin the behaviour the owner ruled out. It does not stop drawing any lab frame.

Holes the ruling opens that no spec state covers:
1. **The step boundary is not written.** The spec uses "the Google step" for the SDK step only (`P11/spec.md:65`: the exchange deadline "starts after the Google step"), but `SIGN_IN_PENDING` runs to the port's outcome, exchange included.
   - Narrow reading: only a cancel or an error of the SDK step resets. Every exchange error stays on sign-in as drawn.
   - Wide reading: every non-success outcome of the port resets. Then error.network, .server, .rejected, .noEmail, .termsOutdated, .attestationRequired, .echoMismatch, .malformed and both wait states are never seen on sign-in, and the F-WAIT B hold loses its page.
   - The narrow reading closes the gap the owner's question describes (a second person cancels and keeps the pass). Whether the wide one is meant is a question on an owner ruling. I do not rule it.
2. **A Google-step error has no reachable surface under either reading.** error.playServices and error.generic (DEVELOPER_ERROR) reset to `age`, and `P1/spec.md:210` says a return "draws nothing new". The person loops age → tick → Google → age with no explanation. P11-05 and half of P11-08b capture a state that cannot occur.
3. **IN_PROGRESS is not a settle of the step.** A double tap returns it while the first step is in flight. A reducer that resets on "any non-success" would discard a live sign-in. No spec row says so.
4. **The reset must not depend on a background being observed.** `P11/spec.md:244` carries an open Credential Manager decision. A bottom-sheet chooser may never report the app in the background, so a rule built as "apply the deferred exit" would keep the pass after a cancel on those devices.
5. **Order on success (RA-163, now load-bearing).** With every non-success `off` resetting, `SIGNED_IN` must run before `off`, or every sign-in is discarded.
6. **The latch.** An exit that is applied while pending (back during the exchange) must clear `signInPending` and the port's single-flight latch. Otherwise a step that never settles defers every later background exit for the life of the process and leaves the button inert.

Fix. With these edits in the specs and the boundary ruled, the lines turn to SIGN; nothing else holds them.
- `P1/spec.md` §1 fact row and `P1/charter.md` §4 and invariant 16:
  - a cancel or an error of the Google step dispatches the reset unconditionally, whether or not a background was seen;
  - IN_PROGRESS dispatches nothing;
  - on success `SIGNED_IN` precedes `SIGN_IN_PENDING(off)`;
  - an applied exit clears the latch.
- `P11/spec.md` S.2:
  - "cancelled" becomes "the pass is reset; P1's age route, unasked";
  - "inProgress" stays silent with no reset, in its own row;
  - each error row states where the person lands under the ruled boundary;
  - S.1 item 4 drops "survives a cancelled or failed attempt" for the kinds that reset.
- A new state for hole 2. One option: `route.notice` gains a sign-in-failed kind that the age page draws in its existing InlineNotice slot (the P1-K B mechanism), cleared by the next exit. The architect and the designer specify it. It needs a key, a capture (P1-A16, Base + `-D2`) and a jest case.
- Captures:
  - P1-X4 flips to "cancel: age, asked again";
  - P11-17's third bullet becomes "cancel in the foreground: age" and "cancel in the background: age";
  - a fourth bullet, "IN_PROGRESS during a live step: still busy, the pass kept".
- Pin: `shadow.ageNoTrace` "invariant 16" cases re-cut through the adapter with the Google module's own mocks:
  - cancel in front → `unasked`;
  - error in front → `unasked`;
  - IN_PROGRESS → `passed`;
  - success in the background → signed in.
  A case that dispatches `SIGN_IN_PENDING` by hand proves the reducer only.

### RA-167 · S2 · INTRODUCED · P1 and P11 · row, does not fail a line alone

DEC-196 rules F-EXIT A on two conditions, RA-162 and RA-163. Neither id appears in any spec or charter at K4 (searched).
- No S.2 state for "the Play services dialog inside the pending window".
- No S.2 state for "the exchange succeeds while the app is in the background → signed in".
- P11-17 has no success-in-background strip.
- `P11/spec.md:225-229` lists `shadow.signInAttestation` without its "B1-RA-162" and "B1-RA-163" cases.
- The P1 cutover list stops at P1-X6.

Fix:
- Add the two states.
- Add a P11-17 bullet: the fake step succeeds in the background → the route leaves for onboarding, never age.
- Add the two jest cases to the list.
- Add P1-X7: Home during the exchange, then success → signed in.
- Under item 91 the Play services dialog dismissed is an error settle, so my stress case "still sign-in with the tick" becomes "age". It joins RA-166's hole 2.

Held at G7.

### RA-168 · S2 for B1, a blocker at the cutover (S1 there) · INTRODUCED by item 92 · P1 · row, does not stop a lab-only build

The launch notice that the policy changed has no state in `P1/spec.md` §3, no copy key, no capture and no jest pin. Undefined today:
- the route that returns the policy version (a wire contract, T8), and whether it is read before sign-in;
- what it is compared with: the bundled document's version, or a last-acknowledged device key (a new key for the REG-206 list in §7);
- the comparison rule: unequal or greater, and a server rollback;
- a null, missing or malformed version;
- the server unreachable: no notice, and never a held route or a held splash hide (P12 §4);
- a first install: no notice;
- the slot and precedence against the down banner, the readings notice, the link notice and the age page's end notice;
- dismissal, and whether it shows again at the next launch;
- the address as selectable text (items 88 and 89), never a link that puts a pre-sign-in root in the background (item 81);
- the copy is legal copy (T11, owner (c)), so the route stays behind the RA-121 gate.

Fix:
- one state `policyChanged` in §3, with those rules;
- one R key;
- captures P1-30 ★ and P1-30b (with the down banner: the banner wins);
- a jest table: equal, newer, older, null, garbage, unreachable, first install, dismissed.

### RA-169 · S2 · INTRODUCED by item 93 · P11 · row, does not stop a lab-only build (recording is off until M4)

`termsAcceptance` now records the language read. `P11/spec.md:73` (error.echoMismatch) and `:80` still carry "terms version" alone. This extends RA-141.

Fix:
- With recording on, the body carries the terms language. It is the catalog language the sign-in page rendered, never the device setting, as the age consent does.
- The echo-and-refuse rule covers it.
- P11-08f adds a wrong-language echo.
- `shadow.signInAttestation` and `backend/tests/shadow.ssoAttestation.test.js` gain the field in both switch directions.
- The server refuses an unknown language before any write (RA-156 order).
- `shadow.termsVersionParity` asserts that a bundled terms document exists for every language the client can send.

### RA-170 · S2 · INTRODUCED (F-WAIT B) · P11 · row

The scope of the rate-limit hold is not stated. `P11/spec.md:69` and `P11/charter.md:66` say only that the Well holds the hint "while the wait runs on a monotonic clock". If the hold lives in page state, a back exit, a new pass and a return inside the wait remount sign-in with the Google button live, and the chooser is certain to meet a 429. Under RA-166's wide reading that path is taken every time.

Fix:
- The hold lives in the port module (`mobile/KokonadaHealth/src/net/serverWait.ts`) and survives the page's unmount within the process.
- A new state "wait on return", plus a P11-08h strip: wait → back → pass → sign-in shows the wait hint, 0 Google calls.
- Boundary pins added to the wait table:
  - Retry-After 0 and a negative value;
  - a value above 900;
  - an HTTP-date form;
  - the wall clock moved 2 h during the hold.

### RA-171 · S2 · INTRODUCED · P10 · row

`docs/design-v2/pages/B1/P10/spec.md:61` gives the consent place's lab mode as "a dial, default off". Neither it nor `P10/charter.md:70-74` says where the mode comes from. The spec's jest list (`:228-235`) omits `shadow.reservedPlace`. My brief's pin requires a provider the lab root mounts, never `__DEV__`; otherwise a debug app build draws the outlines in navigation.

Fix: state the source in §1 and add `shadow.reservedPlace` (run without the lab provider) to the jest list.

### RA-172 · S3 · hygiene · rows

- `docs/design-v2/pages/B1/P12/spec.md:55` still says RA-25's native half "needs an owner". P1 charter §2 Native names LA. Strike the line.
- `P1/spec.md:450` sends the `am force-stop` case to "the cutover's runs", but P1-X1 to P1-X6 hold no such run. Add the expected outcome (age, unasked) to the "`am kill` and a relaunch from Recents" item.
- P1-R3 shows the reader over `main` but not while the connection is down. Add one frame with no banner (B.2 "Never: the banner").
- The P11 spec's jest list names no case for DEVELOPER_ERROR's own log code (matrix row QA-171).

## 2. State coverage, delta rows only

- **P1 shell.** Every row maps.
  - New reader row → B.3 states and P1-R1 to P1-R11; the terms variant → P11-16.
  - Exit states → `P1/spec.md` §1, A.4, P1-A14, P1-X1 to P1-X6.
  - Unmapped: item 92's state (RA-168); the reader with the connection down (RA-172).
- **P1 age.** Every row maps to P1-A0 to P1-A15 or a named jest pin. The deferral row is wrong against item 91 (RA-166) and lacks RA-163's success case (RA-167).
- **P11.** Every row maps to an S.2 state and a capture or jest pin, except:
  - the RA-162 and RA-163 rows (RA-167);
  - the cancelled row and the error rows against item 91 (RA-166);
  - the echo's language (RA-169).
  The new refusals map to error.termsOutdated and error.attestationRequired, P11-08g and `shadow.authRefusalCodes`. The wait maps to P11-07, P11-08d and P11-08h.
- **P12.** Every row maps: P12-01 and P12-02 ⊕ with `@320` and `@600`, P12-03, P12-04, P12-06, P12-07, P12-09, P12-10, P12-11, and jest for the hide fallbacks and the marker.
- **P10.** Every row maps: S1 to S3, P10-F, P10-F2, P10-K, P10-K2, P10-L to P10-L3, P10-D2, P10-N, P10-W, P10-A, and the ⟐ states behind the 13635c2 precondition. The gap is RA-171.

## 3. Status of RA-130 to RA-153, checked in the round-2 specs

| RA | Status | Where |
|---|---|---|
| RA-130 | CLOSED | P1 spec §1, §3 `down`, §7 "Removed", P1-05, P1-08 |
| RA-131 | CLOSED | P1 spec §2 strip slot; P1-21b, P1-21c, P1-21d; the composition-root jest |
| RA-132 | CLOSED | P1 spec §1 (P1-K B; BootFrame is ground only) |
| RA-133 | CLOSED | P1-C1, P1-C2, P1-C3; the chooser cross-reference. The gates.json listing is NOT VERIFIED |
| RA-134 | CLOSED | P1 spec §A and P1-A*; P11 spec header |
| RA-135 | CLOSED | P1-11b, P1-27; the no-message rule in §3 |
| RA-136 | CLOSED | retry.insideHold, stormCap, P1-20, P1-28 |
| RA-137 | CLOSED | P1 spec §1 boot row and the /me-id fact row |
| RA-138 | CLOSED | P1-29; the cutover list |
| RA-139 | CLOSED | P1-13, P1-24 `-D2` |
| RA-140 | CLOSED | P1 spec §A "When it shows"; the QA-173 jest |
| RA-141 | CLOSED, then CHANGED by item 93 | error.echoMismatch, P11-08f, FY-5 withdrawn; the language is RA-169 |
| RA-142 | CLOSED | S.2 busy (15 s), P11-08c |
| RA-143 | CLOSED | `idle.reason` removed; P11-02 and P11-02b retired |
| RA-144 | CLOSED | error.malformed and P11-08e; chooserProcessDeath (jest); P1-A13 |
| RA-145 | CLOSED | QA-176 in the P11 jest list |
| RA-146 | CLOSED | P12 §5; P12-01 and P12-02 `@320`, `@600` |
| RA-147 | CLOSED | P12-11 |
| RA-148 | CLOSED | P12 §2 |
| RA-149 | CLOSED | P12 §4 (age, onboarding, connect, main); the stale owner line is RA-172 |
| RA-150 | CLOSED | P10 §1 CommitCTA, §2, P10-F2, jest test 10 |
| RA-151 | CLOSED | P10 §1 Field (the real `active` prop) |
| RA-152 | CLOSED | P10 precondition and the ⟐ marks |
| RA-153 | CLOSED | P10 §1 Back, P10-L3, jest |

Round-2 findings touched by this delta:
- RA-162 and RA-163 are STILL OPEN in the specs (RA-167).
- RA-160 is CLOSED by DEC-196 F-WAIT B, with RA-170 as its gap.
- RA-127 stands as CHANGED (P1 spec A.4).

## 4. Which findings fail a line

Only RA-166 fails a line. RA-167 to RA-172 are rows. RA-168 must be closed before P1 enters navigation.

G4-cosign P1: REVISE @ 1f483b367914756974e4e412c53fe9703a2de6ac (RA-166; rows RA-167, RA-168, RA-172)
G4-cosign P12: SIGN @ 1f483b367914756974e4e412c53fe9703a2de6ac (row RA-172)
G4-cosign P11: REVISE @ 1f483b367914756974e4e412c53fe9703a2de6ac (RA-166; rows RA-167, RA-169, RA-170, RA-172)
G4-cosign P10: SIGN @ 1f483b367914756974e4e412c53fe9703a2de6ac (row RA-171)

STABILITY: Documents only, read at K4; nothing ran, so every pin and capture named here is NOT VERIFIED until it runs. Round 1's twenty-four co-sign findings are closed in the specs. The exit states, the reader and the new refusals each have a spec state and a capture ID. Open and unpinned: the item-91 rule and its consequences (RA-166). Nothing is accepted in this round.
