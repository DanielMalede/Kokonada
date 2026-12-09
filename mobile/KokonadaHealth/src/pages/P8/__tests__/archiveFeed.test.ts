import { createFakeArchivePort, fakeRow, type FakeWireRow } from '../../../design/lab/pages/P8/fakeArchivePort.ts';
import { ArchiveFeed } from '../archiveFeed.ts';

// The archive feed's states (P8 spec §3 "List", "Elsewhere"; charter §4): first load, populated, empty, first-load
// error (never empty, QA-003), refresh failed with rows (RA-113), load more and its error, the end, the account switch
// (QA-019, RA-94), on the stateful fake server.

const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);
const rows = (n: number, prefix = 'r'): FakeWireRow[] =>
  Array.from({ length: n }, (_, i) => fakeRow(`${prefix}${String(i).padStart(4, '0')}`, NOW - (i + 1) * 60_000));
const flush = () => new Promise<void>(r => setImmediate(r));

function setup(server: FakeWireRow[], pageSize = 20) {
  const port = createFakeArchivePort(server, pageSize);
  const feed = new ArchiveFeed(port, () => NOW);
  return { port, feed };
}

describe('ArchiveFeed', () => {
  it('starts idle; the first focus loads page 1; populated', async () => {
    const { feed } = setup(rows(3));
    expect(feed.getState().first).toBe('idle');
    feed.focus();
    expect(feed.getState().first).toBe('loading');
    await flush();
    expect(feed.getState()).toMatchObject({ first: 'ready', refresh: 'idle', more: 'end' });
    expect(feed.getState().rows.map(r => r.id)).toEqual(['r0000', 'r0001', 'r0002']);
  });

  it('empty is ready with no rows, never an error', async () => {
    const { feed } = setup([]);
    feed.focus();
    await flush();
    expect(feed.getState()).toMatchObject({ first: 'ready', rows: [] });
  });

  it('a first-load failure is an error with no rows; retry loads', async () => {
    const { port, feed } = setup(rows(2));
    port.failing = true;
    feed.focus();
    await flush();
    expect(feed.getState()).toMatchObject({ first: 'error', rows: [] });
    port.failing = false;
    feed.retry();
    await flush();
    expect(feed.getState()).toMatchObject({ first: 'ready' });
    expect(feed.getState().rows).toHaveLength(2);
  });

  it('a refresh that fails while rows exist keeps the rows and says so; retry clears it (RA-113)', async () => {
    const { port, feed } = setup(rows(2));
    feed.focus();
    await flush();
    port.failing = true;
    feed.focus();
    await flush();
    expect(feed.getState()).toMatchObject({ first: 'ready', refresh: 'error' });
    expect(feed.getState().rows).toHaveLength(2);
    port.failing = false;
    feed.retry();
    await flush();
    expect(feed.getState().refresh).toBe('idle');
  });

  it('load more is single-flight, appends, reaches the end; its error keeps the list and retries', async () => {
    const { port, feed } = setup(rows(45));
    feed.focus();
    await flush();
    port.holding = true;
    feed.loadMore();
    feed.loadMore();
    feed.loadMore();
    expect(port.held).toHaveLength(1);
    port.fail();
    await flush();
    expect(feed.getState()).toMatchObject({ more: 'error' });
    expect(feed.getState().rows).toHaveLength(20);
    port.holding = false;
    feed.loadMore();
    await flush();
    expect(feed.getState().rows).toHaveLength(40);
    feed.loadMore();
    await flush();
    expect(feed.getState()).toMatchObject({ more: 'end' });
    expect(feed.getState().rows).toHaveLength(45);
    const calls = port.calls.length;
    feed.loadMore();
    expect(port.calls.length).toBe(calls);
  });

  it('load more waits while a refresh is in flight', async () => {
    const { port, feed } = setup(rows(45));
    feed.focus();
    await flush();
    port.holding = true;
    feed.focus();
    feed.loadMore();
    expect(port.held).toHaveLength(1);
  });

  it('a bad row fails alone: the list still loads', async () => {
    const { port, feed } = setup([]);
    port.rows = [fakeRow('ok1', NOW - 1000), { ...fakeRow('', NOW - 2000) }, fakeRow('ok2', NOW - 3000, { createdAt: 'x' as never, taps: [{ x: 9, y: 0 }] })];
    feed.focus();
    await flush();
    // the fake server sorts the unreadable time 'x' first, as a string; the page keeps the server's order
    expect(feed.getState().rows.map(r => [r.id, r.at, r.source])).toEqual([['ok2', null, 'none'], ['ok1', NOW - 1000, 'points']]);
  });

  it('an account switch discards the list at once and loads the new account; an answer for the old account never lands', async () => {
    const { port, feed } = setup(rows(3));
    feed.focus();
    await flush();
    port.holding = true;
    feed.focus(); // a refresh for the old account, held
    port.switchAccount(rows(2, 'b'));
    expect(feed.getState().rows).toEqual([]);
    expect(feed.getState().first).toBe('loading');
    port.release(1); // the new account's page 1
    port.release(0); // the old refresh, answered late
    await flush();
    expect(feed.getState().rows.map(r => r.id)).toEqual(['b0000', 'b0001']);
  });

  it('dispose stops listening and drops answers in flight', async () => {
    const { port, feed } = setup(rows(3));
    const seen: number[] = [];
    feed.subscribe(() => seen.push(feed.getState().rows.length));
    port.holding = true;
    feed.focus();
    feed.dispose();
    port.release();
    await flush();
    port.switchAccount([]);
    expect(seen.every(n => n === 0)).toBe(true);
    expect(feed.getState().rows).toEqual([]);
  });
});
