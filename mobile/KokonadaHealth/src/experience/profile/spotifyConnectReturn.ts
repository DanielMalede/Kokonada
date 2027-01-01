// OPS-681: reads the deep link the backend's Spotify OAuth callback sends the native app back to
// (integrationsController spotifyCallback): kokonada://integrations?music=spotify on success, or
// ?error=<code> on failure — spotify_failed, spotify_state, or spotify_<Spotify's OAuth error>,
// where spotify_access_denied is the user pressing Cancel on Spotify's page. Pure: it never throws
// and the outcome carries a closed set of kinds only, so no part of the URL can reach UI copy.

export type SpotifyFailureReason = 'spotify_failed' | 'spotify_state' | 'not_listed' | 'other';
export type SpotifyConnectReturn =
  | { kind: 'none' }
  | { kind: 'success' }
  | { kind: 'cancelled' }
  | { kind: 'failed'; reason: SpotifyFailureReason };

const NONE: SpotifyConnectReturn = { kind: 'none' };
// The manifest's intent-filter: scheme kokonada, host integrations (an optional trailing slash).
const RETURN_RE = /^kokonada:\/\/integrations\/?(?:\?([^#]*))?(?:#.*)?$/i;
// Any spotify_<something> is a Spotify return; its tail is matched against known codes, never shown.
const SPOTIFY_ERROR_RE = /^spotify_./i;

function readParam(query: string, name: string): string | null {
  for (const pair of query.split('&')) {
    const eq = pair.indexOf('=');
    const key = eq < 0 ? pair : pair.slice(0, eq);
    if (key !== name) continue;
    try {
      return decodeURIComponent((eq < 0 ? '' : pair.slice(eq + 1)).replace(/\+/g, ' '));
    } catch {
      return null; // a malformed encoding is no signal
    }
  }
  return null;
}

export function parseSpotifyConnectReturn(url: string | null | undefined): SpotifyConnectReturn {
  if (typeof url !== 'string') return NONE;
  const m = RETURN_RE.exec(url.trim());
  if (!m) return NONE;
  const query = m[1] ?? '';

  const error = readParam(query, 'error');
  if (error && SPOTIFY_ERROR_RE.test(error)) {
    const code = error.toLowerCase();
    if (code === 'spotify_access_denied') return { kind: 'cancelled' };
    if (code === 'spotify_failed' || code === 'spotify_state') return { kind: 'failed', reason: code };
    if (code === 'spotify_not_listed') return { kind: 'failed', reason: 'not_listed' }; // MB-809: a development-mode app, an account not on its list
    return { kind: 'failed', reason: 'other' };
  }
  if (readParam(query, 'music') === 'spotify') return { kind: 'success' };
  return NONE;
}

// Android keeps answering getInitialURL() with the launch intent for the whole process, so a
// remount of the screen would read the same cold-start return again. Each spotify return URL
// handed in here is acted on once per process; a URL that is not ours consumes nothing.
const takenInitialUrls = new Set<string>();

export function takeInitialSpotifyReturn(url: string | null | undefined): SpotifyConnectReturn {
  const outcome = parseSpotifyConnectReturn(url);
  if (outcome.kind === 'none' || typeof url !== 'string') return NONE;
  if (takenInitialUrls.has(url)) return NONE;
  takenInitialUrls.add(url);
  return outcome;
}
