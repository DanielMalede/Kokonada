# P5 charter: Consent (Art. 9 health data) (B3, G0, wave 1)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`, branch `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. "(planned)" marks a path that does not exist at the dispatch SHA.
- Also read: main at `97549f61a0a600ac7bab96d35ca24b6a77e7e451` (React Native `0.88.1`, `mobile/KokonadaHealth/package.json:22`), and `wip/v2-hero-lab` at `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. Neither branch holds an F10 base component (ListRow, Dialog, Button and the rest). Every F10 part named below is planned.
- Line references were re-read at the dispatch SHA where they carry no other mark: `backend/app/services/privacy/consent.js:29`, `backend/app/services/privacy/consentState.js:15`, `mobile/KokonadaHealth/src/health/consentApi.ts:60`, `mobile/KokonadaHealth/src/legal/legalLinks.ts:15`, `backend/app/controllers/integrationsController.js:498,757,779,887`, `backend/app/sockets/biometricHandler.js:1167` and `backend/app/services/privacy/userDataExport.js:59`. The remaining references come from the 2026-11-24 draft (read at 306b746) or the G1 drafts (read at b4416eb). G9 re-reads them.
- "(W1)" marks a change against the 2026-11-24 draft (`Kokonada-private/design-v2/B3_CHARTERS_architect_2026-11-24.md`).

G0 inputs:
- `docs/design-v2/pages/B3/P5/row.md` (planned);
- the INDEX map row of P5 (`docs/design-v2/registry/INDEX.md`);
- `docs/design-v2/decisions/DEC-192.md` (rulings 6 and 8–17), `DEC-194.md` (items 21–63 and 84) and `DEC-195.md` to `DEC-198.md`;
- the G1 drafts `Kokonada-private/design-v2/B3_PK_compliance_G1_2026-11-25.md`, `Kokonada-private/design-v2/B3_PK_regulatory_G1_2026-11-25.md` and `Kokonada-private/design-v2/B3_PK_resilience_QA_2026-11-25.md`;
- `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` items 104–107. These are not yet in `DEC-194.md` at the dispatch SHA (§0.9).

## 0. B3 common rules (identical in the five B3 charters)

### 0.1 B1 §0 applies by reference
`docs/design-v2/pages/B1/P1/charter.md` §0.1 to §0.7 bind every B3 page unchanged:
- the seam rule;
- lab-only;
- copy and slots, including the RA-121 and RA-158 gate on `regulatedKeys`;
- "always";
- COMMON;
- COPY BASE;
- HALTs.

The rules below only add to them.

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

### 0.3 Lab
- (W1, X1-B, DEC-195) Page lab files live in `mobile/KokonadaHealth/src/design/lab/pages/<Pn>/` and never under `src/pages/`. This closes the compliance draft's H-B3-1 by construction. Compliance re-issues it at the round-2 G1.
- The lab cannot run a B3 flow for real:
  - the lab manifest strips INTERNET, Health Connect, Bluetooth and location;
  - it has no `kokonada://` filter.
  So every lab state runs on stateful fakes.
- (W1, DEC-192 ruling 17; ARCH-307-21 under DEC-194 item 64; OPS-516) Real flows run only on X-3: the real app on an emulator against the local evidence backend, with test accounts and seeded fake grants (ruling 10). G11P runs against production on the owner's own account, and only the items G11P names. The 2026-11-24 draft's fork X-3 is closed by these rulings and is withdrawn.

### 0.4 One session epoch for every B3 adapter (W1, RA-93, RA-94; QA-181 proposed)
- Every adapter call, timer and callback captures `authSession.sessionEpoch()` and the uid when it starts.
- When it settles, it drops its answer unread if either has moved.
- Caches are keyed by uid and cleared at the session-ended event, which B1's boot machine subscribes to (B1 C2).
- Planned helper: `mobile/KokonadaHealth/src/app/adapters/adapterEpoch.ts`.
- Pins: `shadow.b3AdapterEpoch.test.ts` and `shadow.exportCrossAccount.test.ts`.

### 0.5 Bounded calls (W1, RA-96; QA-185 proposed)
- Every port call is bounded inside its adapter by a timer race, never by abort.
- The bound is T_timeout = 30 s, proposed as a DEC-087 value for the orchestrator.
- On timeout:
  - the call settles by a re-read where §4 of the page says so;
  - its latch is released;
  - the late answer is dropped by epoch.
- Pin: `shadow.rightsBounded.test.ts`.

### 0.6 Formatting (W1, RA-97; QA-188 proposed)
- B3 copy formats plurals (Hebrew `two` included), relative times and lists with the COPY BASE's own closed rules.
- It never uses `Intl.PluralRules`, `Intl.RelativeTimeFormat` or `Intl.ListFormat`.
- `DateTimeFormat` is used only with options the G11e Hermes probe confirms.
- Pin: `b3Formatting.noIntl.test.ts`.

### 0.7 B3 carry-over bans (v1 defects that must not be copied)
- No red for a destructive act (v1: `ProfileScreen.tsx:402,405,424,426`).
- No haptic on a consent, legal or destructive act (v1: `ConsentSheet.tsx:143`, `ProfileScreen.tsx:245`, `VaultConsentPanel.tsx:44`).
- No `Alert.alert` for a designed state.
- No shimmer, spinner or RefreshControl.
- No disabled-by-opacity buttons (`VaultConsentPanel.tsx:120,130`).
- No field behind P5, P9 or P14.
- No `Linking.canOpenURL` in pages, ports or adapters (RA-121).
- Pin: `shadow.b3Closures.test.ts` (no haptic, no Alert, no storage, no canOpenURL).

### 0.8 Copy names that are never translated
- "Health Connect", "Garmin Connect", "Kokonada" and the Garmin™ forms (CMP-073, CMP-060, CMP-130).
- "YouTube", never "YouTube Music" (CMP-038).
- They are bidi-isolated in Latin script. Never write "Connect to Health Connect".

### 0.9 Rulings B3 presumes (T9)
- **Recorded at the dispatch SHA:**
  - DEC-192 (rulings 6 and 8–17);
  - DEC-194 items 1–6 and 21–103;
  - DEC-195 to DEC-198.
- **Ruled but not in the repo at the dispatch SHA:** DEC-194 items 104–107 (the private record, Rounds 23 and 24).
  - Item 106 makes item 84's surface (P9, the policy and the privacy contact) the owner's own ruling, replacing DEC-196's orchestrator row.
  - Item 105 opens DEC-200 (Play's age groups), which touches no B3 page.
  - A batch PR or gate verdict that presumes item 106 waits until it is in the repo.
- **Still OPEN at the dispatch SHA** (`docs/design-v2/DECISIONS.md` line numbers). Any B3 PR that presumes them fires T9, owner (c), until lane L0 records the M1 rulings:
  - DEC-089 `:122`, DEC-073 `:106`, DEC-074 `:107`, DEC-067 `:100`, DEC-064 `:97`, DEC-069 `:102`;
  - DEC-053 `:86`, DEC-045 `:78`, DEC-046 `:79`, DEC-058 `:91`, DEC-060 `:93`, DEC-059 `:92`;
  - DEC-061 `:94`, DEC-065 `:98`, DEC-072 `:105`, DEC-075 `:108`, DEC-078 `:111`, DEC-080 `:113`;
  - DEC-044 `:77`, DEC-057 `:90`, DEC-063 `:96`.
  Recording them is J18 and owner (c).
- **The orchestrator's B3 forks** (B3X-1, B3X-2 and each page's non-legal forks) need a DEC-142 record, as DEC-195 to DEC-198 are for B1.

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
5. Callers act only on `proceed`, exactly once, after the modal is gone. `unknown` never leads to an OS ask, whatever a later read says.

Pin: `shadow.consentPortContract.test.ts`, plus one caller table per call site, with 1 OS ask on `proceed` and 0 otherwise (QA-182 proposed). Freeze the port file before B2's G9.

**B3X-2 (non-legal; the orchestrator's): the Living background (DEC-141; DSN-051 "Off means no field anywhere"; DEC-194 item 54).**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Each field page reads the preference | no shared change | P2, P10 and every later field page | the rule enforced N times | medium | one page forgets |
| B. `MotionPorts` gains `livingBackground` and `useMotionPolicy` returns `fieldEnabled` | one point of resolution | `mobile/KokonadaHealth/src/design/v2/motion/ports.ts` and `useMotionPolicy.ts`: COMMON for every page, so B1's build-gate verdicts go stale while B1 builds | low | high | a cascade of re-affirmations across B1 and B2 |
| **B′ (W1). A preferences port `(planned) mobile/KokonadaHealth/src/app/ports/preferences.ts`, read by the field pages only; `mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx` gains an additive `enabled` prop (default true); off draws the ground only, with no lobes and no halos; off and reduced motion compose to off** | one rule, and COMMON untouched | P9 (the switch), P2 and P10 (the readers), `FieldView.tsx` (P10's SHARED BASE: a recorded staleness in B1's batch record, cleared before the cutover under ARCH-307-2 A) | low | high | a field page that forgets the port; a static test lists every `FieldView` caller |

Recommend B′. RA-98 binds it:
- the signal counts as off until it answers;
- the stored default is on;
- the source re-emits on every uid change, reading a synchronous key in the first render.

Pin: a field-preference table (unanswered → off at every tier; on → true; reduced motion plus off → off; a uid change → re-read; subscribe and unsubscribe 50 times → the listener count is back at baseline). The key is `koko.prefs.<uid>.livingBackground`, with a REG-206 entry (J12, owner (c)), removed on deletion. Item 54: the field also responds to the state estimate, only for a person who consented. The disclosure says so (P9).

### 0.11 Socket events and routes (QA-093)
- **Socket events:** none consumed or emitted. `profile_progress` (`integrationsController.js:167,171`) is unreachable under OD-18 and is declared not consumed.
- **Routes consumed through adapters:**
  - consent: `GET /api/consent/status`, `POST /api/consent`, `POST /api/consent/withdraw` (`backend/app/routes/consent.js:11-13`). (W1) P5 also calls withdraw, under DEC-194 item 24;
  - integrations: `GET /api/integrations/status`, `/wearable/status`, `/watch/status`; `POST /connect-token`; `GET /garmin/connect` (browser, `ct`); `DELETE /garmin/disconnect`, `/spotify/disconnect`, `/watch/token`;
  - sessions: `GET /api/sessions`;
  - account: `GET /api/auth/me`, `POST /api/auth/logout`, `DELETE /api/auth/account`, `GET /api/auth/account/export`.
- **Declared not consumed:**
  - `GET /spotify/connect` and its callback (OD-18; item 34);
  - `/spotify/token`, `/play` and `/saved-tracks` (P3's);
  - `/spotify/status` and `/youtube/status`;
  - `/youtube/*` (DEC-122);
  - `POST /hydrate-library`, `POST /apple/push`, `/suunto/webhook`, `/garmin/webhook`, `/watch/hr` (the lane), and `DELETE /wearable/:provider`.

### 0.12 HALTs (DEC-192 ruling 6)
- Each page's list is written by the scribe into `docs/design-v2/pages/B3/gates.json` (planned), as the round-2 compliance G1 states it.
- B3's G1 passes only once the lists are there.
- The draft lists are in each charter's §9.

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

**C-P5-4** (J18). (planned) `mobile/KokonadaHealth/src/legal/consent/consentText.ts` holds:
- `CONSENT_TEXT_PROPOSED`, marked "not in force" and never consentable;
- the approved text at M4;
- `CONSENT_CAPTURE_APPROVED`, false until M4.

The v1 text (`ConsentSheet.tsx:22-77`) is never rendered by v2 (item 58; compliance P5).
- (W1, RA-100) The AI sentence (item 38) is the shared held R key that P10 uses (P10-E A). It is never a second spelling in `consentText.ts`.
- If its wording still matches the `legalSingleSource.test.ts:53-55` spelling pin, the held branch amends that pin to name exactly its files, with a planted third spelling that must fail, under (c).

**C-P5-5** (W1, DEC-194 item 24; J12). Decline after an ambiguous submit.
- The adapter re-reads the status. If a grant was recorded, it posts a withdrawal at once.
- Test: (planned) `mobile/KokonadaHealth/src/app/adapters/__tests__/consentAdapter.declineAfterAmbiguous.test.ts`.
- Its owed-withdrawal marker is fork P5-F.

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
| AI line | the shared held R key (item 38; P10-E A), on the first frame at font 2.0 (QA-126), before any estimate can start from readings |
| Categories | `ConsentPort.categories()`, the exact list a grant sends (CMP-075, REG-030), one-to-one with the Health Connect sheet including past data. No Garmin section while item 23 stands |
| Controller and contact | R slot: ⟦controller⟧ (item 28) and the bound `legal.privacyContact` (item 22: privacy@kokonada.com), as selectable text |
| Version line | `status.currentVersion` as data. It must be a positive safe integer, or the state is `check_error` (RA-101) |
| Decline and Agree | ConsentChoicePair: decline first, equal geometry, type and fill, no primary (DEC-074 as ruled; QA-138). Stacked, both buttons share the taller label's height (RA-103). Shown only from M4 |
| Privacy link | LegalLinks bound to `legalLinks.ts`, outside the document, only while `PRIVACY_POLICY_HOSTED`, at DEC-186's address (MB-142). Inert while submitting |
| Intent framing | route params `{requestId, intent}`, where intent is `connectHealth`, `pairStrap`, `linkGarmin`, `enableEstimate` or `renew` |

## 4. States (QA-137 amended)
- **`idle`, `checking`.** ProgressText after `feedback.progressDelay`, with no shimmer. Bounded (§0.5).
- **`check_error`** (B3D-08): the status read failed or was malformed. Close settles `unknown`.
- **`ready`.** It settles `proceed` and the modal is never presented (B3D-09). (RA-101) `ready` wins over `needs_update`: a current server grant proceeds whatever the client's version.
- **`preview_only`** (W1, item 58; it replaces `capture_unavailable`). Before M4: the proposed text, marked not in force, with no pair and the reason said. Back settles `declined`.
- **`consent_required`, `consent_stale`** (renew framing; old grants stop at the switch).
- **`submitting_grant`.** Single-flight inside the machine; a double Agree sends 1 POST. The foreground re-check is suppressed while it runs (RA-102).
- **`granted_ack`.** `proceed` is delivered only while the app is active (RA-102).
- **`submit_error`.**
  - Retry re-reads first.
  - A 409 re-reads the status and derives `needs_update` from the versions. A 409 on its own is `submit_error`.
- **`declining`** (W1, item 24): Decline from `submit_error` re-reads the status.
  - If a grant was recorded, it posts the withdrawal, then settles `declined`.
  - If that fails, P5-F applies and the request settles `unknown`.
- **`declined`.** It settles `declined` and renders nothing.
- **`needs_update`** (`clientOld` or `serverOld`): only in states that show or record a choice. Nothing is recorded and there is no Retry.
- **Back** (CMP-111: observed, never prevented):
  - before the question is shown → `unknown`;
  - with the question shown → `declined`;
  - during submitting → `unknown`.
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
  - `consent.ack.*`, `consent.needsUpdate.*`;
  - the shared AI key;
  - the controller line.
- **Lab and X-3 only, never in navigation:** `consent.preview.marker`, `consent.version.proposed`, `consent.notice.previewOnly`.
- **Bound:** the privacy-link constants, `PRIVACY_POLICY_HOSTED` and `legal.privacyContact`.

## 7. Cannot be drawn
- An approved text before M4. The v1 text, in any build.
- The Hebrew texts (held branch).
- Per-purpose choices (item 21).
- The Garmin categories (item 23).
- The privacy link before hosting.
- A grant in production before M4 (ruling 8), or at G11P before the cutover merges (item 61).
- Analytics: the plan's "consent refusal rate" is not built.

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
- **G11e lab:** every §4 state in both faces, with TalkBack dumps and bounds at 1.0, 1.3, 1.5 and 2.0, stacked and side by side, LTR and RTL; the pair never sits under 3-button or gesture navigation on API 30, 34 and 36.
- **X-3** (local backend, test accounts):
  - `preview_only` before M4;
  - from the M4-approved head only (item 57 read with item 58, owner question 2): a real grant, a 409 by moving the local version, a withdrawal through the API while P5 is open, airplane mode during submit, and `am kill` during the ack.
- **G11P:** only `ready` on the owner's existing grant (ruling 11). A consent prompt stops item 5, NOT VERIFIED (ruling 16, item 61).

## 9. HALTs (draft list for `docs/design-v2/pages/B3/gates.json`)
- CMP-066, CMP-067, CMP-081.
- H-B3-1 is closed by X1-B; compliance re-issues it at the round-2 G1.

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
- **P5-F (W1; legal, the owner's: consent integrity under item 24): where an owed compensating withdrawal lives while it cannot be sent.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Memory only, retried at each foreground and before any consent-dependent start | no new key | the consent adapter | none | high | process death loses it: the server keeps a grant the person refused, until they withdraw on P9 |
| **B. A per-uid device marker `koko.consent.<uid>.owedWithdraw` (a boolean), written before the first send, cleared on a confirmed withdraw or a re-read that shows no grant, checked before every health-lane start** | "Decline always leaves no consent" survives process death | the consent adapter, the lane start in `healthLaneServices.ts` (J5), a REG-206 entry (J12, (c)), the C9 deletion list | low | high | a stuck marker blocks the health lane until it clears; the next re-read clears it |
| C. Hold the modal until the re-read succeeds | no key | P5 only | none | high | an offline person cannot leave except by back, which is `unknown`, and that is A again |

Recommend B. (Owner question 1.)

## 11. Findings (TASKS rows; none fixed here)
- **The compensating withdrawal of item 24 runs the full withdrawal cascade** (`consent.js:93-238`). In a renew flow it erases data collected under the earlier grant, which a plain Decline would not erase. The copy must say so (R), or the owner rules otherwise (owner question 4).
- **The v1 consent sheet on an installed v1 build** shows "check your connection" on a 409. The remedy is B1's deferred forced-update gate (P1-G).
- **The plan's "consent refusal rate"** (`docs/plans/DESIGN_V2_PLAN.md:278`) conflicts with DEC-030. Record the conflict.
- **`docs/plans/DESIGN_V2_PLAN.md:143`** still describes DEC-089's transition window. The edit is class (a).
