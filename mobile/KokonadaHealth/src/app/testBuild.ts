// TEST BUILD ONLY: the one switch of the owner's full design-v2 test build (own:v2-test-build). On, on the branch
// test/v2-full only: App.tsx composes every page over the production server (testBuildComposition.tsx), the draft copy
// overlay replaces held and placeholder words, and the RA-121 gate stays in preview. This branch never merges to main
// as it is; off, AppRoot runs with no composition, exactly as before.
export const TEST_BUILD = true;
