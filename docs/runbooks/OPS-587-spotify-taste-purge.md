# Runbook — OPS-587 (b): purge the stored Spotify-derived taste fields (owner class (b))

This is the class (b) plan `OPS-587` owes for the Spotify-derived fields that `MusicProfile` documents stored before #322. Writing it touched no production system. A session runs it only after the owner approves **this file at its blob SHA** (DEC-143, `CLAUDE.md` § The merge rule, owner class (b)), and only while that session holds a `res:atlas-prod` claim. Code references are to main at `e857da4`. The purge code is unchanged from `75132db`, the commit #322 merged as.

**Amended on 2026-12-03 (`own:ops587-plan-c7`).** The run under blob `1f86301d4871d50ef4562b823bc36cc291f0823e` stopped at A0 before any count, because C-7 then said to stop when `PROD_DB` is `test`, and production's `MONGO_DB_NAME` is `test`. This amendment changes only C-7 and step 3 of Pause & Guide 1: `PROD_DB` is `test`, tied to production as C-7 says. Every count filter and every other step is unchanged. The owner's approval of the earlier blob does not carry over: this file needs his class (b) approval at its own blob SHA (§7).

Every count filter below is a labelled block (` ```json <ID> `). `backend/tests/shadow.ops587PurgeCounts.test.js` reads those blocks from this file and runs them on a real mongod against the real model and the real `buildProfile`, so the filters the owner approves are the filters that were tested.

## 1. Purpose, authority and preconditions

**Purpose.** #322 stopped every new use of Spotify data in the taste profile. Fields an older build stored stay in the database:
- Spotify library rows;
- `knownArtistIds`;
- `topGenres`, `topArtists` and `genreSet`;
- possibly the audio-feature baselines (§4.3).

This plan removes them. Its evidence closes OPS-587 part (b).

**Authority.**
- Spotify Developer Policy §III.13: "Do not analyze the Spotify Content or the Spotify Service for any purpose", including "building profiles of users". It makes no exception for a single user or for development mode (CMP-018).
- DEC-194 items 158 and 163: the owner accepts the risk of the fields already stored. The acceptance covers only those fields and lasts only until this purge runs. Any new use stays unaccepted (item 153). CMP-018 stays HALT (BAN RISK) until this purge has run and its evidence is posted. A merge never lifts it.
- DEC-194 item 164: the purge runs **within 5 days of #322's production deploy**.
- DEC-194 item 166: production holds only the owner's account. That is his own statement, not verified. This plan checks it by count and stops if the counts disagree.

**Preconditions.** The session checks each one and records it in the evidence (§5). If any fails, the session stops at abort point A0.

| # | Precondition | How it is checked |
|---|---|---|
| C-1 | #322 is deployed in production with status SUCCESS. | **The owner** reads Railway's deployment list for the backend service and gives the session the deployed commit and the deploy time `T_d` (UTC). The session never opens Railway. Then `git merge-base --is-ancestor 75132db <deployed>` must exit 0. |
| C-2 | The deadline. | The deadline is `T_d` + 120 h. S5 must end before it. If it cannot, see A4. |
| C-3 | The running code is the code this plan was read from. | Record origin/main's SHA. `git diff --quiet 75132db <deployed> -- backend/app` must exit 0. If it does not, go to the narrower check in the next row; any other exit is a stop. |
| C-3b | The narrower check (only when C-3 does not exit 0). | `git diff --quiet 75132db <deployed> --` with `backend/app/services/musicProfileService.js`, `backend/app/services/musicProfileView.js`, `backend/app/utils/spotifyContent.js`, `backend/app/services/spotify.js`, `backend/app/services/musicClassifier.js`, `backend/app/controllers/integrationsController.js`, `backend/app/workers/reclassify.worker.js`, `backend/app/workers/youtubeRetention.worker.js`, `backend/app/services/privacy/spotifyErasure.js`, `backend/app/models/MusicProfile.js`, `backend/app/models/User.js` and `backend/app/models/UnclassifiedTrack.js` exits 0. **And** `git grep -n "MusicProfile\.\(updateOne\|updateMany\|findOneAndUpdate\|bulkWrite\|insertMany\|create\|replaceOne\)\|MusicProfile\.collection" <deployed> -- backend/app` lists exactly the three writers at `75132db`: `musicProfileService.js` (`findOneAndUpdate`), `reclassify.worker.js` and `youtubeRetention.worker.js` (`updateOne`). |
| C-4 | The production claim. | A live `res:atlas-prod` claim through `/claim`. |
| C-5 | No deploy during the run. | No merge to `main` from S1 until S5 ends, because a merge deploys. The owner sees no deploy in progress at S1. |
| C-6 | The pre-deploy caches have expired. | **Pause & Guide 1, steps 1 to 4.** The owner reads `SELECTION_POOL_TTL_S` in Railway. The session never reads it. The run starts no earlier than `T_d` + max(12 h, `SELECTION_POOL_TTL_S`). By then every Redis entry built from the raw profile has expired: the pool partitions (`candidatePool.js:26`, 12 h when the variable is unset), `disc:bio:` (`discoveryCache.js:34`, 6 h) and the shadow buffers (`shadowBufferRepo.js:10`, 30 min). The evidence records the value and the start time. |
| C-7 | The production database, named. | `PROD_DB` is `test`. The owner read `MONGO_DB_NAME` = `test` in the backend's production variables on 2026-12-03. `test` is also the driver's default name, so the name alone proves nothing, and two facts tie it to production. First, `assertDbName` (`backend/app/config/db.js:11-25`, called at `:40`) throws at boot when `MONGO_DB_NAME` is set and the connection's name differs, so an Active deployment with `MONGO_DB_NAME` = `test` is connected to `test`. Second, **Pause & Guide 1, step 3:** the owner reads `MONGO_DB_NAME` again and, in the active deployment's Deploy Logs, the boot line `MongoDB connected [db=test]` (`db.js:41`). Every count names `database: PROD_DB`, that is `test`, and its collection. Third, in the same step the owner reads on screen the host in `MONGO_URI` and compares it with the host C-8 confirms for the MCP, so the database the counts read is the one the backend writes. Stop if `MONGO_DB_NAME` is not `test`, if that log line is missing or names another database, if the active deployment does not carry C-1's commit, or if the host in `MONGO_URI` differs from the MCP's host (C-8). The single account is U1. |
| C-8 | The MongoDB MCP is read-only from S1 to S5. | **Pause & Guide 2.** The session starts S1 only after the owner says which of the two ways below is in force, and, under either way, confirms in his own words that the MCP connection's host is the production Atlas cluster (the read-only switch alone ties nothing to production, SA344-7). The evidence line records the way (`read-only: flag` or `read-only: atlas-user`) and `host confirmed: <his words>`. |

### Pause & Guide 1 — the owner reads three values in Railway (read only)

1. Open railway.app, select the Kokonada project, and open the backend service in the production environment.
2. **Deployments** tab: find the deployment that carries #322's merge, or a later commit. Give the session its commit SHA, its status, and the time it went live (UTC).
3. **Variables** tab: read `MONGO_DB_NAME`, and give the session its value; C-7 expects `test`. Then open the active deployment's **Deploy Logs**, search for `MongoDB connected`, and give the database name that line shows (C-7 expects `db=test`). Back in **Variables**, read on screen the host in `MONGO_URI` (the part after `@`), and say in your own words whether it is the host the MongoDB MCP uses (C-8). Never paste the URI.
4. In the same tab, read `SELECTION_POOL_TTL_S`, and give the value, or say "not set". Change nothing. Reply "DONE".

### Pause & Guide 2 — make the MongoDB MCP read-only (pick one)

**Way A, the MCP's own switch (`read-only: flag`):**
1. Open the MongoDB MCP server's configuration in the agent's settings (the `mongodb` plugin entry).
2. Add the environment variable `MDB_MCP_READ_ONLY` with the value `true` (or add the `--readOnly` argument to its command line).
3. Restart the session, so the MCP starts again with the flag.
4. The session lists its MongoDB tools and confirms that no write tool (`insert-many`, `update-many`, `delete-many`, `drop-collection`, `drop-database`, `create-index`, `rename-collection`, `create-collection`) is offered.
5. In Atlas, open the project's cluster and its **Connect** dialog. Compare its host with the host of the connection string the MCP's configuration uses, read on screen and never pasted. Tell the session, in your own words, that the MCP's host is the production cluster. Optionally, also confirm that the app build on your phone targets the production API. Reply "DONE".

**Way B, a read-only Atlas user (`read-only: atlas-user`):**
1. In Atlas, open the project, then **Database Access**, then **Add New Database User**.
2. Choose password authentication, and choose a temporary user name. Under **Specific Privileges**, grant only `read` on `PROD_DB`, and nothing else: no built-in role, and no right on any other database. Set **Temporary User** to expire in 7 days.
3. Put that user's connection string only into the user-level configuration of the MongoDB plugin, outside every repository, in place of the current one. Never put it into a tracked file such as `.mcp.json`, and never paste it into the chat. Then restart the session.
4. Tell the session, in your own words, that the host in that connection string is the production Atlas cluster (the host shown in the cluster's **Connect** dialog). Optionally, also confirm that the app build on your phone targets the production API.
5. After S5, delete the temporary user in **Database Access**. Reply "DONE".

## 2. The pre-check (S1, read only)

**The one rule.** Every count in this plan has an expected value in §2.6. **Any count that differs from its expected value is a STOP at the current abort point** (A1 at S1, A2 at S2, A3 at S4, A5 at S5). The session then posts the counts it has and waits for the owner.

Each count is one `count` call through the MongoDB MCP (`db.<collection>.countDocuments(<filter>)`) on `database: PROD_DB`, with the filter exactly as written. The session never runs `find` or `aggregate` and never reads a document, so its transcript holds no id, title, artist or genre.

### 2.1 `PROD_DB.users`

```json U1
{}
```

```json U2
{"spotifyToken.blob": {"$type": "string"}}
```

U2 counts the Spotify-linked users, the same test as `spotifyStatus` (`integrationsController.js:217`).

```json U3
{"youtubeMusicToken": {"$ne": null}}
```

A stored YouTube token would make the rebuild call YouTube (`musicProfileService.js:486,502`), and YouTube is sealed (DEC-122).

**I1 is informational.** It is outside the one rule, because it measures the grant, not the stored data:

```json I1
{"spotifyScopes": {"$regex": "user-top-read|user-read-recently-played|playlist-read-private|playlist-read-collaborative"}}
```

#322 stopped asking for these scopes. A grant made before keeps them until the next reconnect (`spotify.js:19-28`). Whether Spotify narrows an earlier grant is **not verified**. A 1 after S2 is reported for least privilege (`BE-310`) and does not stop the purge.

### 2.2 `PROD_DB.musicprofiles`

```json P1
{}
```

**P2 is the shipped selector.** It is `spotifyDerivedProfileSelector()` (`musicProfileView.js:56-71`), the filter `countSpotifyDerivedProfiles` reports as `spotifyDerived`. The test pins this block to the function.

```json P2
{"$or": [
  {"library.provider": "spotify"},
  {"library.recordingKey": {"$regex": "^spotify:"}},
  {"library.uri": {"$regex": "^spotify:"}},
  {"library.canonicalKey": {"$regex": "^spotify:"}},
  {"library": {"$elemMatch": {"provider": {"$in": [null, ""]}}}},
  {"knownArtistIds.0": {"$exists": true}}
]}
```

P3 and P4 are P2's two parts:

```json P3
{"$or": [
  {"library.provider": "spotify"},
  {"library.recordingKey": {"$regex": "^spotify:"}},
  {"library.uri": {"$regex": "^spotify:"}},
  {"library.canonicalKey": {"$regex": "^spotify:"}},
  {"library": {"$elemMatch": {"provider": {"$in": [null, ""]}}}}
]}
```

```json P4
{"knownArtistIds.0": {"$exists": true}}
```

**P5 is the wide row count.** It counts every profile holding a library row whose provider is anything other than exactly `youtube_music`, or whose identity contains `spotify:` in any case. The JS predicate `isSpotifyDerivedLibraryRow` (`spotifyContent.js:25-39`) trims, ignores case, and treats any non-string or blank provider (an NBSP included) as untagged. Mongo's `\s` does not match an NBSP, so P5 does not try to mirror the trim. It over-counts on purpose: it counts every row the predicate drops (`BE-345`, RA-11), and the test pins NBSP, case and untagged rows.

```json P5
{"library": {"$elemMatch": {"$or": [
  {"provider": {"$ne": "youtube_music"}},
  {"recordingKey": {"$regex": "spotify:", "$options": "i"}},
  {"uri": {"$regex": "spotify:", "$options": "i"}},
  {"canonicalKey": {"$regex": "spotify:", "$options": "i"}}
]}}}
```

**P6 is RA-2's gap, the footprint-only profiles.** RA-2 comes from #322's resilience audit at `8abd815`, under NOT VERIFIED, and was carried in `75866da`. In its words, the selector "relies on 'a Spotify-derived footprint always has a Spotify row or knownArtistIds', which may not hold for profiles written before knownArtistIds existed. Needs a read-only count of profiles with a non-empty topGenres or genreSet that the selector does not match." P6 is that count, widened to `topArtists`. It counts profiles with no row P5 counts (and P5 counts every row P3 counts), no `knownArtistIds`, and a non-empty footprint:

```json P6
{"$and": [
  {"$nor": [
    {"library": {"$elemMatch": {"$or": [
      {"provider": {"$ne": "youtube_music"}},
      {"recordingKey": {"$regex": "spotify:", "$options": "i"}},
      {"uri": {"$regex": "spotify:", "$options": "i"}},
      {"canonicalKey": {"$regex": "spotify:", "$options": "i"}}
    ]}}},
    {"knownArtistIds.0": {"$exists": true}}
  ]},
  {"$or": [{"topGenres.0": {"$exists": true}}, {"topArtists.0": {"$exists": true}}, {"genreSet.0": {"$exists": true}}]}
]}
```

P6a counts the profiles in P6 with no source row at all:

```json P6a
{"$and": [
  {"$nor": [
    {"library": {"$elemMatch": {"$or": [
      {"provider": {"$ne": "youtube_music"}},
      {"recordingKey": {"$regex": "spotify:", "$options": "i"}},
      {"uri": {"$regex": "spotify:", "$options": "i"}},
      {"canonicalKey": {"$regex": "spotify:", "$options": "i"}}
    ]}}},
    {"knownArtistIds.0": {"$exists": true}}
  ]},
  {"$or": [{"topGenres.0": {"$exists": true}}, {"topArtists.0": {"$exists": true}}, {"genreSet.0": {"$exists": true}}]},
  {"library.provider": {"$ne": "youtube_music"}}
]}
```

P6b counts the profiles in P6 whose footprint sits beside YouTube rows:

```json P6b
{"$and": [
  {"$nor": [
    {"library": {"$elemMatch": {"$or": [
      {"provider": {"$ne": "youtube_music"}},
      {"recordingKey": {"$regex": "spotify:", "$options": "i"}},
      {"uri": {"$regex": "spotify:", "$options": "i"}},
      {"canonicalKey": {"$regex": "spotify:", "$options": "i"}}
    ]}}},
    {"knownArtistIds.0": {"$exists": true}}
  ]},
  {"$or": [{"topGenres.0": {"$exists": true}}, {"topArtists.0": {"$exists": true}}, {"genreSet.0": {"$exists": true}}]},
  {"library.provider": "youtube_music"}
]}
```

**P7 is the baselines, which no selector clause tests (§4.3).** P7a covers the five baselines the rebuild writes:

```json P7a
{"$or": [
  {"tempoBaseline": {"$ne": null}}, {"energy": {"$ne": null}}, {"valence": {"$ne": null}},
  {"acousticness": {"$ne": null}}, {"danceability": {"$ne": null}}
]}
```

P7b is `instrumentalness`. The rebuild does not write it (`musicProfileService.js:496`), so it must already read 0 at S1:

```json P7b
{"instrumentalness": {"$ne": null}}
```

**E1 is the exact shape (RA-1).** E1 counts a profile only when every field it holds is a field of the model at `e857da4`, with:
- `additionalProperties: false`, so a leftover top-level field no selector names fails the profile;
- every taste array empty;
- every baseline missing or null.

That is the shape a clean rebuild writes. The test pins E1 = 1 after a real rebuild, and E1 = 0 when a legacy field survives one.

```json E1
{"$jsonSchema": {
  "bsonType": "object",
  "additionalProperties": false,
  "required": ["_id", "userId", "library", "topGenres", "topArtists", "genreSet", "knownArtistIds", "lastAnalyzed"],
  "properties": {
    "_id": {"bsonType": "objectId"},
    "userId": {"bsonType": "objectId"},
    "library": {"bsonType": "array", "maxItems": 0},
    "topGenres": {"bsonType": "array", "maxItems": 0},
    "topArtists": {"bsonType": "array", "maxItems": 0},
    "genreSet": {"bsonType": "array", "maxItems": 0},
    "knownArtistIds": {"bsonType": "array", "maxItems": 0},
    "tempoBaseline": {"bsonType": "null"},
    "energy": {"bsonType": "null"},
    "valence": {"bsonType": "null"},
    "acousticness": {"bsonType": "null"},
    "danceability": {"bsonType": "null"},
    "instrumentalness": {"bsonType": "null"},
    "lastAnalyzed": {"bsonType": "date"},
    "createdAt": {"bsonType": "date"},
    "updatedAt": {"bsonType": "date"},
    "__v": {"bsonType": ["int", "long", "double"]}
  }
}}
```

**L1 and L2 test the tool and the type (RA-2).** If the tool passes `{"$date": …}` through as a plain object, not a date, L1 reads 0, and the test pins that case. A `lastAnalyzed` stored as anything other than a date makes L2 differ from P1. Both are STOPs under the one rule.

```json L1
{"lastAnalyzed": {"$gte": {"$date": "2000-01-01T00:00:00Z"}}}
```

```json L2
{"lastAnalyzed": {"$type": "date"}}
```

**P8 is the rebuild marker.** `T_r` is set in §3.

```json P8
{"lastAnalyzed": {"$gte": {"$date": "<T_r>"}}}
```

### 2.3 `PROD_DB.unclassifiedtracks`

**X1 is P5's test over `track.*`.** A pooled Spotify row would be put back into the library by the next reclassify run (`reclassify.worker.js:32-44,68`). The classifier pools only YouTube rows (`musicClassifier.js:81`).

```json X1
{"$or": [
  {"track.provider": {"$ne": "youtube_music"}},
  {"track.recordingKey": {"$regex": "spotify:", "$options": "i"}},
  {"track.uri": {"$regex": "spotify:", "$options": "i"}},
  {"track.canonicalKey": {"$regex": "spotify:", "$options": "i"}}
]}
```

### 2.4 RA-2: can a footprint-only profile be told apart from a YouTube footprint?

**No, not from the stored data.** `topGenres`, `topArtists` and `genreSet` are merged across providers and keep no per-entry source (`musicProfileView.js:14-18`). A YouTube build can also store a footprint without rows behind it: it ranks subscriptions and topic genres that never become rows (`musicProfileService.js:520-563`), and the classifier can drop every row. So P6a and P6b bound the gap. They do not prove a Spotify source.

**So the plan never decides by source.** Every targeted profile ends with the footprint that `recomputeFootprint` derives from its non-Spotify rows, which is what generation already reads through `generationView` (`musicProfileView.js:36-50`). Nothing permitted is lost: YouTube data has no permitted use while YouTube is sealed (DEC-122, DEC-040).

**The gap's origin is narrow.**
- `knownArtistIds` and `genreSet` arrived on 2026-06-29 (`2ed5760`). `topGenres` and `library` date from 2026-06-19 (`a5ee68b`, `90c0ca0`).
- Every later Spotify build filled `knownArtistIds` from the top artists.
- All three writers rewrite the footprint from the rows they keep (C-3b).

So a Spotify-sourced footprint-only profile needs either a build from those ten days with an empty library, or a writer that C-3b would show. Under item 166, the Reconnect (§3) overwrites the footprint whatever its source, and P6 must read 0 after it.

### 2.5 What S1 runs

S1 runs U1, U2, U3, I1, P1 to P7b, E1, L1, L2 and X1, and records each value with the time.

### 2.6 Expected values

| Count | S1 | S2 control (before the tap) | After the Reconnect (S2, and S5) | After the Disconnect fallback (S2, and S5) |
|---|---|---|---|---|
| U1 | 1 | – | 1 | 1 |
| U2 | 1 | – | 1 | 0 |
| U3 | 0 | – | 0 | 0 |
| P1 | 0 or 1 | – | 1 | 0 |
| P2, P3, P4, P5, P6, P6a, P6b, P7a | 0 or 1 each, with P5 ≥ P3 | – | 0 | 0 |
| P7b | 0 | – | 0 | 0 |
| E1 | 0 or 1, at most P1 | – | 1 (= P1) | 0 (= P1) |
| L1, L2 | both = P1 | – | 1 | 0 |
| P8 | – | 0 | 1 | 0 |
| X1 | 0 | – | 0 | 0 |
| I1 | recorded | – | recorded, 0 expected (§2.1) | 0 (Disconnect writes `''`, `integrationsController.js:201`) |

At S1:
- U1 > 1 or P1 > 1 means item 166's premise has failed, and the owner rules on a new plan.
- U2 = 0 means there is no link to reconnect.
- P5 < P3 means a filter was mistyped.
- P7b > 0 means a value that no code writes and the rebuild would not clear.

## 3. The Reconnect (S2, the owner on his phone)

**The control, just before the tap.**
1. The session takes the current UTC time, floors it to the minute, and subtracts 2 minutes. That is `T_r`, written `YYYY-MM-DDTHH:MM:00Z` (for example `2026-12-05T09:41:00Z`), and that exact text replaces `<T_r>` in P8. Record it.
2. Count P8 with that `T_r`. It must read 0 (the negative control). Then the owner taps.

**What the owner does.** In the app: Profile, then the Spotify row, then **Reconnect** (`ProfileScreen.tsx:107-112,327`). Spotify's OAuth runs again in place.

**Do not use Disconnect.** In a build at `e857da4`, `SPOTIFY_BETA_CONNECT` is `false` (`betaFlags.ts:19`), and a disconnected account sees no Connect button (`ProfileScreen.tsx:326-335`).

### 3.1 What the Reconnect does, from the code

1. `spotifyCallback` stores the new token and `spotifyScopes` (`integrationsController.js:135-158`), and the authorize URL asks only for the trimmed scopes (`spotify.js:16-35`).
2. It then runs `buildProfile` in the background (`integrationsController.js:161-173`). With U3 = 0 there is no YouTube token, so the YouTube branch (`musicProfileService.js:502`) is skipped, and `library`, `topGenres`, `topArtists` and `genreSet` stay `[]`.
3. The link check passes while he stays linked (`:605-609`). One `findOneAndUpdate({ userId }, { $set: … }, { upsert: true })` writes (`:612-624`).

That write sets these fields:

| Field | Value written | Code |
|---|---|---|
| `library` | the whole array is replaced by `[]`, so every Spotify row goes | `:621`; `spotifyTasteOff.test.js:87-96` |
| `topGenres`, `topArtists`, `genreSet` | `[]` | `:489-491,617-619` |
| `knownArtistIds` | `[]` | `:494,620` |
| `tempoBaseline`, `energy`, `valence`, `acousticness`, `danceability` | `null` | `:496,616` |
| `lastAnalyzed` | now (P8) | `:622` |

So the Reconnect clears the library rows too: the `$set` replaces the array, it does not pull from it.

It does **not** clear:
- `instrumentalness`, which is not in `averages` (`:496`). No code in the repository's history writes it, and S1 already requires P7b = 0.
- A top-level field that no current code writes. The `$set` leaves it in place, and E1 catches it.
- `UnclassifiedTrack` rows (X1).
- `PlaylistSession` and `ServeEvent` Spotify content (not taste; their own clocks govern them; out of scope).
- The global corpora (ADR 0011).
- Redis (C-6).
- Anything, if the build never writes: a failed OAuth, the link check returning `null` (`:605-609`), or the race check deleting the document (`:627-631`). P8 catches all three.

### 3.2 Verifying the Reconnect, by count only

Wait for the app to show 100 %, or 10 minutes. Then run every count in §2.6's "After the Reconnect" column.
- If P8 = 0, the owner may tap Reconnect once more, with a new control and a new `T_r`. If P8 is 0 again, stop at A2.
- Any other difference from the column is a STOP at A2, with no write.

The likeliest causes, which are found before anything else is done:
- E1 = 0 while P2 to P7b read 0: a leftover top-level field. Only a script can name which field without reading the document.
- A writer racing the rebuild.
- Code that differs from what C-3 checked.

**The Disconnect fallback.** It is used only on the owner's own word, after he has been told what it does. The in-app Disconnect clears the token and scopes, then runs `purgeSpotifyData(userId)` with `profile: 'whole'` (`integrationsController.js:196-210`, `spotifyErasure.js:35-67`). Its one `deleteOne` removes his whole `MusicProfile` document, so E1 = P1 = 0. It also deletes:
- all his `ServeEvent` rows;
- the Spotify content of his sessions;
- his Spotify `UnclassifiedTrack` rows;
- his Redis keys.

It leaves him without Spotify in any build where `SPOTIFY_BETA_CONNECT` is `false`. It is Spotify's own disconnect-erasure path (Developer Terms V.8), and the only whole-profile deletion this plan allows. Its expected values are §2.6's last column.

## 4. The purge (S4)

### 4.1 Expected path, and the route decision

Under item 166, **S2 is the purge**: the product's own reviewed write (`buildProfile`'s `$set`, keyed by `userId`) clears the single profile, and the session writes nothing. If §3.2 matches its column, S4 is skipped.

Any leftover is already a STOP at A2. For that case the only write route is a reviewed script, never MongoDB MCP write calls, for three reasons:
1. **The footprint must be re-derived in JavaScript.** Re-deriving it needs `recomputeFootprint` (`musicProfileService.js:681-708`) and `isSpotifyDerivedLibraryRow`. An MQL copy of either would drift from the code generation reads.
2. **A per-`_id` write through the MCP exposes data.** It needs a `find`, which brings full ObjectIds and library contents into a transcript.
3. **The MCP has no safety rails.** It has no dry run and no test, and C-8 has made it read-only anyway.

This approval does **not** approve S4. S4 runs only after both of these:
- `BE-351` merges (the script, its dry run and its tests, under J17's reviewers);
- the owner approves this file amended with one line naming the script's path and blob SHA, which is a new blob SHA and a new approval.

### 4.2 The operation `BE-351` implements (the specification of S4)

The script is `backend/scripts/purgeSpotifyTaste.js`, modelled on `purgeSpotifyCorpus.js`.

**Modes.**
- A dry run is the default.
- `--apply` makes it write.
- `--max <n>` (default 1, item 166) refuses `--apply` when the dry run targets more than `n` profiles.

**Selection.**
- The cursor filter is `{"$or": [P2, P5, P6, P7a, P7b, {"$nor": [E1]}]}`, using the documents of §2.2. `$nor: [E1]` reaches a profile whose only leftover is a top-level field.
- The cursor is `MusicProfile.collection.find(<filter>).batchSize(50)`, read in batches of 50 and written one profile at a time, in order.

**The update, for each profile:**
- `kept = library.filter(r => r && !isSpotifyDerivedLibraryRow(r))`, the JS predicate, not P5;
- `fp = recomputeFootprint(kept)`;
- `$set` = `{ library: kept, knownArtistIds: [], topGenres: fp.topGenres, topArtists: fp.topArtists, genreSet: fp.genreSet, tempoBaseline: null, energy: null, valence: null, acousticness: null, danceability: null, instrumentalness: null }`;
- `$unset` = each top-level key outside E1's `properties`. Only the count of such keys is logged, never their names or values. This is the only `$unset`, and it removes fields no current code reads.
- If the profile already has that shape, it counts as `unchanged` and nothing is written.
- Otherwise the write is `updateOne({ _id: doc._id, updatedAt: doc.updatedAt ?? null }, { $set, $unset })`. A `matchedCount` of 0 counts as `raced`, and a later run picks the profile up.

**Why these fields.** The selector tests only rows and `knownArtistIds`, but #322's code treats every one of these as Spotify-derived:
- library rows (`spotifyContent.js:31-39`, untagged rows included);
- `knownArtistIds`, which only Spotify ever filled (`musicProfileService.js:492-494`, `MusicProfile.js:29-31`);
- the footprint, re-derived from what remains (`musicProfileView.js:42`, `recomputeFootprint` at `:681-686`);
- the baselines (§4.3).

**Safety properties.**
- Idempotent: a second run finds every profile `unchanged`.
- Never used: `deleteMany`, `deleteOne`, `bulkWrite` or a pipeline update. No profile is deleted: an empty taste means no filter (DEC-194 item 142).
- `lastAnalyzed` is never touched (the YouTube retention clock reads it, `youtubeRetention.worker.js:76-80`).
- No field of `MusicProfile` is encrypted, so T7 does not apply.

**What it logs.** Counts only: `scanned`, `targeted`, `updated`, `unchanged`, `raced`, `rowsRemoved`, `footprintsRewritten`, `baselinesCleared` and `strayFieldsRemoved`, plus every §2.2 count before and after. Never an id, email, title, artist, genre, field name or value.

**Its tests.** On a real mongod. They cover:
- idempotence;
- a raced write;
- a YouTube-row profile re-derived;
- a provider of NBSP (U+00A0), whitespace, upper-case `SPOTIFY` or a non-string, each selected by the JS predicate;
- a stray top-level field removed;
- no id or value in the log.

### 4.3 The baselines (P7a, P7b)

The five baselines were averages of Spotify audio features (`90c0ca0`). YouTube has no audio-features API, so any non-null value is Spotify-derived.

`withoutSpotifyTaste` spreads the profile (`musicProfileView.js:42`), and `_buildEmotionPrompt` puts four of them into the LLM prompt (`geminiEngine.js:172,203-206`, reached from `biometricHandler.js:1007,1375`). That is a §III.14 problem whenever one is non-null.

Whether any is non-null in production is **not verified**. Spotify closed audio features to new apps in November 2024, so P7a is expected to be 0. A P7a above 0 at S1 is recorded, and under `BE-352` it is reported to the compliance-auditor. The read-side fix is `BE-352`.

## 5. The post-check (S5) and the evidence

S5 runs every count in the column of the branch taken, once, and again at least 1 h later. `spotifyDerived: 0` (P2) is necessary but not enough. P5, RA-2's P6 and E1 = P1 must hold too.

Any difference from the column is a STOP at **A5**. The purge is not recorded as run; the owner is told.

**The evidence. The owner chooses where it goes at his (b) approval; option 1 is the default.**

**Option 1 (default): a public counts-only record.** A comment on PR #344, and an update line on `OPS-587`. It carries:
- the plan's blob SHA and the owner's words;
- the main and deployed SHAs, `PROD_DB`, the C-8 read-only way, and the C-6 value;
- the date (no clock time) of S1, S2 and S5;
- the P, E, L and X1 counts.

It carries no `T_r`, no U or I1 values and no time of the owner's own actions. Those would show, on a public repository, that he has Spotify linked and when he used the app (SA344-5).

**Option 2: the full record in private.** The full block below goes to `Kokonada-private/ops587/purge-evidence-<date>.md`. Its first line is `salt: <32 random hex characters>`, drawn once for this file (for example `node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"`), so its SHA-256 cannot be confirmed by guessing the counts and times. The public comment carries only that file's SHA-256 and the P, E, L and X1 counts.

**Under both options, P1 and P8 show the branch taken** (§2.6: 1 and 1 after a Reconnect, 0 and 0 after a Disconnect), and so whether the owner kept Spotify linked (SA344-9). The owner decides at his (b) approval whether the public record carries P1 and P8, or says only "every count matched its column" with the counts kept in the private record.

```
OPS-587 (b) purge — plan docs/runbooks/OPS-587-spotify-taste-purge.md @ blob <sha> (approved: "<the owner's words>")
main <sha> · deployed <sha> · T_d <UTC> · deadline <UTC> · PROD_DB <name> · read-only: <flag|atlas-user> · host confirmed: "<his words>" · SELECTION_POOL_TTL_S <value|unset> · start <UTC>
S1 <UTC>  U1= U2= U3= I1= · P1= P2= P3= P4= P5= P6= P6a= P6b= P7a= P7b= E1= L1= L2= · X1=
S2 T_r <UTC> · control P8=0 · branch reconnect|disconnect · check <UTC>  (every count of its column)
S4 skipped | BE-351 @ <blob sha>: scanned= targeted= updated= unchanged= raced= rowsRemoved= strayFieldsRemoved=
S5 <UTC>  (every count) · S5+1h <UTC>  (every count)
```

Neither option carries a full ObjectId, an email, a title, an artist, a genre or a value, anywhere.

The compliance-auditor reads the evidence to lift CMP-018's HALT and record §III.13 closed (DEC-039). That review is not part of this plan.

## 6. Rollback and abort

**There is no rollback.** Removing these fields is the purpose, and it is irreversible:
- No backup copy of the purged fields is kept. Spotify's policy forbids keeping them.
- The session never reads a document, so no transcript holds a copy.
- One residual remains: if the Atlas cluster keeps backups, snapshots taken before the run hold the old fields until they age out. Nothing is ever restored from them (`OPS-666`).

**Abort points:**
- **A0:** a precondition of §1 fails.
- **A1:** a count at S1 differs from its expected value.
- **A2:** the S2 control or the S2 check differs from its expected value.
- **A3:** at S4 (script route only), the dry run targets more than `--max`, or `raced` > 0 on two runs.
- **A4:** the deadline would pass. Report it to the owner at once. A miss is recorded against item 164, never hidden.
- **A5:** an S5 count differs from its expected value.

Nothing is written before the tap. Stopping before S2 costs nothing. At every abort the session posts the counts it has and waits; it never improvises a write.

## 7. What the owner approves

The owner approves **this file at the blob SHA he names, and nothing else**. A step changed after that SHA is not approved (DEC-143).

**The approval covers:**
- the preconditions and Pause & Guide steps of §1;
- the counts of §2 and §5, through the MongoDB MCP `count` tool only, on `PROD_DB`, with exactly these filters, while C-8 holds;
- his own Reconnect (§3);
- the Disconnect fallback, only on his separate word in the session;
- his choice of evidence option (§5).

**It does not cover:**
- any MCP write tool;
- `find` or `aggregate` against production;
- S4, until this file is amended with `BE-351`'s blob SHA and approved again;
- Redis, Railway variables beyond Pause & Guide 1's reads, or any other collection.

## 8. Out of scope

- The disposable account B for `MB-250` (DEC-194 item 170), which gets its own class (b) plan. This plan stops on U1 > 1.
- The scopes and the client: `BE-310` (done in #322), `BE-343` (`streaming`), and the client ID.
- The read-side code rows: `BE-311`, `BE-340`, `BE-344`, `BE-345` (P5 covers it for this run), `BE-352` and `BE-052`.
- The global corpora (ADR 0011), and `PlaylistSession` and `ServeEvent` Spotify content under their own clocks.
