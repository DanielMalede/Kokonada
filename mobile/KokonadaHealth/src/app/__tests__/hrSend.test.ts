// MB-625 (S-14, architect P5): the v3 app never sent a heart-rate sample, so the server's body state, its heart-rate
// offers and heart-rate learning had nothing to read. The sender, composed as production composes it: the real store
// over the stateful fake server (its set playing drives the real player port's fake), the real health lane and its
// feed wiring (only the strap's radio is faked), the real Health Connect reader over a fake Health Connect, and the
// socket fake, which buffers an emit made while disconnected and flushes it on the reconnect, as socket.io does.
const mockReadRecords = jest.fn();
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn(async () => true),
  readRecords: (...a: unknown[]) => mockReadRecords(...a),
}));

import { createHrSend, playingFrom, HC_POLL_MS, STRAP_MIN_GAP_MS, type HrSend } from '../hrSend';
import { createHealthLane, type HealthLane } from '../../health/healthLane';
import { startBiometrics } from '../../health/biometricsWiring';
import { publishStrapSample, subscribeStrapSamples } from '../../health/hrSampleTap';
import { readLatestHealthConnectSample } from '../../health/restFallback';
import { STRAP_WARMUP_S } from '../../health/liveHrLimits';
import type { LiveHrCallbacks } from '../../health/bleHeartRate';
import { createWarmStore } from '../../state/warm/warmStore';
import { FakeSocketServer, type FakeSocket } from '../../testing/socket';
import { accountHarness } from '../../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { createAppStore } from '../../state/v3/appStore';

const T0 = Date.parse('2026-12-24T10:00:00.000Z');
const STRAP_APP = { dataOrigin: 'com.example.polarbeat' };
const GARMIN = { dataOrigin: 'com.garmin.android.apps.connectmobile' };
const hcRecord = (origin: { dataOrigin: string }, at: number, bpm: number) => ({ metadata: origin, samples: [{ time: new Date(at).toISOString(), beatsPerMinute: bpm }] });

type World = {
  consent: { granted: boolean; staleVersion: boolean };
  gate: { other: boolean; hc: boolean };
  who: { uid: string };
  hc: unknown[];
};

async function composed(o: { consent?: boolean } = {}) {
  jest.useFakeTimers({ now: T0 });
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const h = await accountHarness({ srv, signedIn: 'uA' });
  const world: World = { consent: { granted: o.consent !== false, staleVersion: false }, gate: { other: true, hc: true }, who: { uid: 'uA' }, hc: [] };
  mockReadRecords.mockImplementation(async () => ({ records: world.hc }));

  let feed: LiveHrCallbacks | null = null;
  const warm = createWarmStore();
  const lane: HealthLane = createHealthLane({
    hasWearableOptIn: async () => true,
    fetchConsentStatus: async () => ({ ok: true, data: { ...world.consent, currentVersion: 1 } }),
    startFeed: (isActive, f) => startBiometrics({
      warm,
      isActive,
      ...f,
      // Only the strap's radio is faked: what it hears goes through the real wiring.
      start: async (cb) => { feed = cb; return { mode: 'ble', stop: () => { feed = null; }, demandChanged: () => undefined, pushRefused: () => false }; },
    }),
    clearFeed: () => undefined,
    clearWatchToken: async () => undefined,
    readAllowed: () => world.gate.other,
  });
  await lane.evaluate({ allowStart: true });

  const sockets = new FakeSocketServer();
  sockets.accept('tok');
  const sock: FakeSocket = sockets.createV3Socket(() => 'tok');
  sock.connect();
  sockets.flush();

  /** The Body screen in front (production: the store's screen is 'body' and the app is in the foreground). */
  const body = { on: false, subs: new Set<() => void>(), set(v: boolean) { this.on = v; [...this.subs].forEach((cb) => cb()); } };
  const sender: HrSend = createHrSend({
    socket: { emit: (e, p) => sock.emit(e, p), connected: () => sock.state === 'connected' },
    armed: () => lane.verdict().state === 'open',
    subscribeArmed: (cb) => lane.subscribe(cb),
    account: () => world.who.uid === 'uA',
    readAllowed: (kind) => (kind === 'healthConnect' ? world.gate.hc : world.gate.other),
    playing: playingFrom(h.player),
    strap: { subscribe: subscribeStrapSamples },
    latestHc: () => readLatestHealthConnectSample(new Date(Date.now()), () => world.gate.hc),
    bodyOpen: { current: () => body.on, subscribe: (cb) => { body.subs.add(cb); return () => { body.subs.delete(cb); }; } },
  });

  // The set starts after the sender exists, as in production (the services before any set).
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  const making = h.s().makeSet();
  for (let i = 0; i < 20; i++) await jest.advanceTimersByTimeAsync(10);
  await making;
  expect(h.s().set.phase).toBe('playing');

  const linkedAt = T0 - (STRAP_WARMUP_S + 5) * 1000; // a strap linked well before: past its warm-up
  const beat = (bpm: number, at = Date.now(), from = linkedAt) => { (feed as LiveHrCallbacks | null)?.onSample?.({ bpm, at, linkedAt: from }); };
  const sent = () => sockets.receivedOn('biometric_push', sock) as Array<{ source: string; raw: { bpm: number; sampleAt: string; settled: boolean } }>;
  const pass = async (ms: number) => { await jest.advanceTimersByTimeAsync(ms); sockets.flush(); };
  /** The strap speaking straight into the tap, whatever the lane's feed did (the sender's own gate is what is tested). */
  const speak = (bpm: number) => publishStrapSample({ bpm, at: Date.now(), linkedAt });
  return { h, lane, sender, sock, sockets, world, beat, speak, sent, pass, body };
}

describe('MB-625: the v3 heart-rate sender (S-14)', () => {
  let live: HrSend[] = [];
  afterEach(() => {
    live.forEach((s) => s.stop());
    live = [];
    jest.useRealTimers();
    mockReadRecords.mockReset();
  });
  const track = async (o?: { consent?: boolean }) => { const c = await composed(o); live.push(c.sender); return c; };

  it('a strap reading, every gate open: sent once, stamped with the time it was measured, and settled only past the warm-up', async () => {
    const c = await track();
    const measured = Date.now() - 400;
    c.beat(74, measured);
    await c.pass(0);
    expect(c.sent()).toEqual([{ source: 'ble_strap', raw: { bpm: 74, sampleAt: new Date(measured).toISOString(), settled: true } }]);
    // A strap whose link began a few seconds ago is still warming up (P-03): its readings go, not settled.
    await c.pass(STRAP_MIN_GAP_MS);
    c.beat(90, Date.now(), Date.now() - 5_000);
    await c.pass(0);
    expect(c.sent()[1].raw.settled).toBe(false);
  });

  it('nothing before consent: a lane with no current grant sends no reading', async () => {
    const c = await track({ consent: false });
    expect(c.lane.verdict().state).not.toBe('open');
    c.speak(74);
    await c.pass(HC_POLL_MS);
    expect(c.sent()).toEqual([]);
  });

  it('nothing after a withdrawal: the lane stops and no reading goes, even if the strap still speaks', async () => {
    const c = await track();
    c.beat(74);
    await c.pass(STRAP_MIN_GAP_MS);
    await c.lane.stop({ forgetToken: true }); // onConsentWithdrawn's teardown
    c.speak(75);
    await c.pass(STRAP_MIN_GAP_MS);
    expect(c.sent().map((p) => p.raw.bpm)).toEqual([74]);
  });

  it('a server answer that the grant is gone closes the lane, and with it the sending', async () => {
    const c = await track();
    c.world.consent.granted = false;
    await c.lane.evaluate({ allowStart: false }); // the next fresh read (foreground, a 403)
    c.speak(74);
    await c.pass(HC_POLL_MS);
    expect(c.sent()).toEqual([]);
  });

  it('only while a set plays: not after it ended', async () => {
    const c = await track();
    await c.h.s().endSet('user_stopped');
    c.beat(76);
    await c.pass(STRAP_MIN_GAP_MS);
    expect(c.sent()).toEqual([]);
  });

  it('"your heart rate is not kept during the pause": nothing while paused, by the person or by Spotify, and after it only a sample measured once the music plays', async () => {
    const c = await track();
    await c.h.s().pause(); // the person's pause
    c.beat(74);
    await c.pass(STRAP_MIN_GAP_MS);
    expect(c.sent()).toEqual([]);
    const pausedAt = Date.now();
    await c.h.s().resume();
    c.beat(75, pausedAt - 1); // measured during the pause, heard late: not sent
    await c.pass(STRAP_MIN_GAP_MS);
    expect(c.sent()).toEqual([]);
    c.beat(76);
    await c.pass(STRAP_MIN_GAP_MS);
    expect(c.sent().map((p) => p.raw.bpm)).toEqual([76]);
    await c.h.player.pause(); // Spotify paused it on its own (a call, headphones out)
    c.beat(77);
    c.world.hc = [hcRecord(STRAP_APP, Date.now() - 1_000, 68)];
    await c.pass(HC_POLL_MS);
    expect(c.sent().map((p) => p.raw.bpm)).toEqual([76]);
    await c.h.player.resume();
    await c.pass(HC_POLL_MS); // a Health Connect record measured during the pause is not sent either
    expect(c.sent().map((p) => p.raw.bpm)).toEqual([76]);
  });

  it('only for the socket\'s own account: after a switch or a sign-out nothing goes', async () => {
    const c = await track();
    c.world.who.uid = 'uB';
    c.beat(74);
    await c.pass(STRAP_MIN_GAP_MS);
    expect(c.sent()).toEqual([]);
  });

  it('an owed withdrawal (the read gate closed) stops the sending at once, and Health Connect is not read', async () => {
    const c = await track();
    c.world.gate.other = false;
    c.world.gate.hc = false;
    c.world.hc = [hcRecord(STRAP_APP, Date.now() - 10_000, 70)];
    c.beat(74);
    c.speak(74); // past the lane's feed: the sender's own gate
    await c.pass(HC_POLL_MS);
    expect(c.sent()).toEqual([]);
    expect(mockReadRecords).not.toHaveBeenCalled();
  });

  it('offline: a reading that cannot go out is dropped, and nothing is replayed when the line comes back', async () => {
    const c = await track();
    c.sockets.drop(c.sock); // the transport drops; socket.io would buffer an emit and flush it on the reconnect
    c.beat(74);
    await c.pass(STRAP_MIN_GAP_MS);
    expect(c.sock.state).toBe('connected'); // reconnected on the flush
    expect(c.sent()).toEqual([]);
    c.beat(80);
    await c.pass(0);
    expect(c.sent().map((p) => p.raw.bpm)).toEqual([80]);
  });

  it('a sane rate: a strap that speaks four times a second sends one reading a second', async () => {
    const c = await track();
    for (let i = 0; i < 12; i++) { c.beat(70 + i); await c.pass(250); }
    expect(c.sent().length).toBe(3);
  });

  it('Health Connect: a fresh record of another app once, with its own time; never an older one, never Garmin Connect', async () => {
    const c = await track();
    const fresh = Date.now() - 30_000;
    c.world.hc = [hcRecord(GARMIN, Date.now() - 5_000, 99), hcRecord(STRAP_APP, fresh, 66)];
    await c.pass(HC_POLL_MS);
    await c.pass(HC_POLL_MS); // the same record read again is not sent again
    expect(c.sent()).toEqual([{ source: 'health_connect', raw: { bpm: 66, sampleAt: new Date(fresh).toISOString(), settled: false } }]);
    c.world.hc = [hcRecord(STRAP_APP, Date.now() - 10 * 60_000, 61)]; // too old to be the body now
    await c.pass(HC_POLL_MS);
    expect(c.sent().length).toBe(1);
  });

  it('Health Connect is not read while no set plays', async () => {
    const c = await track();
    await c.h.s().pause();
    mockReadRecords.mockClear();
    await c.pass(3 * HC_POLL_MS);
    expect(mockReadRecords).not.toHaveBeenCalled();
  });

  it('no heart rate in any log line, and stop() ends it all', async () => {
    const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((k) => jest.spyOn(console, k).mockImplementation(() => undefined));
    try {
      const c = await track();
      c.world.hc = [hcRecord(STRAP_APP, Date.now() - 1_000, 63)];
      c.beat(71);
      await c.pass(HC_POLL_MS);
      c.sender.stop();
      const before = c.sent().length;
      c.beat(72);
      await c.pass(3 * HC_POLL_MS);
      expect(c.sent().length).toBe(before);
      const text = spies.flatMap((s) => s.mock.calls.map((a) => a.join(' '))).join('\n');
      expect(text).not.toMatch(/\b(71|72|63)\b/);
    } finally { spies.forEach((s) => s.mockRestore()); }
  });

  describe('MB-629 (MB-627): the Body screen between sets ("show it as a colour and a word", while the app is open)', () => {
    it('with no set, the Body screen in front sends a fresh Health Connect record once, at once and then each poll; never the strap', async () => {
      const c = await track();
      await c.h.s().endSet('user_stopped');
      c.world.hc = [hcRecord(STRAP_APP, Date.now() - 5_000, 66)];
      c.body.set(true);
      await c.pass(0);
      expect(c.sent()).toEqual([{ source: 'health_connect', raw: { bpm: 66, sampleAt: new Date(Date.now() - 5_000).toISOString(), settled: false } }]);
      await c.pass(HC_POLL_MS); // the same record is not sent twice
      c.world.hc = [hcRecord(STRAP_APP, Date.now() - 1_000, 64)];
      c.speak(80); // the strap's row promises "live heart rate during a set": not sent here
      await c.pass(HC_POLL_MS);
      expect(c.sent().map((p) => [p.source, p.raw.bpm])).toEqual([['health_connect', 66], ['health_connect', 64]]);
    });

    it('it stops when the screen closes or the app leaves the front: no read, nothing sent', async () => {
      const c = await track();
      await c.h.s().endSet('user_stopped');
      c.body.set(true);
      await c.pass(0);
      c.body.set(false);
      mockReadRecords.mockClear();
      c.world.hc = [hcRecord(STRAP_APP, Date.now() - 1_000, 66)];
      await c.pass(HC_POLL_MS * 2);
      expect(mockReadRecords).not.toHaveBeenCalled();
      expect(c.sent()).toEqual([]);
    });

    it('a paused set stops it, and a record measured during the pause never goes, even after the set ends', async () => {
      const c = await track();
      await c.h.s().pause();
      c.body.set(true);
      c.world.hc = [hcRecord(STRAP_APP, Date.now() - 1_000, 66)];
      await c.pass(HC_POLL_MS);
      expect(c.sent()).toEqual([]);
      await c.h.s().endSet('user_stopped');
      await c.pass(HC_POLL_MS);
      expect(c.sent()).toEqual([]);
    });

    it('Garmin Connect\'s records and old ones are not sent', async () => {
      const c = await track();
      await c.h.s().endSet('user_stopped');
      c.world.hc = [hcRecord(GARMIN, Date.now() - 1_000, 66)];
      c.body.set(true);
      await c.pass(HC_POLL_MS);
      c.world.hc = [hcRecord(STRAP_APP, Date.now() - 10 * 60_000, 60)];
      await c.pass(HC_POLL_MS);
      expect(c.sent()).toEqual([]);
    });

    it('the real path: the store opening the Body screen (svc.bodyScreen) starts the sending, leaving it stops it', async () => {
      const c = await track();
      await c.h.s().endSet('user_stopped');
      const store = createAppStore({ ...c.h.svc, bodyScreen: (open) => c.body.set(open) });
      await store.getState().boot();
      c.world.hc = [hcRecord(STRAP_APP, Date.now() - 3_000, 63)];
      store.getState().go('body');
      await c.pass(0);
      expect(c.sent().map((p) => [p.source, p.raw.bpm])).toEqual([['health_connect', 63]]);
      store.getState().go('you');
      mockReadRecords.mockClear();
      c.world.hc = [hcRecord(STRAP_APP, Date.now() - 1_000, 61)];
      await c.pass(HC_POLL_MS * 2);
      expect(mockReadRecords).not.toHaveBeenCalled();
      expect(c.sent()).toHaveLength(1);
      store.getState().dispose();
    });

    it('nothing on the Body screen without consent', async () => {
      const n = await track({ consent: false });
      await n.h.s().endSet('user_stopped');
      n.world.hc = [hcRecord(STRAP_APP, Date.now() - 1_000, 66)];
      n.body.set(true);
      await n.pass(HC_POLL_MS);
      expect(n.sent()).toEqual([]);
    });
  });
});
