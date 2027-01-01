# Data model contract (v3)

**Status:** Proposed · 2026-12-17 · Phase 0 of `docs/build-plan/build-plan.md`
**Index and rules:** [`README.md`](README.md) · **ADRs:** [0019](../adr/0019-learning-ledger.md), [0020](../adr/0020-moment-split.md), [0021](../adr/0021-hr-offer-contract.md), [0022](../adr/0022-android-background-runtime.md)

Every collection, field, index and retention the six tracks build. Each item has an ID (`D-nn`), one owning
track, and the DEC it serves. Field types use Mongoose names. "Closed" means the value is one of the frozen
vocabularies in [`README.md` § Vocabularies](README.md#vocabularies); a value outside it is refused at the
schema, never coerced.

## Review marks (read before building)

- **T4** (CLAUDE.md content trigger): a new user-data schema path or a new `dataCategories` value. Every
  field marked **T4** needs `regulatory-researcher`, `architect`, `security-auditor` and the owner's (c) at the
  PR's head before merge.
- **T5 · owner (b) at deploy**: every `.index(...)`, every `expireAfterSeconds`, every `*_RETENTION_DAYS`
  default and every constant in `backend/app/config/retention.js`. The deploy builds them on production, so
  each one is listed on its PR for the owner's class (b) approval. Nothing below is approved by being written
  here.
- **T6 · owner (b)**: every new `deleteMany` / `deleteOne` / `$unset` of user fields in `backend/app/workers/**`,
  `backend/app/services/privacy/**` or `backend/app/queues/**`.
- **T7**: models with encrypted fields take no `bulkWrite`, `insertMany` or pipeline update.
- **T8**: every new collection is a wire contract (`architect`).

## D-01 · `Moment` (collection `moments`) — NEW · track 3 · DEC-209, DEC-213

The durable record of one set (or one note saved without music). For a set, `_id` is the `setId`.
Lifetime: until the user deletes it, or the account is deleted. **No TTL.** (ADR-0020)

| Field | Type | Rule | Marks |
|---|---|---|---|
| `_id` | ObjectId | `momentId`; for `kind:'set'` it equals the `setId` issued by `set_start` | |
| `userId` | ObjectId | required | |
| `kind` | String | closed: `set` \| `note` | T4 |
| `clientId` | String | UUID v4 from the phone; idempotency key for `POST /api/moments` (H-04) and the key of `DELETE /api/moments/by-client/:clientId` (H-61, BE-828), looked up for the signed-in account only; unique per user | T4 |
| `createdAt` | Date | set: the server time of `set_playing` (S-03); note: the phone's `clientAt`, clamped to ±24 h of server time | |
| `endedAt` | Date \| null | written by `set_end` (S-07: its `at` when the server takes it, else the server time) or a server-side end | |
| `status` | String | closed: `playing` \| `ended` | |
| `taps` | encryptedString (JSON `[{x,y}]`, 1–3, each in [-1,1]) | the user's own taps; AAD-bound as in ADR-0005 | T4, T7 |
| `contextKey` | String \| null | closed `contextKey` | T4 |
| `plan` | `PlanSnapshot` (D-02) \| null | null for `kind:'note'`; frozen at `set_start`, never edited afterwards | T4 |
| `answers.fit` | String \| null | closed `fit` | T4 |
| `answers.reasons` | [String] ≤ 3 | closed `reason` (`too_soft`, `too_lively`, `not_style`) | T4 |
| `answers.howNow` | encryptedString (JSON `{x,y}`) \| null | "ואיך עכשיו?": kept with this moment only, never learned, never compared | T4, T7 |
| `answers.mode` | String \| null | closed: `asked` \| `volunteered` | |
| `answers.answeredAt` | Date \| null | | |
| `offers.shownCount` | Number 0–2 | server counter (ADR-0021); never an HR value | T4 |
| `offers.declinedDirs` | [String] ≤ 2 | closed `offerDir` | T4 |
| `offers.lastShownAtTrack` | Number \| null | for the minimum gap (P-02) | |
| `provider` | String \| null | `spotify` \| null | |
| `tz` | encryptedString \| null | the IANA zone name the phone was in when the moment was made (`Asia/Jerusalem`), sent on `set_start` (S-01) or H-04; nothing finer than the zone. A value that is not a known zone is stored as null and never blocks a set. Lives and dies with the moment | T4, T7 |

Not a field, by construction: the journal words ("במילים שלך") — they never reach the server (DEC-215); any
heart-rate value; any skip; any track identity (that is D-04).

Indexes (T5 · owner (b) at deploy): `{ userId: 1, createdAt: -1 }`; `{ userId: 1, clientId: 1 }` unique,
`partialFilterExpression: { clientId: { $type: 'string' } }`.

## D-02 · `PlanSnapshot` (embedded in `Moment.plan`, and in the pending set, D-07) — NEW · track 3 · DEC-208, DEC-209

| Field | Type | Rule |
|---|---|---|
| `v` | Number | `1` |
| `setLenMin` | Number | closed: 20 \| 40 \| 60 |
| `dir` | String | closed `planDir`: `auto` \| `stay` \| `down` \| `up` |
| `line.start` | Number [0,1] | song energy of the first track, derived from the taps and `contextKey` only (DEC-208) |
| `line.end` | Number [0,1] | derived from `line.start` and `dir` ("an end chosen in music words", DEC-209) |
| `line.shape` | String | closed: `flat` \| `ease_down` \| `ease_up` \| `auto` |
| `styles` | [String] ≤ 3 | closed `styleKey`; the set's "יותר מזה" (settings) plus the one-shot "סגנונות לסט הבא" when present (the one-shot replaces, it does not add) |
| `excludeStyles` | [String] ≤ 3 | closed `styleKey`; disjoint from `styles` |
| `noLearn` | Boolean | one-shot "לא ללמוד מהסט הבא", copied at build |
| `variety` | String | closed `variety`; copied at build from `NextPlan.persistent.variety` (a repeat set copies the moment's own). **Optional on a stored `Moment.plan`**: a moment built before the field existed has none and reads `middle`; `publicPlan` (S-02) always answers a value. It selects how varied the discovery pick is (P-33) and nothing else: never a heart rate, never the LLM prompt, never learning |
| `fitAskDrawn` | Boolean | drawn by the server at `set_start` (P-12); `false` whenever `noLearn` |
| `consentGrantId` | ObjectId \| null | the grant current at `set_start` (D-08); offers in this set require it still current |
| `lang` | String | `he` \| `en` |
| `source.kind` | String | closed: `next` \| `repeat` |
| `source.fromMomentId` | ObjectId \| null | for `repeat` ("עוד N דק׳ כאלה", "לנגן את הסט האחרון") |
| `builtAt` | Date | |

**No field can hold a heart-rate value, a body-state word, an offer or a regulator output.** An accepted start
offer ("לעלות לאט יותר") is a separate `MomentRow` with `src:'hr'` (D-03), never written into `line`; the receipt
draws `line` plus the live rows, so a withdrawal returns the receipt to the line the user chose (ADR-0020).

## D-03 · `MomentRow` (collection `momentrows`) — NEW · track 3 (schema, `src:'user'` writes) · track 4 (`src:'hr'` writes, through `momentRepo`) · DEC-209, DEC-210, DEC-213

One row of "מה השתנה בדרך", tagged by source so a withdrawal filters by the tag, never by text (spec r19).

| Field | Type | Rule | Marks |
|---|---|---|---|
| `userId` | ObjectId | required | |
| `momentId` | ObjectId | required | |
| `src` | String | closed: `user` \| `hr` | T4 |
| `kind` | String | `src:'user'` ⇒ `steer` only. `src:'hr'` ⇒ one of `offer_accepted`, `offer_declined`, `offer_unanswered`, `start_offer_accepted`, `start_offer_declined`, `source_lost`, `strap_settled`, `body_state`, `hr_live` | T4 |
| `d` | Number \| null | -1 (softer) \| +1 (livelier) for `steer` and `offer_*`; null otherwise | |
| `bodyState` | String \| null | closed `bodyState`; only on `kind:'body_state'` (the pebble's word at set start) | T4 |
| `source` | encryptedString \| null | closed `hrSource`; required on `kind:'hr_live'`, refused on every other kind | T4, T7 |
| `at` | Date | server time | |
| `atTrack` | Number | index of the track the change applies from | |
| `changed` | Boolean \| absent | BE-417, MB-763, BE-869: on `steer`, `offer_accepted` and `start_offer_accepted` only: the change brought other songs. **Only ever `true`** (BE-889, data minimisation: a `false` on the person's own press could hint at an earlier heart-rate offer that had taken the room); written later when the reserve lands and serves it. Absent otherwise: say nothing about the songs then | |
| `expiresAt` | Date \| absent | `src:'hr'`: `at + HR_ROW_RETENTION_DAYS` (P-16, 30 days); `src:'user'`: absent (lives as long as the moment) | T5 |

Two kinds say where the heart rate of a set came from (MB-603, UI-883, UI-884):
- `hr_live`: the first live sample of a playing set from each source, with its `source`. One row per source and set.
  It is the only record behind `hrSource` and `hrUsed` (H-05, H-06), and never appears in a trail or in H-03's `shifts`.
- `strap_settled`: the strap passed its warm-up during the set (kind and time only; once per set; only while offers
  are on). A strap already settled at its first sample of the set writes none.

Both are `src:'hr'`, so the 30 days, a withdrawal, a deleted moment and a deleted account erase them like every other
heart-rate row. The set's live state (D-07) remembers which were written; a withdrawal's scrub resets that too.

The schema validator refuses a `src:'user'` row whose `kind` is not `steer`, and any `src:'hr'` row while the
user has no current grant (re-read at write, as BE-016's R-A does today).

Indexes (T5 · owner (b) at deploy): `{ userId: 1, momentId: 1, at: 1 }`; `{ userId: 1, src: 1 }`;
TTL `{ expiresAt: 1 }, { expireAfterSeconds: 0, partialFilterExpression: { src: 'hr' } }`.

Erasure (T6 · owner (b)): a health-consent withdrawal runs `deleteMany({ userId, src: 'hr' })` across **all**
moments (ADR-0020), through `momentRepo.eraseHrRows({ userId, before })` (D-08 rule for `before`).

## D-04 · `MomentTracks` (collection `momenttracks`) — NEW · track 3 · DEC-209 (receipt "מה התנגן"), DEC-041

| Field | Type | Rule | Marks |
|---|---|---|---|
| `userId`, `momentId` | ObjectId | `momentId` unique | |
| `provider` | String | `spotify` | |
| `tracks` | [{ `id` }] ≤ 50 | ids only (BE-571). From the start of the set the built list; at its end it becomes the songs that were heard, in order (BE-417), unless the songs held for the set expired before it. Spotify Content: never sent to the LLM, never learned from (ADR-0011 §3, ADR-0012) | T4 |
| `createdAt` | Date | | |
| `expiresAt` | Date | `createdAt + PROVIDER_CONTENT_MAX_DAYS` (existing constant, 29 days, `backend/app/config/retention.js:8`; `BE-360` may shorten it) | T5 |

Indexes (T5 · owner (b) at deploy): `{ momentId: 1 }` unique; TTL `{ expiresAt: 1 }, { expireAfterSeconds: 0 }`.

## D-05 · `LearningRow` (collection `learningrows`) — NEW · track 3 · DEC-213

The learning ledger (ADR-0019). The model is a pure function of the live rows (fold on read). One moment writes
a few rows, one per facet it informs.

| Field | Type | Rule | Marks |
|---|---|---|---|
| `userId`, `momentId` | ObjectId | required | |
| `facetKey` | String | closed grammar below | T4 |
| `value` | Number [-1,1] | the direction this moment says, for this facet | T4 |
| `weight` | Number (0,1] | `plan` 0.5 · `steer` 1 · `answer` asked 1, volunteered 0.5 (placeholder, P-18) | |
| `kind` | String | closed: `plan` \| `steer` \| `answer` | |
| `asked` | Boolean \| null | `answer` only: `true` when drawn (`fitAskDrawn`), `false` when volunteered | |
| `createdAt` | Date | = the moment's `createdAt` | |
| `expiresAt` | Date | `createdAt + LEARN_RETENTION_DAYS_ADULT` (365) or `+ LEARN_RETENTION_DAYS_MINOR` (90) when the user is 16–17 at `createdAt` (OPEN-01, OPEN-02) | T5 |

**`facetKey` grammar:** `<cond>.<target>`
- `cond`: `tap.<pos_low|pos_high|neg_low|neg_high|neutral>` (the quadrant of the taps' centroid) ·
  `ctx.<contextKey>` · `time.<morning|midday|evening|night>` (the user's home time zone) · `style.<styleKey>` ·
  `after.<too_soft|too_lively>`
- `target`: `energy` · `tempo` · `acoustic` · `start` · `fit`

**Never a row, by construction:** heart rate or anything derived from it, an offer or its answer, a skip,
`not_style` ("לא הסגנון", Spotify III.13), `howNow`, track or artist identity, journal words. The `kind` enum and
the `facetKey` grammar have no slot for any of them; a test asserts the schema refuses each (ADR-0019).

**Not written at all** when `plan.noLearn` is true.

Indexes (T5 · owner (b) at deploy): `{ userId: 1, facetKey: 1 }`; `{ userId: 1, momentId: 1 }`;
TTL `{ expiresAt: 1 }, { expireAfterSeconds: 0 }`.

Erasure: forget a moment → `deleteMany({ userId, momentId })`; forget a facet ("לשכוח שורה") →
`deleteMany({ userId, facetKey })` (OPEN-03); reset → `deleteMany({ userId })`. All three are user-initiated
routes (H-08, H-10, H-11), not `privacy/**` paths; T6 still applies to any copy in `privacy/**`.

## D-06 · `NextPlan` (collection `nextplans`) — NEW · track 3 · DEC-209

"הסט הבא": the account's draft, carried across phones (architect F11; OPEN-24).

| Field | Type | Rule | Marks |
|---|---|---|---|
| `userId` | ObjectId | unique | |
| `planVersion` | Number | +1 on every write; `If-Match` for H-02 | |
| `persistent.setLenMin` | Number | 20 \| 40 \| 60, default 40 | T4 |
| `persistent.dir` | String | closed `planDir`, default `auto` | T4 |
| `persistent.variety` | String | closed `variety`, default `middle`; "כמה גיוון". Plain, not encrypted: a closed music preference like `setLenMin` and `dir`, not health data. No migration: a document without it reads `middle`, and a PUT without the key keeps the stored value (H-02). Part of the export and the erasure of the whole collection, with no change to either | T4 |
| `persistent.styles` | [String] ≤ 3 | settings "יותר מזה" | T4 |
| `persistent.excludeStyles` | [String] ≤ 3 | settings "בלי זה"; disjoint | T4 |
| `oneShot.styles` | [String] ≤ 3 \| null | "סגנונות לסט הבא"; never in `excludeStyles` | T4 |
| `oneShot.noLearn` | Boolean | "לא ללמוד מהסט הבא" | T4 |
| `updatedAt` | Date | | |

**Consumption rule (DEC-209):** one-shot fields are cleared only by `set_playing` (S-03), and only by
compare-and-clear against the snapshot that started playing: if the user changed them since that build, the
new values stay. A failed build, a retry and "חזרה ללוח" never consume them.

Index (T5 · owner (b) at deploy): `{ userId: 1 }` unique.

## D-07 · Live set and offer state (Redis) — NEW · tracks 3 and 4 · DEC-209, DEC-210

Live state lives in Redis, never in socket memory, so any instance can serve the lock-screen HTTP answer and a
withdrawal reaches every instance (closes the BE-260 class).

| Key | Owner | Value | TTL |
|---|---|---|---|
| `set:pending:<userId>:<setId>` | track 3 | `{ userId, reqId, plan: PlanSnapshot, tracks, linked, ready? }` between `set_start` and `set_playing` (`linked`: the account held a Spotify link at the start; `set_playing` reads it again and ends the set when it is gone, BE-878; `ready`: the rest of the built `playlist_ready`, for a repeat of the `set_start`, BE-807; never aims a reading had a part in) | P-29 (15 min) |
| `set:live:<userId>:<setId>` | track 3 | `{ userId, status, did, trackIndex, lineShift, pendingShifts[], hrOfferIds[], steers[], playback, boundaryAt, order[], rev, heard[], hasContext, playlistFrozen?, reserve?, poolSize?, noSide? }` (`did`: the installation that plays it, so a set of another phone can be told apart, BE-871; `order`: the set's songs as indexes into its pool; `rev`: S-20; `heard`: the indexes that played, in order; `hasContext`: the build attached a playlist; `playlistFrozen`: the provider's playlist is not rewritten for the rest of the set. It is set by the first accepted heart-rate offer, so no such order reaches that playlist, and by every health withdrawal, so it does not tell of an offer (BE-877); `reserve`: `fetching` once the reserve was claimed, `ready` once it was tried, so it is fetched once a set; `poolSize`: how many of the pool's tracks `order` may name; `noSide`: the sides whose reserve came back empty; BE-417. `hrOfferIds`: the heart-rate changes already applied, so none applies twice; a withdrawal erases them with the shifts, BE-806; `steers`: the person's own last 20 presses, `{ id (the `reqId`), shift, appliesFrom, fromIndex, trackIndex, rev, changed, entry, replaced, goneBy? }`, written with the change, so a press sent again acts once and gets its first answer; no heart value; not in the export; gone with the set, BE-925) | `setLenMin + 2 h` |
| `set:pending:<userId>:<setId>:pool`, then `set:live:<userId>:<setId>:pool` | track 3 | BE-417: the songs a press can choose from, the built ones and a reserve on both sides, softer and livelier: `{ tracks: [{ id, uri, title, artist, art, canonicalKey, genres, isDiscovery, affinity, features?, side?, level? }], mode, … }`. `mode`: `level` (the pick goes by side) or `measured` (by audio features). `side` (-1, 0, 1) and `level` are our own label of the search that brought the song (the reserve's, and the end's mood of a `down` or `up` set, BE-815), never read from the track itself; in `level` mode a reserve song with no `level` is never picked. Append-once: the reserve is added after the built songs one time, and an index never changes its song. Never used in a later set, never added up per person. No receipt, embedding, heart value or word derived from one. Never in Mongo, a log or an LLM prompt. Deleted with its set: at every end, a provider disconnect (at once, also when ending the set failed), an account erasure, and when a newer `set_start` replaces a pending set | P-29, then `setLenMin`, counted again from each song that starts (no grace: after a longer pause a press answers `changed:false`) |
| `offer:set:<userId>:<setId>` | track 4 | `{ pending: { offerId, kind, dir, isLast, issuedAtTrack } \| null, shownCount, declinedDirs, lastShownAtTrack, answers: { <offerId>: { accept, appliesFrom, owed?, moved?, changed? } } }` (`owed`: an accepted change not yet applied, RA-305; `changed`: S-11, for its repeats) | `setLenMin + 2 h` |
| `idem:<userId>:<event>:<key>` | each writer | the first response, replayed | 24 h |
| channel `kokonada:consent` | track 4 | pub/sub: `{ userId, grantId, at }` on withdrawal | — |
| channel `kokonada:auth` | track 6 | pub/sub: `{ userId, authEpoch, reason }` | — |

`Moment.offers` (D-01) mirrors the counters durably at every `shown` and `answer`.

## D-08 · `ConsentRecord` (exists: `backend/app/models/ConsentRecord.js`) — CHANGED · track 4 · DEC-214, DEC-212

- **grantId** is the `_id` of a `status:'granted'` row. No new field; `POST /api/consent` and
  `GET /api/consent/status` start returning it (H-23, H-24).
- New fields on a `status:'withdrawn'` row: `withdrawsGrantId` (ObjectId), `clientAt` (Date), `deviceId`
  (String), `idemKey` (String), `erasure` (`{ state: 'done'|'pending', at }`). T4.
- Index (T5 · owner (b) at deploy): `{ withdrawsGrantId: 1 }` unique, `partialFilterExpression:
  { withdrawsGrantId: { $type: 'objectId' } }` — a grant is withdrawn once; a repeat is idempotent.
- `dataCategories` under DEC-212: `['heart_rate']`, plus `resting_heart_rate` if OPEN-11 keeps it; `sleep`,
  `hrv` and `historical` leave. A consent-text change and a `CURRENT_CONSENT_VERSION` bump: T4, T11, owner (c).
- **Grant binding rule (DEC-214):** a withdrawal names the grant it withdraws. If that grant is still the latest,
  behaviour is today's full withdrawal. If a newer grant exists, the newer grant stays current, and body data
  and `src:'hr'` rows recorded **before the newer grant's `grantedAt`** are erased (OPEN-07). Never a blind
  "withdraw latest".
- ConsentRecord is kept 3 years after account deletion without the email (spec r11): a T6 change to
  `erasure.js:99`, owner (b) — a TASKS row, not this build.

## D-09 · `BiometricLog` (exists: `backend/app/models/BiometricLog.js`) — CHANGED · track 4 · DEC-211

- `source` enum (`BiometricLog.js:17`) gains `ble_strap` (BE-031). Any Bluetooth heart-rate device is
  `ble_strap`. T4.
- Retention `RETENTION_DAYS = … || 90` (`BiometricLog.js:48`): 30 to match "HR 30 days" (OPEN-13). T5 · owner (b).
- `VitalSample` (`VitalSample.js:150`, 90 days): same question, OPEN-13.

## D-10 · `User` (exists: `backend/app/models/User.js`) — CHANGED · track 6

| Field | Type | Rule | Marks |
|---|---|---|---|
| `authEpoch` | Number, default 0 | carried as `ep` in `access`, `offer` and `stepup` tokens; bumped by every "sign out elsewhere" | T4 |
| `emailVerified` | Boolean, **no default** (SEC-382-1) | `true` for Google with `email_verified`; missing is a legacy, verified account; the export sends `null` for it (BE-891) | T4 |
| `emailVerifiedAt` | Date \| null | when the address was confirmed; in the export (BE-891) | T4 |
| `signupPendingAt` | Date, none | set by the email signup (H-30), cleared when its code is verified (H-31) or a reset proves the address; in the export, `null` when none (BE-891) | T4 |
| `activeDeviceId` | String \| null | the one active phone (`Device.installationId`); in the export (BE-891) | T4 |
| `adultFrom` | — | **not in the model** (`User.js` has no such path; nothing reads or writes one). It was drafted for OPEN-23, the rule for a person who turns 18; until that is ruled and built the age gate keeps no date on the account (BE-896) | T4 |
| `pushTokens` | Array of `{ token (encrypted), platform, createdAt }`, **still in the schema, never filled** | the server stores none since R-31 (no FCM): a device token in a request body is ignored (`auth.noPushTokens.test.js`). The path is a leftover, not part of the export (a credential-like secret, on the exclusion list of `userExport.coverage.test.js`); removing it from the model is a separate, safe change (BE-896) | T4 |
| `spotifyLinkedAt` | Date \| null | the server's time of the current Spotify link: written when the OAuth callback stores the token, cleared by every unlink; H-67's `clientAt` is compared with it (BE-865) | T4 |

## D-11 · `Device` (collection `devices`) — NEW · track 6

| Field | Type | Rule | Marks |
|---|---|---|---|
| `userId` | ObjectId | | |
| `installationId` | String | UUID v4 made on install, kept in Keystore-backed storage | T4 |
| `publicKey` | String | SPKI base64 of the non-exportable installation key (StrongBox when present) | T4 |
| `model` | String ≤ 64 | the user-visible model name ("דגם") | T4 |
| `firstSeenAt`, `activeSince` | Date | | |
| `knownAt` | Date | `activeSince + NEW_PHONE_KNOWN_AFTER_H` (P-27, 24 h) | |
| `revokedAt` | Date \| null | | |
| `signedOutAt` | Date \| null | a plain sign-out on this phone (H-53); cleared by the next sign-in on it. While set, its erase token only withdraws | |
| `eraseJti` | String \| null | the current erase token of this device (H-45) | |
| `purgeAt` | Date \| null | `revokedAt + 30 days` | T5 |

Indexes (T5 · owner (b) at deploy): `{ userId: 1, installationId: 1 }` unique; TTL `{ purgeAt: 1 }, { expireAfterSeconds: 0 }`.

## D-12 · `AuthCode` (collection `authcodes`) — NEW · track 6

`{ emailHash (HMAC-SHA256 of the normalised email under a server key), purpose: 'signup'|'reset'|'email_change'|'step_up',
userId|null, codeHash, attempts, createdAt, expiresAt (+10 min), consumedAt|null }`. A code never appears in a log:
the field is not named `code` (spec r10; `utils/redact.js` passes `code` through). T4.
Indexes (T5): `{ emailHash: 1, purpose: 1, createdAt: -1 }`; TTL `{ expiresAt: 1 }, { expireAfterSeconds: 0 }`.
Send and attempt counters: Redis, per (emailHash, purpose) and per IP (P-25).

## D-13 · `EmailChange` (collection `emailchanges`) — NEW · track 6

`{ userId, oldEmail (encryptedString), newEmail (encryptedString), undoTokenHash, createdAt, undoUntil (+7 days, P-26),
undoneAt|null }`. T4, T7. TTL (T5): `{ undoUntil: 1 }, { expireAfterSeconds: 86400 }`.

## D-14 · `DeletionReceipt` (collection `deletionreceipts`) — NEW · track 6

`{ receiptHash, state: 'pending'|'done', createdAt, expiresAt (+30 days) }`. No userId, no email: it answers only
"done" or "pending" (spec r11). TTL (T5): `{ expiresAt: 1 }, { expireAfterSeconds: 0 }`; unique `{ receiptHash: 1 }`.

## D-15 · Tokens — CHANGED · track 6 · BE-124

JWTs carry a `typ` claim; opaque tokens are stored only as SHA-256 hashes. Full table: [`http.md` § Tokens](http.md#tokens).
`RefreshToken` (exists) gains `deviceId` (String, T4); one family per device.

## D-16 · Legacy collections — track that stops the writes

| Collection | Today | v3 | Owner |
|---|---|---|---|
| `playlistsessions` (`PlaylistSession.js`) | one doc per generation, HR snapshot, `skipCount`, `recalibrated` | no write for a v3 set; still written by the legacy `request_playlist` until track 2 ships; `GET /api/sessions` unchanged (OPEN-21) | track 3 |
| `rewardevents`, `personalweights` | learning keyed by HR-derived `stateDomain` | no write (ADR-0019); erased at withdrawal until dropped (OPEN-04) | track 3 (writes) · track 4 (erasure) |
| `morningstates`, sleep in `MedicalProfile` | sleep consolidation | no write (DEC-212: no sleep); drop under an approved plan, owner (b) | track 4 |
| `serveevents` | 30-day serve ledger | unchanged | — |

## D-17 · Export and erasure coverage — track 4 · DEC-213, DEC-214

`backend/app/services/privacy/userDataExport.js` (`COLLECTIONS`, line 31) adds `Moment` (taps and `howNow`
decrypted for the subject), `MomentRow`, `MomentTracks`, `LearningRow`, `NextPlan`, `Device` (model and dates
only) and the withdrawn-grant fields. Account deletion (`erasure.js`, the orphan sweep's `CASCADE_MODELS`) covers
every new collection: T6, owner (b). `backend/scripts/gdpr-delete.js` is J17: owner (b), outside the six tracks.
`SentenceReport` (D-18) is in the export (last in `COLLECTIONS`), in `eraseUserChildData`, the orphan sweep's `CASCADE_MODELS`
and `scripts/gdpr-delete.js`, and goes with its moment (`momentRepo.deleteMoment`, H-08 and H-61). A withdrawal of health-data
consent deletes its health-telling rows (the step `sentence-reports`, `services/privacy/sentenceReportErasure.js`; for a replaced
grant, those of the moments made before the newer grant): T6, owner (b). `User.spotifyLinkedAt` (D-10) is in the export
(`_publicProfile`, `userDataExport.js`, BE-890) and is erased with the User document. So are `emailVerified`, `emailVerifiedAt`,
`signupPendingAt` and `activeDeviceId` (BE-891). `authEpoch` stays out as internal session state, like the token hashes. BE-895 added `ssoId`, `spotifyScopes`, `spotifyRevocationErasedAt` and
`watchToken.createdAt` and `.lastSeenAt` (never the hash); `spotifySessionPlaylistId` stays out (an internal pointer; the app says where the playlist is). The export is not allowed to
forget a field: `backend/tests/userExport.coverage.test.js` lists every path of the `User` schema as exported, carried elsewhere (`_id` as
`subjectId`), or excluded with a reason, and a new path on none of them goes red.

## D-18 · `SentenceReport` (collection `sentencereports`) — NEW · track 4 · BE-843, BE-876, BE-886

| Field | Type | Rule | Marks |
|---|---|---|---|
| `userId`, `momentId` | ObjectId | the caller's own set moment only (H-13); one report per (`userId`, `momentId`, `sentenceKey`) | T4 |
| `sentenceKey` | String | closed: `rcpt.head.auto`, `autoNone`, `bleWarm`, `stay`, `down`, `up` (the receipt's head sentence). Never the sentence's text. `HEALTH_TELLING` decides for each key whether it tells of the heart rate or the strap (today `rcpt.head.bleWarm` alone); a key added without a decision fails `sentenceReport.withdrawal.integration.test.js` | T4 |
| `reason` | String | closed: `offensive`, `untrue`, `other` | T4 |
| `lang` | String \| null | `he`, `en` | |
| `createdAt` | Date | | |
| `expiresAt` | Date | `createdAt + SENTENCE_REPORT_DAYS` (P-44, 90 days, `backend/app/config/retention.js`) | T5 |

Indexes (T5 · owner (b) at deploy): `{ userId: 1, momentId: 1, sentenceKey: 1 }` unique; TTL `{ expiresAt: 1 }, { expireAfterSeconds: 0 }`.
Deleted with its moment, with the account, and, for a health-telling key, at a withdrawal of health-data consent (D-17).
The phone keeps an offline queue of at most 10 (`pendingReports`, BE-848); the withdrawal's press drops its health-telling items.
