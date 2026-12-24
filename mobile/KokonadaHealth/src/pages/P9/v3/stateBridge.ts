// The three settings of "אישי" the screens draw: the Kokonada lock (with "when to lock"), the living background and the
// language including "like the phone". Each hook gives a screen one typed shape from the store:
//   - The living background is on the phone (prefs.liveField, default on), written through setPrefs.
//   - The lock and the language are the store's own (s.appLock, a.toggleAppLock, a.setLockAfter, s.langChoice, a.chooseLang).
//     The store raises their toasts and closes the language sheet itself; the screens say nothing of their own.
import { useEffect } from 'react';
import { useApp, useActions } from '../../../app/AppContext';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { inkEffect } from '../../../design/pg/ink/inkEffect';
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
  // `fail`: the shader cannot run on this phone (the ink then draws a still field in the same colours; prototype L585).
  return { on, fail: inkEffect().status !== 'ready', saver: lowPower, toggle: () => { void setPrefs({ liveField: !on }); } };
}

export function useSystemLang(): SystemLang {
  const value = useApp((s) => s.langChoice);
  const playing = useApp((s) => s.set.phase === 'playing' || s.set.phase === 'ready');
  const a = useActions();
  return { value, blocked: playing, set: a.chooseLang };
}

// Names the state lane has been asked for (requests.md, "pages-you -> state, round 3"). The store does not carry them yet, so they
// are read as optional members: each view draws itself by itself the moment the store has them, and until then draws nothing, so no
// control or line ever shows that has nothing behind it.
type Asked = { session: { name?: string | null } | null; previousPhone?: PreviousPhone | null; device: { strap: { state: string } } };
/** The phone this account was open on before this one (prototype L609): what it was, and when this phone took its place. */
export type PreviousPhone = { model: string; leftAt: string };

/** The Google account's first name for the header of "אישי" (prototype L580); null for an email account or while the store has none. */
export function useAccountName(): string | null {
  return useApp((s) => (s as unknown as Asked).session?.name ?? null) || null;
}

export function usePreviousPhone(): PreviousPhone | null {
  return useApp((s) => (s as unknown as Asked).previousPhone ?? null);
}

/** The strap's two states the store cannot tell yet (prototype L607): the link dropped, or Bluetooth was refused. */
export function useStrapTrouble(): 'lost' | 'noBluetooth' | null {
  return useApp((s) => {
    const st = (s as unknown as Asked).device.strap.state;
    return st === 'lost' || st === 'noBluetooth' ? st : null;
  });
}
