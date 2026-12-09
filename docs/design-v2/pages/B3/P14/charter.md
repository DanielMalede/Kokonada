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
  - (r3, AG4-B3-21, build note 21) `Sheet/Sheet.tsx` (the one-licence Sheet). G9 re-declares the SHARED BASE from madge.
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
| Garmin™ line | R, in Garmin's own trademark-notice form, only while a Garmin surface ships (r3, CA-B3W2-04: beyond the lab, only with the official tile from the asset manifest; otherwise it is absent, like P6's Garmin block). (R2, CA-B3W1-06) The form is "Garmin® and Garmin Connect™ are trademarks of Garmin Ltd. or its subsidiaries."; in Hebrew both marks stay in Latin script, bidi-isolated, with their symbols. Whether Garmin's API Brand Guidelines require another form is a G5 item (UNVERIFIED) |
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
- **F10:** MedicalDisclaimer (content variant), LegalNotice, Link, ListRow, ReservedSlot, InlineNotice, TopBar, Heading, Icon, (r3) Sheet, ScreenFrame, Text and Announcer, plus P12's BrandMark. No new component.
- **N:** `about.title`, `about.section.*`, `about.version` (ICU), `about.licences.title`, `about.mail.none`.
- **R:**
  - the disclaimer and reminder slots;
  - `about.whatItIs`, `about.contact.line`, `about.controller`;
  - `about.accessibility.statement`;
  - `about.garmin.tm`;
  - `about.webDeletion.label`.
  - (R2, regulatory P14 slots) `about.terms.label`.
- **Bound:** `legalLinks.ts` and `legal.privacyContact`.
- (r3, DEC-203 "Not ruled here") Open for the owner at M4 and G12F: `OPS-600` (`about.whatItIs`) and `OPS-601` (`about.accessibility.statement`).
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
