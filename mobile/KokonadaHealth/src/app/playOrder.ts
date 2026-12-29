// MB-755: shuffle and repeat are turned off in Spotify while a set plays, and put back as they were after it. What they were is
// kept on the phone's encrypted store until it was given back, so an app Android stopped gives it back when it opens again.
import { within } from './within';

export type Order = { shuffle: boolean; /** App Remote's Repeat: 0 off, 1 one song, 2 all. */ repeat: number };
export interface PlayOrderDeps {
  connected(): Promise<boolean>;
  /** Opens the link with nothing shown; rejects when it cannot. */
  connect(): Promise<void>;
  read(): Promise<Order>;
  setShuffle(on: boolean): Promise<void>;
  setRepeat(mode: number): Promise<void>;
  store(): { getItem(k: string): string | null | undefined; setItem(k: string, v: string): unknown; removeItem(k: string): void } | null;
  /** The person's "keep the set's order" setting. */
  wanted(): Promise<boolean>;
}

export const ORDER_KEY = 'pebble.spotify.order.v1';
/** A song waits this long for what Spotify has now, and no longer. */
const READ_MS = 1_000;
const ANSWER_MS = 5_000;

const isOrder = (v: unknown): v is Order => {
  const o = v as Order | null;
  return typeof o?.shuffle === 'boolean' && typeof o.repeat === 'number' && [0, 1, 2].includes(o.repeat);
};
const some = (o: Order) => o.shuffle || o.repeat !== 0;

export function playOrder(d: PlayOrderDeps) {
  /** What Spotify had before the set; 'unknown': it did not say, so nothing is given back. */
  let was: Order | 'unknown' | null = null;
  /** A set of ours holds the player. */
  let on = false;
  /** Each off and each giving back takes a number: an older one that is still out goes no further. */
  let turn = 0;

  const done = async (f: () => Promise<void>): Promise<boolean> => {
    try { return await within(f().then(() => true), ANSWER_MS, () => false); } catch { return false; }
  };
  const read = async (ms: number): Promise<Order | null> => {
    try { const o = await within(d.read(), ms, () => null); return isOrder(o) ? o : null; } catch { return null; }
  };
  const keep = (o: Order | 'unknown') => {
    was = o;
    if (o === 'unknown' || !some(o)) return;
    try { d.store()?.setItem(ORDER_KEY, JSON.stringify(o)); } catch { /* it is given back at the set's end all the same */ }
  };
  const drop = () => { was = null; try { d.store()?.removeItem(ORDER_KEY); } catch { /* the store is unreadable */ } };
  const load = () => {
    if (was) return;
    try { const o: unknown = JSON.parse(d.store()?.getItem(ORDER_KEY) ?? 'null'); if (isOrder(o)) was = o; } catch { /* nothing kept */ }
  };

  const give = async (last: boolean): Promise<void> => {
    if (!was) return;
    if (was === 'unknown' || !some(was)) { drop(); return; }
    const want = was;
    turn += 1;
    const mine = turn;
    if (!(await d.connected().catch(() => false)) || mine !== turn) return;
    const now = await read(ANSWER_MS);
    if (!now || mine !== turn) return;
    // Only what is still as the set left it: a value the person changed meanwhile is theirs.
    const all = await Promise.all([
      !want.shuffle || now.shuffle || done(() => d.setShuffle(true)),
      want.repeat === 0 || now.repeat !== 0 || done(() => d.setRepeat(want.repeat)),
    ]);
    if (mine === turn && (last || all.every(Boolean))) drop();
  };

  return {
    /** A song of a set is asked for. Resolves once the values are known (READ_MS at most); nobody waits for the change itself. */
    async off(): Promise<void> {
      on = true;
      turn += 1;
      load();
      if (!was) {
        if (!(await within(d.wanted(), READ_MS, () => true).catch(() => true))) return;
        const now = await read(READ_MS);
        if (!on) return; // the set was over before it began: nothing was touched
        if (!was) keep(now ?? 'unknown');
      }
      void done(() => d.setShuffle(false));
      void done(() => d.setRepeat(0));
    },
    /** The set is over, however it ended. */
    async back(): Promise<void> { on = false; await give(false); },
    /** The app was opened: what a stopped app or a lost link left is given back; one answer of Spotify, whatever it is, settles it.
     *  True: it opened the link for this (MB-896). */
    async owed(): Promise<boolean> {
      if (on) return false;
      load();
      if (!was || was === 'unknown') return false;
      const opened = !(await d.connected().catch(() => false));
      if (opened) {
        try { await d.connect(); } catch { return false; }
        if (on) return false;
      }
      await give(true);
      return opened;
    },
  };
}
