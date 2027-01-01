# ADR-0021 — Heart-rate offers: the server offers, the phone reports "shown", the server counts

**Status:** Proposed · 2026-12-17
**Implements:** `DEC-210` (HR offers: at most 2 per set, counted only when shown, no repeat of a declined direction, one gate, lock-screen answer, Kokonada lock, feature flag) · `DEC-207` (body data before a tap) · `DEC-208` (heart rate never shapes the set) · `DEC-211` (which sources may offer)
**Supersedes:** #373's `mix_offer` (not on `main`; OPEN-14)
**Related:** Spotify Developer Policy III.3 (in force 2027-01-07), `BE-260`, `MB-097`, architect round-20 findings 4, 5 and 9; developer findings 2–5, 9–13; security findings 1 and 19
**Contracts:** [`socket.md`](../contracts/socket.md) S-03, S-05, S-09 to S-16; [`http.md`](../contracts/http.md) H-20 to H-22, H-46; [`native.md`](../contracts/native.md) N-01; [`parameters.md`](../contracts/parameters.md) P-01 to P-10, P-30

## Context

Heart rate no longer changes the music (DEC-208). It may only **offer** a change, which the user accepts or
declines; the music changes only on the user's tap (Spotify III.3). The rulings fix the rules of an offer, but
only the phone knows whether one was actually seen: the screen state, an open sheet, Kokonada lock, whether the
notification was posted on an enabled channel. A cap the server enforces at issue time would count offers nobody
saw and print "the last offer" on the wrong one (architect F4). The prototype also showed the gaps a build must
close: an offer counted with notifications off (developer F2), an offer kept after its source dropped (F4), a
start offer surviving into the middle of the set (F5), and "the offer" visible under Kokonada lock (security F1).

## Decision

**Detection runs on the server** (architect F4 option A; it matches the approved consent copy "נשלח לשרת כדי להציע
כוונון"). The phone streams heart rate on `biometric_push` (S-14) with the sample's own time; the server runs a
one-sided CUSUM each way on the set's own rolling median (P-10). Nothing in this path writes a generation.

**Three messages, one counter.**
1. `offer_candidate` (S-09): issued only when the server half of the gate passes. At most one is pending per set.
   It carries `isLast = (shownCount === 1)`, which is exact because only `shown` moves the count.
2. `offer_shown` (S-10 for the in-app card, by JS on the socket; H-20 for the notification and the lock screen,
   by the native layer over HTTP — one writer per surface). **The server counts here**, idempotently by `offerId`.
3. `offer_answer` (S-11 / H-21): accepted once; the first answer from any surface wins and a second surface gets
   it back. An answer implies "shown" if the report was lost.

An unshown candidate is dropped silently at the next track boundary: no count, no row, no blocked direction. A
shown, unanswered offer expires at the boundary: counted, a `src:'hr'` row "הוצע כוונון לפי הדופק ולא נענה.",
and its direction blocked. A shown offer whose source dropped is withdrawn: counted, direction **not** blocked
(spec r20). A shown offer overtaken by the user's own steer is withdrawn: counted, not blocked.

**Limits.** At most `OFFER_MAX_PER_SET = 2` shown offers per set (P-01); at least `OFFER_MIN_GAP_TRACKS` boundaries
between two (P-02); no offer in a direction the user declined in this set; declining the start offer
("לעלות לאט יותר", `slower_rise`) also blocks `softer` (spec r18). The start offer is valid only on the first track,
and only once the playing screen is open (spec r19).

**The one gate** — the same for the card, the notification and the lock screen:

| Half | Condition | Source |
|---|---|---|
| server | `HR_OFFERS_ENABLED === "true"` (P-30) | DEC-210 |
| server | a current health-consent grant, equal to `plan.consentGrantId` | DEC-210 |
| server | the source is `ble_strap` or `health_connect`, never Garmin Connect | DEC-211 |
| server | a fresh sample by its own `sampleAt`: strap ≤ `STRAP_FRESH_S`, Health Connect ≤ `HC_FRESH_S` | architect F9, spec r20 |
| server | the strap is `settled` (warm-up and signal check) | spec r19 |
| server | music is playing (`set_playback`, S-04) and the set is `playing` | spec r20 |
| server | under the cap, past the gap, direction not blocked, no pending candidate, no steer in flight | DEC-210, spec r19 |
| phone, card | app in the foreground, screen on, the playing screen visible | developer F11 |
| phone, notification and lock | notifications allowed, channel `kokonada.bg_tuning` not blocked, the set service running, offers not stopped for this set, screen interactive, **Kokonada lock off** | developer F2, F3, F11; security F1 |
| both | the server answers (no candidate when it does not; the phone treats a dead server as offline) | spec r20 |

**Lock screen.** The notification actions go to a non-exported `BroadcastReceiver` with immutable
`PendingIntent`s carrying only `setId` and `offerId`, with **no `setAuthenticationRequired`**: the offer is
answerable without unlocking (owner ruling 17.12). The answer goes over HTTP with a set-scoped `offer` token
(`typ:'offer'`, `sid`, H-46), because the socket may be dead with the screen off (architect F5).

**Under Kokonada lock** the ongoing notification reads only "סט פעיל." / "A set is on.", carries only the stop
action, and posts no offer, so no offer is counted there (security F1). Without the lock it reads "סט פעיל · אפשר
לעצור את ההצעות מכאן." Card and notification use the same string key per offer (developer F9). Whether the
lock-screen text names "לפי הדופק" is OPEN-19.

**Withdrawal.** A health-consent withdrawal publishes on the `kokonada:consent` Redis channel; every instance drops
the pending candidate and the held vitals of that user, closes the shown offer (S-12, `reason:'consent'`), erases
the `src:'hr'` rows (ADR-0020) and emits `consent_withdrawn` (S-16). An answer arriving after it is refused with
`CONSENT_WITHDRAWN`. This closes the `BE-260` class (a withdrawal seen by one instance only).

**Never learned.** An offer, its answer, an expiry and a source loss are `src:'hr'` rows; none is a
`LearningRow` (ADR-0019).

**Feature flag.** `HR_OFFERS_ENABLED`, default `false` (P-30). Off: no candidate is ever issued, no `offer` token is
minted, `GET /api/features` answers `{ hrOffers: false }` and the app shows no offer copy. Turning it on needs no
code change.

## Consequences

- #373's `mix_offer` and `BIOMETRIC_AUTO_SWAP` are not needed: the HR serve path they guard is removed (R-02) and
  the offer engine replaces the offer.
- Offer state lives in Redis (D-07) and is mirrored on the Moment at every `shown` and `answer`; a phone switch or
  a reconnect reads it from H-03.
- Every threshold is a named constant (P-02 to P-10); placeholder values are OPEN-09.
- Proofs (test first, one test per gate row): no candidate when any server condition fails; no count for an
  unshown candidate; count once when the card and the notification both report; first answer wins; the cap holds
  at 2 and `isLast` is exact when a candidate is dropped unshown; a declined direction is never offered again in
  the set; a withdrawal on instance A drops the candidate held on instance B; the flag off issues nothing.
