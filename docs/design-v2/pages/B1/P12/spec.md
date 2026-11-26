# P12 · Splash, mark and icon (spec.md v3, B1, at ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

ONE JOB: Open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second, never a second splash.

Capture ID grammar: as P1 §0 (`-D1`, `-L1`, `-D2`, `-L2`, `-DR`, `-LM`, `-DB`; ⊕ adds `@28`, `@30` and `@36`).

## 1. The interim mark (DEC-024: the final, plate-derived mark comes after B3, and its re-render is mechanical)
- **Geometry** (`markGeometry.ts`, new; units of the lens radius R; y down):
  - lens: a disc of radius R;
  - bead: a disc of radius 0.22R centred at (+0.354R, +0.354R), in the lower-right (calm) quadrant (L16, DSN-031: never a top corner, where a launcher draws its badge);
  - nothing else: no rings, stroke, glow, gradient or text;
  - labelled "interim" in the module and in the asset manifest;
  - never mirrored; unchanged by font scale.
- **Colour (tokens on Y):**

| Face | Lens | Bead |
|---|---|---|
| dark | `field.restGlow` #6E8A9F | `text.primary` #E1EEF2 |
| light | `plate.rim.base` #516676 | `bead.setting` #FFFFFF |

  - Never an emotion hue.
  - Predicted contrast (arithmetic): lens on ground 5.4 (dark) and 5.5 (light); bead on lens 3.1 (dark) and 6.0 (light).
- **Sizes:**
  - splash mark: `brand.mark.splash` 128 on a 288 canvas (Y gap: `brand.mark.splashCanvas` 288 is not in the tokens yet; LB adds it), inside the 192 dp circle (CMP-116);
  - in-app BrandMark: `brand.mark.page` 80;
  - adaptive icon lens: 60 on the 108 canvas, inside the 66 dp safe circle.

## 2. Splash
- **Ground:**
  - `values` holds dark #030C15, which is also the undefined-night default (DEC-034);
  - `values-notnight` holds light #EFF7F8;
  - no `values-night` defines `bootsplash_background` (RA-28).
- **The logo is a VectorDrawable from `markGeometry.ts`:** a 288 × 288 viewport with the 128 lens centred.
  - Either dark under `drawable/` and light under `drawable-notnight/`, or one vector with `@color` fills per qualifier.
  - No literal colour; a resource test pins every colour to its token.
  - One vector serves API 28 to 36.
- **(Y) The density PNGs are still on Y and are retired** (`res/drawable-{m,h,xh,xxh,xxxh}dpi/bootsplash_logo.png`), because density matching would beat the vector. Their deletion needs J14 evidence.
- Mark only, with no icon background. Hand-authored resources only: never the generator's paid options and never a patched key check.
- **AppTheme's windowBackground** is the ground in each qualifier (RA-31; F2 owns `styles.xml`).

## 3. Launcher
- **Adaptive icon:** the background is the dark ground in both faces; the foreground is the dark treatment.
- **Monochrome:** the lens silhouette with the bead knocked out. It replaces v1's rings at `res/drawable/ic_launcher_monochrome.xml`.
- **Legacy square and round PNGs** come from the same geometry. They are unreachable under minSdk 26 (charter item 28, custodian).
- The renderer holds no colour literals (DSN-045).

## 4. Handoff (`splashHandoff.ts`, page)
- **When it hides:** after the first routed screen's first layout plus one frame. The first routed screen is P11·AGE, P11, P10 or main, and every one of them paints the same ground.
- **How it fades:** at the full and low tiers, the library's fixed 250 ms (recorded). At the still tier, no fade.
- **Fallbacks:** it hides at the deadline and on a root error.
- **At most one successful hide per native showing:**
  - on every root mount, if `isVisible()`, it hides after the first routed layout, because activity recreation re-shows the splash (RA-25);
  - the latch flips only on a resolved hide; after a throw it retries once at the deadline;
  - a pending hide never blocks routing (RA-26).
- **The DEC-090 marker** at the hide call records hideCalledAt, hideResolvedAt, the tier and the reason (RA-27).
- There is no JS splash.

## 5. States (each is designed in both faces and for every font scale from 1.0 to 2.0, where scale applies)

| State | Notes |
|---|---|
| splash.dark, splash.light | API 28, 30, 34 and 36 |
| handoff.fade / handoff.noFade | full and low tiers / still tier |
| hide.deadline, hide.rootError | the fallbacks |
| recreation | the splash re-shows and hides again |
| icon.adaptive.square, .round | masks |
| icon.monochrome | Android 13+ themed icons |
| icon.legacy.round | API 28 |
| brandMark | both faces, 1.0 and 2.0, LTR and RTL: pixel-identical across scale and direction |
| page16k | a launch on a 16 KB page size |

## 6. Motion

| Moment | Full and low | Reduced (still) |
|---|---|---|
| Splash hide | library fade, 250 ms | no fade |
| Mark | still, always | still |

## 7. Haptics

| Moment | Haptic |
|---|---|
| any | none |

## 8. Accessibility

| Item | Rule |
|---|---|
| Splash | system UI; nothing focusable |
| BrandMark beside the wordmark | decorative, hidden |
| BrandMark standing alone | an image labelled `brand.mark.a11y` |
| Launcher label | R, on a J18 path; it changes only with the cutover under (c) (DEC-075, still to be recorded) |

## 9. Copy

| Key | Class | EN | HE |
|---|---|---|---|
| brand.mark.a11y | N | Kokonada | Kokonada (Latin, bidi-isolated) |
| launcher label | R (strings.xml, J18) | unchanged until the cutover | — |

## 10. Component inventory

| Component | Mark |
|---|---|
| BrandMark (Views only, two discs; root `direction:'ltr'`) | F10, new (v1's `src/experience/brand/BrandMark.tsx` is not reused) |
| `markGeometry.ts` | new, shared v2 (`src/design/v2/brand/`) |
| `splashHandoff.ts` | new, page |
| Splash VectorDrawable, adaptive foreground, monochrome, legacy PNGs | new resources (J9, J11) |

## 11. Hardest plate placement per face
None. P12 has no field and no plate. Contrast is measured on the ground token per face.

## 12. Capture list
- **P12-01** splash.dark ⊕ and **P12-02** splash.light ⊕:
  - from the real app variant (BootTheme), never the lab;
  - the pair made with `adb shell cmd uimode night yes|no`;
  - mark bounds 128 ± 1 dp;
  - the ground and both mark colours sampled against their tokens.
- **P12-03** icon.adaptive, square and round masks, `@28` and API 34.
- **P12-04** icon.monochrome, API 34 and `@36`.
- **P12-05** icon.legacy.round `@28`.
- **P12-06** brandMark lab scene: `-D1`, `-L1`, `-D2`, `-L2`, `-DR`, plus light RTL. Pixel-identical.
- **P12-08** the badge check: a test notification on API 34. The launcher dot and the bead read as two things.
- **P12-09** the 16 KB check (RA-30):
  - `zipalign -c -P 16 -v 4` passes;
  - every `.so` has an ELF LOAD alignment of at least 0x4000;
  - the app launches on the 16 KB AVD (API 35+), with `getconf PAGE_SIZE` = 16384.

**At the cutover's G11e, on the real activity:**
- **P12-07** the handoff filmstrip, `-D1` and `-LM`.
- **P12-10** `font_scale 2.0` set with the app in the foreground: the routed page shows, and `dumpsys activity top` has no RNBootSplashView. Then a relaunch from Recents after `am kill`.

**G11P (phone only):** a cold start of 1000 ms or less, as the median of 10 at the hide-call marker, counting routed runs only.

**Compliance:**
- no resemblance to Spotify, YouTube or Garmin (CMP-029, CMP-129);
- CMP-137 is open: no build with P12's resources goes to any Play track before it is ruled and before the cutover.
