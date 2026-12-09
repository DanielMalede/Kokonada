=== BEGIN P5 charter ===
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
3. Gated starts: the four C-P6-4 read starts, `healthLane.evaluate`, the `whr_` mint and P6's Garmin Connect action. Each fails closed.
4. `settleOwed()` sends a standing marker (C-P5-6), bounded by T_timeout. It resolves `clear` only on the server's confirmation, and `blocked` otherwise. It runs before every session-start request (B2's P2; item 119), before P5 presents (B3X-1 rule 6), before logout (P9-I; RA-130), and from the gate's hook at launch and at foreground. The hook is single-flight, with backoff and jitter, under the session epoch.
5. The marker is removed only on the server's confirmation or by the deletion teardown (C-P9-4). It is never removed at logout (item 119). A 401 on a retry keeps it.
6. Residual: a reinstall, or Android's clear data, loses the marker. The server then keeps the refused grant until the person withdraws on P9. This is a TASKS row; the device cannot fix it.

Pins: `shadow.owedWithdraw.test.ts` (QA-189 proposed), as the resilience brief writes it, with its RA-128 case restated by C-P5-6 and P5-G; and (planned) `mobile/KokonadaHealth/src/__tests__/shadow.healthReadGateCoverage.test.ts`, the static list.

### 0.11 Socket events and routes (QA-093)
- **Socket events:** none consumed or emitted. `profile_progress` (`integrationsController.js:167,171`) is unreachable under OD-18 and is declared not consumed.
- **Routes consumed through adapters:**
  - consent: `GET /api/consent/status`, `POST /api/consent`, `POST /api/consent/withdraw` (`backend/app/routes/consent.js:11-13`). (W1) P5 also calls withdraw, under DEC-194 item 24;
    - (R2, C-P5-3 and C-P5-6) No route is added. The grant body gains `requestId`, `intent` and `textRevision`; the withdraw body gains `compensates`. Both are on the held branch (T4 for the new schema path, owner (c)).
  - integrations: `GET /api/integrations/status`, `/wearable/status`, `/watch/status`; `POST /connect-token`; `GET /garmin/connect` (browser, `ct`); `DELETE /garmin/disconnect`, `/spotify/disconnect`, `/watch/token`;
  - sessions: `GET /api/sessions`;
  - account: `GET /api/auth/me`, `POST /api/auth/logout`, `DELETE /api/auth/account`, `GET /api/auth/account/export`.
- **Declared not consumed:**
  - `GET /spotify/connect` and its callback (OD-18; item 34);
  - `/spotify/token`, `/play` and `/saved-tracks` (P3's);
  - `/spotify/status` and `/youtube/status`;
  - `/youtube/*` (DEC-122);
  - `POST /hydrate-library`, `POST /apple/push`, `/suunto/webhook`, `/garmin/webhook`, `/watch/hr` (the lane), and `DELETE /wearable/:provider`.
  - (R2, item 116) `/watch/hr` stays the lane's: heart rate still goes to the server to choose music, under the health consent. No page consumes it.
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
- (R2, B3X-3) Below the adapters:
  - (planned) `mobile/KokonadaHealth/src/health/healthReadGate.ts`
  - (planned, held branch) `mobile/KokonadaHealth/src/health/consentOwedWithdrawal.ts`
- Bound, read-only (J18): `mobile/KokonadaHealth/src/legal/legalLinks.ts`
- (planned, held branch; it joins the closure only at the cutover) `mobile/KokonadaHealth/src/legal/consent/consentText.ts`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `ConsentChoicePair/ConsentChoicePair.tsx`
  - `ConsentDocument/ConsentDocument.tsx`
  - `LegalLinks/LegalLinks.tsx`
  - `Link/Link.tsx`
  - `ReservedSlot/ReservedSlot.tsx`
  - `AiDisclosure/AiDisclosure.tsx`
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
  - **Scope (item 120):** an archive entry per (version, locale, intent, revision) holds everything P5 renders above the choice pair in a question state, in reading order: the title, the reason sentence for that intent, the AI line, the document sections, the category labels, the what-changed block (renew), the version line, and the controller and contact lines. Each intent's reason sentence gives its own entry.
  - **The server hashes; the client declares.** The grant declares `{clientVersion, locale, intent, textRevision}`. The server records the SHA-256 of that archive entry's canonical form (NFC, bidi isolates U+2066–2069 stripped, `\n` line endings) as `textHash`, with `textLocale`. It never uses a hash the client sends. An unknown tuple → 409 `unknown_text`, and no row.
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
  - the latest record is a newer grant from another request → fork P5-G (the owner's).
  Each of the first three is the server's confirmation under item 112. The client then removes the marker.
- **Item 118.** When the compensated grant has no health data after it, the withdrawal skips the learned-taste purge (`purgeLearnedPersonalization` and the reward-ingest half of `purgeUserJobs`, `consent.js:171-188`). Every other step runs, including the wearable erasure and the removal of the state-recompute jobs.
  - "Health data after it" means any BiometricLog row, nightly summary, medical-profile sync or session heart snapshot for the user, timed at or after the grant. A row at the grant's exact time counts as after.
  - The check runs after the withdrawal row is written. A racing write either lands first (and is counted) or re-reads consent and undoes itself (`consent.js:190-193`).
  - Whether item 118 also applies at renewal is fork P5-H (the owner's).
- Item 24's "re-read, then withdraw" becomes this one atomic server call. Its meaning is unchanged, and the window between the client's GET and its POST is gone.
- Test: (planned) `backend/tests/consentCompensatingWithdrawal.test.js`:
  - each branch above;
  - no health row → RewardEvent and PersonalWeights counts unchanged, and the wearable erasure ran;
  - a health row after the grant, and one at its exact time → the full purge;
  - a duplicate grant POST with the same `requestId` → one row.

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
| Privacy link | LegalLinks bound to `legalLinks.ts`, outside the document, only while `PRIVACY_POLICY_HOSTED`, at DEC-186's address (MB-142). Inert while submitting |
| Intent framing | route params `{requestId, intent}`, where intent is `connectHealth`, `pairStrap`, `linkGarmin`, `enableEstimate` or `renew` |
| (R2) Renew erase line | R `consent.error.submit.renew` (item 115): only in `submit_error` when the intent is `renew`, above the pair, before Decline can be tapped. It says what this Decline deletes; its content follows fork P5-H |

## 4. States (QA-137 amended)
- **`idle`, `checking`.** ProgressText after `feedback.progressDelay`, with no shimmer. Bounded (§0.5).
  - (R2, B3X-1 rule 6) A standing owed withdrawal is sent first. If it is not confirmed, the state is `check_error`.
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
  - (R2, item 115; RA-138) With the intent `renew`, the renew erase line shows above the pair.
- **`declining`** (W1, item 24): Decline from `submit_error` re-reads the status.
  - If a grant was recorded, it posts the withdrawal, then settles `declined`.
  - If that fails, P5-F applies and the request settles `unknown`.
  - (R2, C-P5-6) It is one compensating call carrying the ambiguous grant's `requestId`. A confirmation settles `declined`. Anything else writes the marker (B3X-3) and settles `unknown`.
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
- **F10:** ConsentChoicePair, ConsentDocument, AiDisclosure (held slot), LegalLinks, Link, ReservedSlot, InlineNotice, ProgressText, TopBar (modal), Heading, Button, IconButton, Icon, ScreenFrame, Text and Announcer. No page-specific component.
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
  - (R2) `shadow.owedWithdraw` and `shadow.healthReadGateCoverage` (B3X-3); the RA-134 row (preview_only back → unavailable); the RA-138 row (renew × submit_error renders the erase line before the pair; first × submit_error does not); a row that Retry from `submit_error` sends 0 grant POSTs before the question state returns; `consentTextLockstep` (C-P5-3).
- (R2) **Backend (held branch):** `shadow.consentHashLockstep`, the AI-line assertion in `consentVersionLockstep`, and `consentCompensatingWithdrawal`.
- **G11e lab:** every §4 state in both faces, with TalkBack dumps and bounds at 1.0, 1.3, 1.5 and 2.0, stacked and side by side, LTR and RTL; the pair never sits under 3-button or gesture navigation on API 30, 34 and 36.
- **X-3** (local backend, test accounts):
  - `preview_only` before M4;
  - from the M4-approved head only (item 57 read with item 58, owner question 2): a real grant, a 409 by moving the local version, a withdrawal through the API while P5 is open, airplane mode during submit, and `am kill` during the ack.
  - (R2, item 114) Owner question 2 is ruled: the M4-approved head only, after 2026-12-18, on the emulator. (R2) Added at that head: airplane mode during submit, then Decline → marker set; relaunch with the network → 1 compensating call and the marker cleared; a second test account granted on another emulator meanwhile → P5-G's branch.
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
- **P5-H (R2; legal, the owner's): whether item 118 also applies at renewal.** Item 115 accepted that a compensating withdrawal at renewal erases the readings, the baseline and the learned taste, with the copy saying so. Item 118, ruled later, keeps the learned taste whenever the compensated grant has no health data after it. At renewal that condition usually holds, so the two rulings disagree about the learned taste.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. Item 118 as written, renewal included: the learned taste stays; the readings and baseline from the earlier grant are erased; `consent.error.submit.renew` names those two only** | the later ruling governs; a network fault erases less, closer to a plain Decline | C-P5-6's condition; the renew line | none | high | when another phone sent health data after the grant, the full purge runs and the line under-states it; the line says "may also delete what Kokonada learned" in that case only if the server answers which branch ran |
| B. Item 118 only for a first grant (no earlier grant on file): at renewal the full cascade runs, as item 115 described | item 115's copy unchanged | C-P5-6's condition gains "no earlier grant" | none | high | a network fault at renewal erases learned taste that a plain Decline would keep |

Recommend A (owner question 2).

## 11. Findings (TASKS rows; none fixed here)
- **The compensating withdrawal of item 24 runs the full withdrawal cascade** (`consent.js:93-238`). In a renew flow it erases data collected under the earlier grant, which a plain Decline would not erase. The copy must say so (R), or the owner rules otherwise (owner question 4).
  - (R2) Ruled by item 115 (the copy says so before the refusal) and item 118 (the learned taste is kept when no health data followed the grant). The open part is P5-H.
- **The v1 consent sheet on an installed v1 build** shows "check your connection" on a 409. The remedy is B1's deferred forced-update gate (P1-G).
- **The plan's "consent refusal rate"** (`docs/plans/DESIGN_V2_PLAN.md:278`) conflicts with DEC-030. Record the conflict.
- **`docs/plans/DESIGN_V2_PLAN.md:143`** still describes DEC-089's transition window. The edit is class (a).
- (R2) **A reinstall or clear data loses the marker** (B3X-3 rule 6). The server keeps the refused grant until the person withdraws on P9.
- (R2) **First grant, with health data from another phone after it.** C-P5-6 then runs the full purge, and P5's first-grant `submit_error` says nothing about erasure. The case needs two phones and a network fault. It is recorded as a residual for the owner, with no copy change.
=== END P5 charter ===

=== BEGIN P6 charter ===
# P6 charter: Connect services (`P6.connect` at first run, `P6.integrations` pushed) (B3, G0, wave 1; round 2 (R2))

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. The other SHAs read, the line-reference rule, the "(W1)" mark and the "(R2)" mark are as in `docs/design-v2/pages/B3/P5/charter.md`. G0 inputs: as P5, with `docs/design-v2/pages/B3/P6/row.md` (planned).

## 0. B3 common rules
`docs/design-v2/pages/B3/P5/charter.md` §0 is identical for all five B3 pages and binds here. It covers B1 §0 by reference, the seam additions, the lab, the session epoch, bounded calls, formatting, the bans, the names, T9, B3X-1, B3X-2, routes and HALTs.
- (R2) It now also covers B3X-3 (the owed marker and the one health-read gate) and §0.13 (truth gates on regulated copy).

## 1. Page
**ONE JOB:** the designer's ONE JOB line. Scope: let a person choose how Kokonada hears them, by mood only or through a source they pick. Each choice is equal, honest and reversible, and the OS is never asked before the person is told why.

**Page entry:** `mobile/KokonadaHealth/src/pages/P6/ConnectPage.tsx`. It has two modes from `route.ts`:
- `connect`, a boot root;
- `integrations`, pushed from P9 and from P1's link delivery.

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P6/ConnectPage.tsx`
- `mobile/KokonadaHealth/src/pages/P6/route.ts`
- `mobile/KokonadaHealth/src/pages/P6/connectModel.ts`
- `mobile/KokonadaHealth/src/pages/P6/laneOutcomes.ts`
- `mobile/KokonadaHealth/src/pages/P6/linkIntake.ts`
- `mobile/KokonadaHealth/src/pages/P6/deviceName.ts` (W1, RA-111: sanitises the advertised name)
- `mobile/KokonadaHealth/src/pages/P6/copy/keys.ts`
- `mobile/KokonadaHealth/src/pages/P6/__tests__/`
- `mobile/KokonadaHealth/src/design/lab/pages/P6/scenes.tsx`
- `mobile/KokonadaHealth/src/design/lab/pages/P6/fakes.ts`

**SHARED BASE:**
- COMMON, verbatim, as listed in `docs/design-v2/pages/B3/P5/charter.md` §1:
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
- COPY BASE, verbatim:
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
  - (planned) `mobile/KokonadaHealth/src/app/ports/integrations.ts` (it includes `HeartRateDevicePort` and the Health Connect read switch)
  - (planned) `mobile/KokonadaHealth/src/app/ports/consent.ts`
  - (planned) `mobile/KokonadaHealth/src/app/ports/shell.ts` (B1's flags port: `connectResolved`, `moodOnly`)
  - (planned) `mobile/KokonadaHealth/src/app/adapters/integrationsAdapter.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/consentAdapter.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`
- (R2, B3X-3) Below the adapters:
  - (planned) `mobile/KokonadaHealth/src/health/healthReadGate.ts`
  - (planned, held branch) `mobile/KokonadaHealth/src/health/consentOwedWithdrawal.ts`
- Bound, read-only: `mobile/KokonadaHealth/src/legal/legalLinks.ts`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `ListRow/ListRow.tsx`
  - `StatusMark/StatusMark.tsx`
  - `Button/Button.tsx`
  - `IconButton/IconButton.tsx`
  - `Icon/Icon.tsx`
  - `Dialog/Dialog.tsx`
  - `InlineNotice/InlineNotice.tsx`
  - `ProgressText/ProgressText.tsx`
  - `TopBar/TopBar.tsx`
  - `Heading/Heading.tsx`
  - `LegalLinks/LegalLinks.tsx`
  - `Link/Link.tsx`
  - `ReservedSlot/ReservedSlot.tsx`
  - `AttributionSlot/AttributionSlot.tsx`
  - `MarkChip/MarkChip.tsx`
  - `Toggle/Toggle.tsx`
- (planned, lane LD with compliance; exact names from LD's asset manifest) the official Health Connect logo under `mobile/KokonadaHealth/assets/brand/healthconnect/`, and the Garmin Connect tile placeholder under `mobile/KokonadaHealth/assets/brand/garmin/`.
- (planned, DT-10) icons.

## 2. CONTRACT paths
**C-P6-1** (LG, additive to main; J3, J13, J2). `GET /api/integrations/status` (`integrationsController.js:866-893`) gains `lanes:{garmin:{linked}, liveHr:{paired, lastSeenAt}}`.
- It is derived from credentials and never from `wearableProvider`, which the live-HR mint stamps `'garmin'` for any phone (`:757`) and returns as `biometricProvider` (`:887`).
- (RA-111) A response without `lanes` reads as "status unavailable", never as "not linked".
- Test: (planned) `backend/tests/integrationsStatusLanes.test.js`.

**C-P6-2** (W1, grown by RA-104 and RA-108; to main, separate from the batch PR; J5, J11).
- **Files:** `mobile/KokonadaHealth/src/health/bleHeartRate.ts`, `blePermissions.ts`, `liveHr.ts`, `liveHrClient.ts` and `restFallback.ts`.
- **A chosen strap connects by its address** (`connectToDevice`), with no scan.
  - The gate is `BLUETOOTH_CONNECT` on API 31+, and nothing on API 26–30.
  - With no chosen device there is no Bluetooth at all.
  - The first-broadcaster scan path (`bleHeartRate.ts:45-56`) is deleted (MB-020, CMP-114).
- **MB-048:** a 401 or 403 stops the feed and forgets the token, with a typed reason to the port (`health.off` for consent errors, `lost` otherwise). "Receiving" means the last accepted push is within DEC-087's limit.
- `mobile/KokonadaHealth/src/__tests__/shadow.healthLane.test.ts` names exactly P6's strap adapter as the request site. `mobile/KokonadaHealth/src/__contracts__/deadList.ts:18` drops `requestBlePermissions`.
- **New per-account key:** `koko.liveHr.<uid>.device` (REG-206).
- **Tests:**
  - (planned) `mobile/KokonadaHealth/src/__tests__/shadow.p6StrapChosenOnly.test.ts` (QA-184 proposed);
  - (planned) `mobile/KokonadaHealth/src/health/__tests__/bleHeartRateDevice.test.ts`;
  - the refused-push tests.
- (R2, item 116; CA-B3W1-01, RA-126, RR-B3W1-9) Item 116 rules the narrow reading of item 109. The strap's push to the server stays, to choose music only, under the health consent. RA-108's refused-push states stay, and `shadow.liveHrStaysOnPhone` (QA-192) is not filed. The Body number read on the phone is B2's P7.
- (R2, B3X-3) The lane start and the `whr_` mint pass `healthReadAllowed(uid)`.

**C-P6-3** (lane LA; J6, compliance). The companion-device chooser.
- (planned) `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/companion/CompanionChooserModule.kt` and its registration.
- The 0x180D service filter, and `setSingleDevice(false)`.
- `disassociate()` on Disconnect, logout and deletion.
- In `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml`:
  - `android.software.companion_device_setup` (not required);
  - SCAN and FINE_LOCATION removed once nothing scans (MB-053);
  - the Health Connect onboarding alias, landing on `P6.integrations` (CMP-068, B3D-25).
- Also `mobile/KokonadaHealth/scripts/lab/assertManifests.mjs`, `mobile/KokonadaHealth/scripts/lab/uploadPermissions.mjs`, and the `rationaleManifest` test.
- `PermissionsRationaleActivity.kt` (J18) is untouched.

**C-P6-4** (W1, RA-105, RA-109, B3D-03, CMP-072; J5). The Health Connect read switch.
- One per-uid switch, `koko.prefs.<uid>.hcRead` (default on; REG-206).
- It is checked at every place a Health Connect read starts: `mobile/KokonadaHealth/src/health/healthSync.ts`, `fetchHistory.ts`, `restFallback.ts` and the lane start in `liveHr.ts`.
- Off means no `readRecords` call, and the fallback stops at once.
- The sync keys `koko-health-last-sync-at` and `koko-health-last-counts` become per uid (RA-109), or "Last read" is dropped.
- **Tests:**
  - (planned) `mobile/KokonadaHealth/src/__tests__/shadow.hcReadSwitch.test.ts` (QA-183 proposed);
  - a `healthSync` test: A syncs, then B signs in, and B sees nothing of A's and is not held back.
- (R2, RA-129, B3X-3) The switch and the owed marker are one gate, `healthReadGate.ts` (C-P5-7), which this PR lands, together with `healthLane.evaluate` (`healthLaneServices.ts`) as a gated start. `shadow.healthReadGateCoverage` lists every start.

**Pinned and unchanged:**
- the deep-link format (`integrationsController.js:57-85`);
- the connect token, scoped and burned on use (`backend/app/middleware/auth.js:22-34`);
- Garmin PKCE connect and callback, with its consent check before the backfill;
- Garmin disconnect as a full erasure;
- Spotify disconnect, server-first;
- `DELETE /watch/token`;
- the music fence (`backend/app/services/wearable/garminMusicFence.js:25`, DEC-047).

## 3. Where each displayed field comes from

| Field | Source |
|---|---|
| Mood-only choice | the model, then P1's flags port, which resolves the gate. Equal geometry, with no default selected (QA-144, REG-068) |
| Health Connect row | `checkAvailability` (not installed and "needs update" are distinct states), `getGranted` compared with the requested set (partial = a strict subset, CMP-071), the read switch (C-P6-4), and consent from ConsentPort |
| Strap row | `/watch/status` (`connected`, `lastSeenAt`) and the chosen device's sanitised label (RA-111: control and bidi characters stripped, at most 32 characters, isolated). Never labelled Garmin |
| Garmin Connect row | `integrations` only, under "More readings", with its description line (B3D-10). Absent from `connect` mode. Linked state from C-P6-1. The tile is a placeholder until Garmin's written word (item 60). (R2, CA-B3W1-10) "Shown on Body" in `connect.garmin.desc` is true only if B2's P7 ships the person's Garmin values with Garmin attribution and the "Body Battery™" form; otherwise that clause drops. No Garmin surface passes G5 until Garmin's brand PDFs are read |
| Spotify row | `spotifyConnected`: an existing link shows status and Disconnect; otherwise "isn't available" (OD-18, item 34) |
| YouTube row | status only (DEC-043, DEC-122) |
| Disclosures before an OS ask | R keys (CMP-078), naming the ask that follows on that API level (P6-M5) |
| Errors | per-lane outcome map and `error=` codes mapped to keys. The raw code is never shown, and no provider is blamed (CMP-133) |
| Link result | `linkIntake.ts` (RA-106). A link triggers only a re-pull. A success notice shows only for an attempt this uid started in this session, once the re-pull confirms it, in P6's own InlineNotice (DEC-198 E). The shell slot's link notice stays P1's, and DEC-198 F's arbiter decides the surface |

## 4. States
- **Modes:**
  - `connect`: back exits and resolves nothing. Connect mode resolves only on an explicit choice: mood only, or a lane that has reached connected (RA-111).
  - `integrations`: back pops.
- **Health Connect:**
  - unsupported; not installed; needs an update;
  - no current consent → P5;
  - P5 short-circuits on `ready` → a disclosure Dialog first (B3D-11);
  - granted all; partial (only the missing types are requested again); an empty answer (denied, dismissed or throttled are indistinguishable: Set up plus Open Health Connect, RA-107; no production read of `sheetsShown`);
  - read switch off; synced; sync failed; linked with no data;
  - revoked at the OS (found on foreground); consent stale (renew → P5).
  - (R2, RA-131) If X-3 shows that a revocation in Settings kills the process, the revoked state is derived at boot (`getGranted` compared with the stored requested set) instead of on foreground.
  - (R2, item 112; B3X-3) An owed withdrawal standing for this uid: the row says reading is paused until it is sent, and offers no Set up; P5 sends it first when the person tries.
- **Strap:**
  - Bluetooth unsupported; off; Location services off where the chooser needs it;
  - disclosure → `BLUETOOTH_CONNECT` (API 31+) → chooser: cancelled, nothing found, or chosen;
  - connecting; receiving; refused (health.off); lost;
  - disconnect → confirm (true of the code: unpairing erases nothing, readings keep the 90-day TTL) → forget the device and `disassociate()`. Under P6-G B the shared token is revoked only when no lane uses it.
- **Garmin:**
  - unconfigured (`error=garmin_unconfigured`);
  - the browser open;
  - returned linked; returned with an error;
  - returned with no value (re-pull on foreground);
  - linked with consent not current (no backfill);
  - disconnect confirm (says what is erased; while BE-031 is open that includes the strap's readings stored as `'garmin'`).
  - No Garmin history promised (the Starter tier). Copy never says Garmin data shapes music.
  - (R2, B3X-3) The connect action passes `healthReadAllowed(uid)`: its backfill is a health read.
- **Spotify:** linked → confirm → disconnected; failed (re-read and follow the server); not linked → status only.
- **Offline:** "status unavailable" plus Try again, never empty. Network actions are hidden, with the reason said.
- **Single-flight:** every lane action. A double Set up makes one P5 request; a double Connect makes one `ct`.
- **Account switch:** RA-94 timers and attempts dropped; device keys per uid.
- (R2, RA-135) **Disconnect Dialogs** (strap, Garmin, Spotify) carry the open guard (§0.7). A double Disconnect makes one DELETE.
- **Every state:** both faces; font 2.0 (actions move below the text from 1.3; dialogs scroll, RA-99); RTL; reduced motion; battery saver; 320 dp; 600 dp and up.

## 5. OS-permission sequence (binding order)
1. **Health Connect:** a tap → the availability check → ConsentPort (fresh pre-check) → on `proceed`, the disclosure if P5 short-circuited → `requestHealthPermissions()` for the missing manifest types only. Never at boot (H2-8), and never before `proceed` (QA-099).
2. **Strap:** a tap → consent (P5) → the R disclosure (CMP-078; it says whether streaming continues in the background) → `BLUETOOTH_CONNECT` on API 31+, right after the disclosure → the chooser (no SCAN, no Location) → connect by address → the live-HR token, which the server gates on consent → stream.
   - (R2, item 116) The stream goes to Kokonada's server only to choose music, under the health consent. The disclosure says so, and that readings are kept for up to 90 days (§0.13). Its background sentence follows P6-H.
3. **Garmin:** no OS permission. Consent first (DEC-194 item 51), then the system browser, never a WebView (CMP-102).
4. **Notifications:** never (DEC-064 as ruled).

- Manage access uses `ACTION_MANAGE_HEALTH_PERMISSIONS` with `EXTRA_PACKAGE_NAME` where it is available (UNVERIFIED caller permissions, compliance), or else `openHealthConnectSettings`.

## 6. Providers, links, ADRs
- **Providers:** Health Connect, Garmin (OAuth 2.0 with PKCE), Spotify (status and disconnect only; dormant, item 34), YouTube (status only), and heart-rate straps of any brand. The sentinel runs once for B3.
  - (R2, items 110, 111 and 117) The Spotify row sends no listening event and carries no link.
- **Deep link:** yes, as the consumer of P1's `kokonada://integrations` delivery (B1 invariant 11: once, only on connect or main, only to its uid).
- **Exported activity:** none new beyond C-P6-3's Health Connect onboarding alias (J6).
- **Token in a URL:** yes. The single-use `ct` on the Garmin browser URL. It is never logged or stored, and the session token is never put in a URL (T2; security-auditor at G9).
- **File export:** none.
- **ADR-0005:** no value and no synced counts. **ADR-0013:** no state, no tint.

## 7. Components and copy
- **F10:** ListRow, StatusMark, Button, IconButton, Icon, Dialog, InlineNotice (two actions), ProgressText, TopBar, Heading, LegalLinks, Link, ReservedSlot, AttributionSlot, MarkChip (the Health Connect logo on a white chip, hidden from TalkBack), Toggle (the read switch), ScreenFrame, Text and Announcer. No page-specific component.
- **N:** `connect.title`, `connect.continue`, the never-translated names, `connect.status.*`, `connect.action.*`, `connect.error.network`, `.server`, `.generic`, and the link notices.
- **N·G5:** `connect.hc.blocked`, `connect.strap.permissionDenied` (the permission named as the OS names it).
- **R** (each true of the code at M4):
  - `connect.lead` and `connect.moodOnly.desc`, scoped to health data (regulatory §0.6);
    - (R2, RR-B3W1-7; §0.13) They list what mood only does (the points placed, the activity chosen, the time of day) and what it does not (no readings, no estimate of the person's state, true only once BE-264 and BE-266 are green). They never name learning from skips in v1 (items 117 and 122).
  - `connect.hc.desc` (all five types and about 6 months of history; the origin "Health Connect on this phone");
  - `connect.hc.read.desc`;
  - (R2, RR-B3W1-8) `connect.hc.disclosure.*`: names every purpose P5's document names, or points to them in one clause;
  - `connect.strap.desc` and `connect.strap.disclosure.*`;
    - (R2, item 116; CA-B3W1-02) They say that heart rate is sent to Kokonada's server only to choose music, under the health consent, and kept for up to 90 days. The v1 phrase "only from the strap you choose" is dropped (P6-G B). The background sentence follows P6-H.
  - `connect.garmin.desc`, `.unconfigured`, `.consentOff`, `.error`;
  - `connect.disconnect.strap.*`, `.garmin.*`, `.spotify.*`;
    - (R2, RR-B3W1-10) `.spotify.*` also says what stays: Kokonada's own record of each moment (`backend/app/services/privacy/spotifyErasure.js:10`). Its "deletes the Spotify data it holds" covers Kokonada-side disconnects only (CMP-139).
  - `connect.spotify.unavailable`, `connect.youtube.unavailable`;
  - `connect.health.off`, `.stale`.
- **Bound:** the privacy-link constants.

## 8. Cannot be drawn
- Spotify connect (OD-18) and YouTube connect (DEC-122).
- The real Garmin tile before Garmin's written word (item 60).
- Suunto; Apple Health (iOS frozen).
- `profile_progress`; synced counts; Garmin history.
- The native rationale content (the HALTs).
- Garmin in `connect` mode (B3D-10).
- (R2, item 116) The live heart-rate number. Body (B2's P7) shows it from the phone.

## 9. HALTs (draft list for `docs/design-v2/pages/B3/gates.json`)
- CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139.
- CMP-021 closes on OPS-501. H-B3-1 is closed by X1-B.
- CMP-023 closes by DEC-194 item 59: the owner disconnects his own production Spotify as the last step, after all tests.
- (R2, CA-B3W1-12) Compliance is named at G1, G5, G9 and G12 (§0.12). For any build beyond the owner, the compliance HALT holds until CMP-139 and P6-B option B land.

## 10. Evidence the charter requires
- **Jest:**
  - `shadow.p6StrapChosenOnly`; `shadow.hcReadSwitch`;
  - the three lane caller tables (QA-182);
  - the `linkIntake` table (no attempt → 0 notices and 1 re-pull; an attempt by A then a link after the switch to B → 0 notices);
  - the Health Connect lane table (QA-143); the refused-push tests;
  - the per-uid sync keys; the lane-rule test (P6-G);
  - the `connectModel` rows (RA-111);
  - QA-144 (mood only takes no more steps than a wearable, with equal geometry);
  - backend C-P6-1 (a Bluetooth mint's `'garmin'` stamp → `garmin.linked` false).
  - (R2) `shadow.healthReadGateCoverage`; `shadow.owedWithdraw`'s RA-129 case (a standing marker → 0 `readRecords`, 0 `whr_` mints, 0 Garmin `ct`); `shadow.dialogOpenGuard` on each Disconnect.
- **G11e lab:** every §4 state, at 1.29 and 1.3 for the action reflow, with the dialogs at 2.0 on 320 dp and on a landscape phone.
  - (R2, RA-135) The open-guard double tap on each Disconnect row.
- **X-3:**
  - the Health Connect sheet on API 34 and 36: grant, two denials into the throttle, dismiss, partial;
  - `garmin_unconfigured` on a local backend with no keys;
  - the spoofed link (`am start ... kokonada://integrations?biometric=garmin` with no attempt → 0 notices);
  - offline;
  - a Spotify disconnect on a throwaway account with a seeded link.
  - (R2, RA-131) A revocation in Settings on API 34 and 36, logging whether the PID changed.
  - (R2, RA-137) Seeded grants only (§0.3); no Agree before the M4 head.
- **G11P:**
  - two straps: only the chosen one streams, and no LE scan starts;
  - out of range → lost within DEC-087's limit;
  - a Health Connect read with the switch off: the access record shows no read;
  - the Garmin round trip, if the keys exist;
  - the live heart rate is the owner's only (item 62);
  - no Disconnect on the owner's account except item 59's final Spotify disconnect, which is the very last act.
  - (R2, P6-H) With the screen off for 10 minutes during a strap session, the local log records whether pushes continue. The background sentence is written from that evidence.

## 11. Forks
- **P6-A (non-legal): one page with a `mode`** (recommended). Two pages would duplicate every lane machine.
- **P6-B (non-legal; with the compliance-auditor's reading): the strap chooser.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Keep the first broadcaster | — | — | MB-020 | — | a stranger's heart rate is read (CMP-114, P0) |
| **B. The system companion chooser (C-P6-3) and a connection by address (C-P6-2)** | meets CMP-114; no Location or SCAN ask | LA (J6), `src/health/**` (J5, J11) | low | high | LA slips to the cutover |
| C. An in-app scanned list | no native work | `bleHeartRate.ts` | a Location prompt on 26–30, SCAN on 31+ | high | two look-alike straps |

Recommend B. C only as an owner-only interim, if compliance accepts it at G1.
- (R2) Compliance accepted C only under the "owner-only interim" label.

- **P6-C (non-legal): Spotify connect is not built** (recommended, A; OD-18, item 34).
- **P6-D (non-legal): "Garmin linked" comes from C-P6-1's credential lanes** (recommended, C).
- **P6-E (legal): closed** by DEC-194 item 51: consent first.
- **P6-F (non-legal): the YouTube row stays, as status only.**
- **P6-G (W1, RA-110; non-legal, the orchestrator's): which lane feeds live heart rate.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. The strap only: a Health Connect grant no longer starts the 3-minute feed | the strap disclosure stays true; one source of "live" | `healthLaneServices.ts`, `liveHr.ts` (J5); B2's P2 live sentence | low | high | a Health Connect-only person loses near-live sessions: a product cut |
| **B. Both, disclosed: the Health Connect row says it updates every few minutes while a session runs. A strap Disconnect revokes the shared `whr_` token only when no lane uses it** | keeps the product for Health Connect-only people | the same files, plus the adapter's revoke rule and R copy | low | high | copy drift: pinned by the lane-rule test |
| C. One credential per lane | clean separation | backend token model (J3, T8) | medium | medium | a wider change at the cutover |

Recommend B. The strap disclosure's v1 line "only from the strap you choose" is dropped.
- (R2, item 116; RA-127) Item 116 keeps both lanes possible, so B stands. It needs a DEC-142 record. The spec's copy is redrafted for B, and the lane-rule test is written against that record.

- **P6-H (R2; non-legal, the orchestrator's, with compliance on the copy; CA-B3W1-02): what the disclosure says about the screen off.** At the dispatch SHA the app declares no foreground service and `liveHr.ts` does not handle `AppState`. So whether the strap keeps streaming with the screen off depends on Android stopping the process.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Stop the stream when the app leaves the foreground; the copy says "only while Kokonada is open" | deterministic and true | `liveHr.ts` (J5) | none | high | a run with the phone in a pocket loses live heart rate: a product cut against item 116's "works as planned" |
| B. A foreground service of type `connectedDevice` | streams reliably with the screen off | J6 manifest and a native service, a Play foreground-service declaration (compliance), a persistent notification against DEC-064's "never" | medium | medium | a store review and a ruling conflict |
| **C. No code change. The sentence is written from G11P evidence and holds whatever Android does: it can keep streaming with the screen off while music plays, until Android stops it** | true on every device; no new permission or declaration | R copy only | low: a TASKS row to revisit B after v1 | high | a vaguer sentence; compliance judges whether it meets CMP-078 at G5 |

Recommend C.
=== END P6 charter ===

=== BEGIN P8 charter ===
# P8 charter: Archive (tab `P8.archive`) (B3, G0, wave 1; round 2 (R2))

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. The SHAs read, the line-reference rule, the "(W1)" mark and the "(R2)" mark are as in `docs/design-v2/pages/B3/P5/charter.md`. G0 inputs: as P5, with `docs/design-v2/pages/B3/P8/row.md` (planned).

## 0. B3 common rules
`docs/design-v2/pages/B3/P5/charter.md` §0, identical for all five pages.

## 1. Page
**ONE JOB:** the designer's ONE JOB line (draft: show past moments as they began them, when, and whether from their own points or from heart rate, and let them begin again from one, never naming a guess as a fact).

**Page entry:** `mobile/KokonadaHealth/src/pages/P8/ArchivePage.tsx`. It is a main tab. It lays out between P1's chrome rects, which include the shell's notice slot (the policy notice and the link notice on `main`) and the strip above the NavBar.

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P8/ArchivePage.tsx`
- `mobile/KokonadaHealth/src/pages/P8/route.ts`
- `mobile/KokonadaHealth/src/pages/P8/archiveFeed.ts`
- `mobile/KokonadaHealth/src/pages/P8/archiveFormat.ts`
- `mobile/KokonadaHealth/src/pages/P8/archiveParse.ts` (W1, RA-114)
- `mobile/KokonadaHealth/src/pages/P8/SessionRow.tsx` (the page-specific component, F10 group H, G8 at P8)
- `mobile/KokonadaHealth/src/pages/P8/MomentMark.tsx` (W1, P8-D B: a small static lens of the person's own points)
- `mobile/KokonadaHealth/src/pages/P8/copy/keys.ts`
- `mobile/KokonadaHealth/src/pages/P8/__tests__/`
- `mobile/KokonadaHealth/src/design/lab/pages/P8/scenes.tsx`
- `mobile/KokonadaHealth/src/design/lab/pages/P8/fakeArchivePort.ts`

**SHARED BASE:**
- COMMON, verbatim:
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
- COPY BASE, verbatim:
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
  - (planned) `mobile/KokonadaHealth/src/app/ports/archive.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/archiveAdapter.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`
- (W1, B3D-23) MomentMark's geometry, re-declared from the madge closure at G9: `mobile/KokonadaHealth/src/experience/wheel/wheelGeometry.ts`, and any hero placement-colour module it imports.
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `EmptyState/EmptyState.tsx`
  - `ErrorState/ErrorState.tsx`
  - `InlineNotice/InlineNotice.tsx`
  - `ProgressText/ProgressText.tsx`
  - `Skeleton/Skeleton.tsx`
  - `StatusMark/StatusMark.tsx`
  - `TopBar/TopBar.tsx`
  - `Heading/Heading.tsx`
  - `Button/Button.tsx`
  - `Icon/Icon.tsx`
- (planned, DT-10) icons.
- (W1) `stateVocabulary.ts` leaves P8's SHARED BASE under P8-D B.

## 2. CONTRACT paths
**C-P8-1** (LG, additive to main; J3, J13, J2; not (c)). The `GET /api/sessions` DTO (`backend/app/controllers/sessionsController.js:33-59`) gains `taps:[{x,y}]`.
- (W1, B3D-01, RA-115) Taps are sent only for `manual` rows that are not the placeholder fingerprint (the single `{x:0,y:0}` stored at `backend/app/sockets/biometricHandler.js:1167` for heart rows and for runs with no tap). Live rows and placeholders get `taps:[]`.
- Withdrawal keeps taps (`sessionHealthPolicy.js:43-63`; regulatory finding 10). Erased heart rows have `taps:[]`.
- Test: (planned) `backend/tests/sessionsDtoTaps.test.js`. It covers the heart branch, a run with no tap, and a real tap at the exact centre.

**Adapter strip** (W1, compliance P8). The archive adapter maps to the port only `{id, createdAt, source, taps, erased}`. It drops `tracks`, `trackCount`, `provider`, `contextPrompt`, `activity`, `activityLabel` and `skipCount`, with a static test.
- The DTO's own minimisation (it sends the decrypted note today, `sessionsController.js:45-57`) is a TASKS row for G14.
- (R2, RA-144) The strip is an allowlist. The adapter builds each row from exactly `{id, createdAt, source, taps, erased}` and nothing else, so a field the DTO gains later never reaches the page. Pin: `shadow.archiveAllowlist.test.ts`, which plants a note, a heart value, a track list and an unknown future field. QA-097 is amended to match.

**Pinned and unchanged:**
- no `heartRate` in the DTO;
- tracks hidden past the provider window;
- the erased-live mark (DEC-118, DEC-119);
- keyset paging (`:61-99`).

## 3. Where each displayed field comes from

| Field | Source |
|---|---|
| Row identity (W1, P8-D B) | MomentMark of the row's own `taps` (0–3 beads, static, mirrored under RTL), the time and the source. No state word and no title |
| Source | "From your points" only when real taps exist (`manual`); "From heart rate" on `bio:` rows (`backend/app/services/sessionLabels.js:48-53`). Erased heart rows keep "From heart rate" (DEC-194 item 56). A word plus a glyph, never colour (QA-022) |
| Time | `createdAt` through the COPY BASE's closed formatting (§0.6). Day labels on the fake clock |
| Begin again | P8-A: the row's `taps` → P2 with `seed.taps`. Hidden with the reason said when there are no taps |
| Tracks, note, activity | not shown (P8-B, P8-C) |

## 4. States
- **First load:** a static skeleton, bounded.
- **Populated.**
- **Empty:** a wired action to the Session tab (QA-002).
- **First-load error:** ErrorState with Try again, never shown as empty (QA-003).
- (W1, RA-113) **A refresh that fails while rows exist:** the rows stay, with a quiet note. ErrorState shows only with no rows.
- **Loading more; a load-more error; the end reached.**
- (W1, RA-112; QA-187 proposed) **Refresh on focus:**
  - an epoch cancels older loads;
  - rows are de-duplicated by id;
  - the list is replaced when the new page 1 shares no id with the head;
  - unchanged row objects are kept (QA-151).
- (W1, RA-114) **A bad row fails alone:**
  - an invalid time gives a row with no time; a future time becomes now;
  - taps must be finite, in [−1, 1], one to three, or the row has none.
- **Row presses are single-flight.**
- **Offline:** no device cache (QA-097; CMP-022).
- **Account switch:** the list is discarded (§0.4).
- **Every state:** virtualised; both faces; font 2.0; RTL (digits isolated); reduced motion; battery saver; 320 dp; 600 dp and up.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions and consent:** none to view. Beginning again lands on P2, which owns the AI line and the estimate gate (DEC-055). P8 emits nothing.
  - (R2, item 119) P2's session start also passes the owed-withdrawal gate (`settleOwed()`, B3X-3). P8 needs nothing of its own for it.
- **Providers:** none drawn.
- **Deep link, exported activity, token in a URL, file export:** none.
- **G9:** page.md does not name P8. C-P8-1 reaches the security-auditor through J3.
- **ADR-0005:** no vital. **ADR-0013:** no state word, no tint (REG-082, REG-057).

## 6. Components and copy
- **F10:** EmptyState, ErrorState, InlineNotice, ProgressText, Skeleton (static), StatusMark, TopBar (root), Heading, Button, Icon, ScreenFrame, Text and Announcer.
- **New:** SessionRow and MomentMark (G8 at P8).
- **N:** `archive.heading`, `archive.empty.*`, `archive.error.*`, `archive.more.*`, `archive.row.noStart`, and the time keys.
- **N·G5:** `archive.source.points`, `archive.source.heartRate`, `archive.hint`, `archive.row.begin.hint`.
- **R:** only the plate region words in `archive.row.a11y`, shared with P2's `plate.rim.*`. P8 carries no T11 string.

## 7. Cannot be drawn
- Track metadata (P8-B); notes and watch activity (P8-C).
- An offline archive; search, filter or per-moment deletion.
- A state title or "read as …" (P8-D B).

## 8. Evidence the charter requires
- **Jest:**
  - `shadow.archiveFeedMerge` (RED against v1's race);
  - `shadow.b3AdapterEpoch` (the archive case);
  - the parse fuzz (`createdAt` ∈ {null, '', 'x', 1e20, a future date}; taps ∈ {NaN, 2, 4 entries, missing x} → 0 throws);
  - ArchivePage (a failed refresh with rows → 0 ErrorState);
  - QA-151 render counts on fresh fixtures;
  - MomentMark under RTL;
  - begin-again (P2 receives exactly the row's taps; nothing is emitted before P2's commit);
  - backend `sessionsDtoTaps`;
  - day labels with the clock moved ±1 day and across DST.
  - (R2, RA-144) `shadow.archiveAllowlist`.
- **G11e lab:**
  - every §4 state;
  - 25 rows prepended while scrolled to row 40 keep the first visible id (uiautomator dumps);
  - the Hermes `Intl` probe.
- **X-3:** the handoff to B2's P2; a withdrawal through the API, then a refocus.
- **G11P:** Perfetto on a 200-row fling.

## 9. HALTs (draft list for `docs/design-v2/pages/B3/gates.json`)
- (R2, CA-B3W1-08) CMP-022, CMP-086. CMP-008 is removed: under P8-B and the allowlist, P8 draws no Spotify content, link or attribution slot. It still closes through OPS-501 for P3, and returns to P8 if any track metadata ever does.
- H-B3-1 is closed by X1-B.

## 10. Forks (all non-legal; the orchestrator's)
**P8-A: beginning again.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. P8 emits `emotion_update` and `request_playlist` | one tap | P8 becomes a socket emitter | it bypasses the AI line and the estimate gate | medium | a generation with no AI notice |
| **B. Open P2 with `seed.taps`; the person commits on P2** | correct by construction | C-P8-1, P2's route params (B2), the `PageRoutes` augmentation | low | high | a row without taps hides the action |
| C. No beginning again | none | none | the plan's "re-tune" unmet | high | — |

Recommend B. P2 holds or refuses a seed while generating (RA-115, a B2 condition).

- **P8-B: no track metadata** (recommended; compliance requires it).
- **P8-C: no note and no watch activity** (recommended).
- **P8-D (W1; the designer's new fork): row identity.**
  - A. "Read as …" titles: R, T11, through `stateVocabulary.ts`, with DEC-058 and DEC-060 recorded first.
  - **B. The person's own points (MomentMark), the time and the source, with no state word** (recommended; regulatory: no objection; resilience: agree).
  - B removes T11 and every OPEN DEC from P8 (regulatory brief).
=== END P8 charter ===

=== BEGIN P9 charter ===
# P9 charter: You and Vault (`P9.you`, pushed from the TopBar avatar) (B3, G0, wave 1; round 2 (R2))

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. The SHAs read, the line-reference rule, the "(W1)" mark and the "(R2)" mark are as in `docs/design-v2/pages/B3/P5/charter.md`.
- G0 inputs: as P5, with `docs/design-v2/pages/B3/P9/row.md` (planned).
- Also: `docs/design-v2/pages/B1/P1/charter.md` §7, on the age-consent withdrawal and the shared reader; DEC-194 item 84; DEC-196 (item 84's surface); and, not yet in the repo, the owner's item 106, which rules that surface himself (P5 §0.9).
- (R2) Item 106 is now on main at `5d36d02`. Items 113, 119 and 123 are in no repo file (P5 §0.9).

## 0. B3 common rules
`docs/design-v2/pages/B3/P5/charter.md` §0, identical for all five pages.

## 1. Page
**ONE JOB:** the designer's ONE JOB line. Scope: a person's rights come first (withdraw, download, delete, the route to the other rights, and the withdrawal of the age consent), each as easy as the choice that made it, saying plainly what goes and what stays. Connections and preferences come after.

**Page entry:** `mobile/KokonadaHealth/src/pages/P9/YouPage.tsx`

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P9/YouPage.tsx`
- `mobile/KokonadaHealth/src/pages/P9/route.ts`
- `mobile/KokonadaHealth/src/pages/P9/youModel.ts`
- `mobile/KokonadaHealth/src/pages/P9/rightsMachine.ts`
- `mobile/KokonadaHealth/src/pages/P9/copy/keys.ts`
- `mobile/KokonadaHealth/src/pages/P9/__tests__/`
- `mobile/KokonadaHealth/src/design/lab/pages/P9/scenes.tsx`
- `mobile/KokonadaHealth/src/design/lab/pages/P9/fakes.ts`

**SHARED BASE:**
- COMMON, verbatim:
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
- COPY BASE, verbatim:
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
  - (planned) `mobile/KokonadaHealth/src/app/ports/account.ts` (identity, export, deletion, logout, `openLegalDoc` bound to P1's `ShellPorts.links.openLegalDoc`, and the contact open)
  - (planned) `mobile/KokonadaHealth/src/app/ports/consent.ts`
  - (planned) `mobile/KokonadaHealth/src/app/ports/preferences.ts` (B3X-2)
  - (planned) `mobile/KokonadaHealth/src/app/adapters/accountAdapter.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/consentAdapter.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/preferencesAdapter.ts`
  - (planned) `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`
- (R2, B3X-3) Below the adapters: (planned, held branch) `mobile/KokonadaHealth/src/health/consentOwedWithdrawal.ts`.
- Bound, read-only: `mobile/KokonadaHealth/src/legal/legalLinks.ts`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `Avatar/Avatar.tsx`
  - `TopBar/TopBar.tsx`
  - `ListRow/ListRow.tsx`
  - `Toggle/Toggle.tsx`
  - `RightsActionGroup/RightsActionGroup.tsx`
  - `Dialog/Dialog.tsx`
  - `Button/Button.tsx`
  - `IconButton/IconButton.tsx`
  - `Icon/Icon.tsx`
  - `InlineNotice/InlineNotice.tsx`
  - `ProgressText/ProgressText.tsx`
  - `StatusMark/StatusMark.tsx`
  - `ReservedSlot/ReservedSlot.tsx`
  - `Heading/Heading.tsx`
  - `Link/Link.tsx`
- (planned, DT-10) icons.
- (W1) The legal reader is P1's route (`P1.legalDoc`). P9 calls `openLegalDoc` and imports neither `LegalReader` nor `src/legal/documents/**`.

## 2. CONTRACT paths
**C-P9-1** (LG, additive; J5 `backend/app/services/privacy/userDataExport.js`, J3 `backend/app/controllers/gdprExportController.js`; compliance named on the PR). It starts after L0 records DEC-067 (T9).
- A plain-language summary: categories, counts and date ranges.
- (W1, item 52) Deviation flags stay in the raw file. In the summary they appear only as a category name, with no warning words.
- BE-041: the state label decrypted.
- Garmin attribution travels with Garmin rows. (W1, H-B3-2) BE-030 and BE-031 land first: today BLE rows and `wearableProvider` (`userDataExport.js:59`) say `garmin`.
- Spotify personal data as stored, with no derived metric and no cover art or audio.
- The Redis scope is stated truthfully.
- (W1, RA-116; QA-186 proposed) Streamed: a cursor per collection, with backpressure, decrypted and never lean. One export at a time per user; a second gets 429 with Retry-After.
  - (R2, RA-116) The one-export lock is shared across instances and expires: a Redis key with a TTL, released in `finally`. An in-process map is per container and outlives a crashed stream.
- `Content-Disposition: attachment` JSON is kept.
- **Tests:**
  - (planned) `backend/tests/userDataExportSummary.test.js`;
  - (planned) `backend/tests/shadow.exportStreamed.test.js`;
  - a measured run with a 100k-row fixture before G11P.
  - (R2, RA-116) An export that throws midway releases the lock, tested on a real Redis (`backend/tests/helpers/realRedis.js`).

**C-P9-2** (lane LA; J6, J4). The file save (P9-E A′).
- (planned) `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/export/ExportFileModule.kt` and its registration, plus (planned) `mobile/KokonadaHealth/src/platform/exportFile.ts`.
- `ACTION_CREATE_DOCUMENT`; no storage permission.
- The module streams the GET with the Bearer header into the chosen document. JS never parses the body, and the token is never in a URL (QA-154, T2). How the token is handed to native is the security-auditor's at G9.
- (RA-118) Any file the module created is deleted on a failed write or an orphaned result, which reads as cancelled.
- (RA-93) Fetch and save are one adapter operation under one session epoch: an answer after the session moved opens no dialog and leaves nothing behind.
  - (R2, RA-93) The mechanism: the adapter subscribes to the session-ended event, calls the native cancel once and settles `abandoned`. The native side deletes the file it created. A late `saved` changes nothing.
- (R2, RA-141) The download is bounded by inactivity under a total ceiling (P5 §0.5). Every bound runs the native cancel.
- **Tests:** an `exportFile` wrapper test (a failed write → the file is deleted, `failed.write`), and `shadow.exportCrossAccount.test.ts`.
  - (R2) `shadow.rightsBounded`'s export cases: no byte for T_timeout → the native cancel and `failed.network`; a slow but steady stream past 30 s → `saved`.

**C-P9-3** (the held consent branch; J12, J3). BE-122 and MB-049.
- Withdraw answers once the row is committed.
- Each erasure step is recorded as owed and finished by the daily job (OD-8).
- (W1, RA-119) Every owed step records its withdrawal time and erases only rows written at or before it, whatever a later grant says.
- Files: `backend/app/controllers/consentController.js:58-68` and `backend/app/services/privacy/consent.js:93-238`.
- Tests force one step to fail, then a new grant, then a backfill of old-dated rows.
- (R2) It lands on the same held branch as C-P5-6 and keeps item 118's rule: an owed step never adds the learned-taste purge that C-P5-6 skipped.

**C-P9-4** (W1, reduced: B1's C9 already adds Google `signOut`, `revokeAccess` on deletion, the epoch-scoped clear and prefix removal; J5, J2). It lands after B1's C9 and adds:
- the B3 key families to C9's removal list:
  - `koko.liveHr.<uid>.*`;
  - `koko.prefs.<uid>.*` (`livingBackground`, `hcRead`);
  - the per-uid health sync keys (C-P6-4);
  - `koko.consent.<uid>.owedWithdraw` (P5-F);
- the companion `disassociate()` (C-P6-3) on logout and deletion;
- a time limit on `GoogleSignin.signOut` (RA-120).

Files: `mobile/KokonadaHealth/src/experience/profile/sessionTeardown.ts`, `mobile/KokonadaHealth/src/experience/profile/profileServices.ts`, and C9's test. The deletion test checks that the KV holds no key containing the uid and no `koko-health-*` key.
- (R2, item 119; RR-B3W1-5, RA-130) `koko.consent.<uid>.owedWithdraw` is removed only by the deletion teardown, never at logout. A logout test asserts the marker is still there afterwards. The other families above stay on C9's lists as they are.

**C-P9-5:** B3X-2 (P5 §0.10).

**Pinned and unchanged:**
- `DELETE /api/auth/account`, server-first;
- logout, best effort;
- `GET /api/auth/account/export` with the Bearer header only.

## 3. Where each displayed field comes from

| Field | Source |
|---|---|
| Name and email | `/me` through AccountPort; a monogram only (P9-F). The last good identity for this uid is kept on an offline refocus (RA-120) |
| Health data | ConsentPort: On only for a current grant (MB-050); also Review (stale), Off and unknown. (R2, item 112; RR-B3W1-13) While this uid's owed marker stands, the row shows `you.withdrawing`, runs `settleOwed()`, and never shows On |
| Turn on | → P5 (`enableEstimate`, or `renew` when stale; B3X-1) |
| Withdraw | DEC-073 as ruled: one button and one neutral confirm that is true of the code at M4 (learned taste goes; sessions stay without heart data; notes per OD-10; Health Connect permissions stay). The local feed stops at confirm (MB-049) |
| After a withdrawal | what stays, plus a lasting Manage access link (CMP-072) |
| Download your data | AccountPort.export() → C-P9-2. The description says what the file holds (no "everything" unless Redis is covered) |
| Delete account | confirm (no three-year record; logs outside the cascade) → server-first → P1 `ACCOUNT_DELETED` → P11's notice. (R2, item 123; RR-B3W1-14) The description and the confirm name what is deleted, and say "server logs and messages to the privacy address are kept as the policy says", with no duration |
| (W1, items 84 and 106; DEC-196) Withdraw the age consent | a rights row → one Dialog that says the app cannot be used without the age check and offers account deletion. Its confirming action is the deletion (P9-H A). (R2, item 113; RR-B3W1-16) The Dialog's body is `you.ageConsent.explain` followed by the same R key as the delete confirm's body, one key in two places, so the two cannot drift. Its confirm runs the same deletion machine (one DELETE, RA-117's re-read) and carries the open guard (P5 §0.7) |
| (W1, REG-050) Other rights | a contact row: correction, objection and complaint, through the bound `legal.privacyContact` (item 22: privacy@kokonada.com). `openURL` gets exactly the constant, and a rejection shows the address as selectable text (no `canOpenURL`) |
| Log out | → P1 `LOGGED_OUT` (the age attestation goes with the session record, B1 C9) |
| Connections | a summary row from C-P6-1's lanes (never `biometricProvider`) → `P6.integrations` |
| Living background | Toggle plus its disclosure beside it (DEC-141; item 54: the field responds to the points and, for a person who consented, to the state estimate) → PreferencesPort. (R2, CA-B3W1-09) The disclosure is true only once BE-264 and BE-266 are green (P5 §0.13) |
| Privacy policy, terms | `openLegalDoc('privacy' | 'terms')` → P1's in-app reader (DEC-194 items 88 and 89) |
| About | → `P14.about` |

## 4. States
- **Identity:** pending; loaded; failed (with retry); offline (network actions hidden, with the reason said; Log out still works).
- **Consent:** never granted; current; stale; unknown.
  - (R2, item 112) owed: a withdrawal is waiting to be sent (`you.withdrawing`, never On).
- **Withdraw:** confirm → withdrawing (bounded) → done (what stays). Failed, lost or timed out → re-read the status: if withdrawn, done; otherwise failed with retry. A partial server erasure still reads done.
- **Download:** idle → preparing → the save dialog → saved, cancelled (silent), or failed (network, 5xx, 429, write failed, too large).
- **Delete:** confirm → deleting → success, or a lost or timed-out answer → re-read `/me` with `hasSession()` (RA-117). Gone → the deletion teardown and `ACCOUNT_DELETED`; present → failed, the session kept.
- **Age consent:** the explainer Dialog → Cancel, or the deletion path above.
- **One right at a time.** Deletion is exclusive.
- (W1, P9-I) **Log out while a right runs:** an export is cancelled (its bytes dropped, any orphan deleted); a running withdrawal or deletion is awaited up to T_timeout, then logout proceeds.
  - (R2, RA-130; item 119) A standing owed withdrawal counts as a running withdrawal: `settleOwed()` runs first, bounded by T_timeout, before `POST /api/auth/logout`. If it fails, the marker stays and logout proceeds.
- **Dialogs:**
  - the body scrolls inside a maximum height;
  - the title and actions stay pinned;
  - the scrim ignores taps for the close fade plus 300 ms (RA-99).
  - (R2, RA-135) the actions ignore presses until the open fade ends plus 300 ms, and a confirm runs at most once per open (P5 §0.7).
- **Living background:** on (default) or off. A failed write is checked (SecureStore returns false), kept in memory and retried at the next foreground.
- **Order:** rights before preferences in reading and focus order (QA-153). Withdrawal taps ≤ grant taps (QA-152).
- **Re-read on focus.** An account switch drops everything (§0.4).
- **Every state:** both faces; font 2.0; RTL (email isolated; the Toggle mirrors); reduced motion; battery saver; 320 dp; 600 dp and up.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none. Manage access is an intent. No notification settings (DEC-064).
- **Consent:** P9 withdraws the health consent, opens P5 to grant, and hosts the age-consent withdrawal (items 84 and 106). No withdrawal record is kept for the age consent; deletion erases its record with the account.
- **Providers:** the Kokonada backend; Google (sign-out); Health Connect (the settings intent); the person's mail app.
- **Deep link, exported activity, token in a URL:** none.
- **File export: yes.** Decrypted data is never in a store, page state or a log (T1), and goes only to the chosen destination. The security-auditor at G9.
- **ADR-0005:** nothing is rendered; the export is the sanctioned route (Arts 15 and 20). **ADR-0013:** the disclosure describes the screen effect only.

## 6. Components and copy
- **F10:** RightsActionGroup, ListRow, Toggle, Dialog, Avatar, TopBar, InlineNotice, ProgressText, StatusMark, ReservedSlot, Link, Button, IconButton, Icon, Heading, ScreenFrame, Text and Announcer. No page-specific component.
- **N:** `you.title`, `you.section.connections`, `.preferences`, `.about`, `you.logout`, `you.retry`, `you.error.*`, `you.livingBackground.label`.
- **N·G5:** `you.section.yourData`, `you.withdrawing`, `you.health.turnOn`, `you.manageAccess`.
- **R:**
  - `you.health.status.*`, `.desc.*`;
    - (R2, RR-B3W1-12) `.desc.on` names every purpose P5's document names, or points to them in one clause;
    - (R2, RR-B3W1-7; P5 §0.13) `.desc.off` lists what mood only does rather than stating a classification, and never names learning from skips in v1;
  - `you.withdraw.label`, `.confirm.*`, `.done`, `.failed`;
  - `you.export.label`, `.desc`;
  - `you.delete.label`, `.desc`, `.confirm.*`, `.failed`;
  - `you.ageConsent.label`, `.explain` (W1);
    - (R2, item 113) the age Dialog reuses `you.delete.confirm.body`, with no second spelling;
  - `you.rights.contact` (W1);
  - `you.livingBackground.disclosure`.
- **Dropped:** `you.withdraw.confirm.noRegrant` (regulatory finding 15).
- **Bound:** `legal.privacyContact`.
- (R2, RR-B3W1-17) Truth freeze: `you.withdraw.done` needs C-P9-3 (BE-122); `you.health.desc.stale` needs BE-123 (item 45); the notes clause needs DAN-133 and BE-266. G12F re-checks each line at the cutover head.

## 7. Cannot be drawn
- "How adventurous" (no route); an in-app language picker (P9-D).
- A remote photo.
- The web deletion URL (CMP-082).
- Per-purpose withdrawal (item 21).
- An objection item beyond the contact row (REG-055, OPS-449).
- The export's summary wording (held).
- A real save before C-P9-2.
- (R2, item 123) A retention period for server logs.

## 8. Evidence the charter requires
- **Jest:**
  - `shadow.exportCrossAccount`, `shadow.rightsBounded`, backend `shadow.exportStreamed`;
  - `shadow.b3AdapterEpoch` (the identity case); the `exportFile` orphan test; the owed-erasure test (RA-119);
  - `rightsMachine`: one right at a time; logout per P9-I; QA-152 (2 taps to withdraw, 2 to grant, 2 for the age-consent withdrawal); QA-153;
  - C-P9-4's order and keys; {granted, stale} reads stale;
  - the Living background table; QA-154; MB-049 (the feed stops before the POST);
  - the Dialog at font 2 with a 260-character body; the tap-through test.
  - (R2) `shadow.dialogOpenGuard` (Delete, age consent, Withdraw); `shadow.fieldViewEnabled`; `shadow.owedWithdraw`'s RA-130 case (logout sends the owed withdrawal before `POST /api/auth/logout`); a `youModel` row (an owed marker with the server answering granted → `you.withdrawing`, never On); a catalog test that the age Dialog and the delete confirm render the same body key; the logout test that keeps the marker (C-P9-4).
- **G11e lab:** every §4 state, including the age-consent Dialog, at 2.0 on 320 dp and on a landscape phone, with a TalkBack order dump.
  - (R2, RA-135) The open-guard double tap on the Delete row and the age-consent row, on `-N320` and `-LS` at 2.0 → no deleting state.
- **X-3** (throwaway accounts, seeded grants):
  - the SAF save on API 34 and 36, plus the orphan case under "Don't keep activities";
  - a withdrawal past the bound;
  - a deletion whose answer is dropped → `ACCOUNT_DELETED`;
  - the two-account export run.
  - (R2) the age-consent deletion; a logout with a seeded owed marker.
- **G11P:**
  - the save on the phone, only after RA-116's measured run, with snapshots of `/api/consent/status` and `/api/auth/me` before and after;
  - Off across P2 and P10;
  - never Withdraw, Delete or the age-consent withdrawal on the owner's account (B3D-02).

## 9. HALTs (draft list for `docs/design-v2/pages/B3/gates.json`)
- CMP-023, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2.
- H-B3-1 is closed by X1-B.
- CMP-043 closes on the owner's Pause & Guide (item 63).
- Whether the shared reader adds CMP-026 to P9 is a round-2 G1 question.
  - (R2, CA-B3W1-11) Answered: CMP-026 is added to P9's list, because P9 shows the privacy-policy row. It closes with P14's.
- (R2, CA-B3W1-12) Compliance is named at G1, G5, G9 and G12 (P5 §0.12).

## 10. Forks
- **P9-D (non-legal): language.** **A. No in-app picker; Android's per-app language through LA's `localeConfig`** (recommended).
- **P9-E (non-legal; with the security-auditor): how the export reaches a file.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A′ (W1). An in-repo SAF module that streams the download itself (C-P9-2)** | no JS parse, no permission, no third party, and the person picks the destination | LA (J6), `src/platform/**` (J4), the token handed to native (G9) | low | high | the token handover; ruled at G9 |
| A. SAF write of a JS-held body | simpler native | the same | the whole export in the JS heap | high | memory on heavy exports (RA-116) |
| B. A third-party file or share dependency | less Kotlin | J7 plus J6 | medium | medium | a cache or content URI that outlives the save |
| C. A one-time download URL | no native work | a new token route (T2, T8) | high | low | health data in browser history |

Recommend A′.

- **P9-F (non-legal): a monogram only.**
- **P9-G (non-legal): the preference stays device-local per account** (B3X-2), with REG-206.
- **P9-H (W1; legal reach of items 84 and 106, the owner's to confirm): the shape of the age-consent withdrawal.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. A separate rights row → one Dialog that explains and confirms deletion (2 taps, the same as Delete)** | "offered on P9" literally; withdrawal as easy as the one tick that gave it, within one step | P9 copy (R) and `rightsMachine` | none | high | the Dialog's body must also carry deletion's what-goes text at budget |
| B. A row → an explainer → the regular delete confirm (3 taps) | reuses the delete confirm | the same | none | high | harder than giving the consent (Art. 7(3) reading) |
| C. No row: a line under Delete | the least UI | copy only | none | high | the withdrawal is not visibly "offered" |

Recommend A (owner question 3).
- (R2) **Closed** by item 113: option A, with the Dialog carrying the delete confirm's what-goes and what-stays text. The named failure mode is met by reusing one body key (§3).

- **P9-I (W1, RA-93; non-legal): Log out while a right runs.** Recommend: cancel an export, and await a withdrawal or deletion up to the bound. A server commit cannot be undone by the client.
  - (R2, RA-130) A standing owed withdrawal is awaited the same way. This adds a retry inside item 119's rule; it does not change what the rule keeps or removes.
=== END P9 charter ===

=== BEGIN P14 charter ===
# P14 charter: About, legal, licences and support (`P14.about` and `P14.licences`, pushed from P9) (B3, G0, wave 1; round 2 (R2))

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. The SHAs read, the line-reference rule, the "(W1)" mark and the "(R2)" mark are as in `docs/design-v2/pages/B3/P5/charter.md`. G0 inputs: as P5, with `docs/design-v2/pages/B3/P14/row.md` (planned).

## 0. B3 common rules
`docs/design-v2/pages/B3/P5/charter.md` §0, identical for all five pages.

## 1. Page
**ONE JOB:** the designer's ONE JOB line. Scope: in one quiet place, what Kokonada is and is not, whose work it is built on, which version this is, and how to reach a person.

**Page entry:** `mobile/KokonadaHealth/src/pages/P14/AboutPage.tsx`. (W1, B3D-17, RA-123) `P14.licences` is a second pushed route of the same page, registered in P1's pushed group at the cutover, with a ROUTE_FIXTURE.

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P14/AboutPage.tsx`
- `mobile/KokonadaHealth/src/pages/P14/route.ts`
- `mobile/KokonadaHealth/src/pages/P14/aboutModel.ts`
- `mobile/KokonadaHealth/src/pages/P14/licences/LicencesView.tsx` (loaded only when `P14.licences` opens)
- `mobile/KokonadaHealth/src/pages/P14/licences/notices.generated.ts`
- `mobile/KokonadaHealth/src/pages/P14/licences/nativeNotices.ts` (W1: the hand-curated native list)
- `mobile/KokonadaHealth/src/pages/P14/copy/keys.ts`
- `mobile/KokonadaHealth/src/pages/P14/__tests__/`
- `mobile/KokonadaHealth/src/design/lab/pages/P14/scenes.tsx`
- `mobile/KokonadaHealth/scripts/licences/generateNotices.mjs`
- `mobile/KokonadaHealth/scripts/licences/__tests__/generateNotices.test.ts`

**SHARED BASE:**
- COMMON, verbatim:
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
- COPY BASE, verbatim:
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
  - (planned) `mobile/KokonadaHealth/src/app/ports/about.ts` (`openLegalDoc`, a mail open, store and settings opens, all through `openURL`, with a rejection mapped to the fallback)
  - (planned) `mobile/KokonadaHealth/src/app/adapters/aboutAdapter.ts`
- Other inputs:
  - `mobile/KokonadaHealth/src/appVersion.ts`
  - (planned, P14-B) `mobile/KokonadaHealth/src/buildInfo.generated.ts`
  - Bound, read-only: `mobile/KokonadaHealth/src/legal/legalLinks.ts`
  - (planned, lane LB; exact names from LB) the per-family OFL texts for Heebo and Bellefair under `mobile/KokonadaHealth/assets/fonts/`
  - P12's mark (names re-declared at G9): `mobile/KokonadaHealth/src/design/v2/components/BrandMark/BrandMark.tsx` and `mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `MedicalDisclaimer/MedicalDisclaimer.tsx` (its content variant, B3D-24)
  - `LegalNotice/LegalNotice.tsx`
  - `Link/Link.tsx`
  - `ListRow/ListRow.tsx`
  - `ReservedSlot/ReservedSlot.tsx`
  - `InlineNotice/InlineNotice.tsx`
  - `TopBar/TopBar.tsx`
  - `Heading/Heading.tsx`
  - `Icon/Icon.tsx`
- (W1, B1 §0.1) `mobile/KokonadaHealth/src/legal/legalCopy.ts` leaves the SHARED BASE. The disclaimer and the consult reminder are `heldCopy` R slots (the P10-E A mechanism). The held branch carries a test that the catalog strings equal `MEDICAL_DISCLAIMER` and `MEDICAL_CONSULT_REMINDER` until G14 retires the v1 file. The draft's finding 16 (the importer pin) no longer applies to P14.
  - (R2, RA-139 b) This is the one rule for the disclaimer: held R slots with that equality test, and no `legalSingleSource.test.ts` importer amendment for P14. The spec aligns to it.
- AiDisclosure leaves the SHARED BASE: no inferred state shows here (P14-N2).

## 2. CONTRACT paths
- **Backend:** none.
- **C-P14-1** (in the slice). The generator.
  - (W1, RA-122) Its output is sorted and byte-identical on every run.
  - A package with no licence text fails it, unless the curated list supplies the text.
  - A CI step bundles the release JS with a source map and fails if any `node_modules` package in `sources` is unlisted, with a planted import.
  - The curated native list is never empty at the cutover: the Spotify App Remote SDK 0.8.0 (Apache-2.0, a LICENSE beside the AAR), the AndroidX and Kotlin NOTICE, rxandroidble, Play services and Skia.
- **C-P14-2** (P14-B; LA or LB). Build info: a generated `buildInfo.generated.ts`, with an "unknown" stub committed. (RA-123) A guard on the built bundle, not the source, proves a release never ships the stub.
- **Pinned:** `src/appVersion.ts:5-7`.

## 3. Where each displayed field comes from

| Field | Source |
|---|---|
| Mark and name | BrandMark (P12) and `brand.wordmark` |
| What it is not | held R slots for the disclaimer and the reminder (Hebrew per OD-3), never truncated |
| What it is | R `about.whatItIs`: no health, therapy, treatment or effect claim, and no work or study framing. (R2, RA-140, item 108) True only once BE-264 and BE-266 are green (P5 §0.13) |
| Version | `APP_VERSION_NAME`, `APP_VERSION_CODE` and the commit (P14-B; QA-164) |
| Privacy policy, terms of use | `openLegalDoc('privacy' | 'terms')` → P1's reader (items 88 and 89; the terms exist by items 30 and 31). Each row shows once its document is bundled (M4) |
| Web deletion | ReservedSlot until hosted (CMP-082). (R2, RA-139 a) Once shown, it opens through `openURL`; a rejection shows `about.link.openFailed` with the address as selectable text |
| Contact | (W1, item 22) the bound `legal.privacyContact` (privacy@kokonada.com), with the R line `about.contact.line`, which also invites misuse reports. `mailto:` carries no personal data; a rejection shows the address as selectable text |
| Controller | R `about.controller`: "Kokonada, operated by ⟦name⟧" in Latin and Hebrew, with no postal address (item 28). (R2, RR-B3W1-19; item 29) It must equal the name on the Play developer account once that account exists (a TASKS row) |
| Accessibility statement | R (DEC-069 as ruled). (W1, item 55) It names "Kokonada's accessibility coordinator" as a role with the privacy address, the adjustments made and a way to report gaps (reg. 35ה), true of the G11e and G12 evidence |
| Garmin™ line | R, in Garmin's own trademark-notice form, only while a Garmin surface ships. (R2, CA-B3W1-06) The form is "Garmin® and Garmin Connect™ are trademarks of Garmin Ltd. or its subsidiaries."; in Hebrew both marks stay in Latin script, bidi-isolated, with their symbols. Whether Garmin's API Brand Guidelines require another form is a G5 item (UNVERIFIED) |
| Open-source notices | `notices.generated.ts` plus `nativeNotices.ts` plus the OFL texts (QA-163; CMP-117, CMP-119) |

## 4. States
- Local and static, always loaded.
- A mail or store open fails → the address shown as selectable text.
- The licence list: long and virtualised. One licence (about 11k characters at 2.0) opens with its full text, never truncated (DSN-037).
- Both faces; font 2.0; RTL, with English licence blocks as LTR-isolated blocks; reduced motion; battery saver; 320 dp; 600 dp and up.
- Offline matters only to the mail and store opens.
  - (R2, RA-139 a) And to the web-deletion link.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions and consent:** none.
- **Providers:** Garmin (a trademark line); the person's mail app.
- **Deep link, exported activity, file export:** none.
- **Token in a URL:** none.
- **ADR-0005 and ADR-0013:** not applicable.

## 6. Components and copy
- **F10:** MedicalDisclaimer (content variant), LegalNotice, Link, ListRow, ReservedSlot, InlineNotice, TopBar, Heading, Icon, ScreenFrame, Text and Announcer, plus P12's BrandMark. No new component.
- **N:** `about.title`, `about.section.*`, `about.version` (ICU), `about.licences.title`, `about.mail.none`.
- **R:**
  - the disclaimer and reminder slots;
  - `about.whatItIs`, `about.contact.line`, `about.controller`;
  - `about.accessibility.statement`;
  - `about.garmin.tm`;
  - `about.webDeletion.label`.
  - (R2, regulatory P14 slots) `about.terms.label`.
- **Bound:** `legalLinks.ts` and `legal.privacyContact`.
- (W1) `about.link.openFailed` is dropped: the documents open in the in-app reader.
  - (R2, RA-139 a) It is kept, for the web-deletion link only. The documents still open in the reader.

## 7. Cannot be drawn
- The documents before M4; the web deletion URL.
- The commit until P14-B lands.
- A font list naming General Sans (CMP-120).
- Gradle-only notices left off the curated list.

## 8. Evidence the charter requires
- **Jest and CI:**
  - the about port (a rejection → the address shown; exact equality of the mailto);
  - `generateNotices` (two runs byte-identical; a planted package with no licence fails);
  - the bundle-subset step; the built-bundle stub check;
  - legal Text never sets `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier`;
  - RTL licence blocks;
  - the `P14.licences` fixture pushed and popped 50 times (QA-103).
  - (R2, RA-139 a) the about port's web-link row: a rejection → `about.link.openFailed` and the address.
- **G11e:** every §4 state, on one emulator with a mail client and one without.
- **At the cutover:** the version line against `aapt dump badging` (QA-164).

## 9. HALTs (draft list for `docs/design-v2/pages/B3/gates.json`)
- CMP-026, CMP-081, CMP-120.
- H-B3-1 is closed by X1-B.

## 10. Forks
- **P14-A (non-legal): the source of the notices.** **A′. The release bundle's source map decides; generated from the lockfile, plus a curated native list, byte-stable** (recommended, RA-122).
- **P14-B (non-legal): the commit in the version line.** **A. A generated build-info module with a stub, guarded on the built bundle** (recommended).
- **P14-C (legal): closed** by DEC-194 item 22: privacy@kokonada.com, bound through `legal.privacyContact` on the held branch.
- **P14-D (W1; non-legal): licences.** **A pushed route `P14.licences`** (recommended: its own fixture and a lazy load), rather than a Sheet over P14.
=== END P14 charter ===

## Covering note (round 2)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Every charter changed, so all five are returned in full. Every change is marked (R2); text without the mark is round 1's, word for word.

### What round 2 does
- **The owner's rulings applied:**
  - **108:** truth gates on R copy (§0.13).
  - **111:** no B3 Spotify link.
  - **112, 119:** P5-F closed. B3X-3 places the marker and the one gate. Session starts and P5's presentation send the owed withdrawal first. The marker survives logout.
  - **113:** P9-H closed. One body key is shared by the age Dialog and the delete confirm.
  - **114:** Agree only on the M4 head, on the emulator, with the X-3 manifest field. Closes my round-1 owner question 2.
  - **115, 120:** C-P5-3 rewritten:
    - the whole screen above the pair, per intent;
    - the server hashes the archive entry and the client only declares the tuple;
    - the AI line is locked by a lockstep test;
    - a wording-only change adds a revision;
    - the archive stays a `.js` file under J12, so every change needs the owner.
    - The renew erase line is added.
  - **116:** the narrow reading. The strap pipeline and P6-G B stay, and the copy says heart rate goes to the server for music only.
  - **117, 122:** no copy names learning from listening events in v1. The mood-only lines list what v1 actually does.
  - **118:** new C-P5-6. A client `requestId` on each grant, and `compensates` on the withdrawal. The server checks in one atomic call, and skips the learned-taste purge when no health data followed the grant.
  - **123:** the delete copy carries no log duration.
- **Owner questions now closed:**
  - my round-1 questions 1–4 (by items 112, 114, 113 and 115);
  - compliance Q1 (by 116);
  - resilience question 1 (by 116) and question 3 (by 119, plus RA-130's send at logout, which I adopted as a retry inside the rule);
  - regulatory ש13 (116), ש14 (118), ש15 (119), ש16 and ש17 (120), and ש18 (123).

### Findings absorbed, and where
- **Compliance:**
  - CA-B3W1-01: P6 C-P6-2 and §5.
  - CA-B3W1-02: P6-G and P6-H.
  - CA-B3W1-03: C-P5-3 and the renew line.
  - CA-B3W1-04: B3X-3.
  - CA-B3W1-05: P5 `preview_only` → `unavailable`.
  - CA-B3W1-06: P14 and §0.8.
  - CA-B3W1-07: §0.9.
  - CA-B3W1-08: P8 §9.
  - CA-B3W1-09: P9 and §0.13.
  - CA-B3W1-10: P6 Garmin row, with a condition on B2's P7.
  - CA-B3W1-11: P9 §9.
  - CA-B3W1-12: §0.12.
- **Regulatory:**
  - RR-B3W1-3, -4 and -5: P5.
  - RR-B3W1-6: P5 §4.
  - RR-B3W1-7 and -8: §0.13, P6 and P9.
  - RR-B3W1-9: 116.
  - RR-B3W1-10: P6 §7.
  - RR-B3W1-12 to -17: P9.
  - RR-B3W1-19: P14.
- **Resilience:**
  - RA-94, RA-97, RA-134, RA-135, RA-140, RA-141 and RA-142: §0.
  - RA-116, RA-93, RA-130 and RA-136: P9 and B3X-2.
  - RA-127, RA-129 and RA-131: P6 and B3X-3.
  - RA-132, RA-133, RA-137 and RA-138: P5.
  - RA-139: P14.
  - RA-144: P8.
  - RA-128: by B3X-1 rule 6 on one phone, and by C-P5-6 plus P5-G across phones.

### Findings not absorbed, and why
- **RA-143 (move `notices.generated.ts` out of P14's slice).** Not absorbed. The SHARED BASE is by definition the page entry's whole import closure, and `LicencesView.tsx` imports the notices. Moving the file would only move it into the SHARED BASE, and J15 binds that the same way. The cost RA-143 names also already exists for every page: `mobile/KokonadaHealth/package-lock.json` is COMMON, so every dependency PR already makes every page's verdicts stale.
- **RA-128's proposed `grantedAt` on `GET /api/consent/status`.** Replaced by C-P5-6's `compensates`. The server decides atomically which grant is meant, and the status DTO does not change.
- **RA-129's placement of the launch retry in B1's boot machine.** Replaced by B3X-3 B. The existing `prodBootstrap.ts:113` step already runs `healthLane.evaluate` at every signed-in launch, so COMMON and B1's verdicts are untouched.
- **RA-126's `shadow.liveHrStaysOnPhone` and QA-192.** Not filed: item 116 rules the narrow reading.
- **RR-B3W1-18 (reg. 35ה coordinator name).** No change: the owner ruled it (item 55). It stays a recorded residual.
- **Spec-side items are the designer's:** RR-B3W1-1, RR-B3W1-2, RA-137's split of the spec's §11, the spec half of CA-B3W1-05, RA-139's spec lines, and the P6-G copy (RA-127). The charters now state the target for each.

### Remaining forks
**Non-legal (the orchestrator's; each needs a DEC-142 record):**

| Fork | Recommendation |
|---|---|
| B3X-1 | C, with six rules (rule 6 new; rule 4 amended) |
| B3X-2 | B′, with `enabled` required |
| B3X-3 (new) | B |
| P5-A | A |
| P5-D | B |
| P6-A | one page with a mode |
| P6-B | B (C only as an owner-only interim) |
| P6-C | A |
| P6-D | C |
| P6-F | status only |
| P6-G | B |
| P6-H (new) | C |
| P8-A | B |
| P8-B | B |
| P8-C | not shown |
| P8-D | B |
| P9-D | A |
| P9-E | A′ |
| P9-F | monogram |
| P9-G | device-local |
| P9-I | cancel the export; await the rest and the owed withdrawal |
| P14-A | A′ |
| P14-B | A |
| P14-D | route |

**Legal (the owner's):**
- P5-G (RA-128): recommend A.
- P5-H (item 118's reach at renewal against item 115): recommend A.

### What I could not verify
- I have no shell, so nothing was run.
- I read main's `DEC-194.md` and `DECISIONS.md` from the main checkout, which matches the dispatch's `5d36d02`; I did not check its HEAD SHA myself.
- **Not checked:**
  - Hermes 0.88.1's Intl members and Web Crypto (moot for the hash now, which the server computes);
  - whether a Health Connect revocation kills the process;
  - ble-plx connect by address;
  - whether the companion chooser needs location services;
  - Garmin's brand PDFs;
  - whether OPS-516's local backend exists;
  - which of the v1 writers of RewardEvent run in v1 at all (G12F checks the learned-taste lines against the cutover head).
- **Items 108–123 are in no repo file.** Every B3 PR or verdict that presumes them waits for L0.

### Build order (DAG; changes in round 2 only)
1. **T0, L0, owner (c).** Record items 108–123 in DEC-194, the M1 rulings, and the DEC-142 record of the B3 non-legal forks (B3X-3 and P6-H included). File the TASKS rows.
2. **Foundations, before B2's G9.** These run in parallel:
   - the port file with `settleOwed()` and `owed`. B2's P2 charter must name the session-start call; that is a cross-batch condition on B2;
   - the `FieldView` `enabled` prop as a required prop, updating every caller in one PR;
   - F10's Dialog with the open guard.
3. **Squad A3 (to main):**
   - C-P6-4 grows to carry `healthReadGate.ts` and its coverage test;
   - C-P6-2 calls the gate.
4. **Squad G:** C-P9-1 adds the shared, expiring Redis lock.
5. **The held consent branch:**
   - C-P5-6 lands before C-P5-5's client side;
   - `consentOwedWithdrawal.ts` and `consentTextArchive.js` with their lockstep tests;
   - C-P9-3 after C-P5-6;
   - the M4 approval covers the archive entries.
6. **Pages:** unchanged order. P5's lab models the marker and the renew line on fakes.

### TASKS rows owed (the scribe takes the IDs; resilience ids with the `B3·` prefix)
- **Rulings work:**
  - C-P5-6 (item 118), owner (c) on its PR;
  - B3X-3's two files and the gate coverage test;
  - B2's P2 session start calling `settleOwed()` (item 119), on B2's list;
  - the Data safety form's heart-rate row (item 116; J11 and J18);
  - P6-H: revisit a foreground service after v1;
  - L0 recording items 108–123.
- **Residuals:**
  - a reinstall loses the owed marker (P5 §11);
  - the first-grant two-phone erasure (P5 §11);
  - `about.controller` equal to the Play account name (RR-B3W1-19);
  - the Garmin keys' dependency before 12-19 (RR-B3W1-11).
- **Finding rows:**
  - every CA-B3W1, RR-B3W1 and B3·RA finding named above, each with its status;
  - QA-189, QA-190 and QA-191 proposed;
  - the QA-097, QA-155 (the marker kept at logout and removed on deletion) and QA-185 amendments.
- **REG-206 entry:** `koko.consent.<uid>.owedWithdraw`, now holding `{requestId, at}`.

### שאלות לבעלים

1. ‏P5-G: ביטול מתקן כשבינתיים ניתנה הסכמה חדשה.
   - פסקת (פריט 112) שהסימון בטלפון נשאר עד שהשרת מאשר שאין הסכמה.
   - בטלפון אחד זה לא יכול לקרות: כל עוד יש סימון, מסך ההסכמה לא נפתח לפני שהביטול נשלח.
   - אבל אם האדם הסכים בינתיים בטלפון אחר, השרת מחזיק הסכמה חדשה. לפי לשון הפסיקה, הטלפון הראשון יבטל אותה, ולפי פריט 115 גם יימחק מה שנאסף.
   - האפשרויות:
     - ‏(א) הביטול המתקן מבטל רק את ההסכמה שהוא בא לתקן. אם יש הסכמה חדשה יותר, השרת לא כותב כלום, והסימון נמחק. (מומלץ)
     - ‏(ב) לפי לשון הפסיקה: הסימון נשאר עד שאין הסכמה, ולכן גם ההסכמה החדשה מתבטלת.
2. ‏P5-H: פריט 118 מול פריט 115 בשלב החידוש.
   - בפריט 115 קיבלת שבחידוש, אחרי שליחה לא ברורה, הביטול המתקן מוחק מדידות, בסיס אישי וטעם שנלמד, והנוסח אומר זאת.
   - בפריט 118 פסקת שביטול של הסכמה שנרשמה באותה בקשה, כשלא הגיע אחריה מידע בריאותי, לא מוחק את הטעם שנלמד.
   - בחידוש התנאי של 118 מתקיים כמעט תמיד, ולכן שתי הפסיקות סותרות לגבי הטעם שנלמד.
   - האפשרויות:
     - ‏(א) פריט 118 חל גם בחידוש: הטעם שנלמד נשמר, והמדידות והבסיס האישי מהתקופה הקודמת נמחקים. הנוסח לפני הסירוב אומר רק את זה. (מומלץ: תקלת רשת מוחקת פחות, וזה קרוב יותר לסירוב רגיל)
     - ‏(ב) פריט 118 חל רק בהסכמה ראשונה. בחידוש הכול נמחק כמו בפריט 115, והנוסח אומר זאת.

Plan ready — approve before implementation.

AUTHORED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3