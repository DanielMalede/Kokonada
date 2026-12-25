// The "update needed" part of the v3 app store (UI-820). A slice of its own so appStore.ts changes by a few lines: the field
// `update` (null, or what the screen says), what the phone still owes the server while the screen shows, the action behind
// its button, and the watch that asks the server at the start and when the app returns to the front.
//
// The screen never stops anything: it is drawn over the app and the store, the outbox and the socket go on beneath it. A
// deletion or a consent withdrawal that is waiting still goes out, and the screen says so (its two optional lines).
import type { AppServices, AppState, AppStore } from './appStore';

/** What the screen says: the version on this phone and the oldest the server accepts (names, or build numbers). */
export type UpdateNeed = { need: string; have: string };

/** The side of the phone the gate needs; the production one is src/app/versionPort.ts. */
export interface VersionPort {
  /** What the phone remembers of the last blocking answer, judged against this build. Synchronous, no network. */
  remembered(): UpdateNeed | null;
  /** undefined: no answer, nothing changes. null: no update needed. Else the need. Never rejects. */
  check(): Promise<UpdateNeed | null | undefined>;
  /** Opens this app's page in Google Play; false when no store opened. */
  openListing(): Promise<boolean>;
  /** What the native outbox still holds for the account (a deletion, a consent withdrawal); both false when it cannot tell. */
  owed?(accountId: string): Promise<{ deletion: boolean; withdrawal: boolean }>;
}

export type UpdateSlice = {
  /** Non-null: the update screen is drawn over everything but the Kokonada lock. */
  update: UpdateNeed | null;
  /** What the native outbox holds (the store's own facts are read through `deletionOwed` and `withdrawalOwed`). */
  outboxOwes: { deletion: boolean; withdrawal: boolean };
  /** The screen's button: Google Play's page for this app. */
  openUpdateListing(): Promise<void>;
  /** Asks the server now (the start and each return to the front do it by themselves). */
  checkVersion(): Promise<void>;
};

/** The update screen is on (it is drawn over everything but the Kokonada lock): the tab bar and the avatar are not. */
export const updateShown = (s: AppState): boolean => s.update !== null;
/** A deletion request that is waiting to be sent: queued for the connection, or being sent. */
export const deletionOwed = (s: AppState): boolean => s.deletion.phase === 'queued' || s.deletion.phase === 'busy' || s.outboxOwes.deletion;
/** A consent withdrawal that is waiting to be sent. */
export const withdrawalOwed = (s: AppState): boolean => !!s.withdrawPending || s.outboxOwes.withdrawal;

/** How often the outbox is looked at while the screen shows something waiting, so "will be sent" stops once it has been. */
export const OWES_POLL_MS = 20_000;
const NOTHING = { deletion: false, withdrawal: false } as const;

export function createUpdateSlice(c: { svc: AppServices; set: (p: Partial<AppState>) => void }): UpdateSlice {
  const { svc, set } = c;
  return {
    update: svc.version?.remembered() ?? null,
    outboxOwes: NOTHING,
    async openUpdateListing() { try { await svc.version?.openListing(); } catch { /* no store on this phone */ } },
    async checkVersion() {
      const port = svc.version;
      if (!port) return;
      const answer = await port.check().catch(() => undefined);
      if (answer === undefined) { set({ update: null }); return; } // no answer blocks nothing, and un-blocks nothing
      set({ update: answer });
    },
  };
}

/**
 * Starts the watch once the store exists: one look now (never awaited, so the start waits for nothing), one at each
 * return to the front, and the outbox's facts for the screen. Returns what stops it.
 */
export function watchVersion(store: AppStore, svc: AppServices): () => void {
  const port = svc.version;
  if (!port) return () => undefined;
  let stopped = false;
  let poll: ReturnType<typeof setTimeout> | null = null;
  const stopPoll = () => { if (poll) { clearTimeout(poll); poll = null; } };

  const looks = async (): Promise<void> => {
    const id = store.getState().session?.id ?? null;
    const owed = store.getState().update && id && port.owed ? await port.owed(id).catch(() => NOTHING) : NOTHING;
    if (stopped) return;
    const cur = store.getState().outboxOwes;
    if (cur.deletion !== owed.deletion || cur.withdrawal !== owed.withdrawal) store.setState({ outboxOwes: { deletion: owed.deletion, withdrawal: owed.withdrawal } });
    stopPoll();
    if (owed.deletion || owed.withdrawal) poll = setTimeout(() => { poll = null; void looks(); }, OWES_POLL_MS);
  };
  const look = async (): Promise<void> => {
    await store.getState().checkVersion();
    if (!stopped) await looks();
  };

  void look();
  const unForeground = svc.foreground?.((active) => { if (active && !stopped) void look(); });
  return () => { stopped = true; stopPoll(); unForeground?.(); };
}
