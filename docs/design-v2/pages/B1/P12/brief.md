## compliance-auditor
# P12 · Splash, mark and icon: compliance constraint brief (G1)

Input SHA: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. Paths are relative to the repository root at that SHA. Sources were re-fetched on 2026-11-26. The charter is §2 of `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md` and the spec is P12 in `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`.

## 1. External surfaces

| Surface | At Y |
|---|---|
| Splash logo | `mobile/KokonadaHealth/android/app/src/main/res/values/styles.xml:9` points `bootSplashLogo` at `@drawable/bootsplash_logo`. No XML drawable exists, so the density PNGs serve it. |
| Splash ground | `mobile/KokonadaHealth/android/app/src/main/res/values/colors.xml:2` is `#060b11` |
| Adaptive icon foreground | `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml:4` and `ic_launcher_round.xml:4` use the `@mipmap/ic_launcher_foreground` PNG |
| Themed monochrome | `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml:5-7`: two concentric rings and a dot |
| Launcher label | `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:2`, "KokonadaHealth" (DEC-075 is OPEN at `docs/design-v2/DECISIONS.md:108`) |
| Generator | react-native-bootsplash ^7.3.2 (`mobile/KokonadaHealth/package.json:24`) |
| Name and mark | "Kokonada" plus the interim lens-and-bead mark |
| Later surfaces | the OAuth consent screen's app logo, when uploaded; the 512 px store icon (P13) |

## 2. MUST

- **M1 · CMP-116.** The splash icon is a VectorDrawable. Source: "The app icon must be a vector drawable. It can be static or animated. Although animations can have an unlimited duration, we recommend not exceeding 1,000 milliseconds." Sizing source: "App icon without an icon background: this must be 288×288 dp and fit within a circle 192 dp in diameter." (Android splash screen page, re-fetched.)
  - Author `bootsplash_logo` as a vector from `markGeometry.ts`: a 288 dp viewport with the 128 dp mark centred. Dark goes in `drawable/`, light in `drawable-notnight/`, or one vector with per-qualifier `@color` fills.
  - Delete the five `mobile/KokonadaHealth/android/app/src/main/res/drawable-<dpi>/bootsplash_logo.png` files (J14 evidence), because a density-qualified PNG outranks an unqualified vector.
  - Use no icon background and no branding image ("the design guidelines recommend against using a branding image").
  - The window background is one opaque colour per face ("Set a single window background color with no transparency").
- **M2 · CMP-116, no second splash.** No JS splash (P12-B). The hide comes at the first routed frame. The budget is measured at the hide call (DEC-090).
- **M3 · Adaptive icons.** All layers are 108×108 dp. The logo is "at least 48x48 dp. It must not exceed 66x66 dp". "Vectors are preferred" for both layers. The monochrome layer is one layer. The spec's 60 dp lens inside the 66 dp safe zone complies.
- **M4 · CMP-029 and CMP-129.**
  - The mark, the splash, the icons and the BrandMark use no Spotify Green and no YouTube red.
  - They use no circle-with-waves, arcs or rings, no play-button triangle, and nothing that resembles Garmin's tag logo.
  - The name never starts with "Spot". Source: Policy VI.2, the name "should not begin with "Spot" or be confusing in sound or spelling to Spotify".
  - The v1 concentric-ring monochrome (`mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml:5-7`) is replaced by the lens silhouette with the bead knocked out.
  - The colours are token colours only: dark `field.restGlow` #6E8A9F and `text.primary`; light `plate.rim.base` #516676 and `bead.setting`. These comply.
  - The Play basis is the Deceptive Behavior rule against "falsely claim to be the official app of an established entity" and "Apps must not attempt to mimic functionality or warnings from the operating system or other apps".
- **M5 · Not a badge.** The bead never reads as a launcher notification dot or a store badge (CMP-097 for P13).
  - The lower-right placement is accepted.
  - Proof: P12-08, a notification posted on API 34, where the launcher dot and the bead read as two different things.
- **M6 · CMP-039.** The name, the icon text and the listing title contain no "YouTube" and no variant of it. Today the icon carries no text.
- **M7 · Bootsplash licence.** Resources are hand-authored. Never run the generator's `--brand`, `--brand-width` or `--dark-*` options without a purchased key. Source, README: "In order to use the --brand, --brand-width and --dark-* options, you must specify a --license-key". Never patch the key check. The library itself is MIT.
- **M8 · 16 KB.** Every build bound for Play supports 16 KB pages. Source: "all apps targeting Android 15 (API level 35) and higher must support 16 KB memory page sizes on 64-bit devices on Google Play. Starting February 1, 2027, if your app updates don't support 16 KB memory page sizes, you won't be able to release these updates."
  - The first Play upload is a new app, so it must comply at upload.
  - Proof: `zipalign -c -P 16 -v 4`, ELF LOAD alignment of at least 2**14 for each `.so`, a launch on a 16 KB AVD at API 35 or above (P12-09), and G12F's static check.
- **M9 · CMP-120, CMP-117 and CMP-122.**
  - No FF-EULA font is in the app or the tree. At Y, `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts:604` guards the names.
  - Any font that reaches a release APK ships with its family's OFL and copyright line, viewable by the user (P14). Source: OFL 1.1 condition 2, "provided that each copy contains the above copyright notice and this license… as long as those fields can be easily viewed by the user".
  - P12 itself draws no text.
- **M10 · The resource PR** lands under LA's claim as its own PR on main (J6, J9). The compliance-auditor reviews it.

## 3. MUST NOT

- **N1.** No build carrying P12's resources goes to any Play track before CMP-137 is ruled (NEEDS OWNER) and the cutover has happened. CMP-093 also blocks every Play upload until an organisation account exists (`docs/design-v2/registry/INDEX.md:23`, item 18). The owner states that no Play developer account exists yet (ruling 29).
- **N2.** No trademark-register search is run and the name goes to no outside service, unless the owner asks. A desk search goes to regulatory, then an owner DEC before the cutover.
- **N3.** The mark is never mirrored, animated past the system fade, recoloured by state, or tinted by an inferred state.
- **N4.** The launcher label does not change before the cutover. It is J18 and (c), with DEC-075 recorded first.

## 4. Open questions

- **OQ-1.** CMP-137 desk search and owner DEC (M4).
- **OQ-2.** When the final plate-derived mark lands (P12-D'), it returns to compliance G5 against M4 and M5.
- **OQ-3.** Whether brand verification is required for an app with basic scopes only is UNVERIFIED. If the mark is uploaded as the OAuth consent-screen logo, that logo, the app name and the in-app identity must match.
- **OQ-4.** iOS is frozen. The HIG launch screen and App Icons were not fetched (TASKS row with P12-G).

## 5. Locked strings

- `brand.mark.a11y` = "Kokonada".
- `brand.wordmark` = "Kokonada", Latin in every locale, bidi-isolated.
- The launcher label stays "KokonadaHealth" (`mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:2`) until the cutover's (c).

## 6. Reserved slots

None on screen. The launcher label is a cutover slot under J18.

## 7. Surface verdicts

| Surface | Verdict |
|---|---|
| Splash logo | NEEDS CHANGE (M1): it is a PNG today |
| Splash ground | NEEDS CHANGE, design only: `#060b11` to the token grounds per qualifier. It is not a compliance rule. |
| Adaptive foreground | COMPLIANT as a PNG. The vector is preferred (M3). |
| Themed monochrome | NEEDS CHANGE (M4): rings to the lens silhouette |
| Interim mark geometry and colours | COMPLIANT with M4 and M5 conditions; P12-08 proves M5 |
| Bootsplash use | COMPLIANT (M7) |
| 16 KB | NEEDS CHANGE until the P12-09 and G12F evidence exists (M8) |
| Name clearance | OPEN, NEEDS OWNER (CMP-137) |

## 8. HALTs for `docs/design-v2/pages/b1/gates.json`, under P12

**CMP-120** (`docs/design-v2/registry/INDEX.md:222`). The fix is on main: the files were removed under UI-013, and the guard is `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts`. I do not re-issue it at Y because I hold neither of the two pieces of evidence DEC-101 needs:
1. a CI run of the mobile suite green on main at a named SHA, including `fontLicence.test.ts`;
2. the file listing of a release APK built at that SHA, showing no `GeneralSans*` and no `fonts/` entry.

When the session hands me both, I re-issue the status line. Until then it is listed. CMP-121 keeps the history question separate: no rewrite while the repo is private.

No other HALT is on P12.

## 9. Carried to G5 and G12

- the vector resource XML and its colour pins against the tokens;
- P12-01 and P12-02 (sampled ground and mark colours, 128 ± 1 dp, from the real variant);
- P12-03 to P12-05, P12-08 and P12-09;
- the Garmin notice: N/A.

VERDICT P12: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. This is not a HALT. It lifts at G5 when M1, M4 and M8 are carried into the resource plan and captures.
## regulatory-researcher
# P12 · Splash, mark and icon: regulatory G1 brief
Input SHA ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · prepares, never decides.

## 0. Sources (status)
- [IL-CPL] s.2(א)(4), REPRODUCTION, fetched 2026-11-26 (as in P1).
- REG-228: 21 CFR 801.4, RETRIEVED 2026-09-29 (US, not a v1 market).
- REG-075: MDR Art. 2(1), 2(12) and Recital 19. REPRODUCTION (EU, not a v1 market).
- REG-260: Israel's Medical Equipment Law definition, REPRODUCTION. The AMAR software guidance is UNRETRIEVED.

## 1. IN FORCE NOW / APPLIES FROM
- Israel: [IL-CPL] is in force; the medical-device question (REG-260) is open.
- EU and US: EU-grade only (item 49).
- The launcher label changes at the cutover (J18; owner (c)).

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | Consumer Protection Law s.2 (a misleading name or mark) | the service offered | REPRODUCTION |
| IL | Medical Equipment Law (intended use from a claim) | REG-260 | REPRODUCTION; guidance UNRETRIEVED |
| US, by choice | 21 CFR 801.4 (labelling claims) | REG-228 | RETRIEVED |
| EU, by choice | MDR Art. 2(12) (intended purpose from promotional material) | REG-075 | REPRODUCTION |

## 3. THE PIVOT
- **Does the name the person sees under the icon ("KokonadaHealth" at Y, `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:2`) signal a health or medical intended use?**
- The owner ruled "Kokonada" at M1 (DEC-075). That ruling is unrecorded: DEC-075 is OPEN at Y (`docs/design-v2/DECISIONS.md:108`).

## 4. OBLIGATIONS THAT ATTACH REGARDLESS
MUST
- P12-M1 (REG-228, REG-075, REG-260): the label that ships at the cutover is the one the owner approves under (c), with DEC-075 recorded first (T9). [CUTOVER-BLOCKING]
- P12-M2 (REG-066): the splash and handoff send nothing and record nothing. The `hideCalledAt` marker is local, test-only evidence and is never transmitted.

MUST NOT
- P12-N1 (REG-075, REG-070, [IL-CPL] s.2(א)(4)): no medical or health iconography in the mark, the splash or the icons: no heart, pulse line, ECG trace, cross or caduceus. (Compliance's "no rings, arcs or waves" is a separate rule.)
- P12-N2: no text in the splash.

OPEN
- P12-Q1: CMP-137, the desk search, is compliance's. It is not a regulatory question.

## 5. BRANCH MAP
- **If DEC-075 is recorded as "Kokonada":**
  - REG-228 has nothing left to bite on in the label;
  - the store listing (P13) still carries the medical disclaimer (OPS-446).
- **If "KokonadaHealth" stays:**
  - REG-228 stays open in the US, UK and Israel;
  - [IL-CPL] s.2(א)(4) asks whether the name misleads about use or benefit.

## 6. REGULATED SLOTS (OPS-522)
| Key | Duty | Held branch | Cutover (c) list |
|---|---|---|---|
| `app_name` (`strings.xml:2`) | a name claim (REG-228) | yes (J18) | yes |
| `brand.mark.a11y` "Kokonada" | none found | no (N) | listed as N |

## 7. LOCKED STRINGS
- "Kokonada" (the wordmark and the accessible name), once DEC-075 is recorded.

## 8. T9
- DEC-075, OPEN: the ruling is made but unrecorded.
- DEC-090, OPEN: non-legal.
- DEC-024 is DECIDED.

## 9. THE COUNTER-CASE
- **The argument:** "Health" in a brand name is descriptive, and the app disclaims medical use everywhere (`mobile/KokonadaHealth/src/legal/legalCopy.ts:18-19`).
- **What it must overcome:**
  - the intended-use tests read "labeling" and "promotional" material as a whole (21 CFR 801.4; MDR Art. 2(12));
  - the launcher label is the most-seen string the app has.

## 10. UNRETRIEVED
- AMAR's software guidance (Israel). It would settle whether a name can tip the classification. The Ministry of Health site, from Israel.

## 11. QUESTIONS FOR COUNSEL (the owner)
None new. DEC-075 needs recording, not asking.

## 12. WHAT I AM NOT SAYING
- Not that "KokonadaHealth" is a medical claim.
- Not that "Kokonada" is clear of trade-mark risk (that is CMP-137).
## resilience-auditor
P12 · native splash, mark, launcher icon, handoff — resilience constraint brief @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160 | loading: cold start | native splash until the first routed layout plus one frame, or the deadline | splashHandoff.test.ts; G11P median |
| QA-161 | night yes / no / undefined | ground = token per qualifier; undefined reads values/ (dark); no values-night/ defines bootsplash_background | resource test; G11e `cmd uimode night yes|no` pair |
| QA-169(p) | activity recreation (font, locale, density) | a splash shown again is hidden again; one ignition | splashHandoff remount; cutover G11e |
| RA-26 | error: hide throws, rejects or hangs | the latch flips only on a resolved hide; one retry at the deadline; routing is never blocked | splashHandoff.test.ts |
| QA-121 | error: root crash before routing | hide before the fallback renders | splashHandoff.test.ts |
| — | slow: JS late | the deadline hides; windowBackground on the ground means no DayNight flash (RA-31) | resource test |
| QA-010 | reduced motion / still tier | `{fade:false}`; same marker semantics | splashHandoff.test.ts |
| QA-035 | battery saver | low tier: fade 250 ms; marker at the hide call, not resolve | marker fields |
| QA-013 | 200% font | the mark has no Text and no font-scaled geometry | BrandMark test |
| QA-038 | RTL | the mark is not mirrored | BrandMark test; G11e |
| — | width / large screen | mark 128±1 dp centred at any width | G11e P12-01/02 at 320 dp and ≥600 dp |
| QA-161 | themed icon (API 33+) | ic_launcher carries `<monochrome>` | resource test; G11e P12-04 on 34/36 |
| — | 16 KB pages | `zipalign -c -P 16 -v 4`; every .so ELF LOAD ≥ 0x4000; launches on a 16 KB AVD (API 35+) | G11e log in the manifest (allowed from an emulator, OR:162) |

FAILURE MODES
- RA-25 S1 INTRODUCED-if-unfixed · m/android/app/src/main/AndroidManifest.xml:65 (configChanges omits fontScale, locale, layoutDirection and density); m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:22 · OPEN at Y; RESOLVED IN CHARTER on the JS side (CH:416,495). A font or language change recreates the activity, and RNBootSplash's init shows the splash again. A process-wide "hide once" latch then never hides it. Fix: at most one hide per native showing; on every root mount, if isVisible() is true, hide after the first routed layout; idempotent ignition. Pin: splashHandoff.test.ts "remount with the latch set and isVisible true hides again" (set the isVisible mock to true: jest.setup.js:130 resolves false); QA-169(p). Cutover G11e: font_scale 2.0 in the foreground, then `dumpsys activity top` shows no RNBootSplashView.
- RA-26 S2 · hide throws, rejects or never settles · OPEN. Pin as matrix.
- RA-27 S2 · the marker at resolve differs by tier, and `am start -W` TotalTime times the splash · OPEN. Fix: record hideCalledAt, hideResolvedAt, the tier and the reason; QA-160 reads hideCalledAt for reason=routed only. Pin: marker fields; the G11P harness reads a Perfetto slice.
- RA-28 S2 · m/android/app/src/main/res/values/colors.xml:2 is the only definer at Y (#060b11) · the light face splashes dark. Pin: resource test (below).
- RA-29 S2 · drawable-notnight-<dpi>/bootsplash_logo is required, not optional · Pin: resource test (below).
- RA-30 S2 · the S22+ has 4 KB pages, so it cannot fail the 16 KB check · Pin: a G11e step on a 16 KB AVD.
- RA-31 S3 · m/android/app/src/main/res/values/styles.xml AppTheme has no windowBackground on the ground · Pin: resource test (below).
- RA-14 S1 · the lab has no BootSplash · captures P12-01..05 come from the real app variant (BootTheme), never the lab.

STRESS CASES
- Font scale 1.0 → 2.0 → 1.0 in the foreground within 2 s → no stranded splash, one ignition.
- Locale en → he while backgrounded, then resume → recreation; splash hidden; direction applied.
- hide() pending forever (INITIALIZING re-posts every 100 ms) → the deadline routes; the overlay is gone once hide resolves.
- 10 cold starts with the network blackholed → the route resolves (local-first) and the hide marker is reason=routed.
- Process death during the splash → the next launch shows it once.

RED-FIRST TESTS
1. splashHandoff.test.ts (planned module, CH:743): hide after onLayout plus requestAnimationFrame; {fade:false} at still; hide at the deadline; on a root error, hide before the fallback; at most one successful hide per showing; one retry after a throw or rejection; a remount with isVisible true hides again; the marker fields. (QA-160 JS half, QA-169)
2. shadow.bootsplashResources.test.ts (full source below).
3. BrandMark: no Text, no geometry that depends on font scale or direction; decorative next to the wordmark, labelled when alone.
4. The dwell constant imports no motion token (a static check).

EVIDENCE PLAN (DEC-192)
- jest at B1: items 1–4.
- G11e at B1, from the real app variant: P12-01/02 on API 28, 30, 34 and 36 with `cmd uimode night yes|no` (sampled ground = token, mark 128±1 dp); P12-03..05 launcher icons; P12-04 themed icons on 34/36; the 16 KB check.
- G11e at the cutover: P12-07 filmstrips; RA-25's font change; `am kill` + Recents.
- G11P only: a median of 10 cold starts ≤ 1000 ms on the phone at the hide-call marker, routed runs only.

FALSE-GREEN TRAPS
- RA-27: `am start -W` and "Displayed" time the splash.
- RA-28: a unit pin on useTokens says nothing about Android's night resolution.
- RA-30, and RA-14 (no splash in the lab).
- jest.setup.js:130 (isVisible false).

PROPOSED TESTS (P12) — m/src/__tests__/

=== shadow.bootsplashResources.test.ts ===
// RA-28, RA-29, RA-31 · QA-161: the native splash resolves the ground per night qualifier. RED at ba8c303:
// only res/values/colors.xml defines bootsplash_background, there is no values-notnight/, and AppTheme sets no
// windowBackground. The token-equality half (each hex equals the ground token per face) is added with F2.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../testing/guards/productionImports';

const RES = path.join(APP_ROOT, 'android', 'app', 'src', 'main', 'res');
const DENSITIES = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];
const read = (...p: string[]) => fs.readFileSync(path.join(RES, ...p), 'utf8');
const colourIn = (dir: string, name: string): string | null => {
  const f = path.join(RES, dir, 'colors.xml');
  if (!fs.existsSync(f)) return null;
  const m = new RegExp(`<color name="${name}">([^<]+)</color>`).exec(fs.readFileSync(f, 'utf8'));
  return m ? m[1].trim().toLowerCase() : null;
};

describe('shadow · P12 · the splash ground per qualifier', () => {
  it('RA-28: exactly values/ and values-notnight/ define bootsplash_background, and they differ', () => {
    const definers = fs.readdirSync(RES).filter((d) => d.startsWith('values') && colourIn(d, 'bootsplash_background') !== null).sort();
    expect(definers).toEqual(['values', 'values-notnight']);
    expect(colourIn('values', 'bootsplash_background')).not.toBe(colourIn('values-notnight', 'bootsplash_background'));
  });

  it('RA-29: the logo exists at 5 densities in both drawable-<dpi> and drawable-notnight-<dpi>, and each pair differs', () => {
    for (const d of DENSITIES) {
      const dark = path.join(RES, `drawable-${d}`, 'bootsplash_logo.png');
      const light = path.join(RES, `drawable-notnight-${d}`, 'bootsplash_logo.png');
      expect(fs.existsSync(dark)).toBe(true);
      expect(fs.existsSync(light)).toBe(true);
      expect(fs.readFileSync(dark).equals(fs.readFileSync(light))).toBe(false);
    }
  });

  it('RA-31: AppTheme draws its window on a colour both qualifiers define', () => {
    const styles = read('values', 'styles.xml');
    const theme = /<style name="AppTheme"[\s\S]*?<\/style>/.exec(styles)?.[0] ?? '';
    const ref = /<item name="android:windowBackground">@color\/([\w_]+)<\/item>/.exec(theme)?.[1];
    expect(ref).toBeDefined();
    expect(colourIn('values', ref!)).not.toBeNull();
    expect(colourIn('values-notnight', ref!)).not.toBeNull();
  });

  it('QA-161: the adaptive icon carries a monochrome layer', () => {
    expect(read('mipmap-anydpi-v26', 'ic_launcher.xml')).toMatch(/<monochrome\b/);
  });
});

STABILITY: Read at Y, not run. Nothing in P12 is pinned yet. RA-25's native half (configChanges) is routed to the architect; the JS half is required regardless.
