// The boot machine's module-level store (B1 P1 charter §4 invariant 12, RA-127): the machine lives
// outside React, so a JS remount with no exit keeps `blocked`, `passed` and the notice, and a new
// process (a new module graph) asks again. The shell's adapters dispatch into it; ShellRoot and P1's own
// routes read it. No page outside P1 imports this file.

import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { initialBootState, reduceBoot, resolveRoute, type BootEvent, type BootState, type Route } from './bootMachine.ts';

export interface BootStore {
  getState(): BootState;
  dispatch(event: BootEvent): void;
  subscribe(onChange: () => void): () => void;
}

export function createBootStore(initial: BootState = initialBootState()): BootStore {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    dispatch(event) {
      const next = reduceBoot(state, event);
      if (next === state) return;
      state = next;
      for (const listener of [...listeners]) listener();
    },
    subscribe(onChange) {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
  };
}

/** The process's one machine. */
export const bootStore: BootStore = createBootStore();

export const BootStoreContext = createContext<BootStore>(bootStore);

/** The machine's state, re-rendering on every change. */
export function useBootState(): BootState {
  const store = useContext(BootStoreContext);
  const subscribe = useMemo(() => (onChange: () => void) => store.subscribe(onChange), [store]);
  return useSyncExternalStore(subscribe, store.getState);
}

/** The machine's resolved route. */
export function useBootRoute(): Route {
  return resolveRoute(useBootState());
}

export function useBootStore(): BootStore {
  return useContext(BootStoreContext);
}
