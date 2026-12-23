// The three settings of "אישי" the screens draw: the Kokonada lock (with "when to lock"), the living background and the
// language including "like the phone". Each hook gives a screen one typed shape, or `null` when the store does not offer
// that setting yet, and a screen draws nothing for `null`, so no control ever shows that does nothing.
//   - The living background is on the phone (prefs.liveField, default on), written through setPrefs.
//   - The lock and the language are the state lane's (interfaces.md "## state": s.appLock, a.toggleAppLock, a.setLockAfter,
//     s.langChoice, a.chooseLang). Their bodies land in later commits of that lane, so they are read as optional members of
//     the store: the rows appear by themselves the moment the store has them, with no change here.
import { useEffect } from 'react';
import { useApp, useActions } from '../../../app/AppContext';
import { usePG } from '../../../design/pg/theme/PGProvider';

export type LockAfter = 'now' | '1' | '5';

/** The Kokonada lock (prototype A.applock, A.lockafter, DEVG line 1023). `blocked`: the phone has no screen lock, or it was removed so the lock turned itself off. */
export type LockPrefs = {
  on: boolean;
  blocked: null | 'noScreenLock' | 'gone';
  after: LockAfter;
  /** Opens the biometric confirmation that turns the lock on or off. */
  toggle: () => void;
  setAfter: (k: LockAfter) => void;
};

/** The living background (prototype A.field, line 585). `fail`: the device cannot run it, a still background in the same colours is drawn. `saver`: battery saver is on. */
export type FieldPrefs = { on: boolean; fail: boolean; saver: boolean; toggle: () => void };

/** The app language including "like the phone" (prototype A.setlang). `blocked`: a set is playing, so a change waits until it ends. */
export type SystemLang = { value: 'sys' | 'he' | 'en'; blocked: boolean; set: (v: 'sys' | 'he' | 'en') => void };

type LaneState = { appLock?: { on: boolean; after: LockAfter; gone: boolean }; langChoice?: 'sys' | 'he' | 'en' };
type LaneActions = { toggleAppLock?: () => void; setLockAfter?: (k: LockAfter) => void; chooseLang?: (k: 'sys' | 'he' | 'en') => void };

export function useLockPrefs(): LockPrefs | null {
  const lock = useApp((s) => (s as unknown as LaneState).appLock);
  const deviceLock = useApp((s) => s.deviceLock);
  const a = useActions();
  const lane = a as unknown as LaneActions;
  useEffect(() => { if (lock) void a.refreshDeviceLock(); }, [lock !== undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!lock || !lane.toggleAppLock || !lane.setLockAfter) return null;
  const blocked = lock.gone ? 'gone' : !lock.on && deviceLock === 'none' ? 'noScreenLock' : null;
  return { on: lock.on, blocked, after: lock.after, toggle: lane.toggleAppLock, setAfter: lane.setLockAfter };
}

export function useFieldPrefs(): FieldPrefs | null {
  const on = useApp((s) => s.device.prefs.liveField);
  const setPrefs = useApp((s) => s.setPrefs);
  const { lowPower } = usePG();
  return { on, fail: false, saver: lowPower, toggle: () => { void setPrefs({ liveField: !on }); } };
}

export function useSystemLang(): SystemLang | null {
  const choice = useApp((s) => (s as unknown as LaneState).langChoice);
  const playing = useApp((s) => s.set.phase === 'playing');
  const lane = useActions() as unknown as LaneActions;
  if (!choice || !lane.chooseLang) return null;
  return { value: choice, blocked: playing, set: lane.chooseLang };
}
