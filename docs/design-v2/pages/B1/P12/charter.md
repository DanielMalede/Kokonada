# P12 charter: Splash, mark and icon (B1, G0)

Input SHA (Y): `ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y. "(Y)" marks a change against 2026-11-24.

G0 inputs: `docs/design-v2/pages/B1/P12/row.md`. The row cites no L1 ID.

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

(Y) **What P12 needs from them:**
- §0.2 (lab-only; the lab never takes P12's splash captures);
- §0.4;
- §0.5, the COMMON SHARED BASE, in full;
- §0.7 (CMP-120 `INDEX.md:222`);
- §0.8 (DEC-075 is OPEN at `DECISIONS.md:108`; M1 ruled "Kokonada", unrecorded).

P12 shows no copy, so §0.6 does not apply.

## 1. Page
**ONE JOB, as the designer named it:** open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second. Never a second splash.

**Page entry:** `mobile/KokonadaHealth/src/pages/P12/index.ts`

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P12/index.ts`, `mobile/KokonadaHealth/src/pages/P12/splashHandoff.ts`, `mobile/KokonadaHealth/src/pages/P12/__tests__/`;
- `mobile/KokonadaHealth/src/design/lab/pages/P12/scenes.tsx`. It imports BrandMark only, never `splashHandoff`, so the lab never reaches `react-native-bootsplash`;
- `mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts`: the designer's interim mark, labelled interim;
- `mobile/KokonadaHealth/src/design/v2/components/BrandMark/BrandMark.tsx`. (Y) It is built from Views (two discs), with no Skia, and its root is `direction:'ltr'`;
- `mobile/KokonadaHealth/scripts/brand/renderBrandV2.mjs` and `mobile/KokonadaHealth/scripts/brand/__tests__/renderBrandV2.test.ts`: VectorDrawable XML from token colours, with no colour literal (DSN-045);
- `mobile/KokonadaHealth/scripts/brand/__tests__/bootsplash.test.ts`, re-pinned. The single-colour pin at `:14` and the Aurora Seed pin at `:19-20` are retired with signed RETIRE entries;
- resources:
  - `mobile/KokonadaHealth/android/app/src/main/res/values/colors.xml`: the dark ground `#030C15`, as the default, so an undefined night mode reads dark. Today it is `#060b11` (`:2`);
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/values-notnight/colors.xml`: the light ground `#EFF7F8`;
  - no `values-night/` defines `bootsplash_background`;
  - (new) `mobile/KokonadaHealth/android/app/src/main/res/drawable/bootsplash_logo.xml` (dark) and `mobile/KokonadaHealth/android/app/src/main/res/drawable-notnight/bootsplash_logo.xml` (light): VectorDrawables with a 288×288 dp viewport and the 128 dp lens centred;
  - deleted (J14; custodian evidence at T1): `mobile/KokonadaHealth/android/app/src/main/res/drawable-mdpi/bootsplash_logo.png`, `mobile/KokonadaHealth/android/app/src/main/res/drawable-hdpi/bootsplash_logo.png`, `mobile/KokonadaHealth/android/app/src/main/res/drawable-xhdpi/bootsplash_logo.png`, `mobile/KokonadaHealth/android/app/src/main/res/drawable-xxhdpi/bootsplash_logo.png` and `mobile/KokonadaHealth/android/app/src/main/res/drawable-xxxhdpi/bootsplash_logo.png`. A density-qualified PNG outranks an unqualified vector;
  - under P12-H:
    - (new) `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_foreground.xml`;
    - `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` and `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml` repoint `<foreground>` to it;
    - the five `mobile/KokonadaHealth/android/app/src/main/res/mipmap-<dpi>/ic_launcher_foreground.png` files are deleted (J14);
  - `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_background.xml`;
  - `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml`: the lens silhouette with the bead knocked out. Today it draws concentric rings (`:5-7`).
- **Not in the slice:**
  - the legacy `mipmap-<dpi>/ic_launcher.png` and `ic_launcher_round.png`. They are unreachable under minSdk 26 (`android/build.gradle:4`), so they go to the custodian. (Y) The designer asks to re-cut them; that would be wasted work, but it is harmless if the orchestrator prefers it;
  - `assets/bootsplash/*`, which no app code consumes;
  - `values/strings.xml` (DEC-075, J18);
  - `values/styles.xml` (`:8-10`; F2 owns RA-31);
  - iOS.
- **Lane.** The resources land through LA's claim, as their own PR to main, never inside the batch PR.

**SHARED BASE:** §0.5 only, the COMMON SHARED BASE.

## 2. CONTRACT paths
None.

## 3. Where each field comes from
- **The ground** is `color.<face>.ground`: `mobile/KokonadaHealth/src/design/v2/tokens/tokens.generated.ts:230` (`#030C15`) and `:413` (`#EFF7F8`). (Y) These lines are on the v2 path.
- **The mark** follows the designer's interim spec. (Y) The bead is moved:
  - the lens is radius R;
  - the bead is a disc of radius 0.22R, centred at (+0.354R, +0.354R): 0.5R out at 45° in the lower-right (calm) quadrant, never a top corner, where launchers draw a badge;
  - dark: the lens in `field.restGlow`, the bead in `text.primary`;
  - light: the lens in `plate.rim.base`, the bead in `bead.setting`;
  - sizes: 128 dp splash, 80 dp in-app, a 60 dp adaptive lens inside the 66 dp safe circle.
- **One vector serves both splash paths:** API 31 and above take `windowSplashScreenAnimatedIcon`; API 26 to 30 take the compat layer-list at 288 dp. BootSplash is initialised at `MainActivity.kt:22`.

## 4. The handoff (`splashHandoff.ts`, the SplashPort P1 calls)
- It hides at the first routed layout plus one frame: `BootSplash.hide({fade: tier!=='still'})`.
- The deadline and a root error each force a hide.
- At most one successful hide per native showing. Every root mount re-checks `isVisible()`.
- The latch flips only on a resolved hide. After a throw or a rejection, it retries once at the deadline. A pending hide never blocks routing.
- The marker records `hideCalledAt`, `hideResolvedAt`, the tier and the reason. QA-160 reads `hideCalledAt` for routed runs only.
- **Test trap:** `jest.setup.js:128-131` mocks `isVisible` as false, so each test must set it.

## 5. State matrix
- **The splash, in dark and light:** API 28 and 30 through the compat path; API 34 and 36 through the SplashScreen API.
- **Night mode:** the unit pin covers only the JS mapping. The device claim rests on `cmd uimode night yes|no` capture pairs.
- **The handoff:** a fade at full motion; none under reduced motion; battery saver behaves as full.
- **Hides:** the deadline hide, the error hide, and the hide after a remount.
- **Icons:** adaptive (square and round masks), and the themed monochrome on API 33 and above.
- **BrandMark:** unchanged by font 2.0, and never mirrored.
- Offline, empty and loading do not apply.

## 6. Permissions, providers, links, ADRs
- **OS permissions:** none.
- **Consent:** none.
- **Providers:** none. The resemblance rules apply (CMP-029, CMP-129): never green or red, never rings, arcs or waves.
- **Deep link, exported activity, token in a URL, file export:** none.
- **ADR-0005 and ADR-0013:** not applicable.
- **New components:** none page-specific. BrandMark is F10 group H, compliance class C, and passes G8 at P12.

## 7. Copy
- None in the splash.
- `brand.mark.a11y` is "Kokonada" (N).
- The launcher label is R and J18 (DEC-075), and changes at the cutover.

## 8. Cannot be drawn
- the launcher-label change;
- the final mark (DEC-024, CMP-137);
- iOS assets;
- the 512 px store icon (P13);
- any upload of a build carrying P12's resources to a Play track before CMP-137 is ruled and the cutover has happened.

## 9. Evidence the charter requires
(Y) spec.md owns the capture IDs.
- **From the real app variant (BootTheme), never from the lab:**
  - the splash in both faces, with the sampled ground equal to the token and the mark at 128 ± 1 dp, taken from screenrecord frames;
  - the adaptive icon on API 28 and 34;
  - the themed monochrome on API 34 and 36;
  - the round mask on API 28;
  - (Y) the designer's badge check: a test notification on API 34, where the launcher dot and the bead read as two things.
- **From the lab:** the BrandMark scene.
- **At the cutover:**
  - the handoff filmstrips;
  - a font-scale change in the foreground, with `dumpsys activity top` listing no RNBootSplashView.
- **The 16 KB check:** static on the release artefact, and at runtime on a 16 KB-page AVD (`/device-qa`).
- **G11P:** the median of 10 cold starts at `hideCalledAt` is 1000 ms or less, over routed runs only.

## 10. HALTs
CMP-120 (`INDEX.md:222`), listed in `gates.json`.

## 11. Forks
- **P12-A (DEC-090):** the budget ends at the hide call, never at its resolution.
- **P12-B:** no JS splash. Retire `src/navigation/__tests__/AppFlow.test.tsx:72-73` at the cutover.
- **P12-C:** hand-authored vectors. Never use the generator's paid flags, and never patch the key check.
- **P12-D′:** B1 builds on the interim geometry (Y: lower-right bead). The final mark comes before the cutover and returns to compliance G5.
- **P12-E:** the resources reach main before the cutover, through LA.
- **P12-F:** DEC-075 "Kokonada" (M1, unrecorded at Y). CMP-137: a desk search, then an owner DEC (O-4).
- **P12-G:** iOS stays frozen; a row covers the HIG launch screen.
- **P12-H, the format:**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. A VectorDrawable per qualifier; the PNG densities deleted; the adaptive foreground also a vector** | one source; crisp at every density; CMP-116 | `res/drawable*`, `mipmap-anydpi-v26/*` (J9, J2, J11 for the launcher); the deletions (J14) | low | high | a wrong path renders blank on one API level; the captures on 28, 30, 34 and 36 catch it |
| B. PNGs for API 30 and below, a vector in `drawable-v31/` | — | two sources | medium | high | the sources drift |
| C. Keep the PNGs | — | — | — | — | fails CMP-116 |

Recommend A.
