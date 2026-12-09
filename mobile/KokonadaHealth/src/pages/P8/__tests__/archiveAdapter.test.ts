import { ARCHIVE_TAPS_ENABLED, createArchiveAdapter, type ArchiveAdapterDeps } from '../../../app/adapters/archiveAdapter.ts';
import type { ApiResult } from '../../../net/apiClient';
import type { SessionsCursor, SessionsPage } from '../../../experience/history/sessionsApi';

// The archive adapter over GET /api/sessions (P8 charter §2; shadow.b3AdapterEpoch, the archive case). Today's server
// sends no taps (C-P8-1 is not on main), so the taps switch defaults OFF and every row arrives with none; an erased
// heart row (moodKey null, source live: sessionsController's erased-live DTO) is marked erased; an answer that lands
// after the session moved is dropped; a malformed body is a failure, never a throw.

type Fetch = (cursor: SessionsCursor | null) => Promise<ApiResult<SessionsPage>>;
const item = (over: Record<string, unknown> = {}) => ({ id: 'a', createdAt: '2026-12-08T10:00:00.000Z', moodKey: 'calm', source: 'manual', taps: [{ x: 0.1, y: 0.2 }], ...over });
const ok = (items: unknown[], nextCursor: unknown = null): ApiResult<SessionsPage> => ({ ok: true, data: { items, nextCursor } as never });

function make(fetchPage: Fetch, over: Partial<ArchiveAdapterDeps> = {}) {
  let epoch = 1;
  const listeners = new Set<() => void>();
  const session = {
    sessionEpoch: () => epoch,
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  };
  const adapter = createArchiveAdapter({ fetchPage, session, ...over });
  return { adapter, bump: () => { epoch += 1; for (const l of listeners) l(); } };
}

describe('archiveAdapter', () => {
  it('the taps switch is ON by default (C-P8-1 is deployed): rows carry the real taps', async () => {
    expect(ARCHIVE_TAPS_ENABLED).toBe(true);
    const { adapter } = make(async () => ok([item()]));
    const answer = await adapter.page(null);
    expect(answer).toEqual({ ok: true, rows: [{ id: 'a', createdAt: '2026-12-08T10:00:00.000Z', source: 'manual', taps: [{ x: 0.1, y: 0.2 }], erased: false }], next: null });
  });

  it('with the switch forced off, every row arrives with no taps', async () => {
    const { adapter } = make(async () => ok([item()]), { tapsEnabled: false });
    const answer = await adapter.page(null);
    expect(answer.ok && answer.rows.map(r => r.taps)).toEqual([[]]);
  });

  it('with the switch on, taps pass through; a non-array taps is no taps', async () => {
    const { adapter } = make(async () => ok([item(), item({ id: 'b', taps: 'junk' })]), { tapsEnabled: true });
    const answer = await adapter.page(null);
    expect(answer.ok && answer.rows.map(r => r.taps)).toEqual([[{ x: 0.1, y: 0.2 }], []]);
  });

  it('an erased heart row (moodKey null, live) is marked erased; a live row with a mark is not', async () => {
    const { adapter } = make(async () => ok([item({ source: 'live', moodKey: null }), item({ id: 'b', source: 'live', moodKey: 'bio:calm:walking' })]));
    const answer = await adapter.page(null);
    expect(answer.ok && answer.rows.map(r => [r.source, r.erased])).toEqual([['live', true], ['live', false]]);
  });

  it('passes the cursor through and validates the next one', async () => {
    const seen: (SessionsCursor | null)[] = [];
    const { adapter } = make(async c => { seen.push(c); return ok([], { before: '2026-12-01T00:00:00.000Z', beforeId: 'x' }); });
    const first = await adapter.page(null);
    await adapter.page({ before: 'b', beforeId: 'i' });
    expect(seen).toEqual([null, { before: 'b', beforeId: 'i' }]);
    expect(first.ok && first.next).toEqual({ before: '2026-12-01T00:00:00.000Z', beforeId: 'x' });
    const { adapter: bad } = make(async () => ok([], { before: 3 }));
    const answer = await bad.page(null);
    expect(answer.ok && answer.next).toBeNull();
  });

  it.each([
    ['a failed call', { ok: false, error: 'x' }],
    ['no items array', { ok: true, data: { items: 'nope', nextCursor: null } }],
    ['no body', { ok: true, data: null }],
  ])('%s is a failure, never a throw', async (_n, res) => {
    const { adapter } = make(async () => res as never);
    expect(await adapter.page(null)).toEqual({ ok: false });
  });

  it('a fetch that throws or rejects is a failure', async () => {
    const { adapter } = make(() => { throw new Error('boom'); });
    expect(await adapter.page(null)).toEqual({ ok: false });
    const { adapter: rejecting } = make(() => Promise.reject(new Error('boom')));
    expect(await rejecting.page(null)).toEqual({ ok: false });
  });

  it('shadow.b3AdapterEpoch (archive): an answer that lands after the session moved is dropped', async () => {
    let resolve!: (r: ApiResult<SessionsPage>) => void;
    const { adapter, bump } = make(() => new Promise(r => { resolve = r; }));
    const pending = adapter.page(null);
    bump();
    resolve(ok([item()]));
    expect(await pending).toEqual({ ok: false });
  });

  it('account() is the session epoch; subscribe hears the session end', () => {
    const { adapter, bump } = make(async () => ok([]));
    const before = adapter.account();
    let heard = 0;
    const off = adapter.subscribe(() => { heard += 1; });
    bump();
    expect(adapter.account()).not.toBe(before);
    expect(heard).toBe(1);
    off();
    bump();
    expect(heard).toBe(1);
  });
});
