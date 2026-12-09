// P8's feed (charter §4; spec §3 "List", "Refresh on focus", "Elsewhere"; RA-112, RA-113, QA-150, QA-151). A pure
// state machine over the archive port, with the clock injected:
//   · first load: idle → loading → ready (populated or empty) or error (no rows; never shown as empty, QA-003);
//   · refresh on focus: page 1 is re-read under an epoch that cancels every older load (a load-more included); rows
//     are de-duplicated by id; a new page 1 that shares no id with the list replaces it; unchanged rows keep their
//     objects, and a refresh that changes nothing keeps the very same array; a failure keeps the rows (RA-113);
//   · load more: single-flight, never during a refresh, appends only ids it does not hold; its error keeps the list;
//   · an account switch discards the list at once and loads the new account (QA-019, RA-94);
//   · no device cache (QA-097, CMP-022): the list lives in memory only.

import type { ArchiveCursor, ArchiveFetch, ArchivePort } from '../../app/ports/archive.ts';
import { parseArchiveRow, sameRow, type ArchiveRowView } from './archiveParse.ts';

export type FirstLoad = 'idle' | 'loading' | 'ready' | 'error';
export type RefreshState = 'idle' | 'loading' | 'error';
export type MoreState = 'idle' | 'loading' | 'error' | 'end';

export interface ArchiveFeedState {
  readonly rows: readonly ArchiveRowView[];
  readonly first: FirstLoad;
  readonly refresh: RefreshState;
  readonly more: MoreState;
}

const INITIAL: ArchiveFeedState = { rows: [], first: 'idle', refresh: 'idle', more: 'idle' };

export class ArchiveFeed {
  private state: ArchiveFeedState = INITIAL;
  private cursor: ArchiveCursor | null = null;
  private epoch = 0;
  private account: number;
  private disposed = false;
  private readonly listeners = new Set<() => void>();
  private readonly unsubscribePort: () => void;

  constructor(private readonly port: ArchivePort, private readonly now: () => number) {
    this.account = port.account();
    this.unsubscribePort = port.subscribe(() => this.checkAccount());
  }

  getState(): ArchiveFeedState {
    return this.state;
  }

  subscribe(onChange: () => void): () => void {
    this.listeners.add(onChange);
    return () => { this.listeners.delete(onChange); };
  }

  /** The screen gained focus: the first load, or a refresh of page 1. */
  focus(): void {
    if (this.disposed) return;
    if (this.checkAccount()) return;
    if (this.state.first === 'ready') this.reload();
    else if (this.state.first !== 'loading') this.load();
  }

  /** "Try again", for whichever failed: the first load, the refresh or the load-more. */
  retry(): void {
    if (this.disposed) return;
    if (this.state.first === 'error') this.load();
    else if (this.state.refresh === 'error') this.reload();
    else if (this.state.more === 'error') this.loadMore();
  }

  loadMore(): void {
    const s = this.state;
    if (this.disposed || s.first !== 'ready' || s.refresh === 'loading' || s.more === 'loading' || s.more === 'end' || this.cursor === null) return;
    const epoch = this.epoch;
    this.set({ ...s, more: 'loading' });
    this.ask(this.cursor, epoch, answer => {
      if (!answer.ok) {
        this.set({ ...this.state, more: 'error' });
        return;
      }
      const held = new Set(this.state.rows.map(r => r.id));
      const added = this.parse(answer).filter(r => !held.has(r.id));
      this.cursor = answer.next;
      this.set({ ...this.state, rows: added.length > 0 ? [...this.state.rows, ...added] : this.state.rows, more: answer.next === null ? 'end' : 'idle' });
    });
  }

  dispose(): void {
    this.disposed = true;
    this.epoch += 1;
    this.unsubscribePort();
    this.listeners.clear();
  }

  /** True when the account moved: the list is discarded and the new account's first page is loading. */
  private checkAccount(): boolean {
    if (this.disposed) return false;
    const account = this.port.account();
    if (account === this.account) return false;
    this.account = account;
    this.cursor = null;
    this.state = INITIAL;
    this.load();
    return true;
  }

  private load(): void {
    const epoch = ++this.epoch;
    this.set({ ...INITIAL, first: 'loading' });
    this.ask(null, epoch, answer => {
      if (!answer.ok) {
        this.set({ ...INITIAL, first: 'error' });
        return;
      }
      this.cursor = answer.next;
      this.set({ rows: this.parse(answer), first: 'ready', refresh: 'idle', more: answer.next === null ? 'end' : 'idle' });
    });
  }

  private reload(): void {
    const epoch = ++this.epoch;
    const more = this.state.more === 'loading' ? 'idle' : this.state.more;
    this.set({ ...this.state, refresh: 'loading', more });
    this.ask(null, epoch, answer => {
      if (!answer.ok) {
        this.set({ ...this.state, refresh: 'error' });
        return;
      }
      this.merge(this.parse(answer), answer.next);
    });
  }

  private merge(fresh: readonly ArchiveRowView[], next: ArchiveCursor | null): void {
    const old = this.state.rows;
    const byId = new Map(old.map(r => [r.id, r]));
    const freshIds = new Set(fresh.map(r => r.id));
    let lastShared = -1;
    old.forEach((r, i) => { if (freshIds.has(r.id)) lastShared = i; });
    if (lastShared < 0) {
      this.cursor = next;
      this.set({ rows: fresh, first: 'ready', refresh: 'idle', more: next === null ? 'end' : 'idle' });
      return;
    }
    const head = fresh.map(r => {
      const was = byId.get(r.id);
      return was !== undefined && sameRow(was, r) ? was : r;
    });
    const tail = old.slice(lastShared + 1).filter(r => !freshIds.has(r.id));
    const merged = [...head, ...tail];
    let more = this.state.more;
    if (lastShared === old.length - 1) {
      this.cursor = next;
      more = next === null ? 'end' : 'idle';
    }
    const unchanged = merged.length === old.length && merged.every((r, i) => r === old[i]);
    this.set({ rows: unchanged ? old : merged, first: 'ready', refresh: 'idle', more });
  }

  private parse(answer: Extract<ArchiveFetch, { ok: true }>): ArchiveRowView[] {
    const now = this.now();
    const seen = new Set<string>();
    const out: ArchiveRowView[] = [];
    const list: readonly unknown[] = Array.isArray(answer.rows) ? answer.rows : [];
    for (const raw of list) {
      const row = parseArchiveRow(raw, now);
      if (row === null || seen.has(row.id)) continue;
      seen.add(row.id);
      out.push(row);
    }
    return out;
  }

  private ask(cursor: ArchiveCursor | null, epoch: number, land: (answer: ArchiveFetch) => void): void {
    const account = this.account;
    let request: Promise<ArchiveFetch>;
    try {
      request = this.port.page(cursor);
    } catch {
      request = Promise.resolve({ ok: false });
    }
    request
      .catch((): ArchiveFetch => ({ ok: false }))
      .then(answer => {
        if (this.disposed || epoch !== this.epoch || account !== this.account) return;
        land(answer);
      });
  }

  private set(next: ArchiveFeedState): void {
    this.state = next;
    if (this.disposed) return;
    for (const l of [...this.listeners]) l();
  }
}
