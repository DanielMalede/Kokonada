import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

// CI-starvation headroom (issue #84). The first create(<ProfileScreen/>) in this file pays the
// one-time cold-require cost of the whole ProfileScreen module tree inside the jest worker. On
// resource-constrained CI runners (≈4 cores, many suites per worker) that first async-render
// act() flush occasionally exceeds jest's 5000 ms default; a timed-out act() then leaves
// react-test-renderer unable to commit, cascading the remaining tests to empty-render failures
// (reproduced exactly with --testTimeout=1). There is NO product race — the screen shows a '—'
// placeholder until loadProfile() resolves (correct async load). PR #97 fixed flush *ordering*;
// this gives the tail adequate wall-clock so starvation can't trip the default ceiling.
jest.setTimeout(20000);

jest.mock('../profileServices', () => ({
  profileController: {
    loadProfile: jest.fn(),
    logout: jest.fn().mockResolvedValue(undefined),
    deleteAccount: jest.fn().mockResolvedValue({ ok: true, data: {} }),
    disconnectYouTube: jest.fn().mockResolvedValue({ ok: true, data: { message: 'YouTube disconnected' } }),
    disconnectSpotify: jest.fn().mockResolvedValue({ ok: true, data: { message: 'Spotify disconnected' } }),
    getSpotifyConnectToken: jest.fn(),
  },
}));

// WS-5 (Art.9 consent) native + network seams. The real consentStore/ConsentSheet run against
// these fakes so the ProfileScreen gate wiring is tested against real component behaviour.
// Faithful to the REAL consentApi exports (audit correction): CONSENT_DATA_CATEGORIES is the
// UNION across every wearable lane (HC + Garmin), and HEALTH_CONNECT_DATA_CATEGORIES is the
// on-device read set the Vault panel mirrors. The old mock listed an invented/stale set
// (spo2/respiratory/background_access as if they were the HC set) — corrected here to source truth.
jest.mock('../../../health/consentApi', () => ({
  fetchConsentStatus: jest.fn(),
  grantConsent: jest.fn(),
  withdrawConsent: jest.fn(),
  CONSENT_PURPOSE: 'health_biometric_processing',
  HEALTH_CONNECT_DATA_CATEGORIES: ['heart_rate', 'hrv', 'sleep', 'resting_heart_rate', 'historical_access_182d'],
  CONSENT_DATA_CATEGORIES: ['heart_rate', 'hrv', 'sleep', 'resting_heart_rate', 'historical_access_182d', 'spo2', 'respiratory_rate', 'body_battery'],
}));
jest.mock('../../../health/healthConnect', () => ({
  requestHealthPermissions: jest.fn(),
  openHealthConnectSettings: jest.fn(),
  openHealthConnectInStore: jest.fn(),
  checkAvailability: jest.fn(),
}));
jest.mock('../../../health/healthSync', () => ({ syncMedicalProfile: jest.fn() }));

// Beta-tester flag seam for the Spotify FIRST-connect surface (ADR-0011 / ToS 5-user cap). A
// mutable getter lets one test file exercise both the committed-OFF public build and a tester
// build with it flipped ON. Reset to false (the committed default) in beforeEach so every other
// test sees the honest public behaviour. Its committed value is separately tripwired in
// connect/__tests__/betaFlags.test.ts.
let mockSpotifyBetaConnect = false;
jest.mock('../../connect/betaFlags', () => ({
  get SPOTIFY_BETA_CONNECT() { return mockSpotifyBetaConnect; },
}));

// useFocusEffect needs a navigation context; mock it to run the effect on mount and expose the
// callback so a test can simulate returning to the tab (re-focus → re-fetch profile/consent/watch).
let mockFocusCb: null | (() => void) = null;
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = require('react');
    mockFocusCb = cb;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { cb(); }, []); // run once on mount, mimicking a first focus
  },
}));
// The §10 live-HR credential seam — mocked so LiveHeartRateCard's mount hydrate never touches the
// network. The card is proven end-to-end in its own suite; here it just stays quiet.
jest.mock('../../../health/watchPairingClient', () => ({
  fetchWatchStatus: jest.fn().mockResolvedValue({ ok: true, data: { connected: false, lastSeenAt: null } }),
  revokeWatchPairing: jest.fn().mockResolvedValue({ ok: true, data: { message: 'ok' } }),
}));
// H2: the health-lane triggers this screen fires (a new link, a withdrawal, a live-HR Disconnect).
// Recorders only — the lane's own behaviour is proven against stateful fakes in
// health/__tests__/healthLane*.test.ts; this suite pins WHEN the screen fires each one.
jest.mock('../../../health/healthLaneServices', () => ({
  onWearableLinked: jest.fn(async () => true),
  onConsentWithdrawn: jest.fn(async () => {}),
  onLiveHrDisconnected: jest.fn(async () => {}),
}));

import { Linking, Alert, AccessibilityInfo, Image, Modal, ScrollView } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SystemInsetsRoot } from '../../../app/SystemInsetsRoot';
import { ProfileScreen } from '../ProfileScreen';
import { profileController } from '../profileServices';
import { playerStatusStore } from '../../player/playerStatusStore';
import { warmStore } from '../../../state/store';
import { fetchConsentStatus, grantConsent, withdrawConsent } from '../../../health/consentApi';
import { requestHealthPermissions, checkAvailability } from '../../../health/healthConnect';
import { syncMedicalProfile } from '../../../health/healthSync';
import { fetchWatchStatus, revokeWatchPairing } from '../../../health/watchPairingClient';
import { onWearableLinked, onConsentWithdrawn, onLiveHrDisconnected } from '../../../health/healthLaneServices';
import { colors, space } from '../../../design/tokens';

const loadProfile = profileController.loadProfile as jest.Mock;
const logout = profileController.logout as jest.Mock;
const deleteAccount = profileController.deleteAccount as jest.Mock;
const disconnectYouTube = profileController.disconnectYouTube as jest.Mock;

const flattenStyle = (node: any): Record<string, any> => {
  const st = node?.props?.style;
  return Array.isArray(st) ? Object.assign({}, ...st.flat(Infinity).filter(Boolean)) : (st ?? {});
};
const firstText = (node: any) => node.findAll((n: any) => typeof n.type === 'string' && n.type === 'Text')[0];

function texts(node: any, acc: string[] = []): string[] {
  if (node == null) return acc;
  if (typeof node === 'string') { acc.push(node); return acc; }
  if (Array.isArray(node)) { node.forEach((n) => texts(n, acc)); return acc; }
  if (node.children) texts(node.children, acc);
  return acc;
}

// The screen reads safe-area insets (parity with §4/§5); provide zero-inset metrics like the
// ConnectServices suite so a headless render never needs the app shell's real provider.
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

// RA-14: every tree is tracked and unmounted after its case, and one warm-up render runs before the first case, so a slow
// first render cannot leave a mounted tree behind to fail the rest. No assertion is touched.
const live: ReactTestRenderer.ReactTestRenderer[] = [];
let warmed = false;

async function render(metrics: typeof METRICS = METRICS) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}><SystemInsetsRoot><ProfileScreen /></SystemInsetsRoot></SafeAreaProvider>,
    );
  });
  // Flush the mount effect's async loadProfile().then(setSnap) chain deterministically.
  // A single act() around create() does NOT reliably drain a resolved-promise → setSnap →
  // re-render chain, which intermittently failed the auth-critical "identity from /me"
  // assertion in CI (issue #84). A setImmediate macrotask boundary empties the ENTIRE
  // microtask queue first (the resolved promise, its .then, and React's scheduled update),
  // and the surrounding act() commits the result — deterministic across Node/scheduler timing.
  await ReactTestRenderer.act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
  live.push(tree);
  return tree;
}

const flush = async () => { await ReactTestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); }); };
const status = (over: Record<string, unknown> = {}) => ({ ok: true, data: { granted: false, currentVersion: 1, staleVersion: false, ...over } });

beforeEach(async () => {
  jest.clearAllMocks();
  mockSpotifyBetaConnect = false; // committed public default: Spotify first-connect is hidden
  loadProfile.mockResolvedValue({
    me: { id: 'u1', displayName: 'Dan Malede', email: 'd@x.io', wearableProvider: null },
    integrations: { spotifyConnected: false },
  });
  (fetchConsentStatus as jest.Mock).mockResolvedValue(status());
  (grantConsent as jest.Mock).mockResolvedValue(status({ granted: true }));
  (withdrawConsent as jest.Mock).mockResolvedValue(status({ granted: false }));
  (checkAvailability as jest.Mock).mockResolvedValue('available');
  (requestHealthPermissions as jest.Mock).mockResolvedValue([]);
  (syncMedicalProfile as jest.Mock).mockResolvedValue({ synced: false, reason: 'no-data' });
  (fetchWatchStatus as jest.Mock).mockResolvedValue({ ok: true, data: { connected: false, lastSeenAt: null } });
  (revokeWatchPairing as jest.Mock).mockResolvedValue({ ok: true, data: { message: 'ok' } });
  (onConsentWithdrawn as jest.Mock).mockImplementation(async () => {});
  if (!warmed) {
    warmed = true;
    const t = await render();
    await ReactTestRenderer.act(async () => { t.unmount(); });
    live.length = 0;
    jest.clearAllMocks();
  }
}, 60000);
afterEach(async () => {
  for (const t of live.splice(0)) await ReactTestRenderer.act(async () => { try { t.unmount(); } catch { /* already unmounted by its case */ } });
});

describe('ProfileScreen', () => {
  it('renders the identity from /me', async () => {
    const tree = await render();
    const all = texts(tree.toJSON()).join(' ');
    expect(all).toContain('Dan Malede');
    expect(all).toContain('d@x.io');
    expect(all).toContain('Log out');
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('reflects a live Spotify connection from the player status store', async () => {
    await ReactTestRenderer.act(async () => { playerStatusStore.getState().set('connected'); });
    const tree = await render();
    const all = texts(tree.toJSON()).join(' ');
    expect(all).toContain('Connected');
    await ReactTestRenderer.act(async () => { tree.unmount(); });
    await ReactTestRenderer.act(async () => { playerStatusStore.getState().set('disconnected'); });
  });

  it('unsubscribes from every store on unmount (parity)', async () => {
    let subs = 0; let unsubs = 0;
    const realPlayer = playerStatusStore.subscribe.bind(playerStatusStore);
    const realWarm = warmStore.subscribe.bind(warmStore);
    const p = jest.spyOn(playerStatusStore, 'subscribe').mockImplementation((cb: any) => { subs++; const u = realPlayer(cb); return () => { unsubs++; u(); }; });
    const w = jest.spyOn(warmStore, 'subscribe').mockImplementation((cb: any) => { subs++; const u = realWarm(cb); return () => { unsubs++; u(); }; });
    const tree = await render();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
    p.mockRestore(); w.mockRestore();
    expect(subs).toBeGreaterThan(0);
    expect(unsubs).toBe(subs);
  });

  const byLabel = (tree: ReactTestRenderer.ReactTestRenderer, label: string) =>
    tree.root.findAll((n) => n.props.accessibilityLabel === label)[0];
  // Integration action buttons are selected by a stable testID; their accessibilityLabel is a human
  // phrase that folds in the status word (so screen readers announce "Connected" on these rows).
  const byTestId = (tree: ReactTestRenderer.ReactTestRenderer, id: string) =>
    tree.root.findAll((n) => n.props.testID === id)[0];

  it('the delete flow requires a confirmation step before calling the server', async () => {
    const tree = await render();
    expect(deleteAccount).not.toHaveBeenCalled();
    // First press only opens the confirm panel — no server call yet.
    await ReactTestRenderer.act(async () => { byLabel(tree, 'delete-account').props.onPress(); });
    expect(deleteAccount).not.toHaveBeenCalled();
    // The explicit confirmation is what actually calls the server.
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'delete-confirm').props.onPress(); });
    expect(deleteAccount).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('shows a YouTube Disconnect button when connected and routes it through the controller', async () => {
    loadProfile.mockResolvedValue({
      me: { id: 'u1', displayName: 'Dan', email: 'd@x.io', wearableProvider: null },
      integrations: { spotifyConnected: true, youtubeConnected: true },
    });
    const tree = await render();
    // RETIRED under DEC-091 (HX-3): this asserted the "YouTube Music" label. The row is "YouTube".
    const shown = texts(tree.toJSON()).join(' ');
    expect(shown).toContain('YouTube');
    expect(shown).not.toContain('YouTube Music');
    await ReactTestRenderer.act(async () => { await byTestId(tree, 'disconnect-youtube').props.onPress(); });
    expect(disconnectYouTube).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // ── HX-3 (compliance verdicts §3, items 1–3): a LINKED YouTube row ─────────────────────────────
  // Unreachable under DEC-122's seal (no link can be made, production holds none); kept only so a
  // stray link could still be removed. Its reason line says Kokonada doesn't use it, the busy label
  // is "Disconnecting…", and the alerts are the cleared pairs. The "link already gone" alert is
  // withdrawn: a failure shows the failure pair and nothing else.
  const youtubeLinked = {
    me: { id: 'u1', displayName: 'Dan', email: 'd@x.io', wearableProvider: null },
    integrations: { spotifyConnected: false, youtubeConnected: true },
  };
  // Renders a YouTube-linked Profile with Alert spied, and ALWAYS restores the spy and unmounts, so
  // a failing assertion cannot leak a tree (or a pending disconnect) into the next test. A test
  // queues its disconnectYouTube result immediately before pressing: clearAllMocks does not drop an
  // unconsumed once-implementation, and a stranded one would be the next test's answer.
  const withYoutubeLinked = async (body: (tree: ReactTestRenderer.ReactTestRenderer, alertSpy: jest.SpyInstance) => Promise<void>) => {
    loadProfile.mockResolvedValue(youtubeLinked);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    try { await body(tree, alertSpy); } finally {
      alertSpy.mockRestore();
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    }
  };
  const pressDisconnectYouTube = async (tree: ReactTestRenderer.ReactTestRenderer, res: unknown) => {
    disconnectYouTube.mockResolvedValueOnce(res);
    await ReactTestRenderer.act(async () => { await byTestId(tree, 'disconnect-youtube').props.onPress(); });
    await flush();
  };

  it('HX-3: a linked YouTube row reads "Kokonada doesn\'t use it in this version." and shows "Disconnecting…" while busy', async () => {
    await withYoutubeLinked(async (tree) => {
      const shown = texts(tree.toJSON()).join(' ');
      expect(shown).toContain("Kokonada doesn't use it in this version.");
      expect(shown).not.toContain('plays it natively');
      expect(shown).not.toContain('YouTube Music');

      let release: (() => void) | null = null;
      disconnectYouTube.mockImplementationOnce(() => new Promise((r) => { release = () => r({ ok: true, data: { message: 'YouTube disconnected' } }); }));
      try {
        await ReactTestRenderer.act(async () => { byTestId(tree, 'disconnect-youtube').props.onPress(); });
        const busy = texts(tree.toJSON()).join(' ');
        expect(busy).toContain('Disconnecting…');
        expect(busy).not.toContain('Rebuilding');
        expect(byTestId(tree, 'disconnect-youtube').props.accessibilityState).toEqual({ disabled: true });
      } finally {
        await ReactTestRenderer.act(async () => { release?.(); });
        await flush();
      }
    });
  });

  it('HX-3: a successful YouTube disconnect shows exactly the cleared pair — no track count, no rebuilt library', async () => {
    await withYoutubeLinked(async (tree, alertSpy) => {
      // A server deployed before the seal answers with a library count (mobile and backend ship
      // separately); the alert must never read it. The sealed answer is { message } (DEC-124).
      await pressDisconnectYouTube(tree, { ok: true, data: { rebuilt: true, provider: 'spotify', library: 240 } });
      expect(alertSpy.mock.calls).toEqual([['YouTube disconnected', 'Kokonada no longer uses your YouTube account.']]);
    });
  });

  it.each([
    ['a network failure', { ok: false, error: 'network error' }],
    ['a server error', { ok: false, status: 500, error: 'request failed (500)' }],
    ['the sealed server keeping a link (409 youtube_link_present)', { ok: false, status: 409, error: 'request failed (409)' }],
  ])('HX-3: %s shows the failure pair and nothing else, and Disconnect stays', async (_case, res) => {
    await withYoutubeLinked(async (tree, alertSpy) => {
      await pressDisconnectYouTube(tree, res);
      expect(alertSpy.mock.calls).toEqual([['Could not disconnect YouTube', 'Please try again in a moment.']]);
      expect(byTestId(tree, 'disconnect-youtube')).toBeTruthy();
    });
  });

  // HX-3 (compliance MUST NOT; designer §1.3): no YouTube logo or icon on Profile either — neither
  // the deferred row nor a linked one renders an <Image>. The avatar IS an <Image>, so the screen
  // count proves the detector sees one; the YouTube rows still count zero.
  it('HX-3: neither YouTube row renders an <Image> (the avatar proves the detector works)', async () => {
    const images = (node: ReactTestRenderer.ReactTestInstance) =>
      node.findAllByType(Image).length + node.findAll((n) => (n.type as unknown) === 'Image').length;
    const rowTexts = (node: ReactTestRenderer.ReactTestInstance) =>
      node.findAll((n) => (n.type as unknown) === 'Text').map((n) => texts(n.props.children).join(''));
    const me = { id: 'u1', displayName: 'Dan', email: 'd@x.io', wearableProvider: null, avatarUrl: 'https://example.invalid/a.png' };

    loadProfile.mockResolvedValue({ me, integrations: { spotifyConnected: false } });
    const deferred = await render();
    try {
      expect(images(deferred.root)).toBe(2); // the avatar: its composite and its host node
      const label = "YouTube. Not yet available. Connecting YouTube isn't available in Kokonada yet.";
      const row = deferred.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === label)[0];
      expect(rowTexts(row)).toContain('YouTube');
      expect(images(row)).toBe(0);
    } finally { await ReactTestRenderer.act(async () => { deferred.unmount(); }); }

    loadProfile.mockResolvedValue({ me, integrations: { spotifyConnected: false, youtubeConnected: true } });
    const linked = await render();
    try {
      expect(images(linked.root)).toBe(2);
      // The linked row: the innermost host View holding both the YouTube name and its Disconnect.
      const holders = linked.root.findAll((n) => (n.type as unknown) === 'View'
        && n.findAll((m) => m.props.testID === 'disconnect-youtube').length > 0
        && rowTexts(n).includes('YouTube'));
      const row = holders[holders.length - 1];
      expect(rowTexts(row)).toEqual(expect.arrayContaining(['YouTube', "Kokonada doesn't use it in this version.", 'Disconnect']));
      expect(rowTexts(row)).not.toContain('Spotify');
      expect(images(row)).toBe(0);
    } finally { await ReactTestRenderer.act(async () => { linked.unmount(); }); }
  });

  // HX-3: the title always claimed the row still renders; now it is checked. DEC-122 keeps the row
  // visible as deferred (DEC-043) until a later hide before iOS — that hide reverses THIS test.
  it('hides the YouTube Disconnect action when YouTube is not connected (the row still renders)', async () => {
    const tree = await render(); // beforeEach integrations has no youtubeConnected
    expect(tree.root.findAll((n) => n.props.testID === 'disconnect-youtube')).toHaveLength(0);
    const label = "YouTube. Not yet available. Connecting YouTube isn't available in Kokonada yet.";
    const row = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === label);
    expect(row).toHaveLength(1);
    expect(row[0].props.accessible).toBe(true);
    expect(row[0].props.accessibilityState).toEqual({ disabled: true });
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('logout routes through the controller', async () => {
    const tree = await render();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'log-out').props.onPress(); });
    expect(logout).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('honors the Spotify halt: a NOT-connected user sees NO Connect pill — only the honest "Unavailable" status (§4 registry, D1)', async () => {
    // D1/reconciliation: ProfileScreen used to offer a dead Spotify "Connect" pill that contradicted
    // the §4 registry (Spotify is HALTED — external cap, no known fix). The redesign retires that
    // dead OAuth entirely for a not-connected user; there is no connect-spotify affordance to strand
    // them on. (Reconnect stays reachable for an ALREADY-connected account — see the next test.)
    await ReactTestRenderer.act(async () => { playerStatusStore.getState().set('disconnected'); });
    const tree = await render(); // beforeEach: integrations spotifyConnected:false
    expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'connect-spotify')).toHaveLength(0);
    expect(texts(tree.toJSON()).join(' ')).toContain('Unavailable');
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('reconnect-spotify is offered WHEN already connected and re-launches the same OAuth flow (scope migration)', async () => {
    // A stored token keeps the badge "Connected", but a new scope (playlist-modify-private)
    // only lands on a fresh grant. Without a Reconnect control the user is stranded — the
    // "Connect" button only shows when disconnected. So a Reconnect must always be reachable.
    loadProfile.mockResolvedValue({
      me: { id: 'u1', displayName: 'Dan', email: 'd@x.io', wearableProvider: null },
      integrations: { spotifyConnected: true },
    });
    (profileController.getSpotifyConnectToken as jest.Mock).mockResolvedValue('ct-token');
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);

    const tree = await render();
    const btn = byTestId(tree, 'reconnect-spotify');
    expect(btn).toBeTruthy();
    expect(btn.props.accessibilityLabel).toContain('Connected'); // status folded into the button's a11y label
    await ReactTestRenderer.act(async () => { await btn.props.onPress(); });

    expect(openURL).toHaveBeenCalledTimes(1);
    const url = openURL.mock.calls[0][0];
    expect(url).toContain('/api/integrations/spotify/connect?ct=');
    expect(url).toContain('returnTo=app'); // same deep-link-back flow as first connect

    openURL.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // ── Spotify beta-connect flag (ADR-0011 / ToS 5-user cap) ────────────────────────────────
  // The FIRST-connect surface is gated behind SPOTIFY_BETA_CONNECT (committed OFF). Off ⇒ the app
  // behaves as if Spotify connect does not exist; a tester build may flip it ON to link an account
  // via the SAME proven OAuth flow the Reconnect action already uses.

  it('flag OFF + not connected: NO Connect action is reachable and the connect flow is never invoked', async () => {
    mockSpotifyBetaConnect = false; // committed public default (redundant with beforeEach, pinned for intent)
    (profileController.getSpotifyConnectToken as jest.Mock).mockResolvedValue('ct-token');
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
    const tree = await render(); // beforeEach: integrations spotifyConnected:false
    // No first-connect affordance exists at all.
    expect(tree.root.findAll((n) => n.props.testID === 'connect-spotify')).toHaveLength(0);
    expect(tree.root.findAll((n) => n.props.testID === 'reconnect-spotify')).toHaveLength(0);
    // The honest halted status word is unchanged (public build byte-identical).
    expect(texts(tree.toJSON()).join(' ')).toContain('Unavailable');
    // With no reachable control, the OAuth flow is never started.
    expect(profileController.getSpotifyConnectToken).not.toHaveBeenCalled();
    expect(openURL).not.toHaveBeenCalled();
    openURL.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('flag ON + not connected: a Connect action appears and drives the existing OAuth connect flow', async () => {
    mockSpotifyBetaConnect = true; // tester build flips it on
    (profileController.getSpotifyConnectToken as jest.Mock).mockResolvedValue('ct-token');
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
    const tree = await render(); // beforeEach: integrations spotifyConnected:false
    const btn = byTestId(tree, 'connect-spotify');
    expect(btn).toBeTruthy();
    expect(btn.props.accessibilityLabel).toContain('Connect Spotify'); // human label folds the row name
    await ReactTestRenderer.act(async () => { await btn.props.onPress(); });
    // Reuses the same handler → mint token, then open the SAME connect URL as Reconnect.
    expect(profileController.getSpotifyConnectToken).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledTimes(1);
    const url = openURL.mock.calls[0][0];
    expect(url).toContain('/api/integrations/spotify/connect?ct=');
    expect(url).toContain('returnTo=app');
    openURL.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('already connected: the Reconnect action still renders (no Connect) regardless of the flag', async () => {
    mockSpotifyBetaConnect = true; // even with the flag ON, an already-connected account keeps Reconnect
    loadProfile.mockResolvedValue({
      me: { id: 'u1', displayName: 'Dan', email: 'd@x.io', wearableProvider: null },
      integrations: { spotifyConnected: true },
    });
    const tree = await render();
    expect(byTestId(tree, 'reconnect-spotify')).toBeTruthy();
    expect(tree.root.findAll((n) => n.props.testID === 'connect-spotify')).toHaveLength(0);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // ── WS-5 (audit H-9): the Art.9 consent gate wiring (T8) ─────────────────────────────────
  const consentNodes = (tree: ReactTestRenderer.ReactTestRenderer, id: string) =>
    tree.root.findAll((n) => n.props.testID === id && n.parent?.props?.testID !== id);

  it('T8: an already-consented Sync proceeds straight to the OS flow — the wall is never shown', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: true }));
    (requestHealthPermissions as jest.Mock).mockResolvedValue([{ recordType: 'HeartRate', accessType: 'read' }]);
    (syncMedicalProfile as jest.Mock).mockResolvedValue({ synced: true, counts: { heartRate: 3, hrv: 0, sleep: 0, restingHeartRate: 0 } });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'sync-health').props.onPress(); });
    await flush();
    expect(consentNodes(tree, 'consent-title')).toHaveLength(0); // short-circuit — no wall
    expect(requestHealthPermissions).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('T8: a not-yet-consented Sync shows the wall and does NOT open the OS sheet until consent is granted', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: false }));
    (grantConsent as jest.Mock).mockResolvedValue(status({ granted: true }));
    (requestHealthPermissions as jest.Mock).mockResolvedValue([{ recordType: 'HeartRate', accessType: 'read' }]);
    (syncMedicalProfile as jest.Mock).mockResolvedValue({ synced: true, counts: { heartRate: 1, hrv: 0, sleep: 0, restingHeartRate: 0 } });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'sync-health').props.onPress(); });
    await flush();
    // The wall is up and the OS permission sheet has NOT been requested.
    expect(consentNodes(tree, 'consent-document').length).toBeGreaterThan(0);
    expect(requestHealthPermissions).not.toHaveBeenCalled();
    // Agree → grant → granted_ack → onProceed → NOW the OS sheet runs.
    const agree = consentNodes(tree, 'consent-agree')[0];
    await ReactTestRenderer.act(async () => { agree.props.onPress(); });
    await flush();
    await flush();
    expect(requestHealthPermissions).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // UI-528 T4 (MB-038): the window is edge to edge on every API, and every RN Modal then draws under both
  // bars. ConsentSheet (J18) pads its action bar by a fixed space.xl, so the host pads the Modal's child by
  // the window's insets: Agree and Decline sit inside the padded box, clear of a three-button bar.
  // RA-16 (PR349_resilience_delta_9f45382): the clamp holds below the sheet's own reserved top (24 and 0 give 0),
  // and the reserved amount is read from ConsentSheet's rendered root, so a change there (J18) cannot go unseen.
  it.each([60, 24, 0])('UI-528: the consent wall sits inside a frame padded by the window insets (top %d), Agree and Decline within it', async (top) => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: false }));
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render({ ...METRICS, insets: { top, left: 4, right: 6, bottom: 48 } });
    try {
      await ReactTestRenderer.act(async () => { await byLabel(tree, 'sync-health').props.onPress(); });
      await flush();
      const modal = tree.root.findByType(Modal);
      expect(modal.props.statusBarTranslucent).toBe(true);
      expect(modal.props.navigationBarTranslucent).toBe(true);
      const frame = modal.findAll((n) => n.props.testID === 'consent-modal-frame')[0];
      expect(frame).toBeDefined();
      const st = flattenStyle(frame);
      // RA-3 (PR349_resilience_ship_90a2acb): ConsentSheet (J18) already reserves a top padding of its own,
      // so the frame adds only the part of the status bar that exceeds it; the sheet keeps its height.
      // RA-14: the sides are logical (start/end from the port); LTR here, so start is left.
      const sheet = consentNodes(tree, 'consent-sheet')[0];
      const reserved = flattenStyle(sheet).paddingTop as number;
      expect(reserved).toBeGreaterThan(0);
      expect([st.paddingTop, st.paddingBottom, st.paddingStart, st.paddingEnd]).toEqual([Math.max(0, top - reserved), 48, 4, 6]);
      expect([st.paddingLeft, st.paddingRight]).toEqual([undefined, undefined]);
      // The padding shows the sheet's own surface, never the screen behind a transparent Modal.
      expect(st.backgroundColor).toBe(flattenStyle(sheet).backgroundColor);
      for (const id of ['consent-agree', 'consent-decline']) {
        expect(frame.findAll((n) => n.props.testID === id).length).toBeGreaterThan(0);
      }
    } finally {
      alertSpy.mockRestore();
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    }
  });

  // RA-5 (PR349_resilience_ship_90a2acb, UI-560): a landscape three-button navigation bar sits on a side edge.
  it('RA-5: the profile content pads each side by space.xl plus the inset on that side', async () => {
    const tree = await render({ ...METRICS, insets: { top: 0, left: 20, right: 48, bottom: 0 } });
    try {
      const scroll = tree.root.findAllByType(ScrollView)[0];
      const st = flattenStyle({ props: { style: scroll.props.contentContainerStyle } });
      // RA-14: logical sides from the port (LTR here, so start is left); never a physical Left/Right.
      expect([st.paddingStart, st.paddingEnd]).toEqual([space.xl + 20, space.xl + 48]);
      expect([st.paddingLeft, st.paddingRight]).toEqual([undefined, undefined]);
    } finally {
      await ReactTestRenderer.act(async () => { tree.unmount(); });
    }
  });

  it('T8: when Health Connect is unavailable, routes to the install path — no wall, no OS sheet', async () => {
    (checkAvailability as jest.Mock).mockResolvedValue('install-required');
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'sync-health').props.onPress(); });
    await flush();
    expect(consentNodes(tree, 'consent-title')).toHaveLength(0);
    expect(requestHealthPermissions).not.toHaveBeenCalled();
    expect(String(alertSpy.mock.calls[0]?.[0])).toMatch(/health connect/i);
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // ── WS-5 (audit H-9): withdrawal UI (T9) ─────────────────────────────────────────────────
  it('T9: offers Withdraw only when consent is granted; a two-step confirm calls the endpoint then reflects ungranted', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: true }));
    (withdrawConsent as jest.Mock).mockResolvedValue(status({ granted: false }));
    const tree = await render();
    expect(byLabel(tree, 'withdraw-consent')).toBeTruthy();
    expect(withdrawConsent).not.toHaveBeenCalled();
    // First tap only opens the confirm — no server call yet (two-step).
    await ReactTestRenderer.act(async () => { byLabel(tree, 'withdraw-consent').props.onPress(); });
    expect(withdrawConsent).not.toHaveBeenCalled();
    // Confirm actually withdraws.
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'withdraw-confirm').props.onPress(); });
    await flush();
    expect(withdrawConsent).toHaveBeenCalledTimes(1);
    // Local UI now reflects ungranted → the action is gone.
    expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'withdraw-consent')).toHaveLength(0);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('T9: hides the Withdraw action when consent is not granted', async () => {
    const tree = await render(); // beforeEach default: granted:false
    expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'withdraw-consent')).toHaveLength(0);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('T9: the withdraw confirm uses a neutral tone, not the account-deletion danger red', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: true }));
    const tree = await render();
    await ReactTestRenderer.act(async () => { byLabel(tree, 'withdraw-consent').props.onPress(); });
    const confirm = byLabel(tree, 'withdraw-confirm');
    const s = Array.isArray(confirm.props.style) ? Object.assign({}, ...confirm.props.style.filter(Boolean)) : confirm.props.style;
    // The account-deletion red as the palette ACTUALLY defines it. The '#ff5a5a' literal this
    // asserted against is in neither face, so the guard could never fail — the confirm could be
    // painted state.danger in fill, border and label and this test still passed.
    const DANGERS = [colors.light.state.danger, colors.dark.state.danger];
    expect(DANGERS).not.toContain(s.backgroundColor);
    expect(DANGERS).not.toContain(s.borderColor);
    expect(DANGERS).not.toContain(flattenStyle(firstText(confirm)).color);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // Placed BEFORE T10 on purpose: T10 spies on AccessibilityInfo.isReduceMotionEnabled, which the RN
  // jest preset already mocks, so its mockRestore() strips the implementation and any later render
  // that calls useMotion() throws. Tests appended after T10 inherit that.
  // ── H2: the live-HR lane follows the Vault's own actions ─────────────────────────────────────
  it('H2: a Sync that links Health Connect tells the health lane once (an explicit wearable action)', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: true }));
    (requestHealthPermissions as jest.Mock).mockResolvedValue([{ recordType: 'HeartRate', accessType: 'read' }]);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'sync-health').props.onPress(); });
    await flush();
    expect(onWearableLinked).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('H2: a Sync the OS throttle blocks (no grant) never reaches the lane', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: true }));
    (requestHealthPermissions as jest.Mock).mockResolvedValue([]);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'sync-health').props.onPress(); });
    await flush();
    expect(onWearableLinked).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('H2: a successful withdrawal stops the live-HR lane, only AFTER the server recorded it', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: true }));
    const order: string[] = [];
    (withdrawConsent as jest.Mock).mockImplementation(async () => { order.push('withdrawn'); return status({ granted: false }); });
    (onConsentWithdrawn as jest.Mock).mockImplementation(async () => { order.push('lane-stopped'); });
    const tree = await render();
    await ReactTestRenderer.act(async () => { byLabel(tree, 'withdraw-consent').props.onPress(); });
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'withdraw-confirm').props.onPress(); });
    await flush();
    expect(order).toEqual(['withdrawn', 'lane-stopped']);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('H2: a FAILED withdrawal leaves the lane alone (consent still stands)', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: true }));
    (withdrawConsent as jest.Mock).mockResolvedValue({ ok: false, error: 'network error' });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { byLabel(tree, 'withdraw-consent').props.onPress(); });
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'withdraw-confirm').props.onPress(); });
    await flush();
    expect(onConsentWithdrawn).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('H2: a successful live-HR Disconnect switches live heart rate off and stops the lane', async () => {
    (fetchWatchStatus as jest.Mock).mockResolvedValue({ ok: true, data: { connected: true, lastSeenAt: null } });
    const tree = await render();
    await flush();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'live-hr-disconnect').props.onPress(); });
    await flush();
    expect(revokeWatchPairing).toHaveBeenCalledTimes(1);
    expect(onLiveHrDisconnected).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('H2: a FAILED Disconnect (the server kept the credential) leaves the lane alone', async () => {
    (fetchWatchStatus as jest.Mock).mockResolvedValue({ ok: true, data: { connected: true, lastSeenAt: null } });
    (revokeWatchPairing as jest.Mock).mockResolvedValue({ ok: false, status: 500, error: 'request failed (500)' });
    const tree = await render();
    await flush();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'live-hr-disconnect').props.onPress(); });
    await flush();
    expect(onLiveHrDisconnected).not.toHaveBeenCalled();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // ── T7: refresh on tab focus so a change elsewhere (§11 withdrawal) reflects on return ──────────
  it('T7: re-focusing the tab re-fetches consent, so a withdrawal made elsewhere is reflected on return', async () => {
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: true }));
    const tree = await render();
    // First focus saw a grant on file → the Withdraw affordance is present.
    expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'withdraw-consent').length).toBeGreaterThan(0);
    // Consent is withdrawn elsewhere; the next status read returns ungranted.
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: false }));
    await ReactTestRenderer.act(async () => { mockFocusCb?.(); });
    await flush();
    // Re-focus re-fetched → the local UI reflects ungranted (Withdraw gone), no manual refresh.
    expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'withdraw-consent')).toHaveLength(0);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  // ── HX-2 M8/M9 (DEC-100): Disconnect Spotify on the Spotify row ────────────────────────────────
  // The control's own copy/contrast/two-tap behaviour is pinned in SpotifyDisconnectControl.test.tsx
  // and the device half (dispose, queue, Now Playing) in profileServices.spotifyDisconnect.test.ts.
  // Here: WHEN the screen shows it, what it calls, and what the user sees after.
  const connectedSnapshot = {
    me: { id: 'u1', displayName: 'Dan', email: 'd@x.io', wearableProvider: null },
    integrations: { spotifyConnected: true },
  };
  const disconnectedSnapshot = {
    me: { id: 'u1', displayName: 'Dan', email: 'd@x.io', wearableProvider: null },
    integrations: { spotifyConnected: false },
  };
  const disconnectSpotify = () => profileController.disconnectSpotify as jest.Mock;

  it('HX-2: Spotify connected → a Disconnect action sits on the Spotify row; not connected → none', async () => {
    loadProfile.mockResolvedValue(connectedSnapshot);
    const connected = await render();
    expect(byTestId(connected, 'disconnect-spotify')).toBeTruthy();
    expect(byTestId(connected, 'reconnect-spotify')).toBeTruthy(); // Reconnect is still offered
    await ReactTestRenderer.act(async () => { connected.unmount(); });

    loadProfile.mockResolvedValue(disconnectedSnapshot);
    const notConnected = await render();
    expect(notConnected.root.findAll((n) => n.props.testID === 'disconnect-spotify')).toHaveLength(0);
    await ReactTestRenderer.act(async () => { notConnected.unmount(); });
  });

  it('HX-2: two taps — the first opens the exact confirm, the second disconnects; then the status is refreshed', async () => {
    loadProfile.mockResolvedValue(connectedSnapshot);
    const tree = await render();

    await ReactTestRenderer.act(async () => { byTestId(tree, 'disconnect-spotify').props.onPress(); });
    expect(disconnectSpotify()).not.toHaveBeenCalled();
    const shown = texts(tree.toJSON()).join(' ');
    expect(shown).toContain('Disconnect Spotify?');
    expect(shown).toContain('Kokonada will stop using your Spotify account and delete your Spotify connection, the music profile built from it, and the Spotify tracks listed in History. Your moments stay.');
    expect(shown).toContain('Kokonada doesn\'t delete the "Kokonada Session" playlist it may have made in your Spotify account. You can delete it in Spotify.');
    expect(shown).toContain('To remove Kokonada from your Spotify account as well, go to spotify.com/account/apps and choose Remove access.');

    const loadsBefore = loadProfile.mock.calls.length;
    loadProfile.mockResolvedValue(disconnectedSnapshot); // what the server reports once it is done
    await ReactTestRenderer.act(async () => { await byTestId(tree, 'disconnect-spotify-confirm').props.onPress(); });
    await flush();

    expect(disconnectSpotify()).toHaveBeenCalledTimes(1);
    expect(loadProfile.mock.calls.length).toBeGreaterThan(loadsBefore);           // status refreshed
    expect(tree.root.findAll((n) => n.props.testID === 'disconnect-spotify')).toHaveLength(0);
    expect(texts(tree.toJSON()).join(' ')).toContain('Unavailable');             // the row now says so
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('HX-2: a failed disconnect says so in the exact words, and the account stays connected', async () => {
    loadProfile.mockResolvedValue(connectedSnapshot);
    disconnectSpotify().mockResolvedValueOnce({ ok: false, status: 500, error: 'request failed (500)' });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();

    await ReactTestRenderer.act(async () => { byTestId(tree, 'disconnect-spotify').props.onPress(); });
    await ReactTestRenderer.act(async () => { await byTestId(tree, 'disconnect-spotify-confirm').props.onPress(); });
    await flush();

    expect(alertSpy).toHaveBeenCalledWith('Could not disconnect Spotify', 'Please try again in a moment.');
    expect(texts(tree.toJSON()).join(' ')).toContain('Connected');
    expect(byTestId(tree, 'disconnect-spotify-confirm')).toBeTruthy(); // still there to retry or cancel
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('HX-2 r1: two confirm taps in the same instant send ONE disconnect (in-flight latch)', async () => {
    loadProfile.mockResolvedValue(connectedSnapshot);
    let release!: () => void;
    disconnectSpotify().mockImplementationOnce(() => new Promise((r) => { release = () => r({ ok: true, data: { message: 'Spotify disconnected' } }); }));
    const tree = await render();
    await ReactTestRenderer.act(async () => { byTestId(tree, 'disconnect-spotify').props.onPress(); });
    const confirm = byTestId(tree, 'disconnect-spotify-confirm');

    await ReactTestRenderer.act(async () => { confirm.props.onPress(); confirm.props.onPress(); }); // before any re-render
    await ReactTestRenderer.act(async () => { release(); });
    await flush();

    expect(disconnectSpotify()).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('HX-2 r1: after a failed disconnect the screen re-reads the link, and shows what the server now says', async () => {
    loadProfile.mockResolvedValue(connectedSnapshot);
    disconnectSpotify().mockResolvedValueOnce({ ok: false, status: 500, error: 'request failed (500)' });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { byTestId(tree, 'disconnect-spotify').props.onPress(); });
    const loadsBefore = loadProfile.mock.calls.length;
    loadProfile.mockResolvedValue(disconnectedSnapshot); // the token went before the purge failed

    await ReactTestRenderer.act(async () => { await byTestId(tree, 'disconnect-spotify-confirm').props.onPress(); });
    await flush();

    expect(alertSpy).toHaveBeenCalledWith('Could not disconnect Spotify', 'Please try again in a moment.');
    expect(loadProfile.mock.calls.length).toBeGreaterThan(loadsBefore);
    expect(texts(tree.toJSON()).join(' ')).toContain('Unavailable');
    expect(tree.root.findAll((n) => n.props.testID === 'disconnect-spotify')).toHaveLength(0);
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it.each([
    ['offline: the re-read reaches nothing', { me: null, integrations: null }],
    ['only the status read fails', { me: connectedSnapshot.me, integrations: null }],
  ])('HX-2 r2: a failed disconnect whose re-read is incomplete (%s) keeps the Profile and the open confirm', async (_case, reread) => {
    await ReactTestRenderer.act(async () => { playerStatusStore.getState().set('disconnected'); });
    loadProfile.mockResolvedValue(connectedSnapshot);
    disconnectSpotify().mockResolvedValueOnce({ ok: false, error: 'network error' });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { byTestId(tree, 'disconnect-spotify').props.onPress(); });
    loadProfile.mockResolvedValue(reread);

    await ReactTestRenderer.act(async () => { await byTestId(tree, 'disconnect-spotify-confirm').props.onPress(); });
    await flush();

    expect(alertSpy).toHaveBeenCalledWith('Could not disconnect Spotify', 'Please try again in a moment.');
    const shown = texts(tree.toJSON()).join(' ');
    expect(shown).not.toContain('Couldn’t load your profile');
    expect(shown).not.toContain('Unavailable');
    expect(byTestId(tree, 'disconnect-spotify-confirm')).toBeTruthy();
    alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('HX-2: "You can\'t reconnect Spotify in this version." shows only while SPOTIFY_BETA_CONNECT is off', async () => {
    loadProfile.mockResolvedValue(connectedSnapshot);
    const line3 = "You can't reconnect Spotify in this version.";

    mockSpotifyBetaConnect = false;
    const off = await render();
    await ReactTestRenderer.act(async () => { byTestId(off, 'disconnect-spotify').props.onPress(); });
    expect(texts(off.toJSON()).join(' ')).toContain(line3);
    await ReactTestRenderer.act(async () => { off.unmount(); });

    mockSpotifyBetaConnect = true;
    const on = await render();
    await ReactTestRenderer.act(async () => { byTestId(on, 'disconnect-spotify').props.onPress(); });
    expect(texts(on.toJSON()).join(' ')).not.toContain(line3);
    await ReactTestRenderer.act(async () => { on.unmount(); });
  });

  // ── T10: reduced-motion polish — the consent Modal drops its slide when reduce-motion is on ─────
  it('T10: under reduced motion, the consent Modal uses animationType "none" (no slide)', async () => {
    // The preset's isReduceMotionEnabled is itself a jest.fn, so spyOn hands back that same mock and
    // mockRestore() would wipe its default (resolve false): every later render's useMotion would
    // then call .then on undefined. Put the preset's own implementation back instead.
    const rm = AccessibilityInfo.isReduceMotionEnabled as jest.Mock;
    const presetImpl = rm.getMockImplementation();
    rm.mockResolvedValue(true as any);
    (fetchConsentStatus as jest.Mock).mockResolvedValue(status({ granted: false }));
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = await render();
    await ReactTestRenderer.act(async () => { await byLabel(tree, 'sync-health').props.onPress(); });
    await flush();
    const modal = tree.root.findAll((n) => typeof n.props.onRequestClose === 'function')[0];
    expect(modal.props.animationType).toBe('none');
    rm.mockImplementation(presetImpl!); alertSpy.mockRestore();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });
});

// ── OPS-681: the Spotify OAuth return deep link ──────────────────────────────────────────────────
// The backend's callback sends the app back to kokonada://integrations?error=<code> on failure and
// ?music=spotify on success; Android delivers it as a Linking 'url' event (singleTask →
// onNewIntent) or, on a cold start, as getInitialURL(). A stateful fake Linking with a real
// listener set and real remove() stands in for the native module, so subscription and teardown are
// proven on behaviour, not on call counts alone.
describe('ProfileScreen — Spotify connect return (OPS-681)', () => {
  type UrlListener = (e: { url: string }) => void;
  // Linking.addEventListener and getInitialURL are already jest.fn()s in the preset, so spyOn would
  // hand back that shared mock and mockRestore() would strip it (QA-112, OPS-031): capture each
  // preset implementation and put it back instead.
  const fakeLinking = () => {
    const listeners = new Set<UrlListener>();
    let initialUrl: string | null = null;
    const add = Linking.addEventListener as unknown as jest.Mock;
    const initial = Linking.getInitialURL as unknown as jest.Mock;
    const presetAdd = add.getMockImplementation();
    const presetInitial = initial.getMockImplementation();
    add.mockImplementation((type: string, fn: UrlListener) => {
      if (type === 'url') listeners.add(fn);
      return { remove: () => { listeners.delete(fn); } };
    });
    initial.mockImplementation(async () => initialUrl);
    return {
      listeners,
      setInitial: (u: string | null) => { initialUrl = u; },
      fire: async (url: string) => {
        await ReactTestRenderer.act(async () => { [...listeners].forEach((fn) => fn({ url })); });
        await flush();
      },
      restore: () => { add.mockImplementation(presetAdd!); initial.mockImplementation(presetInitial!); },
    };
  };
  const byTestId = (tree: ReactTestRenderer.ReactTestRenderer, id: string) =>
    tree.root.findAll((n) => n.props.testID === id)[0];
  const FAIL_TITLE = 'Could not connect Spotify';
  const FAIL_BODY = 'The connection didn’t go through. Please try again later.';

  let link: ReturnType<typeof fakeLinking>;
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    link = fakeLinking();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => { link.restore(); alertSpy.mockRestore(); });

  it('a failed return (error=spotify_failed) shows the failure alert once, without the code', async () => {
    const tree = await render();
    expect(link.listeners.size).toBe(1);
    await link.fire('kokonada://integrations?error=spotify_failed');
    expect(alertSpy.mock.calls).toEqual([[FAIL_TITLE, FAIL_BODY]]);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('every failure kind (spotify_state, another spotify_* error) shows the same plain alert, never the code', async () => {
    const tree = await render();
    await link.fire('kokonada://integrations?error=spotify_state');
    await link.fire('kokonada://integrations?error=spotify_invalid_scope');
    expect(alertSpy.mock.calls).toEqual([[FAIL_TITLE, FAIL_BODY], [FAIL_TITLE, FAIL_BODY]]);
    const shown = JSON.stringify(alertSpy.mock.calls);
    expect(shown).not.toMatch(/spotify_|invalid_scope|premium|403/i);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('a cancelled return (error=spotify_access_denied) shows nothing: the user chose to cancel', async () => {
    const tree = await render();
    await link.fire('kokonada://integrations?error=spotify_access_denied');
    expect(alertSpy).not.toHaveBeenCalled();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('a successful return (music=spotify) shows no alert and re-reads the profile so the row refreshes', async () => {
    const tree = await render();
    const before = loadProfile.mock.calls.length;
    loadProfile.mockResolvedValue({
      me: { id: 'u1', displayName: 'Dan Malede', email: 'd@x.io', wearableProvider: null },
      integrations: { spotifyConnected: true },
    });
    await link.fire('kokonada://integrations?music=spotify');
    expect(alertSpy).not.toHaveBeenCalled();
    expect(loadProfile.mock.calls.length).toBe(before + 1);
    expect(byTestId(tree, 'reconnect-spotify')).toBeTruthy(); // the row now reads Connected
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('a URL that is not a Spotify return (YouTube, another host) does nothing', async () => {
    const tree = await render();
    const before = loadProfile.mock.calls.length;
    await link.fire('kokonada://integrations?error=youtube_failed');
    await link.fire('kokonada://player?error=spotify_failed');
    await link.fire('https://example.com/?error=spotify_failed');
    expect(alertSpy).not.toHaveBeenCalled();
    expect(loadProfile.mock.calls.length).toBe(before);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });

  it('unmount removes the url subscription: a return after unmount reaches no listener and shows nothing', async () => {
    const tree = await render();
    expect(link.listeners.size).toBe(1);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
    expect(link.listeners.size).toBe(0);
    await link.fire('kokonada://integrations?error=spotify_failed');
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('cold start: a failed return in getInitialURL shows the alert once, and a remount does not show it again', async () => {
    link.setInitial('kokonada://integrations?error=spotify_failed&cold=1');
    const first = await render();
    expect(alertSpy.mock.calls).toEqual([[FAIL_TITLE, FAIL_BODY]]);
    await ReactTestRenderer.act(async () => { first.unmount(); });
    const second = await render(); // the OS keeps answering getInitialURL() with the launch intent
    expect(alertSpy).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => { second.unmount(); });
  });

  it('cold start: an initial URL that is not a Spotify return, or none, shows nothing', async () => {
    link.setInitial('kokonada://integrations?error=youtube_failed');
    const a = await render();
    await ReactTestRenderer.act(async () => { a.unmount(); });
    link.setInitial(null);
    const b = await render();
    await ReactTestRenderer.act(async () => { b.unmount(); });
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('cold start: an initial URL that resolves after unmount shows nothing', async () => {
    let resolveInitial!: (u: string | null) => void;
    (Linking.getInitialURL as jest.Mock).mockImplementation(() => new Promise((r) => { resolveInitial = r; }));
    const tree = await render();
    await ReactTestRenderer.act(async () => { tree.unmount(); });
    await ReactTestRenderer.act(async () => { resolveInitial('kokonada://integrations?error=spotify_failed&cold=late'); });
    await flush();
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
