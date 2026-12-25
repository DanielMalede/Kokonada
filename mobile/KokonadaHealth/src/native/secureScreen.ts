// SP-2 (contract N-03): a screen that shows what must not leave the phone (the vault, the moment sheet's words, the body
// screen's heart rate, the export, the consent record) calls this one hook. The window flag (FLAG_SECURE: hidden from
// recents, screen recording and casting) is on while at least one such screen is mounted. The hook COUNTS its users: the
// facade's `setSecure` is a plain switch, so with two screens up (a sheet over a screen) one leaving must not clear the
// flag for the other.
import { useEffect } from 'react';
import { setSecure } from './secure';

let users = 0;

export function useSecureScreen(): void {
  useEffect(() => {
    users += 1;
    if (users === 1) setSecure(true);
    return () => {
      users = Math.max(0, users - 1);
      if (users === 0) setSecure(false);
    };
  }, []);
}
