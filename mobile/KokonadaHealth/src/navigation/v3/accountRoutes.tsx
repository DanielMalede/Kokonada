// The screens lane B adds, found by their route name. PebbleRoot asks here before falling back to the session screen,
// so a new account screen is one line here and not a change inside the root's switch.
import React from 'react';
import type { Screen } from '../../state/v3/appStore';
import { SignInScreen } from '../../pages/P11/v3/SignInScreen';
import { EmailScreen } from '../../pages/P11/v3/EmailScreen';
import { AgeScreen } from '../../pages/P11/v3/AgeScreen';
import { BlockedScreen } from '../../pages/P11/v3/BlockedScreen';
import { VaultScreen } from '../../pages/P9/v3/VaultScreen';
import { DocScreen } from '../../pages/P9/v3/DocScreen';
import { DelPendScreen } from '../../pages/P9/v3/DelPendScreen';
import { AboutScreen } from '../../pages/P9/v3/AboutScreen';
import { AppLockScreen, LockPreviewScreen } from '../../pages/P9/v3/LockScreens';
import { RemoteScreen, TermsNoScreen } from '../../pages/P9/v3/RemoteScreens';

export function accountScreen(screen: Screen): React.ReactElement | null {
  switch (screen) {
    case 'signin': return <SignInScreen />;
    case 'email': return <EmailScreen />;
    case 'age': return <AgeScreen />;
    case 'blocked': return <BlockedScreen />;
    case 'vault': return <VaultScreen />;
    case 'doc': return <DocScreen />;
    case 'delpend': return <DelPendScreen />;
    case 'about': return <AboutScreen />;
    case 'lock': return <LockPreviewScreen />;
    case 'applock': return <AppLockScreen />;
    case 'remote': return <RemoteScreen />;
    case 'termsno': return <TermsNoScreen />;
    default: return null;
  }
}
