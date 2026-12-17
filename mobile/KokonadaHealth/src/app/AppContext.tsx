// The v3 store and the UI context for the screens. Screens select primitives or stable references only
// (zustand v5 re-renders on every new object a selector returns).
import React, { createContext, useCallback, useContext } from 'react';
import { useStore } from 'zustand';
import type { AppState, AppStore } from '../state/v3/appStore';
import { UiProvider } from './ui/primitives';
import type { ThemeName } from './theme/pebble';
import { t, type StrKey } from '../i18n/v3/t';

const StoreContext = createContext<AppStore | null>(null);

export function AppProvider({ store, theme = 'night', children }: { store: AppStore; theme?: ThemeName; children: React.ReactNode }) {
  const lang = useStore(store, (s) => s.lang);
  return (
    <StoreContext.Provider value={store}>
      <UiProvider theme={theme} lang={lang}>{children}</UiProvider>
    </StoreContext.Provider>
  );
}

export function useAppStore(): AppStore {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useAppStore outside AppProvider');
  return s;
}

export function useApp<T>(sel: (s: AppState) => T): T {
  return useStore(useAppStore(), sel);
}

/** The actions, which never change identity. */
export function useActions(): AppState {
  return useAppStore().getState();
}

export function useT() {
  const lang = useApp((s) => s.lang);
  return useCallback((key: StrKey, vars?: Record<string, string | number>) => t(key, lang, vars), [lang]);
}
