// The three settings of "אישי" the screens draw: the Kokonada lock (with "when to lock"), the living background and the
// language including "like the phone". Each hook gives a screen one typed shape from the store:
//   - The living background is on the phone (prefs.liveField, default on), written through setPrefs.
//   - The lock and the language are the store's own (s.appLock, a.toggleAppLock, a.setLockAfter, s.langChoice, a.chooseLang).
//     The store raises their toasts and closes the language sheet itself; the screens say nothing of their own.
import { useEffect, useState } from 'react';
import { useApp, useActions } from '../../../app/AppContext';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { inkEffect } from '../../../design/pg/ink/inkEffect';
import type { LockAfter } from '../../../state/v3/appLockGate';
import { useShallow } from 'zustand/react/shallow';
import { healthCards, type HcCardState, type StrapCardState } from '../../../state/v3/healthCards';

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

/** The Google account's first name for the header of "אישי" (prototype L580); null for an email account or while the session has none. */
export function useAccountName(): string | null {
  return useApp((s) => s.session?.name ?? null) || null;
}

/** How often the strap's card re-reads the clock: time alone turns a silent strap into a lost one (STRAP_LOST_MS is a minute). */
const STRAP_TICK_MS = 10_000;

/**
 * What the vault says of Health Connect and of the strap (prototype L601-L612): the store's own card states (healthCards), read with a
 * clock that ticks, since a strap that stops sending has no event of its own. For the strap 'needsPermission' is the Bluetooth
 * permission refused or taken away.
 */
export function useHealthCardStates(): { hc: HcCardState; strap: StrapCardState } {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), STRAP_TICK_MS);
    return () => clearInterval(id);
  }, []);
  return useApp(useShallow((s) => { const c = healthCards(s, now); return { hc: c.hc.state, strap: c.strap.state }; }));
}

/**
 * What the consent record holds, for the page "ההסכמה לנתוני בריאות" (prototype L624-626): when it was agreed, which wording, in which language, when it
 * was withdrawn, the earlier wordings it replaced, and the fingerprint of the text. The server keeps grantedAt, withdrawnAt, consentVersion and locale on
 * every row (models/ConsentRecord.js) but GET /api/consent/status answers only {granted, currentVersion, staleVersion, grantId}, and no route lists the rows
 * or a text fingerprint, so the store carries none of it yet (requests.md): `consentRow` here, never the store's `consentRecord`, which is one word (BE-863). The page draws each line the moment the store has it.
 */
export type ConsentRecordView = {
  grantedAt: string; version: number; locale: 'he' | 'en'; withdrawnAt: string | null;
  earlier?: ReadonlyArray<{ version: number; grantedAt: string; replacedAt: string }>;
  textHash?: string;
};
export function useConsentRecord(): ConsentRecordView | null {
  return useApp((s) => (s as unknown as { consentRow?: ConsentRecordView | null }).consentRow ?? null);
}
