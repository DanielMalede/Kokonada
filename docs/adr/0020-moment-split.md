# ADR-0020 — The moment split: moment, rows and tracks, each with its own lifetime

**Status:** Proposed · 2026-12-17
**Implements:** `DEC-213` (end-of-set answers stay with the moment until the user deletes it; heart-rate-derived rows 30 days) · `DEC-209` (the frozen plan snapshot) · `DEC-214` (withdrawal erases heart-rate rows in every moment) · `DEC-210` (offer rows)
**Related:** `DEC-041` and `BE-360` (track names at most 30 days), `BE-367` (widened to the plan snapshot), `BE-016`, `DEC-118`, architect round-20 findings 3 and 12
**Contracts:** [`data-model.md`](../contracts/data-model.md) D-01 to D-04, D-07; [`http.md`](../contracts/http.md) H-03 to H-08; [`socket.md`](../contracts/socket.md) S-01 to S-07

## Context

`PlaylistSession` (`backend/app/models/PlaylistSession.js`) is one document per generation. It holds the taps,
the free-text note (`contextPrompt`), a heart-rate snapshot (`biometricSnapshot.heartRate`, lines 20-22), the
targets, the track ids and titles (`trackIds`, `trackSummary`, lines 42-55), `skipCount` and `recalibrated`
(lines 59-60), with indexes only and no TTL (lines 73-78). The rulings now give one moment four lifetimes
(architect F3):

| Data | Lifetime |
|---|---|
| taps, context, the plan snapshot, the end-of-set answer and reasons, "ואיך עכשיו?", the user's own steer rows | until the user deletes the moment |
| rows derived from heart rate: offers and their answers, the start offer, the body word at set start | 30 days, and erased at once on a health-consent withdrawal |
| track ids and names | at most 30 days (DEC-041; Spotify terms from 2027-01-07, `BE-360`) |
| skips | never stored |
| journal words ("במילים שלך") | never on the server |

A Mongo TTL index expires whole documents, never part of one, so one document cannot carry these lifetimes.

## Decision

Split the moment into three collections, keyed by `momentId` (for a set, `momentId` is the `setId`).

1. **`Moment`** (D-01): durable; no TTL. Taps and `howNow` are encrypted fields (ADR-0005 pattern). It holds the
   frozen `plan` (D-02), the answers, and the offer counters. No field for a heart-rate value, a skip, a
   track or journal words.
2. **`MomentRow`** (D-03): one row of "מה השתנה בדרך", tagged `src: 'user' | 'hr'`. `src:'user'` is only ever a
   steer. `src:'hr'` rows (offer accepted, declined, unanswered; the start offer; a source lost; the body word at
   set start) get `expiresAt = at + 30 days` and a partial TTL index. A withdrawal runs
   `deleteMany({ userId, src: 'hr' })` across **every** moment, not only the playing one, and filters by the tag,
   never by text (the prototype's `PURGEHR` regex on Hebrew is a prototype shortcut).
3. **`MomentTracks`** (D-04): the tracks that played, `expiresAt = createdAt + PROVIDER_CONTENT_MAX_DAYS`
   (the existing 29-day constant). After it, the moment shows "the track names are no longer kept".

**The plan snapshot** (D-02) is frozen at `set_start` and acknowledged to the phone in `playlist_ready` (S-02):
length, direction, the energy line (start, end, shape), styles, excluded styles, `noLearn`, `fitAskDrawn`, the
consent grant current at the start, and the language. The receipt, "נשארו N דק׳" and the learning read only it.
Editing "הסט הבא" during a set changes `NextPlan` (D-06), never the snapshot. An accepted start offer ("לעלות לאט
יותר") is a separate `src:'hr'` row and is never written into `line`, so a withdrawal returns the receipt to the
line the user chose (architect F12).

**When a Moment exists.** `set_start` keeps the pending set in Redis only (D-07); the Moment is created by
`set_playing` (S-03), when the first planned track actually plays. A failed build leaves no Moment and consumes
nothing. A note saved without music is a `kind:'note'` Moment created by `POST /api/moments` (H-04), idempotent by
the phone's `clientId`.

**Live state** (track position, pending shifts, the offer state) lives in Redis keyed by `setId` (D-07), so any
instance can answer a lock-screen HTTP call and a withdrawal reaches every instance.

**Legacy.** New v3 sets write no `PlaylistSession`. The legacy `request_playlist` path keeps writing it until the
v3 app ships, and `GET /api/sessions` keeps reading it (OPEN-21). `skipCount` and `recalibrated` stop being
written (R-06).

## Consequences

- Seven new TTL or unique indexes (D-01, D-03, D-04): each is T5, approved by the owner (class (b)) on its PR
  before the deploy builds it. Four new collections: T8 (`architect`). New user-data paths: T4 (owner (c)).
- Export and account deletion cover the new collections (D-17, T6, owner (b)).
- The privacy policy's retention table follows this ADR (moment until deleted · heart-rate rows 30 days · track
  names up to 30 days · learning 365 / 90 days); a copy change for the owner (c), outside the build tracks.
- Proofs (test first): a withdrawal erases every `src:'hr'` row in every moment and keeps every `src:'user'` row
  and every answer; a moment older than 30 days has no `src:'hr'` row and no tracks but keeps its answers; a failed
  build creates no Moment; the schema refuses a skip, a heart-rate value and a note.
