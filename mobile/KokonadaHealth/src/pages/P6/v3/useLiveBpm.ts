// The strap's live number for a row (prototype L507: "מחוברת · {hr} לדקה"): the newest reading of the strap while it is fresh, then nothing.
// A number that stopped coming is never drawn as live: a timer takes it away when it turns stale.
import { useEffect, useState } from 'react';
import { useApp } from '../../../app/AppContext';
import { LIVE_FRESH_MS } from '../../../state/v3/bodyReading';

export function useLiveBpm(): number | null {
  const live = useApp((s) => (s.liveHr && s.liveHr.source === undefined ? s.liveHr : null));
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!live) return undefined;
    const left = live.at + LIVE_FRESH_MS - Date.now();
    if (left <= 0) return undefined;
    const id = setTimeout(() => redraw((n) => n + 1), left + 1);
    return () => clearTimeout(id);
  }, [live]);
  const age = live ? Date.now() - live.at : -1;
  return live && age >= 0 && age <= LIVE_FRESH_MS ? live.bpm : null;
}
