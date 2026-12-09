# P9 charter: You and Vault (`P9.you`, pushed from the TopBar avatar) (B3, G0, wave 1; round 2 (R2))

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. The SHAs read, the line-reference rule, the "(W1)" mark and the "(R2)" mark are as in `docs/design-v2/pages/B3/P5/charter.md`.
- G0 inputs: as P5, with `docs/design-v2/pages/B3/P9/row.md` (planned).
- Also: `docs/design-v2/pages/B1/P1/charter.md` §7, on the age-consent withdrawal and the shared reader; DEC-194 item 84; DEC-196 (item 84's surface); and, not yet in the repo, the owner's item 106, which rules that surface himself (P5 §0.9).
- (R2) Item 106 is now on main at `5d36d02`. Items 113, 119 and 123 are in no repo file (P5 §0.9). (r3) #317 records them, with items 124 to 135 (P5 §0.9).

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
  - (r3, AG4-B3-18, build note 21) (planned) `mobile/KokonadaHealth/src/app/ports/integrations.ts` and (planned) `mobile/KokonadaHealth/src/app/adapters/integrationsAdapter.ts`, for Manage access and the Connections summary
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
  - (r3, AG4-B3-18) `Skeleton/Skeleton.tsx` (the pending identity)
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
- Garmin attribution travels with Garmin rows. (r3, CA-B3W2-04) CMP-052's 30-day notice applies before any Garmin data appears in the export. (W1, H-B3-2) BE-030 and BE-031 land first: today BLE rows and `wearableProvider` (`userDataExport.js:59`) say `garmin`.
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
| Withdraw | DEC-073 as ruled: one button and one neutral confirm that is true of the code at M4 (learned taste goes; sessions stay without heart data; notes per OD-10; Health Connect permissions stay). The local feed stops at confirm (MB-049). (r3, DEC-203 "Not ruled here") Whether the confirm names learned taste is the owner's at M4 (`OPS-590`, DEC-194 item 133). The notes clause is `OPS-598` |
| After a withdrawal | what stays, plus a lasting Manage access link (CMP-072) |
| Download your data | AccountPort.export() → C-P9-2. The description says what the file holds (no "everything" unless Redis is covered) |
| Delete account | confirm (no three-year record; logs outside the cascade) → server-first → P1 `ACCOUNT_DELETED` → P11's notice. (R2, item 123; RR-B3W1-14) The description and the confirm name what is deleted, and say "server logs and messages to the privacy address are kept as the policy says", with no duration |
| (W1, items 84 and 106; DEC-196) Withdraw the age consent | a rights row → one Dialog that says the app cannot be used without the age check and offers account deletion. Its confirming action is the deletion (P9-H A). (R2, item 113; RR-B3W1-16) The Dialog's body is `you.ageConsent.explain` followed by the same R key as the delete confirm's body, one key in two places, so the two cannot drift. Its confirm runs the same deletion machine (one DELETE, RA-117's re-read) and carries the open guard (P5 §0.7) |
| (W1, REG-050) Other rights | a contact row: correction, objection and complaint, through the bound `legal.privacyContact` (item 22: privacy@kokonada.com). `openURL` gets exactly the constant, and a rejection shows the address as selectable text (no `canOpenURL`) |
| Log out | → P1 `LOGGED_OUT` (the age attestation goes with the session record, B1 C9) |
| Connections | a summary row through IntegrationsPort (never `biometricProvider`) → `P6.integrations`. Garmin comes from C-P6-1's `garmin:{linked}`; (r3, AG4-B3-13 A, build note 11) the strap comes from the local `koko.liveHr.<uid>.device` key and the last on-phone reading |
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
- (r3, DEC-203 "Not ruled here") Open for the owner at M4:
  - `OPS-590`: the withdraw confirm's learned-taste clause;
  - `OPS-593`: `you.health.status.stale`;
  - `OPS-598`: the notes clause;
  - `OPS-599`: `you.rights.desc` and `you.delete.desc`.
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
  - (R2) `shadow.dialogOpenGuard` (Delete, age consent, Withdraw); `shadow.fieldViewEnabled`; `shadow.owedWithdraw`'s RA-130 case (logout sends the owed withdrawal before `POST /api/auth/logout`); a `youModel` row (an owed marker with the server answering granted → `you.withdrawing`, never On); (r3, AG4-B3-19, item 126) a `youModel` row with an owed flag: `settleOwed()` → `superseded`, the flag cleared, a re-read → `granted`, so the row reads On; a catalog test that the age Dialog and the delete confirm render the same body key; the logout test that keeps the marker (C-P9-4).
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
