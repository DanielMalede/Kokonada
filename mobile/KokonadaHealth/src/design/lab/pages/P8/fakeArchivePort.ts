// A stateful fake of the archive port (P8 charter §1 PAGE SLICE), for P8's tests and lab scenes. It holds a real
// server's list (newest first) and pages it by the same keyset GET /api/sessions uses (createdAt, then id, both
// descending), so a prepend while scrolled, a de-duplication and an account switch behave as they do in production.
// Answers are immediate, or held until released (in any order), or failed, so every race in the feed is drivable.

import type { ArchiveCursor, ArchiveFetch, ArchivePort, ArchiveWireRow } from '../../../../app/ports/archive.ts';

export interface FakeWireRow extends ArchiveWireRow {
  readonly id: string;
  readonly createdAt: string;
}

interface Held {
  readonly cursor: ArchiveCursor | null;
  readonly resolve: (answer: ArchiveFetch) => void;
}

export interface FakeArchivePort extends ArchivePort {
  /** The server's rows, newest first. */
  rows: FakeWireRow[];
  pageSize: number;
  /** When true, each page() call waits in `held` until released. */
  holding: boolean;
  /** When true, each answer (immediate or released) is a failure. */
  failing: boolean;
  readonly held: Held[];
  /** Answers the i-th held call (default the oldest) from the server's rows as they are now. */
  release(i?: number): void;
  /** Answers the i-th held call with a failure. */
  fail(i?: number): void;
  /** Every cursor page() was asked for, in order. */
  readonly calls: (ArchiveCursor | null)[];
  switchAccount(rows: FakeWireRow[]): void;
}

/** A manual row made of the allowlist, its time `minutesAgo` before `now`. */
export function fakeRow(id: string, at: number, over: Partial<ArchiveWireRow> = {}): FakeWireRow {
  return { id, createdAt: new Date(at).toISOString(), source: 'manual', taps: [{ x: 0.4, y: 0.3 }], erased: false, ...over };
}

const older = (row: FakeWireRow, c: ArchiveCursor) =>
  row.createdAt < c.before || (row.createdAt === c.before && row.id < c.beforeId);

export function createFakeArchivePort(initial: FakeWireRow[] = [], pageSize = 20): FakeArchivePort {
  const listeners = new Set<() => void>();
  let account = 1;
  const answer = (port: FakeArchivePort, cursor: ArchiveCursor | null): ArchiveFetch => {
    if (port.failing) return { ok: false };
    const sorted = [...port.rows].sort((a, b) => (a.createdAt === b.createdAt ? (a.id < b.id ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1));
    const from = cursor === null ? sorted : sorted.filter(r => older(r, cursor));
    const page = from.slice(0, port.pageSize);
    const last = page[page.length - 1];
    const next = from.length > port.pageSize && last ? { before: last.createdAt, beforeId: last.id } : null;
    return { ok: true, rows: page, next };
  };
  const port: FakeArchivePort = {
    rows: [...initial],
    pageSize,
    holding: false,
    failing: false,
    held: [],
    calls: [],
    account: () => account,
    page(cursor) {
      port.calls.push(cursor);
      if (!port.holding) return Promise.resolve(answer(port, cursor));
      return new Promise(resolve => port.held.push({ cursor, resolve }));
    },
    subscribe(onChange) {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
    release(i = 0) {
      const [h] = port.held.splice(i, 1);
      h.resolve(answer(port, h.cursor));
    },
    fail(i = 0) {
      const [h] = port.held.splice(i, 1);
      h.resolve({ ok: false });
    },
    switchAccount(rows) {
      port.rows = [...rows];
      account += 1;
      for (const l of [...listeners]) l();
    },
  };
  return port;
}
