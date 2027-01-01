// The v3 store and the UI context for the screens. Screens select primitives or stable references only
// (zustand v5 re-renders on every new object a selector returns).
import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { useStore } from 'zustand';
import type { AppState, AppStore } from '../state/v3/appStore';
import { closing } from '../state/v3/openSheet';
import { useLeaveLayer } from '../design/pg/components/layers';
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

/**
 * The actions. getState() is a new object after every change, so returning it would re-run every effect that
 * depends on it (an effect that loads would loop); the action functions are stable closures over the store, so
 * the first state object serves them all. Read data with useApp, never from this object.
 *
 * closeSheet and openSheet are the page's (T-7): a page that closes its sheet lets the one on the screen fall first, and the store hears when
 * it is down; a page that opens another ends that fall now. The store's own closing is not touched.
 * From the press on the sheet counts as closed for an answer that comes meanwhile (openSheet.ts, RA-9).
 */
export function useActions(): AppState {
  const store = useAppStore();
  const layer = useLeaveLayer();
  return useMemo(() => {
    const s = store.getState();
    const page: Pick<AppState, 'closeSheet' | 'openSheet'> = {
      closeSheet: () => {
        const { sheet, device } = store.getState();
        // Leaving the wait for Spotify cancels it (L821): that is an answer, and is given at once.
        if (!sheet || (sheet.kind === 'spotify' && device.spotifyFlow === 'waiting')) { s.closeSheet(); return; }
        let over = false;
        const taken = layer.leave(() => {
          over = true;
          // Another sheet has taken its place meanwhile: that one is not this one's to close.
          const now = store.getState().sheet;
          if (now === null || now === sheet) s.closeSheet();
          closing.clear(sheet);
        });
        // Not a close that came in the fall of another: the sheet that took its place is open, and comes up (RA-16).
        if (taken && !over) closing.mark(sheet);
      },
      openSheet: (next) => { layer.finish(); closing.clear(next); s.openSheet(next); },
    };
    return Object.assign(Object.create(s) as AppState, page);
  }, [store, layer]);
}

export function useT() {
  const lang = useApp((s) => s.lang);
  return useCallback((key: StrKey, vars?: Record<string, string | number>) => t(key, lang, vars), [lang]);
}
