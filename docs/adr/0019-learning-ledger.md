# ADR-0019 — The learning ledger: one row per facet per moment, exact forgetting, and learning that survives a health-consent withdrawal

**Status:** Proposed · 2026-12-17
**Implements:** `DEC-213` (learning: per-moment ledger, exact forgetting, never-learned inputs, withdrawal keeps learning from taps, answers and steer) · `DEC-215` (what the learning may read) · `DEC-209` (the frozen plan the learning reads)
**Supersedes:** [ADR-0015](0015-withdrawal-erases-learned-personalization.md) for the learning part (its disconnect-scope rule for wearables is untouched)
**Amends:** [ADR-0012](0012-learning-compliance.md) Track A (no more `{stateDomain, targetBand, hourBin}` buckets), [ADR-0013](0013-state-model.md) Layer 1 as a learning input (physiology feeds no learning)
**Contracts:** [`data-model.md`](../contracts/data-model.md) D-05, D-01; [`http.md`](../contracts/http.md) H-07, H-08, H-09, H-10, H-11; [`removals.md`](../contracts/removals.md) R-05, R-17, R-18
**Related:** `BE-015` (closed as superseded), `BE-367`, architect round-20 findings 1, 2, 7, 13

## Context

The owner's rulings of 2026-12-15 to 2026-12-17 ask five things of the learning at once (architect F1):

1. it keeps working after a health-consent withdrawal, because what it learned from taps, answers and the
   "רך יותר / חי יותר" buttons holds no body data;
2. one moment can be forgotten exactly ("גם לשכוח ממנו?" when a moment is deleted), and one learned row can be
   forgotten from "מה Kokonada למדה" ("לשכוח שורה"), and everything can be reset;
3. it is kept 365 days for adults and 90 days for ages 16–17;
4. it never learns from heart rate, an offer or its answer, a skip, "לא הסגנון" or "ואיך עכשיו?";
5. the screen shows rows that describe music.

The current store cannot meet any of them. `RewardEvent` (`backend/app/models/RewardEvent.js:13,99,141`) is keyed
by a heart-rate-derived `stateDomain`, so keeping it after a withdrawal keeps health-derived data. Its reward is a
scalar `$inc` mixed `0.6·bio + 0.4·beh`, so one moment cannot be subtracted out, which ADR-0015 itself proved
("Why partial erasure was not available"). `PersonalWeights` is a clamped, decayed accumulator, so not even a
perfect schema could un-learn one input. Both TTLs slide on `updatedAt` (`RewardEvent.js:148`,
`PersonalWeights.js:99`), so an active user's learning never ages out, and a 90-day limit for ages 16–17 means
nothing. ADR-0015 chose over-erasure because partial erasure was impossible in that store. The fix is a store in
which partial erasure is exact by construction.

## Decision

**A ledger with fold-on-read** (architect F1 option A). The model is a pure function of the rows that exist; no
learned artefact is stored anywhere else.

- **Rows.** `LearningRow { userId, momentId, facetKey, value, weight, kind, asked, createdAt, expiresAt }`
  (D-05). A moment writes one row per facet it informs: its plan (taps' quadrant, context, time of day, styles,
  direction) at `set_end`, its steer presses at `set_end`, and its end-of-set answer when it is given (H-07).
  `kind` is closed to `plan`, `steer`, `answer`.
- **Never learned, by construction.** The schema has no field and the `facetKey` grammar has no slot for heart
  rate or anything derived from it, an offer or its answer, a skip, `not_style` ("לא הסגנון", Spotify III.13),
  `howNow` ("ואיך עכשיו?"), track or artist identity, or journal words. A set with `noLearn` writes no row.
  Learning targets the **planned line's parameters**, never the features of tracks that played (ADR-0011 §3).
- **Fold on read.** `fold(rows) → facets`: group by `facetKey`, weighted mean of `value`, count of contributing
  moments. A user has at most about 2,000 moments a year and a few rows each, so the fold is well under a
  millisecond and is cached per user, invalidated on every write or delete.
- **Exact forgetting.** Forget a moment: `deleteMany({ userId, momentId })`. Forget a displayed row:
  `deleteMany({ userId, facetKey })` (OPEN-03). Reset: `deleteMany({ userId })`. Nothing remains that produced
  what was forgotten, and nothing else is touched.
- **Retention per row.** `expiresAt = createdAt + 365 days`, or `+ 90 days` for a row written while the user is
  16–17; a Mongo TTL index does the work (T5, owner (b) at deploy). Whether the clock runs from the moment
  (recommended) or from the last use, and whether rows written at 16–17 are extended at 18, are OPEN-01 and OPEN-02.
- **Display copy and learning input are two records.** The answers shown with a moment (`Moment.answers`) live as
  long as the moment (DEC-213, ADR-0020); the learning row expires on its own clock. The learning is never rebuilt
  from stored moments (architect F2).
- **Fit sampling.** "התאים?" is asked about one set in three once answers are stable (P-12, P-13). The draw is
  made by the server at `set_start` and frozen in `plan.fitAskDrawn` (architect F13). Stability and Brier read
  only `asked` rows; a volunteered answer is learned with a lower weight but never counts toward stability.
- **Withdrawal.** A health-consent withdrawal does not touch `LearningRow`. It still erases the legacy
  `RewardEvent` and `PersonalWeights`, which are HR-derived, until they are dropped (OPEN-04). The copy already
  says so: "מה ש־Kokonada למדה מהנגיעות ומהתשובות שלך נשאר, כי אין בו נתוני גוף. אפשר לאפס אותו".
- **Retired.** No new write reaches `RewardEvent`, `PersonalWeights`, the reward-ingest queue or
  `feedbackLoop.js`; `playback_event` and `track_skipped` are accepted and ignored (R-05, R-17).

### Alternatives

| Option | Exact forgetting | Withdrawal-safe | Cost |
|---|---|---|---|
| **A. Ledger + fold on read (chosen)** | yes, delete the rows | yes, by schema | a new model, `services/learning/*`, three routes; the old stores retired |
| B. Additive sufficient statistics + per-row subtraction | only while every update is linear | yes | the same plus fragile math |
| C. Keep `RewardEvent` and add a ledger beside it | no | no | two truths |

## Consequences

- ADR-0015's reasoning stands for the store it described; its decision no longer applies to learning, because
  the new store holds no body data. Its rule that unpairing a wearable never erases taste is unchanged.
- `BE-015` closes as superseded. The regression pin ADR-0015 describes (withdrawal erases learning) is inverted:
  `backend/tests/withdraw.keepsLedger.test.js` proves every `LearningRow` survives a withdrawal (R-18).
- The privacy declarations, the consent text and the retention table change wording (owner (c), T11), outside
  the six build tracks.
- Proofs (test first): the schema refuses each never-learned input; forgetting a moment, a facet and a reset leave
  no row that produced them; a row past `expiresAt` contributes nothing to the fold even before the TTL monitor
  removes it; a `noLearn` set writes nothing; learning never reads track features.
