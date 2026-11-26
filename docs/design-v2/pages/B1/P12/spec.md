# P12 · Splash, mark and icon (spec.md v4, B1, at 45a6c7998087609c3df3218391761b3368b45b49)

ONE JOB: Open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second, never a second splash.

Capture ID grammar: P1 §0. LTR lab shots wait on DEC-195 X-LTR A.

## 1. The interim mark (DEC-024)
- **Geometry** (`src/design/v2/brand/markGeometry.ts`, new; units of the lens radius R; y down):
  - lens: a disc of radius R;
  - bead: a disc of radius 0.22R centred at (+0.354R, +0.354R), in the calm lower-right quadrant (L16, DSN-031);
  - nothing else;
  - labelled "interim";
  - never mirrored; unchanged by font scale.
- **Colour:**

| Face | Lens | Bead |
|---|---|---|
| dark | `field.restGlow` #6E8A9F | `text.primary` #E1EEF2 |
| light | `plate.rim.base` #516676 | `bead.setting` #FFFFFF |

  - Never an emotion hue.
  - Predicted contrast (arithmetic): lens on ground 5.4 (dark) and 5.5 (light); bead on lens 3.1 (dark) and 6.0 (light).
- **Sizes:**
  - splash mark: `brand.mark.splash` 128 on `brand.mark.splashCanvas` 288 (owed by LB), inside the 192 dp circle (CMP-116);
  - BrandMark: `brand.mark.page` 80;
  - adaptive lens: 60 on 108, inside the 66 dp safe circle.

## 2. Splash
- **Ground:**
  - `values` holds dark #030C15, which is also the undefined-night default (DEC-034);
  - `values-notnight` holds light #EFF7F8;
  - no `values-night` defines `bootsplash_background` (RA-28).
- **(R2, DEC-195 P12-I A) One VectorDrawable per face,** from `markGeometry.ts`: `drawable/` (dark) and `drawable-notnight/` (light). Each is a 288 × 288 viewport with the 128 lens centred, and each file pins its own colours to its tokens in a resource test. No literal colour outside the pinned resources. One source serves API 28 to 36.
- **The density PNGs `drawable-<dpi>/bootsplash_logo.png` are retired,** because they would beat the vector. Their deletion needs J14 evidence.
- **(R2, RA-148)** The adapted shadow.bootsplashResources test asserts one vector per qualifier and no `drawable-<dpi>/bootsplash_logo.png`.
- Mark only, with no icon background. Hand-authored resources only.
- **AppTheme's windowBackground** is the ground in each qualifier (RA-31). (R2, architect P12-5) It depends on F2's `styles.xml`, which lands before P12-01 and P12-02.

## 3. Launcher
- **Adaptive icon:** the background is the dark ground in both faces; the foreground is the dark treatment.
- **Monochrome:** the lens silhouette with the bead knocked out. It replaces v1's rings.
- **(R2, DEC-195 P12-J no)** The legacy `mipmap-<dpi>/ic_launcher*.png` files are not re-cut. At minSdk 26, `mipmap-anydpi-v26` always wins. The custodian proves their death under J14.
- No colour literals (DSN-045).

## 4. Handoff (`splashHandoff.ts`, page)
- **When it hides:** after the first routed screen's first layout plus one frame. **(R2, architect P12-1; RA-149)** On a cold start that screen is `age`, `onboarding`, `connect` (lab placeholder) or `main`, never `signIn`, because a pass lives only in process memory. Each paints the same ground.
- **Fade:** the library's fixed 250 ms at the full and low tiers; none at the still tier.
- **Fallbacks:** it hides at the deadline and on a root error.
- **At most one successful hide per native showing:**
  - on every root mount, if `isVisible()`, it hides after the first routed layout (RA-25);
  - the latch flips only on a resolved hide; after a throw it retries once at the deadline;
  - a pending hide never blocks routing (RA-26).
- **The DEC-090 marker:** hideCalledAt, hideResolvedAt, tier and reason (RA-27). **(R2, REG P12-1)** It is local, test-only evidence: never transmitted and never logged off-device.
- No JS splash.
- **Carried:** RA-25's native half (`configChanges`, `android/app/src/main/AndroidManifest.xml:65`) needs an owner, which the architect names.

## 5. States (both faces; scale-dependent states at 1.0 and 2.0)

| State | Notes |
|---|---|
| splash.dark, splash.light | API 28, 30, 34, 36; (R2, RA-146) at 320 dp and at ≥ 600 dp |
| handoff.fade / handoff.noFade | full and low / still |
| hide.deadline, hide.rootError | the fallbacks |
| recreation | re-shows and hides again; (R2, RA-147) also after a locale switch from en to he while backgrounded |
| icon.adaptive.square, .round | masks, API 28 and 34 |
| icon.monochrome | Android 13+ |
| brandMark | both faces, 1.0 and 2.0, LTR and RTL: pixel-identical |
| page16k | a launch on 16 KB pages |

(R2) `icon.legacy.round` is removed. It cannot occur at minSdk 26; the API 28 round mask is `icon.adaptive.round`.

## 6. Motion

| Moment | Full and low | Reduced (still) |
|---|---|---|
| Splash hide | library fade, 250 ms | none |
| Mark | still | still |

## 7. Haptics

| Moment | Haptic |
|---|---|
| any | none |

## 8. Accessibility

| Item | Rule |
|---|---|
| Splash | system UI; nothing focusable |
| BrandMark beside the wordmark | decorative, hidden |
| BrandMark alone | an image labelled `brand.mark.a11y` |
| Launcher label | R on a J18 path; changes only with the cutover under (c) (DEC-075, to be recorded) |

## 9. Copy

| Key | Class | EN | HE |
|---|---|---|---|
| brand.mark.a11y | N | Kokonada | Kokonada (Latin, bidi-isolated) |
| launcher label | R (strings.xml, J18) | unchanged until the cutover | — |

## 10. Component inventory

| Component | Mark |
|---|---|
| BrandMark (Views only, two discs, root `direction:'ltr'`) | F10, new |
| `markGeometry.ts` | new, shared v2 |
| `splashHandoff.ts` | new, page |
| two splash vectors, adaptive foreground, monochrome | new resources (J9, J11) |

## 11. Hardest plate placement per face
None. There is no field and no plate. Contrast is measured on the ground token per face.

## 12. Capture list
- **P12-01** splash.dark ⊕ and **P12-02** splash.light ⊕:
  - from the real app variant (BootTheme), never the lab;
  - via `adb shell cmd uimode night yes|no`;
  - mark 128 ± 1 dp;
  - the ground and both mark colours sampled against their tokens;
  - (R2, RA-146) plus `@320` and `@600` frames, with the mark centred.
- **P12-03** icon.adaptive, square and round masks, `@28` and API 34.
- **P12-04** icon.monochrome, API 34 and `@36`.
- **(R2) P12-05** retired.
- **P12-06** brandMark lab scene: `-D1`, `-L1`, `-D2`, `-L2`, `-DR`, plus light RTL. Pixel-identical. The LTR half waits on X-LTR.
- **P12-08** badge check: a test notification on API 34; the launcher dot and the bead read as two things.
- **P12-09** the 16 KB check:
  - `zipalign -c -P 16 -v 4` passes;
  - every `.so` has a LOAD alignment of at least 0x4000;
  - a launch on the 16 KB AVD (API 35+), with `getconf PAGE_SIZE` = 16384.

**At the cutover's G11e, on the real activity:**
- **P12-07** handoff filmstrip, `-D1` and `-LM`.
- **P12-10** `font_scale 2.0` set with the app in the foreground: the routed page shows, with no RNBootSplashView in `dumpsys activity top`. Then a relaunch from Recents after `am kill`.
- **(R2, RA-147) P12-11** a locale switch from en to he while backgrounded, then resume: no RNBootSplashView, and the direction is applied.

**G11P (phone only):** a cold start of 1000 ms or less, as the median of 10 at the hide-call marker.

**Compliance:** CMP-029 and CMP-129 (no resemblance to Spotify, YouTube or Garmin); CMP-137 open (no Play track before it is ruled and before the cutover); CMP-120 listed.
