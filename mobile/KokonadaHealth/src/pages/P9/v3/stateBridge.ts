// The three settings of "אישי" the screens draw: the Kokonada lock (with "when to lock"), the living background and the
// language including "like the phone". Each hook gives a screen one typed shape from the store:
//   - The living background is on the phone (prefs.liveField, default on), written through setPrefs.
//   - The lock and the language are the store's own (s.appLock, a.toggleAppLock, a.setLockAfter, s.langChoice, a.chooseLang).
//     The store raises their toasts and closes the language sheet itself; the screens say nothing of their own.
import { useEffect } from 'react';
import { useApp, useActions } from '../../../app/AppContext';
import { usePG } from '../../../design/pg/theme/PGProvider';
import type { LockAfter } from '../../../state/v3/appLockGate';

export type { LockAfter };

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

export function useLockPrefs(): LockPrefs {
  const lock = useApp((s) => s.appLock);
  const deviceLock = useApp((s) => s.deviceLock);
  const a = useActions();
  useEffect(() => { void a.refreshDeviceLock(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const blocked = lock.gone ? 'gone' : !lock.on && deviceLock === 'none' ? 'noScreenLock' : null;
  return { on: lock.on, blocked, after: lock.after, toggle: () => { void a.toggleAppLock(); }, setAfter: a.setLockAfter };
}

export function useFieldPrefs(): FieldPrefs {
  const on = useApp((s) => s.device.prefs.liveField);
  const setPrefs = useApp((s) => s.setPrefs);
  const { lowPower } = usePG();
  return { on, fail: false, saver: lowPower, toggle: () => { void setPrefs({ liveField: !on }); } };
}

export function useSystemLang(): SystemLang {
  const value = useApp((s) => s.langChoice);
  const playing = useApp((s) => s.set.phase === 'playing' || s.set.phase === 'ready');
  const a = useActions();
  return { value, blocked: playing, set: a.chooseLang };
}
