# P9 · You and Vault (spec.md v2, round 2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Put a person's control over their data first: health data on or off, a copy of their data, the age-check consent and the account itself. Each is as easy to undo as it was to give, and each says plainly what goes and what stays.

Common rules: B1 charter §0 and `docs/design-v2/pages/B3/P5/spec.md` §0. "(v2)" marks a change since the 2026-11-24 draft. "(R2)" marks a round-2 change.

## 1. Forks
- P9-D A; P9-E A; P9-F a monogram, never a remote photo; P9-G device-local.
- **(v2) Living background:** ruled by DEC-194 item 54. It also responds to the state estimate, the explainer must say so, and that response works only for those who consented. One disclosure, so B3D-20's two variants are withdrawn and the draft's Q-04 is closed. (R2, item 108; CA-B3W1-09; RA-140) The disclosure is true only once BE-264 and BE-266 are green. No build carrying it reaches anyone but the owner before then.
- **(R2, items 84, 106 and 113) Age-consent withdrawal on P9: ruled A.** One row opens one confirm Dialog. The Dialog explains that the app can't be used without the age check, and deletes the account itself, in 2 taps, through the same deletion machine as Delete. (R2, RR-B3W1-16) The Dialog carries the same what-goes and what-stays text as the delete confirm, by construction (§6). Round 1's ש1 is closed.
- **(v2) P9-I (architect): Log out while a right runs** (RA-93). Recommendation: Log out cancels a running export (its bytes are dropped unread). It waits on a withdrawal or a deletion, showing `you.busy.reason`, up to the bound. (R2, RA-130; legal, the owner's) With an owed withdrawal pending (P5 §0.11), Log out first sends it, up to the bound. If the send fails, the flag stays on the phone (item 119). Recommended.
- **(v2) The "other rights" row** (REG-050; Art. 12(2); PPL s.14): a row that opens a mail to the privacy contact. It is R.

## 2. Layout at 360 dp (pushed: TopBar back + `you.title`; P1's strip at the bottom)

| Zone | Content |
|---|---|
| Identity | 24 · Avatar (P1's 36 disc, monogram) · 16 · name (`ui.body`, `text.primary`) / email (`ui.legal`, `text.secondary`, LTR-isolated); min 56. Pending: a blank disc and two static bars after 400 ms. Failed: `you.identity.error` + a text "Try again"; on a refocus that fails, the last good identity for this uid stays (RA-120). |
| Health data | 32 · section label · 8 · StatusMark + `you.health.status.*` (`ui.body`, `text.primary`) · 4 · `you.health.desc.*` (`ui.body`, `text.secondary`) · 16 · one Button secondary, the column's width: "Withdraw consent" (on), "Turn on" (off), "Review" (stale) or "Try again" (unknown) · when any HC permission is granted: 8 · the link row `you.manageAccess` (link-out; the per-app intent; CMP-072) · the section's notice |
| Your data (RightsActionGroup) | 32 · label · 8 · "Download your data" (`download` glyph, R label + R description) · (v2) "Other requests about your data" (`mail` glyph, R label + R description → mailto) · (v2) "Withdraw age-check consent" (`document` glyph, R label + R description) · "Delete account" (`erase` glyph, last; R4) · the group's notice |
| Settings | 32 · label · 8 · "Connections" (a summary from the lanes, never from `biometricProvider`, + chevron → `P6.integrations`; (R3, AG4-B3-13 A, AG4-B3-18) Garmin comes from C-P6-1's `garmin:{linked}`, and the strap from the local `koko.liveHr.<uid>.device` key and the last on-phone reading) · the Toggle row "Living background", with its disclosure under the label (DSN-051: beside the switch) |
| About | 32 · label · 8 · "About Kokonada" (chevron → P14) · Privacy policy (reader, P5 §0.8) |
| End | 32 · Button secondary "Log out" · 24 + the inset |

- **QA-153:** every rights control comes before the first preference, in reading and focus order.
- **QA-152:** withdrawing takes 2 taps ("Withdraw consent", then "Withdraw"), the same as granting ("Turn on", then "Agree").
- **≥ 600 dp:** the 560 column.

## 3. States

**Identity and health data**

| Area | States |
|---|---|
| Identity | pending · loaded · failed (the rights stay usable; they need the session, not `/me`) · unreachable (last good identity) |
| Health data | on (a current grant only; MB-050) · off · stale ({granted, stale} reads stale, never On; DEC-089) · unknown (`you.health.unknown` + Try again) · (R2, P5 §0.11; RR-B3W1-13) owed withdrawal: `you.withdrawing` replaces the status line, the button is hidden and the retry runs. It never reads On while the flag stands, whatever the server answers. (R3, AG4-B3-19, item 126) When `settleOwed()` gets `superseded`, the flag is cleared, a re-read shows `granted`, and the row reads On. |
| Turn on | → P5 (`enableEstimate`). Before M4, P5 shows preview_only (R2: renamed) and P9 stays Off. Nothing is recorded by P9 itself. |
| Review | → P5 (`renew`) |

**Withdraw (health consent)**
1. The confirm Dialog (P5 §0.4) says what is deleted (readings, baseline, nightly summaries; (R3) the learned-taste clause is the owner's at M4, OPS-590) and what stays (sessions and points without heart data, the music profile, and HC permissions). (v2, regulatory §0.1) `you.withdraw.confirm.noRegrant` is dropped: it never reaches a user (regulatory §0.15).
2. "Withdraw" closes the Dialog at once, behind the tap-through guard. The local feed stops at the confirm, before the POST (MB-049).
3. While withdrawing: `you.withdrawing` replaces the status line, the button is hidden, and the other rights rows show `you.busy.reason`.
4. Done: Off, plus the InlineNotice `you.withdraw.done` (Dismiss; held in memory for this uid, RA-120), plus Manage access. Focus goes to the notice.
5. Failed, lost or at the bound: re-read status. If withdrawn → done; otherwise `you.withdraw.failed` + Try again.
6. A partial server erasure still reads done (OD-8).

**Download**
1. The row's line becomes `you.export.preparing` after 400 ms. The adapter owns fetch-then-save under one session epoch (RA-93), the file is streamed (RA-116), and the payload never enters page state. (R2, RA-93) When the session that started the export ends, the adapter cancels natively, once, and settles `abandoned`. A late `saved` changes nothing.
2. The SAF save dialog (C-P9-2).
3. Outcomes:
   - saved: `you.export.saved`;
   - cancelled, or an orphan result after process death: silent; any created file is deleted (RA-118);
   - failed (reach, write, too large, or at the bound): an InlineNotice with its reason + Try again, and any partial file deleted. (R2, RA-141) For the export, the bound is P5 §0.7's inactivity bound, never a 30 s whole-call bound;
   - (v2) busy (the server's 429, one export at a time): `you.export.failed.busy`. The wait follows DEC-196 F-WAIT B: unclamped, with no number shown above 900 s;
   - abandoned (the epoch moved): nothing renders.

**Withdraw age-check consent (v2, items 84 and 106; (R2) item 113, ruled)**
1. The row opens the confirm Dialog `you.ageConsent.confirm.*` with the `erase` glyph on "Delete account". (R2, RA-135) The Dialog has P5 §0.4's open guard, so a double tap on the row deletes nothing.
2. Confirm → the deletion flow below, unchanged from step 2. Cancel or back → nothing.
3. Before M4, recording is off (item 69). The row and its copy stay true: the age-check consent exists in the session record, and withdrawing it still means deletion.

**Delete**
1. The confirm Dialog (`you.delete.confirm.*`; the `erase` glyph). (R2, RA-135) It has the open guard.
2. While deleting: the Dialog's content crossfades to `you.deleting`. It shows no buttons and back is ignored up to the bound.
3. Success: the session ends → P1 `ACCOUNT_DELETED` → the age route's notice. Every end clears the age pass (item 67). (R2, item 119) Deletion also removes the owed flag (C-P9-4).
4. (v2, RA-117) Answer lost or at the bound: re-read `/me` against `hasSession()`. A dead session is treated as deleted: the teardown runs (per-account keys, the attestation, the `koko-health-*` keys, Google sign-out with a time limit, CDM `disassociate()`) and the route goes to `ACCOUNT_DELETED`. Otherwise `you.delete.failed` + Try again (ink) + Cancel (text), and the session is kept.
5. Deletion is exclusive: no other right runs at the same time.

**Other areas**

| Area | States |
|---|---|
| Other requests | opens `mailto:` with exactly the bound privacy contact, nothing appended. `openURL` only, never `canOpenURL` (RA-121). A rejection shows `you.mail.none` + the address, selectable. |
| Log out | → P1 `LOGGED_OUT`, with no notice; clears the age pass (item 67); P9-I during a right. (R2, RA-130) With an owed withdrawal pending, Log out sends it first, showing `you.busy.reason`, up to the bound. The flag survives logout either way (item 119). |
| Living background | on (the stored default) or off; the Toggle renders from the synchronous per-uid read; a failed write (SecureStore false) stays in memory and retries at the next foreground; takes effect at once on P2 and P10 through X-2; unanswered = off at the field (RA-98) |
| Connections | a summary · none · unavailable |
| Unreachable | the network rights show `you.needsReach` (L9); Log out, Other requests and the reader still work |
| Focus and account | re-read on focus (QA-020); an account switch discards everything in flight (QA-019, RA-94) |

## 4. Motion, haptics and RTL
- **Motion:**
  - section state changes crossfade over `motion.respond` (150 ms reduced);
  - notices reflow and fade;
  - Dialogs fade;
  - the Toggle's thumb moves over `motion.press` (none reduced).
- **Haptics:** none. v1's commit haptic on withdraw (`mobile/KokonadaHealth/src/experience/profile/VaultConsentPanel.tsx:44`) and its warning haptic on delete (`mobile/KokonadaHealth/src/experience/profile/ProfileScreen.tsx:245`) are not carried over.
- **RTL:** rows, the back arrow, the chevrons and the Toggle mirror; the email is LTR-isolated; non-directional glyphs do not mirror.
- **Never:** a tint on any rights control (legal surface), a disabled look (R9), guilt or loss wording (REG-069), or notification settings (DEC-064).

## 5. Accessibility
- **Order:** back → title (header) → identity → "Health data" (header) → status and description → the action → Manage access (link) → "Your data" (header) → Download → Other requests → Withdraw age-check consent → Delete account → "Settings" (header) → Connections → Living background (switch; label, state, disclosure as hint) → "About" (header) → About Kokonada → Privacy policy (hint `legal.reader.hint`) → Log out.
- **Focus:** Dialogs focus their title. Done and failed notices take focus with one polite announcement. Deleting is announced politely, once.
- **Targets:** buttons 56; rows 72; the switch row 56; links 48.

## 6. Copy
**N keys.**

| Key | EN | HE | Budget · @2.0 |
|---|---|---|---|
| you.title | Your profile | הפרופיל שלך | 20 · 2/2 |
| you.identity.loading.a11y / .error | Loading your profile… / Your profile didn't load. | טוענים את הפרופיל שלך… / הפרופיל לא נטען. | 40 · 3/3 |
| you.retry | Try again | לנסות שוב | 12 · 1/1 |
| you.section.health / .yourData (N·G5: the group carries the other-rights row) / .settings / .about | Health data / Your data / Settings / About | מידע בריאותי / המידע שלך / הגדרות / אודות | 20 · 1/2 |
| you.health.turnOn (N·G5) / .review / .unknown | Turn on / Review / Couldn't check right now. | להפעיל / לעיון / הבדיקה לא הצליחה כרגע. | 12; 40 · 3/3 |
| you.manageAccess (N·G5; CMP-072) | Manage access in Health Connect | ניהול גישה ב־Health Connect | 36 · 2/3 |
| you.withdrawing (N·G5: never says "deleted" before the answer; (R2) also the owed-withdrawal state, P5 §0.11) | Turning off health data… | מפסיקים את השימוש במידע הבריאותי… | 40 · 3/3 |
| you.export.preparing / .saved | Preparing your file… / The file was saved. | מכינים את הקובץ… / הקובץ נשמר. | 32 · 2/2 |
| you.export.failed.network | The file couldn't be prepared. Try again when Kokonada can be reached. | לא ניתן היה להכין את הקובץ. אפשר לנסות שוב כשתהיה גישה ל־Kokonada. | 90 · 7/7 |
| you.export.failed.write / .tooLarge | The file couldn't be saved there. Try another place. / The file is too large to save on this phone. | לא ניתן היה לשמור את הקובץ שם. אפשר לנסות מקום אחר. / הקובץ גדול מדי לשמירה בטלפון הזה. | 70 · 5/6 |
| you.export.failed.busy (v2) | A file is already being prepared. Try again later. | כבר מכינים קובץ. אפשר לנסות שוב מאוחר יותר. | 60 · 4/5 |
| you.deleting | Deleting your account… | מוחקים את החשבון… | 32 · 2/2 |
| you.busy.reason / you.needsReach (v2, P1-N A) | Available when the current request finishes. / Available when Kokonada can be reached. | יהיה זמין כשהבקשה הנוכחית תסתיים. / יהיה זמין כשתהיה גישה ל־Kokonada. | 60 · 4/4 |
| you.mail.none (v2) | No mail app opened. The address is: | לא נפתחה אפליקציית דואר. הכתובת: | 48 · 3/3 |
| you.connections.label / .none / .unavailable | Connections / None connected / Status unavailable | חיבורים / אין חיבורים / הסטטוס לא זמין | 24 · 2/2 |
| you.connections.list (own list rule) | {names} | {names} | 60 · 4/4 |
| you.livingBackground.label | Living background | רקע חי | 24 · 2/2 |
| you.about.label / you.logout | About Kokonada / Log out | אודות Kokonada / התנתקות | 20 · 2/2 |

**R keys** (EN PROPOSALS; true of the code at the cutover head: BE-122, BE-123, DAN-050, DAN-133; the regulatory-researcher drafts EN and HE). (R2, RR-B3W1-17; RA-140; CA-B3W1-09) G12F re-checks each line against the head:
- `you.withdraw.done` needs BE-122 / C-P9-3;
- `you.health.desc.stale` needs BE-123 (item 45);
- the notes clause needs DAN-133 / BE-266;
- `you.health.desc.on`, `.desc.off` and `you.livingBackground.disclosure` need BE-264 and BE-266 green.

No build carrying these lines reaches anyone but the owner before then. (R2, items 117 and 122) Only what runs in v1 is described.

| Key | Intent | PROPOSAL | Role | Budget · @2.0 |
|---|---|---|---|---|
| you.health.status.on / .off / .stale | the consent state. (R3) `.stale`'s framing: owner, M4 (OPS-593) | On / Off / Needs your OK again | body | 28 · 2/2 |
| you.health.desc.on / .off / .stale | what each means, scoped to health data (regulatory §0.6). (R2, RR-B3W1-12) `.on` names the purposes P5-M1 names. (R2, RR-B3W1-7) `.off` lists what is used, with no classification claim. | Kokonada uses your health readings to build your personal baseline, estimate your state, choose music and show your readings back. / Kokonada reads no health data and doesn't estimate your state. Music follows the points you place and the activity you pick. / The terms for health data changed, so Kokonada stopped using your readings until you agree again. | body | 140 · 8/9; 130 · 8/8; 140 · 8/9 |
| you.withdraw.label | one button (DEC-073) | Withdraw consent | cta | 24 · 2/2 |
| you.withdraw.confirm.title / .body / .action | REG-039: what goes and what stays, true of the code (regulatory §0.1). (R3) Not settled here: the learned-taste clause (CA-B3W2-06 against RR-B3R2-5; owner, M4, OPS-590) and the notes clause (owner, M4, OPS-598) | Withdraw consent? / Kokonada stops using your health data and deletes your readings, your baseline and what it learned about your taste. Your sessions and points stay, without heart data. Health Connect permissions stay until you change them there. / Withdraw | dialog | 32 · 3/3; 280 · 19/20; 16 |
| you.withdraw.done | OD-8's sentence | Health data is off. Your readings are being deleted, and anything left is completed by a daily job. Health Connect permissions still stand. | notice | 200 · 15/16 |
| you.withdraw.failed | true if the answer was lost | Kokonada couldn't confirm the withdrawal. Try again when Kokonada can be reached. | notice | 110 · 8/9 |
| you.export.label / .desc | Arts 15 and 20; what the file holds, without overclaiming (regulatory §0.7) | Download your data / A file with your account, sessions, readings and what Kokonada inferred from them. Keep it somewhere private. | row | 28 · 2/2; 130 · 8/9 |
| you.rights.label / .desc (v2) | REG-050: correction, objection, complaint; privacy@kokonada.com (item 22). (R3) `.desc`'s wording: owner, M4 (OPS-599) | Other requests about your data / To correct your data, object to a use of it, or complain, write to ⟦privacy contact⟧. | row | 36 · 3/3; 120 · 8/8 |
| you.ageConsent.label / .desc (v2, items 84, 106) | the age-check consent can be withdrawn; plain | Withdraw age-check consent / Kokonada can't be used without it. | row | 32 · 3/3; 60 · 4/4 |
| you.ageConsent.confirm.title / .lead / .action (R2, item 113; RR-B3W1-16: `.body` becomes `.lead`) | the app can't be used without it, and withdrawing deletes the account; no threshold. **The Dialog body is `.lead`, then a paragraph gap, then `you.delete.confirm.body` rendered verbatim** (one key, so the two confirms can never differ) | Withdraw age-check consent? / Kokonada can't be used without the age check, so withdrawing it deletes your account. / Delete account | dialog | 40 · 3/4; lead 100 · 7/8, the whole body ≤ 340 · 23/25; 20 · 2/2 |
| you.delete.label / .desc | the right, without overclaiming (regulatory §0.2). (R2, RR-B3W1-14) `.desc` names what is deleted, and that some logs stay. (R3) Its wording against the confirm: owner, M4 (OPS-599) | Delete account / Deletes your account, sessions, readings and connections. Some logs stay, as the privacy policy says. | row | 24 · 2/2; 110 · 7/8 |
| you.delete.confirm.title / .body / .action | what is deleted; no three-year line; logs as the policy states. (R2, item 123; RR-B3W1-15) No duration is given. Also shown inside the age-consent Dialog. | Delete your account? / Your account, sessions, readings and connections are deleted, and you're signed out. Server logs and messages to the privacy address are kept as the privacy policy says. / Delete account | dialog | 32; 240 · 16/18; 20 · 2/2 |
| you.delete.failed | true if the answer was lost | Kokonada couldn't confirm the deletion. Try again when Kokonada can be reached. | dialog | 110 · 8/9 |
| you.livingBackground.disclosure (v2, item 54; DSN-051) | what it does on screen; that it also follows the estimate, only with consent; Off changes nothing else | The moving background takes its colours from your points. If you allowed health data, it also responds to Kokonada's estimate of your state. Turning it off changes nothing else. | row legal | 180 · 11/12 |

**Removed (v2):** `you.withdraw.confirm.noRegrant`; `you.livingBackground.disclosure.placementOnly` and `.withReadings`; `you.offline.reason`. (R2) `you.ageConsent.confirm.body`, replaced by `.lead` plus `you.delete.confirm.body`.

**Bound:** `PRIVACY_POLICY_LABEL` (and its twin); `legal.privacyContact`.

## 7. Components
- RightsActionGroup (F).
- Toggle, ListRow, Button and IconButton (D).
- Dialog/Confirm (B).
- Avatar and TopBar (A).
- StatusMark, InlineNotice, ProgressText and Skeleton (E). (R3, AG4-B3-18, build note 21) The SHARED BASE gains `mobile/KokonadaHealth/src/app/ports/integrations.ts`, `mobile/KokonadaHealth/src/app/adapters/integrationsAdapter.ts` and `Skeleton`.
- Link, ReservedSlot, Heading, Text, Icon, ScreenFrame and Announcer. The LegalReader through `openLegalDoc`.
- No page component. Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P9/`.

## 8. Evidence
- **G8:**
  - G8-5: RightsActionGroup (idle, busy, reason shown, both faces, 2.0, four rows);
  - G8-3: Toggle, and the Dialog at 2.0 (P5 §0.4). (R2) Also the age-consent Dialog at a 340-character body, and the open guard.
- **G8d:** consentOn in Base; the withdraw confirm `-D1`; withdrawn `-L1`; the tallest state `-D2`.
- **G11e (lab):**
  - P9-01 consentOn ★⊕
  - P9-02 consentOff ★
  - P9-03 stale and unknown
  - P9-04 withdraw.confirm ★, at 2.0 on `-N320` and `-LS`
  - P9-05 withdrawing
  - P9-06 withdrawn.whatStays ★
  - P9-07 withdraw.failed
  - P9-08 export.preparing
  - P9-09 export.saved
  - P9-10 export failed (reach, write, busy)
  - P9-11 delete.confirm ★ at 2.0 on `-N320`
  - P9-12 deleting
  - P9-13 delete.failed
  - P9-14 livingBackground off ★
  - P9-15 identity failed ★, plus pending and unreachable
  - P9-16 `-N320`
  - P9-17 `-W600`
  - P9-18 QA-153's TalkBack order and QA-152's tap log
  - P9-19 ageConsent.confirm ★ (v2). (R2) At 2.0 on `-N320` and `-LS`, with the body's second paragraph byte-equal to P9-11's body.
  - P9-20 other requests: mail opens on an emulator with a mail client; the address shown on one without (v2)
  - P9-21 the reader opened from P9, with the strip (v2)
  - (R2, P5 §0.11; RR-B3W1-13) P9-22 an owed flag on the fake while the server answers "granted": `you.withdrawing`, never On
  - (R2, RA-135) P9-23 a double tap within 100 ms on the Delete row and on the age-consent row, at 2.0 on `-N320` and `-LS`: no deleting state
  - (R3, AG4-B3-19) P9-24 an owed flag on the fake, then `settleOwed()` → `superseded`: the flag is cleared, a re-read shows `granted`, and the row reads On
- **X-3 (`backend: local`, throwaway accounts with seeded grants; DEC-192 ruling 10; (R2, item 114) no Agree before M4):**
  - the real SAF save on API 34 and 36, including the orphan case under "Don't keep activities";
  - a withdrawal delayed past the bound;
  - a deletion whose answer is dropped after commit → `ACCOUNT_DELETED`;
  - the age-consent deletion;
  - the two-account export run (R2, RA-93: on a throttled network, with no DocumentsUI line after the switch and no file left);
  - (R2, RA-130) logout with a seeded owed flag: the withdrawal is sent before the logout request.
- **G11P:**
  - the save on the phone, only after RA-116's measured run;
  - Off across P2 and P10;
  - snapshots of `/api/consent/status` and `/api/auth/me` before and after.
  - Never Withdraw, Withdraw age-check consent or Delete on the owner's account.

## 9. HALTs
From `docs/design-v2/pages/B3/gates.json`: CMP-023, CMP-026 (R2, CA-B3W1-11: P9 shows the privacy-policy row), CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2. (R2) H-B3-1 is closed by X1-B and leaves the list.
