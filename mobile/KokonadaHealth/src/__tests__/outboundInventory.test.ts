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
// .ts, .tsx, .js, .jsx and .mjs under src and modules, plus App.tsx and the root index*.js. Control cases below plant
// each bypass shape in a fixture and expect the detector to hit it.
//
// MB-515 (SA-V2NT-5): the detector reads the source through the TypeScript parser (src/testing/guards/sourceFiles),
// not only a regex: comments are found by the parser (a // inside a string or a {/* */} in JSX is read right), and the
// shapes a text scan cannot see are parsed: a read of fetch off any object ((x as any).fetch, x?.fetch, x['fetch'],
// { fetch } destructured), Function('return this'), require() and import() of net/ and app/ports/, a socket.io-client
// or ws import under any name and new Manager(), the generic verbs post/put/patch/get/delete/send/request on any
// client object in a file in or importing net/ or app/ports/, and an Image source { uri }.
//
// MB-516 (SA-V2NT-6): the exemptions that say 'fixed routes' are held to the exact calls in PINNED_CALLS.
import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { moduleSpecifiers, parseSource } from '../testing/guards/sourceFiles';

const APP = path.resolve(__dirname, '..', '..');

type Hits = Record<string, number>;
type Entry = ({ case: string } | { exempt: string }) & { hits: Hits };
const C = (id: string, hits: Hits = {}): Entry => ({ case: id, hits });
const X = (reason: string, hits: Hits = {}): Entry => ({ exempt: reason, hits });

const LINK = 'Opens a fixed https or store URL in the phone\'s own browser or store; no user data is in it';
const GET_ONLY = 'Fixed routes with no request body and no query built from input (GET status, POST connect-token with no body, DELETE disconnect)';

export const OUTBOUND: Record<string, Entry> = {
  // The v2 socket and the socket factory (v2 and v3).
  'src/net/socketClient.ts': C('C1', { socketEmit: 8, verbCall: 8 }),
  'src/net/socketFactory.ts': C('C1', { socket: 2, socketEmit: 2, socketImport: 1 }),
  // The v3 clients over the AckSocket and the HttpPort, and their wiring.
  'src/net/setClient.ts': C('C2', { httpPort: 3, socketEmit: 7, verbCall: 4 }),
  'src/net/offerClient.ts': C('C2', { httpPort: 1, socketEmit: 2, verbCall: 1 }),
  // 7: the seventh is H-61, a DELETE by the note's own client id; no body and no typed text (MB-780).
  'src/net/momentsApi.ts': C('C2', { httpPort: 8, verbCall: 8 }), // 8th: report (H-13, BE-843), driven in C2
  'src/net/learnedApi.ts': C('C2', { httpPort: 3, verbCall: 3 }),
  'src/state/v3/consentClient.ts': C('C2', { httpPort: 2, verbCall: 2 }),
  'src/state/v3/pulseClient.ts': C('C2', { httpPort: 1, verbCall: 1 }),
  // MB-625: the third emit is the heart-rate sender's, handed the services' own closable socket (no text in it).
  'src/app/productionServices.ts': C('C2', { rest: 1, socketEmit: 3, verbCall: 2 }),
  // MB-625: the heart-rate sender. Its one emit is biometric_push (S-14) with a closed payload: the source, a bpm, the
  // time it was measured and the warm-up flag. It reads no text store and sends no typed text; the other verb is a
  // listener set's own delete.
  'src/app/hrSendProduction.ts': X('No call of its own: it binds the sender (hrSend.ts) to the lane, the tap and the Health Connect reader; its one verb is a listener set\'s own delete', { verbCall: 1 }),
  'src/app/hrSend.ts': X('biometric_push only: { source, raw: { bpm, sampleAt, settled } } built from a strap reading or a Health Connect record; no text store is read and no typed text is sent', { socketEmit: 1, verbCall: 2 }),
  // The REST client itself, and the adapter from it to the HttpPort.
  'src/net/apiClient.ts': C('C3', { fetchRef: 2, apiClient: 1, rest: 3, verbCall: 9 }),
  'src/app/services.ts': C('C3', { apiClient: 2, rest: 1, verbCall: 1 }),
  // The shared apiClient's v2 callers and the live heart-rate push.
  'src/experience/history/sessionsApi.ts': C('C4', { rest: 2 }),
  'src/experience/pulse/pulseApi.ts': C('C4', { rest: 2 }),
  'src/health/consentApi.ts': C('C4', { rest: 5 }),
  'src/health/uploadClient.ts': C('C4', { rest: 2 }),
  'src/health/watchPairingClient.ts': C('C4', { rest: 4 }),
  'src/health/liveHrClient.ts': C('C4', { fetch: 1, rest: 2 }),
  'src/experience/playback/playbackFailureReporter.ts': C('C4', { rest: 3, verbCall: 1 }),
  // Recorded exemptions.
  'src/auth/auth.ts': X('The Google sign-in exchange: the body is the Google id token and fixed client fields (platform, client); it reads no text store', { fetch: 2, verbCall: 1 }),
  'src/auth/session.ts': X('The token refresh and logout plane: the body is the session\'s own refresh token and nothing else; it reads no text store', { fetch: 1 }),
  'src/auth/accountApi.ts': X('The account forms (sign-up, sign-in, reset, code, step-up, deletion): credentials and codes the person types into those forms, sent to the account routes; and the logout of the session a password reset answers with, whose body is that session\'s own refresh token; none is free text and none comes from a text store', { rest: 6, verbCall: 5 }),
  'src/experience/connect/ConnectServicesScreen.tsx': X(GET_ONLY, { rest: 2, verbCall: 1 }),
  'src/experience/profile/profileController.ts': X(GET_ONLY + '; account deletion is a DELETE with no body', { rest: 10 }),
  'src/experience/profile/profileServices.ts': X(GET_ONLY + '; the logout body is the session\'s own refresh token', { rest: 8 }),
  'src/prodBootstrap.ts': X('Boot reads: GET /api/auth/me and GET /api/integrations/status, no body', { rest: 6 }),
  'src/app/versionPort.ts': X('UI-820 the version gate: one GET /health (a single address, no body, no header of ours, no credential; the answer is the same for everyone) read for two numbers, and the app\'s own Google Play page (market://details?id=com.kokonadahealth, or the same page on https://play.google.com) opened in the phone\'s store; the native outbox\'s list is read for the kinds of what is waiting. It reads no text store and sends no user data', { rest: 2, linking: 2, verbCall: 1 }),
  'src/app/PebbleEntry.tsx': X('The v3 start (MB-441): GET /api/auth/me and GET /api/integrations/status, no body', { rest: 3 }),
  'src/app/accountPort.ts': X('The v3 sign-out: the logout body is the session\'s own refresh token and nothing else, as the v2 sign-out; and GET /me with no body, for the address Google\'s window is compared with; it reads no text store', { rest: 2, verbCall: 2 }),
  'src/app/deviceServices.ts': X(GET_ONLY + '; open() hands the phone\'s link opener only fixed addresses (the Play listing, open.spotify.com, Spotify\'s own web page for an item) or a Spotify track, album or playlist address that passed the item check: no person\'s data is in any of them', { rest: 3 }),
  'src/app/accountServices.ts': X('Opens the phone\'s mail app with the support details (app and Android version) for the person to read and send from their own mail client; it reads no text store and sends nothing through our server', { linking: 2 }),
  'src/app/productionDevice.ts': X('The phone\'s generic link opener (Linking.openURL) and its settings opener: it opens whatever URL deviceServices hands it. Every URL is fixed except one, the Spotify connect link, which is the backend address with the one-time connect token from POST /api/integrations/connect-token and returnTo=app in its query (?ct=<token>&returnTo=app); the token is a credential the server issued, never typed text, and it reads no text store. The exact open() calls are pinned in PINNED_CALLS', { linking: 2 }),
  'src/experience/player/spotifyLinkBack.ts': X(LINK + ' (the Spotify app, its store listing)', { linking: 9 }),
  'src/experience/profile/ProfileScreen.tsx': X(LINK + ' (the Spotify sign-in page); the avatar is an Image source the phone loads from the picture URL the account holds, a GET with no body and nothing typed', { linking: 1, imageUri: 1 }),
  'src/health/healthConnect.ts': X(LINK + ' (the Health Connect store listing)', { linking: 2 }),
  'src/design/pg/glass/FrostLayer.tsx': X('The frosted picture behind a sheet: our own screen, captured and blurred in memory and handed to Image as a data:image/png URI (frost.ts), so nothing is requested and nothing leaves the phone. The layer refuses any other address; GlassPanel.test.tsx pins that with http, https, file and content addresses', { imageUri: 1 }),
  'src/legal/PrivacyPolicyLink.tsx': X(LINK + ' (the privacy policy)', { linking: 1 }),
  'src/pages/P13/v3/AppErrorBoundary.tsx': X('The crash screen\'s report button opens the phone\'s mail app with a mailto: the person reads and sends it from their own mail client; its body is the crash code, the app version and the phone model (reportMail.ts), never typed text or a store. No address is set yet, so the button is not drawn', { linking: 1 }),
  'src/pages/P13/v3/crashOffline.ts': X('The crash screen\'s offline line asks the phone\'s own Kotlin connectivity module whether there is a connection (isOnline) and listens for its change event; it is a device-side read that sends nothing at all, no typed text, id, health value or any other data of the person goes out, and it is read directly (not through the facade) so the screen that shows when the app failed imports nothing that can be what failed', { native: 2 }),
  'src/native/nativeModule.ts': X('The loader that looks up the app\'s own Kotlin modules by name (NativeModules); it sends nothing itself, but what a module does on the other side is the module\'s own, so every file that calls nativeModule() has its own entry below (RA-11)', { native: 2, nativeCall: 1 }),
  'src/native/outbox.ts': X('N-02 Outbox: the app hands the native worker (Kotlin OutboxModule, WorkManager) queued consent-withdraw, moment-delete and account-delete items and BACKEND_URL, and THE WORKER SENDS THEM over HTTP to the backend after the JS host is gone. The items are the three kinds whose keys are pinned in OUTBOX_ITEM_KEYS (ids, a grant or moment id, a time, a device id, and `tried` for a deletion, which stays on the phone), none comes from a text store, and the module drops any other field', { nativeCall: 1 }),
  'src/native/appLock.ts': X('N-04 AppLock: the Kotlin BiometricPrompt for the Kokonada lock; it asks the phone to authenticate and answers ok, cancel or error; no request, no body', { nativeCall: 1 }),
  'src/native/background.ts': X('N-01 Background: the set\'s foreground service and ongoing notification; every visible string comes from the JS catalog and nothing is sent anywhere', { nativeCall: 1 }),
  'src/native/power.ts': X('UI-705 Power: asks a Kotlin module of ours whether the phone is in battery saver and listens for the change; one boolean comes in, nothing goes out', { nativeCall: 1 }),
  'src/native/signals.ts': X('N-12 Signals: asks a Kotlin module of ours what the phone knows of the music (a call, headphones out, another app\'s sound, any sound at all, how the last run of the app ended); closed words and booleans come in, from a debug build also a count of players without names, one boolean and a number of ms go to the module, nothing goes to a server', { nativeCall: 1 }),
  'src/native/clipboard.ts': X('N-13 Clipboard: hands a Kotlin module of ours one plain text to put on the phone\'s clipboard when the person presses "copy" (the support address, or the version, phone model and Android version); nothing is read back and nothing goes to a server', { nativeCall: 1 }),
  'src/native/frostCopy.ts': X('N-15 Frost: asks a Kotlin module of ours for a small copy of our own window (PixelCopy) for the glass behind a sheet; the cells come back as ints in memory, nothing is sent, written or kept, and no server is involved', { nativeCall: 1 }),
  'src/native/mail.ts': X('N-14 Mail: asks a Kotlin module of ours whether the phone has a mail inbox, and opens it when the person presses the link; two booleans come in, and nothing is handed to the mail app or to a server', { nativeCall: 1 }),
  'src/native/connectivity.ts': X('MB-548 Connectivity: asks a Kotlin module of ours whether the phone has a connection and listens for the change; one boolean comes in, nothing goes out', { nativeCall: 1 }),
  'src/native/secure.ts': X('N-03 Secure: the window FLAG_SECURE and the recents screenshot switches (setSecure, setRecentsHidden); a boolean to the window manager, no request', { nativeCall: 1 }),
  'src/native/share.ts': X('N-09 Share: hands the Kotlin module the finished picture of a moment (a PNG whose card holds the points and, only if chosen, the mood word and the date) to save in the phone\'s photos or to open the system share sheet, where the person picks the app that gets it; nothing goes to our server, and the card\'s model refuses any text that is not a mood word or a date', { nativeCall: 1 }),
  'src/native/installation.ts': X('N-10 Installation: asks the Kotlin module for this phone\'s installation id, public key, model name and a signature over the server\'s nonce; they go to our server with the sign-in (H-51) and nowhere else, the private key never leaves AndroidKeyStore, and no text store is read', { nativeCall: 1 }),
  'src/native/exportFile.ts': X('N-11 ExportFile: hands the Kotlin module the server\'s export answer and the page made from it to keep, and at saving or sharing the journal of this phone to add to both; the files go where the person picks (the system folder picker or share sheet), nothing goes to our server and no HTTP is made there', { nativeCall: 1 }),
  'src/pages/P9/v3/share/ShareMoment.tsx': X('The preview of the shared picture: a data:image/png URI drawn on the phone and held in memory, so nothing is requested', { imageUri: 1 }),
  'src/native/strap.ts': X('N-05 Strap: the CompanionDeviceManager picker for a Bluetooth heart-rate device; it associates a device on the phone and sends nothing to a server', { nativeCall: 1 }),
  'src/app/setService.ts': X('tokens.get(setId) on an in-memory Map of the running set\'s offer tokens; it hands the native service what it needs on the phone and requests nothing itself', { verbCall: 1 }),
  'src/pages/P3/v3/PlayingParts.tsx': X('The playing screen\'s cover Image source={{ uri }}: the phone loads the album art from the Spotify image URL the server passed on (https://i.scdn.co only, trackArt.js), a GET with no body and no typed text', { imageUri: 1 }),
  'src/pages/P2/v3/MiniPlayer.tsx': X('The mini player\'s cover Image source={{ uri }}: the same Spotify image URL the playing screen draws (https://i.scdn.co only, artOf), a GET with no body and no typed text', { imageUri: 1 }),
  'src/pages/P3/v3/PlayingSheets.tsx': X('The up-next list\'s cover Image source={{ uri }}: the same Spotify image URL (https://i.scdn.co only), a GET with no body and no typed text', { imageUri: 1 }),
  'src/pages/P8/v3/PlayedList.tsx': X('The covers in the list of a past moment, Image source={{ uri }}: the same Spotify image URL (https://i.scdn.co only, trackArt.js), a GET with no body and no typed text', { imageUri: 1 }),
  'src/pages/P9/v3/MusicScreen.tsx': X('Opens the phone\'s own settings for the app (Linking.openSettings, the battery row); no URL and no data', { linking: 1 }),
  'src/app/spotifyPlayer.ts': X('subs.delete(cb), sounds.delete(cb), demands.delete(cb) and unpaused.delete(cb) on four Sets of in-memory listeners (the last, MB-849: who is told that Spotify was not paused after the last song; it is called with no argument), and get/delete on two in-memory Maps of the player machine (its running timers, its app references), and get on one in-memory WeakMap (MB-889: which player may close the link); the player talks to the Spotify app, not to our server; no body', { verbCall: 10 }),
  'src/state/v3/accountSlice.ts': X('const { svc, set, get, ... } = c destructures the store\'s own state getter and setter from the slice context; state access, not a request', { verbCall: 1 }),
  'modules/spotify-remote/src/index.ts': X('IPC to the Spotify app on the phone (track URIs and playback commands); the app talks to Spotify, not to our server, and carries no typed text', { native: 6 }),
  'modules/spotify-remote/src/NativeSpotifyRemote.ts': X('The same Spotify App Remote module spec: device IPC, no network of ours, no typed text', { native: 2 }),
  // 16: the words kept on this phone (WordsStore.get, no request), the moment read again for a retune (GET, no body), and five
  // missed.delete(...) on the in-memory Set of start reads still to ask again (orphan, consent twice, features, spotify; no request). The
  // 16th is onTheWay.delete(clientId) on the in-memory Set of notes being sent now (MB-737); the send itself is momentsApi's.
  // The 17th is missed.delete('plan') on that same Set (MB-802). The 18th is arrived.get(clientId) on the in-memory Map of the notes
  // that went up in this run, client id to moment id (MB-820). The 19th and 20th are missed.delete('moments') on that same Set: the start's
  // own read of the archive's first page, made through MomentsApi.list like the archive's; no request, no body.
  'src/state/v3/appStore.ts': C('C2', { verbCall: 20 }),
  // MB-515: files the AST scan found that the text scan could not. Each is read and recorded.
  'src/auth/authSession.ts': X('listeners.delete(listener) on a Set of in-memory session listeners; no request, no body', { verbCall: 1 }),
  'src/health/healthLane.ts': X('listeners.delete(l) on a Set of in-memory lane listeners; no request, no body', { verbCall: 1 }),
  'src/onboarding/accountOnboarding.ts': X('seen.get(uid) and seen.delete(uid) on an in-memory Map of accounts that saw onboarding; no request, no body', { verbCall: 3 }),
  'src/health/healthSync.ts': X('deps.fetch is the injected reader of the phone\'s own Health Connect history (default fetchSixMonthHistory); it does not touch the network, and the upload it feeds goes through uploadClient (C4)', { fetchMember: 1 }),
  'src/experience/playback/coverArtResolver.ts': X('this.fetch is the resolver\'s own private method that asks the Spotify app (a native module) for the cover image; it is not the network fetch and sends nothing of ours', { fetchMember: 3 }),
  'src/design/v2/components/CoverArt/CoverArt.tsx': X('The cover Image source={{ uri: cover.uri }}: the phone loads the album art from the URL Spotify returned, a GET with no body and no typed text', { imageUri: 1 }),
  'src/experience/playback/NowPlayingScreen.tsx': X('The now-playing cover Image source={{ uri }}: the phone loads the album art from the URL Spotify returned, a GET with no body and no typed text', { imageUri: 1 }),
  'src/experience/playback/nowPlayingStore.ts': X('coverFailed: { uri: trackUri, reason } is a stored failure record of a track uri and a code, not an image request and not sent anywhere', { imageUri: 1 }),
  'src/design/lab/f10batch/B2Scenes.tsx': X('A Design Lab scene (the lab is excluded from release builds by assertLabExcluded) that passes placeholder art to CoverArt; it sends nothing', { imageUri: 2 }),
  'src/testing/mutant.ts': X('A test helper that compiles a mutated source with new Function to run it inside a mutation test; it is never shipped and sends nothing', { globalAlias: 1 }),
  'src/testing/socket.ts': X('A test helper: the fake socket server\'s in-memory handler and token Maps (get, delete); it makes no request and is not shipped behaviour', { verbCall: 5 }),
  'src/testing/api.ts': X('A test helper: a fetch-shaped fake API that answers scripted routes; it makes no request and is not shipped behaviour', { fetchRef: 2 }),
  'src/testing/motion.ts': X('A test helper that reads RN\'s NativeAnimatedModule to settle animations; it is not shipped behaviour and sends nothing', { native: 1 }),
};

/**
 * A source's code with its comments blanked, found by the TypeScript parser (MB-515, SA-V2NT-5): a `//` inside a
 * string, a template or a URL is never taken for a comment, and a comment never hides code after it on its line.
 * Newlines are kept so a hit's line is still the file's line.
 */
export function stripComments(source: string, file = 'x.ts'): string {
  const sf = parseSource(source, file);
  const spans: Array<[number, number]> = [];
  const add = (rs: ts.CommentRange[] | undefined) => { for (const r of rs ?? []) spans.push([r.pos, r.end]); };
  // getChildren (not forEachChild) so the punctuation tokens are visited too: a comment before a closing brace,
  // as in a JSX `{/* ... */}`, is the trivia of that token and no node owns it.
  const visit = (n: ts.Node) => {
    add(ts.getLeadingCommentRanges(source, n.getFullStart()));
    add(ts.getTrailingCommentRanges(source, n.getEnd()));
    for (const c of n.getChildren(sf)) visit(c);
  };
  visit(sf);
  // MB-543 (SA-V2NT-8): text inside JSX is text, never a comment: `<Text>// {fetch(u)}</Text>` has a real call in it.
  const jsxText: Array<[number, number]> = [];
  const findText = (n: ts.Node) => { if (n.kind === ts.SyntaxKind.JsxText) jsxText.push([n.getFullStart(), n.getEnd()]); ts.forEachChild(n, findText); };
  findText(sf);
  const chars = source.split('');
  for (const [a, b] of spans.filter(([a]) => !jsxText.some(([x, y]) => a >= x && a < y))) for (let i = a; i < b; i++) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
  return chars.join('');
}

// Each pattern is global: the detector counts hits, not presence. These read the comment-stripped text; the kinds
// the parser finds (a member read of `fetch`, a generic verb, a module import, `Function(...)`, a `uri` object) are
// added by `astHits` below.
export const PRIMITIVES: Record<string, RegExp> = {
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
  socketEmit: /\bsocket\??\.(?:emit|emitWithAck)\(|\bsendAcked\(/g,
  native: /\b(?:NativeModules|TurboModuleRegistry|requireNativeModule|NativeEventEmitter|requireNativeComponent)\b/g,
  linking: /\bLinking\.(?:openURL|openSettings|sendIntent)\b/g,
  other: /\bXMLHttpRequest\b|new WebSocket\b|\baxios\b|sendBeacon|\bEventSource\b/g,
};

const NET_SPECIFIER = /^(?:\.{1,2}\/)+(?:net|app\/ports)(?:\/|$)/;
const NET_DIRS = /^src\/(?:net|app\/ports)\//;
const NET_RESOLVED = /^src\/(?:net|app\/ports)(?:\/|$)/;
// MB-543 (RA-12): a relative import is also resolved against the importing file's folder, so './ports/http' from src/app/ is seen.
const reachesNet = (spec: string, file: string): boolean =>
  NET_SPECIFIER.test(spec) || (spec.startsWith('.') && NET_RESOLVED.test(path.posix.normalize(path.posix.join(path.posix.dirname(file), spec))));
const SOCKET_MODULES = new Set(['socket.io-client', 'engine.io-client', 'socket.io', 'ws']);
// MB-515: a verb on any client object. get and delete are verbs too (a Map.get in a net importer is a ceiling-counted hit).
const VERBS = new Set(['post', 'put', 'patch', 'get', 'delete', 'send', 'request', 'emit', 'emitWithAck']);
const LINK_CALLS = new Set(['openURL', 'openSettings', 'sendIntent']);
const IMAGE_CALLS = new Set(['prefetch', 'getSize', 'getSizeWithHeaders', 'queryCache']);
const IMAGE_HOLDER = /^(?:source|src|defaultSource)$|(?:source|src)$|^(?:image|cover|art|avatar|photo)/i;

const bump = (h: Hits, k: string) => { h[k] = (h[k] ?? 0) + 1; };
const isStr = (n: ts.Node | undefined, v: string): boolean => !!n && ts.isStringLiteralLike(n) && n.text === v;

/** The hits only the parser can see (MB-515, SA-V2NT-5). `inNet`: the file is in, or imports from, net/ or app/ports/. */
function astHits(source: string, file: string, inNet: boolean): Hits {
  const out: Hits = {};
  const visit = (n: ts.Node) => {
    // `(x as any).fetch`, `x?.fetch`, `x['fetch']`, `const { fetch: f } = x`: a read of `fetch` off any object.
    if (ts.isPropertyAccessExpression(n) && n.name.text === 'fetch') bump(out, 'fetchMember');
    else if (ts.isElementAccessExpression(n) && isStr(n.argumentExpression, 'fetch')) bump(out, 'fetchMember');
    else if (ts.isBindingElement(n) && ((n.propertyName && ts.isIdentifier(n.propertyName) && n.propertyName.text === 'fetch') || (!n.propertyName && ts.isIdentifier(n.name) && n.name.text === 'fetch'))) bump(out, 'fetchMember');
    // The global fetch called by its bare name (a method named fetch is a property, not this).
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'fetch') bump(out, 'fetch');
    // A native module opened through the loader: what it does on the other side is the module's own, so each caller has an entry (RA-11).
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'nativeModule') bump(out, 'nativeCall');
    // Linking and Share reached any way but `Linking.openURL(...)`: a destructure, a keyed read. Share.share hands text to another app.
    if (ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Linking' && ts.isStringLiteralLike(n.argumentExpression) && LINK_CALLS.has(n.argumentExpression.text)) bump(out, 'linkingAlias');
    if (ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Share' && isStr(n.argumentExpression, 'share')) bump(out, 'share');
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Share' && n.name.text === 'share') bump(out, 'share');
    if (ts.isBindingElement(n) && ts.isObjectBindingPattern(n.parent) && ts.isVariableDeclaration(n.parent.parent) && n.parent.parent.initializer && ts.isIdentifier(n.parent.parent.initializer)) {
      const from = n.parent.parent.initializer.text;
      const key = n.propertyName ? n.propertyName.getText() : n.name.getText();
      if (from === 'Linking' && LINK_CALLS.has(key)) bump(out, 'linkingAlias');
      if (from === 'Share' && key === 'share') bump(out, 'share');
    }
    // A verb destructured off a client: `const { post } = client` (MB-543, RA-12).
    if (inNet && ts.isBindingElement(n) && ts.isObjectBindingPattern(n.parent) && ts.isVariableDeclaration(n.parent.parent) && VERBS.has(n.propertyName ? n.propertyName.getText() : n.name.getText())) bump(out, 'verbCall');
    // Function('return this') and new Function(...): the global object without naming it.
    if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && ts.isIdentifier(n.expression) && n.expression.text === 'Function') bump(out, 'globalAlias');
    // `new Manager(...)` from socket.io-client.
    if (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Manager') bump(out, 'socketImport');
    // A generic verb called on any object, in a file that is in or imports from net/ or app/ports/.
    if (inNet && ts.isCallExpression(n)) {
      const c = n.expression;
      const verb = ts.isPropertyAccessExpression(c) ? c.name.text : ts.isElementAccessExpression(c) && ts.isStringLiteralLike(c.argumentExpression) ? c.argumentExpression.text : '';
      // emit and emitWithAck count only with an event name in hand (`x.emit('name', ...)`): a store's own `this.emit()` to its listeners is not a socket.
      const eventCall = (verb === 'emit' || verb === 'emitWithAck') && n.arguments.length > 0 && ts.isStringLiteralLike(n.arguments[0]);
      if ((VERBS.has(verb) && verb !== 'emit' && verb !== 'emitWithAck') || eventCall) bump(out, 'verbCall');
    }
    // An image the phone fetches from a URL: a `{ uri }` object given to an image prop (source, src, defaultSource) or held in
    // a name that says it is an image source; and Image.prefetch/getSize below. Spotify track uris are not images and are not counted.
    if (ts.isObjectLiteralExpression(n) && n.properties.some((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && p.name.getText().replace(/['"]/g, '') === 'uri')) {
      let up: ts.Node | undefined = n.parent;
      while (up && (ts.isParenthesizedExpression(up) || ts.isAsExpression(up) || ts.isJsxExpression(up) || ts.isConditionalExpression(up))) up = up.parent;
      const holder = up && (ts.isJsxAttribute(up) ? up.name.getText() : (ts.isPropertyAssignment(up) || ts.isVariableDeclaration(up)) ? up.name.getText() : '');
      if (holder && IMAGE_HOLDER.test(holder)) bump(out, 'imageUri');
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Image' && IMAGE_CALLS.has(n.expression.name.text)) bump(out, 'imageUri');
    ts.forEachChild(n, visit);
  };
  visit(parseSource(source, file));
  return out;
}

/** The hits of every primitive in one file's source. `file` is relative to the app, for the net/ and app/ports/ rule. */
export function detect(source: string, file = ''): Hits {
  const name = file || 'x.ts';
  const specifiers = moduleSpecifiers(source, name);
  const inNet = NET_DIRS.test(file) || specifiers.some((s) => reachesNet(s, file));
  const code = stripComments(source, name);
  const out: Hits = {};
  for (const [kind, re] of Object.entries(PRIMITIVES)) {
    const n = [...code.matchAll(re)].length;
    if (n > 0) out[kind] = n;
  }
  for (const [kind, n] of Object.entries(astHits(source, name, inNet))) out[kind] = (out[kind] ?? 0) + n;
  // A socket client module named by any import form, whatever the import is called (`import { io as connect }`).
  const sockets = specifiers.filter((s) => SOCKET_MODULES.has(s)).length;
  if (sockets > 0) out.socketImport = (out.socketImport ?? 0) + sockets;
  return out;
}

// MB-516 (SA-V2NT-6): the files exempted as 'fixed routes' are held to the exact calls they make today. A hit count says how
// many, not which: a new route, or a body added to an existing call, changes this list and fails until the entry is
// read again. Each call is written as its callee and its arguments' source, whitespace-collapsed.
const CALL_NAMES = new Set(['apiGet', 'apiPost', 'apiDelete', 'pub', 'own', 'get', 'post', 'put', 'patch', 'delete', 'send', 'request', 'open']);
export function callSites(source: string, file = 'x.ts'): string[] {
  const out: string[] = [];
  const sf = parseSource(source, file);
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n)) {
      const c = n.expression;
      const name = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : ts.isElementAccessExpression(c) && ts.isStringLiteralLike(c.argumentExpression) ? c.argumentExpression.text : '';
      // Only a call with a route or a method among its arguments, or a body-less call of a client verb, is a call site; a Map.get(key) has neither.
      const args = n.arguments.map((a) => a.getText(sf).replace(/\s+/g, ' '));
      if (CALL_NAMES.has(name) && args.some((a) => /^['"`](?:\/api\/|GET|POST|PUT|PATCH|DELETE)/.test(a) || a === 'path' || name === 'open')) out.push(`${name}(${args.join(', ')})`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/**
 * MB-516 (SA-V2NT-6): the exact calls of the files exempted as 'fixed routes'. The exemption's reason is only as good as
 * this list: a route or a body added to one of these files changes its call sites and fails the test below until the
 * entry is read again. accountApi's bodies are the typed form values (b: SignupBody, LoginBody and the rest, each a
 * closed interface of credentials and codes); the profile files send no body but the logout refresh token.
 */
// MB-543 (RA-11): the keys of every item the app hands the native outbox worker, which sends them over HTTP to the backend.
// A new field fails the pin test below until it is read here.
export const OUTBOX_ITEM_KEYS: Record<string, string[]> = {
  consent_withdraw: ['accountId', 'clientAt', 'deviceId', 'grantId', 'id', 'kind'],
  moment_delete: ['accountId', 'clientAt', 'deviceId', 'forget', 'id', 'kind', 'momentId'],
  // `tried` stays on the phone: it says whether the item can still be cancelled (MB-716). The worker's request is built field by
  // field and never holds it: OutboxRunnerTest.kt, theRequestOfEachKind_isExactlyThese_andNeverSaysTried.
  account_delete: ['accountId', 'clientAt', 'deviceId', 'id', 'kind', 'tried'],
};

export const PINNED_CALLS: Record<string, string[]> = {
  'src/experience/profile/profileController.ts': [
    'apiGet(\'/api/auth/me\')',
    'apiGet(\'/api/integrations/status\')',
    'apiPost(\'/api/integrations/connect-token\')',
    'apiDelete(\'/api/integrations/youtube/disconnect\')',
    'apiDelete(\'/api/integrations/spotify/disconnect\')',
    'apiGet(\'/api/integrations/status\')',
    'apiDelete(\'/api/auth/account\')',
  ],
  'src/experience/profile/profileServices.ts': [
    'apiDelete(path)',
    'apiPost(\'/api/auth/logout\', refreshToken ? { refreshToken } : undefined)',
  ],
  'src/auth/accountApi.ts': [
    'send(method, path, { body, auth: \'none\' })',
    'send(method, path, { body, refusals, headers: { ...more, ...(stepUpToken ? { \'X-Step-Up-Token\': stepUpToken } : {}) } })',
    'pub(\'POST\', \'/api/auth/signup\', b)',
    'pub(\'POST\', \'/api/auth/verify\', b)',
    'pub(\'POST\', \'/api/auth/code/resend\', b)',
    'pub(\'POST\', \'/api/auth/login\', b)',
    'pub(\'POST\', \'/api/auth/nonce\')',
    'pub(\'POST\', \'/api/auth/password/reset/request\', b)',
    'pub(\'POST\', \'/api/auth/password/reset/verify\', b)',
    'send(\'POST\', \'/api/auth/password/reset/confirm\', { body: b, auth: { bearer: resetToken } })',
    'send(\'POST\', \'/api/auth/logout\', { body: { refreshToken }, auth: { bearer: token } })',
    'own(\'POST\', \'/api/auth/password/change\', b, stepUpToken, {}, PASSWORD_REFUSED)',
    'own(\'POST\', \'/api/auth/email/change/request\', b, stepUpToken, {}, PASSWORD_REFUSED)',
    'own(\'POST\', \'/api/auth/email/change/confirm\', b)',
    'pub(\'POST\', \'/api/auth/email/change/undo\', b)',
    'own(\'POST\', \'/api/auth/sessions/revoke-others\', b, stepUpToken)',
    'own(\'POST\', \'/api/auth/step-up/code\', b)',
    'own(\'POST\', \'/api/auth/step-up/verify\', b)',
    'own(\'POST\', \'/api/auth/erase-token\', b)',
    'own(\'POST\', \'/api/auth/google/link\', b, stepUpToken)',
    'own(\'POST\', \'/api/auth/google/unlink\', b, stepUpToken)',
    'own(\'DELETE\', \'/api/auth/account\', b, opts.stepUpToken, { \'Idempotency-Key\': opts.idempotencyKey })',
    'own(\'GET\', \'/api/auth/account/export\', undefined, stepUpToken)',
    'send(\'GET\', \'/api/auth/account/deletion-status\', { auth: { bearer: receipt } })',
  ],
  'src/experience/connect/ConnectServicesScreen.tsx': [
    'apiGet(\'/api/integrations/status\')',
  ],
  'src/prodBootstrap.ts': [
    'apiGet(\'/api/auth/me\')',
    'apiGet(\'/api/integrations/status\')',
    'apiGet(\'/api/auth/me\')',
    'apiGet(\'/api/integrations/status\')',
  ],
  'src/app/PebbleEntry.tsx': [
    'apiGet(\'/api/auth/me\')',
    'apiGet(\'/api/integrations/status\')',
  ],
  'src/app/accountPort.ts': [
    'get(\'/api/auth/me\')',
    'post(\'/api/auth/logout\', { refreshToken })',
  ],
  'src/app/deviceServices.ts': [
    'get(\'/api/integrations/status\')',
    'post(\'/api/integrations/connect-token\')',
    'open(`${deps.backendUrl}/api/integrations/spotify/connect?ct=${encodeURIComponent(token)}&returnTo=app`)',
    // BE-888: `when` is '' or `?agoMs=<whole milliseconds>`, a number the phone clamps to 30 days; no text and no clock reading goes out.
    'delete(`/api/integrations/spotify/disconnect${when}`)',
    'open(STORE_PAGE)',
    'open(missing ? STORE_PAGE : SPOTIFY_HOME)',
    'open(m[0])',
    'open(`https://open.spotify.com/${m[1]}/${m[2]}`)',
  ],
};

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

it('the files exempted as fixed routes make exactly the calls pinned for them: a new route or a body changes the list (MB-516)', () => {
    const drift: Record<string, { missing: string[]; extra: string[] }> = {};
    for (const [file, pinned] of Object.entries(PINNED_CALLS)) {
      const now = callSites(fs.readFileSync(path.join(APP, file), 'utf8'), file);
      const missing = pinned.filter((c) => !now.includes(c));
      const extra = now.filter((c) => !pinned.includes(c));
      if (missing.length || extra.length || now.length !== pinned.length) drift[file] = { missing, extra };
    }
    expect(drift).toEqual({});
  });

  it('every pinned file is an exempt entry or a canary case, so the list cannot outlive its file', () => {
    for (const f of Object.keys(PINNED_CALLS)) expect(f in OUTBOUND).toBe(true);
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

  // MB-515 (SA-V2NT-5): the shapes a regex over text could not see. Each is planted and the detector must hit it.
  it.each([
    ['a fetch read through a cast global', "await (globalThis as any).fetch('https://x.test');", 'fetchMember'],
    ['a fetch read through a cast object', 'const f = (x as any).fetch;', 'fetchMember'],
    ['an optional-chain fetch', "await g?.fetch?.('https://x.test');", 'fetchMember'],
    ['a fetch destructured from any object', 'const { fetch: f } = deps;', 'fetchMember'],
    ['a string-keyed fetch on any object', "await deps['fetch']('https://x.test');", 'fetchMember'],
    ['Function(return this) for the global', "const g = Function('return this')();\nawait g.fetch(url);", 'globalAlias'],
    ['new Function for the global', "const g = new Function('return this')();", 'globalAlias'],
    ['a renamed socket.io-client import', "import { io as connect } from 'socket.io-client';", 'socketImport'],
    ['a default socket.io-client import', "import sio from 'socket.io-client';", 'socketImport'],
    ['a required socket.io-client', "const { io: c } = require('socket.io-client');", 'socketImport'],
    ['a dynamic import of socket.io-client', "const m = await import('socket.io-client');", 'socketImport'],
    ['a socket.io Manager', "const m = new Manager('https://x.test');", 'socketImport'],
    ['an Image source uri', 'const el = <Image source={{ uri: url }} />;', 'imageUri'],
    ['an Image source uri with a string', "const el = <Image source={{ uri: 'https://x.test/a.png' }} />;", 'imageUri'],
    ['Image.prefetch', 'await Image.prefetch(url);', 'imageUri'],
  ])('%s', (_label, code, kind) => {
    expect(kinds(code, 'src/x/client.tsx')).toContain(kind);
  });

  it('a require() or import() of net/ or app/ports/ makes the file a net importer, so a generic verb in it is a hit', () => {
    for (const imp of ["const { apiClient } = require('../net/apiClient');", "const m = await import('../../app/ports/http');", "import type { HttpPort } from '../app/ports/http';"]) {
      expect(kinds(imp + '\nclient.post(path, body);')).toContain('verbCall');
    }
    expect(kinds("const x = require('./other');\nclient.post(path, body);", 'src/experience/other.ts')).not.toContain('verbCall');
  });

  it('get, delete, send and request are verbs too in a net importer, and a Map.get with no net import is not', () => {
    const imports = "import { HttpPort } from '../app/ports/http';\n";
    for (const call of ['client.get(path);', 'client.delete(path);', 'client.send(path, body);', 'client.request(path, body);', 'client?.get?.(path);']) {
      expect(kinds(imports + call)).toContain('verbCall');
      expect(kinds(call, 'src/experience/other.ts')).not.toContain('verbCall');
    }
  });

  it('a comment or a string that only mentions a primitive is not a hit, and code after a comment on the same line is', () => {
    expect(kinds("// fetch('x') and globalThis.fetch and io( here")).toEqual([]);
    expect(kinds("/* await fetch('x') */ const a = 1;")).toEqual([]);
    expect(kinds("const url = 'http://x.test/a'; /* c */ await fetch(url);")).toEqual(['fetch']);
    expect(kinds("const u = 'a // b'; await fetch(u);")).toEqual(['fetch']);
    expect(kinds("const el = <View>{/* a failed fetch( or globalThis.fetch */}</View>;", 'src/x/c.tsx')).toEqual([]);
    expect(kinds('// a fetch.\nconst a = 1;')).toEqual([]);
  });

  // MB-543 (RA-11, RA-12, SA-V2NT-8): the shapes the first parser pass still missed.
  it.each([
    ['a native module opened through the loader', "const m = nativeModule<Native>('KokonadaOutbox');", 'src/native/newSender.ts', 'nativeCall'],
    ['a port imported by a path relative to the file', "import type { HttpPort } from './ports/http';\nclient.post(path, { note });", 'src/app/journalClient.ts', 'verbCall'],
    ['an emit on a receiver not named socket', "this.link.emitWithAck('journal_add', { note }, 1000);", 'src/net/journalClient.ts', 'verbCall'],
    ['an emit through a chained timeout', "socket.timeout(5000).emitWithAck('journal_add', { note });", 'src/net/journalClient.ts', 'verbCall'],
    ['an emit on a non-null socket', "socket!.emit('journal_add', { note });", 'src/net/journalClient.ts', 'verbCall'],
    ['a destructured verb', "const { post } = client;\npost('/api/journal', { note });", 'src/net/journalClient.ts', 'verbCall'],
    ['a destructured Linking.openURL', "const { openURL } = Linking;\nawait openURL(`https://x.test/?q=${note}`);", 'src/x/share.ts', 'linkingAlias'],
    ["a keyed Linking['openURL']", "await Linking['openURL'](url);", 'src/x/share.ts', 'linkingAlias'],
    ['Share.share', 'await Share.share({ message: note });', 'src/x/share.ts', 'share'],
    ["Share['share']", "await Share['share']({ message: note });", 'src/x/share.ts', 'share'],
    ['a destructured Share.share', 'const { share } = Share;', 'src/x/share.ts', 'share'],
    ['a fetch call inside JSX text that starts with //', "const el = <Text>// {fetch(u)}</Text>;", 'src/x/c.tsx', 'fetch'],
    ['a fetch call as a bare statement', 'fetch(url, { method: "POST", body });', 'src/x/c.ts', 'fetch'],
  ])('%s', (_label, code, file, kind) => {
    expect(kinds(code, file)).toContain(kind);
  });

  it('a method named fetch is not a call of the global fetch, and a comment or string saying so is not a hit', () => {
    expect(kinds('class A { private fetch(x: number) { return x; } }', 'src/x/a.ts')).not.toContain('fetch');
    expect(kinds("// fetch(url)\nconst s = 'fetch(url)';", 'src/x/a.ts')).not.toContain('fetch');
  });

  it('RA-11: every file that opens a native module has its own entry, and the loader is not described as network-free', () => {
    const users = appFiles(APP)
      .filter((f) => /\bnativeModule\s*(?:<[^>(]*>)?\(/.test(stripComments(fs.readFileSync(f, 'utf8'), f)))
      .map((f) => path.relative(APP, f).replace(/\\/g, '/'))
      .filter((f) => f !== 'src/native/nativeModule.ts');
    expect(users).toEqual(expect.arrayContaining(['src/native/outbox.ts', 'src/native/appLock.ts', 'src/native/background.ts', 'src/native/secure.ts', 'src/native/strap.ts']));
    expect(users.filter((f) => !(f in OUTBOUND))).toEqual([]);
    const loader = OUTBOUND['src/native/nativeModule.ts'];
    expect('exempt' in loader && /no network/i.test(loader.exempt)).toBe(false);
    const outbox = OUTBOUND['src/native/outbox.ts'];
    expect('exempt' in outbox && /sends|HTTP|BACKEND_URL/.test(outbox.exempt)).toBe(true); // it says what it does: a native worker sends
  });

  it('RA-11: the keys of every outbox item are pinned, so a new field in what the native worker sends is a decision', () => {
    const src = fs.readFileSync(path.join(APP, 'src/native/outbox.ts'), 'utf8');
    const sf = parseSource(src, 'outbox.ts');
    const found: Record<string, string[]> = {};
    sf.forEachChild((n) => {
      if (ts.isTypeAliasDeclaration(n) && n.name.text === 'OutboxItem' && ts.isUnionTypeNode(n.type)) {
        for (const m of n.type.types) {
          if (!ts.isTypeLiteralNode(m)) continue;
          const keys = m.members.filter(ts.isPropertySignature).map((p) => p.name.getText(sf));
          const kind = m.members.filter(ts.isPropertySignature).find((p) => p.name.getText(sf) === 'kind')!.type!.getText(sf).replace(/['"]/g, '');
          found[kind] = keys.sort();
        }
      }
    });
    expect(found).toEqual(OUTBOX_ITEM_KEYS);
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

it('callSites lists a route, a method and a body, so a planted route or body shows up as a change (MB-516)', () => {
    const base = "apiGet('/api/auth/me'); apiPost('/api/auth/logout');";
    const now = (code: string) => callSites(code, 'src/x/y.ts');
    expect(now(base)).toEqual(["apiGet('/api/auth/me')", "apiPost('/api/auth/logout')"]);
    expect(now(base + " apiPost('/api/moments', { note });")).toContain("apiPost('/api/moments', { note })");
    expect(now("apiPost('/api/auth/logout', { text });")).toEqual(["apiPost('/api/auth/logout', { text })"]);
    expect(now("deps.rest.post<T>('/api/x', body); rest['delete']('/api/y'); links.open(url);")).toEqual(["post('/api/x', body)", "delete('/api/y')", 'open(url)']);
    expect(now("map.get(key); set.delete(k);")).toEqual([]);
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
