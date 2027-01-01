// RA-4 (resilience review of d0323f4, S2): `hydrate` used to MERGE the loaded blob into the live state, so when user B's
// blob was corrupt, partial or not an object, user A's taps and activity stayed in memory and MB-493's rewrite then
// persisted them under B's key. A load REPLACES the state: whatever the blob does not carry is the default.
import { configureStore } from '@reduxjs/toolkit';
import emotionReducer, { addTap, setActivity, setTextPrompt } from '../state/cold/emotionSlice';
import { SecureStore } from '../storage/secureStore';
import type { KVBackend } from '../platform/kvBackend';
import type { Cipher } from '../platform/cipher';
import { ColdPersistence } from '../state/cold/coldPersistence';

function makeBackend(): KVBackend & { __map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    __map: map, encrypted: true,
    getString: (k) => (map.has(k) ? map.get(k) : undefined),
    set: (k, v) => { map.set(k, v); }, delete: (k) => { map.delete(k); },
    getAllKeys: () => [...map.keys()], clearAll: () => { map.clear(); },
  };
}
const identity: Cipher = { encrypt: (p) => p, decrypt: (b) => b }; // so the backend holds what was written
const KEY_B = 'cold.emotion.userB';

function afterA() {
  const backend = makeBackend();
  const secure = new SecureStore({ backend, cipher: identity });
  const store = configureStore({ reducer: { emotion: emotionReducer } });
  let user = 'userA';
  const cp = new ColdPersistence({ store, secure, getUserId: () => user });
  cp.attach();
  store.dispatch(addTap({ x: 0.7, y: 0.7 }));
  store.dispatch(setActivity('running'));
  store.dispatch(setTextPrompt('a private note of A'));
  cp.flush();
  return { backend, secure, store, cp, switchTo: (u: string) => { user = u; } };
}

describe('hydrate replaces the state (RA-4): nothing of user A survives into user B', () => {
  it.each([
    ['a corrupt blob', '{"taps":[{"x":0.1'],
    ['a partial blob (taps only)', JSON.stringify({ taps: [{ x: 0.2, y: 0.3 }] })],
    ['a partial blob (activity only)', JSON.stringify({ activity: 'resting' })],
    ['an empty object', '{}'],
    ['an array', '[1,2,3]'],
    ['a string', '"hello"'],
    ['null', 'null'],
    ['an empty string', ''],
  ])('B\'s %s: A\'s taps, activity and words are gone from memory and from B\'s key', (_label, raw) => {
    const { backend, secure, store, cp, switchTo } = afterA();
    secure.setItem(KEY_B, raw);
    switchTo('userB');
    cp.rehydrate();

    const e = store.getState().emotion;
    expect(e.textPrompt).toBe('');
    expect(JSON.stringify(e)).not.toContain('0.7');
    expect(e.activity === 'running').toBe(false);
    expect(e.taps.some((t) => t.x === 0.7)).toBe(false);

    const heldB = backend.__map.get(KEY_B) ?? '';
    expect(heldB).not.toContain('0.7');
    expect(heldB).not.toContain('running');
    expect(heldB).not.toContain('a private note of A');
  });

  it('a partial blob keeps what it carries and defaults the rest', () => {
    const { store, secure, cp, switchTo } = afterA();
    secure.setItem(KEY_B, JSON.stringify({ taps: [{ x: 0.2, y: 0.3 }] }));
    switchTo('userB');
    cp.rehydrate();
    expect(store.getState().emotion).toEqual({ taps: [{ x: 0.2, y: 0.3 }], activity: null, textPrompt: '' });
  });

  it('control: a full blob loads exactly as written, and the stored copy is not changed', () => {
    const { backend, store, secure, cp, switchTo } = afterA();
    const full = JSON.stringify({ taps: [{ x: 0.2, y: 0.3 }, { x: -0.4, y: 0.1 }], activity: 'resting' });
    secure.setItem(KEY_B, full);
    switchTo('userB');
    cp.rehydrate();
    expect(store.getState().emotion).toEqual({ taps: [{ x: 0.2, y: 0.3 }, { x: -0.4, y: 0.1 }], activity: 'resting', textPrompt: '' });
    expect(backend.__map.get(KEY_B)).toBe(full);
  });
});
