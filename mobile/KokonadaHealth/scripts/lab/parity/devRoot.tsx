// The debug app's way into the parity walk. index.js wraps its root with this inside `if (__DEV__)` only, so Metro folds it away
// from a release bundle and nothing here, nor the fakes it draws with, is in one (scripts/jest/__tests__/parityWalkExcluded.test.ts).
// At the start it asks once whether the driver on the PC is there: with it the walk shows and the app is not mounted at all;
// without it (every other start of a debug build) the app mounts. One dev-menu item goes in and out by hand.
import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ComponentType } from 'react';
import { View } from 'react-native';
import { driverIsThere, pcControl, type Control } from './control';

export const PARITY_WALK_MENU_ITEM = 'Parity walk';
export interface DevMenu { addMenuItem(title: string, handler: () => void): void }

export function withParityWalk<P extends object>(App: ComponentType<P>, devMenu: DevMenu, io: { there(): Promise<boolean>; control(): Control } = { there: () => driverIsThere(), control: () => pcControl() }): ComponentType<P> {
  let showing = false;
  const listeners = new Set<() => void>();
  const set = (next: boolean) => { showing = next; [...listeners].forEach((l) => l()); };
  const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
  devMenu.addMenuItem(PARITY_WALK_MENU_ITEM, () => set(!showing));

  function Walk() {
    const control = useMemo(() => io.control(), []);
    const leave = useCallback(() => set(false), []);
    const { ParityWalk } = require('./ParityWalk') as typeof import('./ParityWalk');
    return <ParityWalk control={control} onLeave={leave} />;
  }

  return function ParityRoot(props: P) {
    const walking = useSyncExternalStore(subscribe, () => showing);
    const [asked, setAsked] = useState(false);
    useEffect(() => {
      let on = true;
      void io.there().then((yes) => { if (!on) return; if (yes) set(true); setAsked(true); });
      return () => { on = false; };
    }, []);
    if (walking) return <Walk />;
    return asked ? <App {...props} /> : <View testID="parity-asking" />;
  };
}
