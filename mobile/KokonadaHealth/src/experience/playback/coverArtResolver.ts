// Resolves the LIVE App Remote player-state image URI into a local cover file and pushes
// it onto the now-playing store — DECOUPLED from the queue. The App Remote player state
// is authoritative for what is actually audible, so its imageUri (fetched client-side via
// the native imagesApi, exactly like the web read art off the Playback SDK) is the honest
// source for the Now Playing cover. Title/artist/receipt still come from our queue.
//
// Because the cover and our track come from different sources, every cover is PAIRED with
// the track URI App Remote reported in the same PlayerState (HX-4 M3, Spotify Developer
// Policy II.4: the cover must belong to the item the link-back opens). The screen shows it
// only while that URI is the track on screen, so a song played inside Spotify never lends
// its art to ours.
//
// Two resilience rules are load-bearing:
//   • DEDUPE — the native PlayerState stream fires on every position tick with the SAME
//     (imageUri, trackUri); fetch ONLY when that pair actually CHANGES, never per tick. A new
//     track on the same album re-fetches once (a cheap native cache hit) so the cover is
//     re-paired with it. That latch is the ONLY JS-side cache — there is deliberately no
//     resolved-path Map: native already caches the bitmap to a file keyed by the uri and
//     SELF-HEALS after a cacheDir purge via its own exists()+length check. A JS path cache
//     would go stale on that purge and stick a now-missing file forever (M4).
//   • NEVER BLOCK — resolution is fire-and-forget relative to playback/UI: onImageUri
//     returns immediately, a rejection leaves the cover null (placeholder), and a stale
//     in-flight fetch that lands after the track already changed is discarded.
//   • (C-P3-3, RA-71) BOUNDED RETRY — when the composition passes `retry`, a failed fetch is tried again
//     after an exponential, jittered delay, at most `maxRetries` times; then the status is `failed` and
//     nothing more is scheduled until retry() (the user's Retry). A retry never touches playback: the one
//     pause decision is coverFailureCommand's, and only the Spotify adapter calls it (RA-98).

export interface CoverRetryScheduler {
  schedule(fn: () => void, ms: number): number;
  cancel(handle: number): void;
}

export interface CoverRetryPolicy {
  maxRetries: number;
  baseMs: number;
  scheduler?: CoverRetryScheduler;
  /** [0, 1); each delay is base·2^n scaled by 0.5 + random(), so it stays within ±50% of nominal. */
  random?: () => number;
}

/** (RA-71) none: no art; retrying: a failed fetch will be tried again; failed: the cap was reached. */
export type CoverStatus = 'none' | 'resolved' | 'retrying' | 'failed';

export interface CoverArtResolverDeps {
  // Native bridge: resolve a Spotify image URI to a local file:// path (cached on-device).
  getTrackImage: (imageUri: string) => Promise<string>;
  // Push the resolved cover (or null on absence/failure) onto the now-playing store, with the
  // track URI it belongs to (null when there is no cover).
  setCover: (coverUri: string | null, trackUri: string | null) => void;
  // (C-P3-3) Each status of the current pair, with its track URI and, on failed, the native error code.
  onStatus?: (status: CoverStatus, trackUri: string | null, reason?: string) => void;
  // (C-P3-3, RA-71) Absent: v1 (a failed fetch is not retried).
  retry?: CoverRetryPolicy;
}

interface PlayerStateArt {
  imageUri: string | null;
  trackUri: string | null;
  attempt: number;
  failed: boolean;
  inFlight: boolean;
}

const realScheduler: CoverRetryScheduler = {
  schedule: (fn, ms) => setTimeout(fn, ms) as unknown as number,
  cancel: (h) => clearTimeout(h as unknown as ReturnType<typeof setTimeout>),
};

export class CoverArtResolver {
  // undefined = never seen a value yet (distinct from an explicit null "no art" track). Each
  // PlayerState that changes the pair gets a fresh object: only the latest one may write.
  private last: PlayerStateArt | undefined = undefined;
  private pendingRetry: number | null = null;

  constructor(private readonly deps: CoverArtResolverDeps) {}

  // Called on EVERY native PlayerState tick with the current track's image URI and track URI.
  onImageUri(imageUri: string | null, trackUri: string | null): void {
    const prev = this.last;
    if (prev && prev.imageUri === imageUri && prev.trackUri === trackUri) return; // same state — skip
    this.cancelRetry(); // a retry belongs to the pair it was scheduled for (a track change mid-retry)
    const current: PlayerStateArt = { imageUri, trackUri, attempt: 0, failed: false, inFlight: false };
    this.last = current;
    if (!imageUri) { this.deps.setCover(null, null); this.deps.onStatus?.('none', null); return; } // no art
    this.fetch(current);
  }

  // (RA-98) The user's Retry after the cap: re-run the resolver for the same pair, once. Never resumes.
  retry(): void {
    const current = this.last;
    if (!current || !current.failed || current.inFlight || !current.imageUri) return;
    current.failed = false;
    current.attempt = 0;
    this.fetch(current);
  }

  // Resolve OFF the playback path (native cache-hits the file when it already exists).
  // Guard against a stale resolution (the state changed again before this fetch returned)
  // so an old cover never flashes over the new, nor pairs with a track it no longer matches.
  private fetch(current: PlayerStateArt): void {
    const { imageUri, trackUri } = current;
    if (!imageUri) return;
    current.inFlight = true;
    this.deps.getTrackImage(imageUri)
      .then((file) => {
        current.inFlight = false;
        if (this.last !== current) return;
        this.deps.setCover(file, trackUri);
        this.deps.onStatus?.('resolved', trackUri);
      })
      .catch((err: unknown) => {
        current.inFlight = false;
        if (this.last !== current) return;
        this.deps.setCover(null, null);
        const policy = this.deps.retry;
        if (!policy) return; // v1: no retry, no status
        if (current.attempt < policy.maxRetries) {
          const n = current.attempt;
          current.attempt += 1;
          const jitter = 0.5 + Math.min(Math.max((policy.random ?? Math.random)(), 0), 0.999999);
          const ms = Math.round(policy.baseMs * 2 ** n * jitter);
          this.deps.onStatus?.('retrying', trackUri);
          this.pendingRetry = (policy.scheduler ?? realScheduler).schedule(() => {
            this.pendingRetry = null;
            if (this.last === current) this.fetch(current);
          }, ms);
          return;
        }
        current.failed = true;
        const code = (err as { code?: unknown } | null)?.code;
        this.deps.onStatus?.('failed', trackUri, typeof code === 'string' && code ? code : 'fetchFailed');
      });
  }

  private cancelRetry(): void {
    if (this.pendingRetry === null) return;
    (this.deps.retry?.scheduler ?? realScheduler).cancel(this.pendingRetry);
    this.pendingRetry = null;
  }

  // Drop the dedupe latch (wired from the remoteDisconnected path) so a reconnect re-fetches
  // the current cover instead of being deduped into staleness.
  // (audit RA-2) The pending retry is gone, so the status may not keep claiming one: it returns to none.
  reset(): void {
    this.cancelRetry();
    this.last = undefined;
    this.deps.onStatus?.('none', null);
  }
}

// (C-P3-3, RA-98; fork P3-G A) The one pause decision after a cover failure, for the Spotify adapter alone.
// Pause only when the failure is for the URI now playing, that URI is in Kokonada's queue, it is playing, and
// no pause was sent for this failure. Never a foreign track, never the next track after an auto-advance, and
// never twice from the strip and P3.
export interface CoverFailureInput {
  failedFor: string | null;
  nowPlayingUri: string | null;
  isPlaying: boolean;
  inQueue: (uri: string) => boolean;
  alreadyPausedFor: string | null;
}

export function coverFailureCommand(i: CoverFailureInput): { kind: 'pause'; uri: string } | null {
  const uri = i.failedFor;
  if (!uri || uri !== i.nowPlayingUri) return null;
  if (!i.isPlaying || !i.inQueue(uri) || i.alreadyPausedFor === uri) return null;
  return { kind: 'pause', uri };
}
