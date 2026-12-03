# Runbook — OPS-587 (b): purge the stored Spotify-derived taste fields (owner class (b))

This is the class (b) plan that `OPS-587` owes: it removes the Spotify-derived fields that `MusicProfile` documents stored before #322. Writing it touched no production system. A session runs it only after the owner approves **this file at its blob SHA** (DEC-143, `CLAUDE.md` § The merge rule, owner class (b)), and that session holds a `res:atlas-prod` claim. Code references are to main at `75132db`, the commit #322 merged as.

## 1. Purpose, authority and preconditions

**Purpose.** #322 stopped every new use of Spotify data in the taste profile. `buildProfile` reads no Spotify endpoint, and every generation read goes through `musicProfileView.generationView`. The fields an older build stored are still in the database: Spotify library rows, `knownArtistIds`, `topGenres`, `topArtists` and `genreSet`, and possibly the audio-feature baselines (§4.3). This plan removes them, and its evidence closes OPS-587 part (b).

**Authority.**
- Spotify Developer Policy §III.13: "Do not analyze the Spotify Content or the Spotify Service for any purpose", including "building profiles of users". It makes no exception for a single user or for development mode (CMP-018).
- DEC-194 items 158 and 163: the owner accepts the risk of the fields already stored, only those fields, and only until this purge runs. Any new use stays unaccepted (item 153). CMP-018 stays HALT (BAN RISK) until this purge has run and its evidence is posted. The HALT never lifts at a merge (CMP-018:28-29).
- DEC-194 item 164: the purge runs **within 5 days of #322's production deploy**.
- DEC-194 item 166: production holds only the owner's account. This is the owner's own statement and has not been verified. This plan checks it by count (§2) and stops if the count disagrees.

**Preconditions.** The session checks every one of these and records it in the evidence (§5). If any one fails, it stops (abort point A0).

| # | Precondition | How the session checks it |
|---|---|---|
| C-1 | #322 is deployed in production with status SUCCESS. | Railway's deployment list for the backend service, read only, or the owner's screenshot of it. Record the deployed commit and the deploy time `T_d` (UTC). `git merge-base --is-ancestor 75132db <deployed>` exits 0. |
| C-2 | The deadline holds. | The deadline is `T_d` + 5 days (120 h). Record it. The run starts and S5 ends before it. If the deadline cannot be met, stop and tell the owner: missing it breaks item 164. |
| C-3 | The code this plan was written against is the code that is running. | Record origin/main's SHA at the start. `git diff --quiet 75132db <deployed> -- backend/app/services/musicProfileService.js backend/app/services/musicProfileView.js backend/app/utils/spotifyContent.js backend/app/controllers/integrationsController.js backend/app/models/MusicProfile.js backend/app/models/User.js` exits 0. On any other exit, stop: every step below was read from `75132db`. |
| C-4 | The session holds the production claim. | A live `res:atlas-prod` claim through `/claim` (`node scripts/coord/coord.js status` shows it). |
| C-5 | No deploy happens during the run. | No merge to `main` from S1 until S5 ends, because a merge deploys production. Hold every merge, including your own. Railway shows no deploy in progress at S1. |
| C-6 | The pre-deploy caches have expired. | The run starts at least 12 h after `T_d`. By then every Redis entry built from the raw profile before the deploy has expired by its TTL: the pool partitions (`candidatePool.js:26`, 12 h default; production's `SELECTION_POOL_TTL_S` is not read by this plan, so if the owner knows it is set higher, wait that long), `disc:bio:` (`discoveryCache.js:34`, 6 h) and the shadow buffers (`shadowBufferRepo.js:10`, 30 min). This purge does not touch Redis. |
| C-7 | The connection is production, and only reads are used. | The MongoDB MCP's `count` tool is the only tool the session calls (§7). Before S1, the owner confirms in his own words that the preconfigured connection is the production database. |

The deploy time `T_d` and the deadline belong to the run's evidence, not to this file. Recording them here would change the blob SHA the owner approves. `OPS-587` holds them from #344's merge on.

## 2. The pre-check (S1, read only)

S1 is counts only. Each count is one `count` call through the MongoDB MCP (equivalently, `db.<collection>.countDocuments(<filter>)`), with the filter written exactly as below. **The session never runs `find` or `aggregate` and never reads a document.** Its transcript therefore holds no id, title, artist or genre. The regular expressions are anchored and case-sensitive unless they carry `$options: "i"`.

### 2.1 The `users` collection

| Id | Filter | Expected (item 166) | Why |
|---|---|---|---|
| U1 | `{}` | `1` | The single-account premise. |
| U2 | `{"spotifyToken": {"$ne": null}}` | `1` | The owner is linked, so a Reconnect is possible (§3). |
| U3 | `{"youtubeMusicToken": {"$ne": null}}` | `0` | A stored YouTube token makes the rebuild call YouTube (`musicProfileService.js:486,502`). YouTube is sealed (DEC-122). |
| U4 | `{"spotifyScopes": {"$regex": "user-top-read\|user-read-recently-played\|playlist-read-private\|playlist-read-collaborative"}}` | `0` or `1` before S2, `0` after | #322 dropped these scopes. A grant made earlier keeps them until the next reconnect (`spotify.js:19-28`). |

### 2.2 The `musicprofiles` collection

**P2 is the shipped selector.** It is `spotifyDerivedProfileSelector()` (`musicProfileView.js:56-71`), the filter that `countSpotifyDerivedProfiles` (`:78-86`) counts as `spotifyDerived`:

```json
{"$or": [
  {"library.provider": "spotify"},
  {"library.recordingKey": {"$regex": "^spotify:"}},
  {"library.uri": {"$regex": "^spotify:"}},
  {"library.canonicalKey": {"$regex": "^spotify:"}},
  {"library": {"$elemMatch": {"provider": {"$in": [null, ""]}}}},
  {"knownArtistIds.0": {"$exists": true}}
]}
```

**P3** (`withSpotifyRows`) is P2 without its last clause. **P4** (`withKnownArtistIds`) is `{"knownArtistIds.0": {"$exists": true}}`.

**P5 is the wide row mirror.** It is the Mongo form of the JS predicate `isSpotifyDerivedLibraryRow` (`spotifyContent.js:25-39`). That predicate is case-insensitive on the provider and on every identity, it trims the identities, and it treats any non-string or blank provider as untagged. P3 misses a whitespace-only or non-string provider and an upper-case scheme (`BE-345`, RA-11). P5 closes that gap for this run:

```json
{"library": {"$elemMatch": {"$or": [
  {"provider": {"$regex": "^spotify$", "$options": "i"}},
  {"provider": {"$not": {"$type": "string"}}},
  {"provider": {"$regex": "^\\s*$"}},
  {"recordingKey": {"$regex": "^\\s*spotify:", "$options": "i"}},
  {"uri": {"$regex": "^\\s*spotify:", "$options": "i"}},
  {"canonicalKey": {"$regex": "^\\s*spotify:", "$options": "i"}}
]}}}
```

**P6 is RA-2's gap: the footprint-only profiles.** RA-2 is in #322's resilience audit at `8abd815`, under NOT VERIFIED, and was carried in the delta audit at `75866da`. Its words: the selector "relies on 'a Spotify-derived footprint always has a Spotify row or knownArtistIds', which may not hold for profiles written before knownArtistIds existed. Needs a read-only count of profiles with a non-empty topGenres or genreSet that the selector does not match, run before the (b) purge plan relies on it." P6 is that count, widened to `topArtists`. Its filter: no Spotify row by P2 or P5, no `knownArtistIds`, and a non-empty footprint:

```json
{"$and": [
  {"$nor": [ <P2 as above>, <P5 as above> ]},
  {"$or": [
    {"topGenres.0": {"$exists": true}},
    {"topArtists.0": {"$exists": true}},
    {"genreSet.0": {"$exists": true}}
  ]}
]}
```

P6 has two parts:
- **P6a** is P6 with `{"library.provider": {"$ne": "youtube_music"}}` added to the `$and`. These profiles have a footprint and no source row at all.
- **P6b** is P6 with `{"library.provider": "youtube_music"}` added to the `$and`. These profiles have a footprint beside YouTube rows.

**P7 is the audio-feature baselines.** No test in the selector covers them (§4.3):

```json
{"$or": [
  {"tempoBaseline": {"$ne": null}}, {"energy": {"$ne": null}}, {"valence": {"$ne": null}},
  {"acousticness": {"$ne": null}}, {"danceability": {"$ne": null}}, {"instrumentalness": {"$ne": null}}
]}
```

**P1** is `{}`, the total. **P8** is `{"lastAnalyzed": {"$gte": {"$date": "<T_r>"}}}`, used only after S2. `T_r` is the UTC minute the owner starts the Reconnect.

### 2.3 The `unclassifiedtracks` collection

**X1** is `{"$or": [{"track.provider": "spotify"}, {"track.uri": {"$regex": "^spotify:"}}, {"track.recordingKey": {"$regex": "^spotify:"}}]}`. It is expected to be `0`, because the classifier never pools a row that is not from YouTube (`musicClassifier.js:81`). It matters because a pooled Spotify row would be put back into the library by the next reclassify run, after this purge (`reclassify.worker.js:32-44,68`).

### 2.4 RA-2: can a footprint-only profile be told apart from a YouTube footprint?

No, not from the stored data. `topGenres`, `topArtists` and `genreSet` are merged across providers and keep no per-entry source (`musicProfileView.js:14-18`). A YouTube build can store a footprint with few or no library rows of its own: it ranks subscriptions and topic genres that never become rows (`musicProfileService.js:520-563`), and the classifier can drop every row. So neither P6a nor P6b proves that the source was Spotify. They bound the gap.

Because the stored data cannot settle it, the plan never decides by source. Every profile in P2 ∪ P5 ∪ P6 ∪ P7 ends with the footprint that `recomputeFootprint` derives from its non-Spotify rows, which is exactly what generation already reads through `generationView` (`musicProfileView.js:36-50`). This loses nothing permitted:
- if the stored footprint came from YouTube, its unstored signals (subscriptions and topics) are YouTube data, which has no permitted use while YouTube is sealed (DEC-122, DEC-040);
- if it came from Spotify, removing it is the point of the purge.

Under item 166 the question is mostly moot. The Reconnect (§3) overwrites the owner's whole footprint whatever its source, and P6 must read `0` afterwards.

The code bounds where the gap can come from. `knownArtistIds` and `genreSet` were added on 2026-06-29 (`2ed5760`), while `topGenres` dates from 2026-06-19 (`a5ee68b`) and `library` from 2026-06-19 (`90c0ca0`). Every later Spotify build filled `knownArtistIds` from the top artists. All three writers at `75132db` rewrite the footprint from the rows they keep: `buildProfile`, `reclassify._promote` and `youtubeRetention._purge`. So a Spotify-sourced footprint-only profile needs either a build from the ten days before 2026-06-29 with an empty library, or a writer this survey did not find.

### 2.5 STOP rules at S1 (abort point A1)

Stop and report to the owner, by count only, with no write and no Reconnect, if any of these holds:
- U1 > 1, or P1 > 1. The item-166 premise fails, and the owner rules on a new plan.
- U2 ≠ 1. With no link there is no Reconnect. If U2 = 0 and P3 + P4 > 0, the daily owed-erasure sweep (`spotifyErasure.js:70-106`) has failed to finish, which is a separate fault.
- U3 > 0.
- X1 > 0.
- P5 < P3. This is impossible by construction, so it means the filters were mistyped.

Record every value from U1 to U4, P1 to P7 and X1, with the time. Any value from 0 to 1 in P2 to P7 is expected at S1, since it sizes the single profile.

## 3. The Reconnect (S2, the owner on his phone)

**What the owner does.** In the app, Profile → the Spotify row → **Reconnect** (`ProfileScreen.tsx:107-112,327`). It re-runs Spotify's OAuth in place. The session records `T_r` (the UTC minute) just before he taps it.

**Do not use Disconnect for this step.** In a build at `75132db`, `SPOTIFY_BETA_CONNECT` is `false` (`betaFlags.ts:19`). A disconnected account then sees no Connect button (`ProfileScreen.tsx:326-335`), so the owner could not link Spotify again from the app. §3.2 covers the Disconnect as a fallback.

### 3.1 What the Reconnect does, from the code

1. `spotifyCallback` stores the new token and `spotifyScopes` (`integrationsController.js:135-158`). The authorize URL asks only for the trimmed scopes (`spotify.js:16-35`). Whether Spotify also narrows a scope granted earlier is **not verified**. U4 reads what was recorded.
2. In the background it runs `buildProfile` (`integrationsController.js:161-173`). With U3 = 0 there is no YouTube token, so the `youtubeToken` branch (`musicProfileService.js:502`) is skipped, and `library`, `topGenres`, `topArtists` and `genreSet` stay `[]`.
3. The link check before the write passes while he stays linked (`:605-609`). Then one `findOneAndUpdate({ userId }, { $set: … }, { upsert: true })` writes (`:612-624`).

That write **clears** these fields:

| Field | Value written | Code |
|---|---|---|
| `library` | the whole array is replaced by `[]`, so every Spotify row goes, tagged or untagged | `:621`; pinned by `spotifyTasteOff.test.js:87-96` |
| `topGenres`, `topArtists`, `genreSet` | `[]` | `:489-491,617-619` |
| `knownArtistIds` | `[]` | `:494,620` |
| `tempoBaseline`, `energy`, `valence`, `acousticness`, `danceability` | `null` | `:496,616` |
| `lastAnalyzed` | now, which P8 reads | `:622` |

So a Reconnect clears the library rows as well as the taste fields: the `$set` replaces the array, it does not `$pull` from it. The idea that it would clear the taste fields but leave the rows does not hold at `75132db`.

The Reconnect does **not** clear these:
- `instrumentalness`. It is not in `averages` (`:496`). No code path in the repository's history has ever written it, so it is expected to be `null`, and P7 checks.
- `UnclassifiedTrack` rows (X1, §2.3).
- Spotify content in `PlaylistSession` and `ServeEvent`. That is not taste, and its own 29- and 30-day clocks govern it. It is out of scope.
- The global corpora (`purgeSpotifyCorpus.js`, ADR 0011). Out of scope.
- Redis (C-6).
- Anything at all, if the build never writes. That happens when the OAuth fails, when the link check returns `null` (`:606-609`), or when the post-write race check deletes the document because the link is gone (`:625-630`). P8 detects all three.

### 3.2 Verifying the Reconnect, by count only

Wait for the app to show the profile progress at 100 %, or 10 minutes. Then count P1, P8, P2 to P7 and U4.

**Expected:** P1 = 1, P8 = 1, P2 = P3 = P4 = P5 = P6 = P6a = P6b = P7 = 0, and U4 = 0.

What to do with any other result:
- **P8 = 0** (the build did not land). Have the owner tap Reconnect once more, with a new `T_r`, and count again. If P8 is still 0, stop at abort point A2 and report.
- **P8 = 1 and any of P2 to P7 > 0.** This contradicts the code in §3.1, where one write sets every one of those fields. Stop at A2 and report. Do not write. The cause (a writer racing the rebuild, or code different from `75132db`) is found first.
- **U4 = 1.** Spotify kept a dropped scope on the new grant. Record it and report it. It is least privilege (`BE-310`), and it does not block the data purge.

**The Disconnect fallback**, only on the owner's own word after he is told what it does. The in-app Disconnect runs `purgeSpotifyData(userId)` with `profile: 'whole'` (`integrationsController.js:188-205`, `spotifyErasure.js:35-67`). That one `deleteOne` removes his whole `MusicProfile` document, so every field in P2 to P7 goes. It also deletes all of his `ServeEvent` rows, the Spotify content of his sessions, his Spotify `UnclassifiedTrack` rows and his Redis keys. It leaves his account without Spotify in any app build where `SPOTIFY_BETA_CONNECT` is `false`. It is Spotify's own disconnect-erasure path (Developer Terms V.8), and it is the only whole-profile deletion this plan allows.

## 4. The purge (S4)

### 4.1 Expected path, and the route decision

Under item 166, S2 is the purge. The product's own reviewed write clears the owner's single profile: `buildProfile`'s `$set`, keyed by `userId`, which `spotifyTasteOff.test.js` pins on real Mongo. If §3.2 reads all zeros, **S4 is skipped**, and the run goes on to S5. The session itself makes no production write in this path.

S4 is needed only if something survives that S2 cannot reach. Under item 166 that is already a STOP at A1 or A2. **For that case the route is a reviewed script, never MongoDB MCP write calls.** The reasons:

1. **Re-deriving the footprint is JavaScript.** It needs `recomputeFootprint` (`musicProfileService.js:681-708`, per-provider affinity ranking and a log-saturated merge) and `isSpotifyDerivedLibraryRow`. The MCP can only send MQL. An aggregation copy of both would drift from the code that generation reads, and the only alternative, emptying every footprint, is wrong for a profile that keeps YouTube rows (P6b).
2. **The MCP cannot write without exposing data.** "Every write an `updateOne` keyed by `_id` from a read cursor" would mean running `find` through the MCP. That puts full ObjectIds and library titles and artists into the session's transcript, which is exactly what this plan must never log.
3. **The MCP has no dry run and no test.** Its write tools act on production at once. A script has a dry-run default and a `--max` guard, and a real-Mongo test proves it before it runs.

This approval does **not** approve S4. S4 runs only after `BE-351` merges (the script, its dry run and its tests under J17's reviewers), and only after the owner approves this file amended with one line naming the script's path and blob SHA. That amendment is a new blob SHA and a new approval.

### 4.2 The operation `BE-351` implements (the specification of S4)

`backend/scripts/purgeSpotifyTaste.js`, modelled on `backend/scripts/purgeSpotifyCorpus.js`. A dry run is the default. `--apply` makes it write. `--max <n>`, default `1` (item 166), refuses `--apply` when the dry run targets more than `n` profiles.

- **The cursor filter** is `PURGE = {"$or": [ P2, P5, P6, P7 ]}`, using the filter documents of §2.2.
- **The cursor** is `MusicProfile.find(PURGE).select('_id updatedAt library topGenres topArtists genreSet knownArtistIds tempoBaseline energy valence acousticness danceability instrumentalness').lean().cursor({ batchSize: 50 })`. Reads go in batches of 50. Writes go one document at a time, in sequence.
- **Each document** gets its target computed:
  - `kept = library.filter(r => r && !isSpotifyDerivedLibraryRow(r))`;
  - `fp = recomputeFootprint(kept)`;
  - `target = { library: kept, knownArtistIds: [], topGenres: fp.topGenres, topArtists: fp.topArtists, genreSet: fp.genreSet, tempoBaseline: null, energy: null, valence: null, acousticness: null, danceability: null, instrumentalness: null }`.
- **The write.** If the document already equals `target`, it counts as `unchanged` and nothing is written. Otherwise the script calls `MusicProfile.updateOne({ _id: doc._id, updatedAt: doc.updatedAt ?? null }, { $set: target })`. A `matchedCount` of 0 means that a concurrent write (a rebuild, `reclassify`, `youtubeRetention`) changed the document after the read. It counts as `raced` and is not retried in that pass; a re-run reads the new state.
- **Why these fields.** The selector tests only rows and `knownArtistIds`, but #322's code treats every field in `target` as Spotify-derived:
  - library rows, through `isSpotifyDerivedLibraryRow`, with untagged rows counting as Spotify (`spotifyContent.js:31-39`);
  - `knownArtistIds`, which only Spotify ever filled (`musicProfileService.js:492-494`; `MusicProfile.js:29-31`) and which `buildProfile` writes as `[]`;
  - `topGenres`, `topArtists` and `genreSet`, re-derived from what remains (`musicProfileView.js:42`; `recomputeFootprint`, `:681-686`, ranks no Spotify-derived row);
  - the baselines, which `buildProfile` writes as `null` (`:495-496`; see §4.3).
- **Idempotent.** `target` depends only on the document's non-Spotify rows. A second run finds every document `unchanged` (a P6b profile re-derives to the same footprint) and writes nothing.
- **What it never does.** No `deleteMany`, no `deleteOne`, no `bulkWrite`, no `$unset`, and no pipeline update. No profile is deleted: an emptied profile stays, exactly as a rebuild leaves it, and an empty taste means no taste filter (DEC-194 item 142). `lastAnalyzed` is not touched, because the YouTube retention clock reads it (`youtubeRetention.worker.js:76-80`). `MusicProfile` holds no encrypted field, so T7 does not apply.
- **What it logs: counts only.** It logs `scanned`, `targeted`, `updated`, `unchanged`, `raced`, `rowsRemoved`, `footprintsRewritten` and `baselinesCleared`, plus P1 to P7 before and after. It never logs an id, an email, a title, an artist, a genre or a value.

### 4.3 The baselines (P7)

`tempoBaseline`, `energy`, `valence`, `acousticness` and `danceability` were averages of Spotify audio features (`90c0ca0`). YouTube has no audio-features API, so any non-null value is Spotify-derived. `withoutSpotifyTaste` passes them through unchanged (`musicProfileView.js:42` spreads the profile), and `_buildEmotionPrompt` puts four of them into the LLM prompt (`geminiEngine.js:171,203-206`, reached from `biometricHandler.js:1007,1375`). So a stored value, if any exists, reaches a third-party model (Spotify Developer Policy §III.14).

Whether any value is non-null in production is **not verified**. Spotify closed audio features to new apps in November 2024, so P7 is expected to be `0`. P7 measures it. S2 clears five of the six, and S4's `target` clears all six. The read-side fix is `BE-352`.

## 5. The post-check (S5) and the evidence

Run U1 to U4, P1 to P8 and X1 once at S5, and again at least 1 h later to catch a racing writer.

**Expected:** U1 = 1, U2 = 1, U3 = 0, U4 = 0, P1 = 1, P8 = 1, X1 = 0, and **P2 = P3 = P4 = P5 = P6 = P6a = P6b = P7 = 0**.

`spotifyDerived: 0` (P2) is necessary but not enough. RA-2's P6 and the wide P5 must also read 0. Any non-zero value is reported, and the purge is not recorded as run.

**The evidence.** This block is posted as a comment on PR #344, and as an update line on the `OPS-587` row through the session's own claim. It is counts and UTC times only. No full ObjectId, email, title, artist, genre or value appears in it, anywhere in the session's output, or in any file:

```
OPS-587 (b) purge — plan docs/runbooks/OPS-587-spotify-taste-purge.md @ blob <sha> (approved: "<the owner's words>")
main <sha> · deployed <sha> · #322 deploy T_d <UTC> · deadline <UTC> · res:atlas-prod claimed <UTC>
S1 <UTC>  U1= U2= U3= U4= · P1= P2= P3= P4= P5= P6= P6a= P6b= P7= · X1=
S2 T_r <UTC> · check <UTC>  P1= P8= P2= P3= P4= P5= P6= P6a= P6b= P7= U4=
S4 skipped | run with BE-351 @ <blob sha>: scanned= targeted= updated= unchanged= raced= rowsRemoved=
S5 <UTC>  (all counts) · S5+1h <UTC>  (all counts)
```

With that evidence posted, the compliance-auditor can read it to lift CMP-018's HALT and record §III.13 closed (DEC-039). That review is not part of this plan.

## 6. Rollback and abort

**No rollback.** Removing these fields is the point of the purge, and it is irreversible:
- No backup copy of the purged fields is kept, by this plan or by anyone. Spotify's policy forbids keeping them.
- The session never reads a document, so no copy exists in a transcript either.
- One residual stays outside this plan: if the Atlas cluster keeps backups, snapshots taken before the run still hold the old fields until they age out. Nothing may be restored from them. That residual is `OPS-666`.

**Abort points:**
- **A0** (before S1): a precondition in §1 fails.
- **A1** (after S1): a STOP rule in §2.5 holds.
- **A2** (after S2): §3.2's result is wrong.
- **A3** (S4, the script route only): the dry run targets more than `--max`, or `raced` > 0 twice.
- **A4**: the deadline would pass. Report to the owner at once. Missing it is recorded against item 164, never hidden.

Nothing is written before S2. Before the owner taps Reconnect, stopping costs nothing. After S2's write, what it overwrote is gone. At every abort the session stops, posts the counts it has, and waits for the owner. It never improvises a write.

## 7. What the owner approves

The owner approves **this file at the blob SHA he names, and nothing else.** A step changed after that SHA is not approved (DEC-143). The approval covers:
- the preconditions of §1;
- the counts of §2 and §5, run only through the MongoDB MCP's `count` tool (or `countDocuments`) with exactly these filters;
- his own Reconnect (§3);
- the Disconnect fallback, only on his separate word in the session.

The approval does **not** cover:
- any MCP write tool (`update-many`, `delete-many`, `insert-many`, `drop-*`, `create-index`, `rename-collection`, or any other);
- `find` or `aggregate` against production;
- S4, until this file is amended with `BE-351`'s blob SHA and approved again;
- Redis, Railway variables, or any other collection.

## 8. Out of scope

- The disposable account B for `MB-250` (DEC-194 item 170) gets its own class (b) plan later. This plan assumes one account and stops on U1 > 1.
- The scopes and the client: `BE-310` (done in #322), `BE-343` (`streaming`), and the client ID.
- The read-side code rows: `BE-311` (`hydrateLibrary`), `BE-340`, `BE-344`, `BE-345` (the selector's untagged clause; this plan's P5 covers it for the run), `BE-352` (the baselines in the view) and `BE-052` (the library's clock).
- The global corpora and their leak monitor (ADR 0011), and `PlaylistSession` and `ServeEvent` Spotify content under their own clocks.
