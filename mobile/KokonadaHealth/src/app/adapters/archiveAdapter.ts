// The archive adapter (B3 P8 charter §1 "Ports and adapters", §2 C-P8-1 and "Adapter strip"; RA-144). It implements
// ArchivePort over the existing GET /api/sessions client (experience/history/sessionsApi.ts, through apiClient's
// auth and 401-refresh path) and the AuthSession token plane.
//
//   · The strip is an allowlist: each row is built from exactly {id, createdAt, source, taps, erased}. The note,
//     tracks, provider, activity, skip count and any field the DTO gains later are never copied.
//   · C-P8-1 (the DTO's `taps`) is not on main. ARCHIVE_TAPS_ENABLED stays false until the server sends real taps
//     (manual rows only, placeholders as []); while it is off every row arrives with no taps, so P8 shows no
//     begin-again and the page works against today's server.
//   · Today's server marks an erased heart row by moodKey null with source live (sessionsController's erased-live
//     DTO); a later server may send `erased` itself, which wins.
//   · An answer that lands after the session moved (a sign-out, another account) is dropped (adapterEpoch).
//   · Never throws: a failed call, a malformed body or a throwing fetch is { ok: false }.

import type { ArchiveCursor, ArchiveFetch, ArchivePort, ArchiveWireRow } from '../ports/archive.ts';
import type { ApiResult } from '../../net/apiClient';
import { fetchSessions, type SessionsCursor, type SessionsPage } from '../../experience/history/sessionsApi';
import { authSession } from '../../auth/session';

/** C-P8-1's client switch. OFF until GET /api/sessions sends `taps` (see the P8 lane report). */
export const ARCHIVE_TAPS_ENABLED = false;

const PAGE_SIZE = 20;

export interface ArchiveSessionSource {
  sessionEpoch(): number;
  subscribe(listener: () => void): () => void;
}

export interface ArchiveAdapterDeps {
  readonly fetchPage: (cursor: SessionsCursor | null) => Promise<ApiResult<SessionsPage>>;
  readonly session: ArchiveSessionSource;
  readonly tapsEnabled?: boolean;
}

const isRecord = (v: unknown): v is { readonly [key: string]: unknown } =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function copyTaps(raw: unknown): unknown {
  if (!Array.isArray(raw)) return [];
  return raw.map(t => (isRecord(t) ? { x: t.x, y: t.y } : null));
}

function toRow(item: unknown, tapsEnabled: boolean): ArchiveWireRow {
  const r = isRecord(item) ? item : {};
  const erased = typeof r.erased === 'boolean' ? r.erased : r.source === 'live' && r.moodKey === null;
  return {
    id: r.id,
    createdAt: r.createdAt,
    source: r.source,
    taps: tapsEnabled ? copyTaps(r.taps) : [],
    erased,
  };
}

function toCursor(raw: unknown): ArchiveCursor | null {
  if (!isRecord(raw) || typeof raw.before !== 'string' || typeof raw.beforeId !== 'string') return null;
  return { before: raw.before, beforeId: raw.beforeId };
}

export function createArchiveAdapter(deps: ArchiveAdapterDeps): ArchivePort {
  const tapsEnabled = deps.tapsEnabled ?? ARCHIVE_TAPS_ENABLED;
  return {
    account: () => deps.session.sessionEpoch(),
    async page(cursor) {
      const epoch = deps.session.sessionEpoch();
      let res: ApiResult<SessionsPage>;
      try {
        res = await deps.fetchPage(cursor);
      } catch {
        return { ok: false };
      }
      if (deps.session.sessionEpoch() !== epoch) return { ok: false };
      if (!res || !res.ok || !isRecord(res.data) || !Array.isArray(res.data.items)) return { ok: false };
      const answer: ArchiveFetch = {
        ok: true,
        rows: res.data.items.map((item: unknown) => toRow(item, tapsEnabled)),
        next: toCursor(res.data.nextCursor),
      };
      return answer;
    },
    subscribe(onChange) {
      return deps.session.subscribe(() => onChange());
    },
  };
}

/** The production adapter: the real sessions client and the app's AuthSession. */
export function createProductionArchiveAdapter(): ArchivePort {
  return createArchiveAdapter({
    fetchPage: cursor => fetchSessions(cursor, PAGE_SIZE),
    session: { sessionEpoch: () => authSession.sessionEpoch(), subscribe: l => authSession.subscribe(() => l()) },
  });
}
