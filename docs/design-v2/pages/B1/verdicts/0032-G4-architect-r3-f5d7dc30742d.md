## B1 PK round 3 (targeted), wave 2: G4 co-sign on feasibility (architect), P1 and P11

N4 = `f5d7dc30742d3819cb5cbc73bdbfa7321f48e460`. This is a delta review: I read each `spec.md` (R3) against its `charter.md` (R3) at N4, only where my round-2 verdict (0023) left something open or round 3 changed the text. I judged both against DEC-194 items 91–101, DEC-196 and DEC-197.

**Verdict:** both lines SIGN. No finding stops a lab-only build, so none fails a line.
- **RA-173 is right**, and the build notes below replace the charter's foreground test. The designer folds them into both specs before P1-A16 and P11-17 are captured; the G7 tests of `bootMachine.ts` and `signInAdapter.ts` are written from them.
- **The designer's two requests are granted**, with the conditions in build notes D and E.
- **No owner question arises.** The notes apply items 94, 95, 99 and 101 as recorded.

### Ground truth checked
- **The branch head is N4.** I read it from the ref file of `design/v2-b1`. I have no shell, so I did not check that the worktree is clean.
- **The chooser's result is produced in the activity-result callback** (`mobile/KokonadaHealth/node_modules/@react-native-google-signin/google-signin/android/src/main/java/com/reactnativegooglesignin/RNGoogleSigninModule.java:216-222`). This is the installed package in the main checkout, which is not a tracked file.
- **The Play services check rejects in the same call that shows its dialog** (same file, `:108-113`). It never waits for the dialog to be dismissed.
- **React Native reports `background` on host pause and `active` on host resume** (`mobile/KokonadaHealth/node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/modules/appstate/AppStateModule.kt:41-49`).
- **Inference, not run on a device:** Android delivers an activity result immediately before the resume. So JS is queued the settle first and `active` second, and a chooser result cannot reach JS while the person is really away.
- **Not at N4:**
  - any `InlineNotice` under `mobile/KokonadaHealth/src/design/v2/components/`;
  - `hintAccessibilityLabel` in `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`;
  - a lab direction argument: `mobile/KokonadaHealth/android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt:36-37` still forces RTL.
- **Recorded at N4:** DEC-194 items 99–101 and DEC-197. The "still to record" bullet of P1 charter §0.8 for F-95E, F-96K, F-97P, F-ABANDON and F-93 is satisfied.

## 1. Findings

### P1
1. **G4R3-P1-1 · P1 · RA-173: the foreground test cannot be built.**
   - Where: spec §1 (the two settle rows), §A ("Settled in the foreground / in the background"), §A.4 (the exception line), P1-A16's last film, and the jest lines "settles in the background: no line" and "exchange failure while still in the background".
   - They mirror charter §4 and invariant 20, which read the lifecycle state at the instant of the settle. Under F-EXIT A, JS has no signal that separates "the chooser is on top" from "the person went Home".
   - Fix: build notes A and B. Does not block the lab build, because the lab's fake ports can drive either order.
2. **G4R3-P1-2 · P2 · the Play services dialog is modelled at the wrong moment.**
   - Where: spec §1 ("its dialog dismissed included") and charter §2's table row.
   - The reset and the line arrive when the dialog is shown, under Google's dialog.
   - Fix: build note C.
3. **G4R3-P1-3 · P2 · spec §3.1 uses `PRIVACY_POLICY_HINT`; charter §8's Bound line says it is unused on v2.**
   - Fix: granted, build note D.
4. **G4R3-P1-4 · P2 · the two-action InlineNotice.**
   - Feasible. The component is not built at N4, so the prop is part of its first API and not a later change.
   - Fix: build note E.
5. **G4R3-P1-5 · P2 · "tab roots only" is narrower than charter §5 ("the notice slot on `main`").**
   - Feasible and inside item 100.
   - Fix: build note F puts the surface rule in the slot arbiter, not in `policyNotice.ts`.
6. **G4R3-P1-6 · P3 · spec §3.1 "Dismiss: writes the key, then the notice leaves".**
   - Charter C10 hides at once and tolerates a failed write.
   - Fix: build note F, last bullet.
7. **G4R3-P1-7 · P3 · RA-174 and RA-175**, both against my charter.
   - Fix: build note G.

### P11
1. **G4R3-P11-1 · P1 · RA-173 on this page.**
   - Where: S.2 `google.notCompleted` ("with P1's line when settled in the foreground") and P11-17's fifth film ("the plain question, no line").
   - Fix: build note A; the film's expected frame becomes P1-A16. Does not block the lab build.
2. **G4R3-P11-2 · P2 · S.2 `pending.playServicesDialog` cannot exist as written.**
   - The row says the page "stays busy beneath it" and "Resolved, the step goes on to the chooser".
   - The check has already rejected when the dialog appears, so the frame under Google's dialog is P1's age page with the line.
   - Fix: build note C. The row becomes "the check fails and its dialog is shown: the Google-stage row". P11-17's sixth film and the G11P line say "shown", not "dismissed".
3. **G4R3-P11-3 · P2 · C7 needs one more signal.**
   - The adapter must tell the shell when the Google step returned an account.
   - Fix: build note B. Charter C7 already keeps `exchangeGoogle` free of side effects, so the adapter composes the two stages and no page changes.

## 2. Status of my round-2 findings (0023)

| Finding | Status |
|---|---|
| P1-R2-1 item 91 against the exit row and P1-X4 | CLOSED (P1-X4 flipped; §1 rows). Its foreground wording is CHANGED by G4R3-P1-1 |
| P1-R2-2 item 92 has no state or capture | CLOSED (§3 `policyNotice.*`, §3.1, P1-30, P1-30b, P1-30c, P1-X11) |
| P1-R2-3 the reader reads the documents directly | CLOSED (B.2, the injected resolver) |
| P1-R2-4 a reset from `age` to `age` under the reader | CLOSED (`ageEpoch`; reader.reset; P1-R13) |
| P1-R2-5 an address inside the document | CLOSED (the address is a prop; "No address field") |
| P1-R2-6 the three reader keys | CLOSED (charter §8 and spec §7 agree) |
| P1-R2-7 `shell.ending` | CLOSED for feasibility ("One moment…"); G5 confirms the wording |
| P1-8 LTR lab captures (carried) | CHANGED, as in round 2: ruled; the lab PR is still owed before any G8d capture |
| P11-R2-1 item 91 against `cancelled` and the tick | CLOSED (S.1, `google.notCompleted`, P11-17, G11P). Its foreground wording is CHANGED by G4R3-P11-1 |
| P11-R2-2 `stage` on the outcome | CLOSED (charter C7; the `loginFlow.test.ts` line) |
| P11-R2-3 the wait hold in the adapter | CLOSED (`waitUntil()`, wait.onReturn, P11-08h, the remount pin) |
| P11-R2-4 RA-163 capture and pin | CLOSED (success.background; P11-17; "B1-RA-163") |
| P11-R2-5 the contact as selectable text | CLOSED (0 `openURL` calls in P11's closure) |
| P11-R2-6 the three wait keys | CLOSED (charter §6) |
| P11-R2-7 the Hebrew plural | CLOSED (fallback to `other`; the 1–15 table) |
| P11-R2-8 item 93 in the echo state and pins | CLOSED (`error.echoMismatch`; the pins; DEC-197 F-93) |
| P10-6 FY-4 (carried; touches every B1 G8) | CHANGED, as in round 2: still not at N4, owed before any B1 G8 |

## 3. Forks

### F-173: how the settle and the lifecycle combine (mechanism; mine)

| | A. Event-sourced: no read of "foreground now"; a stage-boundary event | B. Keep "foreground at the settle", and add a foreground fact | C. A native "left" signal (F-EXIT B) |
|---|---|---|---|
| Impact | The line shows after every Google-step reset. An exchange failure resets only for a background reported after the account was chosen and not followed by a return | The line is missing after an ordinary cancel whenever the settle reaches JS first, which is the expected order | Exact |
| Blast radius | `bootMachine.ts`, `signInAdapter.ts`, `shellAdapter.ts`; one new event; two charter bullets and invariant 20; spec lines in P1 and P11 | The same files, plus a fact that doubles the totality space | `MainActivity.kt` (J6), which DEC-196 ruled out |
| Tech debt | None | A rule that depends on an order the platform does not promise | A native event to keep in parity |
| Reversibility | Full: one reducer and one table | Full | Moderate |
| Failure modes | If a stray `background` lands after the boundary, an exchange failure asks again: the safe direction | Item 95 is unmet on its main path; item 94 is unmet on a fast failure | A missed signal keeps a pass: the unsafe direction |

**Recommendation: A, and it is the rule the developers build.**
- It is the only option that F-EXIT A can observe.
- Item 95 says the line shows "after such a reset", without a foreground condition, so A applies the ruling as written. The foreground condition was my own narrowing in R3.
- Item 101's behaviour is kept exactly.
- If the orchestrator reads item 95 otherwise, that reading is the owner's; I see no ground for it.

### F-HINT: the accessibility hint on the policy notice's link

| | A. Reuse the bound `PRIVACY_POLICY_HINT` here only | B. A new R key for this hint | C. No link row; the address as selectable text |
|---|---|---|---|
| Impact | "Opens in your browser" is true for this `openURL` | The same words under a second name | One tap fewer for the person |
| Blast radius | One charter line; a Hebrew twin on the held branch | A new key on the (c) list, both catalogs | Spec §3.1 and P1-30 |
| Failure modes | A later change makes the link open the reader and the hint false; pinned in note D | Two strings to keep equal | None |

**Recommendation: A.** It adds no legal text, and the string is locked and true. C stays the fallback if G5 objects.

## 4. Build notes for the developers

The charters are not re-issued in this round. These notes are the amendment of record, as round 2's were.

### A. RA-173, the line (amends P1 charter §3 "Sign-in-incomplete line", §4 `resetAge`, the `signInIncomplete` comment and invariant 20)
- `signInIncomplete` is set at **every** `off` with `resetAge`, whatever lifecycle reports came before it or come after it. Nothing reads "is the app in the foreground now".
- It is cleared exactly as chartered: a pass, a block, any applied `PRE_SIGNIN_EXIT`, `SIGNED_IN`, `TEARDOWN_DONE`.
- Invariant 20 becomes: true only on `age` with `unasked`, only after a settle with `resetAge`, and it never survives a pass, a block, an exit, a sign-in or a teardown.
- "A Google-step error that settles in the background: no line" is struck everywhere: charter §12, P1 spec §1, §A and P1-A16, P11 spec P11-17. The expected frame is P1-A16.
- A `resetAge` settle also drops any deferred background. The reset is already the exit's effect, and it must not fire twice or clear the line.

### B. RA-173, the exchange failure (amends P1 charter §4, the "Neither" bullet; P11 charter C7)
- **Store field.** The boot store keeps `deferredBackground: boolean`. Like `ageEpoch`, it is not a fact and never changes a route. The totality stays at 7776.
- **Set:** a lifecycle `background` while `signInPending` sets it, and applies nothing.
- **Cleared:**
  - by a lifecycle `active`;
  - by the new event `SIGN_IN_ACCOUNT_CHOSEN`;
  - by every `off`;
  - by any applied exit.
- **`SIGN_IN_ACCOUNT_CHOSEN`.** `signInAdapter.ts` dispatches it once per attempt, after the Google step returned a result with an idToken and before the exchange request is made. An abandoned attempt dispatches nothing.
- **At `off` with neither `signedIn` nor `resetAge`:** if `deferredBackground` is set, apply `PRE_SIGNIN_EXIT{cause:'background'}` with no line; otherwise keep the pass.
- **Why it is right:** an account can only be chosen by a person who is at the phone, so the chooser's own background is spent at that moment. Only a background after it, with no `active` after that, is "left during the exchange".
- **Item 101 is unchanged:** Home during the exchange and a return before the failure keeps the pass; a failure while away resets.
- **The reset never depends on a background being seen** (P11 charter §9, the Credential Manager note). The rule holds if the chooser reports none.
- **Tests.**
  - The adapter-driven cases of `shadow.ageNoTrace` in `docs/design-v2/pages/B1/P1/brief.md` pass in both delivery orders as written.
  - The hand-dispatched reducer property changes its model in three places: `fg` clears `deferred`; a new `chosen` event clears it; `offKeep` resets if and only if `deferred`.
  - It gains one assertion: after `offReset` the notice is `signInIncomplete`.
- **Device evidence is unchanged:** P1-X4, P1-X7 and P1-X10 carry the AppState log beside the settle, as the resilience brief asks. The order is NOT VERIFIED until those runs.

### C. The Play services check (amends P1 charter §2 table wording; P11 spec S.2 and P11-17)
- A failed check is a Google-stage error at the moment its dialog is shown. The age page with the line is under Google's dialog.
- Read "dialog dismissed" as "dialog shown" everywhere.
- If the person taps through to the Play Store, that background lands on `age` with no step pending. It is an ordinary exit and clears the line.
- A lab or jest fake that settles "when the dialog is dismissed" models nothing the SDK does.

### D. The hint (amends P1 charter §8, the Bound line)
- `PRIVACY_POLICY_HINT` is used on v2 in exactly one place: the policy notice's link, which opens the browser. `PRIVACY_POLICY_OPEN_FAILED` stays unused.
- The links that open the reader keep `legal.reader.hint`.
- **Pins:**
  - the link passes exactly `PRIVACY_POLICY_URL` to the links port and never calls `openLegalDoc` (already in the spec's jest list);
  - a static check that `PRIVACY_POLICY_HINT` is referenced under `src/pages/**` only by the policy notice.
- **Seam:** the page calls the links port. No file of the PAGE SLICE imports `Linking`. In the lab the fake port records the call and opens nothing.
- **Held branch (J18, (c)):** the Hebrew twin of `PRIVACY_POLICY_HINT` is now needed with the other twins of item 73.
  - A bound constant is not a catalog key, so the regulated-slot gate does not see it.
  - Add the pin "every bound constant a v2 surface renders has both languages".
- `mobile/KokonadaHealth/src/legal/legalLinks.ts` is not edited by the batch.

### E. InlineNotice's two-action row (F10, in the SHARED BASE of P1 and P11)
- **Shape.** One optional prop `actions`, holding zero, one or two entries in reading order. Each entry is `{kind: 'link' | 'button', label, onPress, accessibilityHint?}`.
  - Zero: the sign-in-incomplete line and P11's errors.
  - One: the readings notice.
  - Two: the policy notice.
- **Selectable body.** One optional `selectable` flag for the body text, which the policy notice's address needs.
- **Presentational only.** Labels and handlers come from the caller. Its closure imports no `Linking`, no copy catalog and no legal module, pinned as the reader's closure is.
- **Stacking** is decided from measured width, never from a font-scale literal. Each action is a 48 dp row, the link first.
- **Order of landing.** It lands in the F10 InlineNotice PR, before any B1 G8. Adding it after a page's G8 would make that page's build-gate verdict stale.
- **Review:** J9 and J2. "No new component" in charter §7 still holds.

### F. Where the policy notice shows (amends P1 charter §5, the policy-notice bullet)
- `ShellPorts.policy.view()` and `policyNotice.ts` stay blind to the surface. They answer only "is there a notice for this version".
- The notice slot's arbiter in `system/SystemStateHost.tsx` is one pure function of `{banner, link, policy, readings, surface}`:
  - the highest present in the chartered order wins;
  - `policy` counts only when `surface` is a tab root;
  - at most one change per slot hold.
- A higher notice that arrives takes the slot, and the policy notice waits and returns.
- Dismiss hides at once, then writes. A failed write shows the notice again at the next launch.

### G. RA-174 and RA-175 (C10 and the settle table are my contracts)
- **RA-174.** The rule becomes: show when S and B are positive integers, S > B, and L is absent or S ≠ L. A dismissal writes L = S, so "never lowered" is struck.
  - It heals after a mistaken high version and fails toward showing. Item 96's "once per version" holds.
  - `shadow.policyNotice`'s row "a rollback after a dismissal" flips to shown. Spec §3's "S not above the dismissed version" becomes "S equal to the dismissed version".
- **RA-175.** The IN_PROGRESS row of charter §2's table reads "no dispatch".
  - The SDK rejects the earlier call, not the later one. With the adapter's latch, only an abandoned attempt can receive it, and a marked attempt dispatches nothing.
  - The single-flight proof is "0 SDK calls on the second press".

## 5. Carried, not failing a line
- **Item 101's TASKS row** (the 15 s residual) is the scribe's to file.
- **Owed before any B1 G8:** the Well's `hintAccessibilityLabel`, the F10 InlineNotice with note E, and the LegalReader.
- **Owed before any G8d:** the lab direction PR.
- **Folded by the designer before P1-A16 and P11-17 are captured:** G4R3-P1-1, -2, -5, -6 and G4R3-P11-1, -2.

## Lines
No finding above fails a line.

G4-cosign P1: SIGN @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460
G4-cosign P11: SIGN @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460
