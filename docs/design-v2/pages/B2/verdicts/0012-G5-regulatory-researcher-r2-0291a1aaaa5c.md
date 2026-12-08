# B2 · G5 regulatory brief, round 2 wave 2 (P2, P3, P4, P7) · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

**What this is.** This brief prepares the decision. The owner decides, in counsel's place (DEC-190). BRIEFED does not mean APPROVE.

**What I read:**
- `Kokonada-private/design-v2/B2_round2/architect_G0_R2_at_4bc06ef.txt` (grepped for my IDs and for items 108–123);
- `Kokonada-private/design-v2/B2_round2/designer_G4_R2_at_4bc06ef.txt` (in full);
- my `B2_round1/regulatory_G1_at_4bc06ef.txt`;
- items 108–123 of `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`;
- the code at 4bc06ef in the `design/v2-b1` worktree.

**Copy rulebook.** No file by that name exists. The B1 G5 verdicts recorded the same (`docs/design-v2/pages/B1/verdicts/0031-…`). I checked the copy against A1–A11 and I1–I5 of my round-1 §0.5, P2/P3/P4/P7-M*, and items 38, 108–123.

**Sources.** I fetched nothing new. Every source keeps its round-1 status: Israeli texts are REPRODUCTION, U1–U10 are UNRETRIEVED, and the EU texts are as dated. The calendar has not changed: B2 is lab-only, Israel is the only v1 market (item 26), and EU grade is the build standard (item 49). Exposure starts with the cutover build.

**T9.** It still fires. Items 108–123 are not in DEC-194 at main 5d36d02, and DEC-200 is unrelated (Play age groups). DEC-039, DEC-072 and DEC-080 are still OPEN. Every spec or charter line that presumes items 108–123, or DEC-080/072, needs owner (c) on its PR.

## 1. The G5 code check behind `session.live.explain` (RB2-P2-1)

The spec asks G5 to verify whether the Live push path builds its targets with the state estimate for a grant holder. At 4bc06ef the answer is **yes**, and the check turned up three more facts.

1. **The estimate shapes Live's music.**
   - A Live cold serve runs `generateAndEmitPlaylist(socket, 'biometric', state)` (`backend/app/sockets/biometricHandler.js:1649`).
   - That calls `orchestrator.buildTargets(...)` (`:1066-1068`), or `buildTargets` at `backend/app/services/generation/orchestrator.js:29` when band-aware discovery is off.
   - `buildTargets` resolves `affect` (`backend/app/services/generation/targetsBuilder.js:128-130`) and applies `wellbeingRegulator.apply(targets, affect, …)` (`:147`).
   - The estimate also triggers new music by itself: a confirmed state transition calls `recalibrateForBand` (`biometricHandler.js:1963-2002`, `:2001`).
   - So the estimate clause in `session.live.explain` is permitted. Under A7 it is arguably needed, because "chosen as your heart rate changes" leaves out the second driver.
2. **The phone sends heart rate whenever the heart lane is open, not only while Live is on.**
   - `startLiveHr` streams by BLE (`mobile/KokonadaHealth/src/health/bleHeartRate.ts:80`) or by a 3-minute Health Connect push (`mobile/KokonadaHealth/src/health/restFallback.ts:55,63`) to `/api/integrations/watch/hr`.
   - `liveHr.ts:24-35` and `biometricsWiring.ts:19-24` never read the Live toggle.
   - On the server, Live only decides whether a reading *serves music* (`biometricHandler.js:1591`; `integrationsController.js:844-857`).
3. **Each reading under a grant is also stored and feeds the estimate, with Live on or off.**
   - It is stored as a `BiometricLog` row, rate-limited (`biometricHandler.js:1933-1935`, `:1761-1786`).
   - It advances the taxonomy-state posterior "live or manual" (`:1963-1972`).
   - It feeds the play window (`:1952-1958`). No reward follows in v1, because no client emits `playback_event` or `track_skipped` (charter's grep; item 117).
4. **Not verified:** whether the BLE stream and the socket keep running in the background. That decides whether "While Kokonada is open" is true. I also did not read the production value of `DISCOVERY_BAND_AWARE`; it does not matter, because both branches build the estimate.

## 2. Findings

None of the findings below fails a line: B2 is lab-only and every finding sits in an R slot, a contract shape or a TASKS row. Each one binds where it says, and is recorded as a row.

### Common
- **RB2-R2-1 · High · binds M4 copy and the cutover · P2 spec §2.4 and §7, and the policy.**
  - Problem: `session.live.explain` ("While Kokonada is open, your heart rate is sent to choose new music as it changes.") sits on the Live toggle. It implies that turning Live off stops the sending (§1.2). It names one purpose of several (§1.3).
  - Item 116's own wording, "heart rate still goes to the server only to choose music", is not true of the code at 4bc06ef.
  - Sources: Consumer Protection Law s.2 (misleading on a material matter; REPRODUCTION; whether there is a "עסקה" is REG-262, open); A7; at EU grade, GDPR Arts 5(1)(a) and 13(1)(c).
  - Fix: owner question ש5. Until he answers, the slot stays R, and no capture or G11P item presumes either answer.
- **RB2-R2-2 · Medium · P2 spec, base rule line 17.** "The heart rate goes to the server only to choose music … and the copy says so" states a fact the code contradicts (§1.2, §1.3).
  - Fix: restate it as the ruling's intent, pending ש5.
  - Make the charter's lane rule (when the stream opens and stops) the single source the copy is checked against.

### P2
- **RB2-R2-P2-1 · Low.** The spec does not say that `koko.liveMode` defaults to off.
  - Fix: a default-off line and a test (Art. 25(2) at EU grade; no preselection).
- **RB2-R2-P2-2 · Low · policy.** `session.note.helper` ("Optional. Up to 500 characters.") states voluntariness, which is good. It does not say the note is read by the AI that chooses the music, and sent to the model provider abroad (REG-257, item 40).
  - A layered notice is acceptable if the consent text (P5) and the policy name this.
  - Fix: a TASKS row that checks this at M4.
- **Copy checked with no finding:**
  - `session.commit`, `session.options.*`;
  - `activity.*`: `windingDown` / "לקראת סוף היום" is a context, not a state, so RB2-P2-2 is met;
  - `session.note.label`: it invites no health or mood disclosure;
  - `genesis.*`, `failure.*`, `provider.*`, `live.off`, `seeded.a11y`, `list.*`;
  - R proposals `heart.action`, `live.toggle`, `live.sentence`, `genesis.assembling`: they describe how music is chosen and claim no effect.
- **Owed-withdrawal state (items 112 and 119).** It names no consent and nudges nothing. "offline" and "generic" are true of the cause. Mood-only stays equal (A8).

### P3
- **RB2-R2-P3-1 · Low · A7.** "Spotify doesn't allow some controls for this song." Player restrictions can come from the account tier, not only from the song.
  - Fix: "Spotify doesn't allow some controls right now." with its HE twin. Compliance owns the field-name check.
- **RB2-R2-P3-2 · Low · TASKS.** The charter keeps RB2-P3-2 as "a TASKS row for the future provider" but names no ID.
  - Fix: file the row: a consent check on `rewardDispatch` before any provider emits.
- **Copy checked with no finding:**
  - `provider.beta` "Playing through Spotify is in testing." It is true under item 34, and is rendered only while Spotify is active.
  - `linkBack.hint.store`, `coverFailed.*`, `track.unknown*`.
  - The `title.hint`/`cover.hint` branch is handled by CA-B2-06 at G11P.
  - Links carry no parameter (item 111). H-B2-1 stands for good (item 117), so P3-M2's obligations are moot for Spotify.

### P4
- **RB2-R2-P4-1 · Medium · charter C-P4-1, before that backend PR lands · A7, s.2.** Phone-fed readings carry no activity, so the ingest defaults it to `0`, which maps to `'resting'`. That makes `'watch'` false as an activity source.
  - Evidence: `liveHrClient.ts:57` sends only `{heartRate, ts}`; `integrationsController.js:830` sets `activityType` to `0`; `backend/app/services/wearable/adapter.js:53` maps `0` to `'resting'`.
  - So on the heart path, and on the emotion path with no chip (`biometricHandler.js:1060-1062`), `activitySource` would read `watch` for an activity no watch detected. `receipt.readings.activityWatch` ("…your watch detected") would then be false.
  - Fix: the enum gains `default`, or `watch` is set only when the ingest received a real `activityType`. `default` gives no line.
  - Product fact for a TASKS row (not legal): a phone-fed runner is treated as resting for cadence.
- **RB2-R2-P4-2 · Low · A3.** In the confidence frame "How sure the reading was…", "the reading" has no owner.
  - Fix: "How sure Kokonada's reading was: {word}. It can be wrong."
  - It does not read as a second AI disclosure. It names no AI and agrees with item 38's "can be wrong". RB2-P4-2 is met.
- **RB2-R2-P4-3 · Low · A7.** `receipt.kind.discovery` "New to you" is true only if "discovery" means not in the person's library or history. The server knows only its own ledger.
  - Fix: G5 condition kept; CMP-018 is open.
- **RB2-R2-P4-4 · Info.** The readings-line rule differs between charter §3 (grant **and** estimate-shaped) and spec §2.3 (grant only). Either is truthful and neither is a deceptive pattern. They must agree; the architect reconciles them.
- **Copy checked with no finding:** `receipt.title`, `section.*`, `legend.ceiling`, `aim.brightness.fromPoints`, `activity.driven|cadence` (chip only), `manageHc`, `close`. The aims are in Kokonada's own words with no match %.

### P7
- **RB2-R2-P7-1 · Low.** The Now value comes from the phone's own feed, but the same reading leaves the phone through the lane (§1.2).
  - Fix: add a MUST NOT: no P7 copy may say or imply that the number stays on the phone.
- **Copy checked with no finding:**
  - `body.access.partial`;
  - the no-grant and stale-grant states: no action, no prompting;
  - source lines from the closed table;
  - `body.garmin.readiness` removed;
  - Garmin hidden.

### Deceptive-pattern check (Israel: s.2 and s.3, REPRODUCTION; EU grade: EDPB 03/2022 UNRETRIEVED, GDPR Arts 5(1)(a), 7(3), 25)
- **No hits for:** preselection (`activity.none` is neutral), confirmshaming, a consent nudge, false urgency, autoplay (CMP-034), a blocked back (CMP-111), or numeric overclaim.
- **Live default:** open (RB2-R2-P2-1).
- **The only misleading-impression risk** is RB2-R2-1.

## 3. Status of my round-1 findings
| ID | Status | Reason |
|---|---|---|
| RB2-1 | CLOSED | Charter §0.7 lines 194–195 and spec P2 line 15; `gates.json` is planned. T9 still fires until items 108+ are recorded. |
| RB2-2 | CLOSED | Item 116. It is succeeded by RB2-R2-1. |
| RB2-3 | CLOSED | C-P2-6 lands with the cutover (item 121). It needs DEC-080 recorded first (T9), plus the custodian's proof of death. |
| RB2-4 | CLOSED | Item 120. The spec text matches the ruling. |
| RB2-5 | STILL OPEN | Info. Other `bio:affect:` paths are still not verified. |
| RB2-P2-1 | CHANGED | §1: the estimate clause is verified true. The sentence's scope becomes RB2-R2-1. |
| RB2-P2-2 | CLOSED | The Hebrew stays a context. |
| RB2-P3-1 | CLOSED | Item 122. |
| RB2-P3-2 | CLOSED for v1 | No input reaches the lane. The TASKS row is owed (RB2-R2-P3-2). |
| RB2-P3-3 | CLOSED | The new `provider.beta` wording and its render rule. |
| RB2-P4-1 | CHANGED | Chip only is right, but `watch` is unsound (RB2-R2-P4-1). |
| RB2-P4-2 | CLOSED | One wording note (RB2-R2-P4-2). |
| RB2-P7-1 | CLOSED | Charter line 861. T9 is pending on DEC-080. |
| RB2-P7-2 | CLOSED | Phone feed only (spec §2.2). |

Owner questions ש1, ש2, ש3 and ש4 are answered by items 116, 121, 120 and 122.

## 4. Unretrieved and unverified
- **U1–U10:** unchanged; see round 1 §0.8.
- **Background behaviour:** whether the BLE stream and the socket run in the background. It settles "While Kokonada is open". The cheapest route is an emulator run with the app backgrounded and a log of `/watch/hr` calls.
- **`koko.liveMode` default:** I did not read it. The cheapest route is to grep its initial value.

## 5. Owner question (only what no ruling answers)

**ש5 (פריט 116, הדופק שנשלח לשרת).** בפריט 116 נכתב שהדופק נשלח לשרת "רק כדי לבחור מוזיקה". בקוד היום יש שלושה הבדלים:
- הטלפון שולח את הדופק כל זמן שערוץ הדופק פתוח, גם כשמצב Live כבוי.
- השרת שומר כל מדידה.
- השרת מעדכן ממנה את הערכת המצב.

לכן המשפט שליד המתג של Live ("כשקוקונדה פתוחה, הדופק נשלח כדי לבחור מוזיקה") עלול להשתמע כאילו כיבוי Live עוצר את השליחה. מה קובעים? (אני לא ממליץ; לכל אפשרות כתובה התוצאה שלה.)
- **"הנוסח יתאר את מה שקורה":** הקוד לא משתנה. המשפט ליד המתג יאמר רק מה Live מוסיף: מוזיקה חדשה לפי הדופק והערכת המצב. המדיניות ונוסח ההסכמה יאמרו שהדופק נשלח כשהערוץ פתוח, נשמר ומשמש להערכת המצב.
- **"שליחה רק ב־Live או בלחיצה על 'מהדופק'":** שינוי בקוד שהאדריכל מתכנן. המשפט המוצע כמעט נכון. השמירה והערכת המצב עדיין ייכתבו במדיניות.
- **"השרת משתמש בדופק רק לבחירת מוזיקה":** השרת מפסיק לשמור מדידות ולהעריך מהן מצב. זה שינוי גדול, ובנוסף לו נדרש אישור (c) על השינוי.

## 6. Lines

"blocking" below means a finding that stops the lab-only build. None does. Every finding listed here binds at M4, at C-P4-1 or at the cutover.

G5 P2: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 — blocking: none (binds M4/cutover: RB2-R2-1 via ש5, RB2-R2-2; rows: RB2-R2-P2-1, RB2-R2-P2-2)
G5 P3: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 — blocking: none (rows: RB2-R2-P3-1, RB2-R2-P3-2)
G5 P4: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 — blocking: none (binds C-P4-1: RB2-R2-P4-1; rows: RB2-R2-P4-2, -P4-3, -P4-4)
G5 P7: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 — blocking: none (row: RB2-R2-P7-1; pre-cutover: C-P7-1, DEC-080/072 recorded, ADR-0019)

**Pre-cutover legal conditions (unchanged, plus one):**
- items 108–123 recorded (T9);
- BE-264, BE-266 and C-P2-6 in the cutover PR;
- DEC-080 and DEC-072 recorded;
- O1: final EN and HE text in every R slot;
- the policy published (items 15 and 16);
- **new:** ש5 answered.

## 7. What I am not saying
- I do not say any page is compliant, or that any proposed R wording is approved.
- I do not say which answer to ש5 is right, or that storing live readings is unlawful.
- I do not say REG-001 or REG-031 is resolved.
- I do not say "While Kokonada is open" is true; it is unverified (§4).

VERDICT: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
