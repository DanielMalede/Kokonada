## compliance-auditor
# P8 Archive: G1 compliance brief, round 3 @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- `GET /api/sessions` through the archive adapter, plus C-P8-1's `taps`.
- P1's down-banner signal.
- No provider drawn, and no mark, permission, link or export.

## MUST
1. **The adapter allowlist** (`shadow.archiveAllowlist`) maps only `{id, createdAt, source, taps, erased}`. It drops tracks, provider, the note, activity and `skipCount`.
2. **No device cache** (CMP-022, QA-097).
3. **"From your points"** shows only with real taps.
4. **Beginning again goes through P2.**

## MUST NOT
- Spotify metadata, links or attribution. If any returns, CMP-008 returns with it.
- The note (item 108).
- Skip data (items 110 and 117).

## Open questions
None for compliance.

## Locked strings
None.

## Reserved slots
None of mine.

## HALTs on this page's surfaces
- CMP-022.
- CMP-086.

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25.
## regulatory-researcher
# P8 · Archive · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

B3 common part: the P5 brief §0, by reference.

## MUST
- **P8-M1.** A row shows the time, the source and the person's own points only (REG-082).
- **P8-M2.** Only real points are seeded (C-P8-1).
- **P8-M3.** Beginning again goes through P2: the AI line, the estimate gate (item 108) and the owed-withdrawal gate (item 119).
- **P8-M4.** "From heart rate" appears only on `bio:` rows, including sessions begun by item 124's press. It carries no value (item 56).
- **P8-M5.** No device cache (QA-097).
- **P8-M6.** No note, activity or track metadata (static test).

## MUST NOT
- No title or tint from a state.
- No source shown by colour alone.
- P8 emits nothing.

## Open questions
- None.
- The DTO minimisation (`backend/app/controllers/sessionsController.js:45-57` sends the decrypted note) stays a G14 row (Art. 5(1)(c)).

## Strings
- **R:** P2's shared region words in `archive.row.a11y`.
- **N·G5:** `archive.source.points`, `.heartRate`, `archive.hint`, `archive.row.begin.hint`.
- **N:** the rest, the empty title through VoiceText included.

## NOT VERIFIED
None new.

## By market
- **Israel:** REG-253 (moot under P8-D B).
- **EU grade:** REG-082.

## HALTs
CMP-022, CMP-086.
## resilience-auditor
# P8 · Archive: G1 resilience brief, round 2 (B3) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
Section S applies. The round-3 delta is SHARED BASE only (VoiceText, P1's banner signal; AR3 B3/P8 EDITs 1–2, DS3 EDIT 1).

## 1. State matrix
G1·B3's QA-P8-01..16 stand unchanged. QA-P8-05 (offline, rows kept, the refresh line suppressed under P1's banner) now reads the banner through the SHARED BASE's banner signal.
- Pin: the ArchivePage row "banner shown → no refresh line".

## 2. Stress and boundary cases
As G1·B3 P8 §3.

## 3. Findings
None new.
- RA-144: adopted (allowlist).
- RA-112..115: adopted, pins owed.

## 4–6
- Captures as G1·B3 P8 §4.
- Proposed tests as G1·B3 (`shadow.archiveAllowlist`, `shadow.archiveFeedMerge`).
- False-green traps as G1·B3.

## 7. NOT VERIFIED
`maintainVisibleContentPosition` on Android at RN 0.88.1 (P8-07).

QA P8: OK
