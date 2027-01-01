# Socket contract (wire v3)

**Status:** Proposed · 2026-12-17 · **Index:** [`README.md`](README.md) · **Data:** [`data-model.md`](data-model.md) · **HTTP:** [`http.md`](http.md)

Every socket.io event in both directions for the set, steer, offers, set lifecycle, body state and withdrawal.
IDs are `S-nn`. Vocabularies: [`README.md` § Vocabularies](README.md#vocabularies). Numbers: [`parameters.md`](parameters.md).

## Versioning against playlist wire v2 (#362)

- **Wire v2** is what `main` has since #362 (C-P2-2, C-P4-1): `playlist_error.reason` and
  `playlist_building.code` are closed codes (`biometricHandler.js:325-328`), and `playlist_ready` carries the
  receipt `codes` and `aims` (`biometricHandler.js:203-236`). v1 fields (`message`, `label`, `detail`) stay.
- **Wire v3** = everything below. The client declares it in the handshake: `io(url, { auth: { token, wire: 3 } })`.
  The server registers the v3 handlers for every socket, but emits server-initiated v3 events
  (`offer_candidate`, `body_state`, `offer_withdrawn`, `offer_answered`, `set_ended`, `consent_withdrawn`) only to
  sockets whose `wire >= 3`.
- **Additive rule.** A new optional field on an existing payload never bumps the version (that is how v2 grew).
  A removed or renamed field, a changed meaning, or a new required field bumps to v4, and the server keeps the
  v3 handlers for one release.
- Every v3 client→server payload carries `v: 3`. A missing or other `v` is answered with
  `{ ok: false, code: 'UNSUPPORTED_VERSION' }` (acked events) or `wire_error` (S-18).
- **Acks.** Client→server requests use socket.io acknowledgements with a client timeout
  (`socket.timeout(ms).emit(event, payload, cb)`). The ack is the only reply; there is no separate "…_ack" event.
  Every ack is `{ ok: true, … }` or `{ ok: false, code }` with `code` from the closed list in each row.
- **Common refusals** (any acked v3 event): `BAD_PAYLOAD`, `UNSUPPORTED_VERSION`, `SET_NOT_FOUND`,
  `SET_NOT_PLAYING`, `RATE_LIMITED`, `SERVER_ERROR`. Text from an exception never reaches a payload.
  `NOT_OWNER` never leaves the server (BE-858): on every door another user's set reads as `SET_NOT_FOUND`, as on
  the HTTP doors (SEC-379-8, SEC-380-6). The three offer doors share one request budget per socket (`OFFER_SOCKET_RATE`); a
  request over it is `RATE_LIMITED` before anything else is read (SEC-380-4).

## The access token's end (no server change)

The server reads the token at the handshake only and refuses the first packet after its `exp` with `auth_expired` and a
disconnect; **that packet is lost**. There is no re-authentication on an open socket. So the phone refreshes the token
ahead of its end and reconnects while no ack and no build result is out; with a token already over, it reconnects
before it sends (RA-A1, `mobile/KokonadaHealth/src/net/v3SocketAuth.ts`). `playlist_ready` goes to the user's
connected sockets; one that is built while none is connected reaches nobody. A repeat of that `set_start` with the same
`reqId` gets it again (S-01, BE-807); a build asked for with a new `reqId` (RA-A3) is a new set.

## Ordering and idempotency (all events)

1. socket.io keeps per-socket order. After a reconnect the server state is authoritative: the phone calls
   `GET /api/sets/:setId` (H-03) and rebuilds from it before emitting anything for that set. One exception (RA-A1): a
   `set_end` the server has not answered is **owed**. The phone keeps its `setId`, `reason` and `at` per account across
   restarts and sends it again on every connect, and before any `set_start`, until it is acked or refused with
   `SET_NOT_FOUND`, `SET_NOT_PLAYING` or `BAD_PAYLOAD`. When H-03 says a set the phone never ended is `ended`, the phone
   sends its `set_end` without `at`: a set that only expired closes its moment and learns (BE-809).
   A set the app was killed in, still `playing` at H-03, is ended by the phone that played it when the person asks for a new set
   (MB-1020), with `at` = the last time that phone knew it to play. A phone whose clock is behind the server's may send a time from before the
   set's last boundary: the server then takes its own (S-07), and that is accepted. After H-03 of a playing set the phone sends `set_boundary` with
   its own index when the server's `trackIndex` differs, and `set_playback` with the current state; both state what is,
   so a repeat changes nothing. A `steer_set` is never sent again by itself (S-06 says what a second press sends).
2. A set moves `pending → playing → ended`. `steer_set`, `set_boundary`, `set_playback`, `offer_shown` and
   `offer_answer` for a set that is not `playing` get `SET_NOT_PLAYING`.
3. **The phone owns the track boundary** (Spotify App Remote `subscribeToPlayerState`), not the server and not
   a timer (architect F8, developer F12). Every shift requested before boundary *k* applies from track *k+1*,
   or *k+2* when it arrived less than `LATE_CHANGE_CUTOFF_S` (P-06) before the end of track *k*.
4. **No JS timer decides anything.** Offer expiry, the start offer's validity and the gap between offers are
   counted in track boundaries on the server, so a paused JS timer with the screen off cannot break them
   (developer F13).
5. Idempotency keys: `set_start` by `reqId` (same user, 15 min); `set_playing` and `set_end` by `setId`;
   `steer_set` by `reqId`; `offer_shown` by `offerId`; `offer_answer` by `offerId` (first answer wins) plus
   `idemKey`. A repeat returns the first ack with `duplicate: true`.
6. One pending offer candidate per set, at most.
7. A withdrawal (S-16) is applied before any later `src:'hr'` write: an offer answer that arrives after it gets
   `CONSENT_WITHDRAWN` and writes nothing.

---

## S-01 · `set_start` (client → server, acked) — NEW · track 3 serves, track 2 sends · DEC-208, DEC-209, DEC-215

Replaces `emotion_update` + `request_playlist` for v3 clients.

```json
{ "v": 3, "reqId": 17,
  "from": { "kind": "next", "planVersion": 12 },
  "taps": [ { "x": 0.4, "y": -0.3 } ],
  "contextKey": "walking",
  "tz": "Asia/Jerusalem",
  "lang": "he" }
```
- `from`: `{ kind: 'next', planVersion }` (build from `NextPlan`, D-06) or `{ kind: 'repeat', momentId }`
  (copy that moment's `plan`, consuming nothing: "עוד N דק׳ כאלה", "לנגן את הסט האחרון").
- `taps`: 1–3 points in [-1,1]; optional for `repeat` (default: that moment's taps).
- `tz`: optional; the IANA zone the phone is in (D-01). Not a known zone: kept as null, the set still starts. A repeat
  takes the zone of this `set_start`, never the old moment's.
- `contextKey`: closed, or null. **No `textPrompt`, no heart rate, no body word** (DEC-208, DEC-215).

Ack: `{ ok: true, setId }` · refusals: `PLAN_VERSION_CONFLICT` (the draft moved; re-read H-01), `NO_PROVIDER`,
`SET_ALREADY_PLAYING`, `NOT_FOUND` (`from.kind: 'repeat'` names a moment
that is not the user's, or has no plan; not `SET_NOT_FOUND`, which is S-03's), and `PROVIDER_DOWN` (below). The server does not know whether the Spotify
account is Premium: the set is built and Spotify's own app says no when it is played, so there is no refusal for it, nor an
"offline" one (BE-858). A repeat of the same `reqId` answers
`{ ok: true, setId, duplicate: true }` and starts no second build, except when the server process that took the first one
is gone and the set is still pending with no tracks: that build died, so the repeat starts it again (RA-211). When the
set is built and still pending, the repeat also gets its `playlist_ready` again, after the ack and on the asking socket
only (BE-807, S-02).
The phone uses this after a lost connection (MB-770): the build it waits for is asked for again with the same `reqId` and
body, and with a new `reqId` only when that brought no result within `GEN_REPEAT_MS`.

How long the phone waits (MB-790, MB-793, W-1): 90 s with no word, counted again from each `playlist_building` of this
`reqId`, and never past 180 s from the press. A normal build sends no `playlist_building`: `WARMING_UP` comes every 30 s while
an account whose music profile is new is being built for (up to 180 s), `IN_FLIGHT` answers a second request, and `ASSEMBLING`
is in the list and never sent. `LIBRARY_BUILDING` ends the request with no set: the phone sends `set_start` again after 5 s,
with a new `reqId`. A `playlist_ready` whose `setId` is not the one this request's ack named is not played.

Server: builds the `PlanSnapshot` (D-02) into `set:pending:<setId>`, draws `fitAskDrawn`, sends Groq only the
taps, `contextKey`, `styles` and `excludeStyles` (DEC-215), and reports progress and the result on the existing
v2 events, keyed by `reqId`: `playlist_building` (`code`), `playlist_error` (`reason`), `playlist_ready` (S-02).
**It does not create a Moment and does not consume one-shot choices.** On a failure the draft is untouched, so
"לנסות שוב" simply sends `set_start` again (developer F1).

**`PROVIDER_DOWN` · the music is out for everyone (BE-860, additive: an older app reads it as any reason it does not know).** Both
`playlist_error` `{ "reqId": 17, "reason": "PROVIDER_DOWN", "message": "…", "retryAfterSec": 120 }` and the refusal of `set_start`
`{ "ok": false, "code": "PROVIDER_DOWN", "retryAfterSec": 120 }`. `retryAfterSec`: whole seconds until this server asks Spotify
again, or null when nothing names it; no other reason carries it. `playlist_error` says it when a build ends with no song and either
the app's shared Spotify pause is on (a 429 on search or discovery, or a stall) or every Spotify request of the build failed with a 5xx or
no answer, the token refresh included; `set_start` only while the 429 pause is on. One person's 401 or 403, a 429 on the
token refresh and an empty result are never it: they stay `TOKEN_REFRESH_FAILED` and `EMPTY`. The pause is each server process's own.

**`RATE_LIMITED` · one account asks for too many sets (BE-624, additive).** `playlist_error` `{ "reqId": 17, "reason": "RATE_LIMITED",
"message": "…" }` when the account's builds are over P-46. It comes after an `ok` ack, because the budget is counted when the
build is about to search Spotify: a request that joined another build, or that ended with `LIBRARY_BUILDING`, costs nothing. One budget for
the account, over all its sockets and over `set_start` and the v2 `request_playlist`. Spotify is asked nothing. The phone shows what
it shows for the ack `RATE_LIMITED` ("busy"): it asks again by itself after 15 s and 45 s, and then the person can. The two v2 doors also have the
set doors' own rate: a `request_playlist` over it gets the same `playlist_error`, an `emotion_update` over it is dropped (it has no answer).

## S-02 · `playlist_ready` (server → client) — CHANGED, additive · track 3 · DEC-209

The v2 payload plus, for a set started by `set_start`:
```json
{ "setId": "…", "plan": { "v": 1, "setLenMin": 40, "dir": "auto", "variety": "middle", "line": { "start": 0.42, "end": 0.42, "shape": "auto" },
  "styles": ["jazz"], "excludeStyles": [], "noLearn": false, "fitAskDrawn": true, "lang": "he" } }
```
`plan` omits `consentGrantId` and `source`. `plan.variety` is additive (no version bump): an older app ignores the key, and a newer app reading a plan without it (an older server) treats it as `middle`. A set read back from a moment built before the field existed also answers `middle`. On a v3 set the receipt `codes.basis` is never `heart`
(DEC-208): `basis` is `mood` or null.

**`tracks[i].art: string | null` (BE-717, additive and optional; a v2 client ignores it).** The track's cover as one URL
string, never image bytes: the smallest album image of at least 300 px wide, else the largest, read from the answer
the server already fetched (`album.images` on `/search`, a playlist item or a saved track). It is sent only when the
URL is `https://i.scdn.co/...` (exact host, https, no user part, no port); anything else, and a track with no cover,
is `null` and the app draws its placeholder. It costs no extra Spotify request. It lives only where the track's other
Spotify metadata lives (the discovery candidate cache, the pending set, the shadow buffer), with their TTLs and their
erase (withdrawal, disconnect, 403 purge, account deletion). It is never stored in a moment, a learning row, an LLM
prompt or a log line.

**Sent again (BE-807).** The answer to a repeated `set_start` is the same set: the same `setId`, `plan`, `tracks` and
`contextUri`, under the same `reqId`, read from the pending set, with no build and no provider request. It has no `params`,
and `aims` is null when a reading had a part in them (such aims are never held). A phone that already has the set ignores it.

**`contextUri: string | null` (MB-661).** The account's private "Kokonada Session" playlist, holding these `tracks` in this
order; null or absent when it could not be written. With `SET_AS_PLAYLIST` on, the phone plays the set as this playlist, so
Spotify goes on while the app sleeps; else, and whenever the playlist does not start, song by song. After the person's own
press changed the songs, the server writes the new order to the same playlist, best effort: a write that fails is not tried
again, and S-20 stays the truth: from the first S-20 of a set the phone plays the rest of it song by song. It is never written after an accepted offer, or after a health withdrawal, for the rest of the set.

## S-03 · `set_playing` (client → server, acked) — NEW · track 3 · DEC-209, DEC-210

Sent when the first planned track is actually playing (App Remote player state), not when the build finishes.

```json
{ "v": 3, "setId": "…", "startedAt": "2026-12-17T10:00:00.000Z" }
```
Ack:
```json
{ "ok": true, "momentId": "…", "planVersion": 13,
  "consumed": { "styles": true, "noLearn": true },
  "offerToken": "…", "offerTokenExp": "…" }
```
Server: creates the `Moment` (D-01, `status:'playing'`); compare-and-clears the one-shot fields of `NextPlan`
(D-06); mints the `offer` token (H-46) only when HR offers are on (P-30) and `plan.consentGrantId` is current,
else `offerToken: null`; emits `setBus 'set_playing'`. Refusals: `SET_EXPIRED` (pending set older than P-29),
`SET_NOT_FOUND` (no pending set under that id for this user, or the id is another user's moment) and
`SET_ALREADY_PLAYING` (the user already has a playing set; end it first). `SET_NOT_FOUND`, or `SET_EXPIRED` by the same age, is
also the answer when the Spotify link went while the call ran: no moment, learning or spent one-time choice is left (BE-904). Here and in S-01, a set that another phone left
playing is no refusal: for the account's active phone the server ends it (S-08 `other_phone`) and takes the request (BE-871).

## S-04 · `set_playback` (client → server, no ack) — NEW · track 3 records, track 4 reads · DEC-210

`{ "v": 3, "setId": "…", "state": "playing" | "paused" | "ext_paused", "at": "…" }` — feeds the gate's
"music playing" condition. A set starts as `playing` (S-03): the phone sends this only when that changes (BE-872). `ext_paused` = a call, headphones out or another app. After `PAUSE_END_MIN` (P-11)
in a paused state the phone sends `set_end` with `pause_timeout`. Android lets its timers sleep during a pause with the
screen off, so the end can come later: on the app's return, a reconnect or the next press, before any music, with
`at` = the pause's start + P-11 (MB-726). The phone writes that end when the
pause begins, so an app killed meanwhile sends it at its next start, once it is due (MB-709). The server ends no paused set itself: a set whose phone never comes back stops
blocking a new one when its live key expires (D-07).

## S-05 · `set_boundary` (client → server, acked) — NEW · track 3 serves, track 4 subscribes · DEC-209, DEC-210

```json
{ "v": 3, "setId": "…", "toIndex": 4, "cause": "natural", "trackId": "…" }
```
An app that slept while the set went on sends one boundary when it comes back, to the song that plays: `toIndex` may be more than
one past the last one, and the due shifts of the places between are applied with it (MB-661).
`cause`: `natural` \| `skip` \| `previous` — one function for all three (spec r19). **`cause` is never stored and
never learned** (skips are not learned, DEC-213); it lives only in this message. Ack: `{ ok: true, appliedShifts: n }`.
`trackId` (optional, additive, BE-417): the provider id of the song that is really playing at `toIndex`. The server reads
it only when it names a track of this set's own pool, and then corrects its order at that position (the phone was ahead
of a `set_tail`); any other value corrects nothing and never refuses the boundary. When it differs from the server's own song
at `toIndex`, only this position is recorded as heard, not the ones between it and the last boundary (BE-881).
Server: applies due shifts to the rest of the line; the songs after it change by S-20 only. It emits
`setBus 'set_boundary'`, on which the offer engine expires a shown, unanswered offer (row `offer_unanswered`,
direction blocked) and silently drops an unshown candidate (no count, no row, no block).

## S-06 · `steer_set` (client → server, acked) — NEW · track 3 · DEC-209, DEC-213

```json
{ "v": 3, "setId": "…", "dir": "softer" | "livelier", "reqId": "uuid", "msToTrackEnd": 41000 }
```
Ack: `{ ok: true, appliesFrom: "next" | "after_next", shift: -1 | 1, rev, fromIndex, changed }` · refusals: `STEER_LIMIT` (the line is
already `STEER_MAX_CUM` from the plan, P-08), only for songs with audio features. On songs without them a press past two in one
direction (P-39) is not refused: it answers `changed: false`. Writes a `MomentRow { src:'user', kind:'steer' }` (D-03); learnable
(DEC-213) unless `noLearn`. Not available offline (spec r13): the phone shows the offline state and queues nothing.
`rev`, `fromIndex` and `changed` are additive (BE-417; absent from an older server). `rev`: the set's tail revision after
this press (S-20). `fromIndex`: the position the press lands on, `appliesFrom` as an index; the phone lands a waiting press
at a boundary only when `toIndex >= fromIndex`. `changed`: whether other songs were chosen for it. `changed: false` = the
press is kept and the songs are, for now, the same (no softer or livelier song is held, or this is the last song): the phone
claims no change. A later `set_tail` may still change them (the server's reserve of songs lands after the set starts).
The ack drives the words; S-20 is the truth for the songs, and may arrive before or after the ack.
A press in the other direction, before the first one landed, **replaces** it: the server drops the first press and its row.
A press that got no answer may have been applied, so the same `dir` pressed again on the same track carries the same
`reqId` and gets the first ack with `duplicate: true` (MB-706), also when the server lost its own store's answer after the press
acted: it moves the line once and has one row (BE-925); another direction or track is a new `reqId`.
A steer while an offer is **shown** withdraws that offer (`offer_withdrawn`, `reason:'steer'`): it stays counted,
its direction is not blocked. A steer while a candidate is **unshown** drops it silently.

## S-20 · `set_tail` (server → client) — NEW · track 3 · BE-417 · DEC-209, DEC-210

The songs after the one that plays changed: a press, an accepted offer, a withdrawal, or songs that arrived for an earlier press.
```json
{ "v": 3, "setId": "…", "rev": 2, "fromIndex": 4,
  "tracks": [ { "id": "…", "uri": "spotify:track:…", "title": "…", "artist": "…", "art": "https://i.scdn.co/…" } ] }
```
- `tracks` is the whole list from `fromIndex` to the end of the set; the number of songs in the set never changes. `id`,
  `title`, `artist` and `art` can be null (`art` as in S-02): the phone then uses what it holds under that `id` (BE-870).
- `fromIndex` is the position after the one the server knows is playing, also when the change itself lands one song later
  (the songs before that are then the same as before). So every event holds everything a missed one held.
- `rev` is 0 at the build and rises by one with each change.
- It carries **no cause and no `src`**: a reason could tell a heart-rate one.
- Sent to the user's connected v3 sockets, only for a set that is `playing`.

The phone ignores another `setId`, and a `rev` at or below the last one it applied. It never replaces the song that plays or
a start it has already sent: when it is at or past `fromIndex`, it applies only the positions after its own. H-03 carries the
same list for a phone that was not connected. An older phone ignores the event and plays the built list, as before.

## S-07 · `set_end` (client → server, acked) — NEW · track 3 · DEC-209, DEC-213

```json
{ "v": 3, "setId": "…", "reason": "completed" | "user_stopped" | "pause_timeout",
  "at": "2026-12-25T20:15:00.000Z" }
```
`at` (optional, ISO 8601 UTC, additive, MB-707): when the set ended, on an end that is sent late (an owed end, a pause
that ended while the phone slept). The server takes it only between the set's start, or its last `set_boundary`, and its
own clock; otherwise, and without it, the end is the server's own time, or, for a set whose live state has expired,
the end of its length when that has passed (BE-809). A bad `at` never refuses the end.
`completed` = the last planned track ended; Spotify Autoplay after it is not the set (spec r20). Ack:
`{ ok: true, momentId, fitAsk: boolean }` (`fitAsk` = `plan.fitAskDrawn`). Server writes `endedAt`, the
`plan` and `steer` learning rows (unless `noLearn`), drops any pending offer, emits `setBus 'set_ended'`.
End-of-set answers go over HTTP (H-07) so they survive being offline.

## S-08 · `set_ended` (server → client) — NEW · track 3 · DEC-209

`{ "v": 3, "setId": "…", "reason": "other_phone" | "session_revoked" | "account_deleted" }` — an end the phone did
not ask for. The phone stops the music, the strap and the ongoing notification at once (spec r20). `other_phone`: the account
moved to another phone, or another phone signed this one out (H-42), while a set played here (BE-871). It is sent once, before
S-17, by the server that ends the set to the sockets it holds; a phone on another server gets S-17 alone. The moment, the songs
heard and the learning are kept as at any end. A failed end never stops the sign-in: S-01 and S-03 of the new phone make it good.

## S-09 · `offer_candidate` (server → client) — NEW · track 4 · DEC-210

```json
{ "v": 3, "setId": "…", "offerId": "uuid", "kind": "mid" | "start", "dir": "softer" | "livelier" | "slower_rise",
  "isLast": false }
```
Issued only after the server half of the one gate passes ([ADR-0021](../adr/0021-hr-offer-contract.md)).
`isLast` = `shownCount === 1` at issue time; exact, because one candidate is pending at most and only `shown`
moves the count. A `start` candidate (`slower_rise`) is valid only until the first boundary. The phone either
shows it (and reports S-10 or H-20) or does nothing; an unshown candidate costs nothing.

## S-10 · `offer_shown` (client → server, acked) — NEW · track 4 serves, track 2 sends (surface `card`) · DEC-210

```json
{ "v": 3, "setId": "…", "offerId": "…", "surface": "card" }
```
Ack: `{ ok: true, counted: true, isLast: boolean, duplicate: boolean }` · refusals: `OFFER_EXPIRED`,
`OFFER_UNKNOWN`, `FEATURE_OFF` (`HR_OFFERS_ENABLED` is off: checked first, before any read; SEC-380-7),
`SET_NOT_FOUND`, `SET_NOT_PLAYING`. **The card surface is reported only on the socket by JS; the `notif` and `lock` surfaces are
reported only over HTTP (H-20) by the native layer** — one writer per surface. Counting is idempotent by `offerId`.

## S-11 · `offer_answer` (client → server, acked) — NEW · track 4 · DEC-210, DEC-213

```json
{ "v": 3, "setId": "…", "offerId": "…", "accept": true, "surface": "card", "idemKey": "uuid", "msToTrackEnd": 41000 }
```
`msToTrackEnd` (optional, additive): the milliseconds left of the song at the press, finite and non-negative. Below
`LATE_CHANGE_CUTOFF_S` an accepted change lands on the song after the next one (`after_next`); absent, it is told as `next`.
Ack: `{ ok: true, accept: boolean, appliesFrom: "next" | "after_next" | null, duplicate: boolean }` — `accept` is
the **first** answer received from any surface; a second surface gets it back with `duplicate: true`.
Refusals: `OFFER_EXPIRED` (the offer closed: boundary, steer, source lost), `OFFER_UNKNOWN` (no such offer in this set),
`CONSENT_WITHDRAWN`, `FEATURE_OFF` (flag off, checked first), `SET_NOT_FOUND`, `SET_NOT_PLAYING`. An answer without a prior `shown` counts it first (an answer
implies it was shown). `accept:true` → `MomentRow { src:'hr', kind:'offer_accepted' }` and `setBus 'line_shift'`
(`src:'hr'`); `accept:false` → `offer_declined` and the direction is blocked for the set (`slower_rise` declined
also blocks `softer`, spec r18). **No answer is ever a learning row** (DEC-213).
`applied: false` (optional, additive; RA-305) is on the ack, on its repeats, on H-21 and on S-13 only when the user accepted
but the set will not take the change: the line is already at its limit (P-08), no song can answer it, the songs held for a
change expired in a long pause (D-07), or the set ended. There is then no row in the trail. **An absent field means what it always meant**, so an older phone keeps working. A change that could not be
applied yet (a store failure, a restart) is not `applied: false`: the server keeps it and applies it on a repeat of the
answer, the next heart-rate sample or the next boundary, once.

`changed: boolean` (optional, additive; BE-869) is on the ack of an accepted offer, on its repeats, on H-21 and on S-13: whether the
songs that follow are other songs. `false`: the change was taken and the songs are, for now, the same (the phone claims no
change; a later `set_tail` may still bring them). Absent with `applied: false`, on a declined offer, from an older server, and
when the server does not know: the phone then claims nothing about the songs. The songs themselves arrive by S-20 (BE-417).

## S-12 · `offer_withdrawn` (server → client) — NEW · track 4 · DEC-210

`{ "v": 3, "setId": "…", "offerId": "…", "reason": "boundary" | "source_lost" | "steer" | "consent" | "set_ended" | "gate" }`
The card and the notification close. `source_lost` on a shown offer: counted, direction **not** blocked (spec r20).

## S-13 · `offer_answered` (server → client) — NEW · track 4 · DEC-210

`{ "v": 3, "setId": "…", "offerId": "…", "accept": true, "appliesFrom": "next" }` — sent to the user's sockets when
the answer came another way (lock screen, H-21), so the card closes and the toast matches. With `"applied": false`
(optional, S-11) the change was accepted and the music did not change: the phone draws no change and no row, and says the
set stays as it is (BE-805). `changed` is S-11's (BE-869). It can come a second time for the same `offerId`, with `applied: false`, when a change that
waited was refused later; the phone then takes back what it drew.

## S-19 · `body_match` (client → server, acked) — NEW · track 4 · BE-414 · addendum to DEC-210

"Match my body now": the user's own tap reads the live body word and moves the set's direction once. It is never an offer.

```json
{ "v": 3, "setId": "…", "surface": "card", "idemKey": "uuid", "msToTrackEnd": 41000 }
```
`surface` is the `offerSurface` vocabulary; `idemKey` is required (1 to 100 characters); `msToTrackEnd` is optional and
non-negative. Ack: `{ ok: true, applied: boolean, dir: "softer" | "livelier" | null, bodyState: "quiet" | "active" | "slowed" | "brisk" | "steady", appliesFrom: "next" | "after_next" | null, duplicate: boolean }`.
The direction comes from the word the sample path stored with the sample (`quiet`, `slowed` → `softer`; `brisk`,
`active` → `livelier`; `steady` → `null`, `applied: false`, nothing changes). A repeat of the same `idemKey` returns
the first answer with `duplicate: true`, after applying a change the first one could not (once, as in S-11). At the line's
limit (P-08) the answer is `applied: false` with `dir` set and `appliesFrom: null`, with no row and no `body_matched`.
Refusals: `BAD_PAYLOAD`, `UNSUPPORTED_VERSION`, `FEATURE_OFF` (flag off, checked
first), `SET_NOT_FOUND`, `SET_NOT_PLAYING`, `CONSENT_WITHDRAWN` (no current grant, or not the grant the set was built
under), `NOT_PLAYING` (the phone reported the music paused, S-04), `NO_LIVE_SOURCE` (no fresh sample from a live source, or no
body word), `RATE_LIMITED`, `SERVER_ERROR`.
When `applied`: the server writes a `MomentRow { src:'hr' }` row (kind `offer_accepted` until the row vocabulary gains
`body_match`), emits `setBus 'line_shift'` (`src:'hr'`, `kind:'body_match'`), sends `body_matched` to the user's
`wire >= 3` sockets, and withdraws a pending offer with `offer_withdrawn`, `reason:'steer'` (counted if shown, direction
not blocked).
The same request over HTTP is H-27.

`body_matched` (server → client): `{ "v": 3, "setId": "…", "dir": "softer" | "livelier", "appliesFrom": "next" | "after_next" }`
— sent only when `applied` is true, so the other cards and phones close their "match" control and the toast matches (the
twin of S-13).

## S-14 · `biometric_push` (client → server) — CHANGED · track 3 (handler) feeds track 4 · DEC-207, DEC-208, DEC-211

```json
{ "source": "ble_strap" | "health_connect", "raw": { "bpm": 72, "sampleAt": "…", "settled": true } }
```
- `sampleAt` is the time the device measured the sample (Health Connect record time, strap notification time),
  never the receive time; the gate's freshness reads it (architect F9).
- `settled` = the strap's warm-up and signal check passed (P-03).
- Admitted only with a current grant (today's `admitHealthProcessing`). Its only consumers become
  `setBus 'hr_sample'` → the offer engine and the body state (track 4). **It never triggers, times or shapes a
  generation** (DEC-208): `recalibrateForBand`, `request_heart_playlist` and the live regime trigger leave
  (removals R-02, R-03).
- Garmin Connect data never arrives here (DEC-211): the phone drops Health Connect records whose data origin is
  Garmin Connect before this event (R-09).
- **Rate (BE-781, SEC-BP-6):** a token bucket stands before the consent read, per socket (burst 30, 5 a second) and per user
  (burst 60, 10 a second), apart from the set doors' bucket. A strap sends about one reading a second and Health Connect far
  fewer, so a real phone is never refused; a reading over the bucket is dropped unread, with no answer and no state change.
- **The phone does not replay buffered strap samples.** A strap sample is sent once, when it is measured and the
  socket is up; one measured while the connection was down is dropped, never sent late. The server reads `sampleAt`
  for freshness, so a sample older than the gate's freshness window is no live source.

## S-15 · `body_state` (server → client) — NEW · track 4 · DEC-207

`{ "v": 3, "bodyState": "quiet" | "active" | "slowed" | "brisk" | "steady" | null, "estimate": true, "source": "ble_strap" | "health_connect", "sampleAt": "…" }`
Sets the pebble colour and the body word, labelled as an estimate, before any tap. Never an emotion word, a stress
word or a taxonomy state id (DEC-207). `null` when there is no fresh sample or no grant. Never from Garmin Connect.

## S-16 · `consent_withdrawn` (server → client) — NEW · track 4 · DEC-214

`{ "v": 3, "grantId": "…" | null, "at": "…" | null }` — emitted on every instance through the `kokonada:consent`
Redis channel (D-07), whether the withdrawal came from this phone, another phone or the web. The event names **one
grant**, the one withdrawn: a newer grant may stay current (H-25 `newerGrantKept`), and a replaced older grant that
is withdrawn sends the same event, so the phone compares `grantId` with its current grant before it removes
anything. `grantId` and `at` may each be `null` (typed so in `src/net/wire.ts`; nothing in the app reads them today). The phone removes the `src:'hr'` rows and dashed lines from the screen, closes any
offer and stops screen-off offers. Steer rows stay.

## S-17 · `auth_revoked` (server → client) — NEW · track 6

`{ "v": 3, "reason": "other_phone" | "signed_out_everywhere" | "password_reset" | "email_changed" | "account_deleted" }`,
then the server disconnects the socket. Sent through the `kokonada:auth` channel to every instance; a 60-second
sweep (P-28) is the fallback. The socket of the phone that asked (H-38, H-40, H-42, H-70) is closed without the event, and all of
them only after that request was answered (BE-856): the epoch and the refresh families moved before the answer. Replaces nothing: `auth_expired` (`sockets/index.js:96`) stays for an expired token.

## S-18 · `wire_error` (server → client) — NEW · track 6 (loader) · all

`{ "v": 3, "event": "set_playback", "code": "BAD_PAYLOAD" | "UNSUPPORTED_VERSION" | "SET_NOT_FOUND" | "SET_NOT_PLAYING" | "RATE_LIMITED" | "SERVER_ERROR" }`
for an un-acked event that was refused. `set_playback` (S-04) is the only un-acked v3 client event, so `event` is always
`set_playback` today (`handlers.d/set.js`); every other request is acked and refuses in its ack.

## Handshake — CHANGED · track 6 · BE-124

`handshake.auth = { token, wire }`. The token must be `typ:'access'` with `ep === User.authEpoch`
(`sockets/index.js:40-56` today accepts any JWT the secret verifies). An `offer`, `erase`, `stepup`, `reset` or
`connect` token opens no socket.

## Events that leave or change for v3 (see [`removals.md`](removals.md))

| Event | Today | v3 | Owner |
|---|---|---|---|
| `request_heart_playlist` | builds a set from the heart rate (`biometricHandler.js:2497-2522`) | removed (DEC-208) | track 3 |
| `live_mode` | turns on HR-driven re-serves (`:2448`) | removed; accepted and ignored for one release | track 3 |
| `recalibration_pending`, `recalibration_cancelled` | HR auto re-serve progress | removed with `recalibrateForBand` | track 3 |
| `mix_offer` | not on `main` (#373 only) | never shipped; `offer_candidate` replaces it (OPEN-14) | track 4 |
| `track_skipped` | feeds learning and a `skip_loop` regeneration (`:2543-2566`) | accepted and ignored; nothing learned, nothing regenerated | track 3 |
| `playback_event` | feeds `feedbackLoop` learning (`:2533`) | accepted and ignored (ADR-0019) | track 3 |
| `emotion_update` | carried `textPrompt` (the v2 client's `socketClient.ts` before MB-489) | the v2 client sends `taps` and `activity` only (MB-489, pinned by `socketClient.noText.test.ts`, `noTypedTextOnTheWire.test.ts` and the runtime canary `noTypedTextRuntimeCanary.test.ts`); the server never reads `textPrompt` from an older build (BE-602: dropped at admission, not held, not logged); the phone no longer persists it (MB-493) | done: track 2 (client), track 3 (server) |
| `request_playlist` | legacy generation | kept for the legacy client until track 2 ships; HR no longer shapes it (R-01) | track 3 |

## setBus (in-process seam, not on the wire) — track 3 owns, track 4 subscribes

`backend/app/services/set/setBus.js` (seam SM-3): a Node `EventEmitter` singleton. Events and payloads:
`hr_sample { userId, socketId, source, bpm, sampleAt, settled }` · `set_playing { userId, setId, plan, consentGrantId, contextKey }` ·
`set_playback { userId, setId, state, at }` · `set_boundary { userId, setId, toIndex, msToEndKnown }` ·
`set_ended { userId, setId, reason }` · `line_shift { userId, setId, d, src: 'user'|'hr', kind, offerId?, appliesFrom? }`
(`src:'hr'`: an accepted offer or body match. The offer engine hands it to the set engine directly, through
`services/offers/setPort.js applyHrShift`, because it needs the answer (RA-305); the set engine applies one that comes on the
bus the same way. `offerId` names the change, `match:<idemKey>` for a body match, and the set applies one id once. Track 3 applies it, from the track `appliesFrom` names, `'next'` or
`'after_next'`, the one the phone and the row were told: RA-203). A listener that throws is caught and reported; it
never breaks the emitter. No payload is logged (T1).

`set_playing` carries, in process only, the set's own `consentGrantId` (the grant its plan was built under, or null)
and its `contextKey`, beside `plan`, which is the phone's shape (`publicPlan`: neither field). The offer engine reads
the two from the event (BE-727). They never go on the wire: no socket event or HTTP answer is built from this
payload, and `publicPlan` stays the only plan the phone sees.
