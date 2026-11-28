# P6 charter: Connect services (`P6.connect` at first run, `P6.integrations` pushed) (B3, G0, wave 1)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. The other SHAs read, the line-reference rule and the "(W1)" mark are as in `docs/design-v2/pages/B3/P5/charter.md`. G0 inputs: as P5, with `docs/design-v2/pages/B3/P6/row.md` (planned).

## 0. B3 common rules
`docs/design-v2/pages/B3/P5/charter.md` §0 is identical for all five B3 pages and binds here. It covers B1 §0 by reference, the seam additions, the lab, the session epoch, bounded calls, formatting, the bans, the names, T9, B3X-1, B3X-2, routes and HALTs.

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
| Garmin Connect row | `integrations` only, under "More readings", with its description line (B3D-10). Absent from `connect` mode. Linked state from C-P6-1. The tile is a placeholder until Garmin's written word (item 60) |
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
- **Spotify:** linked → confirm → disconnected; failed (re-read and follow the server); not linked → status only.
- **Offline:** "status unavailable" plus Try again, never empty. Network actions are hidden, with the reason said.
- **Single-flight:** every lane action. A double Set up makes one P5 request; a double Connect makes one `ct`.
- **Account switch:** RA-94 timers and attempts dropped; device keys per uid.
- **Every state:** both faces; font 2.0 (actions move below the text from 1.3; dialogs scroll, RA-99); RTL; reduced motion; battery saver; 320 dp; 600 dp and up.

## 5. OS-permission sequence (binding order)
1. **Health Connect:** a tap → the availability check → ConsentPort (fresh pre-check) → on `proceed`, the disclosure if P5 short-circuited → `requestHealthPermissions()` for the missing manifest types only. Never at boot (H2-8), and never before `proceed` (QA-099).
2. **Strap:** a tap → consent (P5) → the R disclosure (CMP-078; it says whether streaming continues in the background) → `BLUETOOTH_CONNECT` on API 31+, right after the disclosure → the chooser (no SCAN, no Location) → connect by address → the live-HR token, which the server gates on consent → stream.
3. **Garmin:** no OS permission. Consent first (DEC-194 item 51), then the system browser, never a WebView (CMP-102).
4. **Notifications:** never (DEC-064 as ruled).

- Manage access uses `ACTION_MANAGE_HEALTH_PERMISSIONS` with `EXTRA_PACKAGE_NAME` where it is available (UNVERIFIED caller permissions, compliance), or else `openHealthConnectSettings`.

## 6. Providers, links, ADRs
- **Providers:** Health Connect, Garmin (OAuth 2.0 with PKCE), Spotify (status and disconnect only; dormant, item 34), YouTube (status only), and heart-rate straps of any brand. The sentinel runs once for B3.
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
  - `connect.hc.desc` (all five types and about 6 months of history; the origin "Health Connect on this phone");
  - `connect.hc.read.desc`;
  - `connect.strap.desc` and `connect.strap.disclosure.*`;
  - `connect.garmin.desc`, `.unconfigured`, `.consentOff`, `.error`;
  - `connect.disconnect.strap.*`, `.garmin.*`, `.spotify.*`;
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

## 9. HALTs (draft list for `docs/design-v2/pages/B3/gates.json`)
- CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139.
- CMP-021 closes on OPS-501. H-B3-1 is closed by X1-B.
- CMP-023 closes by DEC-194 item 59: the owner disconnects his own production Spotify as the last step, after all tests.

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
- **G11e lab:** every §4 state, at 1.29 and 1.3 for the action reflow, with the dialogs at 2.0 on 320 dp and on a landscape phone.
- **X-3:**
  - the Health Connect sheet on API 34 and 36: grant, two denials into the throttle, dismiss, partial;
  - `garmin_unconfigured` on a local backend with no keys;
  - the spoofed link (`am start ... kokonada://integrations?biometric=garmin` with no attempt → 0 notices);
  - offline;
  - a Spotify disconnect on a throwaway account with a seeded link.
- **G11P:**
  - two straps: only the chosen one streams, and no LE scan starts;
  - out of range → lost within DEC-087's limit;
  - a Health Connect read with the switch off: the access record shows no read;
  - the Garmin round trip, if the keys exist;
  - the live heart rate is the owner's only (item 62);
  - no Disconnect on the owner's account except item 59's final Spotify disconnect, which is the very last act.

## 11. Forks
- **P6-A (non-legal): one page with a `mode`** (recommended). Two pages would duplicate every lane machine.
- **P6-B (non-legal; with the compliance-auditor's reading): the strap chooser.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Keep the first broadcaster | — | — | MB-020 | — | a stranger's heart rate is read (CMP-114, P0) |
| **B. The system companion chooser (C-P6-3) and a connection by address (C-P6-2)** | meets CMP-114; no Location or SCAN ask | LA (J6), `src/health/**` (J5, J11) | low | high | LA slips to the cutover |
| C. An in-app scanned list | no native work | `bleHeartRate.ts` | a Location prompt on 26–30, SCAN on 31+ | high | two look-alike straps |

Recommend B. C only as an owner-only interim, if compliance accepts it at G1.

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
