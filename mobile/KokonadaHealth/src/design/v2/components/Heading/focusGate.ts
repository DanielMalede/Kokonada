// The focus gate (#329's RA-12, UI-436): whether a Heading's focusOnMount may move TalkBack's focus yet. Outside any host
// it is open, so a page's heading takes focus at mount. A Sheet closes it until Android has shown the Modal's window
// (its onShow), since a focus event sent before that window is attached can land nowhere.

import { createContext } from 'react';

export const FocusGate = createContext<boolean>(true);
