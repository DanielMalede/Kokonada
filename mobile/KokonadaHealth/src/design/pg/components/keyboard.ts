// How far the on-screen keyboard reaches over the app, from the one inset port (SystemInsetsRoot measures it): a sheet, a dialog and
// a screen end above it (.kbd, prototype :196). 0 when it is closed, or when the window itself shrank above it.
import { useContext } from 'react';
import { SystemInsetsContext } from '../../v2/insets/systemInsets';

export const useKeyboardLift = (): number => useContext(SystemInsetsContext)?.keyboard ?? 0;
