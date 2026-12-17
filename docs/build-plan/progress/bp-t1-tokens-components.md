# Track 1 progress: Pebble & Glass tokens and components

Branch `feat/bp-t1-tokens-components`, draft PR #377, ledger slot M01. Contract: `docs/contracts/tokens/` (phase 0 worktree, read only).

## Plan (new code under `mobile/KokonadaHealth/src/design/pg/`; the Abyss layer stays as deprecated aliases)

1. Token file `design-tokens/pebble.tokens.json` (byte-copy of the contract) + T-01/T-02 tests.  [in progress]
2. Generator + `pg/tokens/pebble.generated.ts` with the SHA-256 (T-24), no haptic names (T-07).
3. Colour core: mood blend, body palette, transitions (T-09, T-21, T-22), contrast (T-10).
4. Type scale and Text (T-12, T-13, T-14, T-23).
5. Components: ink background, pebble, glass panel (T-20), primary button (T-03), selected state, chip, segmented (T-04), toggle (T-17), sheet (T-18), erasure dialog (T-05), plate (T-19), splash timing (T-11), 48dp Pressable + lint rule (T-06), reduced motion (T-15), motion values (T-16).
6. Haptics no-op shim, drop `react-native-haptic-feedback` (T-07). Residue scan (T-25).
7. Component gallery under the design lab, night/day, Hebrew/English.
8. Full mobile jest, tsc, design-system lint.

## Done
- (nothing committed yet)

## In progress
- Step 1.

## Blocked
- none

## Next step
- Step 2.
