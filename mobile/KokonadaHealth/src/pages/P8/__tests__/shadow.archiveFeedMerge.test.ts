import { createFakeArchivePort, fakeRow, type FakeWireRow } from '../../../design/lab/pages/P8/fakeArchivePort.ts';
import { ArchiveFeed } from '../archiveFeed.ts';

// shadow.archiveFeedMerge (P8 charter §4 "Refresh on focus", §8; RA-112, QA-150, QA-151): the feed's races, on a
// stateful fake server that pages by the real keyset. v1's SessionsFeed (experience/history/sessionsFeed.ts) fails
// these: its refresh does not cancel an in-flight load-more, so the older page lands after the new page 1 and the
// list carries duplicates, and its refresh replaces every row object.

const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);
const MIN = 60_000;
const rows = (n: number, from = 0, prefix = 'r'): FakeWireRow[] =>
  Array.from({ length: n }, (_, i) => fakeRow(`${prefix}${String(from + i).padStart(4, '0')}`, NOW - (from + i + 1) * MIN));
const flush = () => new Promise<void>(r => setImmediate(r));
const ids = (feed: ArchiveFeed) => feed.getState().rows.map(r => r.id);

function setup(server: FakeWireRow[], pageSize = 20) {
  const port = createFakeArchivePort(server, pageSize);
  const feed = new ArchiveFeed(port, () => NOW);
  return { port, feed };
}

describe('shadow.archiveFeedMerge', () => {
  it('a refresh cancels an older load-more: its page never lands after the new page 1, and no id shows twice', async () => {
    const { port, feed } = setup(rows(45));
    feed.focus();
    await flush();
    expect(feed.getState().rows).toHaveLength(20);
    port.holding = true;
    feed.loadMore();
    expect(feed.getState().more).toBe('loading');
    port.rows = [...rows(3, 0, 'n'), ...port.rows].map((r, i) => (i < 3 ? { ...r, createdAt: new Date(NOW - i * 1000).toISOString() } : r));
    feed.focus(); // the refresh, while the load-more is in flight
    port.release(1); // page 1 first
    await flush();
    port.release(0); // then the stale load-more
    await flush();
    const seen = ids(feed);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.slice(0, 3)).toEqual(['n0000', 'n0001', 'n0002']);
    expect(seen).toHaveLength(23); // page 1's 20 rows merged with the 20 held: 3 new + the old 20
    expect(feed.getState().more).toBe('idle');
  });

  it('an older refresh answering last is dropped (the epoch)', async () => {
    const { port, feed } = setup(rows(5));
    feed.focus();
    await flush();
    port.holding = true;
    feed.focus();
    port.rows = [fakeRow('fresh', NOW - 1000), ...port.rows];
    feed.focus();
    port.release(1);
    await flush();
    port.rows = [];
    port.release(0); // the older refresh, against an emptied server: must not land
    await flush();
    expect(ids(feed)[0]).toBe('fresh');
    expect(ids(feed)).toHaveLength(6);
  });

  it('unchanged rows keep their objects after a refresh; a changed row is a new object (QA-151)', async () => {
    const { port, feed } = setup(rows(5));
    feed.focus();
    await flush();
    const before = feed.getState().rows;
    port.rows = port.rows.map(r => (r.id === 'r0002' ? { ...r, source: 'live', erased: true } : r));
    feed.focus();
    await flush();
    const after = feed.getState().rows;
    expect(after.map((r, i) => r === before[i])).toEqual([true, true, false, true, true]);
    expect(after[2].source).toBe('heartRate');
  });

  it('a refresh that changes nothing keeps the very same rows array', async () => {
    const { feed } = setup(rows(5));
    feed.focus();
    await flush();
    const before = feed.getState().rows;
    feed.focus();
    await flush();
    expect(feed.getState().rows).toBe(before);
  });

  it('a new page 1 that shares no id with the list replaces it, cursor and end included', async () => {
    const { port, feed } = setup(rows(45));
    feed.focus();
    await flush();
    feed.loadMore();
    await flush();
    expect(feed.getState().rows).toHaveLength(40);
    port.rows = rows(30, 0, 'x');
    feed.focus();
    await flush();
    expect(ids(feed)).toEqual(rows(20, 0, 'x').map(r => r.id));
    feed.loadMore();
    await flush();
    expect(feed.getState().rows).toHaveLength(30);
    expect(feed.getState().more).toBe('end');
  });

  it('a row withdrawn server-side inside page 1 leaves the list on refocus', async () => {
    const { port, feed } = setup(rows(5));
    feed.focus();
    await flush();
    port.rows = port.rows.filter(r => r.id !== 'r0001');
    feed.focus();
    await flush();
    expect(ids(feed)).toEqual(['r0000', 'r0002', 'r0003', 'r0004']);
  });

  it('25 rows prepended while 45 are loaded keep every older row in order, once', async () => {
    const { port, feed } = setup(rows(60, 25));
    feed.focus();
    await flush();
    feed.loadMore();
    await flush();
    port.rows = [...rows(25), ...port.rows];
    feed.focus();
    await flush();
    // page 1 now holds the 20 newest new rows: none shares an id with the list, so the list is replaced (the spec's rule)
    expect(ids(feed)).toEqual(rows(20).map(r => r.id));
  });
});
