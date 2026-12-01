/// <reference types="node" />
// #337 resilience audit, RA-1, RA-2, RA-3 (C8 accountOnboarding).
import * as fs from 'fs';
import * as path from 'path';
import { SecureStore } from '../storage/secureStore';
import type { KVBackend } from '../platform/kvBackend';
import type { Cipher } from '../platform/cipher';
import { createAccountOnboarding } from '../onboarding/accountOnboarding';
import { DEAD_LIST } from '../__contracts__/deadList';

const UID_A = 'a'.repeat(24);

function backend() {
  const map = new Map<string, string>();
  const fail = { get: false };
  const count = { reads: 0, writes: 0 };
  const b: KVBackend = {
    encrypted: true,
    getString: (k) => { count.reads += 1; if (fail.get) throw new Error('read'); return map.get(k); },
    set: (k, v) => { count.writes += 1; map.set(k, v); },
    delete: (k) => { map.delete(k); },
    getAllKeys: () => [...map.keys()],
    clearAll: () => { map.clear(); },
  };
  return { b, map, fail, count };
}
const cipher: Cipher = {
  encrypt: (p) => 'e:' + Buffer.from(p, 'utf8').toString('base64'),
  decrypt: (c) => {
    if (!c.startsWith('e:')) throw new Error('not ciphertext');
    return Buffer.from(c.slice(2), 'base64').toString('utf8');
  },
};
const open = (b: KVBackend) => createAccountOnboarding(new SecureStore({ backend: b, cipher }));

describe('shadow · C8 hydrate is the boot read (#337 RA-1)', () => {
  it('after hydrate, isSeen answers from memory while the store cannot be read', () => {
    const w = backend();
    open(w.b).markSeen(UID_A);
    const next = open(w.b);
    next.hydrate(UID_A);
    w.fail.get = true;
    expect(next.isSeen(UID_A)).toBe(true); // a no-op hydrate leaves isSeen to read a throwing store: false
  });

  it('hydrate re-reads a flag this process had read as unseen', () => {
    const w = backend();
    const reader = open(w.b);
    expect(reader.isSeen(UID_A)).toBe(false); // caches false
    open(w.b).markSeen(UID_A);
    reader.hydrate(UID_A);
    expect(reader.isSeen(UID_A)).toBe(true); // a has()-guarded hydrate never refreshes: false
  });
});

describe('shadow · C8 refuses a malformed uid before it touches the store (#337 RA-3)', () => {
  it('no read and no write for a malformed uid', () => {
    const w = backend();
    const onb = open(w.b);
    for (const bad of ['', 'a.b', 'a b', '../a', 'a/b', 'a\n', 'ä', 'а'.repeat(24), `${UID_A}.seen`]) {
      onb.hydrate(bad);
      expect(onb.isSeen(bad)).toBe(false);
      expect(onb.markSeen(bad)).toEqual({ ok: false });
      expect(onb.forget(bad)).toEqual({ ok: false });
    }
    expect(w.count).toEqual({ reads: 0, writes: 0 });
    expect([...w.map.keys()]).toEqual([]);
  });

  it('refuses an oversized uid', () => {
    const w = backend();
    const huge = 'a'.repeat(65);
    expect(open(w.b).markSeen(huge)).toEqual({ ok: false });
    expect(w.count.writes).toBe(0);
  });
});

describe('shadow · C8 cannot go live while its key family escapes the deletion list (#337 RA-2, MB-312)', () => {
  it('createAccountOnboarding stays on the dead list while MB-312 is open', () => {
    const tasks = fs.readFileSync(path.resolve(__dirname, '../../../../TASKS.md'), 'utf8');
    const mb312Open = tasks.split('\n').some((l) => l.startsWith('- [ ] `MB-312`'));
    const c8Live = !DEAD_LIST.some((e) => e.file === 'src/onboarding/accountOnboarding.ts' && e.name === 'createAccountOnboarding');
    expect({ mb312Open, c8Live }).not.toEqual({ mb312Open: true, c8Live: true });
  });
});
