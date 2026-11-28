// The Announcer (F10 group A; LEDGER §10; P1 §6, WCAG 4.1.3): the one voice a page has for a status message.
//
//   · It speaks the caller's message politely, through the platform's announcement, once per change, and never moves
//     focus. The same words again need a silence first (a null or empty message), so a re-render never repeats them.
//   · It draws nothing: no live region, no alert role, no assertive region. The notices, banners and lines it speaks for
//     stay plain text, so TalkBack never reads them twice.
//   · A page's own limits (the banner's one announcement per 5 s, P1 §6) are the page's; the message is the caller's,
//     resolved through its copy port.

import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';

export interface AnnouncerProps {
  /** What to say now, or null (or '') for nothing. */
  readonly message: string | null;
}

export function Announcer({ message }: AnnouncerProps) {
  const spoken = useRef<string | null>(null);
  useEffect(() => {
    if (message === null || message === '') {
      spoken.current = null;
      return;
    }
    if (message === spoken.current) return;
    spoken.current = message;
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  return null;
}
