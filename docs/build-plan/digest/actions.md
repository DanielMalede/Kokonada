# Actions: every key of `A` in `prototype.html`

Digest of the `A={...}` table plus every later `A.x=`, `Object.assign(A,{...})` and wrapper loop. Counts: **188 action keys**.

How an action runs: a button renders `data-a="name"` or `data-a="name:arg"`; the single click handler (`APP.addEventListener('click',...)`, L829) splits at the first `:` and calls `A[name](arg, event)`. Nothing else dispatches. Navigation is `go(screen, extra)` (it clears pending timers, sets `S.sheet=null`, applies `extra`, sets `S.prev=S.scr` and `S.scr=screen`, then `render()`); sheets are opened by setting `S.sheet`. `later(fn, ms)` queues a timer that `go()` cancels. `toast(msg)` shows a message (for `max(4, msg.length/14)` seconds). Wrapped actions: 31 keys are defined more than once, and every later definition wraps the earlier one, (`const _x=A.key; A.key=(...)=>{...; _x(...)}`); the section lists each wrapper line and what it adds, and the facts below are the union.

Per action: signature, where defined, the `S` fields it writes (`(.push())` etc. marks a mutation, `(nested)` a write inside an object), navigation (`go()` and `S.scr=`), sheets opened/closed, other actions it calls (`A.x(...)`), helper functions with side effects, delayed steps, state it reads, who fires it, the arguments seen in the UI, and its Hebrew strings with English (toasts first, then other text it writes into state or shows). `{}` and `—` mean the same as in `screens.md`. Some actions are called from render overlays or only from other actions; the "Fired from UI by" line says so.

Dynamic arguments (`key:{expr}`) expand at runtime; the domains are in `README.md` ("Dynamic action arguments").

## `A.go`

- Defined: `prototype.html` L723 as a property of `const A={…}`; signature `(a)`
- Writes state: nothing directly
- Navigates: `{a}` (via `go()` / `S.scr=`)
- Fired from UI by: `V.onb`, `V.connect`, `V.session`, `V.genesis`, `V.playing`, `V.receipt`, `V.body`, `V.archive`, `V.you`, `V.music`, `V.vault`, `V.doc`, `V.delpend`, `V.about`, `V.notif`, `V.teen`, `V.learned`, `SH.rights`, `V.remote`, `V.email`
- Args seen in UI: `age`, `session`, `you`, `playing`, `receipt`, `archive`, `music`, `teen`, `vault`, `about`, `notif`, `learned`, `{S.docBack}`


## `A.agewdgo`

- Defined: `prototype.html` L724 as a property of `const A={…}`; signature `()`; later wrapped at L1209 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `preDel`, `delFromAge`, `sheet`
- Opens sheet: `del`
- Wrapper L1209 (`(...a)`) adds: guards/branching only, no new writes
- Reads: `health`, `consentGiven`, `offline`, `newPhone`, `srvDownMode`
- Fired from UI by: `SH.agewd`


## `A.wdretry`

- Defined: `prototype.html` L725 as a property of `const A={…}`; signature `()`
- Writes state: nothing directly
- Reads: `offline`
- Fired from UI by: `V.vault`

Toasts:

| Hebrew | English |
|---|---|
| אין חיבור כרגע. ננסה שוב כשהחיבור יחזור. | No connection right now. We'll try again when the connection is back. |
| ביטול ההסכמה עוד לא התקבל בשרת. ננסה שוב לבד. | The server hasn't received the withdrawal yet. We'll try again on our own. |


## `A.bgjob`

- Defined: `prototype.html` L726 as a property of `const A={…}`; signature `()`
- Writes state: nothing directly
- Fired from UI by: UNCLEAR: no screen, sheet, helper or action references this key (dead code, or reached only through a computed name or a test hook); grep `'bgjob'`


## `A.delundo`

- Defined: `prototype.html` L727 as a property of `const A={…}`; signature `()`
- Writes state: `delPend`, `delFromAge`, `health`, `consentGiven`
- Navigates: `vault` (via `go()` / `S.scr=`)
- Reads: `preDel`
- Fired from UI by: `V.delpend`

Toasts:

| Hebrew | English |
|---|---|
| המחיקה בוטלה. שום דבר לא נמחק. ההסכמה לנתוני בריאות עדיין פעילה, ומקורות הגוף מנותקים עד לחיבור מחדש. | Deletion cancelled. Nothing was deleted. Your health data consent is still active, and body data stays disconnected until you reconnect. |
| המחיקה בוטלה. שום דבר לא נמחק. | Deletion cancelled. Nothing was deleted. |


## `A.delnow`

- Defined: `prototype.html` L728 as a property of `const A={…}`; signature `()`
- Writes state: `delErr`, `delBusy`, `scr`, `endNote`
- Navigates: `age` (via `go()` / `S.scr=`)
- Delayed steps (`later(fn, ms)`): `1800`
- Reads: `srvFail`, `lang`, `ntfPerm`, `light`, `offline`, `reduced`, `coachDone`
- Fired from UI by: `V.delpend`

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| החשבון נמחק. | The account was deleted. |


## `A.doc`

- Defined: `prototype.html` L729 as a property of `const A={…}`; signature `(a)`
- Writes state: `doc`, `docBack`
- Navigates: `doc` (via `go()` / `S.scr=`)
- Reads: `scr`, `docBack`
- Fired from UI by: `V.age`, `V.signin`, `V.consent`, `V.you`, `V.about`, `V.hcentry`, `SH.polchg`, `SH.termschg`
- Called from other actions: `A.bgtog`
- Args seen in UI: `privacy`, `terms`, `what`, `licenses`, `a11y`


## `A.tab`

- Defined: `prototype.html` L730 as a property of `const A={…}`; signature `(a)`
- Writes state: nothing directly
- Navigates: `{a}` (via `go()` / `S.scr=`)
- Fired from UI by: `V.session`, `V.playing`, `V.receipt`, `V.body`, `V.archive`
- Args seen in UI: `{k}`


## `A.back`

- Defined: `prototype.html` L731 as a property of `const A={…}`; signature `()`
- Writes state: nothing directly
- Navigates: `{S.youBack}`, `session` (via `go()` / `S.scr=`)
- Reads: `youBack`
- Fired from UI by: `V.you`
- Args seen in UI: `you`


## `A.onbnext`

- Defined: `prototype.html` L732 as a property of `const A={…}`; signature `()`
- Writes state: `onb` (++)
- Navigates: `age` (via `go()` / `S.scr=`)
- Reads: `onb`
- Fired from UI by: `V.onb`


## `A.agego`

- Defined: `prototype.html` L733 as a property of `const A={…}`; signature `()`; later wrapped at L1186 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `endNote`, `minor`
- Navigates: `blocked`, `signin` (via `go()` / `S.scr=`)
- Wrapper L1186 (`(...a)`) adds: writes `tHist`, `sheet`; opens sheet `teenhi`
- Reads: `by`, `bm`, `minor`, `scr`
- Fired from UI by: `V.age`


## `A.pwgo`

- Defined: `prototype.html` L734 as a property of `const A={…}`; signature `()`; later wrapped at L1183 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `pcErr`, `pcBusy`, `sheet`, `pcCur`, `pcNew`
- Closes the open sheet (`S.sheet=null`)
- Via helper `SUGATE()` (L1146): writes `_suOk` (=(nested)), `suFor`, `suBack`, `suErr`, `suCode`, `suNoMail`, `sheet`; opens `stepup`
- Delayed steps (`later(fn, ms)`): `900`
- Wrapper L1183 (`(...a)`) adds: guards/branching only, no new writes; helpers called: `WEAK`, `SUGATE`
- Reads: `offline`, `pcNew`, `eEmail`, `eWrong`
- Fired from UI by: `SH.pwchg`
- Called from other actions: `A.sucheck`

Toasts:

| Hebrew | English |
|---|---|
| הסיסמה הוחלפה. מכשירים אחרים יצאו מהחשבון. | Password changed. Other devices were signed out. |


## `A.pcshow`

- Defined: `prototype.html` L735 as a property of `const A={…}`; signature `()`
- Writes state: `pcCurShow`
- Reads: `pcCurShow`
- Fired from UI by: `SH.pwchg`


## `A.pwforgot`

- Defined: `prototype.html` L736 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `eMode`, `eStep`, `eErr`, `eFb`, `eLockMail`, `eRet`, `eEmail`
- Navigates: `email` (via `go()` / `S.scr=`)
- Closes the open sheet (`S.sheet=null`)
- Reads: `eEmail`
- Fired from UI by: `SH.pwchg`, `SH.del`, `SH.notme2`


## `A.erelog`

- Defined: `prototype.html` L737 as a property of `const A={…}`; signature `()`
- Writes state: `eMode`, `eStep`, `eErr`, `eFb`, `ePw`, `eLockMail`, `eRet`, `eEmail`
- Navigates: `email` (via `go()` / `S.scr=`)
- Reads: `scr`, `eEmail`
- Fired from UI by: `V.vault`


## `A.eback`

- Defined: `prototype.html` L738 as a property of `const A={…}`; signature `()`
- Writes state: `eLockMail`, `eRet`
- Navigates: `{r}` (via `go()` / `S.scr=`)
- Reads: `eRet`
- Fired from UI by: `V.email`


## `A.emailgo`

- Defined: `prototype.html` L739 as a property of `const A={…}`; signature `(m)`
- Writes state: `termsNag`, `eMode`, `eStep`, `eErr`, `eFb`, `eBusy`, `eLockMail`, `eRet`
- Navigates: `email` (via `go()` / `S.scr=`)
- Reads: `terms`
- Fired from UI by: `V.signin`
- Args seen in UI: `signup`, `login`


## `A.emode`

- Defined: `prototype.html` L740 as a property of `const A={…}`; signature `(m)`
- Writes state: `eMode`, `eStep`, `eErr`, `eFb`, `eBusy`
- Fired from UI by: `V.email`
- Args seen in UI: `reset`, `signup`, `login`


## `A.estep`

- Defined: `prototype.html` L741 as a property of `const A={…}`; signature `(v)`
- Writes state: `eStep`, `eErr`, `eCode`
- Fired from UI by: `V.email`
- Args seen in UI: `form`


## `A.epwshow`

- Defined: `prototype.html` L742 as a property of `const A={…}`; signature `()`
- Writes state: `ePwShow`
- Reads: `ePwShow`
- Fired from UI by: `V.email`, `SH.pwchg`


## `A.esubmit`

- Defined: `prototype.html` L743 as a property of `const A={…}`; signature `()`
- Writes state: `eFb`, `eErr`, `eBusy`, `eUnverNote`, `acct`, `eRet`, `eLockMail`, `authExp`, `eNpw`, `ePw`, `eMode`, `eStep`
- Navigates: `{r}`, `connect` (via `go()` / `S.scr=`)
- Delayed steps (`later(fn, ms)`): `900`
- Reads: `eBusy`, `eMode`, `eEmail`, `ePw`, `eNpw`, `offline`, `eLimit`, `failSign`, `eWrong`, `eUnver`, `eRet`
- Fired from UI by: `V.email`

Toasts:

| Hebrew | English |
|---|---|
| הכניסה הושלמה. הבקשה נשלחת. | Signed in. Sending the request. |
| הכניסה הושלמה. | Signed in. |
| הסיסמה נשמרה. כל המכשירים יצאו מהחשבון, אפשר להיכנס עם הסיסמה החדשה. | Password saved. All devices were signed out. You can sign in with the new password. |


## `A.ecode`

- Defined: `prototype.html` L754 as a property of `const A={…}`; signature `()`
- Writes state: `eErr`, `eBusy`, `eTries`, `eLockedCode`, `eCode`, `eMode`, `eStep`, `eNpw`, `eFb`, `acct`
- Navigates: `connect` (via `go()` / `S.scr=`)
- Delayed steps (`later(fn, ms)`): `700`
- Reads: `eBusy`, `offline`, `eExpired`, `eStale`, `eCode`, `eTries`, `eMode`, `eUnverNote`
- Fired from UI by: `V.email`

Toasts:

| Hebrew | English |
|---|---|
| החשבון אומת. | Account verified. |
| החשבון נוצר. | Account created. |


## `A.eresend`

- Defined: `prototype.html` L757 as a property of `const A={…}`; signature `()`
- Writes state: `eErr`, `eExpired`, `eStale`
- Reads: `offline`, `eLimit`, `eSends`
- Fired from UI by: `V.email`

Toasts:

| Hebrew | English |
|---|---|
| שלחנו קוד חדש. הקוד הקודם כבר לא בתוקף. | We sent a new code. The previous code no longer works. |


## `A.terms`

- Defined: `prototype.html` L758 as a property of `const A={…}`; signature `()`
- Writes state: `terms`, `termsNag`
- Reads: `terms`
- Fired from UI by: `V.signin`


## `A.agec`

- Defined: `prototype.html` L759 as a property of `const A={…}`; signature `()`
- Writes state: `ageOk`
- Reads: `ageOk`
- Fired from UI by: `V.age`


## `A.lastset`

- Defined: `prototype.html` L760 as a property of `const A={…}`; signature `()`; later wrapped at L1367 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `genFail`, `set`, `setFrom`, `playing`, `pos`
- Navigates: `playing` (via `go()` / `S.scr=`)
- Via helper `RESETSET()` (L1362): writes `bgStopped`, `fitVol`, `fitAnsVol`, `tk`, `_capNote`, `offerN`, `offerNo`, `shifts`, `fitAns`, `why`, `whyDone`, `afterDone`, `afterTaps`, `afterMode`, `_tb`, `trail`, `steerWait`, `steerIdx`, `steerNow`, `steerLast`, `offer`, `offerDir`, `_offerSeen`, `_pendStart`, `dirSoft`, `_el`
- Wrapper L1367 (`(...x)`) adds: writes `_pendPlan`, `cur`, `ti`, `tk`; toasts 2 more; helpers called: `RESETSET`
- Reads: `offline`, `srvDownMode`, `_lastPlan`, `fitSkip`
- Fired from UI by: `V.session`, `V.genesis`

Toasts:

| Hebrew | English |
|---|---|
| מנגנים את הסט האחרון | Playing your last set |
| אין חיבור. אפשר להמשיך את הסט כשהחיבור יחזור. | No connection. You can continue the set when the connection is back. |
| השרת לא עונה. אפשר להמשיך את הסט כשהוא יחזור. | The server isn't answering. You can continue the set when it's back. |


## `A.resume`

- Defined: `prototype.html` L761 as a property of `const A={…}`; signature `()`
- Writes state: `playState`
- Fired from UI by: `V.session`, `V.playing`, `V.body`, `V.archive`

Toasts:

| Hebrew | English |
|---|---|
| המוזיקה ממשיכה במכשיר הזה | Music continues on this device |


## `A.remind`

- Defined: `prototype.html` L762 as a property of `const A={…}`; signature `()`
- Writes state: `remind`
- Reads: `remind`
- Fired from UI by: UNCLEAR: no screen, sheet, helper or action references this key (dead code, or reached only through a computed name or a test hook); grep `'remind'`


## `A.atab`

- Defined: `prototype.html` L763 as a property of `const A={…}`; signature `(a)`
- Writes state: `archTab`
- Fired from UI by: `V.archive`
- Args seen in UI: `moments`, `insights`


## `A.pickm`

- Defined: `prototype.html` L764 as a property of `const A={…}`; signature `(i)`
- Writes state: `taps` (.splice(), .shift(), .push()), `hasMood`, `lastMood`
- Reads: `taps`
- Fired from UI by: `SH.pick`
- Args seen in UI: `{i}`


## `A.archretry`

- Defined: `prototype.html` L765 as a property of `const A={…}`; signature `()`
- Writes state: `archState`
- Delayed steps (`later(fn, ms)`): `1200`
- Fired from UI by: `V.archive`


## `A.savem`

- Defined: `prototype.html` L766 as a property of `const A={…}`; signature `()`; later wrapped at L1369, L1393 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `pending`, `firstRun`, `coachDone`, `lastMood`, `taps`
- Wrapper L1369 (`(...x)`) adds: writes `_pTaps`; toasts 1 more
- Wrapper L1393 (`(...x)`) adds: writes `myMoms` (.unshift()), `_momN`
- Reads: `offline`, `pending`, `diskFull`, `srvDownMode`, `_pTaps`, `taps`, `act`, `myMoms`, `_momN`
- Fired from UI by: `V.session`
- Called from other actions: `A.savemg`

Toasts:

| Hebrew | English |
|---|---|
| הרגע נשמר במכשיר ויעלה לארכיון כשהחיבור יחזור. | Moment saved on the device. It goes to the archive when the connection is back. |
| הרגע נשמר בארכיון, בלי מוזיקה | Moment saved to the archive, without music |
| אין מקום בטלפון, הרגע לא נשמר. | No space on the phone. The moment wasn't saved. |

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| היום | Today |
| רגע של צהריים | A midday moment |
| ידני{} | — |
| נשמר בלי מוזיקה. | Saved without music. |


## `A.relogin`

- Defined: `prototype.html` L767 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `endNote`
- Navigates: `age` (via `go()` / `S.scr=`)
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.expired`

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| הכניסה פגה. צריך להיכנס שוב. | — |


## `A.google`

- Defined: `prototype.html` L768 as a property of `const A={…}`; signature `()`
- Writes state: `termsNag`, `signBusy`, `signErr`, `acct`
- Navigates: `connect` (via `go()` / `S.scr=`)
- Delayed steps (`later(fn, ms)`): `1200`
- Reads: `terms`, `failSign`, `offline`
- Fired from UI by: `V.signin`

Toasts:

| Hebrew | English |
|---|---|
| נכנסת עם Google | Signed in with Google |


## `A.spotify`

- Defined: `prototype.html` L769 as a property of `const A={…}`; signature `()`; later wrapped at L903 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `spDenied`, `spWait`
- Opens sheet: `spotify`
- Wrapper L903 (`(...a)`) adds: writes `_recOk`; opens sheet `spreconn`, `spnotlisted`
- Reads: `_recOk`, `spMarked`, `sheet`, `spNotListed`, `offline`
- Fired from UI by: `V.connect`, `V.you`, `V.music`, `SH.spotify`
- Called from other actions: `A.well`, `A.spreconngo`


## `A.spgo`

- Defined: `prototype.html` L769 as a property of `const A={…}`; signature `()`
- Writes state: `spWait`, `spNoAns`, `spDenied`, `sheet`, `spotOk`, `spotify`
- Closes the open sheet (`S.sheet=null`)
- Delayed steps (`later(fn, ms)`): `1600`
- Reads: `offline`, `sheet`, `spDeny`, `spSlow`, `spotify`
- Fired from UI by: `SH.spotify`

Toasts:

| Hebrew | English |
|---|---|
| Spotify מחוברת | Spotify connected |


## `A.spotoff`

- Defined: `prototype.html` L770 as a property of `const A={…}`; signature `()`; later wrapped at L1371 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `spotOk`, `spotify`, `set`
- Closes the open sheet (`S.sheet=null`)
- Wrapper L1371 (`(...x)`) adds: writes `spotOff`, `playing`
- Reads: `offline`
- Fired from UI by: `SH.spotoff`

Toasts:

| Hebrew | English |
|---|---|
| Spotify נותקה במכשיר. הניתוק בשרת יושלם כשהחיבור יחזור. | Spotify disconnected on the device. The server side completes when the connection is back. |
| Spotify נותקה, והמוזיקה נעצרה | Spotify disconnected, and the music stopped |


## `A.ble`

- Defined: `prototype.html` L771 as a property of `const A={…}`; signature `()`; later wrapped at L1128, L1375 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `ble`, `sheet`, `_blePicked`, `bleTry` (++), `bleOn`
- Opens sheet: `blepick`
- Delayed steps (`later(fn, ms)`): `1800`
- Wrapper L1128 (`(...a)`) adds: opens sheet `bleloc`
- Wrapper L1375 (`(...x)`) adds: toasts 1 more
- Reads: `btOff`, `_blePicked`, `bleTry`, `oldAndroid`, `_locOk`, `wdPend`
- Fired from UI by: `V.connect`, `V.playing`, `V.you`
- Called from other actions: `A.blepicked`, `A.blelocok`

Toasts:

| Hebrew | English |
|---|---|
| הרצועה מחוברת | The strap is connected |

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| Bluetooth כבוי. אפשר להדליק אותו בהגדרות הטלפון. | — |
| מחפש רצועה בקרבת מקום… | — |
| לא נמצאה רצועה. כדאי לוודא שהיא על החזה ולנסות שוב. | — |


## `A.why`

- Defined: `prototype.html` L772 as a property of `const A={…}`; signature `()`
- Writes state: `whyOpen`
- Reads: `whyOpen`
- Fired from UI by: `V.connect`


## `A.moodonly`

- Defined: `prototype.html` L773 as a property of `const A={…}`; signature `()`
- Writes state: `health`
- Navigates: `session` (via `go()` / `S.scr=`)
- Fired from UI by: UNCLEAR: no screen, sheet, helper or action references this key (dead code, or reached only through a computed name or a test hook); grep `'moodonly'`

Toasts:

| Hebrew | English |
|---|---|
| מתחילים רק עם מצב הרוח | Starting with just your mood |


## `A.consent`

- Defined: `prototype.html` L774 as a property of `const A={…}`; signature `(a)`
- Writes state: `consentFrom`
- Navigates: `consent` (via `go()` / `S.scr=`)
- Fired from UI by: `V.body`, `V.vault`, `V.doc`, `SH.context`
- Called from other actions: `A.hclink`, `A.glink`
- Args seen in UI: `body`, `you`, `session`


## `A.hclink`

- Defined: `prototype.html` L775 as a property of `const A={…}`; signature `()`; later wrapped at L1375 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `consentIntent`, `consentFrom`, `sheet`
- Opens sheet: `os`
- Calls actions: `A.consent`
- Wrapper L1375 (`(...x)`) adds: toasts 1 more
- Reads: `consentGiven`, `scr`, `wdPend`
- Fired from UI by: `V.connect`, `V.you`


## `A.glink`

- Defined: `prototype.html` L776 as a property of `const A={…}`; signature `()`; later wrapped at L1375 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `consentIntent`, `sheet`, `gDenied`, `garmin`, `hc`, `health`
- Navigates: `{S.consentFrom}` (via `go()` / `S.scr=`)
- Opens sheet: `garmin`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.consent`
- Delayed steps (`later(fn, ms)`): `1600`
- Wrapper L1375 (`(...x)`) adds: toasts 1 more
- Reads: `wdPend`, `consentGiven`, `scr`, `offline`, `sheet`, `gDeny`, `health`, `hc`, `consentFrom`
- Fired from UI by: `V.connect`, `V.you`, `V.vault`, `SH.garmin`
- Called from other actions: `A.consentYes`

Toasts:

| Hebrew | English |
|---|---|
| אפשר לחבר מחדש אחרי שביטול ההסכמה יושלם. | You can reconnect after the withdrawal completes. |
| Garmin Connect מחובר. הנתונים הראשונים יגיעו אחרי הסנכרון הבא של השעון. | Garmin Connect connected. The first data arrives after the watch's next sync. |


## `A.bleoff`

- Defined: `prototype.html` L777 as a property of `const A={…}`; signature `()`
- Writes state: `bleOn`, `bleLost`
- Fired from UI by: `V.you`

Toasts:

| Hebrew | English |
|---|---|
| הרצועה נותקה. Garmin Connect ו־Health Connect לא משתנים. | Strap disconnected. Garmin Connect and Health Connect are not affected. |


## `A.hcdiscgo`

- Defined: `prototype.html` L778 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `hc`, `health`
- Closes the open sheet (`S.sheet=null`)
- Reads: `garmin`, `bleOn`
- Fired from UI by: `SH.hcdisc`

Toasts:

| Hebrew | English |
|---|---|
| Health Connect נותק, והנתונים שהגיעו ממנו נמחקו. | Health Connect disconnected, and the data that came from it was deleted. |


## `A.gcheck`

- Defined: `prototype.html` L779 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `garmin`, `health`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.garmin`

Toasts:

| Hebrew | English |
|---|---|
| Garmin Connect מחובר. | Garmin Connect connected. |


## `A.gcancel`

- Defined: `prototype.html` L780 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `garmin`
- Closes the open sheet (`S.sheet=null`)
- Reads: `garmin`
- Fired from UI by: `SH.garmin`


## `A.gdiscgo`

- Defined: `prototype.html` L781 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `garmin`, `health`
- Closes the open sheet (`S.sheet=null`)
- Reads: `gDiscFail`, `offline`, `bleOn`
- Fired from UI by: `SH.gdisc`

Toasts:

| Hebrew | English |
|---|---|
| הניתוק לא הושלם. ננסה שוב. | Disconnecting didn't finish. We'll try again. |
| Garmin Connect נותק במכשיר. הניתוק יישלח כשהחיבור יחזור. | Garmin Connect disconnected on the device. The disconnect is sent when the connection is back. |
| Garmin Connect נותק, והנתונים שהגיעו ממנו נמחקו. | Garmin Connect disconnected, and the data that came from it was deleted. |


## `A.consentNo`

- Defined: `prototype.html` L782 as a property of `const A={…}`; signature `()`
- Writes state: `consentErr`
- Navigates: `connect`, `{S.consentFrom}` (via `go()` / `S.scr=`)
- Reads: `consentFrom`
- Fired from UI by: `V.consent`


## `A._cn`

- Defined: `prototype.html` L783 as a property of `const A={…}`; signature `()`
- Writes state: nothing directly
- Navigates: `connect`, `{S.consentFrom}` (via `go()` / `S.scr=`)
- Reads: `consentFrom`
- Fired from UI by: UNCLEAR: no screen, sheet, helper or action references this key (dead code, or reached only through a computed name or a test hook); grep `'_cn'`


## `A.consentYes`

- Defined: `prototype.html` L784 as a property of `const A={…}`; signature `()`; later wrapped at L1375 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `submitting`, `consentErr`, `consentGiven`, `sheet`
- Opens sheet: `os`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.glink`
- Delayed steps (`later(fn, ms)`): `900`
- Wrapper L1375 (`(...x)`) adds: toasts 1 more
- Reads: `offline`, `consentIntent`, `wdPend`
- Fired from UI by: `V.consent`


## `A.osAllow`

- Defined: `prototype.html` L785 as a property of `const A={…}`; signature `()`
- Writes state: `health`, `hc`, `hcDenied`, `sheet`
- Navigates: `{S.consentFrom}` (via `go()` / `S.scr=`)
- Closes the open sheet (`S.sheet=null`)
- Reads: `consentFrom`
- Fired from UI by: `SH.os`

Toasts:

| Hebrew | English |
|---|---|
| Health Connect מחובר | Health Connect connected |


## `A.osDeny`

- Defined: `prototype.html` L786 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `hcDenied`
- Navigates: `{S.consentFrom}` (via `go()` / `S.scr=`)
- Closes the open sheet (`S.sheet=null`)
- Reads: `consentFrom`
- Fired from UI by: `SH.os`


## `A.plate`

- Defined: `prototype.html` L787 as a property of `const A={…}`; signature `(a,e)`; later wrapped at L971 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `taps` (.shift(), .push()), `hasMood`, `lastMood`
- Wrapper L971 (`(...a)`) adds: writes `sheet`; opens sheet `pick`
- Reads: `taps`, `sr`
- Fired from UI by: `V.session`


## `A.undo`

- Defined: `prototype.html` L789 as a property of `const A={…}`; signature `()`
- Writes state: `taps` (.pop()), `lastMood`
- Reads: `taps`
- Fired from UI by: `V.session`


## `A.clear`

- Defined: `prototype.html` L790 as a property of `const A={…}`; signature `()`
- Writes state: `lastMood`, `taps`
- Fired from UI by: `V.session`


## `A.sheet`

- Defined: `prototype.html` L791 as a property of `const A={…}`; signature `(a)`; later wrapped at L1357 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `glErr`, `glBusy`, `wdStep`, `wdErr`, `delState`
- Opens sheet: `{a}`
- Wrapper L1357 (`(a)`) adds: writes `ecStep`, `ecErr`, `ecCur`, `ecNew`, `ecCode`, `ecBusy`
- Fired from UI by: `V.session`, `V.playing`, `V.receipt`, `V.you`, `V.music`, `V.vault`, `V.about`, `V.update`, `V.termsno`, `V.learned`, `SH.mdelc`, `SH.share`, `SH.photodeny`, `SH.support`, `SH.stepup`, `V.remote`
- Args seen in UI: `context`, `pick`, `setplan`, `trackfull`, `upnext`, `aireport`, `spotoff`, `gdisc`, `hcdisc`, `pwchg`, `emchg`, `gunlink`, `glinkacct`, `logout`, `lang`, `genres`, `withdraw`, `agewd`, `notme`, `rights`, `del`, `wdheldel`, `support`, `termschg`, `lrnreset`, `moment`, `share`, `lost`


## `A.close`

- Defined: `prototype.html` L792 as a property of `const A={…}`; signature `()`; later wrapped at L1208 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `_bioFor`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.ntfno`, `A.hcbgno`, `A.bgno`
- Wrapper L1208 (`(...a)`) adds: calls `A.subk`
- Reads: `sheet`
- Fired from UI by: `SH.context`, `SH.upnext`, `SH.moment`, `SH.pmoment`, `SH.pwchg`, `SH.spotify`, `SH.logout`, `SH.withdraw`, `SH.del`, `SH.pick`, `SH.share`, `SH.spotoff`, `SH.polchg`, `SH.exp`, `SH.garmin`, `SH.hcdisc`, `SH.gdisc`, `SH.agewd`, `SH.glinkacct`, `SH.gunlink`, `SH.support`, `SH.rights`, `SH.nopremium`, `SH.spnotlisted`, `SH.spreconn`, `SH.trackfull`, `SH.notme`, `SH.blepick`, `SH.aireport`, `SH.agepk` … (+15)


## `A.act`

- Defined: `prototype.html` L793 as a property of `const A={…}`; signature `(a)`
- Writes state: `act`
- Reads: `act`
- Fired from UI by: `SH.context`
- Args seen in UI: `{a}`


## `A.well`

- Defined: `prototype.html` L794 as a property of `const A={…}`; signature `()`; later wrapped at L905 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `spotify`
- Calls actions: `A.spotify`
- Wrapper L905 (`(...a)`) adds: writes `sheet`; opens sheet `nopremium`
- Reads: `spotOk`, `spotify`
- Fired from UI by: `V.session`

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| במוצר: פותח את Spotify בחנות | In the product: opens Spotify in the store |
| במוצר: מסביר את האפשרויות בלי Premium | In the product: explains the options without Premium |
| המוזיקה עברה למכשיר הזה | The music moved to this device |


## `A.tune`

- Defined: `prototype.html` L795 as a property of `const A={…}`; signature `()`; later wrapped at L972, L1364 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `gen`, `genFail`, `set`, `playing`, `pos`, `playState`, `firstRun`
- Navigates: `genesis`, `playing` (via `go()` / `S.scr=`)
- Closes the open sheet (`S.sheet=null`)
- Delayed steps (`later(fn, ms)`): `i*1100`, `2700`, `3300`, `4200`
- Wrapper L972 (`(...a)`) adds: writes `genWhy`, `genSlow`, `genReady`, `offline`
- Wrapper L1364 (`(...x)`) adds: writes `_pendPlan`
- Reads: `failGen`, `playState`, `genMode`, `scr`, `dir`, `setLen`, `gSet`, `noLearn`
- Fired from UI by: `V.session`, `V.genesis`, `V.playing`


## `A.pp`

- Defined: `prototype.html` L796 as a property of `const A={…}`; signature `()`
- Writes state: `playing`
- Reads: `playing`
- Fired from UI by: `V.session`, `V.playing`, `V.body`, `V.archive`


## `A.next`

- Defined: `prototype.html` L797 as a property of `const A={…}`; signature `()`; later wrapped at L1295 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `ti`, `pos`
- Via helper `TB()` (L1294): writes `_pendStart`, `offer`, `offerNo`, `trail` (.push()), `_capNote`, `_offerSeen`, `steerNow`, `steerWait`, `steerIdx`
- Via helper `SETEND()` (L1234): writes `playState`, `offer`, `_pendStart`
- Wrapper L1295 (`(...x)`) adds: writes `tk`; toasts 2 more; helpers called: `TB`, `PLANN`, `SETEND`
- Reads: `ti`, `set`, `playState`, `tk`, `scr`, `offline`
- Fired from UI by: `V.playing`

Toasts:

| Hebrew | English |
|---|---|
| אין חיבור. השיר הבא מהסט שכבר נטען. | No connection. The next song is from the set already loaded. |
| הדילוג משנה רק את הסט הזה. | Skipping changes only this set. |

Via helper `TB()` (L1294), text it writes:

| Hebrew | English |
|---|---|
| הוצע כוונון לפי הדופק ולא נענה. הסט נשאר כמו שהוא. | Tuning by heart rate was offered and not answered. The set stays as it is. |
| זו הייתה ההצעה השנייה. בסט הזה אין עוד הצעות, ו"רך יותר" ו"חי יותר" זמינים תמיד. | That was the second offer. There are no more offers in this set, and "Softer" and "Livelier" are always there. |


## `A.prev`

- Defined: `prototype.html` L798 as a property of `const A={…}`; signature `()`; later wrapped at L1296 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `pos`, `ti`
- Via helper `TB()` (L1294): writes `_pendStart`, `offer`, `offerNo`, `trail` (.push()), `_capNote`, `_offerSeen`, `steerNow`, `steerWait`, `steerIdx`
- Wrapper L1296 (`(...x)`) adds: writes `tk`; helpers called: `TB`
- Reads: `pos`, `ti`, `tk`
- Fired from UI by: `V.playing`

Via helper `TB()` (L1294), text it writes:

| Hebrew | English |
|---|---|
| הוצע כוונון לפי הדופק ולא נענה. הסט נשאר כמו שהוא. | Tuning by heart rate was offered and not answered. The set stays as it is. |
| זו הייתה ההצעה השנייה. בסט הזה אין עוד הצעות, ו"רך יותר" ו"חי יותר" זמינים תמיד. | That was the second offer. There are no more offers in this set, and "Softer" and "Livelier" are always there. |


## `A.resync`

- Defined: `prototype.html` L799 as a property of `const A={…}`; signature `()`
- Writes state: `syncing`
- Delayed steps (`later(fn, ms)`): `1300`
- Fired from UI by: `V.body`

Toasts:

| Hebrew | English |
|---|---|
| הנתונים עודכנו | Data updated |


## `A.moment`

- Defined: `prototype.html` L800 as a property of `const A={…}`; signature `(a)`
- Writes state: `moment`, `sheet`
- Opens sheet: `moment`
- Fired from UI by: `V.archive`
- Args seen in UI: `{a.id}`


## `A.coach`

- Defined: `prototype.html` L801 as a property of `const A={…}`; signature `(a)`
- Writes state: `coachDone`, `coachAck`
- Fired from UI by: `V.session`
- Args seen in UI: `skip`, `next`


## `A.setlen`

- Defined: `prototype.html` L802 as a property of `const A={…}`; signature `(a)`
- Writes state: `setLen`
- Fired from UI by: `V.music`, `SH.setplan`
- Args seen in UI: `{m}`


## `A.nolyr`

- Defined: `prototype.html` L803 as a property of `const A={…}`; signature `()`
- Writes state: `noLyrics`
- Reads: `noLyrics`
- Fired from UI by: UNCLEAR: no screen, sheet, helper or action references this key (dead code, or reached only through a computed name or a test hook); grep `'nolyr'`


## `A.skipx`

- Defined: `prototype.html` L804 as a property of `const A={…}`; signature `()`
- Writes state: `skipExplicit`
- Reads: `skipExplicit`
- Fired from UI by: UNCLEAR: no screen, sheet, helper or action references this key (dead code, or reached only through a computed name or a test hook); grep `'skipx'`


## `A.sword`

- Defined: `prototype.html` L805 as a property of `const A={…}`; signature `()`
- Writes state: `shareWord`
- Reads: `shareWord`
- Fired from UI by: `SH.share`


## `A.sharego`

- Defined: `prototype.html` L806 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`
- Opens sheet: `share`
- Reads: `sheet`
- Fired from UI by: `SH.share`, `SH.photodeny`

Toasts:

| Hebrew | English |
|---|---|
| במוצר: נפתח גיליון השיתוף של הטלפון, עם התמונה בלבד, בלי מטא־דאטה | In the product: the phone's share sheet opens, with the image only, no metadata |


## `A.sharesave`

- Defined: `prototype.html` L807 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`
- Opens sheet: `photodeny`
- Reads: `photoDeny`
- Fired from UI by: `SH.share`

Toasts:

| Hebrew | English |
|---|---|
| נשמר בתמונות | Saved to Photos |


## `A.phset`

- Defined: `prototype.html` L808 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`
- Opens sheet: `share`
- Fired from UI by: `SH.photodeny`

Toasts:

| Hebrew | English |
|---|---|
| במוצר: נפתחות הגדרות הטלפון של Kokonada | In the product: the phone's settings for Kokonada open |


## `A.mqretry`

- Defined: `prototype.html` L809 as a property of `const A={…}`; signature `()`
- Writes state: `mq`
- Reads: `srvFail`
- Fired from UI by: `V.archive`

Toasts:

| Hebrew | English |
|---|---|
| עוד לא הצליח. ננסה שוב לבד. | Not yet. We'll try again on our own. |
| מחיקת הרגע הושלמה גם בשרת. | The moment was deleted on the server too. |


## `A.pmom`

- Defined: `prototype.html` L810 as a property of `const A={…}`; signature `(i)`
- Writes state: `pmIdx`, `sheet`
- Opens sheet: `pmoment`
- Fired from UI by: `V.archive`
- Args seen in UI: `{i}`


## `A.pmdel`

- Defined: `prototype.html` L811 as a property of `const A={…}`; signature `()`
- Writes state: `pending`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Reads: `pending`
- Fired from UI by: `SH.pmoment`

Toasts:

| Hebrew | English |
|---|---|
| הרגע נמחק מהמכשיר. הוא לא עלה לחשבון. | The moment was deleted from the device. It never reached your account. |


## `A.mdel`

- Defined: `prototype.html` L812 as a property of `const A={…}`; signature `(a)`
- Writes state: `moment`, `mdelErr`, `mdelBusy`, `sheet`
- Opens sheet: `mdelc`
- Fired from UI by: `SH.moment`
- Args seen in UI: `{a.id}`


## `A.mdelgo`

- Defined: `prototype.html` L813 as a property of `const A={…}`; signature `()`
- Writes state: `mgone`, `sheet`, `set`, `playing`, `setFrom`, `taps`, `mq`, `mdelBusy`, `mdelErr`
- Closes the open sheet (`S.sheet=null`)
- Delayed steps (`later(fn, ms)`): `900`
- Reads: `moment`, `mgone`, `sheet`, `setFrom`, `offline`, `mq`, `srvFail`, `mdForget`
- Fired from UI by: `SH.mdelc`

Toasts:

| Hebrew | English |
|---|---|
| הרגע נמחק מהמכשיר. המחיקה תישלח לשרת כשהחיבור יחזור. | The moment was deleted from the device. The deletion is sent to the server when the connection is back. |
| הרגע נמחק, ומה שנלמד ממנו נשכח. | The moment was deleted, and what was learned from it is forgotten. |
| הרגע נמחק. | The moment was deleted. |


## `A.retune`

- Defined: `prototype.html` L814 as a property of `const A={…}`; signature `(a)`
- Writes state: `setFrom`, `taps`, `hasMood`, `act`, `dir`, `gSet`
- Navigates: `session` (via `go()` / `S.scr=`)
- Fired from UI by: `SH.moment`
- Args seen in UI: `{a.id}`

Toasts:

| Hebrew | English |
|---|---|
| הנקודות וההקשר של הרגע נטענו ללוח. הכיוון חזר ל"Kokonada בוחרת". | The moment's points and context are on the board. Direction is back to "Kokonada chooses". |


## `A.export`

- Defined: `prototype.html` L815 as a property of `const A={…}`; signature `()`; later wrapped at L969, L1182 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `expState`
- Opens sheet: `exp`
- Via helper `SUGATE()` (L1146): writes `_suOk` (=(nested)), `suFor`, `suBack`, `suErr`, `suCode`, `suNoMail`, `sheet`; opens `stepup`
- Wrapper L969 (`(...a)`) adds: writes `_bioFor`, `_expOk`; opens sheet `expauth`, `bio`
- Wrapper L1182 (`(...a)`) adds: guards/branching only, no new writes; helpers called: `SUGATE`
- Reads: `expState`, `_expOk`, `noLock`
- Fired from UI by: `V.you`, `SH.logout`, `SH.del`, `SH.rights`
- Called from other actions: `A.bioOk`, `A.termsexp`, `A.expauthok`, `A.sucheck`


## `A.expgo`

- Defined: `prototype.html` L816 as a property of `const A={…}`; signature `()`
- Writes state: `expState`
- Delayed steps (`later(fn, ms)`): `1800`
- Reads: `offline`, `sheet`
- Fired from UI by: `SH.exp`

Toasts:

| Hebrew | English |
|---|---|
| הקובץ מוכן. הוא מחכה לך באזור האישי, תחת ייצוא. | The file is ready. It's waiting in your personal area, under Export. |


## `A.expsave`

- Defined: `prototype.html` L817 as a property of `const A={…}`; signature `()`; later wrapped at L1370 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `expState`
- Closes the open sheet (`S.sheet=null`)
- Wrapper L1370 (`(...x)`) adds: toasts 1 more
- Reads: `diskFull`
- Fired from UI by: `SH.exp`

Toasts:

| Hebrew | English |
|---|---|
| הקובץ נשמר במקום שבחרת. | The file was saved where you chose. |
| אין מספיק מקום בטלפון לקובץ. צריך בערך [גודל] פנויים. אפשר לפנות מקום ולנסות שוב. | There isn't enough space on the phone for the file. It needs about [size] free. Free up space and try again. |


## `A.expshare`

- Defined: `prototype.html` L818 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `expState`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.exp`

Toasts:

| Hebrew | English |
|---|---|
| כאן נפתח גיליון השיתוף של הטלפון. | The phone's share sheet opens here. |


## `A.savemg`

- Defined: `prototype.html` L819 as a property of `const A={…}`; signature `()`
- Writes state: `genFail`
- Navigates: `session` (via `go()` / `S.scr=`)
- Calls actions: `A.savem`
- Fired from UI by: `V.genesis`


## `A.spnomusic`

- Defined: `prototype.html` L820 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`, `spDenied`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.spotify`, `SH.nopremium`, `SH.spnotlisted`


## `A.spcancel`

- Defined: `prototype.html` L821 as a property of `const A={…}`; signature `()`
- Writes state: `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.spotify`

Toasts:

| Hebrew | English |
|---|---|
| החיבור ל־Spotify לא הושלם. אפשר לנסות שוב מתי שרוצים. | Connecting to Spotify didn't finish. You can try again any time. |


## `A.shareopen`

- Defined: `prototype.html` L822 as a property of `const A={…}`; signature `()`
- Writes state: `shareWord`, `sheet`
- Opens sheet: `share`
- Fired from UI by: `SH.moment`


## `A.field`

- Defined: `prototype.html` L823 as a property of `const A={…}`; signature `()`
- Writes state: `fieldOn`
- Reads: `fieldOn`
- Fired from UI by: `V.you`


## `A.logout`

- Defined: `prototype.html` L824 as a property of `const A={…}`; signature `()`
- Writes state: `scr`, `endNote`
- Navigates: `age` (via `go()` / `S.scr=`)
- Reads: `lang`, `appLock`, `airQ`, `light`, `offline`, `reduced`, `coachDone`, `wdPend`, `wdAt`, `mq`, `ntfPerm`
- Fired from UI by: `SH.logout`

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| יצאת מהחשבון. הרגעים שכבר עלו שמורים בו. | — |


## `A.wdnext`

- Defined: `prototype.html` L825 as a property of `const A={…}`; signature `()`; later wrapped at L1319, L1358 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `wdStep`, `wdErr`, `wdPend`, `garmin`, `hc`, `wdAt`, `health`, `bleOn`, `consentGiven`, `sheet`, `wdDone`, `wdHold`
- Closes the open sheet (`S.sheet=null`)
- Via helper `PURGEHR()` (L1257): writes `offer`, `_offerSeen`, `_pendStart`, `dirSoft`, `shifts`, `trail`
- Wrapper L1319 (`(...x)`) adds: guards/branching only, no new writes; helpers called: `PURGEHR`
- Wrapper L1358 (`(...x)`) adds: guards/branching only, no new writes
- Reads: `wdStep`, `offline`, `newPhone`, `health`
- Fired from UI by: `SH.withdraw`

Toasts:

| Hebrew | English |
|---|---|
| הקריאות נעצרו במכשיר. הביטול יישלח כשהחיבור יחזור. המוזיקה ממשיכה לפי מה שמסמנים. | Readings stopped on the device. The withdrawal will be sent when the connection is back. Music keeps following what you mark. |
| ההסכמה בוטלה. המוזיקה ממשיכה לפי מה שמסמנים. | Consent withdrawn. Music keeps following what you mark. |


## `A.delete`

- Defined: `prototype.html` L826 as a property of `const A={…}`; signature `()`; later wrapped at L906, L1181, L1213 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `preDel`, `sheet`, `delState`, `delPend`, `health`, `bleOn`, `set`, `playing`, `offer`, `scr`, `endNote`
- Navigates: `delpend`, `age` (via `go()` / `S.scr=`)
- Closes the open sheet (`S.sheet=null`)
- Via helper `SUGATE()` (L1146): writes `_suOk` (=(nested)), `suFor`, `suBack`, `suErr`, `suCode`, `suNoMail`, `sheet`; opens `stepup`
- Delayed steps (`later(fn, ms)`): `1800`
- Wrapper L906 (`(...a)`) adds: writes `_bioOk`, `delPwErr`, `delTries`, `delPw`, `offline`; opens sheet `bio`
- Wrapper L1181 (`(...a)`) adds: guards/branching only, no new writes; helpers called: `SUGATE`
- Wrapper L1213 (`(...a)`) adds: writes `_f1Ok`; toasts 1 more
- Reads: `health`, `consentGiven`, `offline`, `newPhone`, `lang`, `ntfPerm`, `light`, `reduced`, `coachDone`, `srvDownMode`, `noLock`, `delState`, `_bioOk`, `acct`, `delPw`, `eWrong`, `delTries`, `_suOk`, `_f1Ok`
- Fired from UI by: `SH.del`
- Called from other actions: `A.bioOk`, `A.sucheck`

Toasts:

| Hebrew | English |
|---|---|
| כאן נפתח חלון של Google לאישור החשבון. | A Google window opens here to confirm the account. |

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| החשבון נמחק. | The account was deleted. |


## `A.noop`

- Defined: `prototype.html` L827 as a property of `const A={…}`; signature `(a)`
- Writes state: nothing directly
- Fired from UI by: `V.blocked`, `V.connect`, `V.playing`, `V.receipt`, `V.body`, `V.archive`, `V.you`, `V.music`, `V.vault`, `V.delpend`, `V.about`, `V.update`, `V.hcentry`, `V.notif`, `SH.upnext`, `SH.moment`, `SH.garmin`, `SH.nopremium`, `SH.trackfull`
- Args seen in UI: `close`, `hcstore`, `hcset`, `spotify`, `open`, `hc`, `btset`, `battery`, `relogin`, `support`, `{a}`, `store`, `hcback`, `ntfset`, `chanset`, `sptrack`, `garmingo`, `openspotify`

Toasts:

| Hebrew | English |
|---|---|
| שמור ל־iOS | Reserved for iOS |
| במוצר זה יפתח את הדף. באב־הטיפוס הוא לא פעיל. | In the product this opens the page. It isn't active in the prototype. |


## `A.spreconngo`

- Defined: `prototype.html` L904 as `A.spreconngo=…`; signature `()`
- Writes state: `_recOk`, `spMarked`, `spRevoked`
- Calls actions: `A.spotify`
- Fired from UI by: `SH.spreconn`


## `A.devsout`

- Defined: `prototype.html` L907 as `A.devsout=…`; signature `()`
- Writes state: nothing directly
- Reads: `offline`, `srvDownMode`
- Fired from UI by: UNCLEAR: no screen, sheet, helper or action references this key (dead code, or reached only through a computed name or a test hook); grep `'devsout'`

Toasts:

| Hebrew | English |
|---|---|
| אין חיבור לשרת כרגע. אפשר לנסות שוב בעוד רגע. | Can't reach the server right now. You can try again in a moment. |
| החשבון יצא מכל טלפון אחר ומהאתר. | The account was signed out of any other phone and the website. |


## `A.bioOk`

- Defined: `prototype.html` L908 as `A.bioOk=…`; signature `()`; later wrapped at L970, L1075, L1217 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `_bioOk`, `sheet`
- Opens sheet: `del`
- Calls actions: `A.delete`
- Wrapper L970 (`()`) adds: writes `_bioFor`, `_expOk`; opens sheet `null`; calls `A.export`
- Wrapper L1075 (`()`) adds: writes `_bioFor`, `appLock`, `lockAfter`; navigates `{S._lockFrom}`, `session`; opens sheet `null`; toasts 2 more
- Wrapper L1217 (`(...a)`) adds: writes `_f1For`, `_f1Ok`; opens sheet `{S._f1Then}`; calls `A.glinkgo`, `A.gunlinkgo`
- Reads: `_bioFor`, `_lockFrom`, `lockAfter`, `appLock`, `_f1For`, `_f1Ok`, `_f1Then`
- Fired from UI by: `SH.bio`

Toasts:

| Hebrew | English |
|---|---|
| הנעילה פעילה. | Lock on. |
| הנעילה כבויה. | Lock off. |


## `A.bioNo`

- Defined: `prototype.html` L909 as `A.bioNo=…`; signature `()`; later wrapped at L970, L1076, L1218 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`
- Opens sheet: `del`
- Wrapper L970 (`()`) adds: writes `_bioFor`; opens sheet `null`; toasts 1 more
- Wrapper L1076 (`()`) adds: writes `_bioFor`; opens sheet `null`; toasts 2 more
- Wrapper L1218 (`(...a)`) adds: writes `_f1For`; opens sheet `{S._f1Then}`; toasts 1 more
- Reads: `_bioFor`, `_f1For`, `_f1Then`
- Fired from UI by: `SH.bio`

Toasts:

| Hebrew | English |
|---|---|
| המחיקה לא אושרה. | Deletion wasn't confirmed. |
| הייצוא לא אושר. | Export wasn't confirmed. |
| הנעילה לא הופעלה. | Lock wasn't turned on. |
| הנעילה נשארה פעילה. | Lock stays on. |
| הפעולה לא בוצעה. | Nothing was changed. |


## `A.glinkgo`

- Defined: `prototype.html` L910 as `A.glinkgo=…`; signature `()`; later wrapped at L1184, L1214 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `glErr`, `glBusy`, `_gl`, `gLinked`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Via helper `SUGATE()` (L1146): writes `_suOk` (=(nested)), `suFor`, `suBack`, `suErr`, `suCode`, `suNoMail`, `sheet`; opens `stepup`
- Via helper `F1()` (L1212): writes `_f1For`, `_f1Then`, `sheet`; opens `bio`
- Delayed steps (`later(fn, ms)`): `1200`
- Wrapper L1184 (`(...a)`) adds: guards/branching only, no new writes; helpers called: `SUGATE`
- Wrapper L1214 (`(...a)`) adds: guards/branching only, no new writes; helpers called: `F1`
- Reads: `offline`, `sheet`, `glCycle`, `_gl`
- Fired from UI by: `SH.glinkacct`
- Called from other actions: `A.bioOk`, `A.sucheck`

Toasts:

| Hebrew | English |
|---|---|
| Google חובר. אפשר להיכנס בשתי הדרכים. | Google linked. You can sign in either way. |


## `A.gunlinkgo`

- Defined: `prototype.html` L911 as `A.gunlinkgo=…`; signature `()`; later wrapped at L1185, L1215 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `gLinked`
- Closes the open sheet (`S.sheet=null`)
- Via helper `SUGATE()` (L1146): writes `_suOk` (=(nested)), `suFor`, `suBack`, `suErr`, `suCode`, `suNoMail`, `sheet`; opens `stepup`
- Via helper `F1()` (L1212): writes `_f1For`, `_f1Then`, `sheet`; opens `bio`
- Wrapper L1185 (`(...a)`) adds: guards/branching only, no new writes; helpers called: `SUGATE`
- Wrapper L1215 (`(...a)`) adds: guards/branching only, no new writes; helpers called: `F1`
- Reads: `offline`, `srvDownMode`
- Fired from UI by: `SH.gunlink`
- Called from other actions: `A.bioOk`, `A.sucheck`

Toasts:

| Hebrew | English |
|---|---|
| אין חיבור לשרת, אז Google לא נותק. אפשר לנסות שוב אחר כך. | Can't reach the server, so Google wasn't unlinked. You can try again later. |
| הכניסה עם Google נותקה. | Google sign-in unlinked. |


## `A.rightsdel`

- Defined: `prototype.html` L912 as `A.rightsdel=…`; signature `()`
- Writes state: `sheet`
- Navigates: `vault` (via `go()` / `S.scr=`)
- Opens sheet: `del`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.rights`


## `A.retrysave`

- Defined: `prototype.html` L913 as `A.retrysave=…`; signature `()`
- Writes state: nothing directly
- Reads: `diskFull`
- Fired from UI by: `render() overlay L693`

Toasts:

| Hebrew | English |
|---|---|
| עדיין אין מקום בטלפון. אפשר לפנות מקום ולנסות שוב. | Still no space on the phone. Free up space and try again. |
| הרגע נשמר. | Moment saved. |


## `A.mailrep`

- Defined: `prototype.html` L914 as `A.mailrep=…`; signature `()`; later wrapped at L1129 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: nothing directly
- Wrapper L1129 (`(...a)`) adds: writes `sheet`; opens sheet `nomail`
- Reads: `noMail`
- Fired from UI by: `V.crash`, `SH.support`, `SH.rights`, `SH.spnotlisted`

Toasts:

| Hebrew | English |
|---|---|
| במוצר: נפתחת אפליקציית המייל עם הכתובת והפרטים | In the product: your mail app opens with the address and details |


## `A.crashre`

- Defined: `prototype.html` L915 as `A.crashre=…`; signature `()`
- Writes state: `crash`
- Navigates: `session`, `splash` (via `go()` / `S.scr=`)
- Reads: `spotOk`
- Fired from UI by: `V.crash`


## `A.downretry`

- Defined: `prototype.html` L916 as `A.downretry=…`; signature `()`
- Writes state: `downBusy`, `srvDownMode`
- Navigates: `session` (via `go()` / `S.scr=`)
- Delayed steps (`later(fn, ms)`): `1200`
- Reads: `srvDown`
- Fired from UI by: `V.down`

Toasts:

| Hebrew | English |
|---|---|
| עדיין לא עונה. ננסה שוב לבד בעוד דקה. | Still not answering. We'll try again on our own in a minute. |


## `A.downgo`

- Defined: `prototype.html` L917 as `A.downgo=…`; signature `()`
- Writes state: `srvDownMode`
- Navigates: `{p}`, `session` (via `go()` / `S.scr=`)
- Reads: `prev`
- Fired from UI by: `V.down`


## `A.hcstart`

- Defined: `prototype.html` L918 as `A.hcstart=…`; signature `()`
- Writes state: nothing directly
- Navigates: `delpend`, `vault`, `splash` (via `go()` / `S.scr=`)
- Reads: `delPend`, `consentGiven`
- Fired from UI by: `V.hcentry`


## `A.mailapp`

- Defined: `prototype.html` L951 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: nothing directly
- Fired from UI by: `V.email`

Toasts:

| Hebrew | English |
|---|---|
| במוצר: נפתחת אפליקציית המייל של הטלפון | In the product: the phone's mail app opens |


## `A.advset`

- Defined: `prototype.html` L952 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `adv`
- Fired from UI by: `V.music`
- Args seen in UI: `{k}`


## `A.fit`

- Defined: `prototype.html` L953 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `fitAns`, `fitAnsVol`
- Reads: `fitVol`
- Fired from UI by: `V.playing`, `SH.moment`
- Args seen in UI: `{k}`


## `A.hcagain`

- Defined: `prototype.html` L954 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `hcGone`, `sheet`
- Opens sheet: `os`
- Fired from UI by: `V.body`


## `A.notmego`

- Defined: `prototype.html` L955 as a property in `Object.assign(A,{…})`; signature `()`; later wrapped at L1359 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`
- Closes the open sheet (`S.sheet=null`)
- Wrapper L1359 (`(...x)`) adds: writes `eMode`, `eErr`, `eFb`, `eCode`, `eLockMail`, `eRet`, `eEmail`; navigates `email`; helpers called: `codeStep`
- Reads: `offline`, `acct`, `scr`, `eEmail`
- Fired from UI by: `SH.notme`

Toasts:

| Hebrew | English |
|---|---|
| אין חיבור כרגע. אפשר לנסות שוב בעוד רגע. | No connection right now. You can try again in a moment. |
| החשבון יצא מכל טלפון אחר ומהאתר. שלחנו קוד למייל. | The account is signed out of every other phone and the website. We emailed you a code. |
| החשבון יצא מכל טלפון אחר ומהאתר. | The account was signed out of any other phone and the website. |


## `A.blepicked`

- Defined: `prototype.html` L956 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`, `_blePicked`, `bleTry`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.ble`
- Fired from UI by: `SH.blepick`


## `A.remotein`

- Defined: `prototype.html` L957 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: nothing directly
- Navigates: `age` (via `go()` / `S.scr=`)
- Reads: `light`, `lang`, `appLock`, `wdPend`, `wdAt`
- Fired from UI by: `SH.notme2`, `V.remote`


## `A.termsok`

- Defined: `prototype.html` L958 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`, `termsChg`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.termschg`

Toasts:

| Hebrew | English |
|---|---|
| הנוסח החדש אושר. | New wording accepted. |


## `A.termsno`

- Defined: `prototype.html` L959 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`
- Navigates: `termsno` (via `go()` / `S.scr=`)
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.termschg`


## `A.termsexp`

- Defined: `prototype.html` L960 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: nothing directly
- Calls actions: `A.export`
- Fired from UI by: `V.termsno`


## `A.termsdel`

- Defined: `prototype.html` L961 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`
- Opens sheet: `del`
- Fired from UI by: `V.termsno`


## `A.airk`

- Defined: `prototype.html` L962 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `airK`
- Fired from UI by: `SH.aireport`
- Args seen in UI: `{k}`


## `A.airsend`

- Defined: `prototype.html` L963 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`, `airK`, `airQ`
- Closes the open sheet (`S.sheet=null`)
- Reads: `offline`
- Fired from UI by: `SH.aireport`

Toasts:

| Hebrew | English |
|---|---|
| הדיווח יישלח כשהחיבור יחזור. | The report is sent when the connection is back. |
| הדיווח נשלח. תודה. | Report sent. Thank you. |


## `A.agem`

- Defined: `prototype.html` L964 as a property in `Object.assign(A,{…})`; signature `(m)`
- Writes state: `bm`, `agePk`
- Fired from UI by: `SH.agepk`
- Args seen in UI: `{i+1}`


## `A.agey`

- Defined: `prototype.html` L965 as a property in `Object.assign(A,{…})`; signature `(y)`
- Writes state: `by`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.agepk`
- Args seen in UI: `{y}`


## `A.agesel`

- Defined: `prototype.html` L966 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `agePk`, `sheet`
- Opens sheet: `agepk`
- Fired from UI by: `V.age`
- Args seen in UI: `m`, `y`


## `A.genplay`

- Defined: `prototype.html` L978 as `A.genplay=…`; signature `()`
- Writes state: `genReady`, `set`, `playing`, `pos`, `playState`, `firstRun`
- Navigates: `playing` (via `go()` / `S.scr=`)
- Fired from UI by: `V.genesis`


## `A.expauthok`

- Defined: `prototype.html` L1012 as `A.expauthok=…`; signature `()`
- Writes state: `_expOk`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.export`
- Fired from UI by: `SH.expauth`


## `A.remotewdok`

- Defined: `prototype.html` L1012 as `A.remotewdok=…`; signature `()`
- Writes state: `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.remotewd`


## `A.ntfask`

- Defined: `prototype.html` L1051 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_afterNtf`, `sheet`
- Opens sheet: `ntfask`
- Reads: `_afterNtf`
- Fired from UI by: `V.notif`


## `A.ntfgo`

- Defined: `prototype.html` L1052 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`
- Opens sheet: `ntfsys`
- Fired from UI by: `SH.ntfask`


## `A.ntfno`

- Defined: `prototype.html` L1053 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_afterNtf`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.bgcont`
- Reads: `_afterNtf`
- Fired from UI by: `SH.ntfask`
- Called from other actions: `A.close`


## `A.ntfallow`

- Defined: `prototype.html` L1054 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_afterNtf`, `ntfPerm`, `ntfDenied`, `sheet`, `remind`, `remTime`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.bgcont`
- Reads: `_afterNtf`, `remTime`
- Fired from UI by: `SH.ntfsys`

Toasts:

| Hebrew | English |
|---|---|
| התזכורת פעילה, פעם ביום לכל היותר. | Reminder on, at most once a day. |


## `A.ntfdeny`

- Defined: `prototype.html` L1055 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_afterNtf`, `ntfPerm`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.bgcont`
- Reads: `_afterNtf`
- Fired from UI by: `SH.ntfsys`

Toasts:

| Hebrew | English |
|---|---|
| ההתראות לא אושרו. אפשר לאשר בהגדרות הטלפון. | Notifications weren't allowed. You can allow them in the phone's settings. |


## `A.remind2`

- Defined: `prototype.html` L1056 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_afterNtf`, `sheet`, `remind`, `remTime`
- Opens sheet: `ntfask`
- Reads: `remind`, `remTime`
- Fired from UI by: `V.notif`

Toasts:

| Hebrew | English |
|---|---|
| ההתראות כבויות בהגדרות הטלפון. | Notifications are off in the phone's settings. |


## `A.remtime`

- Defined: `prototype.html` L1057 as a property in `Object.assign(A,{…})`; signature `(h)`
- Writes state: `remTime`
- Fired from UI by: `V.notif`
- Args seen in UI: `{h}`


## `A.remoff`

- Defined: `prototype.html` L1058 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `remind`
- Fired from UI by: `V.shade`

Toasts:

| Hebrew | English |
|---|---|
| התזכורת כבויה. | Reminder off. |


## `A.ntfreq`

- Defined: `prototype.html` L1059 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_afterNtf`, `sheet`, `ntfReq`
- Opens sheet: `ntfask`
- Reads: `ntfReq`
- Fired from UI by: `V.notif`


## `A.ntfsetr`

- Defined: `prototype.html` L1060 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_afterNtf`, `sheet`, `ntfSet`
- Opens sheet: `ntfask`
- Reads: `ntfSet`
- Fired from UI by: `V.notif`


## `A.bgyes`

- Defined: `prototype.html` L1061 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `bgTune`, `sheet`, `_afterNtf`
- Opens sheet: `ntfask`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.bgcont`
- Fired from UI by: `SH.bgintro`


## `A.bgcont`

- Defined: `prototype.html` L1062 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: nothing (no screen, sheet or helper renders this key)
- Called from other actions: `A.ntfno`, `A.ntfallow`, `A.ntfdeny`, `A.bgyes`

Toasts:

| Hebrew | English |
|---|---|
| ההצעות ימשיכו גם כשהמסך כבוי. | Offers will continue with the screen off too. |


## `A.bgno`

- Defined: `prototype.html` L1063 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `bgTune`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.bgintro`
- Called from other actions: `A.close`

Toasts:

| Hebrew | English |
|---|---|
| ההצעות יחכו עד שחוזרים לאפליקציה. | Offers will wait until you return to the app. |


## `A.hcbgok`

- Defined: `prototype.html` L1064 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `hcBg`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: UNCLEAR: no screen, sheet, helper or action references this key (dead code, or reached only through a computed name or a test hook); grep `'hcbgok'`

Toasts:

| Hebrew | English |
|---|---|
| ההצעות ימשיכו גם כשהמסך כבוי. | Offers will continue with the screen off too. |


## `A.hcbgno`

- Defined: `prototype.html` L1065 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `hcBg`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: nothing (no screen, sheet or helper renders this key)
- Called from other actions: `A.close`

Toasts:

| Hebrew | English |
|---|---|
| בלי גישה ברקע ל־Health Connect, ההצעות יחכו עד שחוזרים לאפליקציה. | Without background access to Health Connect, offers will wait until you return to the app. |


## `A.bgtog`

- Defined: `prototype.html` L1066 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`, `bgTune`
- Opens sheet: `bgintro`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.doc`
- Reads: `bgTune`, `consentV1`
- Fired from UI by: `V.music`

Toasts:

| Hebrew | English |
|---|---|
| קודם צריך לאשר את הנוסח החדש של ההסכמה. | First you need to accept the new consent wording. |


## `A.open`

- Defined: `prototype.html` L1067 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `_lockFrom`
- Navigates: `applock`, `{k}` (via `go()` / `S.scr=`)
- Reads: `delPend`, `appLock`
- Fired from UI by: `V.widget`, `V.shade`
- Args seen in UI: `session`, `archive`, `playing`


## `A.bgstop`

- Defined: `prototype.html` L1068 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `bgStopped`, `offer`, `_offerSeen`
- Reads: `offer`, `scr`
- Fired from UI by: `V.lock`, `V.shade`

Toasts:

| Hebrew | English |
|---|---|
| ההצעות כשהמסך כבוי נעצרו לסט הזה. כשהאפליקציה פתוחה, עדיין יכולה להופיע הצעה במסך הנגינה. | Screen-off offers are stopped for this set. While the app is open, an offer can still appear on the playing screen. |


## `A.applock`

- Defined: `prototype.html` L1069 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_bioFor`, `sheet`
- Opens sheet: `bio`
- Reads: `noLock`, `lockGone`, `appLock`
- Fired from UI by: `V.you`

Toasts:

| Hebrew | English |
|---|---|
| צריך קודם להגדיר נעילת מסך בטלפון. | First set up a screen lock on the phone. |


## `A.lockafter`

- Defined: `prototype.html` L1070 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `lockAfter`
- Fired from UI by: `V.you`
- Args seen in UI: `{k}`


## `A.unlock`

- Defined: `prototype.html` L1071 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_bioFor`, `sheet`
- Opens sheet: `bio`
- Fired from UI by: `V.applock`


## `A.setlang`

- Defined: `prototype.html` L1072 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `lang`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Reads: `set`, `playState`, `lang`
- Fired from UI by: `SH.lang`
- Args seen in UI: `{k}`

Toasts:

| Hebrew | English |
|---|---|
| אפשר להחליף שפה אחרי שהסט נגמר. | You can change the language after the set ends. |


## `A.delchk`

- Defined: `prototype.html` L1123 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `delChk`, `_dc`
- Reads: `delChk`, `_dc`
- Fired from UI by: `V.delpend`


## `A.copyaddr`

- Defined: `prototype.html` L1124 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: nothing directly
- Fired from UI by: `SH.nomail`

Toasts:

| Hebrew | English |
|---|---|
| הכתובת הועתקה. | Address copied. |


## `A.copyinfo`

- Defined: `prototype.html` L1125 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: nothing directly
- Fired from UI by: `SH.nomail`

Toasts:

| Hebrew | English |
|---|---|
| הפרטים הועתקו. | Details copied. |


## `A.blelocok`

- Defined: `prototype.html` L1126 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_locOk`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.ble`
- Fired from UI by: `SH.bleloc`


## `A.thist`

- Defined: `prototype.html` L1171 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `sheet`, `tHist`
- Opens sheet: `teenchg`, `teenoff`
- Reads: `tHist`, `minor`
- Fired from UI by: `V.teen`


## `A.thistoff`

- Defined: `prototype.html` L1172 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `tHist`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.teenoff`

Toasts:

| Hebrew | English |
|---|---|
| הנתונים מלפני החיבור נמחקו. מעכשיו הקריאה מתחילה מהיום. | The data from before connecting was deleted. From now on, reading starts from today. |


## `A.thistok`

- Defined: `prototype.html` L1173 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `tHist`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.teenchg`

Toasts:

| Hebrew | English |
|---|---|
| כאן Health Connect מבקש אישור להיסטוריה. בלי אישור, המתג חוזר לכבוי. | Health Connect asks for the history permission here. Without it, the switch goes back off. |


## `A.subk`

- Defined: `prototype.html` L1174 as a property in `Object.assign(A,{…})`; signature `()`; later wrapped at L1219 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `sheet`, `suErr`, `suNoMail`, `_expOk`
- Opens sheet: `{S.suBack}`
- Closes the open sheet (`S.sheet=null`)
- Wrapper L1219 (`(...a)`) adds: writes `_f1Ok`
- Reads: `suBack`
- Fired from UI by: `SH.stepup`
- Called from other actions: `A.close`

Toasts:

| Hebrew | English |
|---|---|
| הפעולה לא בוצעה. | Nothing was changed. |


## `A.suresend`

- Defined: `prototype.html` L1175 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `suErr`, `suCode`
- Fired from UI by: `SH.stepup`

Toasts:

| Hebrew | English |
|---|---|
| נשלח קוד חדש. הקוד הקודם בוטל. | A new code was sent. The previous code was cancelled. |


## `A.sunomail`

- Defined: `prototype.html` L1176 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `suNoMail`
- Reads: `suNoMail`
- Fired from UI by: `SH.stepup`


## `A.sucheck`

- Defined: `prototype.html` L1177 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_sc`, `suErr`, `suCode`, `_suOk`, `suNoMail`, `sheet`
- Opens sheet: `del`, `pwchg`, `glinkacct`, `gunlink`, `emchg`
- Closes the open sheet (`S.sheet=null`)
- Calls actions: `A.delete`, `A.export`, `A.pwgo`, `A.glinkgo`, `A.gunlinkgo`, `A.emgo`
- Reads: `suCycle`, `_sc`, `_suOk`, `suFor`
- Fired from UI by: nothing (no screen, sheet or helper renders this key)
- Called from other actions: `A.sugo`


## `A.sugo`

- Defined: `prototype.html` L1207 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: nothing directly
- Calls actions: `A.sucheck`
- Reads: `suCode`
- Fired from UI by: `SH.stepup`


## `A.wdheldgo`

- Defined: `prototype.html` L1224 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `wdHeld`, `wdKept`, `wdHold`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.wdheldel`

Toasts:

| Hebrew | English |
|---|---|
| נתוני הבריאות נמחקו. | The health data was deleted. |


## `A.wdkeep`

- Defined: `prototype.html` L1224 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `wdKept`
- Fired from UI by: `V.vault`

Toasts:

| Hebrew | English |
|---|---|
| הנתונים נשמרו. ההסכמה עדיין בטלה. | The data was kept. Consent is still withdrawn. |


## `A.glike`

- Defined: `prototype.html` L1298 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `gLike`
- Reads: `gLike`
- Fired from UI by: `SH.genres`


## `A.gno`

- Defined: `prototype.html` L1299 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `gNo`, `gSet`
- Reads: `gNo`, `gSet`
- Fired from UI by: `SH.genres`


## `A.gset`

- Defined: `prototype.html` L1300 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `gSet`
- Reads: `gSet`
- Fired from UI by: `SH.setplan`


## `A.gsetclr`

- Defined: `prototype.html` L1301 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `gSet`
- Fired from UI by: `SH.setplan`


## `A.steer`

- Defined: `prototype.html` L1302 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `trail` (.splice()), `shifts` (.splice()), `steerWait`, `steerLast`, `steerIdx`
- Reads: `steerWait`, `steerLast`, `trail`, `steerIdx`, `shifts`
- Fired from UI by: `V.playing`
- Args seen in UI: `-1`, `1`

Toasts:

| Hebrew | English |
|---|---|
| כבר ביקשת. זה ייכנס מהשיר הבא. | Already asked. It will start from the next track. |
| מהשיר הבא: רך יותר. השיר הזה ממשיך. | From the next track: softer. This track keeps playing. |
| מהשיר הבא: חי יותר. השיר הזה ממשיך. | From the next track: livelier. This track keeps playing. |

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| ביקשת רך יותר: מהשיר הבא כל המשך הסט רך יותר מעט. | You asked for softer: from the next track, the rest of the set is a little softer. |
| ביקשת חי יותר: מהשיר הבא כל המשך הסט חי יותר מעט. | You asked for livelier: from the next track, the rest of the set is a little livelier. |


## `A.offerok`

- Defined: `prototype.html` L1303 as a property in `Object.assign(A,{…})`; signature `()`; later wrapped at L1320 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `offer`, `dirSoft`, `trail`, `shifts`
- Wrapper L1320 (`(...x)`) adds: writes `_offerSeen`, `_capNote`; helpers called: `NOW`
- Reads: `offerDir`, `trail`, `shifts`, `offerN`, `_capNote`
- Fired from UI by: `V.playing`, `V.lock`, `V.shade`

Toasts:

| Hebrew | English |
|---|---|
| הסט יעלה לאט יותר. | The set will lift more slowly. |
| מהשיר הבא, לפי מה שאישרת. השיר הזה ממשיך. | From the next track, as you confirmed. This track carries on. |

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| בהתחלה הוצע לפי הדופק שהשירים יעלו לאט יותר, ואישרת. | At the start, going by heart rate, it was offered that the tracks rise more slowly, and you confirmed. |
| הוצע כוונון לפי הדופק, ואישרת: מהשיר הבא כל המשך הסט רך יותר מעט. | Tuning by heart rate was offered, and you confirmed: from the next track, the rest of the set is a little softer. |
| הוצע כוונון לפי הדופק, ואישרת: מהשיר הבא כל המשך הסט חי יותר מעט. | Tuning by heart rate was offered, and you confirmed: from the next track, the rest of the set is a little livelier. |
| זו הייתה ההצעה השנייה. בסט הזה אין עוד הצעות, ו"רך יותר" ו"חי יותר" זמינים תמיד. | That was the second offer. There are no more offers in this set, and "Softer" and "Livelier" are always there. |


## `A.offerno`

- Defined: `prototype.html` L1304 as a property in `Object.assign(A,{…})`; signature `()`; later wrapped at L1320 (each wrapper calls the previous version, so the effects below are the union)
- Writes state: `offerNo`, `offer`, `trail`
- Wrapper L1320 (`(...x)`) adds: writes `_offerSeen`, `_capNote`; helpers called: `NOW`
- Reads: `offerNo`, `offerDir`, `trail`, `offerN`, `_capNote`
- Fired from UI by: `V.playing`, `V.lock`, `V.shade`

Toasts:

| Hebrew | English |
|---|---|
| הסט יעלה כמו שבחרת. | The set will lift as you chose. |
| הסט נשאר כמו שהוא. בסט הזה לא יהיו עוד הצעות. | The set stays as it is. There will be no more offers in this set. |
| הסט נשאר כמו שהוא. בסט הזה לא נציע שוב את אותו שינוי. | The set stays as it is. We won't offer the same change again in this set. |

Other Hebrew text it writes into state or shows:

| Hebrew | English |
|---|---|
| בהתחלה הוצע לפי הדופק שהשירים יעלו לאט יותר, ובחרת להשאיר כמו שבחרת. | At the start, going by heart rate, it was offered that the tracks rise more slowly, and you kept what you chose. |
| הוצע כוונון לפי הדופק, ובחרת להשאיר. הסט נשאר כמו שהוא. | Tuning by heart rate was offered, and you kept it. The set stays as it is. |
| זו הייתה ההצעה השנייה. בסט הזה אין עוד הצעות, ו"רך יותר" ו"חי יותר" זמינים תמיד. | That was the second offer. There are no more offers in this set, and "Softer" and "Livelier" are always there. |


## `A.dir`

- Defined: `prototype.html` L1305 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `dir`
- Fired from UI by: `SH.setplan`
- Args seen in UI: `{k}`


## `A.nolearn`

- Defined: `prototype.html` L1306 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `noLearn`
- Reads: `noLearn`
- Fired from UI by: `SH.setplan`


## `A.whyc`

- Defined: `prototype.html` L1307 as a property in `Object.assign(A,{…})`; signature `(k)`
- Writes state: `why`
- Reads: `why`
- Fired from UI by: `V.playing`
- Args seen in UI: `{k}`


## `A.whysave`

- Defined: `prototype.html` L1308 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `whyDone`
- Reads: `why`, `noLearn`
- Fired from UI by: `V.playing`

Toasts:

| Hebrew | English |
|---|---|
| נשמר. הסט הבא ייקח את זה בחשבון. | Saved. The next set will take it into account. |
| נשמר עם הרגע. | Saved with the moment. |


## `A.whyskip`

- Defined: `prototype.html` L1309 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `whyDone`, `why`
- Fired from UI by: `V.playing`


## `A.fitask`

- Defined: `prototype.html` L1310 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `fitVol`, `cur` (=(nested)), `fitSkip`
- Reads: `cur`
- Fired from UI by: `V.playing`


## `A.fitedit`

- Defined: `prototype.html` L1311 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `fitAns`, `why`, `whyDone`
- Fired from UI by: `SH.moment`


## `A.after`

- Defined: `prototype.html` L1312 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `_tb`, `taps`, `afterMode`
- Navigates: `session` (via `go()` / `S.scr=`)
- Reads: `taps`
- Fired from UI by: `V.playing`


## `A.aftersave`

- Defined: `prototype.html` L1313 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `afterTaps`, `afterDone`, `afterMode`, `taps`, `hasMood`
- Navigates: `playing` (via `go()` / `S.scr=`)
- Reads: `taps`, `_tb`
- Fired from UI by: `V.session`

Toasts:

| Hebrew | English |
|---|---|
| נשמר עם הרגע הזה. | Saved with this moment. |


## `A.aftercancel`

- Defined: `prototype.html` L1314 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `afterMode`, `taps`, `hasMood`
- Navigates: `playing` (via `go()` / `S.scr=`)
- Reads: `_tb`, `taps`
- Fired from UI by: `V.session`

Toasts:

| Hebrew | English |
|---|---|
| הנקודה לא נשמרה. | The point wasn't saved. |


## `A.forget`

- Defined: `prototype.html` L1315 as a property in `Object.assign(A,{…})`; signature `(i)`
- Writes state: `lrnGone`
- Reads: `lrnGone`
- Fired from UI by: `V.learned`
- Args seen in UI: `{i}`

Toasts:

| Hebrew | English |
|---|---|
| נשכח. הסטים הבאים לא ישתמשו בזה. | Forgotten. Your next sets won't use it. |


## `A.lrnresetgo`

- Defined: `prototype.html` L1316 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `lrnReset`, `sheet`
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.lrnreset`

Toasts:

| Hebrew | English |
|---|---|
| האיפוס הושלם. הסט הבא יתחיל מברירת המחדל. | Reset done. Your next set starts from the defaults. |


## `A.mdforget`

- Defined: `prototype.html` L1317 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `mdForget`
- Reads: `mdForget`
- Fired from UI by: `SH.mdelc`


## `A.guard`

- Defined: `prototype.html` L1318 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `guardOff`
- Reads: `guardOff`
- Fired from UI by: `V.music`


## `A.emgo`

- Defined: `prototype.html` L1352 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `ecErr`, `ecBusy`, `ecStep`, `ecCode`
- Via helper `SUGATE()` (L1146): writes `_suOk` (=(nested)), `suFor`, `suBack`, `suErr`, `suCode`, `suNoMail`, `sheet`; opens `stepup`
- Delayed steps (`later(fn, ms)`): `900`
- Reads: `ecBusy`, `ecNew`, `ecCur`, `eEmail`, `offline`, `sheet`, `eWrong`
- Fired from UI by: `SH.emchg`
- Called from other actions: `A.sucheck`


## `A.emok`

- Defined: `prototype.html` L1354 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `ecErr`, `ecBusy`, `eEmail`, `_emOld`, `sheet`, `ecStep`, `ecCur`, `ecCode`
- Closes the open sheet (`S.sheet=null`)
- Delayed steps (`later(fn, ms)`): `900`
- Reads: `ecBusy`, `offline`, `ecCode`, `ecNew`
- Fired from UI by: `SH.emchg`

Toasts:

| Hebrew | English |
|---|---|
| המייל הוחלף. כל טלפון אחר והאתר יצאו מהחשבון, ולכתובת הישנה נשלח מייל שאפשר לבטל ממנו את ההחלפה. | Your email was changed. Every other phone and the website were signed out, and the old address got an email that can undo the change. |


## `A.emback`

- Defined: `prototype.html` L1356 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `ecStep`, `ecErr`, `ecCode`
- Fired from UI by: `SH.emchg`


## `A.sdate`

- Defined: `prototype.html` L1361 as `A.sdate=…`; signature `()`
- Writes state: `shareDate`
- Reads: `shareDate`
- Fired from UI by: `SH.share`


## `A.mwhy`

- Defined: `prototype.html` L1390 as `A.mwhy=…`; signature `()`
- Writes state: `sheet`, `rcptBack`
- Navigates: `receipt` (via `go()` / `S.scr=`)
- Closes the open sheet (`S.sheet=null`)
- Fired from UI by: `SH.moment`
- Args seen in UI: `{a.id}`


## `A.mdkeep`

- Defined: `prototype.html` L1403 as a property in `Object.assign(A,{…})`; signature `()`
- Writes state: `mdKeepOpen`
- Reads: `mdKeepOpen`
- Fired from UI by: `SH.mdelc`


