// How long the app has been in the foreground since `on` became true (prototype L654/L769: "no answer within 30 seconds"). The seconds
// Spotify's own page keeps the person away do not count: the clock stops when the app goes to the background and runs on when it comes back.
// `restart()` starts the count again (the person pressed "try again"); the answer the phone is waiting for is not touched by any of this.
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

const inForeground = () => {
  const s = AppState.currentState as unknown;
  return s !== 'background' && s !== 'inactive';
};

export function useForegroundWait(on: boolean, ms: number): { elapsed: boolean; restart: () => void } {
  const [elapsed, setElapsed] = useState(false);
  const [run, setRun] = useState(0);
  const restart = useCallback(() => { setElapsed(false); setRun((n) => n + 1); }, []);
  useEffect(() => {
    if (!on) { setElapsed(false); return undefined; }
    let spent = 0;
    let since: number | null = inForeground() ? Date.now() : null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => { timer = setTimeout(() => setElapsed(true), Math.max(0, ms - spent)); };
    if (since !== null) arm();
    const sub = AppState.addEventListener?.('change', (state: string) => {
      if (state === 'active') {
        if (since === null) { since = Date.now(); arm(); }
      } else if (since !== null) {
        spent += Date.now() - since;
        since = null;
        if (timer) clearTimeout(timer);
      }
    });
    return () => { if (timer) clearTimeout(timer); sub?.remove?.(); };
  }, [on, ms, run]);
  return { elapsed: on && elapsed, restart };
}
