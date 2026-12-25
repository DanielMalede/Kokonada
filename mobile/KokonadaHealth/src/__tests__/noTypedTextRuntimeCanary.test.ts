// MB-490 (owner ruling 2026-12-22, round 4, item 4-1): the runtime canary. The name scan in
// noTypedTextOnTheWire.test.ts is a tripwire only: it misses computed keys, spreads, variables and nested
// objects. This test types a canary into the phone's text store and drives every outbound client at its seam,
// then asserts the canary appears in no serialized body, URL or header, and that every event carries only the
// keys its closed list allows. Seams wrapped:
//   v2 socket   the real playbackServices graph (kokoSocket with its real getEmotionIntent) over FakeSocketServer
//   v3 socket   the AckSocket the v3 clients emit through (set, offers), under the real app store
//   v3 HTTP     the HttpPort the v3 clients call (plan, moments, learned, consent, pulse), under the real app store
//   REST        the real ApiClient behind restHttpPort, with a recording fetch: URL, headers and body as sent
// TEXT_STORES (below) lists the slices that keep text a person typed; C1-C4 type the canary into each one before they drive
// their clients. The person's own words about a moment (src/storage/wordsStore.ts; DEC-215) are typed by the v3 cases
// themselves, through the store's setOwnWords. A new place that keeps typed text belongs in one of the two. The session
// port declares a note (`SessionPort.note()` / `setNote()`, src/app/ports/session.ts) that no adapter implements; a
// structural case below fails the day an adapter appears, until it is listed. C0b plants a v3 client that adds a `note`
// field to POST /api/moments and expects the closed key-list check to fail.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const CANARY = 'kn-canary-4f9c1e journal words';
const CANARY_PARTS = ['kn-canary', '4f9c1e', 'journal words', encodeURIComponent(CANARY)];
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

type Sent = { channel: string; key: string; keys: string[]; text: string };
const hasCanary = (text: string) => CANARY_PARTS.some((p) => text.includes(p));
const keysOf = (payload: unknown) => (payload !== null && typeof payload === 'object' ? Object.keys(payload as object).sort() : []);

// The closed key lists, per event or route (docs/contracts/socket.md, http.md; src/net/wire.ts). A key outside
// its list fails, whatever its value: a new field is a decision, not a side effect.
const V2_SOCKET: Record<string, string[]> = {
  emotion_update: ['activity', 'taps'],
  request_playlist: ['reqId'],
  request_heart_playlist: ['heartRate', 'reqId'],
  live_mode: ['enabled'],
};
const V3_SOCKET: Record<string, string[]> = {
  set_start: ['contextKey', 'from', 'lang', 'reqId', 'taps', 'tz', 'v'],
  set_playing: ['setId', 'startedAt', 'v'],
  set_boundary: ['cause', 'setId', 'toIndex', 'trackId', 'v'],
  steer_set: ['dir', 'msToTrackEnd', 'reqId', 'setId', 'v'],
  set_end: ['at', 'reason', 'setId', 'v'],
  set_playback: ['at', 'setId', 'state', 'v'],
  offer_shown: ['offerId', 'setId', 'surface', 'v'],
  offer_answer: ['accept', 'idemKey', 'msToTrackEnd', 'offerId', 'setId', 'surface', 'v'],
};
const HTTP: Record<string, string[]> = {
  'GET /api/plan/next': [],
  'PUT /api/plan/next': ['oneShot', 'persistent'],
  'GET /api/sets/:id': [],
  'GET /api/features': [],
  'POST /api/moments': ['clientAt', 'clientId', 'contextKey', 'taps', 'tz'],
  'GET /api/moments': [],
  'GET /api/moments/:id': [],
  'PUT /api/moments/:id/answers': ['fit', 'howNow', 'mode', 'reasons'],
  'DELETE /api/moments/:id': [],
  'POST /api/moments/:id/report': ['lang', 'reason', 'sentenceKey'], // H-13 (BE-843): a sentence by its key, never a person's words
  'DELETE /api/moments/by-client/:id': [],
  'GET /api/learned': [],
  'DELETE /api/learned/facets/:id': [],
  'POST /api/learned/reset': [],
  'GET /api/consent/status': [],
  'POST /api/consent/withdraw': ['clientAt', 'deviceId', 'grantId', 'purpose'],
  'GET /api/pulse/state': [],
};
const routeKey = (method: string, path: string) => {
  const p = path.split('?')[0];
  const generic = p.replace(/^(\/api\/moments\/by-client)\/[^/]+$/, '$1/:id').replace(/^(\/api\/(?:moments|sets|learned\/facets))\/(?!by-client\/)[^/]+/, '$1/:id');
  return `${method} ${generic}`;
};
// Header names the clients may set; a value may never carry the canary either way.
const HEADERS = new Set(['If-Match', 'Idempotency-Key']);

/** Every store of typed text. `type` puts text into it, `read` returns what it holds (so a case can prove the canary is really in). */
const TEXT_STORES: Array<{ name: string; type(text: string): void; read(): string }> = [
  {
    name: 'emotion.textPrompt (cold slice)',
    type: (text) => { require('../state/store').store.dispatch(require('../state/cold/emotionSlice').setTextPrompt(text)); },
    read: () => require('../state/store').store.getState().emotion.textPrompt as string,
  },
  {
    // SA-V2NT-8: `activity` is a free string in the slice and was sent as it came; the canary types into it too, and the clients
    // must admit it against the closed list at the point of sending.
    name: 'emotion.activity (cold slice)',
    type: (text) => { require('../state/store').store.dispatch(require('../state/cold/emotionSlice').setActivity(text)); },
    read: () => require('../state/store').store.getState().emotion.activity as string,
  },
];
function typeEverywhere() {
  for (const st of TEXT_STORES) {
    st.type(CANARY);
    expect({ store: st.name, holdsCanary: st.read().includes('kn-canary') }).toEqual({ store: st.name, holdsCanary: true });
  }
}

/** A key outside the closed list for its event or route fails, whatever its value. */
function assertClosed(sent: Sent[], allowedFor: (x: Sent) => string[] | undefined) {
  for (const x of sent) {
    const allowed = allowedFor(x);
    expect({ key: x.key, known: allowed !== undefined }).toEqual({ key: x.key, known: true });
    expect({ key: x.key, extra: x.keys.filter((k) => !allowed!.includes(k)) }).toEqual({ key: x.key, extra: [] });
  }
}

function assertClean(sent: Sent[], minimum: number) {
  expect(sent.length).toBeGreaterThanOrEqual(minimum);
  const leaks = sent.filter((s) => hasCanary(s.text));
  expect(leaks.map((s) => `${s.channel} ${s.key}`)).toEqual([]);
}

describe('runtime canary — typed text reaches no outbound client', () => {
  it('C1 v2 socket: the real wiring, driven through connect, a request, a heart request, live mode and a reconnect', async () => {
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const { authSession } = require('../auth/session');
    const { kokoSocket } = require('../experience/playback/playbackServices');
    const { store } = require('../state/store');
    const { addTap, setActivity } = require('../state/cold/emotionSlice');
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    typeEverywhere();
    store.dispatch(addTap({ x: 0.2, y: -0.3 }));
    expect(store.getState().emotion.textPrompt).toContain('kn-canary'); // the canary is really in the store, in both text stores
    expect(store.getState().emotion.activity).toContain('kn-canary');

    kokoSocket.connect();
    mockServer.flush();
    kokoSocket.requestPlaylist();
    kokoSocket.requestHeartPlaylist(72, undefined);
    kokoSocket.syncLiveMode();
    // SA-V2NT-8: typed text in the activity went out as null; a chip the app offers still goes out as it is.
    const emotionPayloads = () => mockServer.received.filter((p) => p.event === 'emotion_update').map((p) => p.payload as { activity: unknown });
    expect(emotionPayloads().length).toBeGreaterThan(0);
    for (const p of emotionPayloads()) expect(p.activity).toBeNull();
    store.dispatch(setActivity('running'));
    kokoSocket.requestPlaylist();
    await settle();
    expect(emotionPayloads().at(-1)?.activity).toBe('running');
    const beforeReconnect = mockServer.received.length;
    mockServer.latest().transportClose(); // the transport drops; the manager reconnects and the client re-sends its intent on connect
    mockServer.flush();                   // the second handshake completes: a second CONNECTED
    kokoSocket.requestPlaylist();
    await settle();

    // RA-2: the reconnect really happened (a second accepted handshake) and the intent was re-sent after it.
    expect(mockServer.handshakes.filter((h) => h.accepted)).toHaveLength(2);
    const afterReconnect = mockServer.received.slice(beforeReconnect);
    expect(afterReconnect.map((p) => p.event)).toContain('emotion_update');
    for (const p of afterReconnect) expect(JSON.stringify(p.payload ?? null)).not.toContain('kn-canary');
    for (const p of afterReconnect.filter((x) => x.event === 'emotion_update')) expect(Object.keys(p.payload as object).sort()).toEqual(['activity', 'taps']);

    const sent: Sent[] = mockServer.received.map((p) => ({ channel: 'v2 socket', key: p.event, keys: keysOf(p.payload), text: JSON.stringify(p.payload ?? null) }));
    assertClean(sent, 6);
    assertClosed(sent, (x) => V2_SOCKET[x.key]);
    expect(sent.some((s) => s.key === 'emotion_update')).toBe(true);
    kokoSocket.disconnect();
  });

  it('C2 v3 app store: a whole session (set, steer, offer, end, answers, a sentence report, learned, moments, withdrawal) over the socket and HTTP ports', async () => {
    const { FakeServer } = require('../state/v3/__tests__/__fixtures__/fakeServer');
    const { FakePlayer } = require('../state/v3/__tests__/__fixtures__/fakePlayer');
    const { createAppStore } = require('../state/v3/appStore');
    const { SetClient, PlanApi } = require('../net/setClient');
    const { OfferClient } = require('../net/offerClient');
    const { MomentsApi } = require('../net/momentsApi');
    const { LearnedApi } = require('../net/learnedApi');
    const { ConsentClient } = require('../state/v3/consentClient');
    const { PulseClient } = require('../state/v3/pulseClient');
    typeEverywhere();

    const srv = new FakeServer({ hrOffers: true });
    srv.consent.grantId = 'g0';
    srv.learned = { facets: [{ facetKey: 'mood:calm', copyKey: 'calm.softer', fromMoments: 3, fromAnswers: 1, fromHeart: false }], resetAt: null };
    const sent: Sent[] = [];
    const socket = {
      ...srv.socket,
      emit: (e: string, p?: unknown) => { sent.push({ channel: 'v3 socket', key: e, keys: keysOf(p), text: JSON.stringify(p ?? null) }); srv.socket.emit(e, p); },
      emitWithAck: (e: string, p: unknown, t: number) => { sent.push({ channel: 'v3 socket', key: e, keys: keysOf(p), text: JSON.stringify(p ?? null) }); return srv.socket.emitWithAck(e, p, t); },
    };
    const http = {
      request: (m: string, path: string, body?: unknown, headers?: Record<string, string>) => {
        sent.push({ channel: 'v3 http', key: routeKey(m, path), keys: keysOf(body), text: JSON.stringify({ m, path, body: body ?? null, headers: headers ?? null }) });
        for (const h of Object.keys(headers ?? {})) expect(HEADERS.has(h)).toBe(true);
        return srv.http.request(m, path, body, headers);
      },
    };
    const player = new FakePlayer();
    const { FakeAccount } = require('../state/v3/__tests__/__fixtures__/fakeAccount');
    const { FakeLocal } = require('../state/v3/__tests__/__fixtures__/accountHarness');
    const account = new FakeAccount();
    account.current = { id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null };
    const local = new FakeLocal();
    const store = createAppStore({
      set: new SetClient(socket), plan: new PlanApi(http), offers: new OfferClient(socket, http), moments: new MomentsApi(http),
      learned: new LearnedApi(http), consent: new ConsentClient(http, () => 'device-1'), pulse: new PulseClient(http), player,
      account, local,
    });
    const onPhone = () => hasCanary([...local.disk.values()].join());
    const s = () => store.getState();
    const flush = async (n = 3) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };

    await s().boot();
    await s().editPlan((p: any) => ({ ...p, persistent: { ...p.persistent, setLenMin: 40 } }));
    s().tapPlate({ x: 0.3, y: -0.4 });
    s().setOwnWords(CANARY);
    expect(s().ownWords.read()).toContain('kn-canary'); // the canary is really in the field
    await s().makeSet();
    await flush();
    expect(onPhone()).toBe(true); // and really kept on the phone with the set's moment
    srv.push('body_state', { v: 3, bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null });
    await s().steer(1);
    player.finishTrack(); // the steer is "now"; an offer is never made while one waits
    await flush();
    srv.issueOffer(s().set.setId!, 'softer');
    await s().offerShown();
    await s().answerOffer(true);
    const momentId = s().set.momentId!;
    await s().endSet();
    await flush();
    await s().answerFit('fit');
    await flush();
    // H-13 (BE-843): a sentence of the receipt reported as 'other', the reason a person's own words would ride on.
    expect(await s().reportSentence('other', { momentId, sentenceKey: 'rcpt.head.down' })).toBe('sent');
    expect(srv.reports).toEqual([expect.objectContaining({ momentId, sentenceKey: 'rcpt.head.down', reason: 'other' })]);
    await s().loadMoments();
    await s().loadLearned();
    await s().forgetFacet('mood:calm');
    await s().resetLearned();
    await s().deleteMoment(momentId);
    srv.opts.failBuild = 'GENERIC'; // a set that cannot be built is saved as a note: POST /api/moments
    s().backToBoard();
    s().tapPlate({ x: -0.2, y: 0.5 });
    expect(onPhone()).toBe(false); // the deleted moment took its words
    s().setOwnWords(CANARY);
    await s().makeSet();
    await flush();
    await s().saveWithoutMusic();
    await flush();
    expect(onPhone()).toBe(true); // kept with the uploaded note, and not in its upload
    await s().withdrawConsent();
    await flush();

    assertClean(sent, 12);
    const events = new Set(sent.map((x) => x.key));
    for (const e of ['set_start', 'set_playing', 'steer_set', 'set_end', 'offer_shown', 'offer_answer', 'POST /api/moments', 'POST /api/moments/:id/report', 'POST /api/consent/withdraw']) expect(events).toContain(e);
    assertClosed(sent, (x) => (x.channel === 'v3 socket' ? V3_SOCKET[x.key] : HTTP[x.key]));
  });

  it('C3 REST: the real ApiClient behind restHttpPort, URL, headers and body as fetch receives them, for every client method', async () => {
    const { ApiClient } = require('../net/apiClient');
    const { restHttpPort } = require('../app/services');
    const { PlanApi } = require('../net/setClient');
    const { OfferClient } = require('../net/offerClient');
    const { MomentsApi } = require('../net/momentsApi');
    const { LearnedApi } = require('../net/learnedApi');
    const { ConsentClient } = require('../state/v3/consentClient');
    const { PulseClient } = require('../state/v3/pulseClient');
    typeEverywhere();

    const fetched: Array<{ url: string; method: string; headers: Record<string, string>; body: unknown }> = [];
    const fetchImpl = (async (url: string, init: any) => {
      fetched.push({ url, method: init.method, headers: { ...(init.headers ?? {}) }, body: init.body === undefined ? undefined : JSON.parse(init.body) });
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as unknown as typeof fetch;
    const api = new ApiClient({ baseUrl: 'https://api.example.test', getAccessToken: () => 'tok', refresh: async () => null, fetchImpl });
    const http = restHttpPort(api);
    const plan = { planVersion: 3, persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } };

    await new PlanApi(http).get();
    await new PlanApi(http).put(plan);
    await new PlanApi(http).set('set-1');
    await new OfferClient({ on() {}, off() {}, emit() {}, emitWithAck: async () => ({ ok: true }) }, http).features?.();
    const moments = new MomentsApi(http);
    await moments.saveNote({ taps: [{ x: 0.1, y: 0.2 }], contextKey: 'walking' });
    await moments.list();
    await moments.get('m-1');
    await moments.putAnswers('m-1', { fit: 'fit', reasons: [], howNow: null, mode: 'asked' });
    await moments.remove('m-1');
    const learned = new LearnedApi(http);
    await learned.get();
    await learned.forget('mood:calm');
    await learned.reset();
    const consent = new ConsentClient(http, () => 'device-1');
    await consent.status();
    await consent.withdraw('g0');
    await new PulseClient(http).state();

    const sent: Sent[] = fetched.map((f) => ({
      channel: 'rest', key: routeKey(f.method, new URL(f.url).pathname), keys: keysOf(f.body),
      text: JSON.stringify({ url: f.url, headers: Object.fromEntries(Object.entries(f.headers).filter(([k]) => k.toLowerCase() !== 'authorization')), body: f.body ?? null }),
    }));
    assertClean(sent, 14);
    assertClosed(sent, (x) => HTTP[x.key]);
  });

  it('C4 v2 REST singletons: the app\'s shared apiClient and the live heart-rate push, as fetch receives them', async () => {
    const { authSession } = require('../auth/session');
    const { fetchSessions } = require('../experience/history/sessionsApi');
    const { fetchPulseState } = require('../experience/pulse/pulseApi');
    const consent = require('../health/consentApi');
    const { uploadSamples } = require('../health/uploadClient');
    const watch = require('../health/watchPairingClient');
    const { getWatchToken, pushLiveHr } = require('../health/liveHrClient');
    const { reportPlaybackFailure } = require('../experience/playback/playbackFailureReporter');
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    typeEverywhere();

    const fetched: Array<{ url: string; method: string; headers: Record<string, string>; body: unknown }> = [];
    const spy = jest.spyOn(global, 'fetch').mockImplementation((async (url: any, init: any) => {
      fetched.push({ url: String(url), method: init?.method ?? 'GET', headers: { ...(init?.headers ?? {}) }, body: init?.body === undefined ? undefined : JSON.parse(init.body) });
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as any);
    try {
      await fetchSessions({ before: '2026-12-01T00:00:00.000Z', beforeId: 'abc123' }, 20);
      await fetchPulseState();
      await consent.fetchConsentStatus();
      await consent.grantConsent({ appVersion: '1.0.0', locale: 'he' });
      await consent.withdrawConsent();
      await uploadSamples([{ type: 'heart_rate', value: 72, startDate: '2026-12-22T10:00:00.000Z' }, { type: 'resting_heart_rate', value: 58, startDate: '2026-12-22T09:00:00.000Z' }]);
      await watch.fetchWatchStatus();
      await getWatchToken();
      await watch.revokeWatchPairing();
      await pushLiveHr(72, 'whr_test', new Date('2026-12-22T10:00:00.000Z'));
      reportPlaybackFailure('recording-key-1');
      await settle();
    } finally { spy.mockRestore(); }

    // The closed key lists: bodies by route, then the query keys a URL may carry. A key outside its list fails.
    const BODY: Record<string, string[]> = {
      'GET /api/sessions': [], 'GET /api/pulse/state': [], 'GET /api/consent/status': [],
      'POST /api/consent': ['appVersion', 'clientVersion', 'dataCategories', 'locale', 'purpose'],
      'POST /api/consent/withdraw': ['purpose'],
      'POST /api/integrations/health/batch': ['platform', 'samples'],
      'GET /api/integrations/watch/status': [], 'POST /api/integrations/watch/token': [], 'DELETE /api/integrations/watch/token': [],
      'POST /api/integrations/watch/hr': ['heartRate', 'ts'],
      'POST /api/discovery/playback-failed': ['recordingKey'],
    };
    const QUERY: Record<string, string[]> = { 'GET /api/sessions': ['before', 'beforeId', 'limit'], 'GET /api/consent/status': ['purpose'] };
    const SAMPLE_KEYS = ['endDate', 'startDate', 'type', 'value'];
    const sent: Sent[] = fetched.map((f) => {
      const u = new URL(f.url);
      return {
        channel: 'v2 rest', key: `${f.method} ${u.pathname}`, keys: keysOf(f.body),
        text: JSON.stringify({ url: f.url, headers: Object.fromEntries(Object.entries(f.headers).filter(([k]) => k.toLowerCase() !== 'authorization')), body: f.body ?? null }),
      };
    });
    assertClean(sent, 11);
    for (const [i, x] of sent.entries()) {
      expect({ key: x.key, known: BODY[x.key] !== undefined }).toEqual({ key: x.key, known: true });
      expect({ key: x.key, extra: x.keys.filter((k) => !BODY[x.key].includes(k)) }).toEqual({ key: x.key, extra: [] });
      const q = [...new URL(fetched[i].url).searchParams.keys()];
      expect({ key: x.key, extraQuery: q.filter((k) => !(QUERY[x.key] ?? []).includes(k)) }).toEqual({ key: x.key, extraQuery: [] });
    }
    const batch = fetched.find((f) => f.url.endsWith('/api/integrations/health/batch'))!.body as { samples: Array<Record<string, unknown>> };
    for (const sample of batch.samples) expect(Object.keys(sample).filter((k) => !SAMPLE_KEYS.includes(k))).toEqual([]);
    for (const e of ['GET /api/sessions', 'POST /api/consent', 'POST /api/integrations/health/batch', 'POST /api/integrations/watch/hr', 'POST /api/discovery/playback-failed']) expect(sent.map((x) => x.key)).toContain(e);
  });

  it('C0b a v3 client that adds a `note` field to POST /api/moments is caught by the closed key list and by the canary scan', async () => {
    const { MomentsApi } = require('../net/momentsApi');
    const sent: Sent[] = [];
    const http = {
      request: async (m: string, path: string, body?: unknown) => {
        sent.push({ channel: 'v3 http', key: routeKey(m, path), keys: keysOf(body), text: JSON.stringify({ m, path, body: body ?? null }) });
        return { ok: true as const, data: { momentId: 'm1' } };
      },
    };
    class PlantedMoments extends MomentsApi {
      constructor(port: unknown) { super(port); }
      // The shape a careless change would take: the typed note rides along on the moment.
      saveNote(m: any) { return http.request('POST', '/api/moments', { clientId: 'c', clientAt: 't', taps: [], contextKey: null, note: CANARY, ...m }); }
    }
    await new MomentsApi(http).saveNote({ taps: [{ x: 0.1, y: 0.2 }], contextKey: null });
    expect(() => { assertClean(sent, 1); assertClosed(sent, (x) => HTTP[x.key]); }).not.toThrow(); // the real client passes both checks
    sent.length = 0;
    await new PlantedMoments(http).saveNote({ taps: [{ x: 0.1, y: 0.2 }], contextKey: null });
    expect(sent.map((x) => x.key)).toEqual(['POST /api/moments']);
    expect(() => assertClosed(sent, (x) => HTTP[x.key])).toThrow();   // the closed key list fails on the extra `note` key
    expect(() => assertClean(sent, 1)).toThrow();                     // and so does the canary scan on its value
  });

  it('TEXT_STORES is complete: no non-test file implements the session port\'s note, so there is no further store to type into', () => {
    const fs = require('fs');
    const path = require('path');
    const root = path.resolve(__dirname, '..');
    const walk = (d: string, out: string[] = []): string[] => {
      for (const n of fs.readdirSync(d)) {
        const p = path.join(d, n);
        if (fs.statSync(p).isDirectory()) { if (n !== '__tests__' && n !== '__fixtures__') walk(p, out); } else if (/\.tsx?$/.test(n)) out.push(p);
      }
      return out;
    };
    const implementers = walk(root).filter((f) => !f.endsWith(path.join('app', 'ports', 'session.ts')))
      .filter((f) => /\bsetNote\s*\([^)]*\)\s*(?::[^={;]+)?\{|\bsetNote\s*:|\bsetNote\s*=\s*(?:async\s*)?\(/.test(fs.readFileSync(f, 'utf8')))
      .map((f: string) => path.relative(root, f));
    expect(implementers).toEqual([]); // an adapter appeared: add its store to TEXT_STORES
  });

  it('C0 the canary check can fail: a client that smuggles the text through a computed key is caught', () => {
    // The detector's own control: the shapes the name scan misses. Each must be flagged.
    const computed = { ['text' + 'Prompt']: CANARY };
    const nested = { taps: [], meta: { a: [{ b: CANARY }] } };
    const spread = { ...{ x: 1 }, ...JSON.parse(JSON.stringify({ [`k${1}`]: CANARY })) };
    for (const payload of [computed, nested, spread]) expect(hasCanary(JSON.stringify(payload))).toBe(true);
    expect(hasCanary(JSON.stringify({ taps: [{ x: 0.1, y: 0.2 }], activity: null }))).toBe(false);
  });
});
