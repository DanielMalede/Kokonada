// The version gate (UI-820): from GET /health's {minBuild, minVersionName} and this build's own code, is an update needed?
// Any doubt is "not needed"; the last blocking answer is kept on the phone so an offline start of a too-old build still
// shows the screen, and forgotten once the installed build is new enough. A request that fails blocks nothing.
import {
  CHECK_TIMEOUT_MS, MAX_BUILD, RECHECK_MS, UPDATE_KEY, createVersionGate, needOf, readMinimum,
  type GateDeps, type Health, type LocalLike,
} from '../versionGate';

class Disk implements LocalLike {
  m = new Map<string, string>();
  full = false;
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.full) return false; this.m.set(k, v); return true; }
  removeItem(k: string) { this.m.delete(k); }
}

const health = (extra: Record<string, unknown>): Health => ({ ok: true, data: { status: 'ok', ts: 1, ...extra } });
const DOWN: Health = { ok: false };

function rig(opts: { build?: number; name?: string; disk?: Disk } = {}) {
  const disk = opts.disk ?? new Disk();
  const clock = { t: 1_000_000 };
  const answers: Array<Health | Error | 'hang'> = [];
  const calls = { n: 0 };
  const deps: GateDeps = {
    fetchHealth: () => {
      calls.n += 1;
      const a = answers.shift() ?? DOWN;
      if (a === 'hang') return new Promise<Health>(() => undefined);
      return a instanceof Error ? Promise.reject(a) : Promise.resolve(a);
    },
    local: disk, now: () => clock.t, build: opts.build ?? 1, name: opts.name ?? '1.0',
  };
  const gate = createVersionGate(deps);
  return { gate, disk, clock, answers, calls, deps };
}

describe('readMinimum: strict, and any doubt is "no word"', () => {
  it('reads an integer build and a dotted name', () => {
    expect(readMinimum({ status: 'ok', ts: 5, minBuild: 12, minVersionName: '1.1.0' })).toEqual({ minBuild: 12, minVersionName: '1.1.0' });
  });
  it('a build without a name is a build without a name', () => {
    expect(readMinimum({ status: 'ok', minBuild: 12 })).toEqual({ minBuild: 12, minVersionName: null });
  });
  it('the largest Play build is the largest accepted', () => {
    expect(readMinimum({ status: 'ok', minBuild: MAX_BUILD })).toEqual({ minBuild: MAX_BUILD, minVersionName: null });
    expect(readMinimum({ status: 'ok', minBuild: MAX_BUILD + 1 })).toBeNull();
  });
  it.each([
    ['a numeric string', '12'], ['a string with letters', '12abc'], ['a float', 12.5], ['zero', 0], ['negative', -1], ['negative zero', -0],
    ['huge', 1e21], ['past the safe integers', Number.MAX_SAFE_INTEGER + 2], ['NaN', NaN], ['Infinity', Infinity], ['null', null], ['true', true],
    ['an array', [12]], ['an object', { n: 12 }], ['exponent text', '1e3'],
  ])('minBuild as %s is no word', (_label, bad) => {
    expect(readMinimum({ status: 'ok', minBuild: bad })).toBeNull();
  });
  it('an absent minBuild is no word, even with a name', () => {
    expect(readMinimum({ status: 'ok' })).toBeNull();
    expect(readMinimum({ status: 'ok', minVersionName: '1.1.0' })).toBeNull();
  });
  it.each(['1.1.0-beta', '<b>1</b>', '1..2', '.1', '1.', 'v1.1', '1.1.0.0.0', '1'.repeat(30), '', '   ', 1.1, null, ['1.1'], '١.٠'])(
    'a name of %p is dropped and the build still stands', (bad) => {
      expect(readMinimum({ status: 'ok', minBuild: 12, minVersionName: bad })).toEqual({ minBuild: 12, minVersionName: null });
    });
  it.each([['text', '<html>captive portal</html>'], ['null', null], ['a number', 5], ['an array', []], ['undefined', undefined]])(
    'a body that is %s is no word', (_l, body) => { expect(readMinimum(body)).toBeNull(); });
  it('a JSON answer that is not /health ("status" is not "ok") is no word (a captive portal can answer JSON too)', () => {
    expect(readMinimum({ minBuild: 12 })).toBeNull();
    expect(readMinimum({ status: 'error', minBuild: 12 })).toBeNull();
  });
});

describe('needOf: only a higher minBuild needs an update', () => {
  const own = { build: 5, name: '1.0' };
  it('lower: not needed', () => { expect(needOf({ minBuild: 4, minVersionName: '1.1.0' }, own)).toBeNull(); });
  it('equal: not needed', () => { expect(needOf({ minBuild: 5, minVersionName: '1.1.0' }, own)).toBeNull(); });
  it('higher: needed, in names when the server gave one', () => {
    expect(needOf({ minBuild: 6, minVersionName: '1.1.0' }, own)).toEqual({ need: '1.1.0', have: '1.0' });
  });
  it('higher without a name: both sides are build numbers, so the screen compares like with like', () => {
    expect(needOf({ minBuild: 6, minVersionName: null }, own)).toEqual({ need: '6', have: '5' });
  });
  it('a build of this app that is itself doubtful blocks nothing', () => {
    expect(needOf({ minBuild: 6, minVersionName: null }, { build: 0, name: '1.0' })).toBeNull();
    expect(needOf({ minBuild: 6, minVersionName: null }, { build: NaN, name: '1.0' })).toBeNull();
    expect(needOf({ minBuild: 6, minVersionName: null }, { build: 2.5, name: '1.0' })).toBeNull();
  });
});

describe('the gate', () => {
  it('a server that asks for a newer build gives the need, and the phone keeps it', async () => {
    const r = rig();
    r.answers.push(health({ minBuild: 3, minVersionName: '1.2.0' }));
    expect(await r.gate.check()).toEqual({ need: '1.2.0', have: '1.0' });
    expect(JSON.parse(r.disk.getItem(UPDATE_KEY)!)).toEqual({ b: 3, n: '1.2.0' });
  });

  it('no minimum, an equal one or a lower one: not needed, nothing kept', async () => {
    for (const extra of [{}, { minBuild: 1, minVersionName: '1.0' }, { minBuild: 1 }]) {
      const r = rig();
      r.answers.push(health(extra));
      expect(await r.gate.check()).toBeNull();
      expect(r.disk.m.size).toBe(0);
    }
  });

  it('a request that failed says nothing: it neither blocks nor unblocks', async () => {
    const r = rig();
    r.answers.push(DOWN);
    expect(await r.gate.check()).toBeUndefined();
    expect(r.gate.remembered()).toBeNull();
    r.answers.push(health({ minBuild: 3 }));
    await r.gate.check();
    r.answers.push(DOWN);
    expect(await r.gate.check()).toBeUndefined();
    expect(r.gate.remembered()).toEqual({ need: '3', have: '1' });
  });

  it.each([
    ['an HTML page with status 200', { ok: true, data: '<html>sign in to the wifi</html>' } as Health],
    ['a JSON page that is not /health', { ok: true, data: { minBuild: 99 } } as Health],
    ['null', { ok: true, data: null } as Health],
  ])('%s is no answer: it blocks nobody', async (_l, answer) => {
    const r = rig();
    r.answers.push(answer);
    expect(await r.gate.check()).toBeUndefined();
    expect(r.disk.m.size).toBe(0);
  });

  it('a throwing request is no answer and no rejection', async () => {
    const r = rig();
    r.answers.push(new Error('boom'));
    await expect(r.gate.check()).resolves.toBeUndefined();
  });

  it('a /health that says ok but gives a malformed minBuild reads as no minimum (any doubt is not needed): it unblocks', async () => {
    const r = rig();
    r.answers.push(health({ minBuild: 3 }));
    await r.gate.check();
    r.answers.push(health({ minBuild: '2' }));
    r.clock.t += 1_000;
    expect(await r.gate.check()).toBeNull();
  });

  it('a blocking answer, then a lower minBuild: the screen goes and the phone forgets', async () => {
    const r = rig({ build: 2 });
    r.answers.push(health({ minBuild: 5, minVersionName: '1.5.0' }));
    expect(await r.gate.check()).toEqual({ need: '1.5.0', have: '1.0' });
    r.answers.push(health({ minBuild: 2, minVersionName: '1.1.0' }));
    expect(await r.gate.check()).toBeNull();
    expect(r.disk.getItem(UPDATE_KEY)).toBeNull();
    expect(r.gate.remembered()).toBeNull();
  });

  it('a blocking answer, then the server drops the minimum: unblocked', async () => {
    const r = rig();
    r.answers.push(health({ minBuild: 5 }));
    await r.gate.check();
    r.answers.push(health({}));
    expect(await r.gate.check()).toBeNull();
    expect(r.disk.getItem(UPDATE_KEY)).toBeNull();
  });

  describe('offline after a block', () => {
    it('a restarted too-old build still shows the screen with no network at all', async () => {
      const disk = new Disk();
      const first = rig({ disk });
      first.answers.push(health({ minBuild: 3, minVersionName: '1.2.0' }));
      await first.gate.check();
      const second = rig({ disk });
      expect(second.gate.remembered()).toEqual({ need: '1.2.0', have: '1.0' });
      second.answers.push(DOWN);
      expect(await second.gate.check()).toBeUndefined();
      expect(second.gate.remembered()).toEqual({ need: '1.2.0', have: '1.0' });
    });

    it('once the installed build is new enough, the remembered block is forgotten (the update was installed)', () => {
      const disk = new Disk();
      disk.setItem(UPDATE_KEY, JSON.stringify({ b: 3, n: '1.2.0' }));
      const updated = rig({ disk, build: 3, name: '1.2.0' });
      expect(updated.gate.remembered()).toBeNull();
      expect(disk.getItem(UPDATE_KEY)).toBeNull();
    });

    it.each([
      ['not JSON', 'zzz'], ['a number', '5'], ['null', 'null'], ['an array', '[3]'], ['a string build', '{"b":"3","n":null}'],
      ['a float build', '{"b":3.5,"n":null}'], ['zero', '{"b":0,"n":null}'], ['past the ceiling', `{"b":${MAX_BUILD + 1},"n":null}`],
      ['a hostile name', '{"b":3,"n":"<script>"}'], ['a number name', '{"b":3,"n":1.2}'],
    ])('a stored value that is %s is forgotten and blocks nobody', (_l, raw) => {
      const disk = new Disk();
      disk.setItem(UPDATE_KEY, raw);
      const r = rig({ disk });
      expect(r.gate.remembered()).toBeNull();
      expect(disk.getItem(UPDATE_KEY)).toBeNull();
    });

    it('a stored block with no name reads as build numbers', () => {
      const disk = new Disk();
      disk.setItem(UPDATE_KEY, JSON.stringify({ b: 9, n: null }));
      expect(rig({ disk, build: 4 }).gate.remembered()).toEqual({ need: '9', have: '4' });
    });

    it('a phone that cannot keep it (store full or throwing) still blocks for this run', async () => {
      const disk = new Disk(); disk.full = true;
      const r = rig({ disk });
      r.answers.push(health({ minBuild: 3 }));
      expect(await r.gate.check()).toEqual({ need: '3', have: '1' });
      const throwing = { ...disk, getItem: () => { throw new Error('io'); }, setItem: () => { throw new Error('io'); }, removeItem: () => { throw new Error('io'); } } as unknown as LocalLike;
      const t = createVersionGate({ ...r.deps, local: throwing });
      expect(t.remembered()).toBeNull();
      r.answers.push(health({ minBuild: 3 }));
      expect(await t.check()).toEqual({ need: '3', have: '1' });
    });

    it('with no store at all it works from memory', async () => {
      const r = rig();
      const g = createVersionGate({ ...r.deps, local: undefined });
      r.answers.push(health({ minBuild: 3 }));
      expect(await g.check()).toEqual({ need: '3', have: '1' });
      expect(g.remembered()).toEqual({ need: '3', have: '1' }); // held for this run
    });
  });

  describe('at most once in six hours, unless the last answer blocked', () => {
    it('a clean answer is not asked again within six hours, and is asked again after', async () => {
      const r = rig();
      r.answers.push(health({}));
      await r.gate.check();
      expect(r.calls.n).toBe(1);
      r.clock.t += RECHECK_MS - 1;
      expect(await r.gate.check()).toBeNull();
      expect(r.calls.n).toBe(1);
      r.clock.t += 1;
      r.answers.push(health({}));
      await r.gate.check();
      expect(r.calls.n).toBe(2);
    });

    it('while blocked, every look asks (the person may have updated)', async () => {
      const r = rig();
      for (let i = 0; i < 3; i += 1) {
        r.answers.push(health({ minBuild: 3 }));
        expect(await r.gate.check()).toEqual({ need: '3', have: '1' });
        r.clock.t += 1_000;
      }
      expect(r.calls.n).toBe(3);
    });

    it('a skipped look returns what is known: still blocked is impossible here, still clear is null', async () => {
      const r = rig();
      r.answers.push(health({}));
      await r.gate.check();
      expect(await r.gate.check()).toBeNull();
    });

    it('a failed request does not start the six hours: the next look asks again', async () => {
      const r = rig();
      r.answers.push(DOWN);
      await r.gate.check();
      r.answers.push(health({}));
      await r.gate.check();
      expect(r.calls.n).toBe(2);
    });

    it('a clock that jumped back asks again (a negative age is not "recent")', async () => {
      const r = rig();
      r.answers.push(health({}));
      await r.gate.check();
      r.clock.t -= 3 * 24 * 3_600_000;
      r.answers.push(health({}));
      await r.gate.check();
      expect(r.calls.n).toBe(2);
    });

    it('a clock that jumped forward asks again; and after it, the new time is the reference', async () => {
      const r = rig();
      r.answers.push(health({}));
      await r.gate.check();
      r.clock.t += 400 * 24 * 3_600_000;
      r.answers.push(health({}));
      await r.gate.check();
      r.clock.t += 1_000;
      await r.gate.check();
      expect(r.calls.n).toBe(2);
    });

    it('a lower minBuild after a block, within the six hours, is seen at the next look (blocked looks always ask)', async () => {
      const r = rig({ build: 2 });
      r.answers.push(health({ minBuild: 5 }));
      await r.gate.check();
      r.answers.push(health({ minBuild: 2 }));
      expect(await r.gate.check()).toBeNull();
      expect(r.calls.n).toBe(2);
    });
  });

  describe('one look at a time, and never a wait', () => {
    it('two looks in flight share one request', async () => {
      const r = rig();
      r.answers.push(health({ minBuild: 3 }));
      const [a, b] = await Promise.all([r.gate.check(), r.gate.check()]);
      expect(r.calls.n).toBe(1);
      expect(a).toEqual(b);
    });

    it('a request that never answers is given up after the timeout, and the next look asks again', async () => {
      jest.useFakeTimers();
      try {
        const r = rig();
        r.answers.push('hang');
        const first = r.gate.check();
        await jest.advanceTimersByTimeAsync(CHECK_TIMEOUT_MS + 1);
        await expect(first).resolves.toBeUndefined();
        r.answers.push(health({ minBuild: 3 }));
        await expect(r.gate.check()).resolves.toEqual({ need: '3', have: '1' });
        expect(r.calls.n).toBe(2);
        expect(jest.getTimerCount()).toBe(0);
      } finally { jest.useRealTimers(); }
    });

    it('a look that hangs holds nothing up: what the phone remembers is still read at once, and a second look sends nothing', async () => {
      jest.useFakeTimers();
      try {
        const r = rig();
        r.answers.push(health({ minBuild: 3 }));
        await r.gate.check();
        r.answers.push('hang');
        void r.gate.check();
        expect(r.calls.n).toBe(2); // sent in the same turn
        expect(r.gate.remembered()).toEqual({ need: '3', have: '1' });
        void r.gate.check();
        expect(r.calls.n).toBe(2);
        jest.clearAllTimers();
      } finally { jest.useRealTimers(); }
    });
  });
});
