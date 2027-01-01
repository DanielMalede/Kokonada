// MB-597: is Spotify playing on another device? App Remote does not say, so it is concluded from two facts together: this
// phone, which was heard while this set played, has had no active media player for ELSEWHERE_QUIET_MS; and Spotify's own
// clock for the song runs on meanwhile (two reads ELSEWHERE_READ_MS apart). A song that stalls is silent too, but its clock
// stands. A phone never heard in the set proves nothing (Spotify's player may be one Android does not list for us).
import type { RemoteState } from './spotifyPlayer';

export const ELSEWHERE_QUIET_MS = 5_000;
export const ELSEWHERE_READ_MS = 3_000;
/** How far the song's clock has to move between the two reads. */
const RUNS_MS = ELSEWHERE_READ_MS / 2;
/** Tries in one silence that prove nothing before the asking stops. */
const TRIES = 3;

export type SoundPlace = {
  /** The phone's sound: the state at the start of the watch, then each change. */
  sound(on: boolean): void;
  /** The player's state may have changed. */
  changed(): void;
  /** The set is over: nothing is known any more. */
  reset(): void;
};

export function soundPlace(d: { playing(): boolean; read(): Promise<RemoteState | null>; tell(elsewhere: boolean): void }): SoundPlace {
  let quiet: boolean | null = null;
  let heard = false;
  let told = false;
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** Moves whenever what a check began from is no longer so. */
  let round = 0;
  let checking = false;

  const cancel = () => { round += 1; checking = false; if (timer) { clearTimeout(timer); timer = null; } };
  const here = () => { cancel(); tries = 0; if (told) { told = false; d.tell(false); } };
  const wait = (ms: number, then: () => void) => { timer = setTimeout(() => { timer = null; then(); }, ms); };
  const runs = (a: RemoteState | null, b: RemoteState | null) =>
    !!a && !!b && !!a.trackUri && a.trackUri === b.trackUri && !a.isPaused && !b.isPaused
    && typeof a.positionMs === 'number' && typeof b.positionMs === 'number' && b.positionMs - a.positionMs >= RUNS_MS;

  const check = async () => {
    const mine = round;
    const first = await d.read();
    if (mine !== round) return;
    wait(ELSEWHERE_READ_MS, () => {
      void d.read().then((second) => {
        if (mine !== round) return;
        checking = false;
        tries += 1;
        if (runs(first, second)) { told = true; d.tell(true); } else arm();
      });
    });
  };
  const arm = () => {
    if (checking || told || !heard || quiet !== true || tries >= TRIES || !d.playing()) return;
    checking = true;
    wait(ELSEWHERE_QUIET_MS, () => { void check(); });
  };

  return {
    sound(on) {
      quiet = !on;
      if (on) { if (d.playing()) heard = true; here(); } else arm();
    },
    changed() {
      if (!d.playing()) { if (checking) cancel(); return; }
      if (quiet === false) heard = true; else arm();
    },
    reset() { here(); quiet = null; heard = false; },
  };
}
