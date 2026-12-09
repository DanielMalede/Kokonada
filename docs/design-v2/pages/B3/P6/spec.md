# P6 · Connect services (spec.md v2, round 2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Let a person choose how Kokonada begins, with mood only or with a heart-rate source they pick. Each choice is equal and reversible, and the phone never asks for a permission before Kokonada has said why.

Common rules: B1 charter §0, and B3's `docs/design-v2/pages/B3/P5/spec.md` §0 (captures, ListRow, Dialog, InlineNotice, bounds, chrome, budgets, (R2) the owed withdrawal §0.11). "(v2)" marks a change since the 2026-11-24 draft. "(R2)" marks a round-2 change.

## 1. Forks
- X-1 C. P6-A: one page, two modes. P6-C A. P6-D C. P6-E A.
- **P6-B:** B, the companion chooser, with the disclosure Dialog before it. Compliance requires B for any build beyond the owner.
- **P6-F:** the YouTube row stays, status only.
- **B3D-10:** Garmin is not offered in `connect` mode (DEC-047; compliance requires it). `integrations` shows it under "More readings".
- **(R2, ruling 116; RA-126, RA-127; CA-B3W1-01, -02; RR-B3W1-9) P6-G, the lane rule (orchestrator).**
  - Ruling 116 keeps both lanes. (R3, DEC-194 items 124 and 130; DEC-203 AG4-B3-11) The phone reads while the lane is armed. It sends heart rate (`/watch/hr`, the `whr_` mint and the Health Connect fallback) only while B2's effective Live mode is on, or once on a heart press, under the health consent. What is sent is stored and feeds the estimate. The Health Connect history sync is outside item 124 and continues under the health consent. Only the number shown on Body stays on the phone, which is B2's P7. RA-126 closes.
  - I now recommend B, the charter's option. (R3, item 124) While Live is on, Health Connect also feeds near-live heart rate, and its row discloses this. The lane-rule test gains item 124's cases (AG4-B3-14). A strap Disconnect revokes the shared token only when no lane uses it.
  - The copy below is drafted for B, which ends the disagreement between the charter and the spec (RA-127). If the orchestrator records A, `connect.hc.desc` drops its near-live sentence.
- **(v2) Garmin consent first** (DEC-194 item 51). The Garmin tile is a lab placeholder until Garmin answers in writing (item 60).
- **(R3) P6-H, the strap in the background: ruled A (DEC-203 AG4-B3-12, confirmed by the owner).** On `AppState` background, the strap's Bluetooth link stops and the CDM association stays. On return, it reconnects by address when the lane is armed. No foreground service, no Play declaration and no notification (DEC-064 holds). The disclosure's background sentence is the owner's at M4 (OPS-595).
- **(R3) C-P6-1 carries `garmin:{linked}` only (DEC-203 AG4-B3-13 A).** The strap's status is local: the `koko.liveHr.<uid>.device` key and the last reading on the phone. No strap status is ever read from the server.

## 2. Connect mode (boot route `connect`, 360 dp)
Ground only, no chrome. P1's cause-neutral down banner can show here (P1 §1). P6 draws no connectivity copy of its own (DEC-195 P1-N A).

| Zone | Content |
|---|---|
| Top row | empty, 56. System back exits the app and resolves nothing. |
| Content | 32 · `connect.title` (`ui.display`, start, header) · 16 · `connect.lead` (`ui.body`, `text.secondary`) · 32 · **Mood only** row · 24 · `connect.section.withHeartRate` (`ui.label`, `text.secondary`, header) · 8 · **Health Connect** row · **Heart-rate strap** row · 32 · Privacy policy (reader) · 16 + the inset |

**Rows:**
- Two-line ListRows, min 72. Each whole row is one button. Mood only and each source row are geometrically identical, and none is preselected (QA-144; REG-068).
- Leading: `nav.session` for Mood only; the HC MarkChip for Health Connect; `strap` for the strap.
- The supporting line is the R description.
- Trailing word: "Start", "Set up" (CMP-073) or "Pair".
- After a flow, the supporting line shows the outcome with a StatusMark.

**Flow:**
- Mood only → `CONNECT_RESOLVED` (moodOnly) → P1's fade to main. That is 1 tap.
- A source that ends connected shows "Connected" for the hold (P5 §0.7), then resolves. A hold whose epoch moved resolves nothing (RA-94).
- (v2, RA-111) What resolves after a partial grant, a sync failure, or a strap lost before its first reading: the page stays, the row shows that outcome with its way forward, and every choice stays available. Only Mood only, or a source that ends connected, resolves the gate.

## 3. Integrations mode (`P6.integrations`, pushed from P9; TopBar: back + `connect.integrations.title`)

| Zone | Content |
|---|---|
| Page notice | 16 · one InlineNotice at a time (P5 §0.6): a confirmed link outcome, or a load error. Dismissible. |
| Heart rate | section label · **Health Connect block:** the row (status + action); when connected, the Toggle row `connect.hc.read.label` with `.desc` under the label (CMP-072); when any permission is granted, the link row "Manage access" (link-out glyph; `ACTION_MANAGE_HEALTH_PERMISSIONS` with EXTRA_PACKAGE_NAME) · 16 · **Strap block:** the row (status; the device name as data, sanitised: control and bidi characters stripped, capped at 32, then isolated; RA-111) + action |
| More readings | 24 · label · **Garmin Connect block:** the tile slot (a lab placeholder until item 60's written answer; CMP-060), status + action, and `connect.garmin.desc` always visible (DEC-047). (R3, CA-B3W2-04) In every build beyond the lab that has no official tile from the asset manifest, this section and the Garmin block are absent; no `unconfigured` row shows there. |
| Music | 24 · label · **Spotify** (text only; dormant in version 1, item 34): linked → "Connected" + Disconnect; otherwise `connect.spotify.unavailable` · **YouTube:** circle-dash + "Not yet available" + `connect.youtube.unavailable`, no action (DEC-043, DEC-122; never "YouTube Music", CMP-038) |
| End | 32 · Privacy policy (reader) · 24 + the inset; P1's strip below |

- Rows in this mode are not buttons; their text Buttons are, each 48.
- (v2, P1-N A) While P1 reports Kokonada unreachable, network actions are hidden and the row says `connect.needsReach`. Server rows show "Status unavailable", never empty (QA-003), and the local HC status still shows.
- (v2, RA-111) A backend without C-P6-1's `lanes` shows "Status unavailable", never "Not linked".

**MarkChip:**
- 40 dp, `radius.s`. Dark face: the official HC logo on the white chip, never on navy or on the field (CMP-074). Light face: the logo on the light ground, with a transparent chip.
- Marks are hidden from TalkBack and come only from the asset manifest.
- Spotify and YouTube show names only.

**≥ 600 dp:** the 560 column, single column.

## 4. The order of asks (binding; QA-099, CMP-079)
1. **Health Connect.**
   - Tap → P5 (fresh pre-check).
   - (v2, compliance) If P5 short-circuits on `ready`, the disclosure Dialog `connect.hc.disclosure.*` comes first (Continue in ink, Not now in text).
   - Then, after the modal is gone, `requestHealthPermissions()`. On a partial grant, only the missing types are requested.
2. **Strap.**
   - Tap → P5 → the CMP-078 Dialog `connect.strap.disclosure.*`, never auto-dismissed; back or scrim = Not now.
   - → the companion chooser (CDM, a 0x180D filter, `setSingleDevice(false)`) → BLUETOOTH_CONNECT on API 31+ only, right after the disclosure.
   - → connect by address, with no scan (RA-104) → the first strap reading on the phone → Connected. (R3, AG4-B3-10, build note 3) This sends nothing: no `/watch` request and no `whr_` mint. The mint happens lazily, at the first push the send gate allows.
3. **Garmin.**
   - Tap → P5 (item 51) → `ct` → the system browser (never a WebView).
   - The row reads `waitingGarmin` until a re-pull. The action is single-flight: one `ct`, one browser (RA-111).
4. **Notifications:** never.

`proceed` is acted on exactly once. `unknown` never leads to an OS ask (RA-95, QA-182). (R2, RA-134) `unavailable` never leads to an OS ask either, and never suppresses a later request. (R2, P5 §0.11; RA-129) While an owed withdrawal stands, there is no health read, no strap token mint and no Garmin `ct`.

## 5. States (QA-143: every outcome has a designed state and a wired way forward)

**Health Connect**

| State | Row shows · action |
|---|---|
| install required | `hc.notInstalled` · "Get Health Connect" |
| update required (apart from install; compliance row 27) | `hc.needsUpdate` · "Update Health Connect" |
| available, not granted | "Not connected" · "Set up" |
| P5 settled declined, unknown, unavailable or needsUpdate | unchanged; P5 said why; no re-prompt (REG-041) |
| granted all | check-circle "Connected" · "Last read {time}" (v2, RA-109: a per-uid value only; with none, the line is absent) · read Toggle · Manage access |
| granted partly (the granted set is a strict subset of the requested set; CMP-071) | "Some data shared" · "Choose data to share" |
| (v2, RA-107) empty answer: denied, dismissed or throttled (cannot be told apart) | `hc.notGiven` · "Set up" + "Open Health Connect" (both offered) |
| read failed | `hc.readFailed` · "Try again" (never "no data", QA-003) |
| no data yet | `hc.noData` |
| read switch off (v2, RA-105: no `readRecords` call, the fallback stops) | "Not reading" |
| revoked at the OS (found on foreground; (R2, RA-131) or derived at boot, if X-3 shows that a revocation kills the process: (R3, AG4-B3-15) `koko.liveHr.<uid>.link` linked here ∧ `getGranted` empty → revoked; no new key and no REG-206 entry) | `hc.revoked` · "Choose data to share" |
| consent stale | `health.stale` · "Review" (P5, renew) |
| (R2, P5 §0.11) owed withdrawal | `connect.health.withdrawing` · no action; no read starts |

**Strap**

| State | Row shows · action |
|---|---|
| Bluetooth off | `strap.btOff` · "Open settings" |
| (v2, compliance) Location services off, where the chooser needs it | `strap.locationOff` · "Open settings" |
| no Bluetooth / not supported | `strap.btUnsupported` · no action |
| disclosure | the Dialog |
| chooser cancelled | unchanged |
| nothing found | `strap.noneFound` · "Try again" |
| permission denied | `strap.permissionDenied` · "Try again", or "Open settings" when permanently denied |
| connecting | ProgressText |
| receiving, Live on (R3, AG4-B3-10, RA-146, DEC-203: the last strap reading on the phone is within DEC-087's limit, independent of any push) | "Connected" · device name · "Last signal {time}" · Disconnect |
| connected, Live off (R3, AG4-B3-10: the new state; nothing is sent, item 124) | "Connected" · device name · "Last signal {time}" · Disconnect. It is the same row as receiving on purpose: neither claims sending. In `connect` mode it resolves the gate after the hold, with 0 `/watch` requests. |
| lost, or pushes refused (v2, RA-108; R3, AG4-B3-10: lost = no strap reading on the phone within DEC-087's limit; refused (MB-048, a 401 or 403) shows only after a push was attempted, and clears on the next accepted push or a re-consent) | `strap.lost` · "Try again" |
| consent not current (403 consent_* on a push, or (R3, AG4-B3-10) ConsentPort's status read) | `health.off` · "Turn on" (P5) |
| (R2, P5 §0.11) owed withdrawal | `connect.health.withdrawing` · no action; no token mint |
| disconnect | the Dialog `disconnect.strap.*` → `DELETE /watch/token` + CDM `disassociate()`. (R2, P6-G B) The shared token is revoked only when no lane uses it. |

**Garmin**

| State | Row shows · action |
|---|---|
| unconfigured (R3, CA-B3W2-04: the lab only; beyond the lab without the tile, the block is absent) | circle-dash · `garmin.unconfigured` · no action |
| not linked | "Not linked" · "Connect" |
| browser open | `waitingGarmin` |
| (v2, RA-106) returned, and the re-pull confirms linked, for an attempt this uid started in this session | "Linked" + the page notice `garmin.linkedNotice` |
| a link with no attempt, or after a uid change | a re-pull only; no notice |
| returned with an error | the page notice `garmin.error` |
| linked, consent not current | `garmin.consentOff` · "Turn on" |
| (R2, P5 §0.11) owed withdrawal | `connect.health.withdrawing` · no action; no `ct` |
| disconnect | the Dialog `disconnect.garmin.*`, which says what is erased |

**Spotify, YouTube, page and links**

| Area | States |
|---|---|
| Spotify | linked → Disconnect → the Dialog `disconnect.spotify.*` (reconnecting isn't available) → the unavailable line. Disconnect failed → re-read and follow it, with the notice `spotify.disconnectFailed`. |
| YouTube | status only |
| Page | first read: ProgressText per server row after 400 ms; at the bound → `connect.status.error` + Try again; unreachable: as §3 |
| Links (P1-F) | `biometric=garmin` → a re-pull (RA-106); `error=garmin_unconfigured` → the unconfigured line; other `garmin_*` → `garmin.error`; anything else allowed through → B1's `shell.link.notConnected`; a raw code never shows (CMP-133) |
| Account switch | P1 drops pending deliveries (QA-019); attempts, holds and per-uid keys are dropped by epoch (RA-94) |
| (R2, RA-135) Disconnect Dialogs; (R3, RA-150) the disclosure Dialogs | strap, Garmin and Spotify each take P5 §0.4's open guard, and so do `connect.hc.disclosure` and `connect.strap.disclosure` (CMP-078) |

## 6. Motion, haptics and RTL
- **Motion:**
  - row outcomes crossfade over `motion.respond` (150 ms reduced);
  - page notices reflow and fade;
  - Dialogs fade, with no scale (P5 §0.4);
  - the Toggle's thumb moves over `motion.press` (none reduced);
  - connect → main uses P1's route fade.
- **Haptics:** none.
- **RTL:**
  - rows mirror; marks, the tile and the strap glyph never mirror;
  - provider and device names are bidi-isolated (CMP-130), and times are LTR-isolated;
  - the Toggle mirrors (on = the thumb at the start).

## 7. Accessibility
- **Connect order:** title → lead → Mood only (button: name, description, "Start") → header → Health Connect → strap → privacy link (hint `legal.reader.hint`).
- **Integrations order:** back → title → notice → per block: header, the row text (name and status as one node), its buttons, the switch (label, state, description as hint), Manage access (link) → … → privacy link.
- **Focus:** after an OS sheet, the chooser, the browser or P5, focus goes to the row's outcome line, with one polite announcement. Dialogs focus their title.
- A status is always a glyph plus a word (QA-022).
- **Targets:** rows 72; text buttons ≥ 48 × 48; the switch row ≥ 56; links ≥ 48.

## 8. Copy
**N keys** (never translated: Health Connect, Garmin Connect, Spotify, YouTube; never "Connect to Health Connect").

| Key | EN | HE | Budget · @2.0 |
|---|---|---|---|
| connect.title | Choose how to begin | לבחור איך להתחיל | 28 · 3/3 |
| connect.integrations.title | Connections | חיבורים | 20 · 2/2 |
| connect.section.withHeartRate / .heartRate / .moreReadings / .music | With heart rate / Heart rate / More readings / Music | עם דופק / דופק / מדידות נוספות / מוזיקה | 24 · 2/2 |
| connect.moodOnly.name | Mood only | מצב רוח בלבד | 20 · 2/2 |
| connect.name.strap | Heart-rate strap | רצועת דופק | 24 · 2/2 |
| connect.action.start / .setUp / .pair / .connect / .disconnect / .review / .turnOn / .retry | Start / Set up / Pair / Connect / Disconnect / Review / Turn on / Try again | להתחיל / להגדיר / להתאים / לחבר / לנתק / לעיון / להפעיל / לנסות שוב | 12 · 1/1 |
| connect.action.chooseData / .getHealthConnect / .updateHealthConnect / .openHealthConnect / .openSettings | Choose data to share / Get Health Connect / Update Health Connect / Open Health Connect / Open settings | לבחור מידע לשיתוף / להתקין את Health Connect / לעדכן את Health Connect / לפתוח את Health Connect / לפתוח הגדרות | 24 · 2/2, below the text |
| connect.manageAccess | Manage access | ניהול גישה | 24 · 1/2 |
| connect.hc.read.label | Read from Health Connect | קריאה מ־Health Connect | 32 · 2/3 |
| connect.status.connected / .notConnected / .linked / .notLinked | Connected / Not connected / Linked / Not linked | חיבור פעיל / אין חיבור / קישור פעיל / אין קישור | 16 · 1/1 |
| connect.status.partial / .notYetAvailable / .unavailable / .notReading | Some data shared / Not yet available / Status unavailable / Not reading | חלק מהמידע משותף / עדיין לא זמין / הסטטוס לא זמין / אין קריאה | 24 · 2/2 |
| connect.status.connecting / .waitingGarmin | Connecting… / Waiting for Garmin Connect… | מתחברים… / ממתינים ל־Garmin Connect… | 36 · 3/3 |
| connect.status.lastRead / .lastSignal (ICU; own rules, P5 §0.8) | Last read {time} / Last signal {time} | קריאה אחרונה: {time} / אות אחרון: {time} | 28 · 2/2 |
| connect.hc.notInstalled / .needsUpdate | Health Connect isn't installed. / Health Connect needs an update. | Health Connect לא מותקן. / Health Connect צריך עדכון. | 48 · 3/3 |
| connect.hc.notGiven (v2, RA-107; N·G5) | Health Connect didn't share anything. You can try again, or choose what to share in Health Connect. | Health Connect לא שיתף מידע. אפשר לנסות שוב, או לבחור מה לשתף ב־Health Connect. | 110 · 8/8 |
| connect.hc.readFailed / .noData / .revoked | Couldn't read just now. / No readings yet. / Access was turned off in Health Connect. | הקריאה לא הצליחה כרגע. / עדיין אין מדידות. / הגישה כובתה ב־Health Connect. | 60 · 4/4 |
| connect.strap.btOff / .btUnsupported / .locationOff (v2; R3: `.locationOff`'s wording owner, M4, OPS-597) | Bluetooth is off. / This phone can't pair a strap. / Location is off. Android needs it to find the strap. | Bluetooth כבוי. / הטלפון הזה לא יכול להתאים רצועה. / המיקום כבוי. Android צריך אותו כדי למצוא את הרצועה. | 70 · 5/5 |
| connect.strap.noneFound | No strap was found nearby. Make sure it's on and close by, then try again. | לא נמצאה רצועה בקרבת מקום. כדאי לוודא שהיא פועלת וקרובה, ולנסות שוב. | 100 · 6/7 |
| connect.strap.permissionDenied (N·G5: names the permission as the OS names it on that API level) | Kokonada needs the Nearby devices permission to read the strap. | Kokonada צריכה את ההרשאה 'מכשירים בקרבת מקום' כדי לקרוא את הרצועה. | 90 · 6/6 |
| connect.strap.lost | Not receiving. The strap may be off or out of range. | אין קליטה. ייתכן שהרצועה כבויה או רחוקה מדי. | 70 · 5/5 |
| connect.garmin.error (v2, compliance wording) | Kokonada couldn't finish linking Garmin Connect. Try again. | Kokonada לא הצליחה להשלים את הקישור ל־Garmin Connect. אפשר לנסות שוב. | 80 · 6/6 |
| connect.garmin.linkedNotice | Garmin Connect is linked. | הקישור ל־Garmin Connect פעיל. | 40 · 3/3 |
| connect.spotify.disconnectFailed | Spotify is still connected. Try again. | החיבור ל־Spotify עדיין פעיל. אפשר לנסות שוב. | 60 · 5/5 |
| connect.needsReach (v2, P1-N A; replaces `connect.offline` and `.needsConnection`) | Available when Kokonada can be reached. | יהיה זמין כשתהיה גישה ל־Kokonada. | 48 · 3/3 |
| connect.status.error | Connections didn't load. | החיבורים לא נטענו. | 40 · 3/3 |
| connect.announce.connected (ICU) | {name} is connected. | החיבור ל־{name} פעיל. | 40 · 3/3 |
| connect.health.withdrawing (R2, P5 §0.11; N·G5: never says "deleted"; the same text as P9's `you.withdrawing`) | Turning off health data… | מפסיקים את השימוש במידע הבריאותי… | 40 · 3/3 |
| common.cancel / .notNow / .continue | Cancel / Not now / Continue | ביטול / לא עכשיו / המשך | 12 · 1/1 |

**R keys** (EN PROPOSALS, (R2) drafted against P6-G B, ruling 116 and the code at the cutover head). (R2, item 108; RA-140) The mood-only lines are true only once BE-264 and BE-266 are green. No build carrying them reaches anyone but the owner before then. (R2, items 117 and 122) Only what runs in v1 is described, so these lines describe no listening-event learning.

| Key | Intent | PROPOSAL | Role | Budget · @2.0 |
|---|---|---|---|---|
| connect.lead | REG-036: mood only is a real equal; reversible; scoped to health data (regulatory §0.6). (R2, RR-B3W1-7) It lists what mood only uses, true at the cutover head, and makes no classification claim. | With mood only, music follows the points you place, the activity you pick and the time of day. Kokonada reads no health data and doesn't estimate your state. A heart-rate source is optional: add or remove one any time in your profile. | body | 230 · 13/14 |
| connect.moodOnly.desc | what mood only does without health data; true at M4. (R2, RR-B3W1-7) It lists what is used. Wording: owner, M4 (OPS-597) | Music follows your points and your activity. No readings, and no estimate of your state. | row legal | 90 · 6/6 |
| connect.hc.desc | all five types and history; the origin named (P6-M3). (R3, items 124 and 130; AG4-B3-14, CA-B3W2-03) Says that heart rate updates every few minutes only while Live is on, and, separately, that the history is synced under the health consent. Wording: owner, M4 (OPS-595) | — (owner, M4; the R2 PROPOSAL named the wrong trigger) | row legal | 190 · 12/13 |
| connect.strap.desc | live use and storage. (R3, item 124; AG4-B3-14, CA-B3W2-03) Says that heart rate goes to Kokonada only while Live is on, or when you start from your heart rate, to choose music, and is kept as readings for up to 90 days. Wording: owner, M4 (OPS-595) | — (owner, M4; the R2 PROPOSAL named the wrong trigger) | row legal | 130 · 8/9 |
| connect.garmin.desc | DEC-047 truth; "shown on Body" only if P7 shows Garmin rows; no history promise. (R2, CA-B3W1-10) It is true only if B2's P7 ships Garmin rows with Garmin attribution and the "Body Battery™" form; otherwise the line changes at M4. | Readings shown on Body. They don't choose music. | row legal | 80 · 5/5 |
| connect.hc.read.desc | CMP-072: what Off does, true in code (RA-105) | When this is off, Kokonada stops reading from Health Connect. Your permissions stay until you change them there. | row legal | 140 · 9/9 |
| connect.hc.disclosure.title / .body (v2) | CMP-078 on P5's short-circuit: the data, the use, the sheet that follows. (R2, RR-B3W1-8) It names every purpose P5-M1 names. | Before Health Connect asks / Kokonada reads only the types you allow. It uses them to build your personal baseline, estimate your state, choose music and show your readings back. Health Connect then asks what to share. | dialog | 36 · 3/4; 230 · 16/17 |
| connect.strap.disclosure.title / .body | CMP-078: the data, its use and storage, and the OS ask that follows on that API level (P6-M5). (R2, ruling 116; CA-B3W1-02) "Only from the strap you choose" is rescoped to the connection. (R3, items 124 and 134; AG4-B3-12, AG4-B3-14, CA-B3W2-03) Heart rate goes to Kokonada only while Live is on, or when you start from your heart rate, to choose music. Readings are kept for up to 90 days. Nothing is sent while Kokonada is in the background, which replaces the ⟦background⟧ slot (P6-H A: no foreground service). Wording: owner, M4 (OPS-595) | Before you pair a strap / — (body: owner, M4; the R2 PROPOSAL named the wrong trigger and the wrong background behaviour) | dialog | 36 · 3/4; 330 · 22/24 |
| connect.disconnect.strap.title / .body | true of the code: unpairing erases nothing; the 90-day keep (regulatory §0.8) | Disconnect the strap? / Kokonada stops reading this strap and forgets it on this phone. Readings already saved are kept for up to 90 days, or until you withdraw consent or delete your account. | dialog | 36; 220 · 15/16 |
| connect.disconnect.garmin.title / .body | what is erased, true while BE-031 is open. (R3) Whether it names the strap's readings stored as `garmin`: owner, M4 (OPS-596) | Disconnect Garmin Connect? / This erases the Garmin readings Kokonada holds. You can link again later. | dialog | 40; 200 · 14/15 (the regulatory-researcher confirms against BE-031 at M4) |
| connect.disconnect.spotify.title / .body | reconnecting isn't available. (R2, RR-B3W1-10) Also says what stays (`backend/app/services/privacy/spotifyErasure.js:10`); compliance owns the provider-side wording, which covers Kokonada-side disconnects only (CMP-139). (R3, DEC-194 item 129; CA-B3W2-05) The disconnect also erases the skip fields recorded on Spotify sessions, so what stays must be true of that code. The wording is the owner's at M4. | Disconnect Spotify? / Kokonada stops playing music through Spotify and deletes the Spotify data it holds. Your moments in Kokonada, with their points and activity, stay. Connecting Spotify again isn't available in Kokonada right now. | dialog | 36; 280 · 19/20 |
| connect.spotify.unavailable / connect.youtube.unavailable | carried once from `mobile/KokonadaHealth/src/experience/connect/providers.ts:33,42` | Connecting Spotify isn't available in Kokonada right now. / Connecting YouTube isn't available in Kokonada yet. | row legal | 70 · 5/5 |
| connect.garmin.unconfigured / .consentOff | no provider blame (CMP-133) | Linking Garmin Connect isn't available in Kokonada right now. / Linked. Readings don't arrive while health data is off. | row legal | 70 · 5/5 |
| connect.health.off / .stale | the consent state. (R3) `.stale`'s framing: owner, M4 (OPS-593) | Health data is off. Turn it on to use this source. / Health data needs your OK again. | row legal | 70 · 5/5 |

**Removed (v2):** `connect.hc.denied` and `.blocked`, both replaced by `connect.hc.notGiven` (RA-107); `connect.offline` and `.needsConnection` (P1-N A); `connect.status.permissionNeeded` and `.notReceiving` (unused).

## 9. Components
- ListRow, Toggle, Button (ink, text) and IconButton (D).
- Dialog/Confirm (B).
- StatusMark, InlineNotice and ProgressText (E).
- TopBar, pushed (A).
- Heading, Text, Link and Icon (C).
- ReservedSlot (F) and AttributionSlot + MarkChip (G).
- ScreenFrame and Announcer. The LegalReader through `openLegalDoc`.
- No page component. Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P6/`.

## 10. Evidence
- **G8:**
  - G8-3: ListRow (leading slot; two lines; the action moving below at 1.29 → 1.3), Toggle (on, off, pressed, RTL, reduced), and Dialog at 2.0 with a 260-character body on `-N320` and `-LS`: actions pinned, body scrolling, the tap-through guard. (R2) Also a 330-character body, and the open guard.
  - G8-4: StatusMark.
  - G8-6: MarkChip on both faces; the Garmin placeholder.
- **G8d:** connect firstRun in `-D1`, `-L1` and `-D2`; integrations allLinked in Base; the strap Dialog `-D1`; integrations unreachable `-D1`.
- **G11e (lab):**
  - P6-01 connect.firstRun ★⊕, with QA-144's geometry and a step log
  - P6-02 integrations.allOff ★
  - P6-03 all linked ★
  - P6-04 hc.notInstalled and hc.needsUpdate
  - P6-05 hc → P5 handoff ★, plus the short-circuit disclosure
  - P6-06 hc.partial (only the missing types requested)
  - P6-07 hc.notGiven, with both actions
  - P6-09 hc.readFailed ★, plus revoked, noData, read off and (R3, RA-152) `health.stale` · Review
  - P6-10 strap.disclosure ★ at 2.0, on `-N320` and `-LS`, with CMP-078's logs: back → 0 chooser calls; Continue → exactly 1. (R3, RA-150) Also a double tap within 100 ms on Set up and on Pair, with P5 short-circuiting on `ready` → 0 chooser calls and 0 Health Connect sheets
  - P6-11 strap.noneFound
  - P6-12 strap cancelled, btOff, locationOff, permissionDenied
  - P6-13 receiving with Live on, and lost, including refused pushes, which show only after a push attempt (R3, AG4-B3-10)
  - P6-14 strap.consentOff
  - P6-15 garmin.unconfigured
  - P6-16 garmin.error
  - P6-17 garmin linked (placeholder tile), waiting, consentOff
  - P6-18 garmin.disconnectConfirm ★
  - P6-18b strap.disconnectConfirm
  - P6-19 spotify.disconnectConfirm ★
  - P6-20 spotify.disconnectFailed
  - P6-21 youtube.statusOnly, with a TalkBack dump (CMP-038)
  - P6-22 integrations unreachable ★, plus connect with P1's banner
  - P6-23 link notices: a confirmed attempt → 1 notice; a spoofed link → 0
  - P6-24 `-N320`
  - P6-25 `-W600`
  - P6-26 the connected hold before main
  - (R2, P5 §0.11) P6-27 integrations with an owed flag on the fake: every health row shows `connect.health.withdrawing`, with 0 reads, 0 mints and 0 `ct` in the log
  - (R2, RA-135) P6-28 a double tap within 100 ms on each Disconnect row: 0 DELETEs
  - (R3, AG4-B3-10, RA-146) P6-29 the strap connected with Live off ★: "Connected" and "Last signal {time}", never `strap.lost`, with 0 `/watch` requests in the log. In `connect` mode, the first phone reading resolves the gate after the hold, with 0 `/watch` requests. No phone reading past DEC-087's limit → `strap.lost`
  - The P6-08 ID is retired.
- **X-3 (`backend: local`). (R2, item 114) Seeded grants only before M4, with no Agree:**
  - the HC sheet on API 34 and 36 (grant, two denials into the throttle, dismiss, partial);
  - a revocation in Settings; (R2, RA-131) with a log of whether the PID changed;
  - `error=garmin_unconfigured`;
  - the spoofed `adb` link;
  - unreachable;
  - Spotify disconnect on a throwaway account with a seeded link.
- **G11P:**
  - two straps: only the chosen one connects and no LE scan starts;
  - (R3, build note 9; AG4-B3-12) Live off for 10 minutes with a strap paired → 0 `/watch/hr` requests, and Body shows the on-phone number;
  - (R3, AG4-B3-12) the screen off with Live on → 0 pushes after the background edge; on return the strap reconnects by address and pushes resume;
  - out of range → lost within DEC-087's limit;
  - an HC read with the switch off (HC's access record shows no read after the switch);
  - the Garmin round trip if keys exist;
  - revocation found on foreground.
  - No disconnect on the owner's account, except the owner's own Spotify disconnect in production as the very last step after all tests (DEC-194 item 59; CMP-023).

## 11. HALTs
From `docs/design-v2/pages/B3/gates.json`: CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139. (R2) H-B3-1 is closed by X1-B and leaves the list.
