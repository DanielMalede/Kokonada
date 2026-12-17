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

## Blocked / not done (need a decision or a path outside the claim)
- Token file location: the contract names `design-tokens/pebble.tokens.json`, but `scripts/tokens/lib/sources.mjs` reads EVERY top-level `.json` there as an Abyss source, so a third file fails scripts/tokens (schema, freshness, generate, secretScanShape) and scripts/lab/labStampTokens (5 suites green on main). `scripts/tokens/**` is outside the claim, so the file lives in `scripts/brand/`. To move it: teach `scripts/tokens` to skip it (or read it), then `git mv` and change the three paths named in `src/design/pg/tokens/__tests__/contract.test.ts`.
- QA-116 dead list: `src/__contracts__/__tests__/pinnedCallers.test.ts` fails (77 `src/design/pg` exports pinned by tests, no shipped production caller yet). The fix is entries in `src/__contracts__/deadList.ts` (outside the claim) citing a TASKS row, removed as the screens (track 2) start using the components. TASKS rows owed (IDs to be taken by the orchestrator, the header is contended by every build-plan track): (1) the dead-list entries for `src/design/pg`; (2) the token-file move above; (3) the lab registration below.
- Lab registration of the gallery: `scripts/lab/importGraph.mjs` (LAB_SHARED_MODULES, deny-by-default closure of `index.lab.js`) does not admit `src/design/pg/**`, and `labExclusion.test.ts` fails if `scenes.ts` imports the group. To finish: rescope to `scripts/lab/importGraph.mjs`, admit non-test files of `src/design/pg/`, then in `src/design/lab/scenes.ts` add `pg: ['dark','light']` to `SCENE_GROUP_FACES`, `pg: PG_SCENES` to `SCENE_GROUPS`, update `sceneGroups.test.ts`, add `id.startsWith('pg.')` to FIELDLESS in `capturePlans.test.ts`, and give the scenes an RTL case or exemption in `labScenesRtl.test.tsx` (its frame model needs the gallery's views to have sizes).
- Removing the `react-native-haptic-feedback` dependency: `jest.setup.js` mocks it (outside the claim) and `package.json`/`package-lock.json` need a lockfile run; the shim makes it unused already.
- Full T-25: 49 other-track files still import Abyss/Aurora (their tracks migrate them; the baseline shrinks).
- Android splash colour is still Abyss #060B11 (`scripts/brand/__tests__/bootsplash.test.ts` pins it); OPEN-7 recommends #F3F6FA.
- Not implemented: OPEN-14, OPEN-26, OPEN-27.
- Unverified on a device: the Skia blur (BackdropFilter + saturate) and the pebble drawing (needs an emulator capture with its manifest).
- Pre-existing failure on origin/main: `src/design/lab/__tests__/labTypefaceGate.test.tsx` ("Cannot read properties of undefined (reading 'registerAsset')").

## Next step
- Rescope for the lab registration above, then an emulator capture of the four gallery looks.
