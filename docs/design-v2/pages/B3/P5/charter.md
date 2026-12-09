# P5 charter: Consent (Art. 9 health data) (B3, G0, wave 1; round 2 (R2))

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`, branch `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. "(planned)" marks a path that does not exist at the dispatch SHA.
- Also read: main at `97549f61a0a600ac7bab96d35ca24b6a77e7e451` (React Native `0.88.1`, `mobile/KokonadaHealth/package.json:22`), and `wip/v2-hero-lab` at `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. Neither branch holds an F10 base component (ListRow, Dialog, Button and the rest). Every F10 part named below is planned.
- Line references were re-read at the dispatch SHA where they carry no other mark: `backend/app/services/privacy/consent.js:29`, `backend/app/services/privacy/consentState.js:15`, `mobile/KokonadaHealth/src/health/consentApi.ts:60`, `mobile/KokonadaHealth/src/legal/legalLinks.ts:15`, `backend/app/controllers/integrationsController.js:498,757,779,887`, `backend/app/sockets/biometricHandler.js:1167` and `backend/app/services/privacy/userDataExport.js:59`. The remaining references come from the 2026-11-24 draft (read at 306b746) or the G1 drafts (read at b4416eb). G9 re-reads them.
- "(W1)" marks a change against the 2026-11-24 draft (`Kokonada-private/design-v2/B3_CHARTERS_architect_2026-11-24.md`).
- (R2) "(R2)" marks a change against the round-1 charter (`Kokonada-private/design-v2/B3_round1/architect_G0_at_4bc06ef.txt`). It answers the round-1 G1 briefs and the owner's items 108–123 (Rounds 25 to 28 of `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`).
  - Re-read for round 2 at the dispatch SHA: `backend/app/services/privacy/consent.js:93-194` (the withdrawal cascade and its learned-taste block), `backend/app/controllers/consentController.js:31-66` (the grant body already carries `locale`), `mobile/KokonadaHealth/src/prodBootstrap.ts:92-123` (the boot's `startBiometrics → healthLane.evaluate` step), `mobile/KokonadaHealth/src/health/healthLaneServices.ts` (exists), `mobile/KokonadaHealth/src/health/liveHr.ts` (no `AppState` handling) and `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml` (no foreground service and no `FOREGROUND_SERVICE` permission).
  - Read on main at `5d36d02`: `docs/design-v2/decisions/DEC-194.md` (items to 107) and `docs/design-v2/DECISIONS.md` (DEC-075 DECIDED; DEC-195 to DEC-198 DECIDED; DEC-200 OPEN).

G0 inputs:
- `docs/design-v2/pages/B3/P5/row.md` (planned);
- the INDEX map row of P5 (`docs/design-v2/registry/INDEX.md`);
- `docs/design-v2/decisions/DEC-192.md` (rulings 6 and 8–17), `DEC-194.md` (items 21–63 and 84) and `DEC-195.md` to `DEC-198.md`;
- the G1 drafts `Kokonada-private/design-v2/B3_PK_compliance_G1_2026-11-25.md`, `Kokonada-private/design-v2/B3_PK_regulatory_G1_2026-11-25.md` and `Kokonada-private/design-v2/B3_PK_resilience_QA_2026-11-25.md`;
- `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` items 104–107. These are not yet in `DEC-194.md` at the dispatch SHA (§0.9).
- (R2) The round-1 G1 briefs: `Kokonada-private/design-v2/B3_round1/compliance_G1_at_4bc06ef.txt`, `Kokonada-private/design-v2/B3_round1/regulatory_G1_at_4bc06ef.txt` and `Kokonada-private/design-v2/B3_round1/resilience_G1_at_4bc06ef.txt`.
- (R2) The same private record, items 108–123. They are in no repo file (§0.9).

## 0. B3 common rules (identical in the five B3 charters)

### 0.1 B1 §0 applies by reference
`docs/design-v2/pages/B1/P1/charter.md` §0.1 to §0.7 bind every B3 page unchanged:
- the seam rule;
- lab-only;
- (R2, B3·RA-142) copy and slots, including the B1·RA-121 and B1·RA-158 gate on `regulatedKeys`;
- "always";
- COMMON;
- COPY BASE;
- HALTs.

The rules below only add to them.
- (R2, B3·RA-142) In the B3 charters a bare RA-n is a B3 resilience id. Another batch's id is written with its batch, as `B1·RA-121`. TASKS rows and `gates.json` always carry the prefix.

### 0.2 B3 additions to the seam rule
A B3 page never imports any of the following.
- The v1 screens:
  - `mobile/KokonadaHealth/src/experience/profile/ConsentSheet.tsx`
  - `mobile/KokonadaHealth/src/experience/profile/VaultConsentPanel.tsx`
  - `mobile/KokonadaHealth/src/experience/profile/ProfileScreen.tsx`
  - `mobile/KokonadaHealth/src/experience/profile/LiveHeartRateCard.tsx`
  - `mobile/KokonadaHealth/src/experience/connect/ConnectServicesScreen.tsx`
  - `mobile/KokonadaHealth/src/experience/history/HistoryScreen.tsx`
  - `mobile/KokonadaHealth/src/legal/LegalNote.tsx`
- Every network or native client:
  - `mobile/KokonadaHealth/src/net/apiClient.ts`
  - `mobile/KokonadaHealth/src/health/consentApi.ts`, `consentStore.ts`, `healthConnect.ts`, `bleHeartRate.ts`, `liveHrClient.ts` and `watchPairingClient.ts` (all under `mobile/KokonadaHealth/src/health/`)
  - `mobile/KokonadaHealth/src/experience/history/sessionsApi.ts`
  - `mobile/KokonadaHealth/src/experience/profile/profileController.ts`

Pages get type-only ports in `mobile/KokonadaHealth/src/app/ports/*.ts`. Adapters live in `mobile/KokonadaHealth/src/app/adapters/*.ts`, which are navigation-root files. A Q1 contract test pins each port's shapes structurally to the v1 module it adapts, never by `import type`.
- (W1, B1 §0.1) `mobile/KokonadaHealth/src/legal/legalCopy.ts` is banned in B3 too. Every legal constant a B3 page shows arrives as a `heldCopy` R slot (the P10-E A mechanism, DEC-195).
- (R2) G9 re-declares each page's SHARED BASE from the madge closure of its page entry plus the adapters its ports bind to. The v1 modules an adapter imports (for P6, the `src/health/` clients; for P9, `sessionTeardown.ts` and `profileServices.ts`) join it then.

### 0.3 Lab
- (W1, X1-B, DEC-195) Page lab files live in `mobile/KokonadaHealth/src/design/lab/pages/<Pn>/` and never under `src/pages/`. This closes the compliance draft's H-B3-1 by construction. Compliance re-issues it at the round-2 G1.
  - (R2) Compliance re-issued H-B3-1 as CLOSED at the round-1 G1 (`scripts/lab/importGraph.mjs:95` and `scripts/lab/assertLabExcluded.mjs:54,76` already cover the path), on condition that the G9 release-bundle sentinel check runs on the batch head.
- The lab cannot run a B3 flow for real:
  - the lab manifest strips INTERNET, Health Connect, Bluetooth and location;
  - it has no `kokonada://` filter.
  So every lab state runs on stateful fakes.
- (W1, DEC-192 ruling 17; ARCH-307-21 under DEC-194 item 64; OPS-516) Real flows run only on X-3: the real app on an emulator against the local evidence backend, with test accounts and seeded fake grants (ruling 10). G11P runs against production on the owner's own account, and only the items G11P names. The 2026-11-24 draft's fork X-3 is closed by these rulings and is withdrawn.
- (R2, item 114; RA-137) No Agree is tapped anywhere before the M4-approved head (after 2026-12-18), and then only on the emulator. Every X-3 manifest carries `consentText: proposed|approved@<version>`; a run with an Agree and `proposed` is invalid evidence. Until the held consent branch lands, a seeded grant is main's version-1 grant; from the M4 head, the seeding fixture records through the text archive (C-P5-3), so a seeded grant carries version N and its archived hash.

### 0.4 One session epoch for every B3 adapter (W1, RA-93, RA-94; QA-181 proposed)
- Every adapter call, timer and callback captures `authSession.sessionEpoch()` and the uid when it starts.
- When it settles, it drops its answer unread if either has moved.
- Caches are keyed by uid and cleared at the session-ended event, which B1's boot machine subscribes to (B1 C2).
- Planned helper: `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`.
- Pins: `shadow.b3AdapterEpoch.test.ts` and `shadow.exportCrossAccount.test.ts`.
- (R2, RA-94) Every B3 timer goes through `adapterEpoch.ts`: P5's ack hold, P6's connected hold, the Garmin attempt, P9's done notice and the owed-withdrawal retry's backoff (B3X-3). G9 verifies that B1's boot machine has a production subscriber on `authSession.subscribe` (`mobile/KokonadaHealth/src/auth/authSession.ts:136`).

### 0.5 Bounded calls (W1, RA-96; QA-185 proposed)
- Every port call is bounded inside its adapter by a timer race, never by abort.
- The bound is T_timeout = 30 s, proposed as a DEC-087 value for the orchestrator.
- On timeout:
  - the call settles by a re-read where §4 of the page says so;
  - its latch is released;
  - the late answer is dropped by epoch.
- Pin: `shadow.rightsBounded.test.ts`.
- (R2, RA-141) The export is the one exception. It is bounded by inactivity: no byte for T_timeout → the native cancel → `failed.network`, under a total ceiling sized from RA-116's measured 100k-row run. Wherever a native operation is running, every bound also runs its native cancel.

### 0.6 Formatting (W1, RA-97; QA-188 proposed)
- B3 copy formats plurals (Hebrew `two` included), relative times and lists with the COPY BASE's own closed rules.
- It never uses `Intl.PluralRules`, `Intl.RelativeTimeFormat` or `Intl.ListFormat`.
- `DateTimeFormat` is used only with options the G11e Hermes probe confirms.
- Pin: `b3Formatting.noIntl.test.ts`.
- (R2, RA-97) `Intl.Segmenter` is banned too. The Hermes probe runs on the RN 0.88.1 release build.

### 0.7 B3 carry-over bans (v1 defects that must not be copied)
- No red for a destructive act (v1: `ProfileScreen.tsx:402,405,424,426`).
- No haptic on a consent, legal or destructive act (v1: `ConsentSheet.tsx:143`, `ProfileScreen.tsx:245`, `VaultConsentPanel.tsx:44`).
- No `Alert.alert` for a designed state.
- No shimmer, spinner or RefreshControl.
- No disabled-by-opacity buttons (`VaultConsentPanel.tsx:120,130`).
- No field behind P5, P9 or P14.
- No `Linking.canOpenURL` in pages, ports or adapters (RA-121).
- Pin: `shadow.b3Closures.test.ts` (no haptic, no Alert, no storage, no canOpenURL).
- (R2, RA-135) No Dialog that the press which opened it can confirm. Every Dialog with a destructive or consent action ignores presses on its actions until its open fade ends plus 300 ms (the close guard's constant), and runs its confirm at most once per open. Pin: `shadow.dialogOpenGuard.test.ts` (QA-191 proposed); G11e: two `adb shell input tap` within 100 ms on each such row → no running state.

### 0.8 Copy names that are never translated
- "Health Connect", "Garmin Connect", "Kokonada" and the Garmin™ forms (CMP-073, CMP-060, CMP-130).
- "YouTube", never "YouTube Music" (CMP-038).
- They are bidi-isolated in Latin script. Never write "Connect to Health Connect".
- (R2, CA-B3W1-06) A Garmin trademark line uses Garmin's published symbols: "Garmin®" and "Garmin Connect™", kept in Latin script with their symbols in Hebrew too.

### 0.9 Rulings B3 presumes (T9)
- **Recorded at the dispatch SHA:**
  - DEC-192 (rulings 6 and 8–17);
  - DEC-194 items 1–6 and 21–103;
  - DEC-195 to DEC-198.
- **Ruled but not in the repo at the dispatch SHA:** DEC-194 items 104–107 (the private record, Rounds 23 and 24).
  - Item 106 makes item 84's surface (P9, the policy and the privacy contact) the owner's own ruling, replacing DEC-196's orchestrator row.
  - Item 105 opens DEC-200 (Play's age groups), which touches no B3 page.
  - A batch PR or gate verdict that presumes item 106 waits until it is in the repo.
  - (R2, CA-B3W1-07) Main at `5d36d02` now holds DEC-194 items 1–107, DEC-195 to DEC-198, and DEC-200 (OPEN). `design/v2-b1` merges main before any B3 PR or verdict presumes item 106.
- (R2) **Ruled but in no repo file:** items 108–123 (Rounds 25 to 28). A batch PR or gate verdict that presumes any of them waits until lane L0 records it in `DEC-194.md`. The B3 charters presume items 108, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 122 and 123.
  - (r3) #317 records items 108–135 in `DEC-194.md`, with DEC-201 and DEC-203. DEC-203 rules B3's round-2 forks under DEC-142; the rows the owner confirmed are his own (item 135). The B3 charters now also presume items 124, 126, 127, 129, 130 and 134. Until #317 is on main, a line that presumes one of them cites #317.
  - (r3) DEC-203 leaves these to the owner, and they stay open here:
    - the regulatory rows RR-B3R2-3 to -17 (`OPS-588` to `OPS-601`, ruled at M4 and G12F, item 132);
    - CA-B3W2-06 against RR-B3R2-5 (`OPS-590`, item 133);
    - every R string and disclosure wording (item 134);
    - RA-145's tombstone retention;
    - the REG-206 entries.
  - (r3) DEC-087, DEC-074, DEC-039 and DEC-080 still fire T9 on the lines that presume them (DEC-203).
- **Still OPEN at the dispatch SHA** (`docs/design-v2/DECISIONS.md` line numbers). Any B3 PR that presumes them fires T9, owner (c), until lane L0 records the M1 rulings:
  - DEC-089 `:122`, DEC-073 `:106`, DEC-074 `:107`, DEC-067 `:100`, DEC-064 `:97`, DEC-069 `:102`;
  - DEC-053 `:86`, DEC-045 `:78`, DEC-046 `:79`, DEC-058 `:91`, DEC-060 `:93`, DEC-059 `:92`;
  - DEC-061 `:94`, DEC-065 `:98`, DEC-072 `:105`, DEC-075 `:108`, DEC-078 `:111`, DEC-080 `:113`;
  - DEC-044 `:77`, DEC-057 `:90`, DEC-063 `:96`.
  Recording them is J18 and owner (c).
  - (R2) On main at `5d36d02`, DEC-075 is DECIDED (item 85), and every line number above has moved by three. After the merge of main, the batch's verdicts cite main's lines.
- **The orchestrator's B3 forks** (B3X-1, B3X-2 and each page's non-legal forks) need a DEC-142 record, as DEC-195 to DEC-198 are for B1.
  - (R2) B3X-3 and P6-H join them.

### 0.10 Cross-page forks (renamed: B1 already uses X-2 and X-3 for the strip and the chrome rects)

**B3X-1 (non-legal; the orchestrator's): how P5 returns its answer.** P5 is a modal reached from P6, P9 and B2's P2 and P7.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. A callback in route params | simplest | P5 and its callers | non-serialisable params | high | a callback held by a removed screen fires twice or never |
| B. Navigate back with merged params | serialisable | P5, plus an effect in each caller | each caller de-duplicates | high | after an account switch the caller route is gone and the answer is lost |
| **C. A request and outcome port** (`(planned) mobile/KokonadaHealth/src/app/ports/consent.ts`): `request({intent, origin}) → Promise<ConsentOutcome>`, with outcomes `proceed`, `declined`, `needsUpdate`, `unavailable` and `unknown` | one contract for four callers; QA-099 lives in each caller's single `proceed` branch | the port file (SHARED BASE of P5, P6 and P9, and of B2's P2 and P7) and the composition root | low | high | a leaked pending promise; covered by the five rules below |

Recommend C. (W1, RA-95) The contract carries five rules.
1. The pre-check is one fresh GET per request, never a cache. On `ready` the modal is never presented (B3D-09).
2. Request ids never repeat in the process, and a settle whose epoch has moved is dropped.
3. One request at a time: a second request settles `unknown` at once and presents nothing.
4. A request with `origin:'auto'` after a `declined` for the same intent in the same session settles `declined` without presenting (REG-041).
   - (R2, RA-134) Only a real `declined` suppresses. An `unavailable` (P5 before M4) never does.
5. Callers act only on `proceed`, exactly once, after the modal is gone. `unknown` never leads to an OS ask, whatever a later read says.
6. (R2, items 112 and 119; B3X-3) Before presenting, a standing owed withdrawal for this uid is sent first (`settleOwed()`). If it is not confirmed, the request shows `check_error` and settles `unknown`. So no new Agree is ever offered on a phone that still owes a withdrawal.

(R2, B3X-3) The port also carries `settleOwed(): Promise<'clear' | 'blocked'>` and an `owed` flag on its status read (P9). B2's P2 calls `settleOwed()` before every session-start request (item 119).

Pin: `shadow.consentPortContract.test.ts`, plus one caller table per call site, with 1 OS ask on `proceed` and 0 otherwise (QA-182 proposed). Freeze the port file before B2's G9.
- (R2, RA-134) `shadow.consentPortContract` gains the resilience brief's case: before M4 a closed modal settles `unavailable`, and a later `origin:'auto'` request still presents. (R2) A rule-6 case: a standing marker with the network down → `check_error`, `unknown`, 0 grant POSTs.

**B3X-2 (non-legal; the orchestrator's): the Living background (DEC-141; DSN-051 "Off means no field anywhere"; DEC-194 item 54).**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Each field page reads the preference | no shared change | P2, P10 and every later field page | the rule enforced N times | medium | one page forgets |
| B. `MotionPorts` gains `livingBackground` and `useMotionPolicy` returns `fieldEnabled` | one point of resolution | `mobile/KokonadaHealth/src/design/v2/motion/ports.ts` and `useMotionPolicy.ts`: COMMON for every page, so B1's build-gate verdicts go stale while B1 builds | low | high | a cascade of re-affirmations across B1 and B2 |
| **B′ (W1). A preferences port `(planned) mobile/KokonadaHealth/src/app/ports/preferences.ts`, read by the field pages only; `mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx` gains an `enabled` prop (R2, RA-136: required, with no default; round 1 said "additive, default true"); off draws the ground only, with no lobes and no halos; off and reduced motion compose to off** | one rule, and COMMON untouched | P9 (the switch), P2 and P10 (the readers), `FieldView.tsx` (P10's SHARED BASE: a recorded staleness in B1's batch record, cleared before the cutover under ARCH-307-2 A) | low | high | a field page that forgets the port; a static test lists every `FieldView` caller |

Recommend B′. RA-98 binds it:
- the signal counts as off until it answers;
- the stored default is on;
- the source re-emits on every uid change, reading a synchronous key in the first render.

Pin: a field-preference table (unanswered → off at every tier; on → true; reduced motion plus off → off; a uid change → re-read; subscribe and unsubscribe 50 times → the listener count is back at baseline). The key is `koko.prefs.<uid>.livingBackground`, with a REG-206 entry (J12, owner (c)), removed on deletion. Item 54: the field also responds to the state estimate, only for a person who consented. The disclosure says so (P9).
- (R2, RA-136) With `enabled` required, a caller that forgets the port does not compile. The PR that adds the prop updates every caller in the same diff. Pin: `shadow.fieldViewEnabled.test.ts`.

**B3X-3 (R2; non-legal, the orchestrator's; it implements items 112 and 119 and answers CA-B3W1-04, RA-129 and RR-B3W1-5): where the owed-withdrawal marker, its launch retry and the one health-read gate live.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. All in the consent adapter; B1's boot machine calls the retry at launch; the v1 read points get a gate injected from the composition root | the marker sits beside the port | COMMON (`src/app/firstBoot.ts`, `src/app/AppRoot.tsx`), so B1's build-gate verdicts go stale; an injection seam into six J5 modules | medium: v1 modules depend on a v2 injection | medium | a read point that was never injected reads anyway (fails open) |
| **B. Two files below the pages. `(planned) mobile/KokonadaHealth/src/health/healthReadGate.ts` (to main, with C-P6-4) reads the Health Connect read switch and the marker key by presence and fails closed. `(planned) mobile/KokonadaHealth/src/health/consentOwedWithdrawal.ts` (the held consent branch; J12 by its name) writes, sends and clears the marker, and registers the gate's retry hook. The boot's existing `startBiometrics → healthLane.evaluate` step (`prodBootstrap.ts:113`) is the launch hook; the foreground is the second** | one gate at every read point; COMMON untouched | J5 and J11 (`healthSync.ts`, `fetchHistory.ts`, `restFallback.ts`, `liveHr.ts`, `healthLaneServices.ts`, `liveHrClient.ts`); J12 (the marker file, owner (c)); the port file (B2's P2 calls `settleOwed()`) | low | high | a read point added later that skips the gate; a static test lists every Health Connect read, permission request, strap mint and lane start, and fails on one outside the gate |
| C. The server alone holds the owed state | no device key | backend | none | high | impossible: the state exists exactly when the server cannot be reached |

Recommend B. Its rules:
1. The marker is `koko.consent.<uid>.owedWithdraw`, with the value `{requestId, at}` of the ambiguous grant (C-P5-6). It is written before the first compensating send. REG-206 entry (J12, (c)).
2. `healthReadAllowed(uid)` is false while the marker key exists, whatever its value parses to. It is also false for Health Connect reads while the read switch is off (C-P6-4).
3. Gated starts: the four C-P6-4 read starts, `healthLane.evaluate`, the `whr_` mint and P6's Garmin Connect action. (r3, build note 7) Also the lane's push start and `lane.oneShot()` (item 124). Each fails closed, and `shadow.healthReadGateCoverage` lists both new starts.
4. `settleOwed()` sends a standing marker (C-P5-6), bounded by T_timeout. It resolves `clear` on any of the server's four confirmations: `compensated`, `notRecorded`, `alreadyWithdrawn` and `superseded` (r3, item 126, build note 19, DEC-203). It resolves `blocked` otherwise: a network error, a timeout or a 401. It runs before every session-start request (B2's P2; item 119), before P5 presents (B3X-1 rule 6), before logout (P9-I; RA-130), and from the gate's hook at launch and at foreground. The hook is single-flight, with backoff and jitter, under the session epoch.
5. The marker is removed only on one of those four confirmations or by the deletion teardown (C-P9-4) (r3, DEC-203 AG4-B3-04 row). It is never removed at logout (item 119), on a network error or on a 401.
6. Residual: a reinstall, or Android's clear data, loses the marker. The server then keeps the refused grant until the person withdraws on P9. This is a TASKS row; the device cannot fix it.

Pins: `shadow.owedWithdraw.test.ts` (QA-189 proposed), in the revised form of the round-2 resilience co-sign (RA-128, RA-129, RA-130 and RA-145's client half; r3); and (planned) `mobile/KokonadaHealth/src/__tests__/shadow.healthReadGateCoverage.test.ts`, the static list.

### 0.11 Socket events and routes (QA-093)
- **Socket events:** none consumed or emitted. `profile_progress` (`integrationsController.js:167,171`) is unreachable under OD-18 and is declared not consumed.
- **Routes consumed through adapters:**
  - consent: `GET /api/consent/status`, `POST /api/consent`, `POST /api/consent/withdraw` (`backend/app/routes/consent.js:11-13`). (W1) P5 also calls withdraw, under DEC-194 item 24;
    - (R2, C-P5-3 and C-P5-6) No route is added. The grant body gains `requestId`, `intent` and `textRevision`; the withdraw body gains `compensates`. Both are on the held branch (T4 for the new schema path, owner (c)).
  - integrations: `GET /api/integrations/status`, `/wearable/status`; `POST /connect-token`; `GET /garmin/connect` (browser, `ct`); `DELETE /garmin/disconnect`, `/spotify/disconnect`, `/watch/token`;
  - sessions: `GET /api/sessions`;
  - account: `GET /api/auth/me`, `POST /api/auth/logout`, `DELETE /api/auth/account`, `GET /api/auth/account/export`.
- **Declared not consumed:**
  - `GET /spotify/connect` and its callback (OD-18; item 34);
  - `/spotify/token`, `/play` and `/saved-tracks` (P3's);
  - `/spotify/status` and `/youtube/status`;
  - `/youtube/*` (DEC-122);
  - `POST /hydrate-library`, `POST /apple/push`, `/suunto/webhook`, `/garmin/webhook`, `/watch/hr` (the lane), and `DELETE /wearable/:provider`.
  - (r3, AG4-B3-13 A, build note 11) `GET /watch/status`: the strap's status is local (P6 §3). G9 confirms it has no other consumer.
  - (R2, item 116) `/watch/hr` stays the lane's: heart rate still goes to the server to choose music, under the health consent. No page consumes it. (r3, item 124) It is sent only while B2's effective Live mode is on, or once on a heart press. The `whr_` token is minted lazily, at the first allowed push (P6 C-P6-2). Item 130 limits item 124 to this live channel.
- (R2, item 111) No B3 surface carries a Spotify link.

### 0.12 HALTs (DEC-192 ruling 6)
- Each page's list is written by the scribe into `docs/design-v2/pages/B3/gates.json` (planned), as the round-2 compliance G1 states it.
- B3's G1 passes only once the lists are there.
- The draft lists are in each charter's §9.
- (R2, CA-B3W1-12) J11 does not cover `src/pages/P5/**`, `src/pages/P6/**`, `src/pages/P9/**`, their lab folders or `src/app/{ports,adapters}/**`, and J12 does not cover the consent adapter. Until the class (a) widening, `gates.json` names compliance at G1, G5, G9 and G12 for P5, P6 and P9, and the regulatory-researcher at G9 on the consent adapter.

### 0.13 Truth gates on regulated copy (R2; items 108, 111, 116, 117 and 122; RA-140, CA-B3W1-09, RR-B3W1-7, RR-B3W1-8, RR-B3W1-12, RR-B3W1-17)
- Every R key's truth check at M4 names the code and the test that make it true at the cutover head. G12F re-checks each line against that head.
- **Item 108.** These lines are true only once BE-264 and BE-266 are green (no consent → no state estimate is computed, and the note is never read into generation):
  - a line saying that mood only uses no readings or no estimate (P6 `connect.lead`, `connect.moodOnly.desc`; P9 `you.health.desc.off`);
  - the Living background disclosure (P9);
  - `about.whatItIs` (P14);
  - the AI line's claim (P5).
  No build carrying them reaches anyone but the owner before both are green.
- **Items 117 and 122.** No B3 copy describes learning from listening events (skip, skip point, natural end) in v1, because nothing in v1 emits one. A mood-only line lists what v1 does: the points placed, the activity chosen and the time of day.
- **Item 116.** Copy describes heart rate as sent to Kokonada's server only to choose music, under the health consent, and kept as readings for up to 90 days. The number on Body is read on the phone (B2's P7). The Data safety form says the same (a TASKS row; J11 and J18).
- **(r3) Items 124 and 130.** A line about sending heart rate must be true of item 124's code:
  - heart rate is sent only while Live is on, or once on a heart press;
  - nothing is sent while Kokonada is in the background (P6-H A);
  - what is sent is stored and feeds the state estimate, and the policy and the consent text say so (item 124);
  - the Health Connect history sync continues under the health consent, and the consent text and the Data safety form say so (item 130).
  - Whether "only to choose music" stays is `OPS-589`. Every such wording is the owner's at M4 (item 134).
- **One purpose list.** A line that describes purposes names every purpose P5's document names, or points to them in one clause.

## 1. Page
**ONE JOB:** the designer's ONE JOB line for P5. The charter's scope is to ask plainly for health-data consent, with refusing exactly as easy as agreeing. Nothing counts as consent but an Agree the server has recorded against an approved text, and before M4 there is none (DEC-192 ruling 8).

**Page entry:** `mobile/KokonadaHealth/src/pages/P5/ConsentPage.tsx` (route `P5.consent`, in P1's modal group).

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P5/ConsentPage.tsx`
- `mobile/KokonadaHealth/src/pages/P5/route.ts`
- `mobile/KokonadaHealth/src/pages/P5/consentModel.ts` (the pure v2 flow machine, P5-D)
- `mobile/KokonadaHealth/src/pages/P5/documentModel.ts`
- `mobile/KokonadaHealth/src/pages/P5/copy/keys.ts`
- `mobile/KokonadaHealth/src/pages/P5/__tests__/`
- `mobile/KokonadaHealth/src/design/lab/pages/P5/scenes.tsx`
- `mobile/KokonadaHealth/src/design/lab/pages/P5/fakeConsentPort.ts`

**SHARED BASE:**
- COMMON (B1 §0.5, verbatim):
  - `design-tokens/base.tokens.json`
  - `design-tokens/direction.abyss.tokens.json`
  - `mobile/KokonadaHealth/src/design/v2/tokens/tokens.generated.ts`
  - `mobile/KokonadaHealth/src/design/v2/tokens/tokens.extensions.generated.ts`
  - `mobile/KokonadaHealth/src/design/v2/tokens/tokens.statics.generated.ts`
  - `mobile/KokonadaHealth/src/design/v2/tokens/useTokens.ts`
  - `mobile/KokonadaHealth/src/design/v2/tokens/DirectionProvider.tsx`
  - `mobile/KokonadaHealth/src/design/v2/motion/useMotionPolicy.ts`
  - `mobile/KokonadaHealth/src/design/v2/motion/ports.ts`
  - (planned) `mobile/KokonadaHealth/src/pages/P1/navigation/contract.ts`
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
- COPY BASE (B1 §0.6, verbatim):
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
  - (planned) `mobile/KokonadaHealth/src/design/v2/components/ScreenFrame/ScreenFrame.tsx`
  - (planned) `mobile/KokonadaHealth/src/design/v2/components/Text/Text.tsx`
  - (planned) `mobile/KokonadaHealth/src/design/v2/components/Announcer/Announcer.tsx`
- P1 seam files:
  - (planned) `mobile/KokonadaHealth/src/pages/P1/navigation/useScreenFocus.ts`
  - (planned) `mobile/KokonadaHealth/src/pages/P1/navigation/useChromeRects.ts`
- Ports and adapters:
  - (planned) `mobile/KokonadaHealth/src/app/ports/consent.ts` (B3X-1)
  - (planned) `mobile/KokonadaHealth/src/app/adapters/consentAdapter.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`
  - (r3, AG4-B3-06, build note 21) (planned, B1) `mobile/KokonadaHealth/src/app/ports/shell.ts`, for `ShellPorts.links.openLegalDoc`
- (R2, B3X-3) Below the adapters:
  - (planned) `mobile/KokonadaHealth/src/health/healthReadGate.ts`
  - (planned, held branch) `mobile/KokonadaHealth/src/health/consentOwedWithdrawal.ts`
- Bound, read-only (J18): `mobile/KokonadaHealth/src/legal/legalLinks.ts`
- (planned, held branch; it joins the closure only at the cutover) `mobile/KokonadaHealth/src/legal/consent/consentText.ts`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `ConsentChoicePair/ConsentChoicePair.tsx`
  - `ConsentDocument/ConsentDocument.tsx`
  - `Link/Link.tsx`
  - `ReservedSlot/ReservedSlot.tsx`
  - (r3, AG4-B3-06, build note 21) `LegalLinks` and `AiDisclosure` are dropped. P5 renders the held slots directly, so the hashed text matches the archive byte for byte. G9 re-declares the SHARED BASE from madge.
  - `InlineNotice/InlineNotice.tsx`
  - `ProgressText/ProgressText.tsx`
  - `TopBar/TopBar.tsx`
  - `Heading/Heading.tsx`
  - `Button/Button.tsx`
  - `IconButton/IconButton.tsx`
  - `Icon/Icon.tsx`
- (planned, DT-10) the icon set under `design-tokens/icons/` and its generated renderer. G9 declares the file names.

## 2. CONTRACT paths
All of these are J12 or J18. They go on the held consent branch (lane LG with LC) and merge only with the cutover PR, under M4's (c) (DEC-192 ruling 15).
- (R2) Except `healthReadGate.ts` (C-P5-7), which goes to main with C-P6-4 and is J5 and J11.

**C-P5-1** (`backend/app/services/privacy/consent.js:41-44`). A grant without `clientVersion` is refused with `stale_client`.
- `backend/tests/consent.test.js:94-98` is retired by a signed RETIRE entry (QA-041, DEC-091) and replaced by "no clientVersion → 409, no row".
- Also `backend/tests/consentController.test.js`.

**C-P5-2** (W1, DEC-194 items 23 and 42). One version switch.
- `consentState.js:15` moves 1 → N, and `consentApi.ts:60` moves in lockstep.
- In the same PR, `GARMIN_CONSENT_MIN_VERSION` (`consent.js:29`, today 2) is raised above N, so the new version admits no Garmin special-category metric. The tripwire is `backend/tests/garminConsentVersionGate.test.js`.
- `CONSENT_DATA_CATEGORIES` (`consentApi.ts:46-52`) drops the four Garmin-only categories and `daily_readiness` (CMP-058, B3D-13). If Garmin's keys open before 12-19 (item 42), they come back with their own version bump and re-consent.
- (planned) `backend/tests/consentVersionLockstep.test.js` pins QA-107. QA-140 is rewritten for "current only" (DEC-089 as ruled).

**C-P5-3** (W1, DEC-194 item 53, which refines DEC-120; T4 → owner (c)).
- `backend/app/models/ConsentRecord.js` gains `textHash` and `textLocale`.
- (planned) `backend/app/services/privacy/consentTextArchive.js` checks the hash against the approved text per (version, locale).
- Test: (planned) `backend/tests/consentTextArchive.test.js`.
- (R2, items 115 and 120; CA-B3W1-03, RR-B3W1-4, RA-132, RA-133) The hash input and its lock:
  - **Scope (item 120):** an archive entry per (version, locale, intent, revision) holds everything P5 renders above the choice pair in a question state, in reading order: the title, the reason sentence for that intent, the AI line, the document sections, the category labels, the what-changed block (renew), the version line, and the controller and contact lines. (r3, AG4-B3-07, build note 20) The scope is the union of this list and the spec's, so it also holds the privacy link's label. `consentTextLockstep` asserts `PRIVACY_POLICY_LABEL` per locale, so a change to that bound constant forces an archive revision. `OPS-591` re-checks the two lists at M4. Each intent's reason sentence gives its own entry.
  - **The server hashes; the client declares.** The grant declares `{clientVersion, locale, intent, textRevision}` (r3, DEC-203 AG4-B3-01 A: `textRevision` stays, and no notice key is hashed). The declared `intent` is the framing on screen, never the route's (AG4-B3-02). The server records the SHA-256 of that archive entry's canonical form (NFC, bidi isolates U+2066–2069 stripped, `\n` line endings) as `textHash`, with `textLocale`. It never uses a hash the client sends. An unknown tuple → 409 `unknown_text`, and no row.
  - **The AI line is locked to the version by a test.** A change to the shared key `legal.aiDisclosure.short` (used by P10 and P11 too) fails the lockstep test until the archive gains an entry. A change that widens its meaning raises the version, and re-consent follows. A wording-only change adds a revision under the same version: the older revision's grants stay current, and the new grants record the new hash.
  - **Every change is the owner's.** The archive stays a `.js` file under `backend/app/services/privacy/`, so `consent*.js` keeps it in J12 and every change to it needs the owner's (c).
  - **Tests:**
    - (planned) `backend/tests/shadow.consentHashLockstep.test.js`, as the resilience brief writes it, extended to the scope above (title and reason sentence included);
    - `backend/tests/consentVersionLockstep.test.js` also asserts that, for `CONSENT_SCREEN_VERSION` and `CONSENT_TEXT_REVISION`, the catalog's AI key in each locale equals the archived AI line;
    - (planned) `mobile/KokonadaHealth/src/legal/consent/__tests__/consentTextLockstep.test.ts`: for each locale and intent, the text P5 renders above the pair, canonicalised, equals the archive entry.
  - A grant is sent only from a question state (§4), so the hashed region is exactly what the person saw when they tapped Agree. State notices (`submit_error`, the renew erase line) are never above an Agree.

**C-P5-4** (J18). (planned) `mobile/KokonadaHealth/src/legal/consent/consentText.ts` holds:
- `CONSENT_TEXT_PROPOSED`, marked "not in force" and never consentable;
- the approved text at M4;
- `CONSENT_CAPTURE_APPROVED`, false until M4.
- (R2, item 120) `CONSENT_TEXT_REVISION`, the revision the client declares (C-P5-3).

The v1 text (`ConsentSheet.tsx:22-77`) is never rendered by v2 (item 58; compliance P5).
- (W1, RA-100) The AI sentence (item 38) is the shared held R key that P10 uses (P10-E A). It is never a second spelling in `consentText.ts`.
- If its wording still matches the `legalSingleSource.test.ts:53-55` spelling pin, the held branch amends that pin to name exactly its files, with a planted third spelling that must fail, under (c).

**C-P5-5** (W1, DEC-194 item 24; J12). Decline after an ambiguous submit.
- The adapter re-reads the status. If a grant was recorded, it posts a withdrawal at once.
- Test: (planned) `mobile/KokonadaHealth/src/app/adapters/__tests__/consentAdapter.declineAfterAmbiguous.test.ts`.
- Its owed-withdrawal marker is fork P5-F.
- (R2, items 112 and 119) P5-F is ruled. The re-read and the withdrawal become one compensating call (C-P5-6). When it is not confirmed, the marker of B3X-3 is written and the request settles `unknown`.

**C-P5-6** (R2; items 24, 112 and 118; J12, J3, J4, J13; T4 for the new schema path, owner (c), as item 118 says; the held branch). The compensating withdrawal.
- Each Agree carries a client `requestId` (a fresh random v4 UUID; a retry of the same Agree reuses it). `ConsentRecord` gains `clientRequestId`. A grant POST whose `requestId` is already recorded answers the recorded status and writes no second row.
- `POST /api/consent/withdraw` accepts `compensates: <requestId>`. In one server read it compares the latest record for the purpose:
  - the latest record is the grant with that `requestId` → it writes the withdrawal → `compensated`;
  - no record carries that `requestId` → nothing is written → `notRecorded` (the refused grant never existed);
  - the latest record is a withdrawal → nothing is written → `alreadyWithdrawn`;
  - (r3, item 126, build note 17) otherwise, when the latest record is a newer grant from another request → nothing is written and nothing is purged → `superseded`.
  The branches are evaluated in this order. Each of the four is the server's confirmation under items 112 and 126, and the client then removes the marker.
- (r3, build note 18) The check and the write are serialised per user, for two reasons:
  - a grant that lands between the read and the write is never withdrawn (item 126);
  - `ConsentRecord.latestFor`'s fail-closed tie never reads as withdrawn.
  - The mechanism is fork FK-B3-1 (round 3), which the orchestrator rules under DEC-142 before C-P5-6's PR.
  - Test: a grant interleaved between the read and the write → `superseded`, and 0 writes.
- (r3, RA-145, DEC-203) A `compensates` call writes a per-user tombstone for that `requestId`, whatever branch it takes. A grant POST that carries a tombstoned `requestId` writes nothing and answers not granted.
  - The tombstone is new persisted personal data (T4, owner (c)). The PR that builds it sets its retention and its place in the account-deletion cascade (RR317-9).
  - Where it is stored is fork FK-B3-2 (round 3).
- **Item 118.** When the compensated grant has no health data after it, the withdrawal skips the learned-taste purge (`purgeLearnedPersonalization` and the reward-ingest half of `purgeUserJobs`, `consent.js:171-188`). Every other step runs, including the wearable erasure and the removal of the state-recompute jobs.
  - "Health data after it" means any BiometricLog row, nightly summary, medical-profile sync or session heart snapshot for the user, inserted at or after the grant's server time. (r3, RA-147, DEC-203) The test reads the server's insertion time (the ObjectId time or a server-set `createdAt`), never the reading's device time. A row at the grant's exact time counts as after.
  - The check runs after the withdrawal row is written. A racing write either lands first (and is counted) or re-reads consent and undoes itself (`consent.js:190-193`).
  - (r3, item 127) Item 118 also applies at renewal (P5-H A): the learned taste is kept, and the readings and the personal baseline from the earlier period are erased.
- Item 24's "re-read, then withdraw" becomes this one atomic server call. Its meaning is unchanged, and the window between the client's GET and its POST is gone.
- Test: (planned) `backend/tests/consentCompensatingWithdrawal.test.js`:
  - each branch above;
  - no health row → RewardEvent and PersonalWeights counts unchanged, and the wearable erasure ran;
  - a health row after the grant, and one at its exact time → the full purge;
  - a duplicate grant POST with the same `requestId` → one row.
  - (r3) the `superseded` branch: a newer grant from another request stands, and nothing is written;
  - (r3) the interleaving test above;
  - (r3, build note 16) a renewal case: an earlier grant with readings, the renew grant by `requestId`, no health data after it, then compensation → readings and baseline erased, `RewardEvent` and `PersonalWeights` counts unchanged;
  - (r3) RA-145's tombstone cases and RA-147's clock cases, as the round-2 resilience co-sign's `backend/tests/shadow.consentCompensate.test.js` writes them.

**C-P5-7** (R2, B3X-3; J5, J11; to main with C-P6-4). (planned) `mobile/KokonadaHealth/src/health/healthReadGate.ts`, read at every gated start. Its counterpart `consentOwedWithdrawal.ts` is on the held branch (J12). Tests: `shadow.owedWithdraw` and `shadow.healthReadGateCoverage` (B3X-3).

**Pinned and unchanged:**
- `backend/app/routes/consent.js:11-13`;
- `ConsentRecord.latestFor` (`:82-103`, which fails closed on ties);
- `consentStore.ts:16-25`, with `consentStore.test.ts:46-121`, `ConsentSheet.test.tsx:167-212` and `connectController.test.ts:51-89` (QA-099; these are v1's pins, and QA-182 is the v2 half);
- `consentApi.ts:75-86`.

## 3. Where each displayed field comes from

| Field | Source |
|---|---|
| Title and subtitle by state and intent | R keys |
| Document | Batch: `heldCopy` ReservedSlot sections at budget, with headings in `ui.heading` (ledger v1.1). Before M4 (item 58): the proposed text only, marked "not in force", with no choice pair. At M4: the approved text from C-P5-4 |
| AI line | the shared held R key (item 38; P10-E A), on the first frame at font 2.0 (QA-126), before any estimate can start from readings. (R2, items 115 and 120) Inside the hashed region and locked to the version (C-P5-3) |
| Categories | `ConsentPort.categories()`, the exact list a grant sends (CMP-075, REG-030), one-to-one with the Health Connect sheet including past data. No Garmin section while item 23 stands |
| Controller and contact | R slot: ⟦controller⟧ (item 28) and the bound `legal.privacyContact` (item 22: privacy@kokonada.com), as selectable text |
| Version line | `status.currentVersion` as data. It must be a positive safe integer, or the state is `check_error` (RA-101) |
| Decline and Agree | ConsentChoicePair: decline first, equal geometry, type and fill, no primary (DEC-074 as ruled; QA-138). Stacked, both buttons share the taller label's height (RA-103). Shown only from M4 |
| Privacy link | (r3, AG4-B3-06) `ShellPorts.links.openLegalDoc('privacy')` → P1's in-app reader (items 88 and 89), outside the document. It renders once its document is bundled at M4: compliance's round-2 G5 accepts a link or text within the app, and CMP-066 and CMP-081 keep it out of navigation until then. Its label is inside the hashed region (C-P5-3). Inert while submitting |
| Intent framing | route params `{requestId, intent}`, where intent is `connectHealth`, `pairStrap`, `linkGarmin`, `enableEstimate` or `renew`. (r3, AG4-B3-02, DEC-203) The framing on screen follows the machine, not the route: `consent_stale` shows the renew framing whatever the route's intent, and the declared `intent` (C-P5-3) is that framing |
| (R2) Renew erase line | R `consent.error.submit.renew` (item 115). (r3, AG4-B3-02) It shows only in a `submit_error` entered from `consent_stale`, whatever the route's intent, above the pair, before Decline can be tapped. (r3, item 127, CA-B3W2-01) It names only the readings and the personal baseline from the earlier period, and says nothing else. Its wording is the owner's at M4 (`OPS-588`) |

## 4. States (QA-137 amended)
- **`idle`, `checking`.** ProgressText after `feedback.progressDelay`, with no shimmer. Bounded (§0.5).
  - (R2, B3X-1 rule 6) A standing owed withdrawal is sent first. If it is not confirmed, the state is `check_error`. (r3, build note 19) A `superseded` answer clears the flag. The fresh GET then reads `ready`, so P5 settles `proceed` and the modal is never presented.
- **`check_error`** (B3D-08): the status read failed or was malformed. Close settles `unknown`.
- **`ready`.** It settles `proceed` and the modal is never presented (B3D-09). (RA-101) `ready` wins over `needs_update`: a current server grant proceeds whatever the client's version.
- **`preview_only`** (W1, item 58; it replaces `capture_unavailable`). Before M4: the proposed text, marked not in force, with no pair and the reason said. (R2, RA-134, CA-B3W1-05, RR-B3W1-6) Back and Close settle `unavailable`, never `declined`: no choice was offered. This is the state's one name.
- **`consent_required`, `consent_stale`** (renew framing; old grants stop at the switch). (R2) These are the question states, the only states that offer Agree.
- **`submitting_grant`.** Single-flight inside the machine; a double Agree sends 1 POST. The foreground re-check is suppressed while it runs (RA-102).
- **`granted_ack`.** `proceed` is delivered only while the app is active (RA-102).
- **`submit_error`.**
  - Retry re-reads first.
  - A 409 re-reads the status and derives `needs_update` from the versions. A 409 on its own is `submit_error`.
  - (R2, item 120) Retry never re-sends a grant from here. After the re-read it returns to the question state, or settles `proceed` when the grant was recorded.
  - (r3, DEC-203 AG4-B3-01 A, RA-148) The pair here is Decline + Try again, with equal geometry (DEC-074 OPEN, T9). Try again re-reads, with 0 grant POSTs. A grant is sent only from a question state.
  - (R2, item 115; RA-138; r3, AG4-B3-02) When `submit_error` was entered from `consent_stale`, the renew erase line shows above the pair.
- **`declining`** (W1, item 24): Decline from `submit_error` re-reads the status.
  - If a grant was recorded, it posts the withdrawal, then settles `declined`.
  - If that fails, P5-F applies and the request settles `unknown`.
  - (R2, C-P5-6) It is one compensating call carrying the ambiguous grant's `requestId`. (r3, RA-128, B3X-3 rule 1) The marker is written before that call. Any of the four confirmations clears it and settles `declined`. Anything else keeps it and settles `unknown`.
  - (r3, RA-145, DEC-203) Once an Agree's answer was not received in this presentation, every later Decline in it uses the compensating call with that `requestId`. That holds even after a Try again that re-read no grant and returned to the question state.
- **`declined`.** It settles `declined` and renders nothing.
- **`needs_update`** (`clientOld` or `serverOld`): only in states that show or record a choice. Nothing is recorded and there is no Retry.
- **Back** (CMP-111: observed, never prevented):
  - before the question is shown → `unknown`;
  - with the question shown → `declined`;
  - during submitting → `unknown`.
  - (R2) in `preview_only` → `unavailable`.
- **After a settle** the machine is terminal, and taps during the exit fade are ignored.
- **Elsewhere:**
  - an account switch: P1 removes the modal, and it settles `unknown`;
  - a withdrawal elsewhere: re-checked on foreground;
  - no scroll gate (QA-139);
  - P5 never opens itself (REG-041).
- **Every state:** both faces, font 2.0 (the document scrolls; the pair stays visible), RTL (decline at the start), reduced motion, battery saver, 320 dp, 600 dp and up, and a landscape phone.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none. P5 never opens an OS sheet; the caller does so on `proceed` (QA-099, QA-182).
- **Consent:** P5 is the consent surface, for one purpose, `health_biometric_processing` (item 21: one consent now, split into two before any EU country opens, with everyone re-consenting then; a TASKS row).
- **Providers:** the Kokonada backend. Health Connect appears only as a source label.
- **Deep link, exported activity, token in a URL, file export:** none.
- **G9:** the security-auditor runs.
- **ADR-0005:** no vital and no count. **ADR-0013:** no state, no tint, no field; legal surfaces are static (QA-023).

## 6. Components and copy
- **F10:** ConsentChoicePair, ConsentDocument, Link, ReservedSlot (r3, AG4-B3-06: AiDisclosure and LegalLinks are dropped; the held AI slot renders directly), InlineNotice, ProgressText, TopBar (modal), Heading, Button, IconButton, Icon, ScreenFrame, Text and Announcer. No page-specific component.
- **N:** `consent.checking`, `consent.check.error`, `consent.retry`, `consent.close.action`.
- **N·G5:** `consent.submitting`. It never says "recorded" before the acknowledgement.
- **R:**
  - `consent.title.*`, `consent.subtitle.*`;
  - the document sections and the what-changed block;
  - the category labels;
  - `consent.version` (ICU);
  - `consent.decline`, `consent.agree` (each ≤ 12 characters in EN and HE: a catalog test, RA-103);
  - `consent.error.submit` (true whether or not the grant was recorded);
  - (R2, item 115) `consent.error.submit.renew`;
  - `consent.ack.*`, `consent.needsUpdate.*`;
  - the shared AI key;
  - the controller line.
- **Lab and X-3 only, never in navigation:** `consent.preview.marker`, `consent.version.proposed`, `consent.notice.previewOnly`.
- **Bound:** the privacy-link constants, `PRIVACY_POLICY_HOSTED` and `legal.privacyContact`.
- (R2, §0.13) The document never describes learning from listening events in v1 (items 117 and 122).
- (r3, DEC-203 "Not ruled here") Open for the owner at M4, and not settled here:
  - `OPS-588`: the renew line and the document's erasure clause;
  - `OPS-589`: "only to choose music";
  - `OPS-590`: the learned-taste clause;
  - `OPS-591`: the two hash-scope lists;
  - `OPS-592`: the lab key `consent.notice.previewOnly` against the spec's `consent.notice.unavailable`;
  - `OPS-593`: `consent.title.renew`;
  - `OPS-594`: `consent.error.decline`.

## 7. Cannot be drawn
- An approved text before M4. The v1 text, in any build.
- The Hebrew texts (held branch).
- Per-purpose choices (item 21).
- The Garmin categories (item 23).
- The privacy link before hosting.
- A grant in production before M4 (ruling 8), or at G11P before the cutover merges (item 61).
- Analytics: the plan's "consent refusal rate" is not built.
- (R2, item 114) An Agree tapped on the proposed text, anywhere, X-3 included.

## 8. Evidence the charter requires (spec.md owns the IDs)
- **Jest:**
  - `shadow.consentPortContract`;
  - the `consentModel` table: RA-101's rows (granted × N±1 → proceed; not granted × version ≠ N → needs_update by direction; 409 then status at N → submit_error; currentVersion ∈ {Infinity, 1.5, −1, 0} → check_error);
  - RA-102's rows (back during checking → unknown; Decline then Agree → 0 POSTs; double Agree → 1 POST; a re-check during submit → the grant's answer wins; an ack ending in the background → proceed on the next active);
  - item 24's rows (Decline after an ambiguous submit with the server granted → 1 withdraw POST, then declined; withdraw fails → unknown and the marker set);
  - the bound rows;
  - P5-D's property test over the pre-check, `consentModel` and the v1 store, which it imports and never edits;
  - the pair's forced-wrap test and the label catalog test;
  - QA-139;
  - `shadow.b3Closures`.
  - (R2) `shadow.owedWithdraw` and `shadow.healthReadGateCoverage` (B3X-3); the RA-134 row (preview_only back → unavailable); the RA-138 row (renew × submit_error renders the erase line before the pair; first × submit_error does not); a row that Retry from `submit_error` sends 0 grant POSTs before the question state returns; `consentTextLockstep` (C-P5-3). (r3) Plus these rows:
  - route intent `connectHealth` with a stale status → renew framing → `submit_error` shows the erase line (AG4-B3-02);
  - an ambiguous Agree, then Try again, then the question state, then Decline → 1 POST carrying `compensates` (RA-145);
  - `checking` with `superseded` → `ready` → `proceed`, with nothing presented (build note 19).
  - The lab fake `mobile/KokonadaHealth/src/design/lab/pages/P5/fakeConsentPort.ts` models all four confirmations.
- (R2) **Backend (held branch):** `shadow.consentHashLockstep`, the AI-line assertion in `consentVersionLockstep`, and `consentCompensatingWithdrawal`. (r3) Plus `shadow.consentCompensate` (RA-145, RA-147, item 126, item 127).
- **G11e lab:** every §4 state in both faces, with TalkBack dumps and bounds at 1.0, 1.3, 1.5 and 2.0, stacked and side by side, LTR and RTL; the pair never sits under 3-button or gesture navigation on API 30, 34 and 36.
- **X-3** (local backend, test accounts):
  - `preview_only` before M4;
  - from the M4-approved head only (item 57 read with item 58, owner question 2): a real grant, a 409 by moving the local version, a withdrawal through the API while P5 is open, airplane mode during submit, and `am kill` during the ack.
  - (R2, item 114) Owner question 2 is ruled: the M4-approved head only, after 2026-12-18, on the emulator. (R2) Added at that head: airplane mode during submit, then Decline → marker set; relaunch with the network → 1 compensating call and the marker cleared; a second test account granted on another emulator meanwhile → `superseded`: A's flag removed, B's grant stands (r3, item 126). (r3, AG4-B3-08, build note 20) The pre-M4 owed-flag run uses a build and a local backend made from the held branch's head. It taps no Agree (item 114), and the manifest records that build's SHA.
- **G11P:** only `ready` on the owner's existing grant (ruling 11). A consent prompt stops item 5, NOT VERIFIED (ruling 16, item 61).

## 9. HALTs (draft list for `docs/design-v2/pages/B3/gates.json`)
- CMP-066, CMP-067, CMP-081.
- H-B3-1 is closed by X1-B; compliance re-issues it at the round-2 G1.
- (R2) Compliance re-issued H-B3-1 as CLOSED (§0.3). Compliance is named at G1, G5, G9 and G12 (§0.12).

## 10. Forks
- **P5-A (non-legal): what the batch shows as the document.**
  - **A. `heldCopy` slots at budget** (recommended): the batch stays clear of J18.
  - B. Extract the text now under (c).
  - C. Copy it into P5: two copies of one consent text (QA-080).
- **P5-B (legal): closed** by DEC-192 ruling 8 and DEC-194 item 58: no pair before the final text. `CONSENT_CAPTURE_APPROVED` is the mechanism.
- **P5-C (legal): closed** by item 21.
- **P5-D (non-legal): the machine.**
  - A. Extend `consentStore.ts` (J12, so held branch only).
  - **B. A pure `consentModel.ts` plus a shared property test** (recommended).
- **P5-E:** B3X-1.
  - (R2) The AI line in the hash is closed by items 115 and 120 (C-P5-3).
- **P5-F (W1; legal, the owner's: consent integrity under item 24): where an owed compensating withdrawal lives while it cannot be sent.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Memory only, retried at each foreground and before any consent-dependent start | no new key | the consent adapter | none | high | process death loses it: the server keeps a grant the person refused, until they withdraw on P9 |
| **B. A per-uid device marker `koko.consent.<uid>.owedWithdraw` (a boolean), written before the first send, cleared on a confirmed withdraw or a re-read that shows no grant, checked before every health-lane start** | "Decline always leaves no consent" survives process death | the consent adapter, the lane start in `healthLaneServices.ts` (J5), a REG-206 entry (J12, (c)), the C9 deletion list | low | high | a stuck marker blocks the health lane until it clears; the next re-read clears it |
| C. Hold the modal until the re-read succeeds | no key | P5 only | none | high | an offline person cannot leave except by back, which is `unknown`, and that is A again |

Recommend B. (Owner question 1.)
- (R2) **Closed** by items 112 and 119: option B. What binds now is B3X-3:
  - the marker holds `{requestId, at}`, not a boolean;
  - it is retried at every launch and foreground;
  - it gates every health read start and every session start;
  - it survives logout;
  - it is removed only on the server's confirmation (C-P5-6) or by account deletion.
- **P5-G (R2; legal, the owner's; RA-128): a compensating withdrawal when the server holds a newer grant.** On one phone this cannot happen: B3X-1 rule 6 offers no Agree while a marker stands. It arises only when the person agreed on another phone in the meantime.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. The newer grant wins: the compensating call writes nothing, answers `superseded`, and the client removes the marker** | a later Agree is never withdrawn, or erased under, by an older refusal | C-P5-6 only | none | high | none known: the person's latest choice stands |
| B. Item 112's words: the marker stands until the server shows no consent, so the retry withdraws the newer grant too | the ruling's letter | C-P5-6 sends a plain withdrawal | none | high | a consent given later, on another phone, is withdrawn, and what it collected is erased (item 115) |

Recommend A (owner question 1).
- (r3) **Closed** by item 126 with option A (DEC-203 AG4-B3-04 row). `superseded` is C-P5-6's fourth branch, and `grantedAt` is dropped.
- **P5-H (R2; legal, the owner's): whether item 118 also applies at renewal.** Item 115 accepted that a compensating withdrawal at renewal erases the readings, the baseline and the learned taste, with the copy saying so. Item 118, ruled later, keeps the learned taste whenever the compensated grant has no health data after it. At renewal that condition usually holds, so the two rulings disagree about the learned taste.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. Item 118 as written, renewal included: the learned taste stays; the readings and baseline from the earlier grant are erased; `consent.error.submit.renew` names those two only** | the later ruling governs; a network fault erases less, closer to a plain Decline | C-P5-6's condition; the renew line | none | high | when another phone sent health data after the grant, the full purge runs and the line under-states it; the line says "may also delete what Kokonada learned" in that case only if the server answers which branch ran |
| B. Item 118 only for a first grant (no earlier grant on file): at renewal the full cascade runs, as item 115 described | item 115's copy unchanged | C-P5-6's condition gains "no earlier grant" | none | high | a network fault at renewal erases learned taste that a plain Decline would keep |

Recommend A (owner question 2).
- (r3) **Closed** by item 127 with option A. The residual stays a TASKS row (§11).

## 11. Findings (TASKS rows; none fixed here)
- **The compensating withdrawal of item 24 runs the full withdrawal cascade** (`consent.js:93-238`). In a renew flow it erases data collected under the earlier grant, which a plain Decline would not erase. The copy must say so (R), or the owner rules otherwise (owner question 4).
  - (R2) Ruled by item 115 (the copy says so before the refusal) and item 118 (the learned taste is kept when no health data followed the grant). The open part is P5-H. (r3) Item 127 closes P5-H: at renewal too, the learned taste is kept.
- **The v1 consent sheet on an installed v1 build** shows "check your connection" on a 409. The remedy is B1's deferred forced-update gate (P1-G).
- **The plan's "consent refusal rate"** (`docs/plans/DESIGN_V2_PLAN.md:278`) conflicts with DEC-030. Record the conflict.
- **`docs/plans/DESIGN_V2_PLAN.md:143`** still describes DEC-089's transition window. The edit is class (a).
- (R2) **A reinstall or clear data loses the marker** (B3X-3 rule 6). The server keeps the refused grant until the person withdraws on P9.
- (R2) **First grant, with health data from another phone after it.** C-P5-6 then runs the full purge, and P5's first-grant `submit_error` says nothing about erasure. The case needs two phones and a network fault. It is recorded as a residual for the owner, with no copy change.
- (r3, AG4-B3-03) **Renewal, with health data from another phone after the renew grant.** The full purge runs, and the renew line understates it. It is the same residual as the first-grant one, and a TASKS row.
