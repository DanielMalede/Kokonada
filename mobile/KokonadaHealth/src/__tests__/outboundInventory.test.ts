// MB-492 (owner ruling 2026-12-22, round 4, item 4-1): the inventory behind the runtime canary
// (noTypedTextRuntimeCanary.test.ts). A canary drives only the clients it knows; a new client would pass it by
// never being driven. So this test lists every outbound call site in the app's source (tests excluded) against a
// closed list: each file is either driven by a named canary case (Cn, which must exist in the canary file) or
// carries a recorded exemption with its reason. A file with an outbound primitive and no entry fails here until
// someone adds a canary case or writes down why it needs none; an entry whose file no longer has a primitive
// fails too, so the list cannot rot.
//
// The primitives: fetch( · globalThis/window/global .fetch or ['fetch'] · a bare `fetch` reference or alias
// (`const f = fetch`, `x ?? fetch`) · an alias of the global object itself · io( · new ApiClient · restHttpPort( ·
// the shared apiClient's callers (apiGet, apiPost, apiDelete, apiClient, api.send, rest.get/post/delete/send) · the
// HttpPort (http.request) · a generic .post/.put/.patch( call in a file that imports from net/ or app/ports/ · a
// socket emit (socket.emit, emitWithAck, sendAcked) · native modules (NativeModules, TurboModuleRegistry,
// requireNativeModule, NativeEventEmitter, requireNativeComponent) · Linking.openURL/openSettings/sendIntent ·
// XMLHttpRequest, WebSocket, axios, sendBeacon, EventSource.
//
// MB-494 (SA-V2NT-3): the check is per file AND per primitive count. Each entry records how many hits of each
// kind its file has today, and the test fails when a file gains a kind or a hit, so a listed file cannot add a
// call site unnoticed: the person who adds one raises the count here and says why in the entry. The scan reads
// .ts, .tsx, .js, .jsx and .mjs under src and modules, plus App.tsx and the root index*.js. C0-style control
// cases below plant each bypass shape in a fixture and expect the detector to hit.
import * as fs from 'fs';
import * as path from 'path';

const APP = path.resolve(__dirname, '..', '..');

type Hits = Record<string, number>;
type Entry = ({ case: string } | { exempt: string }) & { hits: Hits };
const C = (id: string, hits: Hits = {}): Entry => ({ case: id, hits });
const X = (reason: string, hits: Hits = {}): Entry => ({ exempt: reason, hits });

const LINK = 'Opens a fixed https or store URL in the phone\'s own browser or store; no user data is in it';
const GET_ONLY = 'Fixed routes with no request body and no query built from input (GET status, POST connect-token with no body, DELETE disconnect)';

export const OUTBOUND: Record<string, Entry> = {
  // The v2 socket and the socket factory (v2 and v3).
  'src/net/socketClient.ts': C('C1', { socketEmit: 8 }),
  'src/net/socketFactory.ts': C('C1', { socket: 2, socketEmit: 2 }),
  // The v3 clients over the AckSocket and the HttpPort, and their wiring.
  'src/net/setClient.ts': C('C2', { httpPort: 3, socketEmit: 7 }),
  'src/net/offerClient.ts': C('C2', { httpPort: 1, socketEmit: 2 }),
  'src/net/momentsApi.ts': C('C2', { httpPort: 5 }),
  'src/net/learnedApi.ts': C('C2', { httpPort: 3 }),
  'src/state/v3/consentClient.ts': C('C2', { httpPort: 2 }),
  'src/state/v3/pulseClient.ts': C('C2', { httpPort: 1 }),
  'src/app/productionServices.ts': C('C2', { rest: 1, socketEmit: 2 }),
  // The REST client itself, and the adapter from it to the HttpPort.
  'src/net/apiClient.ts': C('C3', { apiClient: 1, fetchRef: 2, rest: 3, verbCall: 1 }),
  'src/app/services.ts': C('C3', { apiClient: 2, rest: 4, verbCall: 1 }),
  // The shared apiClient's v2 callers and the live heart-rate push.
  'src/experience/history/sessionsApi.ts': C('C4', { rest: 2 }),
  'src/experience/pulse/pulseApi.ts': C('C4', { rest: 2 }),
  'src/health/consentApi.ts': C('C4', { rest: 5 }),
  'src/health/uploadClient.ts': C('C4', { rest: 2 }),
  'src/health/watchPairingClient.ts': C('C4', { rest: 4 }),
  'src/health/liveHrClient.ts': C('C4', { fetch: 1, rest: 2 }),
  'src/experience/playback/playbackFailureReporter.ts': C('C4', { rest: 3, verbCall: 1 }),
  // Recorded exemptions.
  'src/auth/auth.ts': X('The Google sign-in exchange: the body is the Google id token and fixed client fields (platform, client); it reads no text store', { fetch: 2 }),
  'src/auth/session.ts': X('The token refresh and logout plane: the body is the session\'s own refresh token and nothing else; it reads no text store', { fetch: 1 }),
  'src/auth/accountApi.ts': X('The account forms (sign-up, sign-in, reset, code, step-up, deletion): credentials and codes the person types into those forms, sent to the account routes; none is free text and none comes from a text store', { rest: 5 }),
  'src/experience/connect/ConnectServicesScreen.tsx': X(GET_ONLY, { rest: 2 }),
  'src/experience/profile/profileController.ts': X(GET_ONLY + '; account deletion is a DELETE with no body', { rest: 10 }),
  'src/experience/profile/profileServices.ts': X(GET_ONLY + '; the logout body is the session\'s own refresh token', { rest: 8 }),
  'src/prodBootstrap.ts': X('Boot reads: GET /api/auth/me and GET /api/integrations/status, no body', { rest: 6 }),
  'src/app/deviceServices.ts': X(GET_ONLY, { rest: 3 }),
  'src/app/accountServices.ts': X('Opens the phone\'s mail app with the support details (app and Android version) for the person to read and send from their own mail client; it reads no text store and sends nothing through our server', { linking: 2 }),
  'src/app/productionDevice.ts': X(LINK + ' (the Spotify connect and Health Connect links)', { linking: 2 }),
  'src/experience/player/spotifyLinkBack.ts': X(LINK + ' (the Spotify app, its store listing)', { linking: 9 }),
  'src/experience/profile/ProfileScreen.tsx': X(LINK + ' (the Spotify sign-in page)', { linking: 1 }),
  'src/health/healthConnect.ts': X(LINK + ' (the Health Connect store listing)', { linking: 2 }),
  'src/legal/PrivacyPolicyLink.tsx': X(LINK + ' (the privacy policy)', { linking: 1 }),
  'src/native/nativeModule.ts': X('The loader for the app\'s own native modules (BLE strap, Health Connect, notifications, lock, outbox): device APIs on the phone, no network, and none takes a typed prompt', { native: 2 }),
  'modules/spotify-remote/src/index.ts': X('IPC to the Spotify app on the phone (track URIs and playback commands); the app talks to Spotify, not to our server, and carries no typed text', { native: 6 }),
  'modules/spotify-remote/src/NativeSpotifyRemote.ts': X('The same Spotify App Remote module spec: device IPC, no network of ours, no typed text', { native: 2 }),
  'src/state/v3/appStore.ts': C('C2', { verbCall: 1 }),
  'src/testing/api.ts': X('A test helper: a fetch-shaped fake API that answers scripted routes; it makes no request and is not shipped behaviour', { fetchRef: 2 }),
  'src/testing/motion.ts': X('A test helper that reads RN\'s NativeAnimatedModule to settle animations; it is not shipped behaviour and sends nothing', { native: 1 }),
};

/** A source's code with its comments removed (the same view the detector and the control cases use). */
export const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

// Each pattern is global: the detector counts hits, not presence.
export const PRIMITIVES: Record<string, RegExp> = {
  fetch: /(?<![\w.$])(?<!private )(?<!public )(?<!async )(?<!static )fetch\(/g,
  // MB-494: globalThis.fetch, window.fetch, global.fetch, self.fetch and the computed form globalThis['fetch'].
  globalFetch: /\b(?:globalThis|window|global|self)\s*(?:\.\s*fetch\b|\[\s*['"`]fetch['"`]\s*\])/g,
  // MB-494: a bare `fetch` that is not called here: an alias (`const f = fetch`), a default (`impl ?? fetch`), an argument.
  fetchRef: /(?<![\w.$'"`])fetch(?![\w$(:'"`]|\?:)/g,
  // MB-494: the global object itself aliased, so `.fetch` is never written: `const g = globalThis`, `const { fetch: f } = globalThis`.
  globalAlias: /(?<![<>=!])=\s*(?:globalThis|window|global|self)\s*(?=[;,)\n}]|$)|Reflect\.get\(\s*(?:globalThis|window|global|self)\b/g,
  socket: /(?<![\w.$])io\(/g,
  apiClient: /new ApiClient\b|restHttpPort\(/g,
  rest: /\b(apiGet|apiPost|apiDelete)\b|import\s*\{[^}]*\bapiClient\b[^}]*\}\s*from|\b(?:api|rest)\.(?:get|post|delete|send)\b|\.send</g,
  httpPort: /\bhttp\.request[<(]/g,
  // MB-494: a generic write verb in a file that imports from net/ or app/ports/ (see detect): any client object, whatever its name.
  verbCall: /\.(?:post|put|patch)\s*(?:<[^>(]*>)?\(/g,
  socketEmit: /\bsocket\??\.(?:emit|emitWithAck)\(|\bsendAcked\(/g,
  native: /\b(?:NativeModules|TurboModuleRegistry|requireNativeModule|NativeEventEmitter|requireNativeComponent)\b/g,
  linking: /\bLinking\.(?:openURL|openSettings|sendIntent)\b/g,
  other: /\bXMLHttpRequest\b|new WebSocket\b|\baxios\b|sendBeacon|\bEventSource\b/g,
};

const NET_IMPORT = /from\s+['"](?:\.{1,2}\/)+(?:net|app\/ports)\//;
const NET_DIRS = /^src\/(?:net|app\/ports)\//;

/** The hits of every primitive in one file's source. `file` is relative to the app, for the net/ and app/ports/ rule. */
export function detect(source: string, file = ''): Hits {
  const code = stripComments(source);
  const inNet = NET_DIRS.test(file) || NET_IMPORT.test(code);
  const out: Hits = {};
  for (const [kind, re] of Object.entries(PRIMITIVES)) {
    if (kind === 'verbCall' && !inNet) continue;
    const n = [...code.matchAll(re)].length;
    if (n > 0) out[kind] = n;
  }
  return out;
}

const SKIP_DIRS = new Set(['__tests__', 'node_modules', '__fixtures__']);
const SOURCE = /\.(?:tsx?|jsx?|mjs)$/;
function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) { if (!SKIP_DIRS.has(name)) walk(p, out); }
    else if (SOURCE.test(name) && !/\.d\.ts$/.test(name)) out.push(p);
  }
  return out;
}

/** Every source file the app ships code from: src, modules, App.tsx and the root index*.js entry points. */
export function appFiles(root: string): string[] {
  const roots = fs.existsSync(root) ? fs.readdirSync(root).filter((n) => /^index.*\.(?:jsx?|mjs|tsx?)$/.test(n) || n === 'App.tsx').map((n) => path.join(root, n)) : [];
  return [...walk(path.join(root, 'src')), ...walk(path.join(root, 'modules')), ...roots];
}

export function scan(root: string): Map<string, Hits> {
  const found = new Map<string, Hits>();
  for (const f of appFiles(root)) {
    const rel = path.relative(root, f).replace(/\\/g, '/');
    const hits = detect(fs.readFileSync(f, 'utf8'), rel);
    if (Object.keys(hits).length) found.set(rel, hits);
  }
  return found;
}

describe('outbound inventory (MB-492, MB-494): every outbound call site is driven by a canary case or has a recorded exemption', () => {
  const found = scan(APP);

  it('the scan sees the call sites it is meant to guard', () => {
    for (const f of ['src/net/socketClient.ts', 'src/net/socketFactory.ts', 'src/net/apiClient.ts', 'src/app/services.ts', 'src/auth/auth.ts', 'src/health/liveHrClient.ts', 'src/net/setClient.ts']) {
      expect(found.has(f)).toBe(true);
    }
    expect(found.get('src/auth/auth.ts')).toHaveProperty('fetch');
    expect(found.get('src/net/socketFactory.ts')).toHaveProperty('socket');
  });

  it('every file with an outbound primitive has an entry: a new client fails here until a canary case or an exemption is added', () => {
    const unlisted = [...found.entries()].filter(([f]) => !(f in OUTBOUND)).map(([f, hits]) => `${f} (${Object.keys(hits).join(', ')})`);
    expect(unlisted).toEqual([]);
  });

  it('every entry still has an outbound primitive: a stale entry fails', () => {
    expect(Object.keys(OUTBOUND).filter((f) => !found.has(f))).toEqual([]);
  });

  it('a listed file may not gain a primitive kind or a hit: the counts recorded here are a ceiling (MB-494)', () => {
    const grew: string[] = [];
    for (const [file, hits] of found) {
      const allowed = OUTBOUND[file]?.hits ?? {};
      for (const [kind, n] of Object.entries(hits)) if (n > (allowed[kind] ?? 0)) grew.push(`${file}: ${kind} ${allowed[kind] ?? 0} -> ${n}`);
    }
    expect(grew).toEqual([]);
  });

  it('every case entry names a canary case that exists, and every exemption gives a reason', () => {
    const canary = fs.readFileSync(path.join(APP, 'src/__tests__/noTypedTextRuntimeCanary.test.ts'), 'utf8');
    const bad: string[] = [];
    for (const [file, e] of Object.entries(OUTBOUND)) {
      if ('case' in e) { if (!new RegExp(`\\bit\\('${e.case} `).test(canary)) bad.push(`${file}: no canary case ${e.case}`); }
      else if (e.exempt.trim().length < 40) bad.push(`${file}: the exemption gives no real reason`);
    }
    expect(bad).toEqual([]);
  });
});

// Controls: each bypass shape is planted in a fixture and the detector must hit it. A detector that goes blind to
// one of these would let a client through the inventory.
describe('outbound inventory controls (MB-494): every bypass shape is detected', () => {
  const kinds = (code: string, file = 'src/x/client.ts') => Object.keys(detect(code, file)).sort();

  it.each([
    ['a plain fetch call', "const r = await fetch('https://x.test', { method: 'POST', body });", 'fetch'],
    ['globalThis.fetch', "await globalThis.fetch('https://x.test');", 'globalFetch'],
    ['window.fetch', "await window.fetch('https://x.test');", 'globalFetch'],
    ['global.fetch', "await global.fetch('https://x.test');", 'globalFetch'],
    ['a spaced globalThis . fetch', "await globalThis\n  .fetch('https://x.test');", 'globalFetch'],
    ["a computed globalThis['fetch']", "await globalThis['fetch']('https://x.test');", 'globalFetch'],
    ['an aliased fetch', "const send = fetch;\nawait send('https://x.test');", 'fetchRef'],
    ['a defaulted fetch', 'const impl = deps.impl ?? fetch;', 'fetchRef'],
    ['fetch passed as an argument', 'run(fetch, body);', 'fetchRef'],
    ['a bound global fetch', "const f = globalThis.fetch.bind(globalThis);", 'globalFetch'],
    ['the global object aliased', 'const g = globalThis;\nawait g.fetch(url);', 'globalAlias'],
    ['fetch destructured from the global', "const { fetch: f } = globalThis;\nawait f(url);", 'globalAlias'],
    ['Reflect.get on the global', "const f = Reflect.get(globalThis, 'fetch');", 'globalAlias'],
    ['a socket.io client', "const s = io('https://x.test');", 'socket'],
    ['XMLHttpRequest', 'const x = new XMLHttpRequest();', 'other'],
    ['a WebSocket', "const w = new WebSocket('wss://x.test');", 'other'],
    ['sendBeacon', "navigator.sendBeacon('/x', body);", 'other'],
    ['a native module', "NativeModules.Net.post('x');", 'native'],
    ['a socket emit', "socket.emit('x', body);", 'socketEmit'],
  ])('%s', (_label, code, kind) => {
    expect(kinds(code)).toContain(kind);
  });

  it('a generic .post/.put/.patch call is a hit in a file that imports from net/ or app/ports/, and only there', () => {
    const imports = "import { HttpPort } from '../app/ports/http';\n";
    for (const call of ['client.post(path, body);', 'this.api.put<T>(path, body);', 'thing.patch(path, body);']) {
      expect(kinds(imports + call)).toContain('verbCall');
      expect(kinds("import { net } from '../../net/apiClient';\n" + call)).toContain('verbCall');
      expect(kinds(call, 'src/net/newClient.ts')).toContain('verbCall'); // inside net/ itself
      expect(kinds(call, 'src/app/ports/newPort.ts')).toContain('verbCall');
      expect(kinds(call, 'src/experience/other.ts')).not.toContain('verbCall'); // no net/ import: array/store methods are not clients
    }
  });

  it('the scan reads .js, .jsx and .mjs files, App.tsx and the root index*.js', () => {
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'kn-inv-'));
    try {
      fs.mkdirSync(path.join(dir, 'src', 'net'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'modules', 'm', 'src'), { recursive: true });
      const call = "export const send = () => fetch('https://x.test');\n";
      for (const f of ['src/net/a.js', 'src/net/b.jsx', 'src/net/c.mjs', 'modules/m/src/d.mjs', 'App.tsx', 'index.js', 'index.lab.js']) fs.writeFileSync(path.join(dir, f), call);
      fs.writeFileSync(path.join(dir, 'src', 'net', 'ignored.d.ts'), call);
      expect([...scan(dir).keys()].sort()).toEqual(['App.tsx', 'index.js', 'index.lab.js', 'modules/m/src/d.mjs', 'src/net/a.js', 'src/net/b.jsx', 'src/net/c.mjs']);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  it('a hit count that grows on a listed file is caught, and a count that shrinks is not', () => {
    const base: Hits = { fetch: 1 };
    const grows = (now: Hits) => Object.entries(now).some(([k, n]) => n > (base[k] ?? 0));
    expect(grows({ fetch: 2 })).toBe(true);
    expect(grows({ fetch: 1, fetchRef: 1 })).toBe(true);
    expect(grows({ fetch: 1 })).toBe(false);
    expect(grows({})).toBe(false);
  });
});
