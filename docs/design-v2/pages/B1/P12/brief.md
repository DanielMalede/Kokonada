## compliance-auditor
# P12 · Splash, mark and icon: compliance constraint brief (G1, R2)

Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- Sources: my fetches of 2026-11-26. (R2) Nothing was re-fetched.
- Charter (R2): `docs/design-v2/pages/B1/P12/charter.md`, with DEC-195 P12-A to P12-E, P12-G, P12-H A, P12-I A and P12-J no.

## 1. External surfaces

| Surface | At Y (R2: plan at I) |
|---|---|
| Splash logo | `mobile/KokonadaHealth/android/app/src/main/res/values/styles.xml:9` points `bootSplashLogo` at `@drawable/bootsplash_logo`. No XML drawable exists, so the density PNGs serve it. (R2) Plan: one vector per face, `drawable/` and `drawable-notnight/` (P12-I A), with the five density PNGs deleted. |
| Splash ground | `mobile/KokonadaHealth/android/app/src/main/res/values/colors.xml:2` is `#060b11`. (R2) Plan: `#030C15` and `values-notnight` `#EFF7F8`, the token grounds. |
| Adaptive icon foreground | `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml:4` and `ic_launcher_round.xml:4` use the `@mipmap/ic_launcher_foreground` PNG. (R2) Plan: `drawable/ic_launcher_foreground.xml`, a vector, with the PNGs deleted. |
| Themed monochrome | `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml:5-7`: two concentric rings and a dot. (R2) In the slice, to be replaced. |
| (R2) Legacy launcher PNGs | `mipmap-<dpi>/ic_launcher*.png`, unreachable at minSdk 26 (P12-J no). Still packaged. |
| Launcher label | `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:2`, "KokonadaHealth". (R2) DEC-075 "Kokonada" was ruled at M1 and is still to be recorded (DEC-195). |
| Generator | react-native-bootsplash ^7.3.2 (`mobile/KokonadaHealth/package.json:24`) |
| Name and mark | "Kokonada" plus the interim lens-and-bead mark |
| Later surfaces | the OAuth consent screen's app logo, when uploaded; the 512 px store icon (P13) |

## 2. MUST

- **M1 · CMP-116.** The splash icon is a VectorDrawable. Source: "The app icon must be a vector drawable. It can be static or animated. Although animations can have an unlimited duration, we recommend not exceeding 1,000 milliseconds." Sizing source: "App icon without an icon background: this must be 288×288 dp and fit within a circle 192 dp in diameter."
  - Author `bootsplash_logo` as a vector from `markGeometry.ts`: a 288 dp viewport with the 128 dp mark centred. Dark goes in `drawable/`, light in `drawable-notnight/`.
  - Delete the five `drawable-<dpi>/bootsplash_logo.png` files (J14), because a density-qualified PNG outranks an unqualified vector.
  - Use no icon background and no branding image ("the design guidelines recommend against using a branding image").
  - The window background is one opaque colour per face ("Set a single window background color with no transparency").
  - (R2) **CLOSED in plan** by P12-I A and the charter slice. The re-pinned `bootsplash.test.ts` asserts that no density PNG remains (RA-148).
- **M2 · CMP-116, no second splash.** No JS splash (P12-B). The hide comes at the first routed frame. The budget is measured at the hide call (DEC-090).
  - (R2) Charter §4: a cold start never routes to `signIn` or `ageBlocked`, and every first route paints the same ground. COMPLIANT.
- **M3 · Adaptive icons.** All layers are 108×108 dp. The logo is "at least 48x48 dp. It must not exceed 66x66 dp". "Vectors are preferred" for both layers. The monochrome layer is one layer. The 60 dp lens inside the 66 dp safe zone complies. (R2) The vector foreground is now planned.
- **M4 · CMP-029 and CMP-129.**
  - The mark, the splash, the icons and the BrandMark use no Spotify Green and no YouTube red.
  - They use no circle-with-waves, arcs or rings, no play-button triangle, and nothing that resembles Garmin's tag logo.
  - The name never starts with "Spot". Source: Policy VI.2, the name "should not begin with "Spot" or be confusing in sound or spelling to Spotify".
  - The v1 concentric-ring monochrome (`ic_launcher_monochrome.xml:5-7`) is replaced by the lens silhouette with the bead knocked out.
  - The colours are token colours only: dark `field.restGlow` #6E8A9F and `text.primary`; light `plate.rim.base` #516676 and `bead.setting`. These comply.
  - The Play basis is the Deceptive Behavior rule against "falsely claim to be the official app of an established entity" and "Apps must not attempt to mimic functionality or warnings from the operating system or other apps".
- **M5 · Not a badge.** The bead never reads as a launcher notification dot or a store badge (CMP-097 for P13).
  - The lower-right placement is accepted.
  - Proof: the badge check (charter §9), a notification posted on API 34, where the launcher dot and the bead read as two different things.
- **M6 · CMP-039.** The name, the icon text and the listing title contain no "YouTube" and no variant of it. Today the icon carries no text.
- **M7 · Bootsplash licence.** Resources are hand-authored. Never run the generator's `--brand`, `--brand-width` or `--dark-*` options without a purchased key. Source, README: "In order to use the --brand, --brand-width and --dark-* options, you must specify a --license-key". Never patch the key check. The library itself is MIT.
- **M8 · 16 KB.** Every build bound for Play supports 16 KB pages. Source: "all apps targeting Android 15 (API level 35) and higher must support 16 KB memory page sizes on 64-bit devices on Google Play. Starting February 1, 2027, if your app updates don't support 16 KB memory page sizes, you won't be able to release these updates."
  - The first Play upload is a new app, so it must comply at upload.
  - Proof: `zipalign -c -P 16 -v 4`, ELF LOAD alignment of at least 2**14 for each `.so`, a launch on a 16 KB AVD at API 35 or above, and G12F's static check (charter §9).
- **M9 · CMP-120, CMP-117 and CMP-122.**
  - No FF-EULA font is in the app or the tree. At Y, `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts:604` guards the names.
  - Any font that reaches a release APK ships with its family's OFL and copyright line, viewable by the user (P14). Source: OFL 1.1 condition 2, "provided that each copy contains the above copyright notice and this license… as long as those fields can be easily viewed by the user".
  - P12 itself draws no text.
- **M10 · The resource PR** lands under LA's claim as its own PR on main (J6, J9). The compliance-auditor reviews it.

## 3. MUST NOT

- **N1.** No build carrying P12's resources goes to any Play track before CMP-137 is ruled (NEEDS OWNER) and the cutover has happened. CMP-093 also blocks every Play upload until an organisation account exists (`docs/design-v2/registry/INDEX.md:23`, item 18). No Play developer account exists yet (DEC-194 item 29).
- **N2.** No trademark-register search is run and the name goes to no outside service, unless the owner asks. A desk search goes to regulatory, then an owner DEC before the cutover.
- **N3.** The mark is never mirrored, animated past the system fade, recoloured by state, or tinted by an inferred state.
- **N4.** The launcher label does not change before the cutover. It is J18 and (c), with DEC-075 recorded first (R2: still to be recorded at I, charter §0.8).

## 4. Open questions

- **OQ-1.** CMP-137 desk search and owner DEC (M4). (R2) STILL OPEN.
- **OQ-2.** When the final plate-derived mark lands (P12-D′), it returns to compliance G5 against M4 and M5. (R2) STILL OPEN.
- **OQ-3.** Whether brand verification is required for an app with basic scopes only is UNVERIFIED. If the mark is uploaded as the OAuth consent-screen logo, that logo, the app name and the in-app identity must match. (R2) STILL OPEN.
- **OQ-4.** iOS is frozen. The HIG launch screen and App Icons were not fetched. (R2) STILL OPEN.

## 5. Locked strings

- `brand.mark.a11y` = "Kokonada".
- `brand.wordmark` = "Kokonada", Latin in every locale, bidi-isolated.
- The launcher label stays "KokonadaHealth" (`strings.xml:2`) until the cutover's (c).

## 6. Reserved slots

None on screen. The launcher label is a cutover slot under J18.

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Splash logo | COMPLIANT in plan (M1, P12-I A); captures owed |
| Splash ground | design only, planned to the token grounds; not a compliance rule |
| Adaptive foreground | COMPLIANT; (R2) now a vector (M3) |
| Themed monochrome | COMPLIANT in plan (M4); the rings are replaced |
| Interim mark geometry and colours | COMPLIANT with the M4 and M5 conditions; the badge check proves M5 |
| Bootsplash use | COMPLIANT (M7) |
| 16 KB | COMPLIANT in plan; evidence owed (M8) |
| Name clearance | OPEN, NEEDS OWNER (CMP-137) |
| (R2) Legacy launcher PNGs | P2 hygiene, R2-8 |

## 7a. (R2) Status of my round-1 items

- M1–M8 were all absorbed at G5 (verdict 0007) and stay CLOSED in plan. R2 adds P12-I A and the RA-148 pin.
- N1–N4 unchanged.
- OQ-1 to OQ-4 STILL OPEN, none blocking.

## 7b. (R2) New findings

- **R2-8 · P2 · the legacy `mipmap-<dpi>/ic_launcher*.png`.** P12-J keeps them out of the slice. They cannot be displayed at minSdk 26, but they still ship in the APK. No store rule I hold names unreachable resources, so this is not a rule finding. Fix: the custodian's J14 removal lands before the first Play upload, so that no older mark ships in the binary.

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P12

**CMP-120** (`docs/design-v2/registry/INDEX.md:222`). The fix is on main: the files were removed under UI-013, and the guard is `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts`. I do not re-issue it at I, because I hold neither of the two pieces of evidence DEC-101 needs:
1. a CI run of the mobile suite green on main at a named SHA, including `fontLicence.test.ts`;
2. the file listing of a release APK built at that SHA, showing no `GeneralSans*` and no `fonts/` entry.

When the session hands me both, I re-issue the status line. Until then it is listed. CMP-121 keeps the history question separate: no rewrite while the repo is private. (R2) STILL OPEN; see P1 R2-2 for the missing `gates.json` list.

No other HALT is on P12.

## 9. Carried to G5 and G12

- the vector resource XML and its colour pins against the tokens;
- the sampled ground and mark colours, 128 ± 1 dp, from the real variant, (R2) at 320 dp and at 600 dp or more;
- the adaptive, monochrome, badge and 16 KB evidence;
- the Garmin notice: N/A.

VERDICT P12 (R2): APPROVE @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e, as a brief. Every surface is COMPLIANT in plan, CMP-120 stays listed, and R2-8 is P2.
## regulatory-researcher
# P12 · Splash, mark and icon: regulatory G1 brief, round 2
(R2) Input SHA 118e7fd25b246d41965236c83f5c3ff97d64eb8e (round 1: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3) · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · charter at G 45a6c79 · prepares, never decides.

## R2 · Disposition of round-1 items
| Item | Status | Closed by, or what remains |
|---|---|---|
| P12-M1 (launcher label under (c), DEC-075 recorded first) | STILL OPEN [CUTOVER-BLOCKING] | DEC-075 is still OPEN at `docs/design-v2/DECISIONS.md:108`; charter §0.8 lists it "to be recorded"; DEC-195 says "ruled at M1 and is to be recorded" |
| P12-M2 (the splash sends and records nothing) | STILL OPEN (spec, P2) | G5 P12-1: the spec at I is not revised; the charter says "As round 1" |
| P12-N1, N2 | hold | the mark is two plain discs; no splash text |
| P12-Q1 (CMP-137) | compliance's | — |

(R2) New findings: none.
- No item from 66 to 80 touches P12.
- The charter's handoff (§4 `:69-70`: a cold start never routes to `signIn` or `ageBlocked`) is consistent with item 66.
- REG-P1-R2-2 concerns warm resumes, not P12's cold start.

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
- The owner ruled "Kokonada" at M1 (DEC-075). (R2) That ruling is still unrecorded: DEC-075 is OPEN at I (`docs/design-v2/DECISIONS.md:108`).

## 4. OBLIGATIONS THAT ATTACH REGARDLESS
MUST
- P12-M1 (REG-228, REG-075, REG-260): the label that ships at the cutover is the one the owner approves under (c), with DEC-075 recorded first (T9). [CUTOVER-BLOCKING]
- P12-M2 (REG-066): the splash and handoff send nothing and record nothing. The `hideCalledAt` marker is local, test-only evidence and is never transmitted. (R2) The spec still owes the sentence (G5 P12-1).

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
- DEC-075, OPEN: the ruling is made but unrecorded. (R2) Owner question 5.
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
None new. DEC-075 needs recording, not asking (covering note question 5).

## 12. WHAT I AM NOT SAYING
- Not that "KokonadaHealth" is a medical claim.
- Not that "Kokonada" is clear of trade-mark risk (that is CMP-137).
## resilience-auditor
P12 · native splash, mark, launcher icon, handoff — resilience constraint brief, round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e (round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

(R2) Inputs that bind: DEC-195 P12-A to P12-E, P12-G, P12-H A (one vector source), P12-I A (one vector per face under `drawable/` and `drawable-notnight/`), P12-J no.

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160 | loading: cold start | the native splash until the first routed layout plus one frame, or the deadline; (R2, charter §4) the first route is `age`, `onboarding`, `connect` or `main`, never `signIn` or `ageBlocked` | splashHandoff.test.ts; G11P median |
| QA-161 | night yes / no / undefined | ground = token per qualifier (#030C15 / #EFF7F8); undefined reads values/ (dark); no values-night/ defines bootsplash_background | resource test; G11e `cmd uimode night yes\|no` pair |
| QA-169(p) | activity recreation (font, locale, density) | a splash shown again is hidden again; one ignition; (R2, RA-147) en → he while backgrounded, then resume: no RNBootSplashView, direction applied | splashHandoff remount; cutover G11e |
| RA-26 | error: hide throws, rejects or hangs | the latch flips only on a resolved hide; one retry at the deadline; routing never blocked | splashHandoff.test.ts |
| QA-121 | error: root crash before routing | hide before the fallback renders | splashHandoff.test.ts |
| — | slow: JS late | the deadline hides; windowBackground on the ground means no DayNight flash (RA-31; (R2) needs F2's styles.xml first) | resource test |
| QA-010 | reduced motion / still tier | `{fade:false}`; same marker semantics | splashHandoff.test.ts |
| QA-035 | battery saver | low tier: fade 250 ms; the marker at the hide call, not at resolve | marker fields |
| QA-013 | 200% font | the mark has no Text and no font-scaled geometry | BrandMark test |
| QA-038 | RTL | the mark is not mirrored; (R2) its direction-identity half needs an LTR shot (X-LTR) | BrandMark test; G11e |
| — | width / large screen | (R2, RA-146) the mark 128 ± 1 dp, centred, at 320 dp and ≥600 dp | G11e P12-01/02 @320 and @600 |
| QA-161 | themed icon (API 33+) | ic_launcher carries `<monochrome>` | resource test; G11e P12-04 on 34/36 |
| — | 16 KB pages | `zipalign -c -P 16 -v 4`; every .so ELF LOAD ≥ 0x4000; launches on a 16 KB AVD (API 35+) | G11e log in the manifest (allowed from an emulator) |
| (R2) | one vector per face on API 26–30 and 31+ | the same drawable resolves on both splash paths | G11e P12-01/02 on API 28 and 30 as well as 34 and 36 |

FAILURE MODES
- RA-25 S1 · m/android/app/src/main/AndroidManifest.xml:65; MainActivity.kt:22 at I · (R2) CHANGED. The JS half stays required. The native half (`configChanges`) now has an owner, LA (P1 charter §2 Native). Pin: splashHandoff.test.ts "remount with the latch set and isVisible true hides again" (set the isVisible mock to true); QA-169(p). Cutover G11e: font_scale 2.0 and (R2) an en → he locale change, then `dumpsys activity top` shows no RNBootSplashView.
- RA-26 S2 · STILL OPEN. Pin as matrix.
- RA-27 S2 · STILL OPEN. Fix: record hideCalledAt, hideResolvedAt, the tier and the reason; QA-160 reads hideCalledAt for reason=routed only. Pin: marker fields; the G11P harness reads a Perfetto slice.
- RA-28 S2 · (R2) CLOSED in charter (slice: values/colors.xml #030C15 and a new values-notnight/colors.xml #EFF7F8). Pin: resource test.
- RA-29 S2 · (R2) CHANGED by P12-I A. The density PNGs are deleted under J14 in favour of one vector per face. Pin: the resource test's RA-29 case is rewritten (below): exactly `drawable/` and `drawable-notnight/` hold `bootsplash_logo.xml`, each a `<vector>`, the two differ, and no other `drawable*` directory holds any `bootsplash_logo.*`.
- RA-30 S2 · STILL OPEN. Pin: a G11e step on a 16 KB AVD.
- RA-31 S3 · STILL OPEN. (R2) It depends on F2's `styles.xml`, which lands before the splash captures (charter §3). Pin: resource test.
- RA-14 S1 · the lab has no BootSplash · captures P12-01..05 come from the real app variant, never the lab.
- RA-146..RA-149 · (R2) CLOSED (charter §4, §5, §9, slice).

STRESS CASES
- Font scale 1.0 → 2.0 → 1.0 in the foreground within 2 s → no stranded splash, one ignition.
- Locale en → he while backgrounded, then resume → recreation; splash hidden; direction applied.
- hide() pending forever → the deadline routes; the overlay is gone once hide resolves.
- 10 cold starts with the network blackholed → the route resolves (local-first) and the hide marker is reason=routed.
- Process death during the splash → the next launch shows it once.
- (R2) A cold start inside a process that already passed the age step (RA-159 path) → `age` after the R2 fix, never `signIn`.

RED-FIRST TESTS
1. splashHandoff.test.ts (planned module): hide after onLayout plus requestAnimationFrame; {fade:false} at still; hide at the deadline; on a root error, hide before the fallback; at most one successful hide per showing; one retry after a throw or rejection; a remount with isVisible true hides again; the marker fields.
2. shadow.bootsplashResources.test.ts (R2, below). It also serves as the re-pinned scripts/brand/__tests__/bootsplash.test.ts case the charter names.
3. BrandMark: no Text, no geometry that depends on font scale or direction; decorative next to the wordmark, labelled when alone.
4. The dwell constant imports no motion token (a static check).

EVIDENCE PLAN (DEC-192)
- jest at B1: items 1–4.
- G11e at B1, from the real app variant:
  - P12-01/02 on API 28, 30, 34 and 36 with `cmd uimode night yes|no`, and (R2) at 320 dp and ≥600 dp;
  - P12-03..05 launcher icons, with the API 28 round mask in the adaptive capture;
  - P12-04 themed icons on 34/36;
  - the 16 KB check.
- G11e at the cutover: the handoff filmstrips; RA-25's font change; (R2) the locale change; `am kill` + Recents.
- G11P only: a median of 10 cold starts ≤ 1000 ms at the hide-call marker, routed runs only.

FALSE-GREEN TRAPS
- RA-27: `am start -W` and "Displayed" time the splash.
- RA-28: a unit pin on useTokens says nothing about Android's night resolution.
- RA-30, and RA-14 (no splash in the lab).
- jest.setup.js:130 (isVisible false).
- (R2) A density PNG left in any `drawable-<dpi>/` directory beats the vector at that density. A test that checks only that the vector exists passes over it.

PROPOSED TESTS (P12) — m/src/__tests__/

=== shadow.bootsplashResources.test.ts (R2) ===
// B1-RA-28, B1-RA-29, B1-RA-31 · QA-161. (R2, P12-I A) One vector per face under drawable/ and drawable-notnight/,
// and no density bitmap left to beat it. RED at 118e7fd: only res/values/colors.xml defines bootsplash_background,
// the logo is five density PNGs, and AppTheme sets no windowBackground (RA-31 waits on F2's styles.xml).
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../testing/guards/productionImports';

const RES = path.join(APP_ROOT, 'android', 'app', 'src', 'main', 'res');
const read = (...p: string[]) => fs.readFileSync(path.join(RES, ...p), 'utf8');
const colourIn = (dir: string, name: string): string | null => {
  const f = path.join(RES, dir, 'colors.xml');
  if (!fs.existsSync(f)) return null;
  const m = new RegExp(`<color name="${name}">([^<]+)</color>`).exec(fs.readFileSync(f, 'utf8'));
  return m ? m[1].trim().toLowerCase() : null;
};
const logoFilesIn = (dir: string) => fs.readdirSync(path.join(RES, dir)).filter((f) => /^bootsplash_logo\./.test(f)).sort();

describe('shadow · P12 · the splash ground and mark per qualifier', () => {
  it('B1-RA-28: exactly values/ and values-notnight/ define bootsplash_background, and they differ', () => {
    const definers = fs.readdirSync(RES).filter((d) => d.startsWith('values') && colourIn(d, 'bootsplash_background') !== null).sort();
    expect(definers).toEqual(['values', 'values-notnight']);
    expect(colourIn('values', 'bootsplash_background')).not.toBe(colourIn('values-notnight', 'bootsplash_background'));
  });

  it('B1-RA-29: exactly drawable/ and drawable-notnight/ hold the logo, each one vector, and the two differ', () => {
    const holders = fs.readdirSync(RES).filter((d) => d.startsWith('drawable') && logoFilesIn(d).length > 0).sort();
    expect(holders).toEqual(['drawable', 'drawable-notnight']);
    for (const d of holders) expect(logoFilesIn(d)).toEqual(['bootsplash_logo.xml']);
    const dark = read('drawable', 'bootsplash_logo.xml');
    const light = read('drawable-notnight', 'bootsplash_logo.xml');
    expect(dark).toMatch(/<vector\b/);
    expect(light).toMatch(/<vector\b/);
    expect(dark).not.toBe(light);
  });

  it('B1-RA-31: AppTheme draws its window on a colour both qualifiers define', () => {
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

STABILITY: Read at I, not run. Nothing in P12 is pinned yet. RA-25's native half now has an owner (LA). The JS half is required regardless. No blocker.
