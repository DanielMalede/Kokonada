import { parseSpotifyConnectReturn, takeInitialSpotifyReturn } from '../spotifyConnectReturn';

// OPS-681: the backend's Spotify OAuth callback (integrationsController spotifyCallback) sends the
// native app back to kokonada://integrations?music=spotify on success, or ?error=<code> on failure,
// where <code> is spotify_failed, spotify_state, or spotify_<Spotify's own OAuth error> (the user
// pressing Cancel on Spotify's page is spotify_access_denied). These are the exact strings it emits.

describe('parseSpotifyConnectReturn', () => {
  it('music=spotify is a success', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?music=spotify')).toEqual({ kind: 'success' });
  });

  it('error=spotify_access_denied (the user cancelled on Spotify) is cancelled', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_access_denied')).toEqual({ kind: 'cancelled' });
  });

  it('error=spotify_failed (e.g. Spotify refused the account at getProfile) is a failure of kind spotify_failed', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_failed')).toEqual({ kind: 'failed', reason: 'spotify_failed' });
  });

  // MB-809: the backend's own closed code for "this Spotify account is not on the app's tester list" (development mode).
  it('error=spotify_not_listed is a failure of kind not_listed, not "other"', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_not_listed')).toEqual({ kind: 'failed', reason: 'not_listed' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=SPOTIFY_NOT_LISTED')).toEqual({ kind: 'failed', reason: 'not_listed' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_not_listed_x')).toEqual({ kind: 'failed', reason: 'other' });
  });

  it('error=spotify_state (the signed state did not verify or was replayed) is a failure of kind spotify_state', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_state')).toEqual({ kind: 'failed', reason: 'spotify_state' });
  });

  it('any other spotify_* OAuth error is a failure of kind other', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_invalid_scope')).toEqual({ kind: 'failed', reason: 'other' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_server_error')).toEqual({ kind: 'failed', reason: 'other' });
  });

  it('a YouTube return is not ours', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=youtube_failed')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?music=youtube')).toEqual({ kind: 'none' });
  });

  it('another scheme or another host is not ours, even with a spotify signal', () => {
    expect(parseSpotifyConnectReturn('https://integrations?error=spotify_failed')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('https://kokonada.app/integrations?error=spotify_failed')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('kokonada://player?error=spotify_failed')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('kokonada://integrationsx?error=spotify_failed')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('otherkokonada://integrations?error=spotify_failed')).toEqual({ kind: 'none' });
  });

  it('a kokonada://integrations URL with no spotify signal is not ours', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?foo=bar')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify')).toEqual({ kind: 'none' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?music=')).toEqual({ kind: 'none' });
  });

  it('garbage, empty and non-string input is not ours and never throws', () => {
    for (const bad of ['', '   ', 'not a url', '://', 'kokonada:', 'kokonada://', '%E0%A4%A', null, undefined, 42, {}] as unknown[]) {
      expect(parseSpotifyConnectReturn(bad as string)).toEqual({ kind: 'none' });
    }
  });

  it('a malformed percent-encoding in the signal is not ours, and never throws', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_%E0%A4%A')).toEqual({ kind: 'none' });
  });

  it('a malformed unrelated param does not hide a valid signal', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?x=%E0%A4%A&error=spotify_failed')).toEqual({ kind: 'failed', reason: 'spotify_failed' });
  });

  it('reads the signal among extra params, in any order, and ignores a fragment', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?a=1&error=spotify_failed&b=2')).toEqual({ kind: 'failed', reason: 'spotify_failed' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?utm=x&music=spotify')).toEqual({ kind: 'success' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?music=spotify#_')).toEqual({ kind: 'success' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_access_denied#frag')).toEqual({ kind: 'cancelled' });
  });

  it('decodes encoded values (the backend encodeURIComponent()s the code)', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify%5Ffailed')).toEqual({ kind: 'failed', reason: 'spotify_failed' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?error=spotify_access%5Fdenied')).toEqual({ kind: 'cancelled' });
    expect(parseSpotifyConnectReturn('kokonada://integrations?music=%73potify')).toEqual({ kind: 'success' });
  });

  it('an error wins over a success signal in the same URL', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations?music=spotify&error=spotify_failed')).toEqual({ kind: 'failed', reason: 'spotify_failed' });
  });

  it('accepts a trailing slash on the host and an upper-case scheme or host', () => {
    expect(parseSpotifyConnectReturn('kokonada://integrations/?error=spotify_failed')).toEqual({ kind: 'failed', reason: 'spotify_failed' });
    expect(parseSpotifyConnectReturn('KOKONADA://Integrations?music=spotify')).toEqual({ kind: 'success' });
  });

  it('never carries the raw query into the outcome', () => {
    const out = parseSpotifyConnectReturn('kokonada://integrations?error=spotify_%3Cscript%3Ealert(1)%3C%2Fscript%3E');
    expect(out).toEqual({ kind: 'failed', reason: 'other' });
    expect(JSON.stringify(out)).not.toContain('script');
  });
});

describe('takeInitialSpotifyReturn', () => {
  it('returns the outcome of a spotify return the first time, and none for the same URL after (no second alert on a remount)', () => {
    const url = 'kokonada://integrations?error=spotify_failed&n=latch-1';
    expect(takeInitialSpotifyReturn(url)).toEqual({ kind: 'failed', reason: 'spotify_failed' });
    expect(takeInitialSpotifyReturn(url)).toEqual({ kind: 'none' });
    expect(takeInitialSpotifyReturn(url)).toEqual({ kind: 'none' });
  });

  it('a URL that is not ours is none and does not consume anything', () => {
    expect(takeInitialSpotifyReturn('kokonada://integrations?error=youtube_failed&n=latch-2')).toEqual({ kind: 'none' });
    expect(takeInitialSpotifyReturn(null)).toEqual({ kind: 'none' });
    expect(takeInitialSpotifyReturn(undefined)).toEqual({ kind: 'none' });
  });

  it('a different spotify return URL is handled on its own', () => {
    expect(takeInitialSpotifyReturn('kokonada://integrations?music=spotify&n=latch-3')).toEqual({ kind: 'success' });
    expect(takeInitialSpotifyReturn('kokonada://integrations?music=spotify&n=latch-4')).toEqual({ kind: 'success' });
    expect(takeInitialSpotifyReturn('kokonada://integrations?music=spotify&n=latch-3')).toEqual({ kind: 'none' });
  });
});
