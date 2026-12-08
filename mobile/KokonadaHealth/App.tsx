/**
 * Kokonada (design v2, the full test build): the app boots into v2's composition root. AppRoot holds the
 * provider stack (gestures, Redux, the safe area with its initial metrics, the one SystemInsetsRoot, the
 * Abyss tokens, the typefaces, the copy port), starts the local-first ignition and draws P1's shell over
 * the route table. Under TEST_BUILD the pages are composed over the production server
 * (src/app/testBuildComposition.tsx). v1's AppFlow is no longer reached from here.
 */
import React from 'react';
import { AppRoot } from './src/app/AppRoot';
import { TEST_BUILD } from './src/app/testBuild';
import { composeTestBuild } from './src/app/testBuildComposition';

export default function App() {
  return <AppRoot compose={TEST_BUILD ? composeTestBuild : undefined} />;
}
