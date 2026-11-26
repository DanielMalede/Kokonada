# P12 charter: Splash, mark and icon (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y unless marked "at G". "(R2)" marks the round-2 changes.

G0 inputs: `docs/design-v2/pages/B1/P12/row.md`. The row cites no L1 ID.

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

What P12 needs from them:
- §0.2, including (R2) OPS-506 and X-LTR;
- §0.4;
- §0.5 in full;
- §0.7 (CMP-120);
- §0.8 (DEC-075 is still to be recorded).

## 1. Page
**ONE JOB, as the designer named it:** open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second. Never a second splash.

**Page entry:** `mobile/KokonadaHealth/src/pages/P12/index.ts`

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P12/index.ts`, `mobile/KokonadaHealth/src/pages/P12/splashHandoff.ts`, `mobile/KokonadaHealth/src/pages/P12/__tests__/`;
- `mobile/KokonadaHealth/src/design/lab/pages/P12/scenes.tsx`, BrandMark only;
- `mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts`;
- `mobile/KokonadaHealth/src/design/v2/components/BrandMark/BrandMark.tsx`: Views only, with an `ltr` root;
- `mobile/KokonadaHealth/scripts/brand/renderBrandV2.mjs` and `mobile/KokonadaHealth/scripts/brand/__tests__/renderBrandV2.test.ts`;
- `mobile/KokonadaHealth/scripts/brand/__tests__/bootsplash.test.ts`, re-pinned. Retire `:14` and `:19-20`. (R2, RA-148) The re-pinned case asserts one vector per qualifier and that no `drawable-<dpi>/bootsplash_logo.png` remains to beat it;
- resources (R2, P12-I A, DEC-195: one vector per face):
  - `mobile/KokonadaHealth/android/app/src/main/res/values/colors.xml` (`#030C15`);
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/values-notnight/colors.xml` (`#EFF7F8`);
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/drawable/bootsplash_logo.xml`;
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/drawable-notnight/bootsplash_logo.xml`;
  - deleted (J14):
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-mdpi/bootsplash_logo.png`
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-hdpi/bootsplash_logo.png`
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-xhdpi/bootsplash_logo.png`
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-xxhdpi/bootsplash_logo.png`
    - `mobile/KokonadaHealth/android/app/src/main/res/drawable-xxxhdpi/bootsplash_logo.png`
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_foreground.xml`, with `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` and `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml` repointed. The five `mipmap-<dpi>/ic_launcher_foreground.png` are deleted (J14);
  - `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_background.xml`;
  - `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml`.
- **Not in the slice:**
  - (R2, P12-J no, DEC-195) the legacy `mipmap-<dpi>/ic_launcher*.png`, unreachable at minSdk 26 (`android/build.gradle:4`). The custodian proves their death under J14;
  - `assets/bootsplash/*`;
  - `values/strings.xml`;
  - `values/styles.xml`;
  - iOS.
- **Lane:** LA, its own PR to main.

**SHARED BASE:** §0.5 only.

## 2. CONTRACT paths
None.

## 3. Where each field comes from
- **The ground:** `tokens.generated.ts:230` (`#030C15`) and `:413` (`#EFF7F8`).
- **The mark, interim:**
  - lens radius R;
  - a bead of 0.22R at (+0.354R, +0.354R), in the lower right;
  - dark: `field.restGlow` and `text.primary`; light: `plate.rim.base` and `bead.setting`;
  - 128 dp splash, 80 dp in-app, a 60 dp adaptive lens.
  - (R2, architect G4) The tokens hold no `brand.mark.splashCanvas` at G. LB owes it before G8.
- **One vector serves API 31 and above and API 26–30.** BootSplash is initialised at `MainActivity.kt:22`.
- (R2, architect G4 P12-5) **`windowBackground` per qualifier depends on F2's `styles.xml`,** which must land before the splash captures.

## 4. Handoff
As round 1.
- (R2, architect G4 P12-1; RA-149) A cold start routes first to `age`, `onboarding`, `connect` or `main`, never to `signIn`, because a pass lives in process memory. Every one of them paints the same ground.
- (R2) A cold start reaches `ageBlocked` only inside a process that already blocked, so a cold start never reaches it.

## 5. State matrix
As round 1, plus:
- (R2, RA-146) the splash at 320 dp and at 600 dp or more, with the mark 128 ± 1 dp, centred;
- (R2, RA-147) a locale change from en to he while backgrounded, then resume: no RNBootSplashView, with the direction applied.

## 6. Permissions, providers, links, ADRs
None. CMP-029 and CMP-129 apply. BrandMark is F10 group H.

## 7. Copy
`brand.mark.a11y` "Kokonada" (N). The launcher label is R and J18 (DEC-075), at the cutover.

## 8. Cannot be drawn
As round 1.

## 9. Evidence the charter requires
- **From the real app variant:**
  - the splash in both faces at API 28, 30, 34 and 36;
  - (R2, RA-146) at 320 dp and at 600 dp or more;
  - the adaptive icon on 28 and 34;
  - the monochrome on 34 and 36;
  - (R2, architect G4 P12-2) the API 28 round mask, as part of the adaptive capture; there is no legacy capture;
  - the badge check.
- **From the lab:** BrandMark. (R2) Its direction-identity half needs an LTR shot (X-LTR).
- **At the cutover:**
  - the handoff filmstrips;
  - the font-scale change;
  - (R2, RA-147) the locale change.
- **The 16 KB checks.**
- **G11P:** the cold-start median, 1000 ms or less.

## 10. HALTs
CMP-120.

## 11. Forks
(R2) Ruled by DEC-195: P12-A to P12-E, P12-G and P12-H (A), P12-I (A), P12-J (no). P12-F (DEC-075, CMP-137) is the owner's.
