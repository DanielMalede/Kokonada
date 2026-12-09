// C8 (B1 P10 charter §2): the per-account onboarding flag, `koko.onboarding.<uid>.seen`, over the REAL
// SecureStore on a stateful encrypted backend fake that can be made to throw (RA-42), so every write
// result below is the store's own answer, never a stub's.
import { SecureStore } from '../../storage/secureStore';
import type { KVBackend } from '../../platform/kvBackend';
import type { Cipher } from '../../platform/cipher';
import { createAccountOnboarding } from '../accountOnboarding';

const UID_A = 'a'.repeat(24);
const UID_B = 'b'.repeat(24);
const KEY_A = `koko.onboarding.${UID_A}.seen`;
const KEY_B = `koko.onboarding.${UID_B}.seen`;
const LEGACY = 'koko.onboarding.seen';

function backend() {
  const map = new Map<string, string>();
  const fail = { set: false, get: false, del: false, keys: false };
  const b: KVBackend & { map: Map<string, string>; fail: typeof fail } = {
    map,
    fail,
    encrypted: true,
    getString: (k) => { if (fail.get) throw new Error('read'); return map.get(k); },
    set: (k, v) => { if (fail.set) throw new Error('disk full'); map.set(k, v); },
    delete: (k) => { if (fail.del) throw new Error('delete'); map.delete(k); },
    getAllKeys: () => { if (fail.keys) throw new Error('keys'); return [...map.keys()]; },
    clearAll: () => { map.clear(); },
  };
  return b;
}
const cipher: Cipher = {
  encrypt: (p) => 'e:' + Buffer.from(p, 'utf8').toString('base64'),
  decrypt: (c) => {
    if (!c.startsWith('e:')) throw new Error('not ciphertext');
    return Buffer.from(c.slice(2), 'base64').toString('utf8');
  },
};
function world() {
  const b = backend();
  const store = new SecureStore({ backend: b, cipher });
  return { b, store, onb: createAccountOnboarding(store) };
}

describe('C8 · accountOnboarding: the seen flag per account', () => {
  it('starts unseen; markSeen persists koko.onboarding.<uid>.seen and returns ok', () => {
    const { b, store, onb } = world();
    expect(onb.isSeen(UID_A)).toBe(false);

    expect(onb.markSeen(UID_A)).toEqual({ ok: true });

    expect(onb.isSeen(UID_A)).toBe(true);
    expect([...b.map.keys()]).toEqual([KEY_A]);
    expect(store.getItem(KEY_A)).toBe('1');
  });

  it('a new process reads the persisted flag through hydrate', () => {
    const { b, onb } = world();
    onb.markSeen(UID_A);

    const next = createAccountOnboarding(new SecureStore({ backend: b, cipher }));
    next.hydrate(UID_A);
    expect(next.isSeen(UID_A)).toBe(true);
    expect(next.isSeen(UID_B)).toBe(false);
  });

  it('is per account: a seen flag of another uid is ignored (P10 brief, stale row)', () => {
    const { b, store, onb } = world();
    onb.markSeen(UID_A);

    const next = createAccountOnboarding(new SecureStore({ backend: b, cipher }));
    next.hydrate(UID_B);
    expect(next.isSeen(UID_B)).toBe(false);
    expect(store.getItem(KEY_B)).toBeNull();
  });

  it('RA-38: the v1 device-wide key never counts as seen for any account', () => {
    const { store, onb } = world();
    store.setItem(LEGACY, '1');

    onb.hydrate(UID_A);
    expect(onb.isSeen(UID_A)).toBe(false);
    expect(store.getItem(LEGACY)).toBe('1'); // deleted only in firstBoot.ts (P10 charter §2 C8), never here
  });

  it('RA-42: a failed write returns ok:false, completes in memory, and shows again next launch', () => {
    const { b, onb } = world();
    b.fail.set = true;

    expect(onb.markSeen(UID_A)).toEqual({ ok: false });
    expect(onb.isSeen(UID_A)).toBe(true); // this process completes in memory

    b.fail.set = false;
    const next = createAccountOnboarding(new SecureStore({ backend: b, cipher }));
    next.hydrate(UID_A);
    expect(next.isSeen(UID_A)).toBe(false); // the next launch shows it again
  });

  it('an unreadable or unknown stored value reads as unseen (fails toward showing)', () => {
    const { b, store, onb } = world();
    store.setItem(KEY_A, 'yes');
    b.map.set(KEY_B, 'not-ciphertext');

    onb.hydrate(UID_A);
    onb.hydrate(UID_B);
    expect(onb.isSeen(UID_A)).toBe(false);
    expect(onb.isSeen(UID_B)).toBe(false);

    const blind = world();
    blind.onb.markSeen(UID_A);
    blind.b.fail.get = true;
    const next = createAccountOnboarding(new SecureStore({ backend: blind.b, cipher }));
    expect(() => next.hydrate(UID_A)).not.toThrow();
    expect(next.isSeen(UID_A)).toBe(false);
  });

  it('hydrate never lowers a seen flag this process already decided', () => {
    const { b, onb } = world();
    b.fail.set = true;
    onb.markSeen(UID_A);
    onb.hydrate(UID_A); // nothing on disk
    expect(onb.isSeen(UID_A)).toBe(true);
  });

  it("forget removes only that account's key and its memory, and returns ok", () => {
    const { b, onb } = world();
    onb.markSeen(UID_A);
    onb.markSeen(UID_B);

    expect(onb.forget(UID_A)).toEqual({ ok: true });

    expect(onb.isSeen(UID_A)).toBe(false);
    expect(onb.isSeen(UID_B)).toBe(true);
    expect([...b.map.keys()]).toEqual([KEY_B]);
    const next = createAccountOnboarding(new SecureStore({ backend: b, cipher }));
    next.hydrate(UID_A);
    expect(next.isSeen(UID_A)).toBe(false);
  });

  it('forget returns ok:false when the key is still there after the delete', () => {
    const { b, onb } = world();
    onb.markSeen(UID_A);
    b.fail.del = true;

    expect(onb.forget(UID_A)).toEqual({ ok: false });
    expect(b.map.has(KEY_A)).toBe(true);
  });

  it('refuses an empty uid or one that would leave its own key family: no write, ok:false', () => {
    const { b, onb } = world();
    for (const bad of ['', 'a.b', `${UID_A}.seen`, 'a b']) {
      expect(onb.markSeen(bad)).toEqual({ ok: false });
      expect(onb.isSeen(bad)).toBe(false);
      expect(onb.forget(bad)).toEqual({ ok: false });
    }
    expect([...b.map.keys()]).toEqual([]);
  });

  it('exports its family prefix for C9 (MB-312) and still no key builder of the (uid: string): string shape', () => {
    const mod = require('../accountOnboarding');
    expect(Object.keys(mod).sort()).toEqual(['ONBOARDING_KEY_PREFIX', 'createAccountOnboarding']);
    expect(mod.ONBOARDING_KEY_PREFIX).toBe('koko.onboarding');
  });
});
