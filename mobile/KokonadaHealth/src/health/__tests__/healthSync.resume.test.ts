// MB-789 (with MB-012): the 30 days go up batch by batch, wait as the server says, and go on from the last batch it took,
// also after the app was closed. UI-1026: what the Body screen may say of it (importState).
// The server and the phone's encrypted store are stateful fakes; the sync, its waits and its mark are the real ones.
import {
  forgetImport, healthSyncLastAtKey, healthSyncMarkKey, holdImport, importState, openImport, subscribeImport, syncMedicalProfile, UPLOAD_CHUNK,
} from '../healthSync';
import { UploadRefusedError } from '../uploadClient';
import { notifyHealthReadGateChanged } from '../healthReadGate';

const A = 'a'.repeat(24);
const B = 'b'.repeat(24);
const T0 = Date.UTC(2026, 11, 1);
const MIN = 60_000;

function phone(minutes = 4500) {
  const disk = new Map<string, string>();
  const p = {
    uid: A as string | null, grant: 'g1' as string | null, open: true, access: true, reads: [] as Array<number | undefined>,
    sent: [] as Array<{ from: string; n: number }>, server: new Set<string>(),
    /** What the server says to the next requests; empty: it takes them. */
    refuse: [] as Error[],
    onSend: null as null | (() => void),
    disk,
    kv: { getString: (k: string) => disk.get(k) ?? null, set: (k: string, v: string) => { disk.set(k, v); }, delete: (k: string) => { disk.delete(k); } },
  };
  const records = Array.from({ length: minutes }, (_, i) => ({ time: new Date(T0 + i * MIN).toISOString(), beatsPerMinute: 60 + (i % 40) }));
  const sync = (over: object = {}) => syncMedicalProfile({
    getUserId: () => p.uid, allowed: () => p.open, grant: () => p.grant, kv: p.kv,
    granted: async () => (p.access ? [{}] : []),
    fetch: async (since) => { p.reads.push(since); return { heartRate: [{ samples: records }], restingHeartRate: [] }; },
    upload: async (batch) => {
      const no = p.refuse.shift();
      if (no) throw no;
      p.sent.push({ from: batch[0].startDate, n: batch.length });
      batch.forEach((s) => p.server.add(s.startDate));
      p.onSend?.();
      return { accepted: batch.length, inserted: 1 };
    },
    ...over,
  });
  return { p, sync };
}
const at = (i: number) => new Date(T0 + i * MIN).toISOString();
const settle = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const limited = (s?: number) => new UploadRefusedError('Ingest failed (429) on chunk starting at 0', 429, s);

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { holdImport(false); forgetImport(null, A, false); jest.useRealTimers(); });

it('a 429 is waited out for as long as the server asked, and the same batch goes again', async () => {
  const { p, sync } = phone();
  p.onSend = () => { if (p.sent.length === 1) p.refuse = [limited(90)]; };
  const done = sync();
  await settle(89_000);
  expect([p.sent.length, importState()]).toEqual([1, 'run']);
  await settle(2_000);
  await expect(done).resolves.toMatchObject({ synced: true, accepted: 4500 });
  expect(p.sent).toEqual([{ from: at(0), n: 2000 }, { from: at(2000), n: 2000 }, { from: at(4000), n: 500 }]);
  expect(p.reads).toHaveLength(1);
});

it('a 429 with no time waits a minute; a server that keeps refusing is left alone after five waits', async () => {
  const { p, sync } = phone(10);
  p.refuse = Array.from({ length: 50 }, () => limited());
  const done = sync();
  await settle(59_000);
  expect(p.refuse).toHaveLength(49);
  await settle(60 * MIN);
  await expect(done).resolves.toMatchObject({ synced: false, reason: 'error' });
  expect([p.refuse.length, importState()]).toEqual([44, 'part']);
});

it('a failure leaves a mark: the next start reads and sends only what is left, inside the 12 hours too', async () => {
  const { p, sync } = phone();
  p.disk.set(healthSyncLastAtKey(A), String(Date.now()));
  p.onSend = () => { p.refuse = [new Error('Ingest failed (network) on chunk starting at 0')]; };
  await expect(sync({ minIntervalMs: 0 })).resolves.toMatchObject({ reason: 'error' });
  expect([p.sent.length, importState()]).toEqual([1, 'part']);
  p.onSend = null;
  forgetMemory();
  await openImport(p.kv, A);
  expect(importState()).toBe('part');
  await expect(sync()).resolves.toMatchObject({ synced: true, counts: { heartRate: 4500 } });
  expect(p.reads[1]).toBeLessThanOrEqual(T0 + 1999 * MIN);
  expect(p.reads[1]).toBeGreaterThan(0);
  expect(p.sent.slice(1)).toEqual([{ from: at(1999), n: 2000 }, { from: at(3999), n: 501 }]);
  expect(p.server.size).toBe(4500);
  expect([p.disk.has(healthSyncMarkKey(A)), importState()]).toEqual([false, 'd30']);
  await expect(sync()).resolves.toEqual({ synced: false, reason: 'throttled' });
  expect(importState()).toBe('d30');
});

/** The app was closed: only the disk stays. */
function forgetMemory() { forgetImport(null, A, false); }

it.each([['another grant', { g: 'g0', at: T0 + 4000 * MIN }], ['a mark that cannot be read', 'x{']])('%s: the mark is not used', async (_n, mark) => {
  const { p, sync } = phone();
  p.disk.set(healthSyncMarkKey(A), typeof mark === 'string' ? mark : JSON.stringify(mark));
  await sync();
  expect([p.reads, p.server.size]).toEqual([[undefined], 4500]);
});

it('another account starts from its own beginning, and the first one keeps its mark', async () => {
  const { p, sync } = phone();
  const mine = JSON.stringify({ g: 'g1', at: T0 + 1999 * MIN });
  p.disk.set(healthSyncMarkKey(A), mine);
  p.uid = B;
  await sync();
  expect([p.reads, p.disk.get(healthSyncMarkKey(A))]).toEqual([[undefined], mine]);
});

it('a grant nobody could name leaves no mark', async () => {
  const { p, sync } = phone();
  p.grant = null;
  p.onSend = () => { p.refuse = [new Error('x')]; };
  await sync();
  expect([...p.disk.keys()]).toEqual([]);
});

it('a withdrawal during a wait ends it at once: nothing more is sent, the mark goes, and a new grant starts afresh', async () => {
  const { p, sync } = phone();
  p.disk.set(healthSyncLastAtKey(A), '5');
  p.onSend = () => { p.refuse = [limited(600)]; };
  const done = sync({ minIntervalMs: 0 });
  await settle(1_000);
  expect(p.disk.has(healthSyncMarkKey(A))).toBe(true);
  p.open = false;
  notifyHealthReadGateChanged();
  await expect(done).resolves.toMatchObject({ reason: 'gated' }); // no time passes here
  forgetImport(p.kv, A, true);
  expect([[...p.disk.keys()], importState(), p.sent.length]).toEqual([[], 'idle', 1]);
});

it('a sign-out while a batch is on its way: its answer writes no mark; the same person back sends from the start', async () => {
  const { p, sync } = phone();
  p.onSend = () => { p.onSend = null; forgetImport(p.kv, A, false); };
  await expect(sync()).resolves.toMatchObject({ reason: 'gated' });
  expect([p.sent.length, p.disk.has(healthSyncMarkKey(A)), importState()]).toEqual([1, false, 'idle']);
  await expect(sync()).resolves.toMatchObject({ synced: true });
  expect(p.reads).toEqual([undefined, undefined]);
});

it('a new grant while it runs stops it', async () => {
  const { p, sync } = phone();
  p.onSend = () => { p.grant = 'g2'; };
  await expect(sync()).resolves.toMatchObject({ reason: 'gated' });
  expect(p.sent).toHaveLength(1);
});

it('Health Connect access taken away while it runs: what was already read is not sent', async () => {
  const { p, sync } = phone();
  p.onSend = () => { p.access = false; };
  await expect(sync()).resolves.toMatchObject({ reason: 'no-permission' });
  expect([p.sent.length, importState()]).toEqual([1, 'idle']);
});

it('a set being made goes first: no batch leaves until it has started, and a set that never starts does not hold it for ever', async () => {
  const { p, sync } = phone();
  p.onSend = () => { p.onSend = null; holdImport(true); };
  const done = sync();
  await settle(30_000);
  expect(p.sent).toHaveLength(1);
  holdImport(false);
  await settle();
  await expect(done).resolves.toMatchObject({ synced: true });
  const two = phone(10);
  holdImport(true);
  const late = two.sync();
  await settle(MIN);
  expect(two.p.reads).toHaveLength(0);
  await settle(6 * MIN);
  await expect(late).resolves.toMatchObject({ synced: true });
});

it('the server says there is no consent any more: nothing waits to go on', async () => {
  const { p, sync } = phone();
  p.refuse = [new UploadRefusedError('Ingest failed (403) on chunk starting at 0', 403)];
  await expect(sync()).resolves.toMatchObject({ synced: false, reason: 'gated' });
  expect([p.sent, importState()]).toEqual([[], 'idle']);
});

it('two starts at once are one upload', async () => {
  const { p, sync } = phone();
  const [a, b] = await Promise.all([sync(), sync()]);
  expect([a.synced, b.synced, p.reads.length, p.sent.length]).toEqual([true, true, 1, 3]);
});

it('says what happens in order: it runs, then the 30 days are there', async () => {
  const { sync } = phone(UPLOAD_CHUNK + 1);
  const seen: string[] = [];
  const off = subscribeImport(() => seen.push(importState()));
  expect(importState()).toBe('idle');
  await sync();
  off();
  expect(seen).toEqual(['run', 'd30']);
});

it('no permission, or a closed gate: there is no import to speak of', async () => {
  const { p, sync } = phone();
  p.access = false;
  await sync();
  p.access = true; p.open = false;
  await sync();
  expect([importState(), p.reads]).toEqual(['idle', []]);
});
