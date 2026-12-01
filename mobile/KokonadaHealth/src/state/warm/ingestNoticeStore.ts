import { createStore, type StoreApi } from 'zustand/vanilla';
import { monotonicNow } from '../../net/serverWait';

// C6 (B1 P1 charter:294-297): the ingest notice. The socket's connection_error, a reading the backend
// rejected (C4), reaches readingRejected() (C5's wiring) with no payload. The quiet notice shows at
// most once per window (charter:905), measured from its last show on a monotonic clock (C1, RA-119):
// a storm of rejections is one notice, and a dismissed one stays dismissed for the rest of its window.
// Pure: no timer, no I/O, nothing about the reading itself. The shell decides where it is drawn (only
// while the health lane is open, spec readingsNotice). WARM lane: in memory only, never persisted.

export const INGEST_NOTICE_WINDOW_MS = 10 * 60_000;

export interface IngestNoticeState {
  visible: boolean;
  readingRejected(): void;
  dismiss(): void;
  // A session ends: the notice is hidden and its window forgotten.
  reset(): void;
}

export interface IngestNoticeOptions {
  now?: () => number;
  windowMs?: number;
}

export type IngestNoticeStore = StoreApi<IngestNoticeState>;

export function createIngestNoticeStore(options: IngestNoticeOptions = {}): IngestNoticeStore {
  const now = options.now ?? monotonicNow;
  const windowMs = options.windowMs ?? INGEST_NOTICE_WINDOW_MS;
  let shownAt: number | null = null; // kept outside the state: the state says only whether it shows

  // A window whose remaining time exceeds its own length is over, so a clock that stepped back can
  // never stretch it (as the refresh hold, C1).
  const inWindow = (t: number): boolean => {
    if (shownAt === null) return false;
    const remaining = shownAt + windowMs - t;
    return remaining > 0 && remaining <= windowMs;
  };

  return createStore<IngestNoticeState>((set, get) => ({
    visible: false,
    readingRejected() {
      const t = now();
      if (get().visible || inWindow(t)) return;
      shownAt = t;
      set({ visible: true });
    },
    dismiss() {
      if (get().visible) set({ visible: false });
    },
    reset() {
      shownAt = null;
      if (get().visible) set({ visible: false });
    },
  }));
}

export const ingestNoticeStore = createIngestNoticeStore();
