// The shell's motion tier read synchronously (P12's splash hide reads it at the hide call): the same rule as
// useMotionPolicy, over the same two OS signals, outside React. Unanswered counts as on (still), a change event
// is newer than a read still in flight.

import type { SignalSource } from '../../design/v2/motion/ports.ts';
import { createMotionTierReader } from '../motionTierReader.ts';

function source() {
  let resolveRead!: (v: boolean) => void;
  const listeners = new Set<(v: boolean) => void>();
  const s: SignalSource & { answer(v: boolean): void; change(v: boolean): void; count(): number } = {
    read: () => new Promise<boolean>((r) => { resolveRead = r; }),
    subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    answer: (v) => resolveRead(v),
    change: (v) => { for (const fn of [...listeners]) fn(v); },
    count: () => listeners.size,
  };
  return s;
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('createMotionTierReader', () => {
  it('reads still until both settings answer, then the policy tier', async () => {
    const reduce = source();
    const power = source();
    const reader = createMotionTierReader({ reduceMotion: reduce, powerSave: power });
    expect(reader.tier()).toBe('still');
    reduce.answer(false);
    await flush();
    expect(reader.tier()).toBe('low');
    power.answer(false);
    await flush();
    expect(reader.tier()).toBe('full');
  });

  it('a change event wins over a late read', async () => {
    const reduce = source();
    const power = source();
    const reader = createMotionTierReader({ reduceMotion: reduce, powerSave: power });
    power.change(false);
    reduce.change(true);
    reduce.answer(false);
    power.answer(true);
    await flush();
    expect(reader.tier()).toBe('still');
    reduce.change(false);
    expect(reader.tier()).toBe('full');
  });

  it('dispose removes both subscriptions', () => {
    const reduce = source();
    const power = source();
    const reader = createMotionTierReader({ reduceMotion: reduce, powerSave: power });
    expect(reduce.count() + power.count()).toBe(2);
    reader.dispose();
    expect(reduce.count() + power.count()).toBe(0);
  });

  it('a refused read leaves the setting unanswered (still)', async () => {
    const reader = createMotionTierReader({
      reduceMotion: { read: () => Promise.reject(new Error('no')), subscribe: () => () => {} },
      powerSave: { read: async () => false, subscribe: () => () => {} },
    });
    await flush();
    expect(reader.tier()).toBe('still');
  });
});
