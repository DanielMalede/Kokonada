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
  - (r3, AG4-B3-17, build note 21) `VoiceText/VoiceText.tsx` (the empty title)
- (r3, AG4-B3-17, build note 21) P1's down-banner signal, through (planned) `mobile/KokonadaHealth/src/app/ports/shell.ts` or `useChromeRects` (listed above). The spec hides the refresh line while P1's down banner shows. G9 re-declares the SHARED BASE from madge.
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
- **F10:** EmptyState, ErrorState, InlineNotice, ProgressText, Skeleton (static), StatusMark, TopBar (root), Heading, Button, Icon, (r3) VoiceText, ScreenFrame, Text and Announcer.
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
