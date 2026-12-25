// Stateful fakes of the five Kotlin modules (docs/contracts/native.md N-01 to N-05), with the behaviour the
// facades rely on: state that changes with each call, events delivered through DeviceEventEmitter exactly as
// the Kotlin side emits them (RCTDeviceEventEmitter), and a switch that makes every call reject, as a module
// whose host died does. The Kotlin rules themselves are pinned by android/app/src/test/**.
import { DeviceEventEmitter, NativeModules } from 'react-native';

export const MODULE_NAMES = ['KokonadaBackground', 'KokonadaOutbox', 'KokonadaSecure', 'KokonadaAppLock', 'KokonadaStrap'] as const;

export class Broken {
  on = false;
  guard<T>(v: T): Promise<T> { return this.on ? Promise.reject(new Error('module host gone')) : Promise.resolve(v); }
}

export function fakeBackground(broken = new Broken()) {
  const s = {
    running: false as boolean,
    associated: true,
    foreground: true,
    appLockOn: false,
    offersStopped: false,
    posted: new Set<string>(),
    lastConfig: null as any,
    blocked: { bg_tuning: false, reminder: false, set_ready: false, request_done: false } as Record<string, boolean>,
    channelNames: {} as Record<string, string>,
    launchTarget: null as string | null,
    /** The reminder as native holds it: null when off. `setActive`, `daysWithSet` as noteSet recorded them. */
    reminder: null as any,
    requestDone: null as any,
    /** The "set ready" notification as it stands on the phone: null when none is up. */
    setReady: null as any,
    setActive: false,
    setNotes: 0,
    turnedOff: false,
    /** The day facts native keeps for the reminder (the last set's day, the last day it posted): one account's must not reach the next. */
    lastSetDay: null as string | null,
    lastPostedDay: null as string | null,
  };
  const mod = {
    startSetService: jest.fn((cfg: any) => {
      if (!s.associated) return broken.guard('no_strap');
      if (!s.foreground) return broken.guard('not_allowed');
      s.running = true; s.appLockOn = cfg.appLockOn; s.lastConfig = cfg; s.offersStopped = false;
      return broken.guard('started');
    }),
    updateSetService: jest.fn((p: any) => { if (p.appLockOn !== undefined) s.appLockOn = p.appLockOn; return broken.guard(null); }),
    postOffer: jest.fn((o: any) => {
      const posted = s.running && !s.appLockOn && !s.offersStopped;
      if (posted) s.posted.add(o.offerId);
      return broken.guard({ posted });
    }),
    clearOffer: jest.fn((id: string) => { s.posted.delete(id); return broken.guard(null); }),
    stopSetService: jest.fn(() => { s.running = false; s.posted.clear(); return broken.guard(null); }),
    notificationsState: jest.fn(() => broken.guard({ enabled: true, channelBlocked: false, channels: { ...s.blocked } })),
    ensureChannels: jest.fn((names: any) => { s.channelNames = { ...names }; return broken.guard(null); }),
    configureReminder: jest.fn((cfg: any) => {
      s.reminder = cfg.enabled ? cfg : null;
      // SP-7: a sign-out ("forget") wipes the day facts and a pending turn-off; a plain switch-off keeps them (the same account's day).
      if (!cfg.enabled && cfg.forget === true) { s.setActive = false; s.lastSetDay = null; s.lastPostedDay = null; s.turnedOff = false; }
      return broken.guard(null);
    }),
    configureRequestDone: jest.fn((cfg: any) => { s.requestDone = cfg; return broken.guard(null); }),
    postSetReady: jest.fn((cfg: any) => {
      // The native floor: only while the app is away, and not when the person turned the channel off.
      const posted = !s.foreground && !s.blocked.set_ready;
      if (posted) s.setReady = cfg;
      return broken.guard({ posted });
    }),
    clearSetReady: jest.fn(() => { s.setReady = null; return broken.guard(null); }),
    noteSet: jest.fn((active: boolean) => { s.setActive = active; s.setNotes += 1; s.lastSetDay = '2026-12-24'; return broken.guard(null); }),
    takeReminderOff: jest.fn(() => { const v = s.turnedOff; s.turnedOff = false; return broken.guard(v); }),
    takeLaunchTarget: jest.fn(() => { const t = s.launchTarget; s.launchTarget = null; return broken.guard(t); }),
  };
  return { mod, s, broken };
}

export function fakeOutbox(broken = new Broken()) {
  const s = { apiBase: null as string | null, items: [] as any[], tokens: new Map<string, string>(), expiries: new Map<string, string>(), signedIn: null as string | null, unreadable: [] as string[], confirmed: [] as string[] };
  const mod = {
    configure: jest.fn((apiBase: string) => { s.apiBase = apiBase; return broken.guard(null); }),
    enqueue: jest.fn((item: any) => {
      // The Kotlin floor (OutboxIntake): account_delete needs the erase token and the signed-in marker for that account.
      if (item.kind === 'account_delete' && (!s.tokens.has(item.accountId) || s.signedIn !== item.accountId)) {
        return broken.guard({ queued: false, reason: 'not_allowed' });
      }
      // OutboxStore.add: an item with the same id already queued is kept as it is.
      if (!s.items.some((i) => i.id === item.id)) s.items.push({ ...item, state: 'queued' });
      return broken.guard({ queued: true });
    }),
    setEraseToken: jest.fn((accountId: string, token: string, expiresAt: string) => { s.tokens.set(accountId, token); s.expiries.set(accountId, expiresAt); return broken.guard(null); }),
    eraseTokenExpiry: jest.fn((accountId: string) => broken.guard(s.expiries.get(accountId) ?? null)),
    setSignedIn: jest.fn((accountId: string | null) => { s.signedIn = accountId; return broken.guard(null); }),
    forgetAccount: jest.fn((accountId: string) => {
      if (s.items.some((i) => i.accountId === accountId)) return broken.guard(false);
      s.tokens.delete(accountId);
      s.expiries.delete(accountId);
      if (s.signedIn === accountId) s.signedIn = null;
      return broken.guard(true);
    }),
    list: jest.fn((accountId: string | null) => broken.guard(accountId == null ? [] : s.items.filter((i) => i.accountId === accountId))),
    // OutboxStore.cancel: an account deletion that waits and never left the phone, by its own account and id.
    cancel: jest.fn((accountId: string, id: string) => {
      const at = s.items.findIndex((i) => i.id === id && i.accountId === accountId && i.kind === 'account_delete' && !i.tried && i.state !== 'sending');
      if (at >= 0) s.items.splice(at, 1);
      return broken.guard(at >= 0);
    }),
    deletionConfirmed: jest.fn((accountId: string, id: string) => broken.guard(s.confirmed.includes(`${accountId} ${id}`))),
    // RA-17, MB-432: the signed-in account's kept reports, each handed over once; another account's stay.
    takeUnreadable: jest.fn(() => {
      const mine = (id: string) => s.signedIn !== null && (id === s.signedIn || id === '*');
      const out = s.unreadable.filter(mine);
      s.unreadable = s.unreadable.filter((id) => !mine(id));
      return broken.guard(out);
    }),
  };
  return { mod, s, broken };
}

export function fakeSecure() {
  const s = { secure: false, recentsHidden: false };
  const mod = {
    setSecure: jest.fn((on: boolean) => { s.secure = on; }),
    setRecentsHidden: jest.fn((on: boolean) => { s.recentsHidden = on; }),
  };
  return { mod, s };
}

export function fakeAppLock(broken = new Broken()) {
  const s = { enrolled: true, nextAnswer: 'ok' as 'ok' | 'cancel' | 'error', clock: 1000, flag: null as boolean | null };
  const mod = {
    canAuthenticate: jest.fn(() => broken.guard(s.enrolled ? 'ok' : 'none_enrolled')),
    authenticate: jest.fn((_t: any) => broken.guard(s.nextAnswer)),
    elapsedRealtime: jest.fn(() => s.clock),
    // SP-1: a native constant (read in the first frame, fixed at module start) and the writer.
    flagAtStart: s.flag as boolean | null,
    setFlag: jest.fn((on: boolean) => { s.flag = on; return broken.guard(null); }),
  };
  return { mod, s, broken };
}

export function fakeStrap(broken = new Broken()) {
  const s = { next: 1, list: [] as Array<{ associationId: number; address: string; name: string }>, pickerAnswer: 'pick' as 'pick' | 'cancel' };
  const mod = {
    associate: jest.fn(() => {
      if (s.pickerAnswer === 'cancel') return broken.guard({ cancelled: true });
      const a = { associationId: s.next++, address: 'AA:BB:CC:DD:EE:0' + s.next, name: 'HRM-Pro' };
      s.list.push(a);
      return broken.guard(a);
    }),
    associations: jest.fn(() => broken.guard([...s.list])),
    disassociate: jest.fn((id: number) => { s.list = s.list.filter((a) => a.associationId !== id); return broken.guard(true); }),
  };
  return { mod, s, broken };
}

export function install(name: (typeof MODULE_NAMES)[number], mod: object) {
  (NativeModules as any)[name] = mod;
}

export function uninstallAll() {
  for (const n of MODULE_NAMES) delete (NativeModules as any)[n];
  DeviceEventEmitter.removeAllListeners();
}

export const emit = (event: string, payload: object) => DeviceEventEmitter.emit(event, payload);
