// The persistence bridge: cold-lane intent → SecureStore (encrypted) and back on
// boot. Two attacks drive the design: (1) storage failures must never crash the
// store's dispatch loop; (2) a SHARED DEVICE must not leak one user's committed
// intent into another user's session — persistence is namespaced by userId and a
// login as a different user rehydrates a clean slate.

import { configureStore } from '@reduxjs/toolkit';
import emotionReducer, { addTap, setActivity, setTextPrompt } from '../emotionSlice';
import { SecureStore } from '../../../storage/secureStore';
import type { KVBackend } from '../../../platform/kvBackend';
import type { Cipher } from '../../../platform/cipher';
import { ColdPersistence } from '../coldPersistence';

function makeBackend(): KVBackend & { __map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    __map: map,
    encrypted: true,
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => { map.set(k, v); },
    delete: (k) => { map.delete(k); },
    getAllKeys: () => [...map.keys()],
    clearAll: () => { map.clear(); },
  };
}
const b64: Cipher = {
  encrypt: (p) => 'e:' + Buffer.from(p, 'utf8').toString('base64'),
  decrypt: (b) => Buffer.from(b.replace(/^e:/, ''), 'base64').toString('utf8'),
};

function makeStore() {
  return configureStore({ reducer: { emotion: emotionReducer } });
}

describe('ColdPersistence — typed text is never persisted (MB-493, owner ruling 2026-12-22)', () => {
  const LEGACY = JSON.stringify({ taps: [{ x: 0.1, y: 0.2 }], activity: 'running', textPrompt: 'words an older build kept' });

  it('a legacy blob\'s textPrompt is discarded on rehydrate: taps and activity survive, the words do not', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });
    secure.setItem('cold.emotion.userA', LEGACY);
    const store = makeStore();
    new ColdPersistence({ store, secure, getUserId: () => 'userA' }).rehydrate();
    expect(store.getState().emotion).toEqual({ taps: [{ x: 0.1, y: 0.2 }], activity: 'running', textPrompt: '' });
  });

  it('rehydrate also erases the words already on the device: the stored blob is rewritten without them', () => {
    const backend = makeBackend();
    // RA-1: an identity cipher, so the backend holds exactly what was written. With the base64 cipher the raw-backend
    // check below could never fail, whatever the rewrite did.
    const secure = new SecureStore({ backend, cipher: { encrypt: (p) => p, decrypt: (c) => c } });
    secure.setItem('cold.emotion.userA', LEGACY);
    expect(JSON.stringify([...backend.__map.values()])).toContain('words an older build kept'); // the control: the words are really there
    new ColdPersistence({ store: makeStore(), secure, getUserId: () => 'userA' }).rehydrate();
    const stored = secure.getItem('cold.emotion.userA')!;
    expect(stored).not.toContain('words an older build kept');
    expect(stored).not.toContain('textPrompt');
    expect(JSON.parse(stored)).toEqual({ taps: [{ x: 0.1, y: 0.2 }], activity: 'running' });
  });

  it('and the raw backend holds no copy of them either (RA-1: it can fail, the identity cipher stores the plain value)', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: { encrypt: (p) => p, decrypt: (c) => c } });
    secure.setItem('cold.emotion.userA', LEGACY);
    expect(JSON.stringify([...backend.__map.entries()])).toContain('older build'); // the control
    new ColdPersistence({ store: makeStore(), secure, getUserId: () => 'userA' }).rehydrate();
    expect(JSON.stringify([...backend.__map.entries()])).not.toContain('older build');
    expect(JSON.stringify([...backend.__map.entries()])).not.toContain('textPrompt');
  });

  it('text in memory is never written: a save after typing stores taps and activity only', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });
    const store = makeStore();
    const p = new ColdPersistence({ store, secure, getUserId: () => 'userA' });
    p.attach();
    store.dispatch(addTap({ x: 0.4, y: 0.6 }));
    store.dispatch(setTextPrompt('typed just now'));
    p.flush();
    const stored = secure.getItem('cold.emotion.userA')!;
    expect(stored).not.toContain('typed just now');
    expect(Object.keys(JSON.parse(stored)).sort()).toEqual(['activity', 'taps']);
  });
});

describe('ColdPersistence — save & rehydrate', () => {
  it('persists committed intent and rehydrates it into a fresh store', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });

    const store1 = makeStore();
    const p1 = new ColdPersistence({ store: store1, secure, getUserId: () => 'userA' });
    p1.attach();
    store1.dispatch(addTap({ x: 0.4, y: 0.6 }));
    store1.dispatch(setActivity('running'));
    p1.flush();

    // simulate app restart: a brand-new store, same encrypted backend
    const store2 = makeStore();
    const p2 = new ColdPersistence({ store: store2, secure, getUserId: () => 'userA' });
    p2.rehydrate();

    expect(store2.getState().emotion.taps).toEqual([{ x: 0.4, y: 0.6 }]);
    expect(store2.getState().emotion.activity).toBe('running');
  });

  it('nothing readable leaks to the backend — the persisted blob is ciphertext', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });
    const store = makeStore();
    const p = new ColdPersistence({ store, secure, getUserId: () => 'userA' });
    p.attach();
    store.dispatch(setTextPrompt('secret sad song'));
    p.flush();

    const dumped = JSON.stringify([...backend.__map.entries()]);
    expect(dumped).not.toContain('secret sad song');
    expect(dumped).not.toContain('textPrompt'); // even the key names are encrypted
  });
});

describe('ColdPersistence — shared-device cross-user isolation (autonomous finding)', () => {
  it('does NOT rehydrate user A intent into user B on the same device', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });

    // User A commits intent and it persists.
    const storeA = makeStore();
    const pA = new ColdPersistence({ store: storeA, secure, getUserId: () => 'userA' });
    pA.attach();
    storeA.dispatch(addTap({ x: 0.6, y: 0.6 }));
    storeA.dispatch(setActivity('running'));
    pA.flush();

    // User B logs in on the same device (no full wipe) → fresh store rehydrates.
    const storeB = makeStore();
    const pB = new ColdPersistence({ store: storeB, secure, getUserId: () => 'userB' });
    pB.rehydrate();

    expect(storeB.getState().emotion).toEqual({ taps: [], activity: null, textPrompt: '' }); // clean slate, zero A leakage
  });

  it('persists user B under B\'s own namespace without clobbering A', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });

    const storeA = makeStore();
    const pA = new ColdPersistence({ store: storeA, secure, getUserId: () => 'userA' });
    pA.attach();
    storeA.dispatch(setActivity('running'));
    pA.flush();

    const storeB = makeStore();
    const pB = new ColdPersistence({ store: storeB, secure, getUserId: () => 'userB' });
    pB.attach();
    storeB.dispatch(setActivity('resting'));
    pB.flush();

    // A's namespace survives; re-reading A gives A, re-reading B gives B.
    const rA = makeStore();
    new ColdPersistence({ store: rA, secure, getUserId: () => 'userA' }).rehydrate();
    const rB = makeStore();
    new ColdPersistence({ store: rB, secure, getUserId: () => 'userB' }).rehydrate();
    expect(rA.getState().emotion.activity).toBe('running');
    expect(rB.getState().emotion.activity).toBe('resting');
  });

  it('skips persistence entirely when no user is logged in (no global-key spill)', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });
    const store = makeStore();
    const p = new ColdPersistence({ store, secure, getUserId: () => null });
    p.attach();
    store.dispatch(addTap({ x: 0.1, y: 0.1 }));
    p.flush();
    expect(backend.__map.size).toBe(0);
  });
});

describe('ColdPersistence — logout wipe', () => {
  it('wipe() clears every user\'s cold namespace AND resets in-memory intent', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });

    // two users have committed intent on this device
    const storeA = makeStore();
    const pA = new ColdPersistence({ store: storeA, secure, getUserId: () => 'userA' });
    pA.attach();
    storeA.dispatch(addTap({ x: 0.1, y: 0.2 }));
    pA.flush();
    const storeB = makeStore();
    const pB = new ColdPersistence({ store: storeB, secure, getUserId: () => 'userB' });
    pB.attach();
    storeB.dispatch(addTap({ x: 0.3, y: 0.4 }));
    pB.flush();

    // logging out of A wipes ALL cold intent (no user's intent survives a switch)…
    pA.wipe();
    expect(secure.getItem('cold.emotion.userA')).toBeNull();
    expect(secure.getItem('cold.emotion.userB')).toBeNull();
    expect(storeA.getState().emotion).toEqual({ taps: [], activity: null, textPrompt: '' });
  });

  it('COLLATERAL-DAMAGE GUARD: a non-cold device pref (koko.onboarding.seen) SURVIVES wipe()', () => {
    const backend = makeBackend();
    const secure = new SecureStore({ backend, cipher: b64 });
    // a device preference sharing the same encrypted instance
    secure.setItem('koko.onboarding.seen', '1');
    secure.setItem('koko.liveMode', '0');

    const store = makeStore();
    const p = new ColdPersistence({ store, secure, getUserId: () => 'userA' });
    p.attach();
    store.dispatch(addTap({ x: 1, y: 1 }));
    p.flush();

    p.wipe(); // logout

    expect(secure.getItem('cold.emotion.userA')).toBeNull();   // cold intent gone
    expect(secure.getItem('koko.onboarding.seen')).toBe('1');  // device prefs untouched
    expect(secure.getItem('koko.liveMode')).toBe('0');
  });
});

describe('ColdPersistence — graceful degradation', () => {
  it('a storage-full backend never throws into the dispatch loop', () => {
    const backend = makeBackend();
    backend.set = () => { throw new Error('no space'); };
    const secure = new SecureStore({ backend, cipher: b64 });
    const store = makeStore();
    const p = new ColdPersistence({ store, secure, getUserId: () => 'userA' });
    p.attach();
    expect(() => { store.dispatch(addTap({ x: 0.1, y: 0.1 })); p.flush(); }).not.toThrow();
  });
});
