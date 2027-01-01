// Whether the app is in front. JS timers keep running while the app is away whenever a headless JS task is alive (the set's
// foreground service runs one: JavaTimerManager skips its pause while a task runs), so a loop made of setInterval must stop
// itself when the app goes to the background; Reanimated's frame callbacks and React Native's native animated loops are paused
// by the host (onHostPause) and need nothing. 'inactive' (a transition) counts as in front; only 'background' is away.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export type AppActivity = { isActive(): boolean; subscribe(listener: (active: boolean) => void): () => void };

export const appActivity: AppActivity = {
  // The test preset's AppState mock has no current state and returns no subscription: both read as "in front".
  isActive: () => AppState.currentState !== 'background',
  subscribe: (listener) => {
    const sub = AppState.addEventListener('change', (state) => listener(state !== 'background'));
    return () => sub?.remove?.();
  },
};

export function useAppActive(activity: AppActivity = appActivity): boolean {
  const [active, setActive] = useState(() => activity.isActive());
  useEffect(() => {
    setActive(activity.isActive());
    return activity.subscribe(setActive);
  }, [activity]);
  return active;
}
