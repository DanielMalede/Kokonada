# P4 · Receipt: "why this music" (spec.md v2, B2, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Answer "why this music?" honestly. Say what the person chose and what the set aimed for, in the music's own terms. Only with a current grant, say in one word how sure the reading was. Say plainly that it can be wrong and is not medical.

**Base rules**
- B1 §0 applies by reference. Lab scenes live under `src/design/lab/pages/P4/`.
- Capture grammar: P1 §0.
- HALTs: CMP-008, CMP-086.
- (R2, ruling 108) Pre-distribution condition: BE-264 and BE-266 land before any build reaches anyone but the owner, so the server builds no estimate without a grant.
- (R2, ruling 114) Grant fixtures are fake ports only until 2026-12-18.

## 1. Composition
- A well-set document: typographic, quiet, ink only.
- Its order is its argument: the item, then why, then where it came from, then the aims, then the limits.
- No field, no colour, no rail, no TrajectoryFigure (P4-N2).
- P4 is a main-group modal, so P1's strip sits at its bottom (P1-L B). The playing cover therefore stays visible while P4 covers playback (CMP-010, compliance X3).

## 2. Layout at 360 dp (modal)

**Fixed:**
- TopBar, modal: `receipt.title`, and close at the end.
- **The pinned AI line:** the held R slot `legal.aiDisclosure.short` (one sentence, items 38 and 77; this replaces `AI_DISCLOSURE_SHORT`; P4-O2 is moot). `ui.legal`, `text.secondary`, with its glyph, 8 above and below. Pinned, it sits in view with the why line when that line first appears (P4-M1). (R2, rulings 115 and 120) Its text is locked to the health-consent version, as in P2 §2; P4 never rewords it.

**Scroll:**
1. 24, then the **Item**:
   - CoverArt 64 (`cover.receipt`, planned) only when `trackId` is the playing track and its art has resolved;
   - 16, then TrackMeta in full (the title and cover link to the item page, DEC-193);
   - 12, then the attribution row: AttributionSlot `.m` and LinkBack, min 48.
2. 32, then **Why** (`receipt.section.why`). It shows only when all of these hold (P4-M2, fail-closed):
   - the set was estimate-shaped (R3, E-P4-1: estimate-shaped ≡ `aims.confidenceWord !== null`; no new DTO field);
   - `confidenceWord` is not null;
   - `whyKey` is in the closed map (a Map lookup, RA-80);
   - HealthStatePort reports a current grant.

   Its lines:
   - the why line (R, ui.body, describing the music only, P4-M4);
   - 8, then the confidence line (R, ui.body, `text.secondary`), whose frame carries "it can be wrong" beside the word.

   Otherwise the whole block is absent.
3. 32, then **Where it came from** (`receipt.section.basis`):
   - the basis line (R);
   - the kind (N);
   - (R2, RB2-P4-1) the activity line, by `codes.activitySource`:
     - `chip`: `receipt.activity.driven` / `.cadence` (the person chose it);
     - `watch`: no "you chose" line. The activity counts as a reading (it sets `shapedByReadings`), so it shows only as `receipt.readings.activityWatch` (R) under the readings rule below;
     - `note` or null: no activity line;
   - the readings line (R, `type.ui.meta`; R3, RA-113 and E-P4-2, DEC-201: this split is the one rule, confirmed by the owner), **only when `shapedByReadings` (`hrDriven || profileShaped`, or a watch-detected activity; R2, RB2-P4-1) and (R2, compliance P4 MUST 5) HealthStatePort reports a current grant**, failing closed on `unknown`, with `liveSource` (never from `healthInputs`, P4-M3). It is never truncated, and Health Connect is never "live".
   - When Health Connect data shaped the set: `receipt.manageHc`, a Link to Health Connect's App permissions screen through the HealthStatePort action `openHcPermissions()`, which the health-state adapter wraps. No page imports `react-native-health-connect`, and CMP-070's exact target is checked at G9 and G11 (R3, build note).
4. 32, then **The set's aims** (`receipt.section.aims`), in one of two modes (RA-56):
   - **Music-only set** (no reading shaped it):
     - tempo `receipt.aim.tempo` (R), only for 40–220;
     - a CeilingBar for energy;
     - AttainmentBars for acoustic and instrumental;
     - brightness only when the set had taps, labelled `receipt.aim.brightness.fromPoints` (P4-M6).
   - **Reading-shaped set:** coarse lines only. `receipt.aim.tempoBand.*` (R), plus cadence and activity. No scalar bars, and no brightness.
   - An invalid aim (NaN, out of domain, floor > ceiling) drops its row (RA-81).
   - No aims at all: `receipt.partial.aims`.
   - Tempo is never placed next to heart wording (P4-M7).
   - (R2, compliance P4 MUST 2) The aims are Kokonada's own targets, in Kokonada's own words. No label is a Spotify field name (`energy`, `acousticness`), and no row shows a per-track audio value or a match %.
5. 40, then the **Foot**:
   - the held `legal.medical.disclaimer` and `legal.medical.consult` (R; never `legalCopy.ts`);
   - 16, then `receipt.trust` (R, block).
   - None of them ever truncates.
6. 24, then the strip slot (P1).

**CeilingBar and AttainmentBar** (page-specific, new): as in v1, drawn in ink only, with no number.
- CeilingBar: a keyline band, a 45° hatch for the excluded region, cap ticks, and the legend on the first ceiling.
- AttainmentBar: a solid `text.primary` fill from the declared origin.
- Each is one a11y node. 3:1 is measured.
- RTL mirrors; numerals are LTR-isolated.

## 3. States

| State | Shown |
|---|---|
| full, music-only ★ | all sections with bars |
| full, reading-shaped | Why, plus coarse aims |
| no grant, or not estimate-shaped | the Why block is absent; (R2) with no grant, the readings line is absent too |
| grant withdrawn while P4 is open (R2) | Why, the confidence word and the readings line vanish without a remount (QA-020) |
| partial without aims | `receipt.partial.aims` |
| favorites (R3, DEC-194 item 125, OPS-587: shown to the owner only) | basis favorites; no Why; no brightness |
| heart basis | no brightness |
| activity from the watch or the note (R2, RB2-P4-1) | no "you chose" line; a watch activity shows only as a reading, under the grant |
| stale (not in the current set) | InlineNotice `receipt.stale`, and only the Item |
| malformed or unknown codes | each block omitted; never a crash |
| (R3, RA-121) a buffered payload written before C-P4-1 | read as partial: each block it cannot prove is omitted; never a crash |
| cover present / absent | as in the Layout |
| notInstalled | LinkBack GET SPOTIFY FREE → store listing |

There is no loading state. Offline shows P1's banner (not drawn over the modal's legal lines; the strip sits below).

## 4. Motion, haptics, RTL, accessibility
- **Motion:** none inside the page; the modal enters with P1's route fade. Art never animates.
- **Haptics:** none.
- **Accessibility:**
  - Order: title, close, AI line, item, Spotify image, link, Why, basis, aims (one node per bar), legal, trust, strip.
  - Focus goes to the title on open.
  - Back dismisses and is never prevented (CMP-111).

## 5. Copy
**N keys:**

| Key | EN | HE | Budget |
|---|---|---|---|
| receipt.title | Why this music | למה המוזיקה הזו | 18/18 · 1/2 |
| receipt.section.why; .basis; .aims (G5 condition) | Why · Where it came from · What the set aimed for | למה · מאיפה זה הגיע · למה הסט כיוון | 28/28 · 1/2 |
| receipt.kind.discovery; .familiar (CMP-018 open; R3, DEC-194 item 125, OPS-587: `.familiar` shows to the owner only, through the adapter's owner-only fact, the charter's mechanism) | New to you · One you know | חדש בשבילך · שיר שכבר מוכר לך | 20/20 |
| receipt.activity.driven; .cadence (R2, RB2-P4-1: N with a G5 condition; rendered only for `activitySource: chip`) | Shaped by the activity you chose. · Tempo matched to your activity. | הותאם לפעילות שבחרת. · הקצב הותאם לפעילות שלך. | 40/40 · 1/2 |
| receipt.aim.energy, .acoustic, .instrumental, with their end words (R2: G5 condition, Kokonada's own words, never Spotify field names; R3, CA-B2-20: written here, since no v1 source exists) | Energy (Calm · Lively) · Acoustic (Less · More) · Instrumental (Less · More) | אנרגיה (רגוע · תוסס) · אקוסטי (פחות · יותר) · אינסטרומנטלי (פחות · יותר) | 16/16 |
| receipt.aim.brightness.fromPoints (G5 condition) | Brightness, from your points | בהירות, לפי הנקודות שלך | 30/30 · 1/2 |
| receipt.legend.ceiling (G5 condition) | Shaded: left out of this set. | האזור המקווקו: מחוץ לסט הזה. | 36/36 · 1/2 |
| receipt.bar.*.a11y | as v1 | as v1 | a11y |
| receipt.partial.aims; receipt.stale | as v1 | as v1 | 40/40 · 1/2 |
| receipt.manageHc; .hint | Manage in Health Connect · Opens Health Connect | ניהול ב-Health Connect · פתיחת Health Connect | 32/32 |
| receipt.close | Close | סגירה | 10/10 |

**R keys** (ReservedSlots in the batch):
- `legal.aiDisclosure.short`, `legal.medical.disclaimer`, `legal.medical.consult` (shared). (R2) The AI key is locked to the health-consent version (items 115 and 120).
- `receipt.basis.mood|heart|favorites` (50/50 · 2/3). (R3, DEC-194 item 125, OPS-587) `favorites` shows to the owner only. Before Spotify reaches anyone else it is removed, unless Spotify's written permission is held. T9 still fires on DEC-039.
- `receipt.why.<whyKey>`: written new for M4, describing the music only (100/100 · 3/5).
- `receipt.confidence.low|medium|high`, frame "How sure the reading was: {word}. It can be wrong." (60/60 · 2/3). (R2, RB2-P4-2) G5 checks that the frame does not read as a second AI disclosure that diverges from item 38's sentence.
- `receipt.readings.sensor|healthConnect` (120/120 · 3/6).
- (R2, RB2-P4-1) `receipt.readings.activityWatch`, PROPOSAL "Shaped by the activity your watch detected." (60/60 · 2/3), under the readings rule.
- `receipt.aim.tempo` (moved from N, P4-M7: "Tempo the set aimed for: about {bpm} BPM").
- `receipt.aim.tempoBand.slow|moderate|brisk`.
- `receipt.trust` (300/300 · 7/13).

**Never drawn:** a number for confidence, a state name, inferred magnitudes, Spotify-derived analysis, a match %, captions, Garmin credit (R3, CA-B2-21: while ADR-0018's fence keeps Garmin Health API data out of music selection), a trajectory, (R2) a "you chose" line for an activity the person did not choose.

## 6. Components
- **F10, planned:** AiDisclosure, MedicalDisclaimer, ReservedSlot, CoverArt, AttributionSlot, LinkBack, TrackMeta, Heading, InlineNotice, IconButton, Link, Icon.
- **New (P4's G8):** CeilingBar, AttainmentBar.
- **Page:** `receiptModel.ts` (Map lookups, domains from the shared fixture).

## 7. Capture list
- **P4-01** full, music-only ★. **P4-01b** full, reading-shaped ★.
- **P4-02** partial ★. **P4-03** favorites. **P4-04** not estimate-shaped. **P4-05** stale.
- **P4-06** legal at 2.0 ★. **P4-07** RTL bars ★. **P4-08** 320 dp. **P4-09** ≥ 600 dp. **P4-10** malformed, including prototype keys.
- **P4-11** the grant pair: the same set with and without a grant ★ (R2, ruling 114: the lab fake only), (R2) plus a mid-view withdrawal and `unknown`.
- **P4-12** readings line: sensor; Health Connect with long names at 2.0; plus the HC link ★.
- **P4-13** cover present and absent, with the strip at the bottom.
- **P4-14** trust at budget at 2.0.
- **P4-15** the QA-136 dump (no line caps), plus zero `%` nodes.
- **P4-16** the invalid-aim fuzz fixture: rows dropped, no NaN width.
- **P4-17** (R2, RB2-P4-1) the activity source table: chip, watch with and without a grant, note, and null.
- **P4-18** (R3, RA-121, RA-113) the heart basis: no brightness. With a current grant and a heart-shaped set that the estimate did not shape, the readings line shows and Why is absent.
- **P4-19** (R3, RA-121) a buffered payload written before C-P4-1: read as partial.

**G8:** the bars at 0, mid and max values, floor plus ceiling, bipolar; both faces, RTL, 2.0; 3:1 measured.

**G8d:** P4-01 and P4-04 at `-D1` and `-L1`.

**G11P:** a real receipt; the link-back landing.
