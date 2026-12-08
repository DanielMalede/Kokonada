// The boot group's two age screens as routes: each reads the machine, and the ask is keyed by ageEpoch,
// so every reset of the age state remounts it empty and unticked (P1-R2-4, invariant 21).

import React from 'react';
import { useBootState } from '../boot/useBoot.ts';
import { resolveRoute } from '../boot/bootMachine.ts';
import { AgePage } from './AgePage.tsx';
import { AgeBlockedPage } from './AgeBlockedPage.tsx';

export function AgeRoute() {
  const state = useBootState();
  const route = resolveRoute(state);
  return <AgePage key={state.ageEpoch} notice={route.name === 'age' ? route.notice : 'none'} />;
}

export function AgeBlockedRoute() {
  const state = useBootState();
  return <AgeBlockedPage key={state.ageEpoch} />;
}
