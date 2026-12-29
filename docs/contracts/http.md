# HTTP contract (v3)

**Status:** Proposed · 2026-12-17 · **Index:** [`README.md`](README.md) · **Socket:** [`socket.md`](socket.md) · **Data:** [`data-model.md`](data-model.md)

Every new or changed route. IDs are `H-nn`. Base path is `/api` as today (`backend/app/index.js:109-115`); there is
no `/v1` prefix in this repo, so versioning follows the socket rule: additive fields never bump, anything else
gets a new route and the old one stays one release ([`README.md` § Versioning](README.md#versioning)).

## Conventions

- **Auth column:** `access` = `Authorization: Bearer <typ:'access'>` with a current `ep`; other values name the
  only token types that route accepts (§ Tokens). `none` = public, rate-limited.
- **Errors on new routes:** `{ "code": "SNAKE_UPPER" }`, plus `retryAfterSec` on 429 and 503. The app renders
  from `code` only; no exception text, no provider body, no account-existence hint (spec r10). Existing routes
  keep their v1 `{ error }` shape unless the row says CHANGED.
- **Answers with no `code`** (BE-858): an unexpected failure on any route, new or old, is a 5xx
  `{ "error": "Internal server error" }` (`middleware/errorHandler.js`); the app reads the status. The general limit below, the
  sign-in and refresh limits and the consent routes (H-23, H-24, H-25, except where a row names a `code`) answer
  `{ "error": "…" }`. A typed 4xx of an old route may carry a `code` beside its `error`.
- **The general limit** (BE-859, P-38), over all of `/api/`, in 15 minutes:
  - a call with a valid access token (signed here, not ended): 300 for its account, from any address and on every server, and 1,000
    for its address over all its signed-in calls. Over either: 429 `{ "error": "…", "code": "RATE_LIMITED", "retryAfterSec": 412 }`
    with `Retry-After`. Refused calls are not counted.
  - every other call: 100 for its address. Over it: 429 `{ "error": "…" }` with `Retry-After` and no `code`. A forged, ended
    or other token is here, and so is everything under `/api/auth/` but `GET /api/auth/me`, whatever token it carries: sign-in,
    refresh, codes, password and e-mail change, export, deletion.
  - what a person must always be able to do, with a valid access or `erase` token (BE-874, P-45): `POST /api/consent/withdraw` (H-25, which
    keeps a limit of its own, 20 for the account at its address), `POST /api/learned/reset` and every `DELETE` but
    `/api/integrations/spotify/saved-tracks` and `/api/auth/account`: 100 for the account at its address and 1,000 for the address, apart
    from the counts above, so a stolen token that spent the account's 300 elsewhere stops none of them. Over it: 429 as for the 300.
  - outside it: the watch's ingest and the health upload (H-68), each with a budget of its own.
  Counted from the phone's code (BE-857): a start is 7 requests, a visit to the archive 1 and each page 1, an opened moment 2, a plan
  change 1, a visit to the body screen 2. A light quarter of an hour is about 15 and a busy one about 75, so one phone
  seldom reached 100, and two busy phones behind one address did: until BE-859 the 100 was for everyone at the address.
- **Idempotency:** every write the outbox can send carries `Idempotency-Key: <uuid>`; a repeat returns the first
  response (D-07 `idem:*`).
- **Common codes:** 400 `BAD_REQUEST` · 401 `UNAUTHENTICATED` · 401 `SESSION_REVOKED` (epoch moved) · 403
  `WRONG_TOKEN_TYPE` · 404 `NOT_FOUND` · 409 `CONFLICT` · 429 `RATE_LIMITED`. A 503 names its own reason in its row
  (`UNAVAILABLE`, `SPOTIFY_BUSY`). There is no `MAINTENANCE` answer: no server code sends one (BE-858).
- **Mounting:** each track lists its routers in its own file, `backend/app/routes/mounts.d/{set,offers,account}.js`
  (seam SM-1, static requires only); nobody else edits `backend/app/index.js`.

## Server · version gate

### H-60 · `GET /health` — CHANGED (additive) · none · UI-820
The liveness route also says the oldest app build the server works with, so a phone older than that shows its "update needed"
screen. Unauthenticated, no database, no other route changes.
200 →
```json
{ "status": "ok", "ts": 1766620800000, "minBuild": 12, "minVersionName": "1.1.0" }
```
`minBuild` (integer, 1 to 2100000000, Google Play's versionCode ceiling) and `minVersionName` (string, digits and dots such as
`1.1.0`, at most four groups) are present only when the environment names them (P-34, P-35), and read at each request. **Absent
or malformed means the key is absent and nobody is ever blocked** (fail open): a variable that is empty is unset; a malformed
`MIN_APP_BUILD` drops both keys; a malformed `MIN_APP_VERSION_NAME`, or one without a build, drops the name. The boot logs one
fixed warning for any of those, with no value in it.
The phone (`src/app/versionGate.ts`) blocks only when `minBuild` is a whole number above its own `versionCode`; equal or lower,
anything it cannot read, a body without `"status": "ok"` (a captive portal's page), a failed request: not blocked. It asks at the
v3 start and when the app returns to the front, at most once in six hours unless the last answer blocked, and keeps the last
blocking answer on the phone so a too-old build that starts offline still shows the screen. With no `minVersionName` the screen
names both sides as build numbers. The server has no gate of its own: the outbox's withdrawal and deletion (H-25, H-47, H-08)
go through on an old build, as the screen says.

## Tokens

All JWTs are HS256 with a `typ` claim (BE-124). `middleware/auth.js` and the socket handshake accept only
`typ:'access'`; each other type is accepted only by the routes listed. One test per type proves it is refused
everywhere else (security F13).

| `typ` | Form | Claims | TTL | Accepted only by | Issued by |
|---|---|---|---|---|---|
| `access` | JWT | `userId, ep, did, jti` | existing `accessTtl()` | every `access` route, the socket | login, verify, refresh |
| refresh | opaque, hashed (`RefreshToken`) | — | existing | H-50 | login, verify |
| `connect` | JWT | `userId, jti` | 120 s, single use | `/integrations/*/connect` (today `purpose:'oauth-connect'`, `jwt.js:20-24`) | existing |
| `oauth_state` | JWT | `uid, provider, jti` | 10 min | OAuth callbacks (existing `purpose:'oauth-state'`) | existing |
| `reset` | JWT | `userId, jti` | 10 min (P-24), single use | H-37 | H-36 |
| `stepup` | JWT | `userId, ep, did, act, jti` | 5 min (P-23), one action | the route of `act` (`export`, `delete`, `password`, `email`, `google_link`, `google_unlink`) | H-44 |
| `offer` | JWT | `userId, ep, did, sid, jti` | `setLenMin + 30 min` (P-22) | H-20, H-21 and H-27 for `sid` only (H-27 added by track 4, security review of #380, SEC-380-8) | S-03 ack |
| `erase` | JWT | `userId, did, jti` (no `ep`: it survives a remote sign-out) | 30 days (P-21) | H-25 always; H-08 and H-47 only while `did` is the active, unrevoked, signed-in device (OPEN-06, H-53) | H-45 |
| receipt | opaque, hashed (`DeletionReceipt`) | — | 30 days | H-48 | H-47 |
| undo | opaque, hashed (`EmailChange`) | — | 7 days (P-26), single use | H-41 | H-40 |

**An `erase` token whose account is gone (BE-483):** 404 `{ "code": "ACCOUNT_GONE" }` on H-25 and H-47, also when the deletion that
the token itself carried revoked it (a retry after a lost answer). The outbox then settles everything of that account. Only a
token with our signature, of type `erase` and not expired, gets it; to anything else, an access token included, a missing account is
401 `UNAUTHENTICATED`, as an account that never was. While the account still exists a revoked or replaced erase token is 401.

---

## Track 3 · set and learning

### H-01 · `GET /api/plan/next` — NEW · access · DEC-209
200 → `{ "planVersion": 12, "persistent": { "setLenMin": 40, "dir": "auto", "variety": "middle", "styles": [], "excludeStyles": [] }, "oneShot": { "styles": null, "noLearn": false } }`
(D-06; created with defaults on first read). `persistent.variety` is always present in the answer: a draft stored before the field existed reads `"middle"`.

### H-02 · `PUT /api/plan/next` — NEW · access · DEC-209
Header `If-Match: <planVersion>`. Body = the GET shape without `planVersion`. 200 → the new document.
409 `PLAN_VERSION_CONFLICT` · 400 `STYLE_OVERLAP` (a key in both lists, or a one-shot style in `excludeStyles`) ·
400 `TOO_MANY_STYLES` (> 3). Editing the draft never touches a playing set (DEC-209).

`persistent.variety` (`variety` vocabulary, README) is **optional in the PUT body**:
- **Absent** (an older app): the stored value is kept as it is; the server never resets it to the default. `planVersion` still moves, because the write is a write.
- **Present**: one of the five values, else 400 `BAD_REQUEST`. `null`, a number, an unknown word and a different case are refused, never coerced.
- **New app, older server**: the older server's GET has no `persistent.variety` and its PUT refuses the key (400 on every save). The app therefore hides the control when GET has no `variety` and never sends the key then (A-09).

### H-03 · `GET /api/sets/:setId` — NEW · access · DEC-209
200 →
```json
{ "setId": "…", "status": "pending" | "playing" | "ended", "plan": { "…": "PlanSnapshot as S-02" },
  "trackIndex": 3, "shifts": [ { "src": "user", "kind": "steer", "d": -1, "atTrack": 2, "at": "…", "changed": true } ],
  "offers": { "shownCount": 1, "pendingOfferId": null },
  "tail": { "rev": 2, "fromIndex": 4, "tracks": [ "…as S-20" ] } }
```
`tail` (additive, BE-417): the songs after the server's `trackIndex` when they are no longer the built ones, applied by the
phone with the rules of S-20. `null` when nothing changed (`rev` 0) and for a set that is not `playing`; absent from an older
server. Also `null` with `rev` above 0, once the songs held for a press expired in a long pause (D-07) while a song that is not a
built one is still ahead: the phone then keeps the list it has. When only built songs are ahead, as after a withdrawal, the tail
is there, with `title`, `artist` and `art` null, and the phone uses the titles it holds by `id` (BE-870). `changed` (additive,
MB-763, BE-869, BE-889; in `shifts` here and in H-06's `trail`, on a `steer` and on an accepted offer): `true` when the change
brought other songs, else absent, never `false`; when it is absent nothing is said about the songs. `shifts` lists `src:'hr'` rows only while the grant is current. `trackIndex` is `null` when the set is `ended` (the live
state is gone) and `0` for a `pending` set; only a `playing` set carries the real index. Used on reconnect and phone
switch (socket rule 1).

### H-04 · `POST /api/moments` — NEW · access · DEC-209
A note moment saved without music ("לשמור בלי מוזיקה"; also sent from the outbox when it was saved offline).
Body `{ "clientId": "uuid", "clientAt": "…", "taps": [ { "x": 0, "y": 0 } ], "contextKey": null, "tz": "Asia/Jerusalem" }`.
`tz` is optional: the zone the phone was in at `clientAt` (D-01). A value that is not a known IANA zone is kept as null.
201 → `{ "momentId": "…" }`; 200 with the same body on a repeat `clientId`. No journal words in the body, ever.
The server has no refusal for a withdrawal the phone still owes: the phone holds the note back until H-25 answered (spec r20).
The 409 `CONSENT_WITHDRAW_PENDING` once written here was never sent (BE-858).

### H-05 · `GET /api/moments?before=<iso>&limit=<1..50>` — NEW · access · DEC-209, DEC-213
200 → `{ "items": [ MomentSummary ], "next": "<iso>|null" }`, where
`MomentSummary = { momentId, kind, createdAt, endedAt, taps, contextKey, plan: { setLenMin, dir, styles } | null, answers: { fit, reasons, howNow }, tz, hrSource, hrUsed }`.
- `tz`: the moment's IANA zone or null (a moment made before the field, or by an older phone). The phone computes the
  home-clock note; the server sends no note.
- `hrSource`: `ble_strap` | `health_connect` | null, from the newest `hr_live` row (D-03): the device the set's heart rate
  came from. Null with no heart rate, after 30 days, after a withdrawal, and for every moment while there is no
  current grant.
- `hrUsed`: `hrSource !== null`; derived, stored nowhere.

Replaces `GET /api/sessions` for v3 clients; `GET /api/sessions` stays for the legacy app (OPEN-21).

### H-06 · `GET /api/moments/:momentId` — NEW · access · DEC-209, DEC-213
200 → `MomentSummary` plus `{ plan: PlanSnapshot, trail: [MomentRow view], tracks: [ { id } ] | null, tracksExpired: boolean }`.
A track here is `{ id }` **only**: no `title`, no `artist`, no `art`. A moment stores track ids only (owner ruling 2026-12-22,
BE-571; BE-717: the cover URL of `playlist_ready` is never written to a moment); titles and covers come from H-12.
`trail` holds `src:'hr'` rows only while they exist (30 days, erased at withdrawal) and the health grant is current; `hr_live` is never in it.
"Current" here and for H-05's `hrSource` and `hrUsed` means the grant the set was built under (`plan.consentGrantId`), read
before and again after the reads: under a newer grant, after a withdrawal, or for a set built without a grant, the trail
has no `src:'hr'` row, `hrSource` is null and `hrUsed` false (SEC-BP-8, the rule H-03 follows).

### H-07 · `PUT /api/moments/:momentId/answers` — NEW · access · DEC-213
Body `{ "fit": "yes" | "partial" | "no", "reasons": ["too_soft"], "howNow": { "x": 0.2, "y": 0.1 } | null, "mode": "asked" | "volunteered" }`
+ `Idempotency-Key`. `mode` is required (anything else is 400 `BAD_REQUEST`). 200 → `{ "momentId": "…", "answers": { "fit", "reasons", "howNow", "mode" } }`:
the answers it carries include `mode` (`asked` | `volunteered`), on a repeat too (re-read from the moment). `MomentSummary.answers`
(H-05, H-06) is `{ fit, reasons, howNow }` without `mode`. 409 `NO_LEARN_SET` when the set had
`noLearn` and the body is `asked` (no question in a no-learn set). Learning rows written: `fit` and
`too_soft`/`too_lively` facets (`asked` per `mode`); **never** `not_style`, `howNow` (DEC-213). The display copy
(`Moment.answers`) and the learning rows are two records with two clocks (architect F2).

### H-08 · `DELETE /api/moments/:momentId?forget=true|false` — NEW · access or erase · DEC-213, DEC-214
`forget` defaults to `true` ("גם לשכוח ממנו?" is ticked by default). 204 on success **and** when the moment is
not found (a deletion that finds nothing is complete, spec r7). Deletes the Moment, its MomentRows and
MomentTracks and its sentence reports (H-13); with `forget=true` also its LearningRows. Stops the set if it is the playing one (S-08 to the phone).
**Today the route takes an `access` token only** (`routes/set/moments.js`); the `erase` token this row names is owed
(BE-466), and until it lands a phone whose access token is gone cannot finish the deletion. Outbox kind `moment_delete`.

### H-61 · `DELETE /api/moments/by-client/:clientId?forget=true|false` — NEW (additive) · access · BE-828, DEC-213, DEC-214
H-08 for a note the phone knows only by the `clientId` it saved it under (H-04), because the answer that carried the
`momentId` was lost. `clientId` is a UUID v4 and `forget` is as in H-08 (default `true`). It looks the note up **for the
signed-in account only** and runs the same steps as H-08: stops the set if it is playing, deletes the LearningRows
(`forget=true`), the Moment with its MomentRows, MomentTracks and sentence reports (H-13), and its idempotency records. 204, no body, for a
well-formed id **whether or not** the account has such a note: an unknown id, a repeat, and an id another account holds are
one answer (same status, no body, same headers), so the door never says whether another account has an id, and it
deletes nothing of another account's. 400 `{ "code": "BAD_REQUEST" }` for a `clientId` that is not a UUID v4 or a `forget`
that is not `true` or `false` (nothing is read or deleted). 401 with no token; 403 `WRONG_TOKEN_TYPE` for an erase token,
as H-08 (the same route-level access-only rule, BE-466).
**No tombstone:** a delete that reaches the server before its create finds nothing and returns 204, and the create that
follows still creates the note. The phone sends this delete only after the create (H-04) has been answered, or retried
until it is. The path has two segments, so it never meets `/:momentId`.

### H-09 · `GET /api/learned` — NEW · access · DEC-213
200 → `{ "facets": [ { "facetKey": "ctx.walking.tempo", "copyKey": "learned.ctx.walking.tempo.steadier", "fromMoments": 4, "fromAnswers": 0, "fromHeart": false } ], "resetAt": null }`.
`fromHeart` (BE-583) is `true` when a live `hr` learning row (30 days) informs that facet, so the app can say part of it was
learned from the heart rate; it is `false` otherwise.
A facet shows only from `LEARN_MIN_N` contributing moments (P-18). `copyKey` resolves in the app's catalog; the
server sends no sentence. Rows describe music only (spec r13).

### H-10 · `DELETE /api/learned/facets/:facetKey` — NEW · access · DEC-213
"לשכוח שורה". 204. Deletes every `LearningRow` of the user with that `facetKey` (OPEN-03).

### H-11 · `POST /api/learned/reset` — NEW · access · DEC-213
Body `{}` + `Idempotency-Key`. 204. Deletes all the user's `LearningRow`s; the moments stay (prototype copy).

### H-12 · `GET /api/moments/:momentId/tracks?offset=<0..9999>&limit=<1..50>` — NEW · access · BE-722
What played in a moment, with titles ("מה התנגן" in the archive and the receipt). A moment stores track ids only (owner ruling
2026-12-22, BE-571), so the server asks Spotify when someone looks: the user's own token, through the one Spotify client
(token refresh, the shared 429 pause), one `GET /tracks/{id}` per distinct track (the batch `GET /tracks` is gone for
Development Mode apps since February 2026), at most 4 at a time. `limit` defaults to 20 (Spotify's design guidelines cap a
content set at 20 until Spotify answers), at most 50. Owner's moment only: another user's, an unknown id and a malformed id are
all 404 `NOT_FOUND`; a bad `offset` or `limit` is 400 `BAD_REQUEST` with no Spotify request.
200 →
```json
{ "tracks": [ { "id": "<22 chars>", "title": "…" | null, "artists": ["…"], "uri": "spotify:track:<id>" | null, "art": "https://i.scdn.co/…" | null } ],
  "total": 31, "offset": 0, "next": 20, "complete": true, "retryAfterSec": null, "tracksExpired": false }
```
`tracks` is the page, in stored order (an id stored twice is asked once). `title: null`, `artists: []`, `art: null` is a track
Spotify no longer has (404), a stored id that is not a Spotify track id (it is never put in a URL), or, when `complete` is false,
one that went unasked or unanswered (a 429 or a 5xx after some answers; `retryAfterSec` then carries the 429's wait). `art` is
chosen by `utils/trackArt.js` only (BE-717). `next` is the offset of the next page, null on the last. A set whose tracks have
expired, or a note, is `{ tracks: [], total: 0, tracksExpired: <true for a set> }` and asks Spotify nothing.
**Nothing is stored:** no Mongo write, no Redis key, no cache; the answer is built for the response. Nothing is logged: no title,
artist, cover, track id or moment id.
Refusals, all closed codes with no text of Spotify's: 409 `SPOTIFY_NOT_CONNECTED` (no Spotify link) · 409 `RECONNECT_REQUIRED`
(its refresh was refused) · 409 `SPOTIFY_REFUSED` (Spotify answers 403 for this app) · 503 `SPOTIFY_BUSY` + `Retry-After` and
`retryAfterSec` (a 429, or the shared pause is on: no request is made) · 502 `SPOTIFY_UNAVAILABLE` (every ask failed with a 5xx or
the network) · 429 `RATE_LIMITED` with `Retry-After` and `retryAfterSec` (20 looks a minute a user, and 120 tracks a minute a user: only tracks that would be asked count, a refused look consumes nothing). A 429 from Spotify on a title look pauses the title lookup alone (search and discovery keep running); a pause that search or discovery set holds the title lookup too. A refusal with some tracks already answered is the partial 200 above.

### H-13 · `POST /api/moments/:momentId/report` — NEW · access · BE-843
"לדווח על המשפט הזה" (prototype :963): the person reports the sentence a set's receipt opens with. Body
`{ "sentenceKey": "rcpt.head.auto" | "rcpt.head.autoNone" | "rcpt.head.bleWarm" | "rcpt.head.stay" | "rcpt.head.down" | "rcpt.head.up",
"reason": "offensive" | "untrue" | "other", "lang"?: "he" | "en" }`, and no other field: the sentence is named by its key and its
moment, never by its text, and no words of the person travel (a body with any other field is 400 `BAD_REQUEST`).
201 → `{}` the first time; 200 → `{}` for a repeat of the same (moment, sentence), whose first reason stands (one report per
account, moment and sentence; no `Idempotency-Key` is needed). The caller's own set moment only: another user's moment, a note,
an unknown id and a malformed id are all 404 `NOT_FOUND`. 429 `RATE_LIMITED` with `retryAfterSec` past 10 calls an hour an
account: the limiter counts every signed-in call of this route, a refused one (400, 404) and a repeat (200) too, not only the
reports it kept. A moment deleted while a report is written takes that report with it (404, BE-886). Kept as `SentenceReport`
(`userId, momentId, sentenceKey, reason, lang, createdAt, expiresAt`, D-18): `SENTENCE_REPORT_DAYS` (P-44, 90 days) from the
report (a TTL on `expiresAt`), deleted with its moment (H-08, H-61) and with the account (H-47), in the export (H-49); a
withdrawal of health-data consent (H-25) deletes the reports whose key tells of the heart rate or the strap (BE-876), and such a key (`rcpt.head.bleWarm`, the list the erasure uses) is kept only under a current health-data grant (BE-903): without one the answer is 200 `{}` and nothing is stored, and a withdrawal that lands between the check and the write takes the row back (the consent is read again after the write; the answer stays 201 `{}`). Another key is kept whatever the consent. Nothing is logged.

## Track 4 · offers and privacy

### H-20 · `POST /api/sets/:setId/offers/:offerId/shown` — NEW · offer (sid = setId) or access · DEC-210
Body `{ "surface": "notif" | "lock" }`. 200 → `{ "counted": true, "isLast": false, "duplicate": false }` ·
410 `OFFER_EXPIRED` · 404 `OFFER_UNKNOWN` · 404 `SET_NOT_FOUND` (an unknown set, or another user's) · 409 `SET_NOT_PLAYING` ·
404 `FEATURE_OFF` (`HR_OFFERS_ENABLED` off) · 400 `BAD_REQUEST`. The native layer's only reporter for its two surfaces (S-10 rule).

### H-21 · `POST /api/sets/:setId/offers/:offerId/answer` — NEW · offer (sid = setId) or access · DEC-210
Body `{ "accept": true, "surface": "notif" | "lock" | "card", "idemKey": "uuid", "msToTrackEnd": 41000 }` (`msToTrackEnd` optional, as in
S-11; without it the change is taken to land on the next track. The notification's answer does not send it yet, MB-806).
200 → `{ "accept": true, "appliesFrom": "next" | "after_next" | null, "duplicate": false }` · 410 `OFFER_EXPIRED`
(answered after its boundary: the notification shows "the set continues as built") · 409 `CONSENT_WITHDRAWN` ·
404 `OFFER_UNKNOWN` · 404 `SET_NOT_FOUND` · 409 `SET_NOT_PLAYING` · 404 `FEATURE_OFF` (flag off) · 400 `BAD_REQUEST`.
Same semantics as S-11, its optional `applied: false` (the notification then names no track, BE-805) and `changed` (BE-869) included; emits S-13 to the user's sockets. Works with the socket dead (architect F5).

### H-27 · `POST /api/sets/:setId/body-match` — NEW · offer (sid = setId) or access · BE-414 · addendum to DEC-210
Body `{ "surface": "notif" | "lock" | "card", "idemKey": "uuid", "msToTrackEnd": 41000 }` (`msToTrackEnd` optional).
200 → `{ "applied": true, "dir": "softer" | "livelier" | null, "bodyState": "…", "appliesFrom": "next" | "after_next" | null, "duplicate": false }`:
the S-19 ack without `ok`; same semantics, and it sends `body_matched` to the user's sockets. Works with the socket dead.
Refusals: 400 `BAD_REQUEST` · 404 `FEATURE_OFF` · 404 `SET_NOT_FOUND` · 409 `SET_NOT_PLAYING` · 409 `CONSENT_WITHDRAWN` ·
409 `NOT_PLAYING` · 409 `NO_LIVE_SOURCE` · 403 `WRONG_TOKEN_TYPE` (an `offer` token for another set) · 500 `SERVER_ERROR`.
The `offer` token opens it for its own `sid` only (SEC-380-8).

### H-22 · `GET /api/features` — NEW · access · DEC-210
200 → `{ "hrOffers": false }` — the server flag `HR_OFFERS_ENABLED` (P-30). The app hides offer copy and never
starts the offer path when false.

### H-23 · `POST /api/consent` — CHANGED · access · DEC-212, DEC-214
Request unchanged. 201 → adds `"grantId": "…"`. `dataCategories` per DEC-212 (D-08); a new consent version is
owner (c) (T4, T11).
- `clientVersion` is required and must equal `CURRENT_CONSENT_VERSION`, and `dataCategories` must name exactly that
  version's categories (`CONSENT_DATA_CATEGORIES`: `heart_rate`, `resting_heart_rate`), in any order, each once. The
  app sends both. Anything else (an absent or other version, a wider, narrower or repeated list) → 409
  `{ "error": "stale_client", "currentVersion": n }`, the answer an outdated app already handles, and no row is
  written (SEC-BP-2).
- The same list bounds ingest: `POST /api/integrations/health/batch`, legacy and `schemaVersion: 2`, stores only
  samples of those types; any other upsert (`hrv`, the sleep stages) is dropped unstored, the batch still answers
  200 and a `delete` still runs (SEC-BP-3). The request shape is unchanged.

### H-24 · `GET /api/consent/status` — CHANGED · access · DEC-214
Adds `"grantId": "…" | null` (the current grant) and carries `"staleVersion": boolean`: `true` when the user is granted at
a consent version older than the server's `CURRENT_CONSENT_VERSION` (the wording changed). A stale grant is **not** a
current grant: the health gates refuse it and `grantId` is `null`, until the user agrees again to the new wording
(the app draws `consent.updated`). A version bump erases nothing by itself.
**Additive (BE-863, MB-799) — sent:** `"record": "none" | "granted" | "withdrawn"`, the status of the latest consent record
whatever its version (`statusOf`, backend `consentState.js`), `none` when there is none. `granted: false` cannot tell "never gave
consent" from "withdrew"; `record` does. A grant at an older version is `granted` with `staleVersion: true` (the wording
changed; nothing was withdrawn). A withdrawal whose erasure is still owed is `withdrawn`: its row is written before the erasure
runs, and the erasure's own state is H-25's `erasure: "pending"`, not a consent status. The server holds no age, so a grant by a
person under 18 reads `granted` like any other. No date, version of the row or id is added. The same field rides on every answer
that spreads this status: H-23 (`granted`), H-25 and the unbound withdrawal (`withdrawn`, or `granted` when a newer grant
stays, `newerGrantKept`). Sign-in and `GET /api/auth/me` carry no consent and gain nothing. A phone that does not get the field
(an older server) claims neither "never" nor "withdrew", unless the withdrawal was made on that phone.
*Data access: the field labels the one consent record already on file and stores nothing new; it tells the person's own
phone, behind their own token, what the person's own record already says. It opens no data to anyone else and moves no gate.*

### H-25 · `POST /api/consent/withdraw` — CHANGED · access or erase · DEC-214, DEC-213
Body `{ "purpose": "health_biometric_processing", "grantId": "…", "clientAt": "…", "deviceId": "…" }` + `Idempotency-Key`. Without
`purpose`: 400.
200 → `{ "status": "withdrawn", "grantId": "…", "newerGrantKept": false, "erasure": "done" | "pending" }`.
- Revokes **that** grant only (D-08 binding rule); a newer grant stays current (OPEN-07).
- Erases at once, in every moment: body data, `src:'hr'` MomentRows, held vitals and pending offers on every
  instance (`kokonada:consent`, S-16). **Learning rows stay** (DEC-213, ADR-0019).
- `erasure:'pending'` when a step failed and the sweep owes it; the app never reports success for a failed
  erasure (spec r15). Pending moments upload only after this answer (spec r20).
- With an `erase` token the body carries `purpose: 'health_biometric_processing'` (else 403 `WRONG_TOKEN_TYPE`).
- 200 with `status:'withdrawn'` on a repeat (`withdrawsGrantId` unique). A body without `grantId` (legacy app) =
  withdraw the latest grant, as today, with an access token only. An erase token must name the grant: without
  `grantId` → 400 `{ "code": "GRANT_ID_REQUIRED" }` and nothing is written (SEC-BP-12).

### H-26 · `GET /api/pulse/state` — CHANGED · access · DEC-207
The body block becomes `{ "body": { "bodyState": "quiet" | … | null, "estimate": true, "source": "ble_strap" | "health_connect" | null, "sampleAt": "…" | null }, "restingHr": { "bpm": 58, "source": "garmin_connect" | "health_connect", "at": "…" } | null, "baseline": { "bpm": 58, "days": 12, "compare": "near" | "slightly_above" | "above" | "below" | null } | null }`.
`baseline` is the person's own: the median of the daily resting heart rates from Health Connect in the last 30 days
(never Garmin Connect, DEC-211), sent only with a current grant and readings on at least 5 different days; else null,
never a general value in its place. `compare` sets the live heart rate against it; null with no fresh sample. The live
heart rate itself is never sent.
`restingHr` (display only) is read only under a current grant and sent only if the same grant still stands after the
read; with no grant, a stale one or a withdrawn one it is null (SEC-BP-1).
`domain`, `band`, the taxonomy state and its confidence leave the response (`pulseController.js:95-130`). Garmin
Connect appears only as `restingHr.source` (display only, DEC-211).

## Track 6 · account and security

### H-30 · `POST /api/auth/signup` — CHANGED · none
Body `{ "email", "password", "lang" }`. **Always 202** `{}` with the same work on both paths; no tokens before
verification (`authController.js:132,145-155` today answers 409 and issues tokens). Sends a code or the
"already has an account" mail. Password 10–128, not common, not containing the email's local part. 400
`WEAK_PASSWORD` · 400 `INVALID_EMAIL`. Behind `EMAIL_ACCOUNTS_ENABLED` (P-31, OPEN-17).

### H-31 · `POST /api/auth/verify` — NEW · none
Body `{ "email", "code", "password", "purpose": "signup", "installation": Installation }`. 200 → `Session`. 400 `CODE_WRONG`
(`triesLeft`) · 400 `CODE_LOCKED` · 400 `CODE_EXPIRED` · 400 `CODE_STALE`. The server checks `password` (argon2)
against the pending identity before it marks the account verified or issues a session; a wrong password answers
exactly as `CODE_WRONG` and counts against the same hourly and daily limits. A re-signup of a pending address never
changes its password (security review of #382, SEC-382-2, which supersedes security F12's "replaces"). A pending
signup is marked positively (`signupPendingAt` on the User and the Identity); an account without that mark is
legacy and verified, and a first Google sign-in on its address answers 409 `EMAIL_HAS_PASSWORD_ACCOUNT` (SEC-382-1).

`Installation = { "installationId": "uuid", "publicKey": "base64"?, "model": "…", "nonce": "…", "sig": "base64" }` —
`publicKey` is required on first use, and a known phone may send the same one again (the app always does). `sig` is ECDSA P-256 over
SHA-256 of these four lines, joined by `\n`, in UTF-8 (SEC-BP-11; a signature over the nonce alone is refused):
```
kokonada:installation:v2
<purpose>      sign_in (H-31, H-33, H-37, H-51), erase_token (H-45), sign_out_others (H-42, H-70) or google_link (H-69)
<account>      google:<sub of the id token> (H-51, H-69), password:<the address, trimmed, lower case> or user:<account id> (H-42, H-45, H-70)
<nonce>        the text H-34 answered
```
An installation that does not verify is 400 `BAD_REQUEST` at every sign-in. It is optional while apps older than v3 are in use
(SEC-BP-5): the server cannot tell such an app from a v3 one that leaves it out. A session without it is bound to no phone: `eraseToken`
is null, a step-up is asked as on a new phone, the account's active phone stays, and where there is one the account is told by
the mail `sign_in_without_phone` (delivered once a mail provider exists, OPEN-17). `Session = { "token": access, "refreshToken", "eraseToken", "user": PublicUser }`.
`PublicUser` and `GET /api/auth/me` carry `googleLinked: true | false` for an email account, whether Google opens it too (H-69); a Google
account has no such field, so its presence says which kind the account is.

`PublicUser.previousPhone` (in a `Session` and on `GET /api/auth/me`; BE-850): `{ "model": "Pixel 6", "platform": "android",
"signedOutAt": "…", "how": "replaced" | "signed_out" }` or `null`. The one phone that held the account before this one, told only to a
session of the account's active phone and only while the server keeps its row (30 days after it was signed out). `replaced`: this
phone's sign-in signed it out; `signed_out`: any other way. Never an installation id, an address or a place.

### H-32 · `POST /api/auth/code/resend` — NEW · none
Body `{ "email", "purpose": "signup" | "reset", "lang"? }` (`lang`: the mail's language, `he` without it). 202 always. 30 s cooldown and 5 per hour per (email, purpose)
enforced on the server; `SENDS_LIMITED` keeps the last code valid (security F5).

### H-33 · `POST /api/auth/login` — CHANGED · none
Body `{ "email", "password", "installation": Installation }`. 200 → `Session` · 401 `INVALID_CREDENTIALS`
(generic) · 403 `UNVERIFIED` only after the password checked out · 429 with a growing delay per (email, IP) and
per IP, never a hard per-email lock (security F11). A login from a new installation makes it the active device
and bumps `authEpoch` (every other phone and the website sign out; S-17 `other_phone`). A set that the phone before it still
plays ends as at any end (S-08 `other_phone`, BE-871); the sign-in never fails for it, and waits for it 2 s at most.

### H-34 · `POST /api/auth/nonce` — NEW · none
200 → `{ "nonce": "…", "expiresAt": "…" }` (text, at most 256 characters; single use, 2 min) for the installation signature (H-31).
The use is marked in one step, after the signature held; where Redis is there and cannot take the mark, nobody passes
and every route that takes an `Installation` (H-31, H-33, H-37, H-42, H-45, H-51, H-69, H-70) answers 503 `UNAVAILABLE` with `retryAfterSec`
(RA-317): the phone may try again with a fresh nonce. 400 `BAD_REQUEST` is for a signature that does not hold and for a nonce that was used.

### H-35 · `POST /api/auth/password/reset/request` — NEW · none
Body `{ "email", "lang"? }` (as H-32). 202 always; same screens, limits and timer for an unknown email.

### H-36 · `POST /api/auth/password/reset/verify` — NEW · none
Body `{ "email", "code" }`. 200 → `{ "resetToken": … }` (`typ:'reset'`, P-24). Code errors as H-31.

### H-37 · `POST /api/auth/password/reset/confirm` — NEW · reset
Body `{ "newPassword", "installation": Installation }`. 200 → `Session`. Bumps `authEpoch`, revokes every refresh
family including the current one, cancels every open code, sends "the password was changed". An installation that does not
verify is 400 `BAD_REQUEST` before anything changes, and the reset token can be used again (SEC-BP-10).

### H-38 · `POST /api/auth/password/change` — NEW · access (+ stepup `password` on a new phone)
Body `{ "currentPassword", "newPassword" }`. 200 → `Session` for this phone; every other phone and the website
sign out. A wrong current password counts against the account's login counter (security F11): 401 `WRONG_PASSWORD`.

### H-39 · `POST /api/auth/email/change/request` — NEW · access (+ stepup `email` on a new phone)
Body `{ "currentPassword", "newEmail", "lang"? }` (as H-32). 202; a code goes to the new address. 409 `GOOGLE_ACCOUNT` (the email
comes from Google and cannot be changed).

### H-40 · `POST /api/auth/email/change/confirm` — NEW · access
Body `{ "code" }`. 200 → `Session`. Other phones and the website sign out (S-17 `email_changed`). Mail 9 goes to
the **old** address with a single-use undo link valid 7 days (spec r20). A Google sign-in of the old address (H-69) is taken off
with the change (BE-875): whoever keeps the old address gets no way in. `user.googleLinked` in the answer is then `false`, and a
Google account of the new address may be linked. An undo (H-41) does not put it back; the person links it again.

### H-41 · `POST /api/auth/email/change/undo` — NEW · undo (public page)
Body `{ "undoToken" }`. 200 → `{ "restored": true }`. Restores the old email, bumps `authEpoch`, revokes every
session, and sends a reset code to the restored address (OPEN-20). 410 `UNDO_EXPIRED`. A Google sign-in linked with another address
than the restored one is taken off too (H-69): whoever held the undone address may have added their own.

### H-42 · `POST /api/auth/sessions/revoke-others` — NEW · access + this phone's signature
Body `{ "reason": "user" | "not_me", "installation": Installation }`, of the phone the access token names, signed for
`sign_out_others` and `user:<account id>` over a fresh nonce (H-31, BE-792): the answer holds a new refresh token, so an access
token alone is refused. 400 `BAD_REQUEST` when the signature is missing or does not hold; 409 `CONFLICT` when the session is
bound to no phone or its phone is not the active one (a new sign-in binds it). Nothing changes on a refusal. 200 → `Session` (re-issued for this phone with the new epoch; `eraseToken` is null,
because the signature is for another purpose, and the one this phone holds stays the current one, SEC-BP-4). Every other
phone and the website sign out (S-17), and a set one of them plays ends (S-08, BE-871); this phone's own set plays on. H-38, H-40, H-42 and H-70 refuse the old pair before they answer and close the sockets after it
(BE-856): a refresh with the old pair in between is 401 `SESSION_REVOKED`, which the phone does not read as its own end while the
call is out. `not_me` on an email account also starts a reset (code to the email,
security F4).

### H-43 · `POST /api/auth/step-up/code` — NEW · access
Body `{ "action": "export" | "delete" | "password" | "email" | "google_link" | "google_unlink" }`. 202. Required
only within 24 h of a new installation (spec r12); the first factor is checked before a code is sent.

### H-44 · `POST /api/auth/step-up/verify` — NEW · access
Body `{ "action", "code" }`. 200 → `{ "stepUpToken": … }` (`typ:'stepup'`, one action, 5 min).
Its one use is taken when the action is asked for. While Redis cannot mark that use, the action answers 503 `UNAVAILABLE` with
`retryAfterSec`, never 403 `STEP_UP_REQUIRED`, and is not done (BE-922, BE-923).

### H-45 · `POST /api/auth/erase-token` — NEW · access + this phone's signature
Body `{ "installation": Installation }`, of the phone the access token names, signed for `erase_token` and `user:<account id>`
over a fresh nonce (H-31, SEC-BP-4). 400 `BAD_REQUEST` when it is missing or does not hold; the current erase token then stays.
409 `CONFLICT`: the session is bound to no phone, or to one that was signed out (H-53 included). 200 → `{ "eraseToken": …, "expiresAt": "…" }`. Rotates `Device.eraseJti`. The phone keeps it in Keystore-backed
storage with the outbox (ADR-0022); it survives a remote sign-out.

### H-46 · offer token — NEW · minted inside S-03, no route
`typ:'offer'`, `sid` = the set, `did` = this device. Minted only when `HR_OFFERS_ENABLED` and the grant is current.
`ep` = the epoch of the session that sent S-03 (the socket's access token), so a remote sign-out (the epoch moves)
refuses it with 401 `SESSION_REVOKED`; a new grant (409 `CONSENT_WITHDRAWN`) and the end of the set (409
`SET_NOT_PLAYING`) close what it opens (BE-855). A plain sign-out of the phone it names (H-53, `Device.signedOutAt`) or a
revoked phone refuses it too, 401 `SESSION_REVOKED` (BE-845); a token with no `did` is held by its epoch alone.

### H-47 · `DELETE /api/auth/account` — CHANGED · access + stepup `delete`, or erase (outbox)
`routes/auth.js:22` today accepts any Bearer. Body `{ "clientAt" }` + `Idempotency-Key`. 202 →
`{ "receipt": "…" }`. From the outbox only when the device is active and known (≥ 24 h): a new phone or a
signed-out phone never queues an account deletion (spec r11, r12).

### H-48 · `GET /api/auth/account/deletion-status` — NEW · receipt
200 → `{ "state": "pending" | "done" }`. Nothing else. `done` is said only once the account's `Device` rows are gone too; when
they could not be deleted with the account, H-47 still answers 202, and `pending` stands while the server tries again (BE-921).

### H-49 · `GET /api/auth/account/export` — CHANGED · access + stepup `export`
`routes/auth.js:24` today accepts any Bearer. Sends mail 10 "a copy of your data was prepared" on every export
(no health words, no link). The file is downloaded over Bearer only, never through a URL (security F8).

### H-50 · `POST /api/auth/refresh` — CHANGED · refresh
New access tokens carry `ep` and `did`. A refresh family of a revoked device → 401 `SESSION_REVOKED`.

### H-51 · `POST /api/auth/google` — CHANGED · none
Checks `email_verified` (`authController.js:16-23` does not); replaces an unverified password identity; answers
409 `EMAIL_HAS_PASSWORD_ACCOUNT` instead of creating a second account (`authController.js:52-68`); stores no
`pushTokens` (`:71-78`); body gains `installation`. The legacy 7-day token for callers without `client:'mobile'`
(`:99-104`) leaves (R-14).
A Google account linked to an email account (H-69) opens that account, by its Google id, whatever its address is now; no account is
made. While `EMAIL_ACCOUNTS_ENABLED` is off it answers 409 `EMAIL_HAS_PASSWORD_ACCOUNT`, as an email account has no way in then. An address
that merely matches never links (audit F15). A sign-in never moves a Google id away from a living account.

### H-69 · `POST /api/auth/google/link` — NEW (additive) · access (+ stepup `google_link` on a new phone) · BE-851, BE-852
An email account adds a Google sign-in to itself. Behind `EMAIL_ACCOUNTS_ENABLED` (404 `NOT_FOUND` while off). Body `{ "idToken", "installation":
Installation }`: the id token of the Google account just picked, checked as at H-51, and the signature of the phone the access token names,
for `google_link` and `google:<sub>` over a fresh nonce (H-34), spent once; so neither an access token alone nor a captured sign-in links anything.
200 → `{ "googleLinked": true }`; the same for a Google account that is linked here already. From then on both ways open the account (H-33, H-51).
Refusals, in this order; nothing changes on any of them:
- 409 `GOOGLE_ACCOUNT`: the account is itself a Google account. 409 `CONFLICT`: the session is bound to no phone.
- 400 `BAD_REQUEST`: a token Google did not sign, or a signature that does not hold. 503 `UNAVAILABLE` with `retryAfterSec`: Google's keys, or
  the nonce's mark, cannot be reached now.
- 409 `GOOGLE_UNVERIFIED`: Google has not verified its address. 409 `GOOGLE_OTHER_EMAIL`: it is not this account's address.
- 409 `GOOGLE_TAKEN`: it opens another Kokonada account. The answer does not say whose, and no one is told.
- 409 `CONFLICT`: another Google account is linked here; it is unlinked first.
Kept: the Google id and the address, in one `Identity` row, never the name or the picture. The row is in the export (H-49) and goes with the
account (H-47). The owner is told by the mail `google_linked` (when, from which phone). Sessions stay as they are. A later change of the
account's address (H-40) takes the link off.

### H-70 · `POST /api/auth/google/unlink` — NEW (additive) · access + this phone's signature (+ stepup `google_unlink` on a new phone) · BE-853, BE-875
Takes the Google sign-in off an email account and deletes the Google id. Behind `EMAIL_ACCOUNTS_ENABLED`. Body
`{ "installation": Installation }`, signed as at H-42 (`sign_out_others`, `user:<account id>`, a fresh nonce): the answer holds a new refresh
token, so an access token alone is refused. 200 → `Session` for this phone (`eraseToken` null, as at H-42; `user.googleLinked` is `false`), also
when none was linked. Every other session of the account ends, those that were opened through Google with them (S-17 `signed_out_everywhere`).
Refusals, in this order; nothing changes on any of them: 409 `GOOGLE_ACCOUNT`: the account is itself a Google account. 409 `NO_PASSWORD`: no
password would be left to enter with. 409 `CONFLICT`: the session is bound to no phone, or its phone is not the active one. Before all of these the step-up gate runs (SEC-382-4): a session of no phone steps up like a new one, so while a mail can be delivered it is answered 403 `STEP_UP_REQUIRED` and learns nothing of the account; its 409 `CONFLICT` is the answer only where no step-up is demanded (no mail provider). 400 `BAD_REQUEST`:
the signature is missing or does not hold. The mail `google_unlinked` goes out when a link was removed. The Google account may be linked
again, here or elsewhere, and a sign-in with it answers as any other address with a password account (H-51).

### H-52 · `POST /api/auth/apple` — TO REMOVE (Android only) · OPEN-18
The route is still mounted (`routes/auth.js`); the v3 phone does not call it (BE-858).
### H-53 · `POST /api/auth/logout` — CHANGED · access · BE-824
The request and the answer are as they were. First it marks the phone the access token names (`Device.signedOutAt`, D-11); a
mark that cannot be written is a 5xx, and the session stays. From then on:
- Every refresh family of that phone in this account is refused (H-50, 401), whether or not the body brings a `refreshToken`,
  one that is being renewed at that moment included (BE-873). A session of no phone ends only the family it sends.
- The phone's `erase` token still withdraws (H-25), so an owed withdrawal goes (spec r19). H-08 and H-47 with it answer 403
  `NOT_ALLOWED`, and H-45 gives no new one (409).
- A new sign-in on the phone (its installation signed) clears the mark and ends the token from before it, in one write. The
  phone's known time (P-27) stays.
- The mark is per account and phone: another account on the phone is not affected.
- Nothing the phone can send tells a deletion asked before the sign-out from one asked after it (a time or a proof kept on the
  phone is in the hands of whoever holds the phone). So the app does not sign out while an account deletion waits in its
  outbox. A moment deletion still owed goes under the account's next session, never with this token.

## Calls the phone makes that predate v3

Written down as they are, unchanged unless the row says so (BE-858). Their refusals keep the old shape, `{ "error": "…" }`: 401 for
a missing, ended or revoked token (a moved epoch adds `code: "SESSION_REVOKED"`).

### H-62 · `GET /api/auth/me` — EXISTING · access
200 → `{ "id": "…", "displayName": "…", "avatarUrl": "…", "email": "…", "wearableProvider": null, "entitlements": { "tier": "free" | "premium", "premium": false, "expiresAt": null } }`.
A field the account does not hold is null or absent. No `terms` and no `policy` version is sent (BE-741). An email account also has
`googleLinked` (H-31, H-69), and a session of a phone `previousPhone` (H-31).

### H-63 · `GET /api/integrations/status` — EXISTING · access
200 → `{ "musicProvider", "playbackProvider", "dataProviders": [], "spotifyConnected": false, "youtubeConnected": false, "biometricProvider": null, "spotifyCanSave": false, "spotifyErasedAfterRefusal": false, "spotifyRevoked": false, "spotifyEraseOwed": false }`.
Connected = a stored token; whether Spotify still takes it is not asked, except by one refusal:
**`spotifyRevoked` (BE-864, additive):** `true` when Spotify refused the grant itself (a 400 `invalid_grant` on a refresh): from the first
such refusal, while the token is still stored and the erasure is days away (`spotifyConnected` is still `true`), through the confirmed
erasure (the token is gone, `spotifyConnected` `false`, `spotifyErasedAfterRefusal` `true`), until a new link, a refresh that
works, or the person's own disconnect ends it. Every other failure (an expired access token, a wrong client id, Spotify down) leaves it
`false`: the phone says "expired" for those and "revoked" only here. The phone maps `spotifyRevoked: true` to its `revoked` status
(the prototype's `spRevoked`: "access was revoked; what came from Spotify is deleted within 5 days; the Kokonada Session playlist can be
deleted in Spotify", with "reconnect") whatever `spotifyConnected` says, and `false` leaves `connected` / `not_connected` as before.
**`spotifyEraseOwed` (MB-809, additive; the prototype's `spMarked`):** `true` while a new link would first delete what came from Spotify
(BE-053 / BE-064: the callback settles these two markers before it stores a token): an erasure still owed after a disconnect (its purge failed,
the daily job finishes it) or a revocation mark that is not erased yet. `false` once the purge has run: after a clean disconnect, after the
confirmed erasure (that case is `spotifyRevoked`), after a new link. The phone shows its "deleted before the new connection" sheet when it is
`true` or when the person disconnected less than 5 days ago on this phone; without the field it uses its own memory alone.

### H-64 · `POST /api/integrations/connect-token` — EXISTING · access
No body. 200 → `{ "connectToken": "…" }`: a `connect` token (§ Tokens), 120 s, for one use in H-65.

### H-65 · `GET /api/integrations/spotify/connect?ct=<connect token>&returnTo=app` — EXISTING · connect
Opened in the browser, which can send no header: the one place a token travels in a URL (single use, 120 s, this route family
only). 302 to Spotify's consent page with a signed `state`. A spent, ended or other token: 401.

### H-66 · `kokonada://integrations?…` — EXISTING · the way back from Spotify
Not a request: the redirect of the public callback `GET /api/integrations/spotify/callback`, into the app.
`?music=spotify` = linked. `?error=spotify_<reason>` = not linked: `spotify_state`, `spotify_failed`, `spotify_not_listed`, or Spotify's own word
(`spotify_access_denied`).
**`spotify_not_listed` (MB-809, additive):** the person signed in at Spotify and the login worked, but the app is in Spotify's development mode and
the person is not on its dashboard list: Spotify's first API call after the exchange answers 403 "User not registered in the Developer Dashboard"
(told by the 403 and that wording together, never by the wording alone; any other 403 or status is `spotify_failed`). No token is stored for
that person and nothing is settled or erased for a link that did not happen; the log holds one fixed line with no Spotify text and no personal
data. The phone returns `not_listed` from its connect and opens the "not on the tester list" sheet; no status call is needed. A `state` that cannot be read has no way back: 400 `{ "error": "oauth_state_unreadable" }`.

### H-67 · `DELETE /api/integrations/spotify/disconnect[?clientAt=<ISO instant>]` — CHANGED (additive) · access · BE-865
200 → `{ "message": "Spotify disconnected" }` once the token is gone and what came from Spotify is deleted. A 5xx: the link is
gone, the deletion is owed and the daily job finishes it.
**`clientAt` (BE-865, optional):** the phone's time of the press, an ISO instant (`2026-12-24T10:30:00.000Z`), in the query (a DELETE body is
not always forwarded; a body `clientAt` is read too). A disconnect pressed offline and sent late must not remove a link another phone made
after the press: when the account's current link was made (the server's own time, `spotifyLinkedAt`, written when the OAuth callback stores the
token) **after** `clientAt`, nothing is unlinked or purged and the answer is 200 `{ "message": "Spotify link kept: it was made after the
disconnect was pressed", "superseded": true }`; the owed request is complete and the phone asks the status again. A `clientAt` in the future
is clamped to now. Without `clientAt`, with one the server cannot read, or for a link made before the field existed (no time on it), it is the
disconnect it always was. A press at the very instant of the link disconnects. Skew between the two clocks is not corrected: a phone that is
behind can have a press made just after another phone's link read as older, so the link is kept (the safe side): the person sees it still connected and presses again.
**`agoMs` (BE-888, optional, preferred):** the age of the press on the phone's own stopwatch, a whole number of milliseconds from 0 to 30 days
(`2592000000`), in the query or the body. It needs no shared clock, so a phone whose clock runs behind cannot make a press read older than a link
(linked, then disconnected offline a minute later on a clock 5 minutes slow: with `clientAt` the link is kept, with `agoMs` it is gone). The
press time is the server's now minus `agoMs`; **when both `agoMs` and `clientAt` come, `agoMs` wins**, and `clientAt` stays accepted for
older phones. A bad `agoMs` (negative, a fraction, text, an exponent, empty, over 30 days, a list, or a body value that is not a whole number)
is 400 `{ "error": "invalid_ago_ms" }` and nothing is read, unlinked or purged, even with a good `clientAt` beside it. (An unreadable `clientAt`
is ignored, as above: the disconnect proceeds.) The write's own condition and the `superseded` answer are the same for both.

### H-68 · `POST /api/integrations/health/batch` — CHANGED (its limit) · access, and a current health grant · BE-857
Body `{ "platform": "health_connect", "samples": [ { "type": "heart_rate" | "resting_heart_rate", "value": 61, "startDate": "…", "endDate": "…" } ] }`,
at most 2,000 samples and 1 MB; `endDate` is optional. 200 → `{ "accepted": 2000, "inserted": 1990, "rejected": …, "profileMetrics": { … } }`.
A repeat of a sample is stored once. Types outside the grant are dropped unstored (H-23). 403 `{ "error": "consent_required" | "consent_stale" }` ·
400 `{ "error": "…" }`. The `schemaVersion: 2` form is not sent by the Android phone.
**Its own budget (P-37), in place of the general limit:** 300 requests in 15 minutes and 1,500 in 24 hours for one account, from any
address and on every server, and 1,000 in 15 minutes for one address over all its accounts (BE-874). Over any of them: 429 `{ "error": "…", "code": "RATE_LIMITED", "retryAfterSec": 412 }` with `Retry-After`;
the wait can be hours when the day is spent. Refused requests are not counted. A request with no valid access token counts in the
address's 100. The phone is to wait as told and go on from the first sample that was not taken; until that is built it stops at
the first refusal and starts over at a later sync (MB-012).
