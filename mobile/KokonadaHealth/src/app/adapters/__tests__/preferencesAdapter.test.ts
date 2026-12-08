import { createPreferencesAdapter, livingBackgroundKey } from '../preferencesAdapter';

// The preferences adapter (B3X-2 B′; P9 §3 "Living background"; P9-G device-local per account) over a stateful fake
// of the encrypted store: a map, whose writes can be made to fail the way SecureStore.setItem does (it returns false).

function fakeStore() {
  const map = new Map<string, string>();
  let failWrites = false;
  return {
    map,
    setFailing: (v: boolean) => { failWrites = v; },
    store: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (failWrites) return false;
        map.set(k, v);
        return true;
      },
    },
  };
}

describe('preferencesAdapter · Living background', () => {
  it('is on by default, and per account', async () => {
    const f = fakeStore();
    let uid = 'a';
    const p = createPreferencesAdapter({ store: () => f.store, uid: () => uid });
    expect(p.livingBackground()).toBe(true);
    expect(await p.setLivingBackground(false)).toEqual({ ok: true });
    expect(f.map.get(livingBackgroundKey('a'))).toBe('0');
    expect(p.livingBackground()).toBe(false);
    uid = 'b';
    expect(p.livingBackground()).toBe(true);
  });

  it('a failed write is checked, kept in memory, and retried at the next foreground', async () => {
    const f = fakeStore();
    f.setFailing(true);
    const p = createPreferencesAdapter({ store: () => f.store, uid: () => 'a' });
    expect(await p.setLivingBackground(false)).toEqual({ ok: false });
    expect(p.livingBackground()).toBe(false);
    expect(f.map.size).toBe(0);
    f.setFailing(false);
    p.retryPending();
    expect(f.map.get(livingBackgroundKey('a'))).toBe('0');
  });

  it('no account or no store reads the default and writes nothing', async () => {
    const f = fakeStore();
    const p = createPreferencesAdapter({ store: () => null, uid: () => null });
    expect(p.livingBackground()).toBe(true);
    expect(await p.setLivingBackground(false)).toEqual({ ok: false });
    expect(f.map.size).toBe(0);
  });

  it('notifies subscribers on a change', async () => {
    const f = fakeStore();
    const p = createPreferencesAdapter({ store: () => f.store, uid: () => 'a' });
    const seen = jest.fn();
    const off = p.subscribe(seen);
    await p.setLivingBackground(false);
    off();
    await p.setLivingBackground(true);
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('the key falls under the deletion teardown\'s koko.prefs.<uid>. family', () => {
    expect(livingBackgroundKey('u1').startsWith('koko.prefs.u1.')).toBe(true);
  });
});
