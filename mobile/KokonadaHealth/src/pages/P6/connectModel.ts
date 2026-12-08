// P6's model (B3 P6 charter §4, spec §2 and §5): the test-build switches, the named waits, the single-flight latch every
// lane action takes, and the connected hold that resolves the connect gate. Pure TypeScript, no React.
//
// Connect mode resolves only on an explicit choice (RA-111): Mood only, or a lane that has reached connected, after the
// hold. A partial grant, a sync failure or a strap lost before its first reading keeps the page, with every choice
// available. A hold whose epoch moved resolves nothing (RA-94).

/**
 * The switches of this TEST build (own:v2-test-build), never a product decision:
 *   · spotifyConnect: the owner can (re)connect Spotify from P6 (owner, 2026-12-08: Spotify stays, the provider is
 *     swappable). The v1 flag SPOTIFY_BETA_CONNECT (src/experience/connect/betaFlags.ts) is untouched and stays false;
 *     this switch lives in P6's slice only. The spec's P6-C A (Spotify connect not built) holds for any build beyond
 *     the owner: turn this off there.
 *   · garminBlock: CA-B3W2-04: in every build beyond the lab with no official Garmin tile from the asset manifest, the
 *     "More readings" section and the Garmin block are absent. No tile exists, so it is off.
 */
export const P6_TEST_BUILD = {
  spotifyConnect: true,
  garminBlock: false,
} as const;

/** The music providers, data-driven (owner, 2026-12-08: the provider is swappable). Names are never translated. */
export const MUSIC_PROVIDERS = [
  { id: 'spotify', name: 'Spotify' },
  { id: 'youtube', name: 'YouTube' },
] as const;
export type MusicProviderId = (typeof MUSIC_PROVIDERS)[number]['id'];

/** P5 §0.7: the confirmation hold, and with a screen reader on. */
export const CONNECTED_HOLD_MS = 1600;
export const CONNECTED_HOLD_SR_MS = 3000;
/** P5 §0.7: ProgressText appears after feedback.progressDelay. */
export const PROGRESS_DELAY_MS = 400;
/** The page's bound on its first status read (≤ 30 s, P5 §0.7 RA-96); at the bound → connect.status.error. */
export const STATUS_READ_BOUND_MS = 15_000;

export function holdMs(screenReader: boolean): number {
  return screenReader ? CONNECTED_HOLD_SR_MS : CONNECTED_HOLD_MS;
}

export type Lane = 'hc' | 'strap' | 'spotify' | 'garmin' | 'disconnect';

export interface SingleFlight {
  /** Runs the work unless the lane is in flight; returns its promise, or false when it started nothing. */
  run(lane: Lane, work: () => Promise<unknown>): Promise<void> | false;
  busy(lane: Lane): boolean;
}

/** Every lane action is single-flight (charter §4): a double Set up makes one request, a double Connect one `ct`. */
export function createSingleFlight(onChange?: () => void): SingleFlight {
  const inFlight = new Set<Lane>();
  return {
    run(lane, work) {
      if (inFlight.has(lane)) return false;
      inFlight.add(lane);
      onChange?.();
      let started: Promise<unknown>;
      try {
        started = work();
      } catch {
        started = Promise.resolve();
      }
      return started.then(
        () => undefined,
        () => undefined,
      ).finally(() => {
        inFlight.delete(lane);
        onChange?.();
      });
    },
    busy: (lane) => inFlight.has(lane),
  };
}

export interface ConnectedHold {
  /** Holds, then resolves once, if the epoch is still the one it started in. A second start while holding is ignored. */
  start(ms: number, resolve: () => void): void;
  holding(): boolean;
  cancel(): void;
}

export function createConnectedHold(epoch: () => number): ConnectedHold {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    start(ms, resolve) {
      if (timer !== null) return;
      const startedIn = epoch();
      timer = setTimeout(() => {
        timer = null;
        if (epoch() === startedIn) resolve();
      }, ms);
    },
    holding: () => timer !== null,
    cancel() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}
