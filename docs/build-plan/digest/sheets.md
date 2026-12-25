# Sheets and dialogs: every key of `SH` in `prototype.html`

Digest of the `SH={...}` table (plus `SH.emchg=` and the later `Object.assign(SH,{...})` additions). One section per sheet, in order of definition. Counts: **56 sheets**.

A sheet is opened by `S.sheet='<key>'` (UI: the action `sheet:<key>`, or an action that sets it) and drawn by `render()` over the current screen inside a `.sheetwrap` with a scrim. `render()` centres the dialog-style ones (`logout`, `withdraw`, `del`, `expired`, `spotoff`, `agewd`, `photodeny`, `gdisc`, `hcdisc`, `mdelc`, `pmoment`, `lrnreset`); the scrim closes the sheet (`close`) except for `os`, `expired`, `remotewd`, `termschg` and while a deletion is busy. `go()` always clears the open sheet.

Section layout, the meaning of `{}`, `—`, `Fires`, `Navigates to`, `Opens sheets`, "Via helper" and "Via constant" is the same as in `screens.md` (read its header). Shared helper and constant texts used by several screens and sheets are in the last part of `screens.md`. `Opened by` lists who sets or fires this sheet (UI action `sheet:<key>` or an action that sets `S.sheet`).

## Index

| Key | Line | Purpose |
|---|---|---|
| `SH.context` | L635 | Context sheet on `session`: activity chips, optional free text ("במילים שלך") that stays on the phone. |
| `SH.upnext` | L639 | Up-next queue sheet on `playing`; tap a track to open it in Spotify. |
| `SH.moment` | L642 | Moment detail sheet (from `archive`): new set from this moment, share, delete. |
| `SH.pmoment` | L645 | Dialog for a moment saved only on the phone (pending upload): cancel or delete. |
| `SH.pwchg` | L646 | Change-password sheet (current + new password, error variants). |
| `SH.mdelc` | L653 | Dialog: confirm deleting a moment (busy, failed and offline variants). |
| `SH.spotify` | L654 | Spotify connect sheet with waiting, no-answer, denied and "not listed" variants. |
| `SH.os` | L655 | Illustration of the Android Health Connect permission dialog (not our design). |
| `SH.logout` | L656 | Dialog: log out confirmation (built by `LOGOUT()`). |
| `SH.withdraw` | L657 | Dialog: withdraw health-data consent (2 steps; offline and "phone signed in < 24 h" variants). |
| `SH.del` | L658 | Dialog: delete the account permanently (busy, failed, offline variants). |
| `SH.pick` | L659 | Mood-picker sheet: choose up to three points without touching the plate. |
| `SH.share` | L664 | Share-a-moment sheet: card preview, optional word and date toggles, save/share. |
| `SH.spotoff` | L673 | Dialog: disconnect Spotify. |
| `SH.polchg` | L674 | Notice: the privacy policy changed (shown once). |
| `SH.photodeny` | L675 | Dialog: no permission to save images; share without saving or open phone settings. |
| `SH.exp` | L676 | Export-all-data sheet (states: idle, busy, ready, fail). |
| `SH.garmin` | L680 | Garmin Connect link sheet (linking, waiting, expired, denied, offline, unavailable variants). |
| `SH.hcdisc` | L684 | Dialog: disconnect Health Connect. |
| `SH.gdisc` | L685 | Dialog: disconnect Garmin Connect. |
| `SH.agewd` | L686 | Dialog: withdrawing age consent deletes the account (variants for < 24 h phone and offline). |
| `SH.expired` | L687 | Dialog: session expired, sign in again. |
| `SH.glinkacct` | L892 | Sheet: add Google sign-in to an email account. |
| `SH.gunlink` | L893 | Dialog: unlink Google sign-in. |
| `SH.bio` | L894 | Illustration of the Android biometric prompt for sensitive actions (export, delete, app lock). |
| `SH.support` | L895 | Support sheet: write by email, report abuse, data request, lost phone. |
| `SH.rights` | L896 | "Request about your data" sheet: copy, correct, delete, complaint authorities. |
| `SH.nopremium` | L897 | Sheet: Spotify Premium required. |
| `SH.spnotlisted` | L898 | Sheet: this Spotify account is not on the tester list yet. |
| `SH.spreconn` | L899 | Dialog: reconnect Spotify within the 5-day post-disconnect window. |
| `SH.trackfull` | L943 | Sheet with the full, untruncated track title and artist, the full Spotify logo and an OPEN SPOTIFY button. |
| `SH.notme` | L944 | Sheet: "sign-in you did not recognise?" (email account) - sign out everywhere and reset password. |
| `SH.blepick` | L945 | Illustration of the Android device picker for the heart-rate strap. |
| `SH.termschg` | L946 | Sheet: terms updated; accept or decline. |
| `SH.aireport` | L947 | Sheet: report the explanation sentence shown on `receipt` (reasons: offensive / not true / other) and send. |
| `SH.agepk` | L948 | Birth month / birth year picker sheet for the age gate. |
| `SH.expauth` | L1011 | Sheet: re-authenticate (password, Google or screen lock) before an export. |
| `SH.remotewd` | L1011 | Notice: health consent was withdrawn on the website or another phone. |
| `SH.ntfask` | L1045 | Sheet: explain why notifications are needed before the system permission. |
| `SH.ntfsys` | L1046 | Illustration of the Android notification-permission dialog. |
| `SH.bgintro` | L1047 | Sheet: offer heart-rate offers while the screen is off (foreground-service notification). |
| `SH.lang` | L1048 | Language picker (system, Hebrew, English). |
| `SH.notme2` | L1117 | Sheet: "someone else signed into the account?" (reset or Google security). |
| `SH.lost` | L1118 | Sheet: phone lost or stolen. |
| `SH.nomail` | L1119 | Sheet: no mail app; copy the support address and details. |
| `SH.bleloc` | L1120 | Sheet: strap search needs location permission on this Android version. |
| `SH.teenhi` | L1160 | Sheet: notes for ages up to 18. |
| `SH.teenchg` | L1161 | Sheet: bring 90 days of history from Health Connect (confirm). |
| `SH.adult` | L1162 | Sheet: shown after turning 18, settings stay as they were. |
| `SH.teenoff` | L1198 | Dialog: turn off the 90-days-back option and delete what was imported. |
| `SH.stepup` | L1199 | Sheet: email-code step-up for sensitive actions from a new phone. |
| `SH.wdheldel` | L1223 | Dialog: delete health data now instead of waiting for the retention date. |
| `SH.genres` | L1281 | Genres sheet: up to 3 "more of" and 3 "none of" styles (applies from the next set). |
| `SH.setplan` | L1287 | Plan-the-next-set sheet: length, direction, genres, learning on/off. |
| `SH.lrnreset` | L1293 | Dialog: reset everything Kokonada learned. |
| `SH.emchg` | L1340 | Change-email sheet (code sent to the new address). |

## `SH.context`

**Purpose:** Context sheet on `session`: activity chips, optional free text ("במילים שלך") that stays on the phone.

- Defined: `prototype.html` L635
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `act`, `consentGiven`, `note`
- Fires (UI action keys, `A` key `:` arg): `close`, `act:{a}`, `consent:session`
- Navigates to: `consent`
- Constants with text: `ACTS`
- Opened by: `V.session (UI sheet:context)`

**Strings** (10 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| הקשר | Context |
| · לא חובה | · optional |
| מה עושים עכשיו? נגיעה נוספת מבטלת. | What are you doing now? Tap again to clear. |
| סגירה | Close |
| למשל: אחרי יום ארוך | e.g. after a long day |
| במילים שלך | In your words |
| נשמר רק בטלפון הזה, מוצפן, 30 יום. לא עולה לשרת ולא משנה את המוזיקה. | Kept only on this phone, encrypted, for 30 days. Never uploaded, and never changes the music. |
| כתיבה במילים שלך נפתחת אחרי ההסכמה לנתוני בריאות, כי מילים יכולות לספר על הבריאות. | Writing in your own words opens after health data consent, because words can say something about your health. |
| לקריאה ולאישור | Read and agree |
| סיום | Done |

Via constant `ACTS` (L330):

| Hebrew | English |
|---|---|
| מנוחה | Resting |
| הליכה | Walking |
| ריצה | Running |
| אימון | Workout |
| בדרך | On the go |


## `SH.upnext`

**Purpose:** Up-next queue sheet on `playing`; tap a track to open it in Spotify.

- Defined: `prototype.html` L639
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `ti`
- Fires (UI action keys, `A` key `:` arg): `close`, `noop:open`
- Helpers used (transitively): `SPL` (shared strings)
- Opened by: `V.playing (UI sheet:upnext)`

**Strings** (3 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| הבא בתור | Up next |
| התור נבנה מחדש בכל כוונון. נגיעה בשיר פותחת אותו ב־Spotify. | The queue is rebuilt on every tuning. Tap a track to open it in Spotify. |
| סגירה | Close |


## `SH.moment`

**Purpose:** Moment detail sheet (from `archive`): new set from this moment, share, delete.

- Defined: `prototype.html` L642
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `lang` = `en`
- Other state read while rendering (truthiness / values): `moment`, `mgone`, `tzAway`, `momOld`, `fitAns`, `noLearn`, `fitSkip`, `myMoms`, `cur`, `why`, `afterDone`, `afterTaps`, `ti`
- Fires (UI action keys, `A` key `:` arg): `retune:{a.id}`, `shareopen`, `close`, `mdel:{a.id}`, `noop:sptrack`, `fit:{k}`, `fitedit`, `mwhy:{a.id}`
- Navigates to: `session` (via action `retune`), `receipt` (via action `mwhy`)
- Opens sheets: `share` (via action `shareopen`), `mdelc` (via action `mdel`)
- Helpers used (transitively): `GONE`, `miniPeb`, `MOMX`, `LMID`, `CUR`, `FITC`, `FITSAVED`, `MOMAFTER`, `MOMREC`, `tr`
- Constants with text: `ARCH` (shared), `FITN`, `WHY` (shared)
- Opened by: `A.moment`, `SH.mdelc (UI sheet:moment)`, `SH.share (UI sheet:moment)`

**Strings** (7 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| · שעון הבית ({}) | — |
| ירושלים | — |
| אי אפשר ליצור סט מרגע בלי נקודות | You can't make a set from a moment without points |
| סט חדש מהרגע הזה | New set from this moment |
| שיתוף הרגע | Share the moment |
| סגירה | Close |
| מחיקת הרגע | Delete the moment |

Via helper `GONE()` (L430):

| Hebrew | English |
|---|---|
| הרגע הזה נמחק. | — |
| הרגע הזה כבר לא זמין. | This moment is no longer available. |
| ייתכן שנמחק מהאתר או מטלפון קודם. | It may have been deleted from the website or a previous phone. |
| סגירה | Close |

Via helper `MOMX()` (L1109):

| Hebrew | English |
|---|---|
| הסט של {} התאים לרגע? | e.g. «הסט של 21:40 התאים לרגע?» → Did the 21:40 set fit the moment? |
| המילים, הדופק ורשימת השירים של הרגע הזה נמחקו אחרי 30 יום. הנקודות והשעה נשארו. | The words, heart rate and track list of this moment were deleted after 30 days. The points and the time remain. |
| במילים שלך · שמור רק בטלפון הזה | In your words · kept only on this phone |
| נמחק בעוד {} ימים | Deleted in {} days |
| לוגו Spotify המלא | Full Spotify logo |
| מה התנגן | What played |
| {} · פתיחה ב־Spotify | — |
| נשמר עד 30 יום | Kept up to 30 days |

Via helper `FITC()` (L1400):

| Hebrew | English |
|---|---|
| כן | Yes |
| חלקית | Partly |
| לא | No |

Via helper `FITSAVED()` (L1269):

| Hebrew | English |
|---|---|
| התאים לרגע? {}{} | — |
| לשנות | Change |

Via helper `MOMAFTER()` (L1271):

| Hebrew | English |
|---|---|
| הנקודות שסימנת ברגע הזה | The points you marked in this moment |
| בתחילת הסט | At the start of the set |
| בסוף הסט | At the end of the set |

Via helper `MOMREC()` (L1384):

| Hebrew | English |
|---|---|
| התאים לרגע? {}{} | — |
| מה השתנה בדרך | What changed along the way |
| למה המוזיקה הזו | Why this music |

Via constant `FITN` (L1260):

| Hebrew | English |
|---|---|
| כן | Yes |
| חלקית | Partly |
| לא | No |


## `SH.pmoment`

**Purpose:** Dialog for a moment saved only on the phone (pending upload): cancel or delete.

- Defined: `prototype.html` L645
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `pmdel`
- Helpers used (transitively): `CQ`
- Opened by: `A.pmom`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| הרגע הזה עוד לא עלה לחשבון. | This moment has not uploaded yet. |
| הוא שמור רק בטלפון ויעלה כשהחיבור יחזור. אפשר לשתף ולכוונן ממנו אחרי שיעלה. אם מוחקים אותו עכשיו, הוא לא יעלה בכלל. אי אפשר לשחזר אותו. | It is saved only on the phone and uploads when the connection is back. You can share and retune from it after it uploads. If you delete it now, it will never upload. It can't be restored. |
| ביטול | Cancel |
| למחוק | Delete |


## `SH.pwchg`

**Purpose:** Change-password sheet (current + new password, error variants).

- Defined: `prototype.html` L646
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `pcErr`, `pcCurShow`, `pcCur`, `ePwShow`, `pcNew`, `pcBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `pcshow`, `pwgo`, `pwforgot`, `epwshow`
- Navigates to: `email` (via action `pwforgot`)
- Opens sheets: `stepup` (via action `pwgo→SUGATE`)
- Helpers used (transitively): `EYE`
- Opened by: `A.sucheck`, `V.you (UI sheet:pwchg)`

**Strings** (16 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| החלפת סיסמה | Change password |
| סיסמה נוכחית | Current password |
| סיסמה חדשה | New password |
| לפחות 10 תווים. אחרי ההחלפה כל טלפון אחר והאתר יצאו מהחשבון, ונשלח מייל שמודיע על ההחלפה. | At least 10 characters. After the change, every other phone and the website are signed out, and we email you about the change. |
| סגירה | Close |
| הסיסמה הנוכחית לא נכונה. | The current password is wrong. |
| הסיסמה החדשה קצרה מדי. צריך לפחות 10 תווים. | The new password is too short. It needs at least 10 characters. |
| הסיסמה החדשה נפוצה מדי או מכילה את המייל. כדאי לבחור אחרת. | The new password is too common or contains your email. Choose another. |
| אין חיבור לאינטרנט. הסיסמה לא הוחלפה. | No internet connection. The password was not changed. |
| הסתרת הסיסמה הנוכחית | — |
| הצגת הסיסמה הנוכחית | Show current password |
| הסתרת הסיסמה החדשה | — |
| הצגת הסיסמה החדשה | Show new password |
| מחליפים… | Changing… |
| להחליף סיסמה | Change password |
| שכחתי את הסיסמה הנוכחית | I forgot the current password |


## `SH.mdelc`

**Purpose:** Dialog: confirm deleting a moment (busy, failed and offline variants).

- Defined: `prototype.html` L653
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `mdForget` = `false`
- Other state read while rendering (truthiness / values): `moment`, `mdelErr`, `set`, `setFrom`, `offline`, `mdelBusy`, `mdKeepOpen`
- Fires (UI action keys, `A` key `:` arg): `sheet:moment`, `mdelgo`, `mdforget`, `mdkeep`
- Opens sheets: `moment`
- Helpers used (transitively): `MDSW`, `SWR`, `MDKEEPL`
- Constants with text: `ARCH` (shared), `MDDEL`, `MDKEEP`
- Opened by: `A.mdel`

**Strings** (11 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| המחיקה לא הושלמה. | — |
| למחוק את הרגע הזה? | Delete this moment? |
| הרגע לא נמחק, והוא עדיין בארכיון. אפשר לנסות שוב עכשיו או אחר כך. | — |
| יימחקו מהחשבון ומהמכשיר | Deleted from the account and the device |
| אי אפשר לשחזר את הרגע. | It can't be restored. |
| הסט שמתנגן עכשיו ייעצר. | The set playing now will stop. |
| אין חיבור כרגע: הרגע יימחק מהמכשיר מיד, והמחיקה תישלח לשרת כשהחיבור יחזור. אם האפליקציה תימחק לפני כן, הרגע יישאר בחשבון. | You're offline: the moment is deleted from the device now, and the deletion is sent to the server when the connection returns. If the app is deleted before then, the moment stays in the account. |
| ביטול | Cancel |
| מוחקים… | — |
| לנסות שוב | Try again |
| למחוק | Delete |

Via helper `MDSW()` (L1401):

| Hebrew | English |
|---|---|
| גם לשכוח מה ש־Kokonada למדה מהרגע הזה | Also forget what Kokonada learned from this moment |

Via helper `MDKEEPL()` (L1402):

| Hebrew | English |
|---|---|
| חלק מהנתונים נשמרים לפי זמני השמירה. | Some data stays for its retention time. |
| פחות פרטים | Fewer details |
| פרטים | Details |

Via constant `MDDEL` (L1251):

| Hebrew | English |
|---|---|
| הנקודות שסימנת | The points you marked |
| הכותרת וההערה | The title and note |
| הפעילות | The activity |
| מילת מצב הגוף | The body-state word |
| הסט שהתנגן | The set that played |
| קריאת הדופק שנשמרה עם הרגע | The heart-rate reading saved with the moment |
| המילים שכתבת (בטלפון הזה) | The words you wrote (on this phone) |
| הנקודה של סוף הסט | The end-of-set point |
| התשובה והסיבות | The answer and reasons |
| מה שהשתנה בדרך | What changed along the way |

Via constant `MDKEEP` (L1251):

| Hebrew | English |
|---|---|
| קריאות גוף כלליות מאותן שעות (עד 90 יום) | General body readings from those hours (up to 90 days) |
| רשומות השירים שהתנגנו (עד 30 יום) | Records of the tracks that played (up to 30 days) |
| מה ש־Kokonada למדה מכמה רגעים יחד | What Kokonada learned from several moments together |


## `SH.spotify`

**Purpose:** Spotify connect sheet with waiting, no-answer, denied and "not listed" variants.

- Defined: `prototype.html` L654
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `scr` = `music` | `you`
- Other state read while rendering (truthiness / values): `spDenied`, `spNoAns`, `offline`, `spWait`
- Fires (UI action keys, `A` key `:` arg): `spnomusic`, `spotify`, `close`, `spgo`, `spcancel`
- Opens sheets: `spotify` (via action `spotify`), `spreconn` (via action `spotify`), `spnotlisted` (via action `spotify`)
- Opened by: `A.spotify`

**Strings** (15 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| החיבור ל־Spotify לא הושלם. | — |
| לא התקבלה תשובה תוך 30 שניות. אם כבר אישרת ב־Spotify, אפשר לנסות שוב. אפשר גם לסגור ולנסות אחר כך. | — |
| לא התקבלה תשובה תוך 30 שניות. אם כבר אישרת ב־Spotify, אפשר לנסות שוב. אפשר גם להמשיך בינתיים בלי מוזיקה. | — |
| לא קיבלנו אישור מ־Spotify. אפשר לנסות שוב מתי שרוצים. | — |
| לא קיבלנו אישור מ־Spotify. אפשר לנסות שוב, או להמשיך בלי מוזיקה ולשמור את הרגעים בארכיון. | — |
| סגירה | Close |
| בלי מוזיקה | Without music |
| לנסות שוב | Try again |
| {}{}Spotify תיפתח, מאשרים שם, וחוזרים לכאן לבד. Kokonada יוצרת ב־Spotify שלך רשימה פרטית אחת בשם Kokonada Session, ומחליפה בה את השירים בכל כוונון. בניתוק ננסה להסיר אותה. Spotify יכולה להראות לעוקבים מה מתנגן; אפשר לכבות את זה ב־Spotify, בהאזנה פרטית. | — |
| אין חיבור כרגע | — |
| עוברים ל־Spotify | Going to Spotify |
| צריך חיבור לאינטרנט כדי לחבר את Spotify. אפשר להמשיך בינתיים ולשמור רגעים בלי מוזיקה. | — |
| מחכים לאישור ב־Spotify… | Waiting for approval in Spotify… |
| להמשיך ל־Spotify | Continue to Spotify |
| ביטול | Cancel |


## `SH.os`

**Purpose:** Illustration of the Android Health Connect permission dialog (not our design).

- Defined: `prototype.html` L655
- Presentation: bottom sheet; scrim does NOT close it
- Other state read while rendering (truthiness / values): `light`, `minor`, `tHist`
- Fires (UI action keys, `A` key `:` arg): `osAllow`, `osDeny`
- Navigates to: `{S.consentFrom}` (via action `osAllow`, `osDeny`)
- Opened by: `A.hclink`, `A.consentYes`, `A.hcagain`

**Strings** (6 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| המחשה של גיליון המערכת של Android, לא עיצוב שלנו | An illustration of the Android system sheet, not our design |
| לאפשר ל־Kokonada לגשת לנתונים מ־Health Connect? | Allow Kokonada to access data from Health Connect? |
| דופק · תנודתיות הדופק · דופק במנוחה{} | e.g. «דופק · תנודתיות הדופק · דופק במנוחה · היסטוריה של 90 ימים» → Heart rate · heart-rate variability · resting heart rate · 90 days of history |
| · היסטוריה של 90 ימים | — |
| אישור | Confirm |
| לא עכשיו | Not now |


## `SH.logout`

**Purpose:** Dialog: log out confirmation (built by `LOGOUT()`).

- Defined: `prototype.html` L656
- Presentation: built by a helper (see source) (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `pending` = `1`
- Other state read while rendering (truthiness / values): `wdPend`, `mq`, `airQ`, `offline`
- Fires (UI action keys, `A` key `:` arg): `export`, `close`, `logout`
- Navigates to: `age` (via action `logout`)
- Opens sheets: `exp` (via action `export`), `expauth` (via action `export`), `bio` (via action `export`), `stepup` (via action `export→SUGATE`)
- Helpers used (transitively): `LOGOUT`, `CQ`
- Opened by: `V.you (UI sheet:logout)`

**Strings** (0 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

_none (text comes from helpers/constants)_

Via helper `LOGOUT()` (L931):

| Hebrew | English |
|---|---|
| {}: יציאה עכשיו תמחק {} מהטלפון, {} לחשבון. | — |
| רגע אחד שעוד לא עלה | — |
| {} רגעים שעוד לא עלו | — |
| אותו | — |
| אותם | — |
| והוא לא יעלה | — |
| והם לא יעלו | — |
| ביטול ההסכמה: יישלח לבד כשהחיבור יחזור, גם בלי להיכנס שוב. עד אז הטלפון לא קורא ממקורות הגוף, אבל נתונים מ־Garmin Connect ממשיכים להגיע לשרת עד שהביטול יגיע. | — |
| מחיקת רגע: תישלח לבד כשהחיבור יחזור. אם האפליקציה תימחק לפני כן, הרגע יישאר בחשבון. | Moment deletion: it will be sent on its own when the connection is back. If the app is deleted before then, the moment stays in the account. |
| דיווח על משפט: יישלח לבד כשהחיבור יחזור. | Sentence report: it will be sent on its own when the connection is back. |
| לצאת מהחשבון? | Sign out? |
| המוזיקה תיעצר, והנתונים בטלפון יימחקו. הרגעים שכבר עלו נשארים בחשבון. המילים שכתבת ביומן שמורות רק בטלפון הזה, ולכן גם הן יימחקו. אי אפשר לשחזר אותן. | The music stops, and the data on this phone is erased. Moments already uploaded stay in your account. The words you wrote in the journal are kept only on this phone, so they are erased too. They can't be restored. |
| {}לשמור קודם עותק של הנתונים | — |
| ביטול | Cancel |
| יציאה | Sign out |
| יש דברים שעוד לא נשלחו. | Some things have not been sent yet. |
| עד שהבקשות יישלחו, הטלפון שומר רק הרשאה אחת שמאפשרת לשלוח אותן, ושום דבר אחר. אפשר לבקש מחיקה גם באתר: [כתובת דף המחיקה]. | Until the requests are sent, the phone keeps only one permission that lets it send them, and nothing else. You can also ask for deletion on the website: [deletion page address]. |
| להישאר | Stay |
| לצאת בכל זאת | — |


## `SH.withdraw`

**Purpose:** Dialog: withdraw health-data consent (2 steps; offline and "phone signed in < 24 h" variants).

- Defined: `prototype.html` L657
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `offline`, `newPhone`
- Fires (UI action keys, `A` key `:` arg): `close`, `wdnext`
- Helpers used (transitively): `WDX`, `CQ`
- Opened by: `V.vault (UI sheet:withdraw)`

**Strings** (7 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לבטל את ההסכמה לנתוני בריאות? | Withdraw health data consent? |
| אין חיבור כרגע. הקריאות ממקורות הגוף ייעצרו עכשיו במכשיר. הביטול יישלח ברקע כשהחיבור יחזור, גם אם האפליקציה סגורה. זה עלול להתעכב כשהטלפון חוסך סוללה, ופתיחת האפליקציה עם חיבור שולחת אותו מיד. כשהביטול יגיע לשרת, נתוני הגוף יימחקו. אי אפשר לשחזר אותם. אם האפליקציה תימחק לפני כן, הביטול לא יישלח. | No connection right now. Reading from your body-data sources stops on the device now. The withdrawal is sent in the background when the connection returns, even if the app is closed. It may be delayed while the phone saves battery; opening the app with a connection sends it at once. When the withdrawal reaches the server, your body data is deleted. They can't be restored. If the app is deleted before then, the withdrawal is not sent. |
| ההסכמה תבוטל עכשיו, והקריאה תיעצר מיד. כי הטלפון הזה נכנס לחשבון לפני פחות מיממה, הנתונים יימחקו ב־[יום ושעה] ולא עכשיו, ונשלח על זה מייל לכתובת של החשבון. אי אפשר לשחזר אותם אחרי המחיקה. אפשר לתת את ההסכמה מחדש בכל רגע מהמסך הזה. | Consent is withdrawn now, and reading stops at once. Because this phone signed in less than a day ago, the data will be deleted on [day and time], not now, and an email about it goes to the account address. They can't be restored after the deletion. You can give consent again at any time from this screen. |
| אפשר לתת הסכמה מחדש בכל רגע, והקריאה תתחיל מההתחלה. | You can give consent again at any time; reading then starts from scratch. |
| Kokonada תפסיק לקבל נתוני גוף מכל המקורות (Health Connect, Garmin Connect והרצועה), וקריאות הגוף, קו הבסיס, מילות מצב הגוף ושורות "מה השתנה בדרך" והקווים המקווקווים שנגזרו מהדופק יימחקו. רגעים שהיה בהם דופק יישארו בארכיון עם השעה, בלי הכותרת והפעילות. הקריאה תיעצר מיד, ונבקש מ־Health Connect לסגור את ההרשאות. המילים שכתבת נשארות בטלפון עד 30 יום ונמחקות לבד. החיבור ל־Garmin Connect ינותק. מה ש־Kokonada למדה מהנגיעות ומהתשובות שלך נשאר, כי אין בו נתוני גוף. אפשר לאפס אותו ב"מה Kokonada למדה". | Kokonada will stop getting body data from every source (Health Connect, Garmin Connect and the strap), and body readings, the baseline, body-state words and the "What changed along the way" rows and dashed lines derived from heart rate will be deleted. Moments that had heart rate stay in the archive with their time, without the title and activity. Reading stops immediately, and we will ask Health Connect to close the permissions. The words you wrote stay on the phone up to 30 days and are deleted on their own. Garmin Connect will be disconnected. What Kokonada learned from your taps and answers stays, because it holds no body data. You can reset it in "What Kokonada learned". |
| להשאיר | Keep |
| לבטל את ההסכמה | Withdraw consent |

Via helper `WDX()` (L1329):

| Hebrew | English |
|---|---|
| יימחקו. | — |
| אי אפשר לשחזר אותם. | They can't be restored. |


## `SH.del`

**Purpose:** Dialog: delete the account permanently (busy, failed, offline variants).

- Defined: `prototype.html` L658
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `delState` = `busy` | `fail`; `acct` = `email`; `delPwErr` = `wrong` | `lock`
- Other state read while rendering (truthiness / values): `spotOk`, `offline`, `newPhone`, `srvDownMode`, `noLock`, `delPw`
- Fires (UI action keys, `A` key `:` arg): `close`, `delete`, `pwforgot`, `export`
- Navigates to: `delpend` (via action `delete`), `age` (via action `delete`), `email` (via action `pwforgot`)
- Opens sheets: `bio` (via action `delete`, `export`), `stepup` (via action `delete→SUGATE`, `export→SUGATE`), `exp` (via action `export`), `expauth` (via action `export`)
- Helpers used (transitively): `CQ`, `EH`
- Opened by: `A.agewdgo`, `A.bioOk`, `A.bioNo`, `A.rightsdel`, `A.termsdel`, `A.sucheck`, `V.vault (UI sheet:del)`

**Strings** (22 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מוחקים את החשבון… | Deleting the account… |
| קודם בשרת, ואז במכשיר. זה לוקח כמה שניות. | — |
| המחיקה לא הושלמה. | — |
| שום דבר לא נמחק. אפשר לנסות שוב כשיש חיבור. | — |
| סגירה | Close |
| לנסות שוב | Try again |
| למחוק את החשבון לצמיתות? | Delete the account for good? |
| החשבון, הסשנים וקריאות הגוף יימחקו מהשרת ואחר כך מהמכשיר. אי אפשר לשחזר אותם. נשמר רק רישום של ההסכמה לנתוני בריאות ושל המחיקה עצמה, למשך שלוש שנים. יומני השרת והודעות לכתובת הפרטיות נשמרים כפי שכתוב במדיניות.{} | — |
| ננסה להסיר גם את הרשימה Kokonada Session מ־Spotify שלך. אם זה לא יצליח, אפשר למחוק אותה ב־Spotify. | We will also try to remove the Kokonada Session playlist from your Spotify. If that fails, you can delete it in Spotify. |
| אין חיבור כרגע. החשבון יינעל עכשיו, והנתונים נשארים בשרת עד שהמחיקה תישלח לבד כשהחיבור יחזור. עד אז אפשר עוד לבטל אותה. אם האפליקציה תימחק לפני כן, המחיקה לא תישלח, ואפשר לבקש אותה גם מהאתר: [כתובת דף המחיקה]. | No connection right now. The account will be locked now, and the data stays on the server until the deletion is sent on its own when the connection is back. Until then you can still cancel it. If the app is uninstalled before that, the deletion will not be sent, and you can also ask for it on the website: [deletion page address]. |
| הטלפון הזה נכנס לחשבון לפני פחות מיממה, אז מחיקה ממנו צריכה חיבור וקוד שנשלח למייל. אפשר לנסות שוב כשהחיבור יחזור, או לבקש מחיקה בדף המחיקה באתר: [כתובת דף המחיקה]. | This phone signed in to the account less than a day ago, so deleting from it needs a connection and a code sent by email. You can try again when the connection is back, or ask for deletion on the deletion web page: [deletion page address]. |
| בטלפון הזה אין נעילת מסך, אז בלי חיבור אי אפשר לאשר מחיקה. עם חיבור מאשרים עם סיסמה או עם Google. | — |
| בלי חיבור מאשרים עם טביעת האצבע או הקוד של הטלפון. | Without a connection, you confirm with the phone’s fingerprint or PIN. |
| הסיסמה של החשבון, לאישור | Account password, to confirm |
| הסיסמה לא נכונה. | — |
| יותר מדי ניסיונות. אפשר לנסות שוב בעוד 15 דקות. | Too many tries. You can try again in 15 minutes. |
| צריך את הסיסמה כדי למחוק. | — |
| אין לי את הסיסמה, לקבל קוד במייל | I don't have the password, email me a code |
| אחרי "למחוק" ייפתח חלון של Google לאישור החשבון. | After “Delete”, a Google window opens to confirm the account. |
| {}לשמור קודם עותק של הנתונים | — |
| ביטול | Cancel |
| למחוק | Delete |


## `SH.pick`

**Purpose:** Mood-picker sheet: choose up to three points without touching the plate.

- Defined: `prototype.html` L659
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `lang` = `en`
- Other state read while rendering (truthiness / values): `light`, `taps`
- Fires (UI action keys, `A` key `:` arg): `close`, `pickm:{i}`
- Helpers used (transitively): `PICKL`, `km`
- Opened by: `A.plate`, `V.session (UI sheet:pick)`

**Strings** (8 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מה ההרגשה? | How do you feel? |
| אותו לוח, בלי לגעת בו. אפשר לבחור עד שלוש. | The same board, without touching it. Choose up to three. |
| ↑ יותר אנרגיה | ↑ More energy |
| נעים | Pleasant |
| ↓ פחות אנרגיה | ↓ Less energy |
| לא נעים | Unpleasant |
| סגירה | Close |
| סיום | Done |


## `SH.share`

**Purpose:** Share-a-moment sheet: card preview, optional word and date toggles, save/share.

- Defined: `prototype.html` L664
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `moment`, `mgone`, `shareDate`, `shareWord`
- Fires (UI action keys, `A` key `:` arg): `sheet:moment`, `sword`, `sdate`, `sharesave`, `sharego`, `close`
- Opens sheets: `moment`, `photodeny` (via action `sharesave`), `share` (via action `sharego`)
- Helpers used (transitively): `GONE`, `wordOfTaps`, `absDay`
- Constants with text: `ARCH` (shared)
- Opened by: `A.sharego`, `A.phset`, `A.shareopen`, `SH.photodeny (UI sheet:share)`

**Strings** (11 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| תצוגה מקדימה של התמונה | Image preview |
| שיתוף הרגע | Share the moment |
| הצבע והנקודות שסימנת. התאריך והמילה רק אם בוחרים בהם. | The colour and the points you marked. The date and the word only if you choose them. |
| בתמונה אין דופק, אין נתוני גוף ואין שמות של שירים. הקובץ נשמר בלי מידע נוסף (מטא־דאטה), והוא לא נשמר אצלנו. | The image has no heart rate, no body data and no track names. The file is saved without metadata, and we don't keep it. |
| חזרה לרגע | Back to the moment |
| להוסיף את המילה שבחרת | Add the word you chose |
| "{}", מהנקודות שסימנת | "{}", from the points you marked |
| להוסיף את התאריך | Add the date |
| היום והשעה של הרגע | The moment's day and time |
| שמירה לתמונות | Save to photos |
| שיתוף… | Share… |

Via helper `GONE()` (L430):

| Hebrew | English |
|---|---|
| הרגע הזה נמחק. | — |
| הרגע הזה כבר לא זמין. | This moment is no longer available. |
| ייתכן שנמחק מהאתר או מטלפון קודם. | It may have been deleted from the website or a previous phone. |
| סגירה | Close |

Via helper `absDay()` (L429):

| Hebrew | English |
|---|---|
| היום | Today |
| 10 בדצמבר 2026 | — |
| אתמול | Yesterday |
| 9 בדצמבר 2026 | — |
| יום ראשון | Sunday |
| 6 בדצמבר 2026 | — |


## `SH.spotoff`

**Purpose:** Dialog: disconnect Spotify.

- Defined: `prototype.html` L673
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `spotoff`
- Helpers used (transitively): `CQ`
- Opened by: `V.you (UI sheet:spotoff)`, `V.music (UI sheet:spotoff)`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לנתק את Spotify? | Disconnect Spotify? |
| המוזיקה תיעצר עכשיו. ננסה להסיר את הרשימה Kokonada Session מ־Spotify שלך, ושמות השירים וכל מה שהגיע מ־Spotify יימחקו תוך 5 ימים. הרגעים והנקודות נשארים. מה ש־Kokonada למדה מהנגיעות ומהתשובות שלך נשאר, כי הוא לא הגיע מ־Spotify. אפשר לאפס אותו ב"מה Kokonada למדה". אי אפשר לשחזר את מה שנמחק. אפשר לחבר שוב בכל רגע. | The music stops now. We will try to remove the Kokonada Session playlist from your Spotify, and track names and everything that came from Spotify will be deleted within 5 days. Moments and points stay. What Kokonada learned from your taps and answers stays, because it did not come from Spotify. You can reset it in "What Kokonada learned". What is deleted can't be restored. You can connect again at any time. |
| להשאיר מחובר | Keep connected |
| לנתק | Disconnect |


## `SH.polchg`

**Purpose:** Notice: the privacy policy changed (shown once).

- Defined: `prototype.html` L674
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `doc:privacy`
- Navigates to: `doc`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מדיניות הפרטיות השתנתה. | The privacy policy has changed. |
| הנוסח החדש נמצא בכתובת [כתובת המדיניות באתר]. ההודעה הזאת מופיעה פעם אחת לכל גרסה. | The new text is at [policy web address]. This notice appears once per version. |
| הבנתי | Got it |
| לקריאה | Read it |


## `SH.photodeny`

**Purpose:** Dialog: no permission to save images; share without saving or open phone settings.

- Defined: `prototype.html` L675
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `sharego`, `phset`, `sheet:share`
- Opens sheets: `share`
- Opened by: `A.sharesave`

**Strings** (5 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| אין הרשאה לשמור לתמונות. | No permission to save to photos. |
| אפשר לאשר את ההרשאה בהגדרות הטלפון, או לשתף את התמונה ישירות בלי לשמור אותה. | You can allow it in your phone settings, or share the image directly without saving it. |
| שיתוף בלי לשמור… | Share without saving… |
| להגדרות הטלפון | Phone settings |
| חזרה לתמונה | Back to the image |


## `SH.exp`

**Purpose:** Export-all-data sheet (states: idle, busy, ready, fail).

- Defined: `prototype.html` L676
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `expState` = `ready` | `fail` | `busy`; `pending` = `1`
- Other state read while rendering (truthiness / values): `minor`, `health`, `consentGiven`, `wdPend`, `wdDone`, `offline`
- Fires (UI action keys, `A` key `:` arg): `close`, `expshare`, `expsave`, `expgo`
- Opened by: `A.export`

**Strings** (44 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| הקובץ מוכן | The file is ready |
| ייצוא של כל הנתונים | Export all your data |
| סגירה | Close |
| שני קבצים: הנתונים (JSON) וסיכום קריא (HTML) · [גודל] | Two files: the data (JSON) and a readable summary (HTML) · [size] |
| הקובץ כולל נתוני בריאות. כדאי לשמור אותו במקום בטוח ולבדוק למי שולחים אותו. | The file includes health data. Keep it somewhere safe and check who you send it to. |
| בשמירה בוחרים תיקייה, ושני הקבצים נשמרים בה. העותק שמחכה כאן נמחק אחרי 24 שעות או ביציאה מהחשבון. | When saving you pick a folder, and both files are saved there. The copy waiting here is deleted after 24 hours or when you sign out. |
| שיתוף… | Share… |
| שמירה בטלפון… | Save on the phone… |
| קובץ JSON מובנה, ולצידו סיכום קריא בשפת האפליקציה, שנפתח בכל דפדפן ומסביר כל שדה. כל נתון בסיכום מסומן במקור שלו (Garmin [דגם], Health Connect, Spotify). {}הם כוללים: | — |
| הקובץ לא הוכן כי החיבור נותק. שום דבר לא נשמר בטלפון. | — |
| {} בקובץ. | — |
| רגע אחד שעוד לא עלה לא ייכלל | — |
| {} רגעים שעוד לא עלו לא ייכללו | — |
| פרטי החשבון | Account details |
| שם, מייל, שפה | Name, email, language |
| ההסכמות שלך | Your consents |
| כל גרסה שאישרת, מתי, ומתי ביטלת{} | e.g. «כל גרסה שאישרת, מתי, ומתי ביטלת. בגיל 16 או 17 גם החודש והשנה שבהם מלאות 18» → Every version you agreed to, when, and when you withdrew. At 16 or 17, also the month and year you turn 18 |
| . בגיל 16 או 17 גם החודש והשנה שבהם מלאות 18 | — |
| הרגעים | Moments |
| הנקודות שסימנת וההקשר. המילים מהיומן נוספות לקובץ בטלפון הזה ולא עוברות דרכנו | The points you marked and the context. Journal words are added to the file on this phone and never pass through us |
| המשובים | Feedback |
| "התאים?", הסיבות, "רך יותר" ו"חי יותר", ההצעות לפי הדופק ומה ענית, הנקודה של סוף הסט ודיווחים על משפטים | "Did it fit?", reasons, "Softer" and "Livelier", heart-rate offers and your answers, the end-of-set point and sentence reports |
| מה Kokonada למדה | What Kokonada has learned |
| השורות שבמסך הלמידה | The rows on the learning screen |
| הגדרות המוזיקה | Music settings |
| אורך, גיוון, כיוון וסגנונות | Length, variety, direction and styles |
| המוזיקה | Music |
| הסטים ושמות השירים שעוד שמורים | Sets and track names still kept |
| קריאות הגוף | Body readings |
| דופק, HRV ודופק במנוחה | Heart rate, HRV and resting heart rate |
| יימחקו בשרת לפני שהקובץ יוכן | Will be deleted on the server before the file is ready |
| אין. הן נמחקו כשביטלת את ההסכמה | — |
| אין, כי לא נתת הסכמה | None, because you did not give consent |
| מה Kokonada הסיקה | What Kokonada inferred |
| מילות מצב הגוף, קו הבסיס האישי ושינויים לעומת קו הבסיס שלך | Body-state words, your personal baseline and changes against it |
| המכשירים | Devices |
| דגם, דרך כניסה, שימוש אחרון | Model, sign-in method, last use |
| על כל ייצוא נשלח מייל לכתובת של החשבון, בלי פרטי בריאות. | We email the account address about every export, with no health details. |
| אפשר לסגור. הקובץ יחכה לך באזור האישי, תחת ייצוא. | — |
| קודם שולחים את ביטול ההסכמה, ואחר כך מכינים את הקובץ. | — |
| מכינים את הקובץ. זה יכול לקחת כמה דקות. | — |
| צריך חיבור כדי להכין את הקובץ. | — |
| לנסות שוב | Try again |
| הכנת הקובץ | Preparing the file |


## `SH.garmin`

**Purpose:** Garmin Connect link sheet (linking, waiting, expired, denied, offline, unavailable variants).

- Defined: `prototype.html` L680
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `gErr` = `noreturn` | `unconf` | `failed`
- Other state read while rendering (truthiness / values): `offline`, `gDenied`
- Fires (UI action keys, `A` key `:` arg): `close`, `glink`, `gcheck`, `noop:garmingo`, `gcancel`
- Navigates to: `{S.consentFrom}` (via action `glink`)
- Opens sheets: `garmin` (via action `glink`)
- Helpers used (transitively): `GT` (shared strings)
- Opened by: `A.glink`

**Strings** (19 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| אין חיבור כרגע | — |
| לא חזרת מ־Garmin Connect | — |
| החיבור ל־Garmin Connect עוד לא זמין | — |
| החיבור ל־Garmin Connect נכשל | — |
| החיבור ל־Garmin Connect לא הושלם. | — |
| עוברים ל־Garmin Connect | Going to Garmin Connect |
| צריך חיבור לאינטרנט כדי לחבר את Garmin Connect. | — |
| אם כבר אישרת שם, נבדוק שוב. אם לא, אפשר להתחיל מחדש. | — |
| אפשר להתחבר בינתיים דרך Health Connect. | — |
| זו תקלה אצלנו, לא אצלך. אפשר לנסות שוב. | — |
| לא קיבלנו אישור מ־Garmin Connect. אפשר לנסות שוב מתי שרוצים. | — |
| הדפדפן ייפתח. נכנסים לחשבון Garmin ובוחרים שם אילו נתונים לשתף, ואז חוזרים לכאן לבד. | The browser opens. Sign in to Garmin, choose there which data to share, and you come back here on your own. |
| מ־Garmin Connect נשמור רק את הדופק במנוחה, מרגע החיבור והלאה, בלי היסטוריה. הוא מוצג במסך הגוף בלבד ולא משפיע על המוזיקה. רצועת דופק של Garmin עם Bluetooth (כמו HRM‑Pro) מתחברת בנפרד, כמו כל רצועה. | From Garmin Connect we keep only resting heart rate, from the moment you connect, with no history. It is shown on the Body screen only and does not affect the music. A Garmin heart-rate strap with Bluetooth (like HRM‑Pro) connects separately, like any strap. |
| סגירה | Close |
| להתחיל מחדש | — |
| לבדוק שוב | Check again |
| לנסות שוב | Try again |
| להמשיך ל־Garmin Connect | Continue to Garmin Connect |
| ביטול | Cancel |


## `SH.hcdisc`

**Purpose:** Dialog: disconnect Health Connect.

- Defined: `prototype.html` L684
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `hcdiscgo`
- Helpers used (transitively): `CQ`
- Opened by: `V.you (UI sheet:hcdisc)`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לנתק את Health Connect? | Disconnect Health Connect? |
| Kokonada תפסיק לקרוא מ־Health Connect, ומה שכבר הגיע ממנו יימחק מהחשבון שלך. נבקש מ־Health Connect לסגור את ההרשאות. Garmin Connect והרצועה לא משתנים. אי אפשר לשחזר את מה שנמחק. | Kokonada will stop reading from Health Connect, and what already came from it will be deleted from your account. We will ask Health Connect to close the permissions. Garmin Connect and the strap do not change. What is deleted can't be restored. |
| להשאיר | Keep |
| לנתק | Disconnect |


## `SH.gdisc`

**Purpose:** Dialog: disconnect Garmin Connect.

- Defined: `prototype.html` L685
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `offline`
- Fires (UI action keys, `A` key `:` arg): `close`, `gdiscgo`
- Helpers used (transitively): `CQ`
- Opened by: `V.you (UI sheet:gdisc)`, `V.vault (UI sheet:gdisc)`

**Strings** (6 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לנתק את Garmin Connect? | Disconnect Garmin Connect? |
| {} שאר הנתונים מ־Health Connect והרצועה לא משתנים. אי אפשר לשחזר את מה שנמחק. | — |
| אין חיבור כרגע. נתוני Garmin יוסתרו במכשיר מיד, והניתוק יישלח ברקע כשהחיבור יחזור. | You're offline. Garmin data is hidden on the device now, and the disconnect is sent in the background when the connection returns. |
| Kokonada תפסיק לקבל נתונים מ־Garmin, ומה שכבר הגיע ממנו יימחק מהחשבון שלך, כולל מה שהגיע מ־Garmin דרך Health Connect. | Kokonada will stop getting data from Garmin, and what already came from it will be deleted from your account, including what came from Garmin through Health Connect. |
| להשאיר | Keep |
| לנתק | Disconnect |


## `SH.agewd`

**Purpose:** Dialog: withdrawing age consent deletes the account (variants for < 24 h phone and offline).

- Defined: `prototype.html` L686
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `srvDownMode`, `offline`, `newPhone`
- Fires (UI action keys, `A` key `:` arg): `close`, `agewdgo`
- Opens sheets: `del` (via action `agewdgo`)
- Opened by: `V.vault (UI sheet:agewd)`

**Strings** (7 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| בלי בדיקת הגיל אי אפשר להשתמש ב־Kokonada. | Kokonada cannot be used without the age check. |
| הטלפון הזה נכנס לחשבון לפני פחות מיממה, אז ביטול הסכמת הגיל, שמוחק את החשבון, צריך קוד שנשלח למייל. השרת לא עונה כרגע. אפשר לנסות שוב בעוד כמה דקות, או לבקש מחיקה בדף המחיקה באתר: [כתובת דף המחיקה]. | This phone signed in to the account less than a day ago, so withdrawing the age consent, which deletes the account, needs a code sent by email. The server is not answering right now. You can try again in a few minutes, or ask for deletion on the deletion web page: [deletion page address]. |
| הטלפון הזה נכנס לחשבון לפני פחות מיממה, אז ביטול הסכמת הגיל, שמוחק את החשבון, צריך חיבור וקוד שנשלח למייל. אפשר לנסות שוב כשהחיבור יחזור, או לבקש מחיקה בדף המחיקה באתר: [כתובת דף המחיקה]. | This phone signed in to the account less than a day ago, so withdrawing the age consent, which deletes the account, needs a connection and a code sent by email. You can try again when the connection is back, or ask for deletion on the deletion web page: [deletion page address]. |
| ביטול הסכמת הגיל מוחק את החשבון. בלי חיבור, החשבון יינעל עכשיו והמחיקה תושלם לבד כשהחיבור יחזור. אי אפשר לבטל אותה. אם האפליקציה תימחק לפני שהחיבור יחזור, הבקשה לא תישלח. אפשר לבקש מחיקה גם באתר: [כתובת דף המחיקה]. | — |
| כדי לבטל את הסכמת הגיל צריך למחוק את החשבון. המחיקה מוחקת קודם בשרת ואחר כך במכשיר, ואי אפשר לבטל אותה. | To withdraw age consent, the account has to be deleted. Deletion happens on the server first and then on the device, and it cannot be undone. |
| להשאיר | Keep |
| למחוק את החשבון | Delete the account |


## `SH.expired`

**Purpose:** Dialog: session expired, sign in again.

- Defined: `prototype.html` L687
- Presentation: centred dialog (in render()'s centred list); scrim does NOT close it
- Fires (UI action keys, `A` key `:` arg): `relogin`
- Navigates to: `age` (via action `relogin`)

**Strings** (3 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| צריך להיכנס שוב. | Please sign in again. |
| מטעמי אבטחה הכניסה פגה. הרגעים שלך שמורים ומחכים. | For security, your sign-in expired. Your moments are saved and waiting. |
| כניסה | Sign in |


## `SH.glinkacct`

**Purpose:** Sheet: add Google sign-in to an email account.

- Defined: `prototype.html` L892
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `glErr`, `eEmail`, `glBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `glinkgo`
- Opens sheets: `stepup` (via action `glinkgo→SUGATE`), `bio` (via action `glinkgo→F1`)
- Opened by: `A.sucheck`, `V.you (UI sheet:glinkacct)`

**Strings** (12 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| להוסיף כניסה עם Google | Add Google sign-in |
| אחרי החיבור אפשר להיכנס בשתי הדרכים: מייל וסיסמה, או Google. אפשר לחבר רק חשבון Google עם אותו מייל, | After linking you can sign in either way: email and password, or Google. You can only link a Google account with the same email, |
| . החשבון, הרגעים וההסכמות נשארים כמו שהם. | . Your account, moments and consents stay as they are. |
| Kokonada מקבלת מ־Google רק את המייל ומזהה החשבון. השם והתמונה מ־Google לא נשמרים. נשלח מייל שמודיע על החיבור. | Kokonada gets only your email and account ID from Google. Your Google name and photo are not saved. We'll email you about the link. |
| סגירה | Close |
| לחשבון Google שנבחר יש מייל אחר. אפשר לחבר רק חשבון Google עם אותו מייל כמו כאן. | The Google account you chose has a different email. You can only link a Google account with the same email as here. |
| חשבון Google הזה כבר משמש לכניסה לחשבון Kokonada אחר. אפשר למחוק את החשבון ההוא מתוכו, או לכתוב לתמיכה. | This Google account already signs in to another Kokonada account. You can delete that account from inside it, or write to support. |
| המייל בחשבון Google הזה לא מאומת אצל Google, ולכן אי אפשר לחבר אותו. | The email in this Google account isn't verified by Google, so it can't be linked. |
| לא נבחר חשבון. אפשר לנסות שוב. | No account was chosen. You can try again. |
| אין חיבור לאינטרנט. אפשר לנסות שוב כשהחיבור יחזור. | No internet connection. You can try again when it's back. |
| המשך עם Google | Continue with Google |
| מחברים… | — |


## `SH.gunlink`

**Purpose:** Dialog: unlink Google sign-in.

- Defined: `prototype.html` L893
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `gunlinkgo`
- Opens sheets: `stepup` (via action `gunlinkgo→SUGATE`), `bio` (via action `gunlinkgo→F1`)
- Opened by: `A.sucheck`, `V.you (UI sheet:gunlink)`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לנתק את הכניסה עם Google? | Unlink Google sign-in? |
| אחרי הניתוק נכנסים רק עם מייל וסיסמה, ומזהה Google נמחק מהחשבון. החשבון והרגעים לא משתנים. נשלח מייל שמודיע על הניתוק. | After unlinking you sign in only with email and password, and the Google ID is deleted from the account. The account and moments do not change. We'll email you about the unlink. |
| ביטול | Cancel |
| לנתק | Disconnect |


## `SH.bio`

**Purpose:** Illustration of the Android biometric prompt for sensitive actions (export, delete, app lock).

- Defined: `prototype.html` L894
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `_bioFor` = `exp` | `unlock` | `lockon` | `lockoff`
- Other state read while rendering (truthiness / values): `light`
- Fires (UI action keys, `A` key `:` arg): `bioNo`, `bioOk`
- Navigates to: `{S._lockFrom}` (via action `bioOk`), `session` (via action `bioOk`)
- Opens sheets: `del` (via action `bioNo`, `bioOk`), `{S._f1Then}` (via action `bioNo`, `bioOk`)
- Opened by: `A.export`, `A.delete`, `A.glinkgo`, `A.gunlinkgo`, `A.applock`, `A.unlock`

**Strings** (9 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| המחשה של חלון האישור של Android, לא עיצוב שלנו | Illustration of Android's confirmation dialog, not our design |
| טביעת אצבע או קוד הטלפון | Fingerprint or phone PIN |
| אישור ייצוא נתוני בריאות | — |
| פתיחת Kokonada | Open Kokonada |
| הפעלת נעילת Kokonada | Turn on Kokonada lock |
| כיבוי נעילת Kokonada | Turn off Kokonada lock |
| אישור מחיקת החשבון ב־Kokonada | Confirm account deletion in Kokonada |
| ביטול | Cancel |
| אישור (המחשה) | Confirm (illustration) |


## `SH.support`

**Purpose:** Support sheet: write by email, report abuse, data request, lost phone.

- Defined: `prototype.html` L895
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `mailrep`, `sheet:rights`, `sheet:lost`
- Opens sheets: `rights`, `lost`, `nomail` (via action `mailrep`)
- Opened by: `V.about (UI sheet:support)`, `V.update (UI sheet:support)`, `SH.stepup (UI sheet:support)`, `V.remote (UI sheet:support)`

**Strings** (9 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| תמיכה | Support |
| כותבים לנו במייל אל | Email us at |
| . עונים בדרך כלל תוך [2 ימי עבודה]. | . We usually answer within [2 working days]. |
| למייל מצורפים לבד הגרסה, דגם הטלפון וגרסת Android, ואפשר למחוק אותם לפני השליחה. לא מצורפים נתוני בריאות או רגעים. | The version, phone model and Android version are attached to the email automatically, and you can delete them before sending. No health data or moments are attached. |
| סגירה | Close |
| כתיבה במייל | Write an email |
| דיווח על שימוש לרעה | Report misuse |
| בקשה לגבי המידע שלך | A request about your data |
| הטלפון אבד או נגנב | Phone lost or stolen |


## `SH.rights`

**Purpose:** "Request about your data" sheet: copy, correct, delete, complaint authorities.

- Defined: `prototype.html` L896
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `ilOnly`
- Fires (UI action keys, `A` key `:` arg): `close`, `export`, `mailrep`, `go:vault`, `rightsdel`
- Navigates to: `vault`
- Opens sheets: `exp` (via action `export`), `expauth` (via action `export`), `bio` (via action `export`), `stepup` (via action `export→SUGATE`), `nomail` (via action `mailrep`), `del` (via action `rightsdel`)
- Helpers used (transitively): `EUTAG`
- Opened by: `V.vault (UI sheet:rights)`, `V.about (UI sheet:rights)`, `SH.support (UI sheet:rights)`

**Strings** (22 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| בקשה לגבי המידע שלך | A request about your data |
| הבקשות נשלחות אל | Requests go to |
| . עונים תוך חודש לכל היותר, ואם צריך יותר זמן נגיד למה. עונים רק לכתובת המייל שרשומה בחשבון, ולא שולחים נתונים במייל. | . We answer within one month at most, and if we need longer we will say why. We answer only to the email address on the account, and we never send data by email. |
| תלונה | Complaints |
| בישראל: הרשות להגנת הפרטיות. אפשר תמיד לפנות קודם אלינו.{} | — |
| סגירה | Close |
| עותק של כל הנתונים | A copy of all your data |
| קובץ מיד, בלי לחכות לתשובה | A file right away, no waiting for an answer |
| תיקון פרטים | Correct details |
| שם, מייל או כל פרט אחר שלא נכון. שינוי מייל: קוד נשלח לכתובת הישנה ולחדשה. | Name, email or any other detail that is wrong. Changing email: a code is sent to the old and the new address. |
| הגבלת השימוש בנתונים | Restrict use of your data |
| בקשה במייל. לעצירה מיידית של נתוני הבריאות: ביטול ההסכמה | Request by email. To stop health data right away: withdraw consent |
| ביטול ההסכמה לנתוני בריאות | Withdraw health data consent |
| מיידי, באזור נתוני בריאות וחשבון | Immediate, in Health data and account |
| מחיקת החשבון והנתונים | Delete the account and data |
| מתחילה מיד, באזור נתוני בריאות וחשבון | Starts right away, under Health data and account |
| תלונה אלינו | Complain to us |
| מייל לכתובת הפרטיות | Email the privacy address |
| שאלה אחרת על המידע | Another question about your data |
| כל בקשה שלא מופיעה כאן | Any request not listed here |
| תלונה באיחוד האירופי ובבריטניה | Complaints in the EU and the UK |
| באיחוד האירופי ובאזור הכלכלי האירופי: רשות הגנת המידע במדינה שבה גרים, עובדים, או שבה קרתה ההפרה. בבריטניה: אפשר לפנות אלינו ונאשר קבלה תוך 30 יום, ואפשר לפנות ל־ICO בכל שלב. | In the EU and the EEA: the data protection authority in the country where you live or work, or where the breach happened. In the UK: you can contact us and we will confirm receipt within 30 days, and you can contact the ICO at any stage. |

Via helper `EUTAG()` (L1138):

| Hebrew | English |
|---|---|
| שלב אירופה | Europe phase |


## `SH.nopremium`

**Purpose:** Sheet: Spotify Premium required.

- Defined: `prototype.html` L897
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `spnomusic`, `noop:openspotify`
- Opened by: `A.well`

**Strings** (5 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| בלי Spotify Premium | No Spotify Premium |
| כרגע Kokonada מנגנת רק עם Spotify Premium. אפשר לשדרג ב־Spotify, או להמשיך בלי מוזיקה. הרגעים נשמרים בארכיון בכל מקרה. | For now Kokonada plays music only with Spotify Premium. You can upgrade in Spotify, or carry on without music. Moments are saved in the archive either way. |
| סגירה | Close |
| בלי מוזיקה | Without music |
| לפתוח את Spotify | Open Spotify |


## `SH.spnotlisted`

**Purpose:** Sheet: this Spotify account is not on the tester list yet.

- Defined: `prototype.html` L898
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `spnomusic`, `mailrep`
- Opens sheets: `nomail` (via action `mailrep`)
- Opened by: `A.spotify`

**Strings** (5 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| החשבון הזה ב־Spotify עוד לא ברשימת הבודקים. | This Spotify account is not on the tester list yet. |
| Kokonada עדיין בגרסת בדיקה, ו־Spotify מאפשרת בה רק כמה בודקים שנוספו מראש. כדי להצטרף, שולחים לנו את כתובת המייל של חשבון Spotify, בדיוק כמו שהיא רשומה שם. בקבוצת הבדיקה יש מקום למספר קטן של חשבונות. אם אין מקום, נמחק את המייל שנשלח, והרגעים והגוף עובדים במלואם בלי מוזיקה. בינתיים אפשר לשמור רגעים בלי מוזיקה. | Kokonada is still a test version, and Spotify allows only a few pre-added testers. To join, send us the email address of your Spotify account, exactly as it appears there. The test group has room for only a few accounts. If there is no room, we delete the email you sent, and moments and Body work fully without music. Meanwhile you can save moments without music. |
| סגירה | Close |
| בלי מוזיקה | Without music |
| לבקש להצטרף | Ask to join |


## `SH.spreconn`

**Purpose:** Dialog: reconnect Spotify within the 5-day post-disconnect window.

- Defined: `prototype.html` L899
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `spreconngo`
- Opened by: `A.spotify`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לחבר שוב את Spotify? | Connect Spotify again? |
| ניתקת את Spotify לפני פחות מ־5 ימים. מה שעוד נשאר מהחיבור הקודם, כמו שמות השירים, יימחק לפני החיבור החדש. הרגעים, הנקודות וההערות נשארים. | You disconnected Spotify less than 5 days ago. What is left from the previous connection, such as track names, will be deleted before the new one. Moments, points and notes stay. |
| ביטול | Cancel |
| לחבר | Connect |


## `SH.trackfull`

**Purpose:** Sheet with the full, untruncated track title and artist, the full Spotify logo and an OPEN SPOTIFY button.

- Defined: `prototype.html` L943
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `ti`
- Fires (UI action keys, `A` key `:` arg): `close`, `noop:spotify`
- Helpers used (transitively): `tr`, `SPL` (shared strings)
- Opened by: `V.playing (UI sheet:trackfull)`

**Strings** (1 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| סגירה | Close |


## `SH.notme`

**Purpose:** Sheet: "sign-in you did not recognise?" (email account) - sign out everywhere and reset password.

- Defined: `prototype.html` L944
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `acct` = `email`
- Fires (UI action keys, `A` key `:` arg): `close`, `notmego`
- Navigates to: `email` (via action `notmego`)
- Opened by: `V.vault (UI sheet:notme)`

**Strings** (6 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| כניסה שלא זיהית? | A sign-in you do not recognise? |
| נוציא עכשיו את החשבון מכל טלפון אחר ומהאתר, ונשלח למייל קוד לבחירת סיסמה חדשה. | We'll sign the account out of every other phone and the website now, and email you a code to choose a new password. |
| נוציא עכשיו את החשבון מכל טלפון אחר ומהאתר. כדאי לבדוק גם את האבטחה של חשבון Google שלך. | We will now sign the account out of any other phone and the website. It is also worth checking the security of your Google account. |
| ביטול | Cancel |
| להוציא ולהחליף סיסמה | Sign out and change password |
| להוציא מכל טלפון אחר ומהאתר | Sign out every other phone and the website |


## `SH.blepick`

**Purpose:** Illustration of the Android device picker for the heart-rate strap.

- Defined: `prototype.html` L945
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `light`
- Fires (UI action keys, `A` key `:` arg): `blepicked`, `close`
- Opened by: `A.ble`

**Strings** (3 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| המחשה של חלון הבחירה של Android, לא עיצוב שלנו | An illustration of the Android chooser, not our design |
| לבחור מכשיר לשימוש עם Kokonada | Choose a device to use with Kokonada |
| ביטול | Cancel |


## `SH.termschg`

**Purpose:** Sheet: terms updated; accept or decline.

- Defined: `prototype.html` L946
- Presentation: bottom sheet; scrim does NOT close it
- Fires (UI action keys, `A` key `:` arg): `doc:terms`, `termsno`, `termsok`
- Navigates to: `doc`, `termsno` (via action `termsno`)
- Opened by: `V.termsno (UI sheet:termschg)`

**Strings** (6 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| תנאי השימוש עודכנו | The terms of use were updated |
| [מה השתנה, בשתיים־שלוש שורות]. כדי להמשיך להשתמש ב־Kokonada צריך לאשר את הנוסח החדש. | [What changed, in two or three lines]. To keep using Kokonada, you need to agree to the new text. |
| אפשר גם לא לאשר, ועדיין לייצא את הנתונים או למחוק את החשבון. | You can also not agree, and still export your data or delete the account. |
| לקריאת התנאים המלאים | Read the full terms |
| לא לאשר | Do not agree |
| לאשר | Agree |


## `SH.aireport`

**Purpose:** Sheet: report the explanation sentence shown on `receipt` (reasons: offensive / not true / other) and send.

- Defined: `prototype.html` L947
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `airK`
- Fires (UI action keys, `A` key `:` arg): `close`, `airk:{k}`, `airsend`
- Opened by: `V.receipt (UI sheet:aireport)`

**Strings** (7 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לדווח על המשפט הזה | Report this sentence |
| "הסט מתחיל במקום שסימנת ונשאר קרוב אליו." המשפט נבנה אצלנו לפי כללים קבועים. מה לא בסדר? | “The set starts where you marked and stays close to it.” This sentence is built by us from fixed rules. What is wrong with it? |
| סגירה | Close |
| פוגעני | Offensive |
| לא נכון | Not true |
| אחר | Other |
| שליחה | Send |


## `SH.agepk`

**Purpose:** Birth month / birth year picker sheet for the age gate.

- Defined: `prototype.html` L948
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `agePk` = `y`
- Other state read while rendering (truthiness / values): `by`, `bm`
- Fires (UI action keys, `A` key `:` arg): `close`, `agey:{y}`, `agem:{i+1}`
- Constants with text: `MONTHS` (shared)
- Opened by: `A.agesel`

**Strings** (3 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| שנת לידה | Birth year |
| חודש לידה | Birth month |
| סגירה | Close |


## `SH.expauth`

**Purpose:** Sheet: re-authenticate (password, Google or screen lock) before an export.

- Defined: `prototype.html` L1011
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `acct` = `email`
- Fires (UI action keys, `A` key `:` arg): `close`, `expauthok`
- Opened by: `A.export`

**Strings** (8 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| אישור הייצוא | Confirm the export |
| בטלפון הזה אין נעילת מסך, אז מאשרים את הייצוא {} | e.g. «בטלפון הזה אין נעילת מסך, אז מאשרים את הייצוא עם חשבון Google.» → This phone has no screen lock, so the export is confirmed with your Google account. |
| עם הסיסמה של החשבון. | — |
| עם חשבון Google. | — |
| סיסמה | Password |
| ביטול | Cancel |
| אישור | Confirm |
| המשך עם Google | Continue with Google |


## `SH.remotewd`

**Purpose:** Notice: health consent was withdrawn on the website or another phone.

- Defined: `prototype.html` L1011
- Presentation: centred dialog; scrim does NOT close it
- Fires (UI action keys, `A` key `:` arg): `remotewdok`

**Strings** (3 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| ההסכמה לנתוני בריאות בוטלה מהאתר או מטלפון קודם. | Health data consent was withdrawn from the website or a previous phone. |
| הטלפון הזה הפסיק לקרוא נתוני גוף, ונתוני הגוף נמחקו גם ממנו. ביקשנו מ־Health Connect לסגור את ההרשאות, ואפשר לבדוק בהגדרות שלו. המוזיקה ממשיכה לפי מה שמסמנים. | This phone stopped reading body data, and body data was deleted from it too. We asked Health Connect to close the permissions, and you can check in its settings. The music carries on from what you mark. |
| הבנתי | Got it |


## `SH.ntfask`

**Purpose:** Sheet: explain why notifications are needed before the system permission.

- Defined: `prototype.html` L1045
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `_afterNtf` = `bg`
- Fires (UI action keys, `A` key `:` arg): `ntfno`, `ntfgo`
- Opens sheets: `ntfsys` (via action `ntfgo`)
- Opened by: `A.ntfask`, `A.remind2`, `A.ntfreq`, `A.ntfsetr`, `A.bgyes`

**Strings** (5 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לאשר התראות? | Allow notifications? |
| כדי שהצעות הכוונון יופיעו בהתראה הקבועה כשהמסך כבוי. בלי אישור, ההצעות מחכות עד שחוזרים לאפליקציה. | So tuning offers can appear in the ongoing notification when the screen is off. Without permission, offers wait until you return to the app. |
| כדי שהתזכורת והעדכונים יגיעו. Android ישאל עכשיו, ואפשר לשנות בכל רגע בהגדרות. | So the reminder and updates can reach you. Android will ask now, and you can change it any time in settings. |
| לא עכשיו | Not now |
| להמשיך | Continue |


## `SH.ntfsys`

**Purpose:** Illustration of the Android notification-permission dialog.

- Defined: `prototype.html` L1046
- Presentation: built by a helper (see source); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `light`
- Fires (UI action keys, `A` key `:` arg): `ntfallow`, `ntfdeny`
- Helpers used (transitively): `SYS`, `note`
- Opened by: `A.ntfgo`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| המחשה של חלון ההרשאה של Android, לא עיצוב שלנו | Illustration of Android's permission dialog, not our design |
| לאפשר לאפליקציה Kokonada לשלוח לך התראות? | Allow Kokonada to send you notifications? |
| לאפשר | Allow |
| לא לאפשר | Don't allow |


## `SH.bgintro`

**Purpose:** Sheet: offer heart-rate offers while the screen is off (foreground-service notification).

- Defined: `prototype.html` L1047
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `bgno`, `bgyes`
- Opens sheets: `ntfask` (via action `bgyes`)
- Opened by: `A.bgtog`

**Strings** (6 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| להציע כוונון גם כשהמסך כבוי? | Offer tuning with the screen off too? |
| Kokonada יכולה להמשיך לקרוא את הדופק מהרצועה גם כשהמסך כבוי או כשעוברים לאפליקציה אחרת. כשהדופק משתנה, ההתראה הקבועה מציעה לכוון את הסט, והמוזיקה משתנה רק כשמאשרים. לכל היותר 2 הצעות בסט. רק בזמן סט פעיל, עד שהוא נגמר או נעצר. | Kokonada can keep reading your heart rate from the strap when the screen is off or you switch to another app. When your heart rate changes, the ongoing notification offers to tune the set, and the music changes only when you confirm. At most 2 offers per set. Only during an active set, until it ends or is stopped. |
| בזמן הזה תופיע התראה קבועה של Kokonada, ואפשר לעצור ממנה. הדופק נשלח לשרת ונשמר בדיוק כמו כשהאפליקציה פתוחה. קריאת הדופק ברקע משתמשת בסוללה, ובחלק מהטלפונים צריך לאפשר אותה בהגדרות הסוללה. | Meanwhile an ongoing Kokonada notification is shown, and you can stop from it. Heart rate is sent to the server and kept exactly as when the app is open. Reading heart rate in the background uses battery, and on some phones it must be allowed in battery settings. |
| אפשר לשנות בכל רגע בהגדרות המוזיקה. | You can change this any time in music settings. |
| רק כשהאפליקציה פתוחה | Only while the app is open |
| גם כשהמסך כבוי | Also with the screen off |


## `SH.lang`

**Purpose:** Language picker (system, Hebrew, English).

- Defined: `prototype.html` L1048
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `lang`, `set`
- Fires (UI action keys, `A` key `:` arg): `close`, `setlang:{k}`
- Helpers used (transitively): `sm`
- Opened by: `V.you (UI sheet:lang)`

**Strings** (7 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| שפה | Language |
| אפשר לבחור גם בהגדרות Android, תחת השפות של האפליקציות. ההסכמה לנתוני בריאות נשמרת בשפה של הנוסח שהוצג כשאישרת. Kokonada תיפתח מחדש בשפה שבחרת{}. | e.g. «אפשר לבחור גם בהגדרות Android, תחת השפות של האפליקציות. ההסכמה לנתוני בריאות נשמרת בשפה של…» → You can also choose in Android settings, under app languages. Your health data consent is kept in the language of the text shown when you approved it. Kokonada will reopen in the language you chose, and you can switch only after the set ends. |
| סגירה | Close |
| כמו בטלפון | Same as phone |
| עברית או English לפי שפת הטלפון. בכל שפה אחרת: English. | Hebrew or English, following the phone's language. Any other language: English. |
| עברית | עברית |
| , ואפשר להחליף רק אחרי שהסט נגמר | — |


## `SH.notme2`

**Purpose:** Sheet: "someone else signed into the account?" (reset or Google security).

- Defined: `prototype.html` L1117
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `acct` = `email`
- Fires (UI action keys, `A` key `:` arg): `close`, `pwforgot`, `remotein`
- Navigates to: `email` (via action `pwforgot`), `age` (via action `remotein`)
- Opened by: `V.remote (UI sheet:notme2)`

**Strings** (6 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מישהו אחר נכנס לחשבון? | Someone else signed in to the account? |
| נשלח קוד למייל של החשבון. אחרי שמחליפים סיסמה, הטלפון האחר והאתר יוצאים מהחשבון, ונכנסים מחדש רק כאן. | We send a code to the account email. After you change the password, every phone is signed out, including the other one, and you sign in again only here. |
| מי שנכנס השתמש בחשבון Google שלך. קודם מאבטחים אותו: חשבון Google › אבטחה › המכשירים שלך, ומוציאים משם את המכשיר שלא מוכר. רק אז נכנסים כאן שוב, והטלפון האחר יוצא. | Whoever signed in used your Google account. Secure it first: Google account › Security › Your devices, and remove the device you do not recognise. Only then sign in here again, and the other phone is signed out. |
| ביטול | Cancel |
| לקבל קוד | Get a code |
| כניסה עם Google | Sign in with Google |


## `SH.lost`

**Purpose:** Sheet: phone lost or stolen.

- Defined: `prototype.html` L1118
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`
- Opened by: `SH.support (UI sheet:lost)`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| הטלפון אבד או נגנב? | Phone lost or stolen? |
| המילים מהיומן היו שמורות רק בטלפון ההוא, ולא יחזרו, חוץ ממה שייצאת. | Journal words were kept only on that phone, and won't come back, except what you exported. |
| נכנסים לחשבון בטלפון אחר, והטלפון הישן יוצא. מה שהיה שמור בו נמחק כש־Kokonada תיפתח בו עם אינטרנט, ועד אז הוא מוגן רק בנעילת המסך שלו. נכנסו עם Google? קודם מוציאים את הטלפון שאבד מחשבון Google (אבטחה › המכשירים שלך). אין טלפון אחר? אפשר לבקש מחיקה בדף באתר: [כתובת דף המחיקה]. שם מאשרים עם קוד שנשלח למייל של החשבון. | Sign in on another phone, and the old phone is signed out. What was saved on it is deleted when Kokonada next opens on it with internet, and until then it is protected only by its screen lock. Signed in with Google? First remove the lost phone from your Google account (Security › Your devices). No other phone? You can ask for deletion on the website: [deletion page address]. There you confirm with a code sent to the account email. |
| הבנתי | Got it |


## `SH.nomail`

**Purpose:** Sheet: no mail app; copy the support address and details.

- Defined: `prototype.html` L1119
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `copyaddr`, `copyinfo`, `close`
- Opened by: `A.mailrep`

**Strings** (6 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| אין כאן אפליקציית מייל. | There is no email app here. |
| אפשר להעתיק את הכתובת ואת פרטי התקלה, ולשלוח מכל מקום. בפרטים: הגרסה, דגם הטלפון וגרסת Android. בלי נתוני בריאות ובלי רגעים. | You can copy the address and the problem details, and send from anywhere. The details: version, phone model and Android version. No health data and no moments. |
| [כתובת התמיכה] | [support address] |
| להעתיק את הכתובת | Copy the address |
| להעתיק את הפרטים | Copy the details |
| סגירה | Close |


## `SH.bleloc`

**Purpose:** Sheet: strap search needs location permission on this Android version.

- Defined: `prototype.html` L1120
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `blelocok`
- Opened by: `A.ble`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| רצועה, ובגרסה הזו גם מיקום | Strap, and on this version, location too |
| ב־Android {}, חיפוש רצועה ב־Bluetooth דורש הרשאת מיקום. ההרשאה נדרשת בכל חיפוש של הרצועה, והמיקום בטלפון צריך להיות דלוק בזמן החיפוש. Kokonada לא קוראת את המיקום ולא שומרת אותו. | e.g. «ב־Android [8–11], חיפוש רצועה ב־Bluetooth דורש הרשאת מיקום. ההרשאה נדרשת בכל חיפוש של הרצו…» → On Android [8–11], searching for a Bluetooth strap needs location permission. The permission is needed every time the strap is searched for, and Location on the phone must be on while searching. Kokonada does not read or store your location. |
| לא עכשיו | Not now |
| להמשיך | Continue |


## `SH.teenhi`

**Purpose:** Sheet: notes for ages up to 18.

- Defined: `prototype.html` L1160
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`
- Opened by: `A.agego`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| עד גיל 18 | Until 18 |
| כמה הגדרות מתחילות במצב השמור יותר: Health Connect נקרא רק מהיום, בלי 90 הימים שלפני, ו־Kokonada לא מציעה להדליק תזכורת. אפשר לראות ולשנות אותן באזור האישי, תחת הגדרות עד גיל 18. | A few settings start in the more protective position: Health Connect is read only from today, without the 90 days before, and Kokonada does not suggest a reminder. You can see and change them under You, in Settings until 18. |
| אם משהו לא ברור, אפשר לשאול הורה או מבוגר שסומכים עליו. | If anything is unclear, you can ask a parent or an adult you trust. |
| הבנתי | Got it |


## `SH.teenchg`

**Purpose:** Sheet: bring 90 days of history from Health Connect (confirm).

- Defined: `prototype.html` L1161
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `thistok`
- Opened by: `A.thist`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| להביא גם 90 יום אחורה? | Also bring in 90 days back? |
| Kokonada תקרא מ־Health Connect דופק ו־HRV מ־90 הימים שלפני החיבור. הם נשמרים כמו קריאות הגוף האחרות, 90 יום, ועוזרים לבנות בסיס אישי מהר יותר. אפשר לכבות שוב בכל רגע. | Kokonada will read heart rate and HRV from Health Connect for the 90 days before connecting. They are kept like other body readings, for 90 days, and help build a personal baseline faster. You can turn this off again at any time. |
| ביטול | Cancel |
| להביא | Bring in |


## `SH.adult`

**Purpose:** Sheet: shown after turning 18, settings stay as they were.

- Defined: `prototype.html` L1162
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`

**Strings** (3 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מלאו לך 18. | You turned 18. |
| ההגדרות נשארות כמו שהן. אפשר לשנות אותן באזור האישי, תחת ההגדרות מלפני גיל 18. מה ש־Kokonada למדה נשמר מעכשיו 365 יום מהשימוש האחרון, במקום 90. אפשר לאפס אותו ב"מה Kokonada למדה". החודש והשנה שבהם מלאו 18 נמחקו מהחשבון. | Your settings stay as they are. You can change them under You, in Settings from before 18. What Kokonada learned is now kept 365 days from last use, instead of 90. You can reset it in "What Kokonada learned". The month and year you turned 18 were deleted from the account. |
| הבנתי | Got it |


## `SH.teenoff`

**Purpose:** Dialog: turn off the 90-days-back option and delete what was imported.

- Defined: `prototype.html` L1198
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `thistoff`
- Helpers used (transitively): `CQ`
- Opened by: `A.thist`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לכבות את 90 הימים אחורה? | Turn off the 90 days back? |
| מה שהובא מלפני החיבור יימחק, ולא נביא עוד נתונים מלפני החיבור. אי אפשר לשחזר את מה שנמחק. את ההרשאה להיסטוריה אפשר להסיר גם בהגדרות של Health Connect. | What was brought in from before connecting will be deleted, and nothing more from before connecting will be read. What is deleted can't be restored. You can also remove the history permission in Health Connect’s settings. |
| ביטול | Cancel |
| לכבות ולמחוק | Turn off and delete |


## `SH.stepup`

**Purpose:** Sheet: email-code step-up for sensitive actions from a new phone.

- Defined: `prototype.html` L1199; a superseded earlier definition at L1163 is dead (replaced, not wrapped)
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `acct` = `email`; `suFor` = `del`
- Other state read while rendering (truthiness / values): `suErr`, `suCode`, `suNoMail`, `eEmail`
- Fires (UI action keys, `A` key `:` arg): `subk`, `suresend`, `sunomail`, `sheet:support`, `sugo`
- Opens sheets: `support`, `{S.suBack}` (via action `subk`)
- Helpers used (transitively): `MASKM`
- Constants with text: `SUACT`, `SUE`, `SUGO`
- Opened by: `A.pwgo`, `A.export`, `A.delete`, `A.glinkgo`, `A.gunlinkgo`, `A.emgo`

**Strings** (16 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| להמשיך | Continue |
| קוד במייל | Code by email |
| הטלפון הזה נכנס לחשבון ב־[יום ושעה]. ביממה הראשונה בטלפון חדש, כדי {} צריך גם קוד שנשלח למייל: | — |
| לסגור | Close |
| אין חיבור, אז אי אפשר לשלוח קוד. אפשר לנסות שוב כשהחיבור יחזור. ביטול ההסכמה לנתוני בריאות עובד גם בלי חיבור. | There is no connection, so a code cannot be sent. You can try again when the connection is back. Withdrawing health-data consent works without a connection too. |
| השרת לא עונה כרגע, אז אי אפשר לשלוח קוד. אפשר לנסות שוב בעוד כמה דקות. ביטול ההסכמה לנתוני בריאות עובד גם עכשיו. | The server is not answering right now, so a code cannot be sent. You can try again in a few minutes. Withdrawing health-data consent works now too. |
| לשלוח קוד חדש | Send a new code |
| הקוד מהמייל | Code from the email |
| 6 ספרות. הקוד בתוקף 10 דקות, ואחרי 5 ניסיונות שגויים הוא מתבטל. | 6 digits. The code is valid for 10 minutes and is cancelled after 5 wrong tries. |
| אין לי גישה למייל | I can’t get to my email |
| אפשר לחכות עד [יום ושעה], ואז לא יהיה צורך בקוד. ביטול ההסכמה לנתוני בריאות ויציאה מהחשבון אף פעם לא צריכים קוד. {} | e.g. «אפשר לחכות עד [יום ושעה], ואז לא יהיה צורך בקוד. ביטול ההסכמה לנתוני בריאות ויציאה מהחשבון…» → You can wait until [day and time], and then no code is needed. Withdrawing health-data consent and signing out never need a code. If someone else controls the email, write to support. |
| אם מישהו אחר שולט במייל, כדאי לכתוב לתמיכה. | — |
| אם מישהו אחר שולט בחשבון Google, כדאי לאבטח אותו קודם, ואז לכתוב לתמיכה. | — |
| לפנות לתמיכה | Contact support |
| אישור | Confirm |
| ביטול | Cancel |

Via constant `SUACT` (L1142):

| Hebrew | English |
|---|---|
| למחוק את החשבון | Delete the account |
| לייצא את הנתונים | Export the data |
| להחליף סיסמה | Change password |
| להוסיף כניסה עם Google | Add Google sign-in |
| לנתק את הכניסה עם Google | Remove Google sign-in |

Via constant `SUE` (L1145):

| Hebrew | English |
|---|---|
| הקוד לא נכון. נשארו [N] ניסיונות. | That code is wrong. [N] tries left. |
| היו 5 ניסיונות שגויים, אז הקוד בוטל. אפשר לשלוח קוד חדש. | There were 5 wrong tries, so the code was cancelled. You can send a new code. |
| הקוד פג. אפשר לשלוח קוד חדש. | The code expired. You can send a new code. |
| נשלחו יותר מדי קודים. אפשר לבקש עוד קוד ב־[יום ושעה]. | Too many codes were sent. You can ask for another code on [day and time]. |
| היו יותר מדי ניסיונות שגויים, אז הפעולה הזאת חסומה עד [יום ושעה]. ביטול ההסכמה לנתוני בריאות ויציאה מהחשבון עובדים גם עכשיו. | There were too many wrong tries, so this action is blocked until [day and time]. Withdrawing health-data consent and signing out still work. |

Via constant `SUGO` (L1195):

| Hebrew | English |
|---|---|
| למחוק את החשבון | Delete the account |
| לייצא את הנתונים | Export the data |
| להחליף סיסמה | Change password |
| להוסיף כניסה עם Google | Add Google sign-in |
| לנתק את הכניסה עם Google | Remove Google sign-in |


## `SH.wdheldel`

**Purpose:** Dialog: delete health data now instead of waiting for the retention date.

- Defined: `prototype.html` L1223
- Presentation: centred dialog; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `wdheldgo`
- Opened by: `V.vault (UI sheet:wdheldel)`

**Strings** (5 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| למחוק עכשיו את נתוני הבריאות? | Delete the health data now? |
| ההסכמה כבר בוטלה. הנתונים שנשמרו יימחקו עכשיו, במקום ב־[יום ושעה]. | Consent is already withdrawn. The saved data will be deleted now, instead of on [day and time]. |
| אי אפשר לשחזר אותם. | They can't be restored. |
| ביטול | Cancel |
| למחוק | Delete |


## `SH.genres`

**Purpose:** Genres sheet: up to 3 "more of" and 3 "none of" styles (applies from the next set).

- Defined: `prototype.html` L1281
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `gLike`, `gNo`
- Fires (UI action keys, `A` key `:` arg): `close`, `glike`, `gno`
- Helpers used (transitively): `GCHIPS`
- Constants with text: `GENR` (shared)
- Opened by: `V.music (UI sheet:genres)`

**Strings** (8 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| סגנונות | Styles |
| חל מהסט הבא והלאה, עד שמשנים. אם לא בוחרים, Kokonada בוחרת מכל הסגנונות. לסט אחד בלבד אפשר לבחור ב"הסט הבא". | Applies from the next set on, until you change it. If you pick none, Kokonada picks from all styles. For one set only, choose in "Next set". |
| יותר מזה · עד 3 | More of this · up to 3 |
| בלי זה · עד 3 | Not these · up to 3 |
| הסגנונות עוברים לשירות ה־AI שמציע שירים, יחד עם הנקודות וההקשר. Kokonada לא לומדת מהם דבר. שיר יכול להיות על הגבול בין שני סגנונות, וכשהסגנון של אמן לא ידוע, השיר יכול להיכנס גם אם סימנת "בלי זה". | Styles go to the AI service that suggests songs, together with your points and context. Kokonada learns nothing from them. A song can sit on the line between two styles, and when an artist's style is unknown, the song can get in even if you marked "Not these". |
| סגירה | Close |
| בחרת 3. כדי לבחור אחר, מורידים אחד. | You chose 3. To choose another, remove one. |
| סיום | Done |


## `SH.setplan`

**Purpose:** Plan-the-next-set sheet: length, direction, genres, learning on/off.

- Defined: `prototype.html` L1287
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Value-driven variants (state field compared with literals): `lang` = `en`
- Other state read while rendering (truthiness / values): `setLen`, `gSet`, `gNo`, `noLearn`, `dir`, `gLike`
- Fires (UI action keys, `A` key `:` arg): `close`, `setlen:{m}`, `dir:{k}`, `gsetclr`, `gset`, `nolearn`
- Helpers used (transitively): `DGLY`, `DPK`, `DIRK`, `GLINE` (shared strings), `GEFF`, `GNAMES`, `GCHIPS`, `SWR`
- Constants with text: `DIRS` (shared), `GENR` (shared)
- Opened by: `V.session (UI sheet:setplan)`, `V.playing (UI sheet:setplan)`

**Strings** (15 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| אורך הסט | Set length |
| לאן הסט הולך | Where the set goes |
| הסט הבא | Next set |
| אורך | Length |
| הסט נבנה כקו אחד של אנרגיית השירים, מהשיר הראשון עד האחרון. "רך יותר" ו"חי יותר", וגם הצעה שאישרת, מזיזים את כל ההמשך מהשיר הבא. | The set is built as one line of track energy, from the first track to the last. "Softer" and "Livelier", and an offer you confirmed, move the whole rest of it from the next track. |
| סגנונות לסט הבא · עד 3 | Styles for the next set · up to 3 |
| סגירה | Close |
| {} דק׳ | — |
| כמו בהגדרות | As in settings |
| רק לסט הבא. ההגדרות לא משתנות. | For the next set only. Your settings stay the same. |
| כמו בהגדרות: {} | As in settings: {} |
| מה שסימנת ב"בלי זה" בהגדרות לא זמין כאן. | What you marked "Not these" in settings is not available here. |
| לא ללמוד מהסט הבא | Don't learn from the next set |
| הסט מתנגן כרגיל, והכפתורים וההצעות עובדים, אבל מה שקורה בו לא נכנס למה ש־Kokonada למדה. | The set plays as usual, and the buttons and offers work, but nothing in it goes into what Kokonada has learned. |
| לשמור לסט הבא | Save for the next set |


## `SH.lrnreset`

**Purpose:** Dialog: reset everything Kokonada learned.

- Defined: `prototype.html` L1293
- Presentation: centred dialog (in render()'s centred list); scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Fires (UI action keys, `A` key `:` arg): `close`, `lrnresetgo`
- Helpers used (transitively): `CQ`
- Opened by: `V.learned (UI sheet:lrnreset)`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לאפס את כל מה ש־Kokonada למדה? | Reset everything Kokonada has learned? |
| הסטים הבאים יתחילו מברירת המחדל, כמו בפעם הראשונה. הרגעים בארכיון נשארים. אי אפשר לשחזר את מה שנלמד. | Your next sets will start from the defaults, like the first time. The moments in your archive stay. What was learned can't be restored. |
| ביטול | Cancel |
| לאפס | Reset |


## `SH.emchg`

**Purpose:** Change-email sheet (code sent to the new address).

- Defined: `prototype.html` L1340
- Presentation: bottom sheet; scrim tap closes it (`close`), except while `S.delState==="busy"` or `S.mdelBusy`
- Other state read while rendering (truthiness / values): `ecErr`, `ecStep`, `ecNew`, `ecCode`, `ecBusy`, `eEmail`, `ecCur`
- Fires (UI action keys, `A` key `:` arg): `close`, `emok`, `emback`, `emgo`
- Opens sheets: `stepup` (via action `emgo→SUGATE`)
- Constants with text: `ECERR`
- Opened by: `A.sucheck`, `V.you (UI sheet:emchg)`

**Strings** (14 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| החלפת מייל | Change email |
| סגירה | Close |
| שלחנו קוד של 6 ספרות אל | We sent a 6-digit code to |
| . הקוד בתוקף 10 דקות. | . The code is valid for 10 minutes. |
| הקוד מהמייל | Code from the email |
| מחליפים… | Changing… |
| להחליף מייל | Change email |
| לתקן את המייל | Fix the email |
| המייל עכשיו: | Current email: |
| סיסמה נוכחית | Current password |
| מייל חדש | New email |
| נשלח קוד לכתובת החדשה. אחרי ההחלפה כל טלפון אחר והאתר יצאו מהחשבון, ולכתובת הישנה יישלח מייל שאפשר לבטל ממנו את ההחלפה במשך 7 ימים. | We'll send a code to the new address. After the change, every other phone and the website are signed out, and the old address gets an email that can undo the change for 7 days. |
| שולחים… | Sending… |
| לשלוח קוד | Send code |

Via constant `ECERR` (L1339):

| Hebrew | English |
|---|---|
| הסיסמה הנוכחית לא נכונה. | The current password is wrong. |
| המייל החדש לא נראה תקין. | The new email doesn't look right. |
| זה כבר המייל של החשבון. | This is already the account's email. |
| אין חיבור לאינטרנט. המייל לא הוחלף. | No internet connection. The email was not changed. |
| הקוד לא נכון. אפשר לנסות שוב. | The code is wrong. You can try again. |


