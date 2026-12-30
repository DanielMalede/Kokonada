// RA-A1: the ends of sets the server has not taken yet (S-07). An end is written here before it is sent and goes once the
// server answered it, so an end lost with its connection (an expired token, a tunnel, a killed app) is sent again on the
// next one: the set id, the reason and when it ended (MB-707), per account, in the encrypted store. A repeat is safe: the
// server answers the first end again for 24 hours, and later that the set does not play. MB-709: a pause writes the end it
// comes to if nobody plays again (`waits`), so an app killed meanwhile still ends the set; it is owed only from its `at`.
import type { SetEndReasonPhone } from '../../net/wire';
import type { LocalStore } from './appStore';
import { endKey } from './accountKeys';

/** The refusals of S-07 after which an end is owed no more. */
export const END_OVER: readonly string[] = ['SET_NOT_FOUND', 'SET_NOT_PLAYING', 'BAD_PAYLOAD'];

/** `at` is absent when the phone does not know it (BE-809), and in an end kept by a version before MB-707. */
export type OwedEnd = { setId: string; reason: SetEndReasonPhone; at?: string; waits?: true };

const only = ({ setId, reason, at, waits }: OwedEnd): OwedEnd => ({ setId, reason, ...(typeof at === 'string' ? { at } : {}), ...(waits === true ? { waits } : {}) });

const REASONS: readonly string[] = ['completed', 'user_stopped', 'pause_timeout'] satisfies readonly SetEndReasonPhone[];

export class OwedEnds {
  /** What the store could not keep (no room, no store, nobody signed in): held for this run. */
  private held: Array<OwedEnd & { account: string | null }> = [];

  constructor(private readonly local: LocalStore | undefined, private readonly now: () => number) {}

  /** What is owed now: an end that waits is not, until its time. */
  of(account: string | null): OwedEnd[] {
    const kept = this.read(account);
    return kept.concat(this.held.filter((e) => e.account === account && !kept.some((k) => k.setId === e.setId))
      .map(only)).filter((e) => !e.waits || !e.at || Date.parse(e.at) <= this.now());
  }

  add(account: string | null, end: OwedEnd): void {
    if (this.of(account).some((e) => e.setId === end.setId)) return; // the first reason stands, as on the server
    this.held = this.held.filter((e) => e.account !== account || e.setId !== end.setId); // one that still waited gives way
    if (!this.write(account, this.read(account).filter((e) => e.setId !== end.setId).concat(end))) this.held.push({ account, ...end });
  }

  settle(account: string | null, setId: string): void {
    this.held = this.held.filter((e) => e.account !== account || e.setId !== setId);
    const kept = this.read(account);
    if (kept.some((e) => e.setId === setId)) this.write(account, kept.filter((e) => e.setId !== setId));
  }

  private read(account: string | null): OwedEnd[] {
    if (!this.local || !account) return [];
    try {
      const raw = JSON.parse(this.local.getItem(endKey(account)) ?? '[]') as unknown;
      return Array.isArray(raw)
        ? raw.filter((e): e is OwedEnd => typeof e?.setId === 'string' && REASONS.includes(e?.reason)).map(only)
        : [];
    } catch { return []; }
  }

  private write(account: string | null, ends: OwedEnd[]): boolean {
    if (!this.local || !account) return false;
    if (ends.length) return this.local.setItem(endKey(account), JSON.stringify(ends));
    this.local.removeItem(endKey(account));
    return true;
  }
}
