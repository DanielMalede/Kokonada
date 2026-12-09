// The archive port (B3 P8 charter §1 "Ports and adapters", §2 "Adapter strip", RA-144; PR-SEAMS). P8 reads it;
// src/app/adapters/archiveAdapter.ts implements it over GET /api/sessions. Types only.
//
// The row is an allowlist: the adapter builds each row from exactly these five fields, so the note, the tracks,
// the provider, the activity, the skip count and any field the DTO gains later never reach the page. Their
// values stay untrusted (`unknown`): the page parses each row itself (archiveParse.ts, RA-114).

import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import type { PlatePoint } from '../../design/v2/components/Plate/geometry.ts';
import type { OnChange, Unsubscribe } from './common.ts';
import type { ConnectionPort } from './shell.ts';

/** One past session, as the wire gave it, reduced to the allowlist. */
export interface ArchiveWireRow {
  readonly id: unknown;
  readonly createdAt: unknown;
  /** 'manual' or 'live' on today's server. */
  readonly source: unknown;
  /** C-P8-1: the session's own taps; [] until the server sends them (or while the client switch is off). */
  readonly taps: unknown;
  /** An erased heart-rate row (DEC-118); it still reads "from heart rate" (DEC-194 item 56). */
  readonly erased: unknown;
}

/** The keyset cursor of GET /api/sessions. Opaque to the page. */
export interface ArchiveCursor {
  readonly before: string;
  readonly beforeId: string;
}

export type ArchiveFetch =
  | { readonly ok: true; readonly rows: readonly ArchiveWireRow[]; readonly next: ArchiveCursor | null }
  | { readonly ok: false };

export interface ArchivePort {
  /** An opaque key of the signed-in account: it moves on a sign-in, a sign-out or an account switch. */
  account(): number;
  /** One page, newest first; null is page 1. Never throws. */
  page(cursor: ArchiveCursor | null): Promise<ArchiveFetch>;
  /** Called when account() may have moved. */
  subscribe(onChange: OnChange): Unsubscribe;
}

/** Where P8 hands off: begin again opens P2 seeded with the row's own taps (P8-A B); the empty state opens the Session tab. */
export interface ArchiveNavigation {
  /** Opens P2 with `seed.taps` exactly these points. P8 emits nothing itself; the person commits on P2. */
  beginAgain(taps: readonly PlatePoint[]): void;
  openSession(): void;
}

/** Everything P8's route component reads, provided by the composition root through ArchivePortsContext. */
export interface ArchivePorts {
  readonly archive: ArchivePort;
  readonly navigation: ArchiveNavigation;
  /** P1's connection view: while it is down, P1's banner speaks and P8's refresh line is suppressed. */
  readonly connection: ConnectionPort;
  readonly motion: MotionPorts;
  /** The clock, for the day labels and the future-time clamp. Date.now in the app. */
  readonly now: () => number;
}
