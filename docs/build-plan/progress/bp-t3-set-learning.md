# Track 3 · set and learning (backend) — progress

Branch `feat/bp-t3-set-learning` · draft PR #379 · slot M04. Pushed to `a17eae5` and the 2026-12-18 rescope; the SEC-379 commits are local.

## Done

- D-02 set params (`services/set/params.js`), energy line (`line.js`), frozen plan snapshot (`planSnapshot.js`).
- D-01, D-03, D-04 `Moment`, `MomentRow`, `MomentTracks`; D-05 `LearningRow`; D-06 `NextPlan` (H-01, H-02, If-Match,
  one-shot compare-and-clear consumed only at `set_playing`).
- ADR-0019 ledger: fold on read, exact forgetting per moment, per facet and reset; answers, skips, "not my style" and
  "how now" never learned; `noLearn` sets write nothing.
- D-07 live store over Redis with an in-process fallback; idempotency on every acked event and every mutating route.
- Set engine S-01..S-08 and the socket doors (`sockets/handlers.d/set.js`): set_start, set_playing, set_playback
  (wire_error), set_boundary, steer_set, set_end; `startSetGeneration` builds from the frozen plan and answers
  `playlist_ready` with `setId` + public plan; no PlaylistSession for a v3 set.
- HTTP H-03..H-11 (plan, sets, moments, learned) via `routes/mounts.d/set.js`.
- DEC-208: heart rate never shapes a set — R-01 (no HR, vitals, baselines or nights in any generation or target),
  R-02 (recalibrateForBand, the regime trigger, the debounce and recalibration events gone), R-03
  (request_heart_playlist gone; live_mode accepted and ignored), R-04 (targets from choices only).
- S-14: a strap or Health Connect sample goes to `setBus hr_sample` only, after the consent gate.
- DEC-213: R-05 (skips and playback events no-ops), R-06 (no skip or recalibration writer; grep pin), R-17 (reward
  worker drains queued jobs without writing).
- DEC-215: R-20, R-21 (Groq prompt from taps, context, styles only), R-24 (no note held or stored; no free-text path
  in any v3 store), R-25 (context list = v3 vocabulary; "winding down" dropped server-side).

## In progress

The `security-auditor` BLOCK on #379 at `a17eae5` (SEC-379-1 to SEC-379-11), fixed on this branch on 2026-12-18:

- SEC-379-1: `orphanSweep.js` `CASCADE_MODELS` names the five new models; the lockstep pins read 19.
- SEC-379-2: live state is keyed by user (`set:pending:<userId>:<setId>`, `set:live:<userId>:<setId>`); the
  erasure registry holds `set-idem` (`idem:<id>:*`), `set-pending` and `set-live`; `deleteAccount` ends the playing
  set with `account_deleted` (v3 sockets only), drops the pending set and the idem records (`setEngine.eraseUser`,
  through `erasure.js`) before any delete; the H-07 idem record holds `{ status, momentId }` and a repeat re-reads
  the answers; H-08 drops every idem record naming the moment.
- SEC-379-3: `momentRepo.mirrorOffers({ userId, momentId }, { shownCount, declinedDirs, lastShownAtTrack })`, filter
  `{ _id: momentId, userId }`; the old positional form throws a `TypeError`. **Track 4 adapts at integration:**
  `offerEngine.js:135` and `momentPort.js:33-35` must pass `{ userId, momentId }` (TASKS `BE-478`).
- SEC-379-4: a token bucket per socket (`SOCKET_RATE` 20, 5/s) and per user (`USER_RATE` 40, 10/s) before every set
  door (`RATE_LIMITED`; `set_playback` answers `wire_error`); `set_start` while a set plays is
  `SET_ALREADY_PLAYING`, and a newer pending set replaces an older one.
- SEC-379-5: `LearningRow.facetKey` is stored as `keyedPseudonym('kokonada:learning-facet:v1', '<userId>:<facet>')`;
  `learningRepo` is the only door, maps tags back through `facets.ALL_FACET_KEYS`, and the export names the facet.
- SEC-379-6: `MomentRow.bodyState` and `d` are encrypted (owner-bound, values checked before encryption); `rowsOf`
  reads hydrated; `MomentRow.js` is in the `wave4.aadUpdateBinding` list.
- SEC-379-7: H-08 takes the access token only (re-enable the erase token with track 6's device check: `BE-466`).
- SEC-379-8: another user's set answers `SET_NOT_FOUND` at every door; `set_playing` with no pending set answers
  `SET_EXPIRED` only when the setId's own timestamp is older than P-29, else `SET_NOT_FOUND`.
- SEC-379-9: the `set_playing` idem record holds no offer token; a repeat re-mints one only while the set plays under
  a current grant. Found on the way: the mint passed `jti`, which `signTyped` refuses, so every `set_playing` with
  offers on and a grant threw; fixed.
- SEC-379-10: the H-07 idem slot names the moment; `createSetMoment` and `saveTracks` read and write the owner's
  moment only; `stopForDeletion` checks the owner before it deletes.
- SEC-379-11: a test proves taps and `answers.howNow` decrypt only under the owner's id.
- Red suites caused by the five models, fixed: `accountDeletion`, `userDataExport`, `shadow.auth` (ObjectId ids).
  Left red, owner (c): `sessionHealthDeclarations` (`BE-476`), `wave4.retentionDocs` (`BE-477`).

Full backend suite (one run, 2026-12-18, at `460c9bb`, 3 workers): 5 suites failed, 409 passed, 9 skipped (14
tests failed, 7732 passed). Two are the owner (c) rows above. Three were this branch's own and are fixed in the
next commit, proven by their targeted runs (144 tests green): `art9GateClass.structural` (the doors had lost the
`acked('<event>', handler)` shape its scanner reads), `consentWithdrawalSessionHealth.integration` (its purge-list
pin, rescoped in, now names the three set namespaces) and `set.engine` (its "never read" pin matched `170` inside a
random ObjectId; it now leaves the server's ids out). The full suite was not re-run after that commit.

## Blocked

- Provider-side rewrite of the remaining queue at a boundary (a steer applied to tracks already queued on Spotify):
  needs the playlist items endpoint of #371. Today a shift moves the live line H-03 draws and nothing else: the
  tracks of a playing set were chosen at its build. (An earlier version of this note said the shift reached "the
  next build"; it never did, `BE-586`. Since `BE-584` the plan's start reaches a set's track choice at its build.)
- R-22 full removal of `inferArtistGenres`: its one sealed caller (musicProfileService backfill) is cited by
  `docs/PRIVACY_DECLARATIONS.md` (owner (c)); kept, sealed, re-pinned. `globalIngest` no longer calls it.
- Erase-token device-active check on DELETE /api/moments/:id: track 6.
- `SPOTIFY_NOT_PREMIUM` on set_start: needs #374 (App Remote capabilities); not emitted yet.
- Mobile drift test `activities.drift.test.ts` holds the app chip list equal to `chipActivities.js`: track 2 must
  drop "winding down" from `activities.ts` (R-25 app half) for it to pass.

## Next

- The `security-auditor` delta re-review of SEC-379-1..11; push the SEC-379 commits.
- Owner (c): `BE-476`, `BE-477`. Track 4 at integration: `BE-478` (`mirrorOffers`). Track 6: `BE-466`.

## Owner (b) at deploy

- New indexes and TTLs: `moments` {userId, createdAt:-1}, {userId, clientId} unique partial; `momentrows`
  {userId, momentId}, TTL on `expiresAt` partial `src:'hr'`; `momenttracks` unique {momentId}, TTL `expiresAt`;
  `learningrows` {userId, facetKey}, {userId, momentId}, TTL `expiresAt`; `nextplans` unique {userId}.
- New retention constants P-14, P-16 in `services/set/params.js`: LEARN_RETENTION_DAYS 90 for everyone (owner ruling
  2026-12-22, BE-568: the 16–17 window P-15 is dropped), HR_ROW_RETENTION_DAYS 30 (not in `config/retention.js`,
  which is track 4's).
- OPEN-22: notes already stored in `PlaylistSession.contextPrompt` stay until an approved purge plan.

## Deviations from the contract

- P-14..P-16 live in `services/set/params.js`, not `config/retention.js` (SM-5 did not add them; that file is not
  this track's).
- Deleting a moment that is playing stops it with no `set_ended` to the phone: no S-08 server reason fits; the
  bus carries `user_stopped`. Needs a contract reason (e.g. `moment_deleted`).
- Time-of-day facets use the server's offset; the contract has no client time zone field yet.
- H-07's repeat answers with the moment's stored answers (re-read), not a stored copy of the first response: the
  idem record may not hold the answers (SEC-379-2).
- `MomentRow.d` is encrypted on every row, not only on `src:'hr'` rows: one field has one type.
- The rate-limit sizes (`SOCKET_RATE`, `USER_RATE`) are placeholders, not in parameters.md yet; the user bucket is
  per instance (`BE-474`).
- `GET /api/sessions` and the `PlaylistSession` schema are unchanged (data-model.md OPEN-21); R-06 is met by having
  no writer, not by dropping the two schema paths.
