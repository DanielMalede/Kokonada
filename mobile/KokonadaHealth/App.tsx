/**
 * Kokonada (design v2, the full test build): the app boots into v2's composition root. AppRoot holds the
 * provider stack (gestures, Redux, the safe area with its initial metrics, the one SystemInsetsRoot, the
 * Abyss tokens, the typefaces, the copy port), starts the local-first ignition and draws P1's shell over
 * the route table. The integrator passes the pages' composition as `compose` (src/app/composition.ts).
 * v1's AppFlow is no longer reached from here.
 */
import React from 'react';
import { AppRoot } from './src/app/AppRoot';

export default function App() {
  return <AppRoot />;
}
