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
**C-P6-1** (LG, additive to main; J3, J13, J2). `GET /api/integrations/status` (`integrationsController.js:866-893`) gains `lanes:{garmin:{linked}}` (r3, DEC-203 AG4-B3-13 A, build note 11). There is no `liveHr` lane: the strap's status is local (§3).
- It is derived from credentials and never from `wearableProvider`, which the live-HR mint stamps `'garmin'` for any phone (`:757`) and returns as `biometricProvider` (`:887`).
- (RA-111) A response without `lanes` reads as "status unavailable", never as "not linked".
- Test: (planned) `backend/tests/integrationsStatusLanes.test.js`.

**C-P6-2** (W1, grown by RA-104 and RA-108; to main, separate from the batch PR; J5, J11).
- **Files:** `mobile/KokonadaHealth/src/health/bleHeartRate.ts`, `blePermissions.ts`, `liveHr.ts`, `liveHrClient.ts` and `restFallback.ts`.
- **A chosen strap connects by its address** (`connectToDevice`), with no scan.
  - The gate is `BLUETOOTH_CONNECT` on API 31+, and nothing on API 26–30.
  - With no chosen device there is no Bluetooth at all.
  - The first-broadcaster scan path (`bleHeartRate.ts:45-56`) is deleted (MB-020, CMP-114).
- **MB-048** (r3, build note 3, DEC-203 AG4-B3-11). The token rules:
  - a 401 forgets the token and re-mints once at the next allowed push; a second 401 shows refused;
  - a 403 `consent_*` closes the lane, with the typed reason `health.off`;
  - the mint is lazy and single-flight, at the first push the gate allows (B2 C-P2-4).
- (r3, DEC-203 AG4-B3-10 row, RA-146) The strap's states:
  - "Receiving" means the last strap reading on the phone is within DEC-087's limit, independent of any push;
  - "lost" means no reading within that limit;
  - "Refused" shows only after a push was attempted. It clears on the next accepted push or a re-consent;
  - `health.off` may also come from ConsentPort's status read;
  - with Live off and a fresh reading, the strap reads "Connected · Last signal".
- `mobile/KokonadaHealth/src/__tests__/shadow.healthLane.test.ts` names exactly P6's strap adapter as the request site. `mobile/KokonadaHealth/src/__contracts__/deadList.ts:18` drops `requestBlePermissions`.
- **New per-account key:** `koko.liveHr.<uid>.device` (REG-206).
- **Tests:**
  - (planned) `mobile/KokonadaHealth/src/__tests__/shadow.p6StrapChosenOnly.test.ts` (QA-184 proposed);
  - (planned) `mobile/KokonadaHealth/src/health/__tests__/bleHeartRateDevice.test.ts`;
  - the refused-push tests.
- (R2, item 116; CA-B3W1-01, RA-126, RR-B3W1-9) Item 116 rules the narrow reading of item 109. The strap's push to the server stays, to choose music only, under the health consent. (r3, item 124; DEC-203 AG4-B3-11 A) The push runs only while B2's effective Live mode is on, or once on a heart press (C-P2-4's split). While the lane is armed, reading on the phone continues. RA-108's refused-push states stay, and `shadow.liveHrStaysOnPhone` (QA-192) is not filed. The Body number read on the phone is B2's P7.
- (R2, B3X-3) The lane start and the `whr_` mint pass `healthReadAllowed(uid)`.
- (r3, DEC-203 AG4-B3-12, build note 6) `liveHr.ts` gains `AppState` handling. On background, the Bluetooth link stops and the companion association stays. On active, it reconnects by address when armed. No foreground service and no notification (DEC-064).
- (r3, build note 8) This PR is lane PR L2. It lands after L1 (B2's C-P2-4 + the item-124 split + C-P6-4 + `healthReadGate.ts`). No other PR edits `liveHr.ts`, `restFallback.ts` or `healthLane.ts` in parallel.
- (r3, build notes 10 and 12) `connectModel` and `laneOutcomes` rows:
  - paired + Live off + a fresh on-phone reading → receiving ("Connected · Last signal");
  - no reading within the limit → lost;
  - refused only after an attempt;
  - Live on with a 403 consent push → `health.off`;
  - connect mode, the first on-phone reading → resolves after the hold, with 0 `/watch` requests.
- Pin: `mobile/KokonadaHealth/src/__tests__/shadow.liveHrSendsOnlyWhenLive.test.ts` (round-2 resilience co-sign).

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
- (R2, RA-129, B3X-3) The switch and the owed marker are one gate, `healthReadGate.ts` (C-P5-7), which this PR lands, together with `healthLane.evaluate` (`healthLaneServices.ts`) as a gated start. `shadow.healthReadGateCoverage` lists every start. (r3, build notes 4, 7 and 8) It lands in lane PR L1, with B2's C-P2-4 and the item-124 split. The gate also covers the push start and `lane.oneShot()`, and `restFallback.ts` never ticks while `pushDemand` is false.

**Pinned and unchanged:**
- the deep-link format (`integrationsController.js:57-85`);
- the connect token, scoped and burned on use (`backend/app/middleware/auth.js:22-34`);
- Garmin PKCE connect and callback, with its consent check before the backfill;
- Garmin disconnect as a full erasure;
- Spotify disconnect, server-first, except for C-P6-5 below (r3, item 129);
- `DELETE /watch/token`;
- the music fence (`backend/app/services/wearable/garminMusicFence.js:25`, DEC-047).

**C-P6-5** (r3, item 129, CA-B3W2-05; to main; J5; T6, so owner (b) unless an approved plan names the step; it joins CMP-139's HALT).
- File: `backend/app/services/privacy/spotifyErasure.js`, plus `backend/app/services/privacy/providerContentErasure.js` if that is where the session fields are cleared.
- A Spotify disconnect also erases the skip fields recorded on Spotify sessions (Spotify Developer Policy I.1.2).
- The header comment (`:10`, "Kokonada's own record of each moment (mood, taps, activity, skips) stays") changes with it.
- G9 names the fields from the models at the head.
- Test: a seeded Spotify session with skips → none after `purgeSpotifyData`; a YouTube session's skips are unchanged.
- It lands before the owner's item-59 disconnect.

## 3. Where each displayed field comes from

| Field | Source |
|---|---|
| Mood-only choice | the model, then P1's flags port, which resolves the gate. Equal geometry, with no default selected (QA-144, REG-068) |
| Health Connect row | `checkAvailability` (not installed and "needs update" are distinct states), `getGranted` compared with the requested set (partial = a strict subset, CMP-071), the read switch (C-P6-4), and consent from ConsentPort |
| Strap row | (r3, AG4-B3-13 A, build note 11) local only: the `koko.liveHr.<uid>.device` key and the last strap reading on the phone (states per C-P6-2), and the chosen device's sanitised label (RA-111: control and bidi characters stripped, at most 32 characters, isolated). Never labelled Garmin |
| Garmin Connect row | `integrations` only, under "More readings", with its description line (B3D-10). Absent from `connect` mode. Linked state from C-P6-1. The tile is a placeholder until Garmin's written word (item 60). (R2, CA-B3W1-10) "Shown on Body" in `connect.garmin.desc` is true only if B2's P7 ships the person's Garmin values with Garmin attribution and the "Body Battery™" form; otherwise that clause drops. No Garmin surface passes G5 until Garmin's brand PDFs are read. (r3, CA-B3W2-04; CMP-060) In every build beyond the lab with no official tile from the asset manifest, the "More readings" section and the Garmin block are absent, with no `unconfigured` row. CMP-052's 30-day notice still applies before any Garmin data appears |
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
  - (R2, RA-131) If X-3 shows that a revocation in Settings kills the process, the revoked state is derived at boot instead of on foreground. (r3, AG4-B3-15, build note 12) It reads the existing `koko.liveHr.<uid>.link` (`liveHrSwitch.ts:26`): linked here ∧ `getGranted` empty → revoked. The stored requested set is the static manifest list and cannot tell revoked from never granted. No new key and no REG-206 entry.
  - (R2, item 112; B3X-3) An owed withdrawal standing for this uid: the row says reading is paused until it is sent, and offers no Set up; P5 sends it first when the person tries.
- **Strap:**
  - Bluetooth unsupported; off; Location services off where the chooser needs it;
  - disclosure → `BLUETOOTH_CONNECT` (API 31+) → chooser: cancelled, nothing found, or chosen;
  - connecting; receiving; (r3, DEC-203 AG4-B3-10 row) connected · last signal (Live off, with a fresh reading on the phone); refused (health.off, only after a push was attempted); lost;
  - disconnect → confirm (true of the code: unpairing erases nothing, readings keep the 90-day TTL) → forget the device and `disassociate()`. Under P6-G B the shared token is revoked only when no lane uses it.
- **Garmin:**
  - unconfigured (`error=garmin_unconfigured`), (r3, CA-B3W2-04) in the lab and on X-3 only;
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
- (r3, RA-150) The disclosure Dialogs `connect.hc.disclosure` and `connect.strap.disclosure` carry the open guard too. A double tap on Set up or Pair within 100 ms → 0 chooser calls and 0 Health Connect sheets.
- **Every state:** both faces; font 2.0 (actions move below the text from 1.3; dialogs scroll, RA-99); RTL; reduced motion; battery saver; 320 dp; 600 dp and up.

## 5. OS-permission sequence (binding order)
1. **Health Connect:** a tap → the availability check → ConsentPort (fresh pre-check) → on `proceed`, the disclosure if P5 short-circuited → `requestHealthPermissions()` for the missing manifest types only. Never at boot (H2-8), and never before `proceed` (QA-099). (r3, item 130) After that, the Health Connect history sync continues under the health consent. Item 124 does not reach it, and the consent text and the Data safety form say so.
2. **Strap:** a tap → consent (P5) → the R disclosure (CMP-078; it says whether streaming continues in the background) → `BLUETOOTH_CONNECT` on API 31+, right after the disclosure → the chooser (no SCAN, no Location) → connect by address → readings on the phone. (r3, item 124, build note 3) No token is minted at pairing. The live-HR token, which the server gates on consent, is minted at the first push the gate allows. Pushes run only while Live is on, or once on a heart press.
   - (R2, item 116) The stream goes to Kokonada's server only to choose music, under the health consent. The disclosure says so, and that readings are kept for up to 90 days (§0.13). Its background sentence follows P6-H. (r3) P6-H is A: nothing is sent while Kokonada is in the background. What the disclosure says, the background sentence included, is the owner's at M4 (`OPS-595`, `OPS-589`; DEC-194 item 134).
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
    - (r3, items 124 and 130; CA-B3W2-03) It says that the history is synced under the health consent (item 130), and that the near-live fallback sends only while Live is on (item 124). Its wording is the owner's at M4 (`OPS-595`).
  - `connect.hc.read.desc`;
  - (R2, RR-B3W1-8) `connect.hc.disclosure.*`: names every purpose P5's document names, or points to them in one clause;
  - `connect.strap.desc` and `connect.strap.disclosure.*`;
    - (R2, item 116; CA-B3W1-02) They say that heart rate is sent to Kokonada's server only to choose music, under the health consent, and kept for up to 90 days. The v1 phrase "only from the strap you choose" is dropped (P6-G B). The background sentence follows P6-H. (r3, item 124, CA-B3W2-03, DEC-203 AG4-B3-12) The trigger they name is item 124's: Live on, or a heart press. The background sentence states that nothing is sent while Kokonada is in the background (P6-H A). The words are the owner's at M4 (`OPS-595`, DEC-194 item 134).
  - `connect.garmin.desc`, `.unconfigured`, `.consentOff`, `.error`;
  - `connect.disconnect.strap.*`, `.garmin.*`, `.spotify.*`;
    - (R2, RR-B3W1-10) `.spotify.*` also says what stays: Kokonada's own record of each moment (`backend/app/services/privacy/spotifyErasure.js:10`). Its "deletes the Spotify data it holds" covers Kokonada-side disconnects only (CMP-139).
  - `connect.spotify.unavailable`, `connect.youtube.unavailable`;
  - `connect.health.off`, `.stale`.
- (r3, DEC-203 "Not ruled here") Open for the owner at M4:
  - `OPS-593`: `connect.health.stale`;
  - `OPS-595`: the trigger, baseline and estimate in `connect.hc.desc` and the strap lines;
  - `OPS-596`: `connect.disconnect.garmin.body` and BE-031;
  - `OPS-597`: `connect.strap.locationOff` and `connect.moodOnly.desc`.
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
  - the per-uid sync keys; the lane-rule test (P6-G), with item 124's cases (r3, AG4-B3-14): the Health Connect fallback and the strap send nothing with Live off, and send with Live on or on a heart press;
  - the `connectModel` rows (RA-111);
  - QA-144 (mood only takes no more steps than a wearable, with equal geometry);
  - backend C-P6-1 (a Bluetooth mint's `'garmin'` stamp → `garmin.linked` false).
  - (R2) `shadow.healthReadGateCoverage`; `shadow.owedWithdraw`'s RA-129 case (a standing marker → 0 `readRecords`, 0 `whr_` mints, 0 Garmin `ct`); `shadow.dialogOpenGuard` on each Disconnect and (r3, RA-150) on each disclosure Dialog; (r3, RA-146) `shadow.liveHrSendsOnlyWhenLive` and C-P6-2's `connectModel` rows.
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
  - (R2, P6-H; r3, DEC-203 AG4-B3-12, build note 9) Live off for 10 minutes with a strap paired → 0 `/watch/hr` requests, and Body shows the on-phone number. Screen off with Live on → 0 pushes after the background edge, and pushes resume on return.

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
- (r3, item 124, build note 4) Under item 124, the Health Connect lane's 3-minute push runs only while Live is on. So the intent of "updates every few minutes while a session runs" becomes "while Live is on". The words are the owner's at M4 (`OPS-595`).

- **P6-H (R2; non-legal, the orchestrator's, with compliance on the copy; CA-B3W1-02): what the disclosure says about the screen off.** At the dispatch SHA the app declares no foreground service and `liveHr.ts` does not handle `AppState`. So whether the strap keeps streaming with the screen off depends on Android stopping the process.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Stop the stream when the app leaves the foreground; the copy says "only while Kokonada is open" | deterministic and true | `liveHr.ts` (J5) | none | high | a run with the phone in a pocket loses live heart rate: a product cut against item 116's "works as planned" |
| B. A foreground service of type `connectedDevice` | streams reliably with the screen off | J6 manifest and a native service, a Play foreground-service declaration (compliance), a persistent notification against DEC-064's "never" | medium | medium | a store review and a ruling conflict |
| **C. No code change. The sentence is written from G11P evidence and holds whatever Android does: it can keep streaming with the screen off while music plays, until Android stops it** | true on every device; no new permission or declaration | R copy only | low: a TASKS row to revisit B after v1 | high | a vaguer sentence; compliance judges whether it meets CMP-078 at G5 |

Recommend C.
- (r3) **Re-ruled A** (DEC-203 AG4-B3-12; the owner's own ruling by item 135). Under item 124 nothing is sent once Kokonada leaves the foreground. So the strap's Bluetooth link stops on background and reconnects by address on return (C-P6-2). No foreground service, no Play declaration and no notification (DEC-064). The round-1 recommendation of C is withdrawn. The disclosure sentence is the owner's at M4 (`OPS-595`).
