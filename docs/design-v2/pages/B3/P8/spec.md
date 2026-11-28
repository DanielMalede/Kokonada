# P8 · Archive (spec.md v2, round 2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Show a person their past moments as they began them (when, and whether from their own points or from heart rate), and let them begin again from one, without ever naming a guess as a fact.

Common rules: B1 charter §0 and `docs/design-v2/pages/B3/P5/spec.md` §0. "(v2)" marks a change since the 2026-11-24 draft. "(R2)" marks a round-2 change.

## 1. Forks
- **P8-A:** B. Begin again seeds only real points (B3D-01), and goes through P2, where the AI line and the estimate gate apply.
- **P8-B:** B (required by compliance).
- **P8-C:** not shown.
- **P8-D:** B, recommended, with no objection from regulatory. A row shows the person's own points (MomentMark), the time and the source, with no state word. P8 then carries no T11 string.
- **(v2) Erased heart rows keep "From heart rate"** (DEC-194 item 56): a fact about how the moment began, with no value. P8-O1 is closed.
- **(R2, items 108, 110, 111 and 117)** No ruling changes P8's surface. The note, skip data and links never reach the page.

## 2. Layout at 360 dp (P1's main frame: root TopBar with the avatar, the notice slot, the strip and the NavBar)
- **List:** 24 · `archive.heading` (`ui.display`, start, header) · 8 · `archive.hint` (`ui.body`, `text.secondary`; only while some row can begin again) · (v2, RA-113) the refresh line when present · 24 · day label (`ui.label`, `text.secondary`, header) · 8 · SessionRows · 24 · the next day label … · footer · 32.
- **P1's notice slot** is P1's arbiter's. Because P8 is a tab root, the policy notice can show there (P1 §3.1). P8 puts nothing of its own in it.

**SessionRow (new, F10 H; its G8 is at P8):**
- min 72, 12 vertical padding.
- Leading: MomentMark (40), then 16.
- Line 1: the time (`time.clock`; `ui.body`, `text.primary`, tabular, LTR-isolated).
- Line 2: the source, `archive.source.points` or `.heartRate` (`ui.legal` metrics, `text.secondary`).
- Trailing: a chevron (`icon.s`, `text.secondary`, mirrored), only when the row can begin again.
- Such a row is one single-flight button (RA-115). Any other row is plain text. No dividers.

**MomentMark (new):**
- A 40 dp lens: `plate.ring` fill with a flat 1.5 dp rim in `plate.rim.base`.
- 1–3 beads, 8 dp, filled with the hero group's own placement colour (DSN-017; imported, never reimplemented), with a 1.5 dp ring in `bead.setting`.
- Positions use wheelGeometry with R = 20 − 4 (DSN-025).
- Always LTR. No halo, depth, motion or field. With no real points, the lens is drawn alone, as decoration.

**Day labels:** "Today", "Yesterday", the weekday within 7 days, then the date, with the year when it is not this year. These use the COPY BASE's own rules (P5 §0.8; RA-97).

**Other content states:**
- **Empty:** heading · 32 · `archive.empty.title` (`voice.m`, Bellefair 24/32, start) · 8 · `.body` (`ui.body`, `text.secondary`) · 24 · Button secondary `.action` → the Session tab (QA-002).
- **First-load error (no rows):** heading · 32 · ErrorState inline: notice glyph (`icon.m`, `text.secondary`), 12, `archive.error.title` (`ui.body`, `text.primary`), 16, Button secondary "Try again". It is never shown as empty (QA-003).
- **(v2, RA-113) Refresh failed with rows:** the rows stay. Under the hint: `archive.refresh.error` (`ui.legal`, `text.secondary`) + a text Button "Try again" (48). There is no ErrorState. While P1's down banner is up, this line is suppressed and the banner speaks.
- **Loading:** nothing for 400 ms, then a static Skeleton: a `surface1` day bar (64 × 12, `radius.xs`) and 3 rows (a 40 `surface1` disc; bars 96 × 14 and 144 × 12). No shimmer (R5). At the bound: the first-load error.
- **Footer:** ProgressText `archive.more.loading` after 400 ms; on a load-more error, `archive.more.error` + a text "Try again", with the list intact; at the end, nothing.

**≥ 600 dp:** the 560 column; the nav and avatar align to it (B1).

## 3. States

| Area | States |
|---|---|
| List | first load (skeleton); populated; empty; first-load error; refresh failed with rows (v2); loading more; load-more error; end |
| Refresh on focus (QA-150; v2, RA-112) | page 1 is re-read under an epoch that cancels older loads; rows are deduped by id; if the new page shares no id with the head, the list is replaced; unchanged rows keep their objects; a new top row fades in only when the list is at the top, otherwise the visible position holds |
| Rows | from your points (1, 2 or 3, valid only: finite, in [−1, 1], 1–3 points; RA-114); from heart rate (empty lens, not actionable), erased or not (item 56); the placeholder {0,0} or a no-tap run = no points; a bad time → no time line; a future time → now |
| Elsewhere | unreachable = first-load error with no rows, or the refresh line with rows (no device cache; QA-097, CMP-022); a withdrawal shows on refocus; an account switch discards the list (QA-019, RA-94) |
| Rendering | virtualised; one row change re-renders 2 rows or fewer (QA-151) |

**Never shown:** a note, an activity, track metadata (CMP: stripped at the port), a state word, a tint drawn from a state, or a source shown by colour alone. (R2, items 110 and 117) Also never shown: skip data.

(R2, RA-144) **The row is an allowlist.** The adapter builds each row from `{id, createdAt, source, taps, erased}` and nothing else, so a field the DTO gains later never reaches the page. Pin: `shadow.archiveAllowlist`, which amends QA-097.

Every state is designed in both faces, at 2.0, in RTL, under reduced motion and battery saver, at 320 and on large screens.

## 4. Motion, haptics and RTL
- **Motion:**
  - skeleton → list crossfades over `motion.respond` (150 ms reduced);
  - a new top row fades in (instant + 150 ms reduced);
  - begin again is an instant tab switch. P2 places the seeded beads with no animation and no haptic, because a seed is not a tap. P2 holds or refuses a seed while generating (RA-115).
- **Haptics:** none.
- **RTL:** rows mirror; the MomentMark never mirrors (bead coordinates equal the LTR capture); times are LTR-isolated.

## 5. Accessibility
- **Order:** heading → hint → refresh line → day header → rows.
- **A row that can begin again** is a button, with label `archive.row.a11y` (for example, "14:32, from your points. Two points near ⟦region⟧ and ⟦region⟧") and hint `archive.row.begin.hint`.
- **Any other row** is text: "14:32, from heart rate. No points to begin from."
- Region words are P2's shared plate region keys (R); in the batch they are pseudo-text.
- Day labels are headers. Load-more and refresh announcements are polite, once each.
- **Targets:** 72 × the column.

## 6. Copy
**N keys** (`archive.source.*`, `archive.hint` and `.row.begin.hint` are N·G5).

| Key | EN | HE | Budget · @2.0 |
|---|---|---|---|
| archive.heading | Archive | ארכיון | 16 · 2/2 |
| archive.hint | Tap a moment to begin again from the points you placed. | אפשר לגעת ברגע כדי להתחיל מחדש מהנקודות ששמת. | 72 · 4/5 |
| archive.empty.title (voice.m; Bellefair cmap guard: no U+05F4) | Your moments will gather here. | הרגעים שלך יתאספו כאן. | 36 · 3/3 |
| archive.empty.body | Every session you begin shows up here, newest first. | כל סשן שמתחילים מופיע כאן, מהחדש לישן. | 72 · 4/5 |
| archive.empty.action | Start a session | להתחיל סשן | 20 · 2/2 |
| archive.loading.a11y | Loading the archive… | טוענים את הארכיון… | 32 · — |
| archive.error.title / .retry | The archive didn't load. / Try again | הארכיון לא נטען. / לנסות שוב | 40 · 3/3 |
| archive.refresh.error (v2) | Newer moments didn't load. | רגעים חדשים לא נטענו. | 32 · 2/2 |
| archive.more.loading / .error / .retry | Loading earlier moments… / Earlier moments didn't load. / Try again | טוענים רגעים קודמים… / רגעים קודמים לא נטענו. / לנסות שוב | 40 · 3/3 |
| archive.source.points / .heartRate | From your points / From heart rate | מהנקודות שלך / מהדופק | 20 · 2/2 |
| archive.row.begin.hint | Begins a new session from these points. | התחלת סשן חדש מהנקודות האלה. | 48 · — |
| archive.row.noStart | No points to begin from. | אין נקודות להתחיל מהן. | 32 · — |
| archive.row.points.a11y (own plural rules: en one/other; he one/two/other) | One point / {n} points | נקודה אחת / שתי נקודות / {n} נקודות | — |
| archive.row.a11y (frame) | {time}, {source}. {points} | {time}, {source}. {points} | — |
| time.today / .yesterday | Today / Yesterday | היום / אתמול | 12 · 1/1 |
| time.weekday / .date / .dateYear / .clock | COPY BASE forms (EEEE / d MMMM / d MMMM y / H:mm, device-probed) | the locale's forms | 20 · 1/1 |

**R keys:** only P2's shared plate region words in the a11y label.

## 7. Components
- SessionRow + MomentMark (new, H).
- Skeleton (static), EmptyState, ErrorState (inline) and ProgressText (E).
- Button (secondary, text) (D).
- Heading, VoiceText, Text and Icon (C). (R3, AG4-B3-17, build note 21) The SHARED BASE gains `VoiceText` and P1's banner signal (the shell port or `useChromeRects`), which suppresses the refresh line.
- ScreenFrame and Announcer.
- The SHARED BASE gains Bellefair and the hero group's placement-colour and wheelGeometry modules (B3D-23).
- Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P8/`.

## 8. Evidence
- **G8 (SessionRow, MomentMark):**
  - 0–3 beads across the four anchors and neutral (r < 0.15), in both faces;
  - RTL equality;
  - sampled bead fills equal to the placement-law colours;
  - zero pixels in the check band;
  - 1.0 and 2.0.
- **G8d:** populated (all quadrants, plus a heart row) in Base; empty in Base; the skeleton `-D1`.
- **G11e (lab):**
  - P8-01 populated mixed ★⊕
  - P8-02 skeleton
  - P8-03 empty ★
  - P8-04 first-load error ★
  - P8-04b refresh failed with rows ★ (v2)
  - P8-05 load more and its error
  - P8-06 end
  - P8-07 refresh-on-focus filmstrip, including 25 rows prepended while scrolled to row 40 (the first visible id unchanged, from uiautomator dumps)
  - P8-08 the begin-again handoff to P2 (at the cutover; needs B2)
  - P8-09 `-N320`
  - P8-10 `-W600`
  - P8-11 MomentMark RTL coordinates ★
  - P8-12 bead colour samples against the law
  - P8-13 bounds dumps at 1.3 and 1.5
  - P8-14 TalkBack labels, Hebrew `two` included, on the release Hermes build (R2: RN 0.88.1)
  - P8-15 the policy notice in P8's slot, from P1's fake (v2)
- **(R2) Pin named by the charter:** `shadow.archiveAllowlist`, which plants a note, a heart value, a track list and an unknown field; none reaches the page.
- **X-3:** the handoff to P2; a withdrawal through the API, then a refocus (the heart rows keep "From heart rate").
- **G11P:** Perfetto on the 200-row fling with MomentMarks.

## 9. HALTs
From `docs/design-v2/pages/B3/gates.json`: CMP-022, CMP-086. (R2, CA-B3W1-08) CMP-008 leaves the list because P8 draws no Spotify content; it returns if track metadata ever returns to P8. H-B3-1 is closed by X1-B and leaves the list.
