# Pebble & Glass tokens: the contract

`pebble-glass.tokens.json` is the one token file that replaces the Abyss tokens (DEC-206, the V1 direction). This folder is a contract: it states values and rules. Track 1 (design tokens and components) implements it in code and writes the tests listed below. Nothing here is code.

Validate the file with:

```
node -e "JSON.parse(require('fs').readFileSync(process.argv[1]))" docs/contracts/tokens/pebble-glass.tokens.json
```

## 1. How to read the file

**Precedence.** Numbers: dev-spec rounds 15 to 20 first, then the older dev-spec rounds. Look: the prototype wins. Rulings (the design bullet of the build prompt, DEC-206) bind both. Where two sources disagree and no later round settles it, the leaf has status `open`, carries the recommended value, and is listed in section 4.

**Shape.** Every leaf is an object with a `$value` key (DTCG style):

```
"primary": { "fill": {
  "$type": "color",
  "$value": { "hex": "#E1EEF2" },
  "$extensions": { "com.kokonada": { "source": "...", "status": "open", "note": "OPEN-1: ..." } } } }
```

- `$type`: `color`, `dimension` (dp), `fontSize` (sp), `duration` (ms), `number`, `string`, `boolean`, `array`, `cubicBezier`, `fontFamily`, `fontWeight`, `composite` (an object value such as a gradient, a shadow or a palette).
- Colours are `{ "hex": "#RRGGBB", "alpha": 0..1 }`; alpha is omitted when it is 1.
- `source`: the dev-spec section and line range, or `prototype.html:<line> (<rule>)`, or a ruling. Every leaf has one.
- `status`: `spec` (stated in the dev-spec or a ruling), `prototype` (look only in the prototype), `derived` (computed, verify on the emulator), `carried` (kept from the Abyss tokens), `open` (see section 4).
- Mood anchors and body words are `composite` leaves holding `night`, `day`, `oklch`, names and grid position. Their night hex equals the dev-spec table (recomputed from the OKLCH values). Their day hex is derived with the prototype's day branch (OKLCH lightness 0.62 for p, 0.58 for s, 0.66 for a), because the dev-spec gives only the lightness range (OPEN-4).

**Themes.** `themes.night` and `themes.day` have the same keys. A component reads `themes.<theme>.<key>`; strings such as `themes.<theme>.primary.fill` inside `components` are references, not values. `constant` holds values that never change with the theme (the music-player plate, the Google button, the system splash).

**Groups.**

| Group | Holds |
| --- | --- |
| `themes.night`, `themes.day` | ground, text levels 1 to 3, hairline, scrim, glass layers, control border, focus ring, danger, primary button, selected state, toggle, coach bubble, disclosure notice, dialog action bar, neutral palette |
| `constant` | music-player plate, Google button, app icon, system splash |
| `color.mood` | 16 anchors plus the balance anchor, 5 body words, blend rules, palette transitions |
| `typography` | families, 7 scale steps with 100%, 130%, 200% sizes, extra sizes, large-text rules |
| `layout` | base screen, tested screens, 48dp target, padding, tab bar, mini player, CTA, plate, pebble placement per screen, ink field |
| `spacing`, `radius`, `elevation` | measured values from the prototype (no spacing scale in the dev-spec, OPEN-22) |
| `motion` | durations, easings, press, sheet, dialog, splash, reduced motion |
| `components` | primary button, secondary and quiet buttons, selected state, chip, segmented control, sheet, erasure dialog, toggle, tab bar, input field, disclosure notice, legal surface |
| `rules` | R-01 to R-10, one line each, mirrored by the tests in section 2 |

**Size of the contract.** 297 leaves: 134 `spec`, 134 `prototype`, 24 `open`, 1 `derived`, 4 `carried`. The 17 mood anchors and 5 body words are counted among the `spec` leaves; their day hex is derived. Hebrew UI strings are not tokens and are not in this file; the only strings here are identifiers and the two fixed phrases the tests need ("אי אפשר לשחזר", "n מתוך 3 נקודות").

**Names.** "Ivory" (שנהב) is the primary button fill. "Ink" is the Field (דיו), the Skia colour field over `ground`. "Pebble" is the חלוק. The mood names are the prototype's neutral nouns (לחץ, דריכות, ...); the dev-spec table's masculine adjectives are kept as `heLegacyAdjective` for search only (OPEN-8).

## 2. Testable statements (each is a test Track 1 must write)

Every row is one test. "Fails when" says what the test must catch. Values quoted from the contract are re-read from the JSON, never copied into the test.

| ID | Statement | Test | Fails when |
| --- | --- | --- | --- |
| T-01 | Every leaf carries a source and a status; every `open` leaf names an `OPEN-n` that exists in section 4 | Walk the JSON | a leaf lacks `$extensions["com.kokonada"].source` or `.status`; an `open` leaf has no `OPEN-n` in its note, or the id is missing here |
| T-02 | Colour values are well formed | Parse every `color` leaf | a hex is not `#RRGGBB`, or an alpha is outside 0..1 |
| T-03 | One primary button per screen, ivory fill, never mood-tinted | Render each screen fixture; count `primaryButton` instances; repeat under all 16 mood anchors, the 5 body words and the neutral palette | a screen has 2 or more; its fill differs from `themes.<theme>.primary.fill` in any state; the fill changes between mood fixtures |
| T-04 | "Selected" is a 1.5dp ring plus a translucent fill, never the primary fill | Render chip, segment, set length, direction, diversity step selected and unselected, both themes | the selected fill equals `primary.fill`; the ring is not `selected.ring` at 1.5dp; the fill alpha is 1 |
| T-05 | Every erasure dialog has equal cancel and delete buttons and the line "אי אפשר לשחזר" | For each of the 7 dialogs in `components.erasureDialog.appliesTo`: measure the two action buttons (width, height, fill, border, weight, font size); read the "cannot restore" row from data, not by regex | the two differ in any of those; either uses `primary.fill`; either is under 48dp; the row is missing or is not flagged in the data |
| T-06 | 48dp targets, measured on the view | On the emulator (Maestro or the accessibility scanner), every pressable has bounds of at least 48 by 48dp; a lint rule bans `hitSlop` in the design-system components as the way to reach 48 | any bound is under 48; a 40dp pill is not wrapped in a 48dp Pressable |
| T-07 | No vibration, no sound | Static scan: no `Vibration`, no haptic library in `package.json`, no `VIBRATE` permission, no `haptics` token group; the generated token module exports no haptic names | any of them exists |
| T-08 | Legal and entry screens are never mood-tinted | For each surface in `components.legalSurface.surfaces`, render with each mood and body fixture; the pebble and ink colours equal `themes.<theme>.neutralPalette` | a colour differs between fixtures, or differs from the neutral palette |
| T-09 | Never-red and no-yellow colour rule | Sweep: every anchor p, s, a (night and day) plus a 41 by 41 valence-arousal grid and 11 body-to-mood mix steps; hue 345 to 55 allowed only with chroma 0.0145 or less; no anchor mixes hue below 90 with hue above 300 | any sample is in the band above the cap; a mix crosses the 90 and 300 rule |
| T-10 | Contrast | Computed: `text.1`, `text.2`, `text.3` on `ground` at least 4.5:1 in both themes; `primary.text` on `primary.fill` at least 4.5:1; day `controlBorder` against the sheet fill at least 3:1; body text at least 4.5:1 against the brightest ink point under it (render test) | any ratio is lower. Reference values from this contract: night 17.2, 12.1, 9.0; day 16.1, 8.2, 5.1; primary night 15.4, day 17.5; day control border 3.9 at alpha .55 |
| T-11 | Splash timing | Fake clock: ready at 0.2 s stays until 0.6 s; ready at 1.0 s hides at 1.0 s; never ready hides at 1.5 s | shorter than 600 ms, longer than 1500 ms, or not tied to readiness |
| T-12 | Type rules | Scan the styles: Bellefair never below 24sp; Heebo elsewhere; `allowFontScaling` never false; `maxFontSizeMultiplier` set only on `voice.m` and `voice.l` | any breach |
| T-13 | Large text | Resolve each scale token at 100%, 130%, 200% and compare with the table within 0.5sp; Maestro at 130% and 200% on 360 by 640 and 390 by 844 for the 7 screens | a size is off by more than 0.5sp; any overflow, clipping or horizontal scroll |
| T-14 | Reflow | Pairs of items stack below 375dp width or above 150% font scale; the plain pebble decoration is 64dp on small screens and absent at 200%; consent sheet is full screen on small screens or 200% with two equal buttons | any pair does not stack; the decoration shows at 200% |
| T-15 | Reduced motion | With the OS setting on: no press scale, field frozen on one frame, breath stopped, screen transition is a 200 ms crossfade, sheets and dialogs do not animate | any animation runs |
| T-16 | Motion values | Press 100 ms at scale 0.98 (OPEN-2); sheet rise and fall from `motion.sheet`; pebble breath 6 s with plus or minus 2% and no link to heart rate | a value differs, or the breath input includes heart rate |
| T-17 | Toggle | 46 by 28dp, thumb 22dp; neutral colours; in Hebrew the thumb on the left means on; the state is announced "פועל" or "כבוי" | size, colour or RTL side differ; no announcement |
| T-18 | Sheet and dialog | Sheet at most 88% of the height; draggable to close; the action bar stays visible with long text; the sheet is drawn in the root, not in a `Modal` | any of them fails |
| T-19 | Plate | Diameter at least 220dp; at most 3 dots; a fourth tap evicts the first; label "n מתוך 3 נקודות"; the list alternative is always present | any of them fails |
| T-20 | Glass | Blur 18 with saturate 1.3 only on tiles, secondary CTA, tab bar, sheets, dialogs, never a full-screen background; fallback fill when blur is off or the device is in low-power mode | blur on a full background; no fallback |
| T-21 | Body before a tap | With no tap: the colour comes from the body palette only and the word is one of the five body words; no valence word is shown; a mood word appears only after the user's tap | a mood word or a valence-based colour appears first |
| T-22 | Palette transitions | Neutral to colour about 1.1 s time constant; colour to neutral on a legal screen about 0.3 s; mood to mood about 3 s to 90% | a constant differs by more than 10% |
| T-23 | Tabular numbers | Heart rate, HRV, times and percentages use tabular figures; English ranges are isolated left to right; the progress bar is left to right in Hebrew | any number text lacks it |
| T-24 | Freshness | The generated token module's source hash equals the SHA-256 of this JSON (same pattern as the existing generated tokens test) | the JSON changed and the module did not |
| T-25 | No residue | After migration no shipped file imports `design-tokens/direction.abyss.tokens.json`, the `abyss` direction, or the Aurora `colors` object from `src/design/tokens.ts` | any import remains |

## 3. Abyss to Pebble & Glass mapping

Abyss sources: `design-tokens/direction.abyss.tokens.json`, `design-tokens/base.tokens.json`, generated into `mobile/KokonadaHealth/src/design/v2/tokens/`. The older Aurora layer (`src/design/tokens.ts`, `theme.ts`) is also still in the tree; its colours are not carried over (section 3, last rows).

| Abyss token | Pebble & Glass | Change |
| --- | --- | --- |
| `color.dark.ground` #030C15 | `themes.night.ground` | same value |
| `color.light.ground` #EFF7F8 | `themes.day.ground` #F3F6FA | new value |
| `color.*.surface1`, `surface2` (opaque) | `themes.*.glass.fill`, `glass.fallbackFill`, `glass.fallbackSheetFill` | opaque surfaces become translucent glass; fallbacks cover no-blur |
| `color.dark.text.primary` #E1EEF2 | `themes.night.text.1` #EAF1F3; the old value survives as `primary.fill` (OPEN-1) | value moves, role changes |
| `color.light.text.primary` #0C1F2C | `themes.day.text.1` #0E1B25 | new value |
| `text.secondary` #98A8AE, `text.tertiary` #808F96 | `text.2` (ivory at 84%), `text.3` (ivory at 72%) | opaque greys become alphas |
| `text.onTint`, `text.onInk` | `primary.text` (#0B1620 night, #FFFFFF day) | |
| `line.hairline` | `hairline` (white 12% night, ink 17% day) | alpha instead of opaque |
| `line.control`, `button.keyline` (1.5dp), `input.keyline` | `controlBorder` (glass border at night, ink 55% in day); glass border width 1dp; selected ring 1.5dp | day gets its own control border |
| `focus` (text.primary, 2dp, offset 2dp) | `focusRing` | same rule |
| `scrim` (alpha .72) | `scrim` (alpha .55) | new value |
| `selection` | none | no Pebble & Glass source; keep the Abyss value until the designer decides (OPEN-26) |
| `emotion.joy/calm/reflective/intense` core and deep (4 hues) | `color.mood.anchors` (16 plus balance) and `color.mood.body` (5) | 4 colours become 22 |
| `neverRed.*` (design 345 to 55, floor 0.015; check 350 to 50, floor 0.02) | `color.mood.blend.forbiddenHueDeg`, `chromaCapInForbiddenBand` 0.0145, `noMixAcross` | keep `neverRedSweeps.ts`, point it at the new anchors |
| `plate.*` (rim, ring, face; diameter 264 to 340) | `layout.plate` (diameter 220 to 236, inner radius 118, ring 142) | much smaller board |
| `bead.*` (16px, highlight, shadow) | `layout.plate.dotSizeDp` 8dp white dot with glow | |
| `field.*` (K, cap, lobes, drift, warp, shimmer, breath, stillTime) | `layout.field` (82 by 178 cells, 30 fps, whole-cycle spiral) plus mood palette | shader parameters have no Pebble & Glass source (OPEN-27) |
| `breath.*` (stress-linked changes) | `motion.pebbleBreath` (6 s, 2%, never tied to heart rate) | rule inverted: no pulse by heart rate |
| `nav.*` (height 64, icon 24, flat surface) | `layout.tabBar`, `components.tabBar` (floating glass, 62dp, 278dp wide, icon 22) | floating glass |
| `topBar.*`, `well.*`, `quiet.*`, `avatar.*` | none, except avatar: visual 36dp inside a 48dp pressable | remove unless a Track 2 screen needs one (OPEN-27) |
| `cta.height` 56, `cta.radius` pill | `layout.cta.minHeightDp` 50, pill radius | OPEN-19 |
| `cta.pressScale` 0.98, `motion.press` 100 ms | `motion.press` | same (OPEN-2) |
| `toggle` 52 by 32, thumb 24 | `components.toggle` 46 by 28, thumb 22 | smaller |
| `slider.*` | the five-step diversity bar (prototype `.step5`) | not tokenised yet (OPEN-27) |
| `input.field.minHeight` 56 | `spacing.field.minHeightDp` 64; error border 2dp plus "!" | |
| `row.min` 56, `row.twoLine` 72 | `spacing.row.minHeightDp` 52 | |
| `sheet.radius` 28, `dialog.radius` 20 | `radius.sheetTop` 30, `radius.dialog` 28 | |
| `notice.*` | `components.disclosureNotice`, coach bubble, offline banner radius 16 | |
| `radius.xs..xl` 6, 10, 14, 20, 28 | role-named radii in `radius` | by role, not by size |
| `radius.pill` 9999, `radius.art.*` | `radius.pill`, `radius.albumArtPhone`, `radius.albumArtLarge` | carried |
| `spacing.0..12` | `spacing.scale` (carried) plus role values | OPEN-22 |
| `type.face.ui` Heebo, `type.face.voice` Bellefair | `typography.families` | same |
| `type.face.voiceFallback` Frank Ruhl Libre | `typography.families.voiceFallback` | OPEN-14 |
| `type.voice.m` 24sp | `typography.scale["voice.s"]` 24sp | renamed: the new `voice.m` is 32sp |
| `type.voice.l` 30sp | `typography.scale["voice.l"]` 40sp | |
| `type.ui.body` 16/24, `type.ui.legal` 14/20 | `typography.scale.body` 16sp at 1.45; `label` 14sp; `extra.legalList` | |
| `type.voice.minSize` 24 | `typography.rules.minVoiceSizeSp` | same |
| `motion.respond` 350, `settle` 600, `drift` 1200, `pop` 420, `gather` 2400 | `motion.sheet` 320 and 240, `motion.pebbleGlide` 600, `motion.dialog` 300, `motion.enter` 450 | drift and gather have no equivalent |
| `motion.fadeReduced` 150 ms | `motion.reducedMotion.screenTransition` 200 ms | dev-spec wins |
| `haptics.*` (5 vibration patterns) | deleted | rule R-06; also remove the haptic library from `package.json` |
| `brand.mark.splash` 128 | `layout.pebblePlacement.screens.splash` (radius 80) and `constant.systemSplash.pebbleSize` 160 | |
| `content.maxWidth` 560 | `layout.contentMaxWidth.dialogsMaxDp` 560 | same |
| Aurora `state.danger` (#FF9BA0, #B4322F) | `themes.*.danger` (outline, glyph and text, no hue) | OPEN-11 |
| Aurora `emotionAnchors`, `aurora`, gold accent, `glassAlpha` | none | retired with the direction |

## 4. OPEN: where the sources disagree or are silent

Each item lists the sources, what the JSON currently holds, and the recommendation. Rule used: dev-spec rounds 15 to 20 win over the prototype for numbers; the prototype wins for look. Round 14 and earlier are not in the 15 to 20 override, so they do not beat the prototype unless the prototype is silent.

- **OPEN-1. Ivory (primary fill) hex.** Dev-spec round 14: #EAF1F3. Prototype final CSS (`.app .solid`, line 111) and the Abyss `text.primary`: #E1EEF2. The prototype also paints the lit toggle track #EAF1F3, so two near-identical ivories coexist. JSON holds #E1EEF2 for `primary.fill`, #EAF1F3 for `text.1` and the toggle. Recommendation: keep both as the prototype shows them (look wins), and record the designer's choice to unify in the ADR that replaces ADR-0017. Contrast of #0B1620 on either is above 15:1, so tests do not depend on the choice.
- **OPEN-2. Press feedback.** Dev-spec round 14: scale 0.96 at 120 ms. Prototype (lines 116 and 117) and Abyss: 0.98 at 100 ms. Recommendation: 0.98 at 100 ms (two sources agree, the round-20 audit also proposes closing it this way), none under reduced motion.
- **OPEN-3. `text.3` alpha.** Colour table: 66%. Round 14 and prototype: 72% (night); day 64% in all. Recommendation: 72% (night). The table row is stale. Minimum size 12sp.
- **OPEN-4. Day hex of the 16 anchors and 5 body words.** The dev-spec gives only "OKLCH lightness 0.58 to 0.66". The JSON holds hex computed with the prototype's day branch (p 0.62, s 0.58, a 0.66). Recommendation: accept the computed values after a contrast render test (T-10); the designer signs the day sheet.
- **OPEN-5. Day hairline.** Colour table: ink at 10%. Round 17 ("thin lines stronger in day") and prototype: 17%. Recommendation: 17%.
- **OPEN-6. Visual height of small buttons.** The prototype draws pills 40dp and segments 38dp, reaching 48 with CSS `::after`; the dev-spec only says 48dp. React Native cannot do that. Recommendation: draw the 40dp pill inside a 48dp Pressable (T-06); do not use `hitSlop`.
- **Amendment (designer review of #377 at `e24ca7b`). Neutral surfaces.** The lock screen and the app-lock screen are always neutral, like legal screens (prototype `S.screen` neutralisation): a mood colour there is visible to anyone near the phone. A legal sheet shown over a non-legal screen turns the field neutral while it is open. Overlays (sheet, dialog, tab bar, mini player) paint their own glass fill and never read the canvas glass registry.
- **OPEN-7. Day ground.** Colour table and prototype palette: #F3F6FA. System splash resource (round 9): #F5F7FA. Recommendation: #F3F6FA everywhere, including the Android day splash resource, so the first frame matches the app; the designer confirms. **Ruled by the designer (review of #377 at `e24ca7b`):** the system splash is #030C15 at night and #F3F6FA by day.
- **OPEN-8. Names.** Dev-spec table: masculine adjectives (לחוץ, דרוך, ...), body word "ער". Prototype: neutral nouns (לחץ, דריכות, ...), body word "זריז" ("Brisk"). Round 15 asked for gender-neutral wording; round 20 replaced "ער" with "זריז". DEC-206 still lists "ער". Recommendation: nouns and "זריז" (later rounds win). The DEC list needs an update.
- **OPEN-9. Blend formula.** Dev-spec: "Gaussian weighted mean, σ = 0.035". Prototype: weight = exp(-(distance squared) / 0.035). Those differ (a Gaussian with σ = 0.035 would divide by 0.00245). Recommendation: reproduce the prototype formula (the look was approved on it) and write "denominator 0.035" in the code comment; correct the dev-spec wording.
- **OPEN-10. Day glass-button border.** Round 20 text implies ink at 50% (3.17:1 on its sample). Prototype uses 55% (3.9:1 on the day sheet). Recommendation: 55%; any value at or above 3:1 passes T-10.
- **OPEN-11. Danger colour.** No source defines a danger hue, and DEC-081 bans the red band. The old Aurora `state.danger` (pink-red) conflicts with it. Recommendation: no chromatic danger token; an error is 2dp outline in `text.1`, a "!" glyph and text (dev-spec line 377, prototype `.fld.bad`). Destructive actions stay equal-weight (T-05). The owner can add a hue later; none exists to add today.
- **OPEN-12. Secondary text on the day primary button.** The prototype does not override it; at night it is dark ink at 72%. Recommendation: white at 72% in day (derived).
- **OPEN-13. Day border of the disclosure notice.** Not overridden in the prototype. Recommendation: the day neutral hairline.
- **OPEN-14. Heading fallback font.** No source. Abyss names Frank Ruhl Libre as the fallback; the prototype keeps it only as a comparison switch. Bellefair is final (DEC-206 ruling 9). Recommendation: keep Frank Ruhl Libre as the fallback, which needs a licence and bundling check by the compliance review.
- **OPEN-15. `maxFontSizeMultiplier` on `voice.s`.** The dev-spec limits the cap to `voice.m` (1.24 derived) and `voice.l` (1.17 derived). `voice.s` therefore grows from 24 to 36sp at 200%. Recommendation: leave it uncapped as stated, verify on the emulator (UI-691), and cap it only if a dialog title overflows.
- **OPEN-16. Secondary row text size.** Typography table: caption 12sp. Round 14: row secondary text 13sp. Recommendation: both exist: `caption` 12 for labels and axes, `extra.rowCaption` 13 for rows and sheets; 12sp is the floor.
- **OPEN-17. Font weight 600.** The table lists Heebo 400 and 500 only; the prototype uses 600 on the primary button and selected states, and round 14 names them. Recommendation: allow 600 for those two roles only.
- **OPEN-18. Line heights.** Only body 1.45, voice.m 1.12, rows 1.4, notice 1.3 and the legal list 1.5 appear in a source. The JSON inherits 1.45 for the rest and 1.12 for voice.l. Recommendation: the designer fixes the table in the replacing ADR; the contract keeps ratios, not dp, so large text scales cleanly.
- **OPEN-19. CTA height.** Dev-spec 50dp or more; prototype 50; Abyss token 56. Recommendation: 50 minimum.
- **OPEN-20. CTA width.** Dev-spec line 140: "full row minus 50dp on each side"; the prototype makes it the full content column (22dp margins). Recommendation: full content column; the dev-spec sentence looks like a leftover.
- **OPEN-21. Backdrop blur in React Native.** The dev-spec states blur 18 and saturate 1.3 but not how to build it. The round-20 developer audit recommends drawing the glass panels in the same Skia canvas as the ink (BackdropFilter, ColorMatrix), with a static fill in battery saver. Recommendation: adopt that; the ADR replacing ADR-0017 must allow glass and blur (it still argues against them).
- **OPEN-22. Spacing scale.** The dev-spec has no scale. The JSON carries the Abyss 4-point scale plus the measured role values (row, tile, sheet, dialog). Recommendation: keep the scale for new code; role values win in components.
- **OPEN-23. Sheet timing.** Dev-spec: rise 320 ms, fall 240 ms. Prototype: rise 380 ms, no fall. Recommendation: 320 and 240 with the prototype's easing (0.2, 0.8, 0.2, 1).
- **OPEN-24. Disabled primary button.** Round 14 and the prototype: dashed outline, transparent. The repo rule R9 says there is no disabled button state. Recommendation: keep the dashed state (it is the approved look) and have the owner or architect amend R9; until then Track 1 builds it behind the token.
- **OPEN-25. Splash length.** Build prompt and prototype: at least 0.6 s, at most 1.5 s. Dev-spec round 9: "everything within one second" (CMP-116); round 20 lists "length of the splash" as open; the designer audit proposes a 4 s breath on first launch only. Recommendation: the prompt's 0.6 to 1.5 s (a ruling, so it binds), and amend CMP-116.
- **OPEN-26. Text selection highlight.** Abyss has an opaque `selection` colour; no Pebble & Glass source. Recommendation: keep the Abyss value rendered over the new ground until the designer sets one; write a contrast test with `text.1`.
- **OPEN-27. Abyss parts with no Pebble & Glass source.** Ink shader parameters (K, cap, lobes, drift), the five-step slider, top bar, well, quiet, skeleton. Recommendation: delete the ones no Track 2 screen uses; for the shader, keep the Abyss parameters (`field.*` in `design-tokens`) as a code constant until the designer supplies Pebble & Glass values, and mark them non-contract.
- **Also not decided here (owner):** the final wording of every regulated slot, including the disclosure notice (a DEC owned by the owner); the contract only fixes its size (13sp) and the rule that it is never clipped or hidden.

### Resolved without a question (dev-spec rounds 15 to 20 or the prototype settle it)

| Item | Abyss repo | Contract value | Why |
| --- | --- | --- | --- |
| Toggle size | 52 by 32 | 46 by 28 | dev-spec components table and prototype agree |
| Tab bar | 64 | 62 (84 at 200%) | dev-spec layout |
| Plate | 264 to 340 | 220 minimum, 236 maximum | dev-spec layout |
| Reduced-motion crossfade | 150 ms | 200 ms | dev-spec motion |
| Splash pebble position | 195, 360, radius 98 (round 1 table) | 195, 422, radius 80 | round 9 and the prototype agree |
| Day glass-button border | white at 85% | ink at 55% | round 20 |
| Haptics | 5 patterns | none | round 15 audit and the no-vibration ruling |
