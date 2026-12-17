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

## Still open
- Skia blur and pebble unverified on a device (needs an emulator capture with a manifest); gallery scene is in the catalogue but has no capture plan yet.
- `react-native-haptic-feedback` dependency not removed (`jest.setup.js` mocks it, outside the claim).
- T-25: 49 other-track files still import the old layer (baseline shrinks as tracks migrate).
- Android splash colour still Abyss `#060B11` (OPEN-7 recommends `#F3F6FA`); OPEN-14, OPEN-26, OPEN-27 not implemented.
- Pre-existing failures on origin/main: labTypefaceGate, TypefaceProvider, nativeTextUnderline, fullTscRatchet, ConnectServices x2, UpNextSheet x2, LiveHeartRateCard.
