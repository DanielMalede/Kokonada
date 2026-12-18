# Track 1 progress: Pebble & Glass tokens and components

Branch `feat/bp-t1-tokens-components`, draft PR #377, ledger slot M01. Contract: `docs/contracts/tokens/` (phase 0 worktree, read only).

## Plan (new code under `mobile/KokonadaHealth/src/design/pg/`; the Abyss layer stays as deprecated aliases)

1. Token file `mobile/KokonadaHealth/scripts/brand/pebble.tokens.json` (byte-copy of the contract; NOT in `design-tokens/`, see Blocked) + T-01/T-02 tests.  [in progress]
2. Generator + `pg/tokens/pebble.generated.ts` with the SHA-256 (T-24), no haptic names (T-07).
3. Colour core: mood blend, body palette, transitions (T-09, T-21, T-22), contrast (T-10).
4. Type scale and Text (T-12, T-13, T-14, T-23).
5. Components: ink background, pebble, glass panel (T-20), primary button (T-03), selected state, chip, segmented (T-04), toggle (T-17), sheet (T-18), erasure dialog (T-05), plate (T-19), splash timing (T-11), 48dp Pressable + lint rule (T-06), reduced motion (T-15), motion values (T-16).
6. Haptics no-op shim, drop `react-native-haptic-feedback` (T-07). Residue scan (T-25).
7. Component gallery under the design lab, night/day, Hebrew/English.
8. Full mobile jest, tsc, design-system lint.

## Done (all under mobile/KokonadaHealth unless noted; each with tests, targeted jest green)
- `scripts/brand/pebble.tokens.json` byte copy of the contract; T-01/T-02 (contract.test.ts), T-24 freshness, generator `scripts/brand/pebbleTokens.mjs` + CLI, `src/design/pg/tokens/pebble.generated.ts` (values, `PEBBLE_EXTRAS` for numeric `$extensions`).
- Colour: mood blend (OPEN-9, exp(-d^2/0.035)), body palette, neutral palette, OKLCH mixing that never crosses the red band, exponential transitions (T-09, T-21, T-22), contrast incl. text.3 on every palette colour (T-10).
- Type scale and PGText (T-12, T-13, T-14, T-23). Motion values, breath, splash controller (T-11, T-15, T-16). PGProvider (theme, direction, reduced motion, font scale, width, blur).
- Components: Pressable48 (48dp on the view, hitSlop throws), buttons (one primary per screen), chip, segmented, step bar, toggle (T-17), sheet (T-18), erasure dialog (T-05, equal buttons, "אי אפשר לשחזר"), plate (T-19), tab bar, progress bar, range text, glass panel and registry (T-20), ink canvas + pebble in one Skia canvas (OPEN-21), screen surface (legal screens always neutral, T-08), component gallery (night/day x Hebrew/English), barrel `src/design/pg/index.ts`.
- No vibration: `src/design/haptics.ts` is a no-op shim (T-07, static scan test). Residue ratchet T-25: `pg/__tests__/residue.baseline.ts` lists the 49 other-track files that still import the old layer; it can only shrink.
- Lint: `kokonada/no-hit-slop` rule (T-06), enforced in `src/design/pg/**` as a scoped gate rule (`eslint.design-system.js` `scopedRules`, `scripts/lint/collect.mjs` `scoped`), policy tests in `designSystemConfig.test.ts` and `gate.integration.test.ts`.
- Lab: `src/design/lab/sceneGroups/pg.ts` + `scenes/PGGalleryScene.tsx` (`pg.abyss.<dark|light>.gallery.<he|en>`), tested standalone (`__tests__/pgGalleryScenes.test.tsx`).

## Follow-up done (coordinator's four blockers; rescoped four times: deadList.ts, importGraph.mjs, sources.mjs and its test, labStampTokens.test.ts, pinnedCallers.test.ts, capture.mjs)
- Token file is back at `design-tokens/pebble.tokens.json`. `scripts/tokens/lib/sources.mjs` skips it (`PEBBLE_FILE`), proved by `scripts/tokens/__tests__/sources.test.ts`. `labStampTokens.test.ts` compares the Abyss sources to TOKENS_SOURCE and the Pebble file to `PEBBLE_SOURCE_SHA256` (the lab stamp hashes both).
- QA-116: 68 `src/design/pg` exports on the dead list under `UI-700` (row added to the TASKS Inbox, naming each in backticks); `DEAD_LIST_CEILING` 293 -> 361 (+68). Test helpers moved from `pg/testing/` to `pg/__tests__/__fixtures__/` so they are not production exports.
- Lab: `LAB_PG_MODULES` in `scripts/lab/importGraph.mjs` admits only `.ts`/`.tsx` under `src/design/pg/` that are not tests/mocks/fixtures; planted denials and the barrel's closure are pinned in `labExclusion.test.ts`. `pg` registered in `scenes.ts`; `sceneGroups.test.ts`, `FIELDLESS` and the `pg.` surface rule in `scripts/lab/capture.mjs` updated. `labScenesRtl.test.tsx` frames the gallery's stage with the gallery body stubbed (the Yoga model refuses text, padding and gaps); `pgGalleryRtl.test.tsx` holds the real body to the device direction, its one by-the-edge node and its words, in both faces and languages.

## Round 2 (designer REVISE at e24ca7b), all items test first, one commit per group
- A1 glass composite and contrast guard (`glassStyle.ts` flatten, `overlayLook`); A2 overlays never use the canvas registry, tiles re-measure on scroll and layout (`GlassPanel.tsx`, `ScreenSurface` scroll bus); A3 plate board `direction:'ltr'`, toggle thumb from the logical start.
- B4 `glassLook(kind)`; B5 minHeight plus padding (tested at font scale 2.0); B6 sheet and dialog hide what is behind them and close on back unless busy; B7 the sheet opens its own PrimaryScope; B8 safe-area insets on the tab bar and the sheet action bar; B9 tab icons (`PGIcon`) at 22dp, stroke 1.6, 12px labels; B10 `PGProvider` reads battery saver into `lowPower` (a local `PowerSaveSource`, `createPowerSaveSignal`) and the live font scale; B11 palette transitions inside `ScreenSurface` (`color/moodField.ts`, `useMoodPalette.ts`), never-red sweep over the mixes (`keepOutOfRed`); B12 lock and app lock always neutral, a legal sheet turns the field neutral; B13 Android splash (`values-night` #030C15, `values-notnight` #F3F6FA); B14 `react-native-haptic-feedback` removed.
- C15 the ink field is a Skia runtime shader (`ink/inkShader.ts` SkSL, `inkEffect.ts`, `InkField.tsx`): 82 by 178 cells drawn once per 30 fps step on the UI thread (`inkPhase.ts` from `useFrameCallback`, a derived value builds the image), upscaled bilinear, 'plus' at night; speed 0.8 + 0.5 x tap energy, x0.45 in battery saver, 0 under reduced motion, never the heart rate. Parity: `inkShader.skia.test.ts` holds the shader to `__fixtures__/inkFieldReference.ts` (float32 hash) within 3 of 255 on the sampled cells. Contrast: the field is not capped; `quietAlpha` raises the quiet zones to what text.3 needs on the brightest ink (checked by `inkContrast.test.ts` over the title and footer boxes, every palette, three pebble placements, two phases); the entry screens (no zone in the prototype) get only the dimming their neutral ink needs. `inkAlphaCap` now serves only the blob fallback (the shader failing to compile).
- C16 the pebble (`ink/Pebble.tsx`, `pebbleModel.ts`): halo, deep shaded rim, day white wash, 1px rim line, a slight ellipse (0.97, 0.2 rad), the 6 s breath from Skia's clock on the UI thread (none under reduced motion); the clear lens (blurred backdrop, edge shade, rim, highlight, glint, contact shadow) on entry, legal and colourless screens, cross-faded by the colour weight.
- D 48dp minimum applied after the caller's style; night text shadow in `PGText`; QuietButton 14sp (label step); SecondaryButton weight 500; multi-select chip check (`Chip multi`); gallery `mood` prop; stale comment and id explanation in `sceneGroups/pg.ts`. Not done: the press colour change (the prototype's only press colour is `button.row:active` and there is no Row component yet); gallery mood scenes in the lab (need new scene ids and capture plans).
- Dead list: 27 entries added, `mixPalettes` removed (net +26), `DEAD_LIST_CEILING` 361 -> 387, `UI-700` row names them. New rows `UI-701` (colours into the token file) and `UI-702` (contract questions).

## Still open
- Skia blur and pebble unverified on a device (needs an emulator capture with a manifest); gallery scene is in the catalogue but has no capture plan yet.
- T-25: 49 other-track files still import the old layer (baseline shrinks as tracks migrate).
- OPEN-14 and OPEN-26 not implemented; OPEN-27 is done (the shader). The Android values/colors.xml fallback #060b11 stays as a pinned fallback; the night and notnight qualifiers carry the real colours.
- Pre-existing failures on origin/main: labTypefaceGate, TypefaceProvider, nativeTextUnderline, fullTscRatchet, ConnectServices x2, UpNextSheet x2, LiveHeartRateCard.
