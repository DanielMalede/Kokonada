// How far the on-screen keyboard reaches over the app, from the one inset port (SystemInsetsRoot measures it): a sheet, a dialog and
// a screen end above it (.kbd, prototype :196). 0 when it is closed, or when the window itself shrank above it.
import { createContext, useContext } from 'react';
import { SystemInsetsContext } from '../../v2/insets/systemInsets';

/** Inside a layer on its way out: the lift it was closed on, whatever the keyboard does then (layers.tsx). */
export const KeptLiftContext = createContext<number | null>(null);

export const useKeyboardLift = (): number => {
  const now = useContext(SystemInsetsContext)?.keyboard ?? 0;
  return useContext(KeptLiftContext) ?? now;
};
