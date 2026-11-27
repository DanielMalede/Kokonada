G4 co-sign, resilience-auditor, B1 PK round 3 (targeted) wave 2, delta, P1 and P11 @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460 · 2026-11-27 UTC

**Both lines are SIGN. RA-166 is closed in the specs. RA-173 is a row held at G7 and at the cutover; it does not fail a line.** Three new rows (RA-176 to RA-178) are also held at G7.

EVIDENCE: planning gate; no B1 code exists, so no suite and no CI apply. NOT EXERCISED: every B1 hop.
- Read in the worktree: `docs/design-v2/pages/B1/P1/spec.md` (whole), `docs/design-v2/pages/B1/P11/spec.md` (whole), the resilience matrices of both briefs (verdict 0028's P1 block and `P11/brief.md:662-836`), verdict 0024, `docs/design-v2/decisions/DEC-194.md:226-237`, `DEC-197.md`, and greps of both charters.
- `refs/heads/design/v2-b1` holds f5d7dc30742d3819cb5cbc73bdbfa7321f48e460. A clean tree is NOT VERIFIED (no shell).
- Items 99, 100 and 101 are recorded at N4 (`DEC-194.md:232`, `:233`, `:237`), and DEC-197 is DECIDED. The T9 reservation of 0028 on items 99 and 100 is lifted.
- One source outside the worktree: the main checkout's installed `@react-native-google-signin/google-signin`, `android/src/main/java/com/reactnativegooglesignin/RNGoogleSigninModule.java:108-116`. The worktree's own install is NOT VERIFIED.
- Not read: `gates.json`, the second half of verdict 0029, and the architect's wave-2 answer.

## 1. Findings

### RA-173 · S2 for B1, S1 at the cutover · INTRODUCED (R3) · NOT VERIFIED · P1 and P11 · row for G7, does not fail a line

The specs carry the charter's foreground rule verbatim:
- `P1/spec.md:62` ("Settled in the foreground: with the line. Settled in the background: the plain question"), `:63`, `:168-169`, `:260`;
- `P11/spec.md:77` ("with P1's line when settled in the foreground"), `:244`.

Why it is a row and not a line failure:
- **The specs' device acceptance is right.** P1-X4 (`P1/spec.md:627`) expects the line after an ordinary cancel. P1-X10 (`:633`) expects still sign-in after a fast exchange failure. G11P (`:650`, `P11/spec.md:301`) expects the line. A mechanism that reads the lifecycle wrongly goes RED there. Under RA-166 the written tests would have pinned the ruled-out behaviour green.
- **No ruling is contradicted on the page.** No item asks for the plain question after a settle in the background. Item 101 accepts the exchange residual as chartered.
- **It does not stop a lab build.** The lab's fake ports have no real chooser, and the dispatch has the architect state the rule as a build note in this wave.

What G7 holds, since the specs do not carry it:
- **Delivery order.** `P1/spec.md:581-592` lists each settle case in one order only. That is the false-green trap of my brief: a lifecycle fake that reports active before the settle is green on both mechanisms. The both-order cases of `shadow.ageNoTrace` (0028) are added RED-first and go green against the architect's build note.
- **The AppState log.** P1-X4, P1-X7 and P1-X10 (`:627`, `:630`, `:633`) do not ask for the app's own log of AppState transitions beside the settle, in arrival order. Without it a passing run does not show which order the device took.
- **Item 101's two outcomes.** "Home, the failure while away → `age`, no line" and "Home, a return, then the failure → still sign-in" have no P11-17 strip. `:588` names only the first as a jest case. Add both.
- **Spec lines that follow the build note.** If the note sets the line on every `resetAge` settle, these become errata at G7: `P1/spec.md:62`, `:169`, `:260`, `:552`, `:585` and `P11/spec.md:77`, `:244`.

If the architect's answer keeps both foreground reads with no observation carried in the settle, RA-173 stays NOT VERIFIED and blocks the cutover on runs 4, 7 and 10. It still does not fail these lines.

### RA-176 · S2 · INTRODUCED (DEC-197 was ruled after the specs were written) · P11 and P1 · row for G7

DEC-197 rules F-ABANDON A on three conditions. The specs carry only "a late 200 installs nothing" (`P11/spec.md:89`, `:249`, `:260`; `P1/spec.md:66`, `:592`).
- **Condition 1, the mark is the guard.** No case answers 200 after an abort the transport ignored. A fake that honours the abort proves the abort only.
- **Condition 2, the commit point.** `P11/spec.md:89` says without condition "The next visit starts at P1's age route". That is false when back lands after the install's first write began: the person is signed in, with one install. The charters have it (`P11/charter.md:75`, `P1/charter.md:466`); the spec state does not.
- **Condition 3, a late 429 of an abandoned attempt still sets the wait.** It is in neither spec and neither charter (searched "late 429").

Fix:
- `busy.back` gains the commit sentence and the late-429 sentence.
- P11-17's last bullet gains "a late 429 on the fake port: no error drawn, and the next visit inside the wait shows the wait hint".
- The jest list gains three cases:
  - 200 after an ignored abort: 0 Keychain writes;
  - back after the first write began: signed in, exactly one install;
  - a late 429 of an abandoned attempt: no dispatch, the hold set.
- The architect adds condition 3 to C7.

It is a row because nothing written inverts the ruling; the pins are incomplete.

### RA-177 · S2 · INTRODUCED (R3) · P11 and P1 · row for G7 and G11P

The specs model the Play services check as settling when its dialog is dismissed or resolved:
- `P11/spec.md:76` ("this page stays busy beneath it … Resolved, the step goes on to the chooser. Dismissed, it is a Google-stage error"), `:245`, `:274`, `:301`;
- `P1/spec.md:62` ("its dialog dismissed included").

In the installed SDK the check shows the dialog and rejects in the same call (`RNGoogleSigninModule.java:108-113`). So:
- the reset and the line arrive while Google's dialog is still up, over the app's own activity;
- no attempt continues to the chooser after a resolution; the next press runs a new check;
- the state `pending.playServicesDialog` cannot occur as drawn, and a fake that settles on dismissal is green on the wrong moment.

Fix:
- Rewrite the state as "the check fails: the dialog is shown, the outcome is a Google-stage error at once, and the route is the age route with the line beneath the dialog".
- P11-17's bullet and the "B1-RA-162" case read "shown".
- G11P reads "once it is shown".

### RA-178 · S3 · rows

Pins my brief names that the specs' jest lists omit:
- `P1/spec.md:607`:
  - S is cleared at `TEARDOWN_DONE`;
  - a dismissal after the session ended writes nothing;
  - `accountDeleted` removes the key, while a logout and an involuntary end keep it;
  - S arriving after `main` resolved shows the notice with no route change;
  - "a rollback after a dismissal" (RA-174).
- `P11/spec.md:267-276`: with recording on, `start()` without a language is refused before the Google step. This is RA-169's gap; the architect confirms the reading.

Stale text:
- Both spec headers say items 99 and 100 are "as the dispatch brief states them" and that F-ABANDON is "chartered A". Both are recorded at N4.
- Both headers name 2ff1630 as their SHA.

## 2. State coverage against my R3 matrix

**P1 shell.** Every R3 row has a spec state and a capture ID or a named jest pin.

| Matrix row | Spec state | Capture or pin |
|---|---|---|
| Policy notice | `policyNotice.hidden`, `.shown`, `.behindBanner`, `.dismissed`, `.relaunch`, `.offTabs` (`P1/spec.md:117-122`, §3.1) | P1-30 ★, P1-30b, P1-30c, P1-X11, the jest table (`:607-608`); `hidden` is jest only |
| Policy key across accounts and ends | §7 (`:456-459`) | "another uid's key ignored"; the rest is RA-178 |
| Reader, R3 additions | `reader.reset`, `reader.overMain.down`, `reader.edge36`, the current-text line | P1-R13, P1-R12, P1-R1 and P1-R3 `@36` |
| Back while pending | fact row `:66` | P11-17 last bullet, jest hole 6 (RA-176 for the conditions) |
| Offline cold start, no notice | `policyNotice.hidden` "the server unreachable" | jest table |

**P1 age.** Every R3 row maps.

| Matrix row | Spec state | Capture or pin |
|---|---|---|
| Google step settles without a sign-in | fact row `:62`, §A `:166-171` | P1-A16 filmstrips, P11-17, jest `:581-586`, P1-X4, P1-X7 |
| The sign-in-incomplete line | A.1 item 2 (`:182-185`), §6, §7 key | P1-A16 Base, `-D2`, `-L2`, `-DR`, a TalkBack dump, jest `:599` |
| Exchange failure | fact row `:63` | jest `:587-588`, P1-X10 |
| Second press | `:64` | jest `:589` |
| Success in the background | `:65` | jest `:590-591`, P1-X9 |

Unmapped: the delivery-order pins and item 101's two strips (RA-173).

**P11.** Every R3 row maps to an S.2 state and a capture or pin.

| Matrix row | Spec state | Capture or pin |
|---|---|---|
| Cancelled, and where each error lands | `google.notCompleted` (`P11/spec.md:77`), the exchange-stage error rows (`:79-87`) | P11-04 to P11-08g, P11-17, `loginFlow.test.ts` stage cases |
| Second press | `inProgress` (`:78`) | P11-17, jest `:260` |
| Wait boundaries and wait on return | `error.rateLimited.wait`, `.rateLimitedLater.wait`, `wait.onReturn` (`:82-85`), §C boundaries | P11-08h, the wait table |
| Terms language | S.1 item 6 (`:56`), `error.echoMismatch` (`:87`) | P11-08f, `shadow.signInAttestation`, the backend file |
| Success in the background | `success.background` (`:88`) | P11-17, "B1-RA-163" |
| Back while busy | `busy.back` (`:89`) | P11-17, jest; RA-176 for the conditions |
| Policy version on the 200 | header (`:20`) | jest `:277`, the backend file |
| Contact as selectable text | S.1 (`:65-67`) | the 0-`openURL` pin |

Mapped to a state that cannot occur as drawn: the Play services check (RA-177).

## 3. Status of prior findings, checked in the R3 specs

| RA | Status | Where |
|---|---|---|
| RA-166 | CLOSED | Every line 0024 named is replaced. Old `P1/spec.md:56` → `:61-63`; `:509` P1-X4 flipped → `:627`; `:481` → `:581-592`. Old `P11/spec.md:66` → `:77-78`; `:38` → `:47`; `:76` and `:212` → `:242-249` |
| RA-166 hole 1 | CLOSED | The boundary is the stage (`P11/spec.md:14-17`, `:79`) |
| RA-166 hole 2 | CLOSED | The line, its key and P1-A16; its trigger is RA-173 |
| RA-166 hole 3 | CLOSED | `P1/spec.md:64`, `P11/spec.md:78` |
| RA-166 hole 4 | CLOSED | "whether or not a background was reported" (`P1/spec.md:62`); `P11/spec.md:296` |
| RA-166 hole 5 | CLOSED | `P11/spec.md:94`; `P1/spec.md:591` |
| RA-166 hole 6 | CLOSED | `P1/spec.md:66`, `P11/spec.md:89`; residual RA-176 |
| RA-167 | CLOSED | `P11/spec.md:76` and `:88`, P11-17 `:247`, "B1-RA-162" and "B1-RA-163" (`:274-275`), P1-X9. The first state's content is RA-177 |
| RA-168 | CLOSED in the spec | States, key, P1-30, P1-30b and P1-30c, the jest table, the REG-206 key (`P1/spec.md:456-459`). Still a cutover blocker until P1-X11 and the REG-206 entry exist |
| RA-169 | CLOSED | `P11/spec.md:56`, `:87`, `:96`, P11-08f `:223`, `:264`, `:272`. Its gap is in RA-178 |
| RA-170 | CLOSED | `P11/spec.md:52`, `:83`, `:85`, `:159-164`, P11-08h `:230-231`. Its gap, the late 429, is RA-176 |
| RA-172 | CLOSED for P1 and P11 | `P1/spec.md:132`, `:540`, `:566`, `:616`; `P11/spec.md:261`. The P12 line is outside this round |
| RA-173 | OPEN, a row | §1 |
| RA-174 | STILL OPEN, S3 | `P1/spec.md:457` keeps "never lowered"; no rollback case (RA-178) |
| RA-175 | CLOSED in the specs; STILL OPEN in the charter, S3 | Specs: 0 SDK calls, no settle. `P1/charter.md:371` keeps the IN_PROGRESS table row |
| RA-171 | STILL OPEN | P10, outside this round |
| RA-22, list entry | STILL OPEN | `P11/spec.md:266` names the case, not `shadow.loginResponse` |

## 4. Which findings fail a line

None. RA-173, RA-176, RA-177 and RA-178 are rows held at G7. RA-173 and RA-168 must be closed on device evidence before P1 enters navigation.

PROPOSED TESTS: none new. The sources are those of verdict 0028 (`shadow.ageNoTrace`, both delivery orders; `shadow.signInAttestation`; `shadow.policyNotice`). RA-176's three cases and RA-177's "shown" moment are added to `shadow.signInAttestation` and `signInModel` at G7, through the adapter with a whole mock of the Google module.

STABILITY: documents only, read at N4; nothing ran, so every pin and capture named here is NOT VERIFIED until it runs. Every state of my R3 matrix has a spec state and a capture ID or a named pin. Item 91's rule is drawn correctly in both specs. Accepted: the 15 s exchange residual (DEC-194 item 101). Open and unpinned at B1: the delivery order of the chooser's settle and the resume (RA-173), F-ABANDON's three conditions (RA-176) and the moment the Play services check settles (RA-177).

G4-cosign P1: SIGN @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460 (rows RA-173, RA-174, RA-176, RA-177, RA-178; RA-168 and RA-173 block the cutover)
G4-cosign P11: SIGN @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460 (rows RA-173, RA-176, RA-177, RA-178)
