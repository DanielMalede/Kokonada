// Shared since UI-989 (moved from pages/P9/v3/useOnce.ts, which re-exports it for one round).
// One request at a time from one control (UI-983): a press while the request it started is still out does nothing, and the
// control can say it is busy. Nothing is set once the screen has gone.
import { useCallback, useEffect, useRef, useState } from 'react';

export function useOnce() {
  const inFlight = useRef(false);
  const alive = useRef(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => { alive.current = false; }, []);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (inFlight.current) return undefined;
    inFlight.current = true;
    setBusy(true);
    try {
      return await fn();
    } finally {
      inFlight.current = false;
      if (alive.current) setBusy(false);
    }
  }, []);
  return { busy, run };
}
