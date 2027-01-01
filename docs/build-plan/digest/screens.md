# Screens: every key of `V` in `prototype.html`

Digest of the `V={...}` screen table (plus the later `V.x=` and `Object.assign(V,{...})` additions). One section per screen, in order of definition. Counts: **33 screens**.

How to read a section:

- **Purpose** is one line written for this digest from the screen's own strings, its actions and `dev-spec.md`.
- `Defined` gives the `prototype.html` line of the definition. "wrapped/extended at" means a later wrapper calls the earlier version and adds to it (the strings, actions and reads below are the union of both).
- `Layout` is the pebble scene row `SCN.<key> = [x, y, radius, ink]` (the glass pebble's centre, radius and ink strength; in English the x is mirrored as `390 - x`), the tab it highlights (`tabOf`), and whether it is in `LEGAL` or `ENTRY_SCR` (both neutral colour; `ENTRY_SCR` also draws no top/bottom scrims).
- `Value-driven variants` lists state fields the render code compares with literals, with the literal values: these are the variants to build and test. `Other state read` lists fields read by truthiness or value. Fields are `S.<name>`; see `state.md`.
- `Fires` lists every `data-a` action key the screen can render as `A-key:argument` (a key without a colon has no argument). `tab:{k}` is expanded to the three tabs. A `{expr}` in an argument is a runtime value (the JS expression is shown).
- `Navigates to` and `Opens sheets` are computed from the fired actions: a name marked "via action X" is what `A.X` does; "set in this code" means the screen's own code sets it. Sheets are in `sheets.md`, actions in `actions.md`.
- `Strings` tables are Hebrew (the base language) and English (the final `EN` dictionary after every `Object.assign(EN,{...})`, then the `EN_RX` patterns and `EN_SENT` sentence rules). `{}` marks a value inserted at runtime. **`—` means the prototype has no English for that exact text** (the prototype would show its "this screen is not translated yet" badge); for a text with `{}` it can also mean that the digest could not instantiate an `EN_RX` pattern, so grep `EN_RX` before concluding. Texts were taken from every branch of the render code, so a table lists all variants, not only the default one.
- "Via helper `X()`" and "Via constant `Y`" tables hold text rendered by a helper function or data constant the screen uses. Helpers and constants used by 3 or more screens/sheets (constants: 2 or more) are listed once in the last part of this file ("Shared helpers and constants") and only named in the sections.
- Texts in square brackets such as `[תאריך ושעה]` or `[N]` are placeholders the prototype itself shows (legal text still to be filled).

## Index

| Key | Line | Purpose |
|---|---|---|
| `V.splash` | L454 | Opening splash: wordmark and tagline; after 0.6-1.5 s goes to `onb` (a returning user goes straight to `session`, a pending deletion to `delpend`). |
| `V.onb` | L455 | Three-line intro carousel (text from `ONB[S.onb]`) with skip; ends in the age gate. |
| `V.age` | L460 | Age gate: birth month and year (two pickers), consent to keep the check result, privacy-policy link; under 16 is blocked. |
| `V.blocked` | L465 | Dead end for under-16: the app is not open for them, no account created, birth date not stored. |
| `V.signin` | L466 | Sign-in: Google button (illustration of the official button), email sign-up / log-in, terms checkbox, error and offline variants. |
| `V.email` | L476 | Email + password account flow in four modes (signup, login, reset, newpw) and a 6-digit code step; many error variants. |
| `V.connect` | L505 | "What to connect?": Spotify (music), Health Connect, Garmin Connect, heart-rate strap; body data is optional; CTA into `session`. |
| `V.consent` | L515 | Full-height health-data consent sheet shown before any body-data source connects; yes/no equal prominence; save-failed and offline variants. |
| `V.session` | L520 | The "Now" tab: mood plate (0-3 taps), context row, first-run coach bubble, connection warnings, and the CTA that builds the set (`tune`) or saves the moment. |
| `V.genesis` | L534 | Set-building progress screen (3 steps) with failure, offline and "play last set" variants. |
| `V.playing` | L535 | Playing screen: Spotify cover and transport, up-next, "why this music", steering and heart-rate offers, end-of-set and failure states. |
| `V.receipt` | L542 | "Why this music": what the set was built from, what was asked of it, where the data goes, and the report-a-sentence entry. |
| `V.body` | L550 | The "Body" tab: heart-rate, HRV and resting heart-rate reading with data-age bands, body word, Garmin/Health Connect state, refresh. Not a medical device notice. |
| `V.archive` | L564 | The "Archive" tab: Moments list and a 7-day insights view, with loading, error, empty, few and list states. |
| `V.you` | L578 | Personal area ("אישי"): account, connections, data, settings entry points, logout. |
| `V.music` | L588 | Music settings: Spotify provider row, set length and variety (`setlen`, `advset`), genres, "what Kokonada learned", the explicit-content note, the "keep set order" toggle (`guard`) and background offers (`bgtog`). |
| `V.vault` | L600 | Health data and account ("כספת"): consent state, age consent, connected phone, rights, withdraw, delete, export. |
| `V.widget` | L613 | Illustration of the Android home-screen widget (not an in-app screen); states with and without app lock. |
| `V.lock` | L619 | Illustration of the lock-screen notification (not an in-app screen). |
| `V.doc` | L623 | In-app document reader: `DOCS` (privacy, terms, licenses, a11y) and the health-consent record page. |
| `V.delpend` | L627 | Account-deletion pending / in-progress screen with server and offline variants and undo. |
| `V.about` | L630 | About screen: version, open-source licences, fonts, data controller, complaint, accessibility statement, support. |
| `V.crash` | L887 | Crash screen: restart and send a report by email. |
| `V.update` | L888 | Forced-update screen: the installed version no longer works with the server. |
| `V.down` | L889 | Full-screen "cannot reach the server" family: no internet, wrong phone clock, maintenance, no answer. |
| `V.hcentry` | L890 | Entry screen when the app is opened from Health Connect (privacy-rationale intent): explains and routes to consent. |
| `V.remote` | L938 | Account ended remotely: deleted, signed out elsewhere, or other (texts from `REMOTE`). |
| `V.termsno` | L939 | Blocked state after declining new terms: re-read, export the data, or delete the account. |
| `V.notif` | L1026 | Notification settings: reminder, updates, background offers, system-permission state. |
| `V.shade` | L1034 | Illustration of the Android notification shade (not an in-app screen). |
| `V.applock` | L1041 | App-lock screen ("Kokonada נעולה") with unlock by biometrics or phone code. |
| `V.teen` | L1148 | Settings page for ages 16-17 ("עד גיל 18") and the same page after turning 18 ("ההגדרות מלפני גיל 18"). |
| `V.learned` | L1273 | "What Kokonada learned": learned rows (from `LRN`/state), forget one, reset all. |

## `V.splash`

**Purpose:** Opening splash: wordmark and tagline; after 0.6-1.5 s goes to `onb` (a returning user goes straight to `session`, a pending deletion to `delpend`).

- Defined: `prototype.html` L454
- Layout: pebble scene `SCN.splash` = [195, 422, 80, 1] (x, y, radius, ink; L388); in `ENTRY_SCR` (entry flow: neutral colour, no top/bottom scrims; offline banner reads "אין חיבור. כדי להמשיך צריך אינטרנט.")
- Reached from: `A.crashre`, `A.hcstart`

**Strings** (1 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| נושמים פעם אחת, ואז ממשיכים | One breath, then on we go |


## `V.onb`

**Purpose:** Three-line intro carousel (text from `ONB[S.onb]`) with skip; ends in the age gate.

- Defined: `prototype.html` L455
- Layout: pebble scene `SCN.onb` = [195, 300, 104, 1] (x, y, radius, ink; L388); in `ENTRY_SCR` (entry flow: neutral colour, no top/bottom scrims; offline banner reads "אין חיבור. כדי להמשיך צריך אינטרנט.")
- Value-driven variants (state field compared with literals): `onb` = `2`
- Fires (UI action keys, `A` key `:` arg): `go:age`, `onbnext`
- Navigates to: `age`
- Constants with text: `ONB`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות. | An AI service suggests the songs from what you mark. It can get things wrong. |
| דילוג | Skip |
| להתחיל | Start |
| להמשיך | Continue |

Via constant `ONB` (L332):

| Hebrew | English |
|---|---|
| מה שמרגישים, בנגיעה אחת. | How you feel, in one touch. |
| והמוזיקה נבנית מזה, לרגע הזה. | And the music is built from it, for this moment. |
| ואם רוצים, הדופק יכול להציע כוונון. | And if you like, your heart rate can offer a change. |


## `V.age`

**Purpose:** Age gate: birth month and year (two pickers), consent to keep the check result, privacy-policy link; under 16 is blocked.

- Defined: `prototype.html` L460
- Layout: pebble scene `SCN.age` = [195, 250, 84, 1] (x, y, radius, ink; L388); in `ENTRY_SCR` (entry flow: neutral colour, no top/bottom scrims; offline banner reads "אין חיבור. כדי להמשיך צריך אינטרנט.")
- Other state read while rendering (truthiness / values): `bm`, `by`, `endNote`, `ageOk`
- Fires (UI action keys, `A` key `:` arg): `agesel:m`, `agesel:y`, `agec`, `doc:privacy`, `agego`
- Navigates to: `doc`, `blocked` (via action `agego`), `signin` (via action `agego`)
- Opens sheets: `agepk` (via action `agesel`), `teenhi` (via action `agego`)
- Helpers used (transitively): `note`, `AGEN`
- Constants with text: `MONTHS` (shared)
- Reached from: `A.delnow`, `A.onbnext`, `A.relogin`, `A.logout`, `A.delete`, `A.remotein`, `V.onb (UI go:age)`, `V.delpend (UI go:age)`, `V.remote (UI go:age)`

**Strings** (12 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מתי נולדת? | When were you born? |
| חודש ושנה, כדי לבדוק שהאפליקציה פתוחה עבורך. | Month and year, to check the app is open to you. |
| [בעל השליטה במידע] · [כתובת לפניות פרטיות] · {} | — |
| חודש | Month |
| בחירה | Choose |
| חודש לידה | Birth month |
| שנה | Year |
| שנת לידה | Birth year |
| הסכמה לשמירת תוצאת הבדיקה ותאריך המעבר שלה{} | e.g. «הסכמה לשמירת תוצאת הבדיקה ותאריך המעבר שלה, וגם של החודש שבו מלאות 18» → I agree that the check result and the date I passed it are kept, and also the month I turn 18 |
| , וגם של החודש והשנה שבהם מלאות 18 | — |
| מדיניות הפרטיות | Privacy policy |
| להמשיך | Continue |


## `V.blocked`

**Purpose:** Dead end for under-16: the app is not open for them, no account created, birth date not stored.

- Defined: `prototype.html` L465
- Layout: pebble scene `SCN.blocked` = [195, 300, 84, 1] (x, y, radius, ink; L388); in `ENTRY_SCR` (entry flow: neutral colour, no top/bottom scrims; offline banner reads "אין חיבור. כדי להמשיך צריך אינטרנט.")
- Fires (UI action keys, `A` key `:` arg): `noop:close`
- Reached from: `A.agego`

**Strings** (3 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| האפליקציה לא פתוחה עבורך. | The app is not available to you. |
| לא נוצר חשבון, ותאריך הלידה לא נשמר. אם התאריך הוזן בטעות, אפשר לכתוב לנו: [כתובת לפניות]. | No account was created, and the birth date was not saved. If the date was entered by mistake, you can write to us: [contact address]. |
| סגירה | Close |


## `V.signin`

**Purpose:** Sign-in: Google button (illustration of the official button), email sign-up / log-in, terms checkbox, error and offline variants.

- Defined: `prototype.html` L466
- Layout: pebble scene `SCN.signin` = [195, 282, 82, 1] (x, y, radius, ink; L388); in `ENTRY_SCR` (entry flow: neutral colour, no top/bottom scrims; offline banner reads "אין חיבור. כדי להמשיך צריך אינטרנט.")
- Value-driven variants (state field compared with literals): `mqAcct` = `other`; `signKind` = `cancel` | `noacct` | `gps` | `off` | `same`; `termsNag` = `signup`
- Other state read while rendering (truthiness / values): `signErr`, `terms`, `minor`, `signBusy`
- Fires (UI action keys, `A` key `:` arg): `terms`, `doc:terms`, `google`, `emailgo:signup`, `emailgo:login`, `doc:privacy`
- Navigates to: `doc`, `connect` (via action `google`), `email` (via action `emailgo`)
- Helpers used (transitively): `note`
- Reached from: `A.agego`, `V.email (UI go:signin)`

**Strings** (20 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מוזיקה לרגע הזה, בדיוק כמו שהוא. | Music for this moment, just as it is. |
| קראתי ואישרתי את {} | — |
| הכפתור כאן הוא המחשה. במוצר: הכפתור הרשמי של Google, בשפת האפליקציה. | This button is an illustration. In the product: Google's official button, in the app's language. |
| יש בקשה של החשבון הקודם שעוד לא נשלחה. היא תישלח לבד כשהחיבור יחזור, בלי להיכנס אליו. | A request from the previous account has not been sent yet. It will be sent on its own when the connection is back, without signing in to it. |
| לא נבחר חשבון. אפשר לנסות שוב. | No account was chosen. You can try again. |
| אין חשבון Google בטלפון. אפשר להוסיף אחד בהגדרות. | There's no Google account on this phone. You can add one in Settings. |
| צריך לעדכן את Google Play Services. | Google Play services needs an update. |
| אין חיבור לאינטרנט. | No internet connection. |
| למייל הזה כבר יש חשבון עם סיסמה. נכנסים עם מייל, ומחברים את Google באזור האישי. | This email already has an account with a password. Sign in with email, then link Google under You. |
| הכניסה לא הושלמה. אפשר לנסות שוב. | Sign-in didn't finish. You can try again. |
| אישור תנאי השימוש | Accept the terms of use |
| תנאי השימוש | Terms of use |
| צריך לסמן את התיבה לפני ההרשמה. | — |
| צריך לסמן את התיבה לפני הכניסה. | — |
| לפני שמאשרים את התנאים, אפשר להתייעץ עם הורה או עם מבוגר שסומכים עליו. | Before you accept the terms, you can talk it over with a parent or an adult you trust. |
| המשך עם Google | Continue with Google |
| מתחברים… | — |
| הרשמה עם מייל | Sign up with email |
| כניסה עם מייל | Sign in with email |
| מדיניות הפרטיות | Privacy policy |


## `V.email`

**Purpose:** Email + password account flow in four modes (signup, login, reset, newpw) and a 6-digit code step; many error variants.

- Defined: `prototype.html` L476
- Layout: pebble scene `SCN.email` = [52, 98, 30, 1] (x, y, radius, ink; L388); in `ENTRY_SCR` (entry flow: neutral colour, no top/bottom scrims; offline banner reads "אין חיבור. כדי להמשיך צריך אינטרנט.")
- Value-driven variants (state field compared with literals): `eTries` = `1`
- Other state read while rendering (truthiness / values): `eMode`, `eStep`, `eBusy`, `eLockMail`, `ePwShow`, `eErr`, `eFb`, `eUnverNote`, `eEmail`, `eCode`, `eRestore`, `eCd`, `eRet`, `ePw`, `eNpw`
- Fires (UI action keys, `A` key `:` arg): `ecode`, `mailapp`, `eresend`, `estep:form`, `emode:reset`, `esubmit`, `emode:signup`, `emode:login`, `epwshow`, `eback`, `go:signin`
- Navigates to: `signin`, `connect` (via action `ecode`, `esubmit`)
- Helpers used (transitively): `EYE`, `EH`, `note`, `backBar`
- Reached from: `A.pwforgot`, `A.erelog`, `A.emailgo`, `A.notmego`

**Strings** (65 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| הסתרת הסיסמה | — |
| הצגת הסיסמה | Show password |
| אין חיבור לאינטרנט. אפשר לנסות שוב כשהחיבור יחזור. | No internet connection. You can try again when it's back. |
| החיבור נקטע לפני שקיבלנו תשובה. ננסה שוב לבד כשהחיבור יחזור. | The connection dropped before we got an answer. We'll try again by ourselves when it's back. |
| משהו השתבש אצלנו. אפשר לנסות שוב. | Something went wrong on our side. You can try again. |
| המייל או הסיסמה לא נכונים. | The email or password is wrong. |
| יותר מדי ניסיונות. אפשר לנסות שוב בעוד 15 דקות. | Too many tries. You can try again in 15 minutes. |
| שלחנו כבר כמה קודים למייל הזה. הקוד האחרון עדיין בתוקף, ואפשר לבקש קוד חדש בעוד 15 דקות. | We've already sent several codes to this email. The last code is still valid, and you can ask for a new code in 15 minutes. |
| הקוד לא נכון. {} | e.g. «הקוד לא נכון. נשארו [N] ניסיונות.» → That code is wrong. [N] tries left. |
| נשאר ניסיון אחד. | — |
| נשארו {} ניסיונות. | — |
| יותר מדי ניסיונות עם הקוד הזה, אז הוא נחסם. אפשר לבקש קוד חדש. | Too many tries with this code, so it is blocked. You can ask for a new code. |
| הקוד פג. אפשר לבקש קוד חדש. | The code has expired. You can ask for a new code. |
| הקוד הזה כבר לא בתוקף. אפשר לבקש קוד חדש. | This code is no longer valid. You can ask for a new code. |
| לבדוק שוב | Check again |
| המייל לא נראה תקין. | This email doesn't look right. |
| הסיסמה קצרה מדי. צריך לפחות 10 תווים. | The password is too short. It needs at least 10 characters. |
| הסיסמה הזאת נפוצה מדי או מכילה את המייל. כדאי לבחור אחרת. | This password is too common or contains your email. Choose another. |
| לפחות 10 תווים. משפט קצר שקל לזכור עובד טוב. | At least 10 characters. A short sentence that is easy to remember works well. |
| לנסות שוב | Try again |
| קוד לאיפוס סיסמה | Password reset code |
| בדיקת המייל | Check your email |
| קוד של 6 ספרות | 6-digit code |
| {} הקוד בתוקף 10 דקות. | e.g. «, שלחנו אליו קוד של 6 ספרות. הקוד בתוקף 10 דקות.» → , we sent it a 6-digit code. The code is valid for 10 minutes. |
| הקוד נבדק לבד אחרי הספרה השישית. אפשר גם להדביק אותו. לא הגיע? כדאי לבדוק בספאם ובקידומי מכירות. | The code is checked on its own after the sixth digit. You can also paste it. Not there? Check spam and promotions. |
| החשבון עוד לא אומת. שלחנו קוד של 6 ספרות אל | The account isn't verified yet. We sent a 6-digit code to |
| אם יש חשבון עם המייל | If there is an account with the email |
| , שלחנו אליו קוד של 6 ספרות. | — |
| שלחנו מייל אל | We sent an email to |
| : קוד של 6 ספרות, או הסבר אם כבר יש חשבון עם המייל הזה. | — |
| הקוד פג | Code expired |
| הקוד לא בתוקף | Code no longer valid |
| הקוד נחסם | Code blocked |
| קוד | Code |
| בודקים… | Checking… |
| חזרת. אפשר להזין את הקוד ששלחנו. הוא בתוקף עוד 8 דקות. | You're back. You can enter the code we sent. It's valid for 8 more minutes. |
| לפתוח את אפליקציית המייל | Open the email app |
| אפשר לשלוח קוד חדש בעוד | — |
| שניות | — |
| לשלוח קוד חדש | Send a new code |
| לתקן את המייל | Fix the email |
| צריך להיכנס שוב | Sign in again |
| כניסה עם מייל | Sign in with email |
| מטעמי אבטחה הכניסה פגה. אחרי הכניסה הבקשה תישלח. | For security, your sign-in expired. After you sign in, the request will be sent. |
| מייל | Email |
| סיסמה | Password |
| שכחתי סיסמה | Forgot password |
| כניסה | Sign in |
| נכנסים… | Signing in… |
| אין עדיין חשבון? יצירת חשבון | No account yet? Create one |
| איפוס סיסמה | Reset password |
| נשלח קוד למייל של החשבון, ואיתו אפשר לבחור סיסמה חדשה. | We send a code to the account email, and with it you can choose a new password. |
| לשלוח קוד | Send code |
| שולחים… | Sending… |
| סיסמה חדשה | New password |
| אחרי השמירה כל המכשירים יצאו מהחשבון, גם הזה, ונכנסים מחדש עם הסיסמה החדשה. נשלח גם מייל שמודיע שהסיסמה הוחלפה. | After saving, every device is signed out of the account, this one too, and you sign in again with the new password. We'll also email you that the password was changed. |
| לשמור סיסמה | Save password |
| שומרים… | Saving… |
| יצירת חשבון | Create an account |
| עם מייל וסיסמה, בלי Google. | With email and password, without Google. |
| נשלח למייל קוד אימות של 6 ספרות. החשבון נפתח רק אחרי שהקוד מאומת. | A 6-digit verification code is sent to your email. The account opens only after the code is verified. |
| ליצור חשבון | Create account |
| יוצרים… | Creating… |
| כבר יש חשבון? כניסה | Already have an account? Sign in |
| חזרה | Back |


## `V.connect`

**Purpose:** "What to connect?": Spotify (music), Health Connect, Garmin Connect, heart-rate strap; body data is optional; CTA into `session`.

- Defined: `prototype.html` L505; wrapped/extended at L1373
- Layout: pebble scene `SCN.connect` = [195, 330, 0, 1] (x, y, radius, ink; L388); in `ENTRY_SCR` (entry flow: neutral colour, no top/bottom scrims; offline banner reads "אין חיבור. כדי להמשיך צריך אינטרנט.")
- Value-driven variants (state field compared with literals): `spotify` = `expired`; `garmin` = `ok` | `waiting` | `unconf` | `linking` | `expired` | `denied` | `failed` | `noreturn`; `hcSt` = `update` | `unsupported` | `partial` | `throttled`; `hc` = `false`
- Other state read while rendering (truthiness / values): `spRevoked`, `spotOk`, `hcMissing`, `hcDenied`, `consentGiven`, `health`, `bleOn`, `hr`, `ble`, `whyOpen`, `wdPend`, `gModel`, `hcGone`
- Fires (UI action keys, `A` key `:` arg): `spotify`, `glink`, `noop:hcstore`, `hclink`, `noop:hcset`, `ble`, `why`, `go:session`
- Navigates to: `session`, `{S.consentFrom}` (via action `glink`)
- Opens sheets: `spotify` (via action `spotify`), `spreconn` (via action `spotify`), `spnotlisted` (via action `spotify`), `garmin` (via action `glink`), `os` (via action `hclink`), `blepick` (via action `ble`), `bleloc` (via action `ble`)
- Helpers used (transitively): `GT` (shared strings), `GSUB` (shared strings), `GNAME`, `HT` (shared strings), `HSUB`, `hcOn`, `ST`
- Constants with text: `WDC` (shared)
- Reached from: `A.esubmit`, `A.ecode`, `A.google`, `A.consentNo`, `A._cn`

**Strings** (31 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מה לחבר? | What to connect? |
| המוזיקה מתנגנת דרך Spotify Premium. נתוני גוף לא חובה: אפשר להתחיל רק עם מצב הרוח. | Music plays through Spotify Premium. Body data is optional: you can start with just your mood. |
| מוזיקה | Music |
| סמל | Logo |
| נתוני גוף · לא חובה | Body data · optional |
| שלושה חיבורים נפרדים. אפשר לחבר אחד, כמה, או אף אחד. | Three separate connections. Connect one, several, or none. |
| רצועת דופק | Heart-rate strap |
| החיבור פג, צריך לאשר שוב | — |
| הגישה ל־Spotify בוטלה. מה שהגיע מ־Spotify יימחק תוך 5 ימים. את הרשימה Kokonada Session אפשר למחוק ב־Spotify. | Access to Spotify was revoked. What came from Spotify will be deleted within 5 days. You can delete the Kokonada Session playlist in Spotify. |
| צריך Premium · גרסת בדיקה, לבודקים שנוספו מראש | Needs Premium · test version, for invited testers |
| ✓ מחובר | ✓ Connected |
| לחבר מחדש | Reconnect |
| חיבור | Connect |
| לנסות שוב | Try again |
| Health Connect לא מותקן במכשיר הזה. | — |
| לא אישרת בגיליון של Health Connect. אפשר לנסות שוב. | — |
| מחובר · דופק ו־HRV | Connected · heart rate and HRV |
| דופק ו־HRV שנשמרים בטלפון | Heart rate and HRV stored on your phone |
| לעדכון | — |
| להשלמה | — |
| להגדרות | — |
| להתקנה | — |
| בחירת נתונים | Choose data |
| Bluetooth · דופק חי בזמן סט. נשלח לשרת כדי להציע כוונון בזמן הסט, ונשמר עם הרגע 30 יום. המוזיקה משתנה רק כשמאשרים. נפתח אחרי ההסכמה. | Bluetooth · live heart rate during a set. Sent to the server to offer tuning during the set, kept with the moment for 30 days. The music changes only when you confirm. Available after consent. |
| מחוברת · {} לדקה | Connected · {} bpm |
| Bluetooth · דופק חי בזמן סט. נשלח לשרת כדי להציע כוונון בזמן הסט, ונשמר עם הרגע 30 יום. המוזיקה משתנה רק כשמאשרים. | Bluetooth · live heart rate during a set. Sent to the server to offer tuning during the set, kept with the moment for 30 days. The music changes only when you confirm. |
| למה אנחנו מבקשים את זה? | Why do we ask for this? |
| הגוף משלים את מה שסימנת. כשהדופק משתנה, Kokonada יכולה להציע מוזיקה רכה או חיה יותר, לכל היותר 2 הצעות בסט, והיא משתנה רק כשמאשרים. מ־Garmin Connect רק מציגים את הדופק במנוחה. רצועת דופק של Garmin עם Bluetooth (כמו HRM‑Pro), וגם שעון שמשדר דופק ב־Bluetooth, מתחברים כמו כל רצועה. בלי רצועה או Health Connect, Kokonada עובדת רק לפי הנקודות שלך. | — |
| מ־Garmin Connect מוצג רק הדופק במנוחה, במסך גוף. הוא לא משפיע על המוזיקה, גם כשהוא מגיע דרך | — |
| להמשיך | Continue |
| אחר כך | Later |

Via helper `HSUB()` (L379):

| Hebrew | English |
|---|---|
| הגישה ל־Health Connect הוסרה בהגדרות הטלפון. שום דבר חדש לא נקרא. | Access to Health Connect was removed in your phone settings. Nothing new is read. |
| צריך לעדכן את Health Connect כדי להתחבר. | — |
| Health Connect לא נתמך בטלפון הזה. | — |
| מחובר חלקית · חסרים נתונים | — |
| Android לא יציג שוב את הבקשה. אפשר לאשר בהגדרות של Health Connect. | — |


## `V.consent`

**Purpose:** Full-height health-data consent sheet shown before any body-data source connects; yes/no equal prominence; save-failed and offline variants.

- Defined: `prototype.html` L515; wrapped/extended at L1374
- Layout: pebble scene `SCN.consent` = [195, 330, 0, 1] (x, y, radius, ink; L388); in `ENTRY_SCR` (entry flow: neutral colour, no top/bottom scrims; offline banner reads "אין חיבור. כדי להמשיך צריך אינטרנט.")
- Other state read while rendering (truthiness / values): `consentV1`, `minor`, `submitting`, `consentErr`, `wdPend`, `tHist`
- Fires (UI action keys, `A` key `:` arg): `consentNo`, `consentYes`, `doc:privacy`
- Navigates to: `doc`, `connect` (via action `consentNo`), `{S.consentFrom}` (via action `consentNo`)
- Opens sheets: `os` (via action `consentYes`)
- Helpers used (transitively): `MINC`, `CONSENTX`
- Constants with text: `CONSENT` (shared), `WDC` (shared)
- Reached from: `A.consent`, `V.body (UI consent:body)`, `V.vault (UI consent:you)`, `V.doc (UI consent:you)`, `SH.context (UI consent:session)`

**Strings** (10 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לפני שמחברים נתוני גוף | Before connecting body data |
| נתוני בריאות הם מידע רגיש. כאן כתוב מה נקרא, למה, ואיך מבטלים. | Health data is sensitive. Here is what is read, why, and how to withdraw. |
| נוסח ההסכמה עודכן: לא קוראים יותר שינה; הדופק רק מציע כוונון ולא בונה את הסט; מ־Garmin Connect רק דופק במנוחה, להצגה בלבד; ועם רצועה אפשר לקבל הצעות גם כשהמסך כבוי. צריך לאשר שוב. | The consent text was updated: sleep is no longer read; heart rate only suggests tuning and does not build the set; from Garmin Connect only resting heart rate, for display only; and with a strap you can get suggestions with the screen off. Please agree again. |
| שומרים את ההסכמה שלך… | — |
| ההסכמה לא נשמרה כי אין חיבור. שום דבר לא נקרא ממקורות הגוף. | — |
| לא עכשיו | Not now |
| לנסות שוב | Try again |
| לא, תודה | No, thanks |
| לאשר | Agree |
| מדיניות הפרטיות | Privacy policy |

Via helper `MINC()` (L1141):

| Hebrew | English |
|---|---|
| בקצרה | In short |
| Kokonada קוראת דופק ו־HRV כדי להעריך את מצב הגוף ולהציע כוונון לסט. הסט עצמו נבנה רק ממה שסימנת, והמוזיקה משתנה רק כשמאשרים. זה מידע רגיש, ולכן צריך הסכמה. אפשר לסרב ולהמשיך רק עם הנקודות שמסמנים, ואפשר לבטל בכל רגע. | Kokonada reads heart rate and HRV to estimate your body state and suggest tuning for the set. The set itself is built only from what you marked, and the music changes only when you agree. This is sensitive information, so consent is needed. You can say no and carry on with only the points you mark, and you can withdraw at any moment. |
| עד גיל 18 הקריאה מ־Health Connect מתחילה מהיום, בלי 90 הימים שלפני. | Until 18, reading from Health Connect starts from today, without the 90 days before. |
| אם משהו לא ברור, אפשר לשאול הורה או מבוגר שסומכים עליו לפני שמאשרים. | If anything is unclear, you can ask a parent or an adult you trust before you agree. |

Via helper `CONSENTX()` (L1196):

| Hebrew | English |
|---|---|
| מ־Health Connect גם היסטוריה של עד 90 ימים אחורה, כמו זמן השמירה, | — |
| מ־Health Connect רק מהיום שבו מחברים (את 90 הימים שלפני אפשר להוסיף בהגדרות עד גיל 18), | — |


## `V.session`

**Purpose:** The "Now" tab: mood plate (0-3 taps), context row, first-run coach bubble, connection warnings, and the CTA that builds the set (`tune`) or saves the moment.

- Defined: `prototype.html` L520
- Layout: pebble scene `SCN.session` = [195, 400, 124, 1] (x, y, radius, ink; L388); highlights tab `session`
- Value-driven variants (state field compared with literals): `spotify` = `ok` | `expired`; `garmin` = `ok` | `waiting` | `expired`; `age` = `live` | `hours` | `old`; `acct` = `email`; `hc` = `false`; `scr` = `session`; `playState` = `device` | `spclosed` | `fail` | `end` | `acct` | `ext`
- Other state read while rendering (truthiness / values): `taps`, `spotOk`, `afterMode`, `bleRe`, `bleLost`, `bleOn`, `hr`, `health`, `hcGone`, `hcDenied`, `returning`, `staleSet`, `staleAt`, `bodyI`, `nav3`, `set`, `act`, `offline`, `srvDownMode`, `gModel`, `clk`, `eEmail`, `setLen`, `dir`, `mgone`, `firstRun`, `coachDone`, `sheet`, `coachAck`, `ti`, `playing`
- Fires (UI action keys, `A` key `:` arg): `sheet:context`, `sheet:pick`, `undo`, `clear`, `well`, `aftersave`, `aftercancel`, `tune`, `savem`, `lastset`, `plate`, `go:you`, `sheet:setplan`, `coach:skip`, `coach:next`, `go:playing`, `resume`, `pp`, `tab:session`, `tab:body`, `tab:archive`
- Navigates to: `you`, `playing`, `session`, `body`, `archive`, `genesis` (via action `tune`)
- Opens sheets: `context`, `pick`, `setplan`, `nopremium` (via action `well`)
- Helpers used (transitively): `bodyLive`, `hcOn`, `GNAME`, `DP`, `hs`, `sentence`, `AV` (shared strings), `RIM`, `PW`, `PLANP`, `DIRK`, `LASTM`, `COACH`, `MINI` (shared strings), `tr`, `MST` (shared strings), `STOP`, `PLY`, `TAB` (shared strings)
- Constants with text: `WELL`, `AGE` (shared), `SECT` (shared), `BODYW`, `DIRS` (shared), `ARCH` (shared)
- Reached from: `A.back`, `A.moodonly`, `A.retune`, `A.savemg`, `A.bioOk`, `A.crashre`, `A.downretry`, `A.downgo`, `A.after`, `V.connect (UI go:session)`, `V.genesis (UI go:session)`, `V.playing (UI go:session)`, `V.archive (UI go:session)`

**Strings** (42 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מתחברים שוב לרצועה… | Reconnecting to the strap… |
| הרצועה התנתקה · קריאה אחרונה לפני 2 דק׳ | — |
| חי · {} לדקה | Live · {} bpm |
| · לתצוגה בלבד | — |
| Health Connect · אין גישה | Health Connect · no access |
| אין קריאה עדכנית של הדופק | No recent heart-rate reading |
| רק מצב רוח | Mood only |
| עכשיו | Now |
| לפני 3 שעות | — |
| לפני כמה דקות | — |
| ואיך עכשיו? | How is it now? |
| ככה זה עכשיו. | This is how it is now. |
| הסט מ־{} הסתיים. | e.g. «הסט מ־12:05 הסתיים.» → The set from 12:05 has ended. |
| דניאל | Daniel |
| הגוף שלך עכשיו. | Your body, now. |
| הגוף שלך, {}. | e.g. «הגוף שלך, לפני כמה דקות.» → Your body, a few minutes ago. |
| מה ההרגשה? | How do you feel? |
| נקודה על הלוח. היא נשמרת רק עם הרגע הזה. | A point on the board. It is kept only with this moment. |
| מה ההרגשה עכשיו? | How do you feel now? |
| לפי הדופק הגוף {}. ומה ההרגשה {}? | e.g. «לפי הדופק הגוף שקט. ומה ההרגשה היום?» → By heart rate your body is quiet. And how do you feel today? |
| מה ההרגשה {}? | e.g. «מה ההרגשה היום?» → How do you feel today? |
| ומה ההרגשה? נגיעה בחלוק תוסיף אותה. | And how do you feel? Touch the pebble to add it. |
| נגיעה בחלוק מסמנת נקודה, עד שלוש. | Touch the pebble to mark a point, up to three. |
| {} מתוך 3 נקודות. נגיעה מסמנת את ההרגשה | {} of 3 points. A touch marks how you feel |
| שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות.{} | e.g. «שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות. הצבע והמילה בחלוק הם הערכה אוטומטית…» → AI suggests the songs from what you mark. It can be wrong. The pebble's colour and word are an automatic body estimate from your heart rate. |
| הצבע והמילה בחלוק הם הערכה אוטומטית של מצב הגוף לפי הדופק. | The colour and word on the pebble are an automatic estimate of your body's state from your heart rate. |
| הקשר | Context |
| לא חובה | — |
| בחירה מרשימה | Choose from a list |
| הסרת האחרונה | Remove last |
| ניקוי | Clear |
| {} מתוך 3 · הבחירה שלך | {} of 3 · your choice |
| הגוף · הערכה מהדופק | Body · estimate from heart rate |
| נגיעה כאן | Touch here |
| · לא חובה | · optional |
| לשמור עם הרגע | Save with the moment |
| ביטול | Cancel |
| ליצור סט | Make a set |
| לשמור את הרגע | Save the moment |
| הסט ייבנה כשהחיבור יחזור. | The set will be made when the connection is back. |
| הסט ייבנה כשהשרת יחזור. | The set will be built when the server is back. |
| להמשיך את "{}" | e.g. «להמשיך את "ערב שקט"» → Continue “Quiet evening” |

Via helper `DP()` (L924):

| Hebrew | English |
|---|---|
| בוקר טוב | — |
| הבוקר | This morning |
| צהריים טובים | — |
| היום | Today |
| ערב טוב | — |
| הערב | — |
| היי | — |
| עכשיו | Now |

Via helper `sentence()` (L431):

| Hebrew | English |
|---|---|
| באמצע. | In the middle. |

Via helper `RIM()` (L451):

| Hebrew | English |
|---|---|
| יותר אנרגיה | More energy |
| פחות אנרגיה | Less energy |
| נעים | Pleasant |
| לא נעים | Unpleasant |

Via helper `PLANP()` (L1259):

| Hebrew | English |
|---|---|
| {} דק׳ | — |
| הסט הבא: אורך וכיוון | Next set: length and direction |

Via helper `COACH()` (L432):

| Hebrew | English |
|---|---|
| נגיעה בלוח מסמנת את ההרגשה עכשיו. | Touch the board to mark how you feel now. |
| למעלה יותר אנרגיה, ימינה נעים יותר. | Up is more energy, right is more pleasant. |
| אפשר לסמן עוד שתי נקודות. | You can mark two more points. |
| כשמוכנים, הכפתור למטה שומר את הרגע בארכיון. | When you are ready, the button below saves the moment in the archive. |
| כשהחיבור יחזור, הכפתור למטה יבנה את הסט. | When the connection is back, the button below will make the set. |
| כשמוכנים, הכפתור למטה בונה את הסט לפי מה שסימנת. | When you are ready, the button below builds the set from what you marked. |
| שלב {} מתוך 3 | e.g. «שלב 1 מתוך 3» → Step 1 of 3 |
| דילוג | Skip |
| הבנתי | Got it |
| סיום | Done |

Via constant `WELL` (L337):

| Hebrew | English |
|---|---|
| החיבור ל־Spotify פג. צריך לאשר שוב. | — |
| לחבר מחדש | Reconnect |
| כדי לנגן צריך לחבר את Spotify. | To play music, connect Spotify. |
| חיבור | Connect |
| Spotify לא מותקנת במכשיר הזה. | — |
| כדי לנגן שיר מלא צריך Spotify Premium. | — |
| מה האפשרויות | — |
| Spotify מנגנת עכשיו במכשיר אחר. | Spotify is playing on another device now. |
| להעביר לכאן | — |

Via constant `BODYW` (L343):

| Hebrew | English |
|---|---|
| שקט | Quiet |
| פעיל | Active |
| מואט | Slowed |
| זריז | Brisk |
| יציב | Steady |


## `V.genesis`

**Purpose:** Set-building progress screen (3 steps) with failure, offline and "play last set" variants.

- Defined: `prototype.html` L534; wrapped/extended at L979
- Layout: pebble scene `SCN.genesis` = [195, 400, 124, 1] (x, y, radius, ink; L388); highlights tab `session`
- Value-driven variants (state field compared with literals): `genWhy` = `off` | `busy` | `timeout`
- Other state read while rendering (truthiness / values): `genFail`, `firstRun`, `gen`, `genReady`, `genSlow`
- Fires (UI action keys, `A` key `:` arg): `lastset`, `tune`, `savemg`, `go:session`, `genplay`
- Navigates to: `session`, `playing` (via action `lastset`, `tune`, `genplay`), `genesis` (via action `tune`)
- Constants with text: `GEN1`, `GEN`
- Reached from: `A.tune`

**Strings** (16 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לא הצלחנו לבנות סט חדש עכשיו. | — |
| הנקודות שסימנת שמורות. אפשר לנסות שוב. | — |
| הסט האחרון שלך מחכה, ואפשר לנסות שוב. | — |
| לנגן את הסט האחרון | — |
| לנסות שוב | Try again |
| לשמור בלי מוזיקה | Save without music |
| חזרה ללוח | Back to the board |
| החיבור נותק באמצע. | — |
| הנקודות שסימנת שמורות. כשהחיבור יחזור נבנה את הסט, והוא יחכה לך. | — |
| אי אפשר לבנות את הסט כרגע. | — |
| ננסה שוב לבד עוד מעט. הנקודות שסימנת שמורות. | — |
| זה לקח יותר מדי זמן. | — |
| הסט מוכן. | The set is ready. |
| הוא נבנה בזמן שהיית באפליקציה אחרת, אז הוא מחכה לך. | It was built while you were in another app, so it is waiting for you. |
| לנגן | Play |
| זה לוקח יותר זמן מהרגיל. | This is taking longer than usual. |

Via constant `GEN1` (L333):

| Hebrew | English |
|---|---|
| מכינים את הסט הראשון שלך. רק בפעם הראשונה… | Preparing your first set. Only the first time… |
| בוחרים קצב ואנרגיה… | Choosing tempo and energy… |
| המוזיקה מתחילה. | The music is starting. |

Via constant `GEN` (L336):

| Hebrew | English |
|---|---|
| קוראים את הנקודות שסימנת… | Reading the points you marked… |
| בוחרים קצב ואנרגיה… | Choosing tempo and energy… |
| המוזיקה מתחילה. | The music is starting. |


## `V.playing`

**Purpose:** Playing screen: Spotify cover and transport, up-next, "why this music", steering and heart-rate offers, end-of-set and failure states.

- Defined: `prototype.html` L535
- Layout: pebble scene `SCN.playing` = [195, 300, 0, 1] (x, y, radius, ink; L388); highlights tab `session`
- Value-driven variants (state field compared with literals): `extKind` = `long` | `out`; `fitAns` = `part` | `no`; `acct` = `email`; `setLen` = `20` | `60`; `playState` = `device` | `spclosed` | `fail` | `end` | `acct` | `ext`; `offerDir` = `dirUp` | `down`; `spotify` = `expired` | `nopremium`
- Other state read while rendering (truthiness / values): `pos`, `whyDone`, `ti`, `tk`, `cur`, `eEmail`, `noLearn`, `fitSkip`, `why`, `afterDone`, `gSet`, `dir`, `playing`, `offerN`, `steerWait`, `steerLast`, `offline`, `srvDownMode`, `offer`, `set`, `spotOk`, `bleWarm`, `health`, `bleOn`, `bleLost`, `bleLostBg`, `hcStale`, `steerNow`, `taps`, `scr`
- Fires (UI action keys, `A` key `:` arg): `go:session`, `sheet:trackfull`, `noop:spotify`, `resume`, `ble`, `prev`, `pp`, `next`, `go:receipt`, `sheet:upnext`, `go:you`, `fitask`, `whyc:{k}`, `sheet:setplan`, `whysave`, `whyskip`, `after`, `tune`, `fit:{k}`, `offerok`, `offerno`, `steer:-1`, `steer:1`, `tab:session`, `tab:body`, `tab:archive`
- Navigates to: `session`, `receipt`, `you`, `body`, `archive`, `genesis` (via action `tune`), `playing` (via action `tune`)
- Opens sheets: `trackfull`, `upnext`, `setplan`, `blepick` (via action `ble`), `bleloc` (via action `ble`)
- Helpers used (transitively): `tr`, `REM`, `PLANN`, `CUR`, `AV` (shared strings), `SPL` (shared strings), `ENDC`, `note`, `FITB`, `FITC`, `DIRK`, `DIRC`, `STOP`, `PLY`, `STEER`, `OFFON`, `HRSRC`, `SRCOK`, `RROW`, `TAB` (shared strings)
- Constants with text: `WHY` (shared), `DIRS` (shared), `EXTW`
- Reached from: `A.lastset`, `A.tune`, `A.genplay`, `A.aftersave`, `A.aftercancel`, `V.session (UI go:playing)`, `V.receipt (UI go:playing)`, `V.body (UI go:playing)`, `V.archive (UI go:playing)`

**Strings** (28 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| עטיפת האלבום מ־Spotify | Album art from Spotify |
| בלי שינוי ובלי טקסט מעליה | Unaltered, no text over it |
| {}ללוח | — |
| נשארו {} דק׳ | {} min left |
| השם המלא של השיר | Full track name |
| · טוען את השיר… | — |
| Spotify מנגנת עכשיו במכשיר אחר. | Spotify is playing on another device now. |
| Spotify נסגרה בטלפון, אז הנגינה נעצרה. | Spotify was closed on the phone, so playback stopped. |
| הנגינה נעצרה במכשיר הזה. | Playback stopped on this device. |
| לנגן כאן | Play here |
| לפתוח שוב | Open again |
| להמשיך כאן | Continue here |
| הסט נגמר אחרי השהיה ארוכה, וההתראה הקבועה ירדה. הנקודות שמורות. | The set ended after a long pause, and the ongoing notification was removed. Your points are saved. |
| המוזיקה נעצרה מחוץ ל־Kokonada. הכוונון מחכה, והדופק לא נשמר בזמן ההשהיה. | The music was paused outside Kokonada. Tuning is waiting, and heart rate is not saved during the pause. |
| המוזיקה נעצרה: {}. הכוונון מחכה, והדופק לא נשמר בזמן ההשהיה. | e.g. «המוזיקה נעצרה: שיחה. הכוונון מחכה, והדופק לא נשמר בזמן ההשהיה.» → The music stopped: a call. Tuning is waiting, and heart rate is not saved during the pause. |
| להמשיך | Continue |
| ב־Spotify בטלפון מחובר חשבון אחר מזה שחיברת. נכנסים שם לחשבון שחיברת. | Spotify on this phone is signed in to a different account from the one you connected. Sign in there to the account you connected. |
| לפתוח | Open |
| אין חיבור. השיר שכבר נטען ממשיך, והסט הבא ייבנה כשהחיבור יחזור. | No connection. The track already loaded keeps playing, and the next set is built when the connection is back. |
| הרצועה התנתקה. המוזיקה ממשיכה לפי מה שסימנת. | The strap disconnected. The music carries on from what you marked. |
| לחבר שוב | Connect again |
| השיר הקודם | Previous track |
| השהיה | Pause |
| ניגון | Play |
| השיר הבא | Next track |
| מה היה בסט | What was in this set |
| למה המוזיקה הזו | Why this music |
| הבא בתור | Up next |

Via helper `ENDC()` (L1263):

| Hebrew | English |
|---|---|
| הסט הסתיים. מהסט הזה Kokonada לא לומדת. | The set has ended. Kokonada does not learn from this set. |
| הסט הסתיים. | The set has ended. |
| להגיד אם התאים | Say if it fit |
| הסט הסתיים. הוא התאים לרגע? | The set has ended. Did it fit the moment? |
| מה לא התאים? | What didn't fit? |
| מהסט הזה Kokonada לא לומדת, אז התשובה נשמרת רק עם הרגע. | Kokonada doesn't learn from this set, so the answer is kept only with the moment. |
| אפשר לבחור כמה, או לדלג. הסט הבא ייקח את זה בחשבון. | Pick any, or skip. The next set will take it into account. |
| מ"לא הסגנון" Kokonada לא לומדת. אפשר לבחור סגנון בעצמך. | Kokonada doesn't learn from "not the style". You can choose a style yourself. |
| לבחור סגנונות לסט הבא | Choose styles for the next set |
| לשמור | Save |
| לדלג | Skip |
| הסט הסתיים. התשובה נשמרה עם הרגע, תודה. | The set has ended. Your answer was saved with the moment, thank you. |
| הנקודה של סוף הסט נשמרה עם הרגע. | The end-of-set point was saved with the moment. |
| ואיך עכשיו? | How is it now? |
| · לסמן על הלוח, לא חובה | · mark the board, optional |
| עוד {} דק׳ {} | e.g. «עוד 20 דק׳ כאלה» → 20 more min like this |
| כאלה | — |
| · לפי הסט הבא | — |
| סט חדש | New set |

Via helper `FITC()` (L1400):

| Hebrew | English |
|---|---|
| כן | Yes |
| חלקית | Partly |
| לא | No |

Via helper `STEER()` (L1238):

| Hebrew | English |
|---|---|
| לפי הדופק: שהסט יעלה לאט יותר ממה שבחרת, מהשיר הבא? | By your heart rate: let the set rise more slowly than you chose, from the next track? |
| לפי הדופק: לעבור לשירים רכים יותר מהשיר הבא? | By your heart rate: switch to softer tracks from the next one? |
| לפי הדופק: לעבור לשירים חיים יותר מהשיר הבא? | By your heart rate: switch to livelier tracks from the next one? |
| לאט יותר | More slowly |
| לעבור | Switch |
| כמו שבחרתי | As I chose |
| להשאיר כך | Keep as is |
| זו ההצעה האחרונה בסט הזה. המוזיקה משתנה רק כשמאשרים. | This is the last offer in this set. The music changes only when you confirm. |
| המוזיקה משתנה רק כשמאשרים. השיר הזה ממשיך. | The music changes only when you confirm. This track keeps playing. |
| אין חיבור. אפשר לכוון כשהחיבור יחזור. | No connection. You can steer when it is back. |
| השרת לא עונה. אפשר לכוון כשהוא יחזור. | The server isn't answering. You can steer when it's back. |
| לכוון מהשיר הבא | Tune from the next track |
| רך יותר | Softer |
| מהשיר הבא | From the next track |
| חי יותר | Livelier |

Via helper `RROW()` (L1243):

| Hebrew | English |
|---|---|
| מהשיר הזה: רך יותר, כמו שביקשת. | From this song: softer, as asked. |
| מהשיר הזה: חי יותר, כמו שביקשת. | From this song: livelier, as asked. |
| הרצועה מתייצבת · עוד אין הצעות | The strap is settling · no offers yet |
| הסט נשאר קרוב לנקודה שסימנת. | The set stays close to the point you marked. |
| הסט לפי ההקשר. | The set follows the context. |
| הסט נשאר באותה אנרגיה. | Same energy all through. |
| הסט יורד לאט. | Eases down slowly. |
| הסט עולה לאט. | Builds up slowly. |

Via constant `EXTW` (L926):

| Hebrew | English |
|---|---|
| שיחה | — |
| האוזניות נותקו | — |
| אפליקציה אחרת התחילה לנגן | — |
| מחוץ ל־Kokonada | — |


## `V.receipt`

**Purpose:** "Why this music": what the set was built from, what was asked of it, where the data goes, and the report-a-sentence entry.

- Defined: `prototype.html` L542; wrapped/extended at L1392
- Layout: pebble scene `SCN.receipt` = [195, 360, 0, 0.8] (x, y, radius, ink; L388); highlights tab `session`
- Value-driven variants (state field compared with literals): `garmin` = `ok` | `waiting` | `expired`; `lang` = `en`; `playState` = `end`; `hc` = `false`
- Other state read while rendering (truthiness / values): `offline`, `taps`, `health`, `bleWarm`, `act`, `gSet`, `ti`, `rcptBack`, `dir`, `cur`, `gModel`, `bleOn`, `hcGone`, `hcDenied`, `gLike`, `gNo`, `shifts`, `dirSoft`, `noLearn`, `bleLost`, `trail`, `bgTune`, `scr`
- Fires (UI action keys, `A` key `:` arg): `go:playing`, `sheet:aireport`, `noop:open`, `go:archive`, `tab:session`, `tab:body`, `tab:archive`
- Navigates to: `playing`, `archive`, `session`, `body`
- Opens sheets: `aireport`
- Helpers used (transitively): `backBar`, `note`, `RHEAD`, `DIRC`, `CUR`, `GNAME`, `sentence`, `HRSRC`, `hcOn`, `SRC`, `GNAMES`, `GLINE` (shared strings), `GEFF`, `RVALS`, `LINEP`, `DPATH`, `DPK`, `RDIR`, `TRAILH`, `NPT`, `SPL` (shared strings), `FGON`, `TAB` (shared strings)
- Constants with text: `SECT` (shared), `GENR` (shared), `DIRS` (shared)
- Reached from: `A.mwhy`, `V.playing (UI go:receipt)`

**Strings** (31 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| למה המוזיקה הזו | Why this music |
| 1 · ממה נבנה הסט | 1 · What the set is built from |
| 2 · מה ביקשנו מהסט | 2 · What we asked of the set |
| סגנונות | Styles |
| הטווחים נגזרים אצלנו מהנקודות ומהכיוון, ולפיהם נבחרים השירים. זו לא מדידה של השירים. אזור מפוספס הוא מה שהסט נמנע ממנו. | We derive these ranges from your points and direction, and pick songs by them. They are not a measurement of the songs. The striped area is what the set avoids. |
| 3 · לאן המוזיקה הולכת | 3 · Where the music is going |
| הקריאות שלך מוצפנות בדרך ובשרתים שלנו. שירות ה־AI שמציע שירים לא מקבל קריאות גוף או משהו שנגזר מהן, ולא את השם שלך. הוא מקבל רק את הנקודות, ואת ההקשר והסגנונות שבחרת מרשימות סגורות. הכיוון, הכפתורים והסיבות מופעלים אצלנו. המילים שכתבת לא יוצאות מהטלפון. {} Kokonada אינה מכשיר רפואי, ואינה מיועדת לאבחון, לטיפול, לריפוי או למניעה של מצב רפואי כלשהו. | e.g. «הקריאות שלך מוצפנות בדרך ובשרתים שלנו. שירות ה־AI שמציע שירים לא מקבל קריאות גוף או משהו ש…» → Your readings are encrypted in transit and on our servers. The AI service that suggests songs never gets body readings or anything derived from them, or your name. It gets only your points, and the context and styles you chose from closed lists. The direction, buttons and reasons are applied by us. The words you wrote never leave your phone. With the screen off, the ongoing notification offers tuning by heart rate, and the music changes only when you accept. Kokonada is not a medical device, and is not intended to diagnose, treat, cure or prevent any medical condition. |
| מנגן עכשיו | Now playing |
| ההסבר מהפעם האחרונה שהיה חיבור. ייתכן שהוא לא מעודכן. | The explanation from the last time there was a connection. It may be out of date. |
| לדווח על המשפט הזה | Report this sentence |
| נתוני {} מוצגים במסך גוף, אבל לא משמשים לבחירת המוזיקה. | {} data is shown on the Body screen, but not used to choose music. |
| {}, האחרונה ב"{}". | — |
| נקודה אחת | — |
| שתי נקודות | — |
| שלוש נקודות | — |
| בלי נקודות: הסט לפי ההקשר ולפי ברירת המחדל. | No points: the set follows the context and the defaults. |
| בלי נקודות ובלי נתוני גוף: הסט לפי ההקשר ולפי ברירת המחדל. | No points and no body data: the set follows the context and the defaults. |
| הדופק לא משנה את הסט. לפיו רק יכולה להופיע הצעה. | Heart rate does not change the set. It can only bring an offer. |
| מקור: {}. | Source: {}. |
| הרצועה מתייצבת. עד אז אין הצעות לפי הדופק. | The strap is settling. Until then, no heart-rate offers. |
| בלי נתוני גוף. | No body data. |
| פעילות: {}. | — |
| בלי פעילות. | No activity. |
| חי יותר | Livelier |
| רך יותר | Softer |
| מה התנגן | What played |
| הבא בתור | Up next |
| כשהמסך כבוי, ההתראה הקבועה מציעה כוונון לפי הדופק, והמוזיקה משתנה רק כשמאשרים. | With the screen off, the ongoing notification offers tuning by heart rate, and the music changes only when you accept. |
| כשהמסך כבוי הסט ממשיך לנגן כמו שנבנה, וההצעות מחכות עד שחוזרים לאפליקציה. | With the screen off, the set keeps playing as it was built, and offers wait until you return to the app. |
| כשהמסך כבוי הסט ממשיך לנגן כמו שנבנה. | When the screen is off, the set keeps playing as it was built. |
| ארכיון | Archive |

Via helper `RHEAD()` (L1244):

| Hebrew | English |
|---|---|
| הרצועה מתייצבת. עד אז אין הצעות לפי הדופק. | The strap is settling. Until then, no heart-rate offers. |
| הסט מתחיל במקום שסימנת ונשאר קרוב אליו. | The set starts where you marked and stays close to it. |
| הסט לפי ההקשר ולפי ברירת המחדל. | The set follows the context and the defaults. |
| הסט נשאר באותה אנרגיה. | Same energy all through. |
| הסט מתחיל במקום שסימנת ויורד לאט. | The set starts where you marked and slowly comes down. |
| הסט מתחיל במקום שסימנת ועולה לאט. | The set starts where you marked and slowly lifts. |

Via helper `sentence()` (L431):

| Hebrew | English |
|---|---|
| באמצע. | In the middle. |

Via helper `SRC()` (L380):

| Hebrew | English |
|---|---|
| רצועת דופק | Heart-rate strap |
| [מקור] דרך Health Connect | [source] via Health Connect |

Via helper `RVALS()` (L1249):

| Hebrew | English |
|---|---|
| עדיפות גבוהה | High priority |
| עדיפות בינונית | Medium priority |
| בלי העדפה | No preference |
| קצב השירים שביקשנו | Track tempo we asked for |
| תקרת אנרגיה | Energy ceiling |
| עד {}% | — |
| כלים אקוסטיים | Acoustic instruments |

Via helper `RDIR()` (L1250):

| Hebrew | English |
|---|---|
| שירים באותה אנרגיה לאורך הסט. | — |
| שירים רכים יותר לאורך הסט. | — |
| שירים חיים יותר לאורך הסט. | — |
| Kokonada בחרה לפי מה שסימנת וההקשר: הסט נשאר קרוב לנקודה שסימנת. | Kokonada chose from what you marked and the context: the set stays close to the point you marked. |
| בחרת: {}. ביקשנו {} | e.g. «בחרת: להישאר כאן. ביקשנו שירים באותה אנרגיה לאורך הסט.» → You chose: stay here. We asked for tracks with the same energy across the set. |
| בתחילת הסט אישרת עלייה מתונה יותר. | At the start of the set you confirmed a gentler rise. |
| הקו המקווקו: ההמשך אחרי מה שביקשת או אישרת בדרך. | The dashed line: the rest of the set after what you asked for or confirmed along the way. |
| הקו מתאר את מה שביקשנו מהמוזיקה, לא מדידה. | The line shows what we asked of the music, not a measurement. |
| מהסט הזה Kokonada לא לומדת. | Kokonada doesn't learn from this set. |

Via helper `TRAILH()` (L1253):

| Hebrew | English |
|---|---|
| הסט התחיל לפי {}. | e.g. «הסט התחיל לפי נקודה אחת ולפי הגוף.» → The set started from one point and your body. |
| ההקשר | — |
| הרצועה התייצבה. מכאן יכולות להופיע הצעות לפי הדופק. | The strap settled. From here, heart-rate offers can appear. |
| הרצועה התנתקה. הסט המשיך כמו שנבנה. | The strap disconnected. The set continued as it was built. |
| 4 · מה השתנה בדרך | 4 · What changed along the way |
| שורות שנגזרו מהדופק נמחקות עם הדופק של הסשן אחרי 30 יום. | Rows derived from heart rate are deleted with the session heart rate after 30 days. |

Via helper `NPT()` (L1252):

| Hebrew | English |
|---|---|
| נקודה אחת | — |
| שתי נקודות | — |
| שלוש נקודות | — |


## `V.body`

**Purpose:** The "Body" tab: heart-rate, HRV and resting heart-rate reading with data-age bands, body word, Garmin/Health Connect state, refresh. Not a medical device notice.

- Defined: `prototype.html` L550; wrapped/extended at L1337
- Layout: pebble scene `SCN.body` = [195, 212, 64, 0.85] (x, y, radius, ink; L388); highlights tab `body`
- Value-driven variants (state field compared with literals): `hcImport` = `run` | `part` | `d30`; `garmin` = `ok` | `waiting` | `expired`; `age` = `old` | `hours` | `live`; `acct` = `email`; `hc` = `false`; `playState` = `device` | `spclosed` | `fail` | `end` | `acct` | `ext`
- Other state read while rendering (truthiness / values): `health`, `syncing`, `minor`, `tHist`, `hcGone`, `bleOn`, `hr`, `bodyI`, `set`, `hcPartial`, `wdPend`, `eEmail`, `gModel`, `hcDenied`, `ti`, `playing`, `scr`
- Fires (UI action keys, `A` key `:` arg): `resync`, `hcagain`, `noop:hc`, `go:you`, `consent:body`, `go:playing`, `resume`, `pp`, `tab:session`, `tab:body`, `tab:archive`
- Navigates to: `you`, `consent`, `playing`, `session`, `body`, `archive`
- Opens sheets: `os` (via action `hcagain`)
- Helpers used (transitively): `AV` (shared strings), `GNAME`, `PW`, `SRC`, `hcOn`, `MINI` (shared strings), `tr`, `MST` (shared strings), `STOP`, `PLY`, `TAB` (shared strings), `GONLY`, `GBODY`
- Constants with text: `AGE` (shared)

**Strings** (37 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| גוף | Body |
| ביטחון: | Confidence: |
| תנודתיות הדופק (HRV) | Heart-rate variability (HRV) |
| דופק במנוחה | Resting heart rate |
| לדקה | bpm |
| ממוצע 7 ימים | 7-day average |
| Kokonada אינה מכשיר רפואי, ואינה מיועדת לאבחון, לטיפול, לריפוי או למניעה של מצב רפואי כלשהו. | Kokonada is not a medical device, and is not intended to diagnose, treat, cure or prevent any medical condition. |
| מסנכרן… | — |
| רענון | Refresh |
| Health Connect נקרא מהיום. עד גיל 18 לא מביאים 90 יום אחורה, אלא אם מדליקים את זה בהגדרות. | Health Connect is read from today. Until 18 we do not bring in 90 days back unless you turn it on in settings. |
| מביאים מ־Health Connect את 90 הימים האחרונים. אפשר להמשיך בינתיים. | — |
| חלק מההיסטוריה עוד לא הגיע. נמשיך בפתיחה הבאה. | — |
| Health Connect נותן כאן רק 30 ימים אחורה. | — |
| Health Connect · אין גישה · {} | — |
| לאשר שוב | Allow again |
| מסנכרן עם {}… | — |
| אין קריאה מ־24 השעות האחרונות. הנתונים למטה ישנים. | — |
| עודכן {}{} | — |
| עכשיו, מהרצועה | — |
| · ביטחון נמוך | — |
| אין קריאה עדכנית | — |
| לדקה · {} | — |
| חי | Live |
| נמוך | Low |
| בינוני | medium |
| לא שיתפת את הנתון הזה. | — |
| לאשר ב־Health Connect{} | — |
| לפני יומיים | — |
| הבוקר | This morning |
| מקורות | Sources |
| מה מחובר ומה לא | What is connected and what is not |
| 2 מקורות | 2 sources |
| מקור אחד | 1 source |
| כאן יופיע הגוף שלך. | Your body will appear here. |
| כרגע Kokonada עובדת רק לפי מצב הרוח, וזה בסדר גמור. אחרי חיבור רצועת דופק או Health Connect יופיעו כאן דופק ותנודתיות הדופק. | For now Kokonada works from your mood alone, and that is completely fine. After you connect a heart-rate strap or Health Connect, your heart rate and HRV appear here. |
| ביטול ההסכמה ממתין לחיבור. אפשר לחבר נתוני גוף שוב אחרי שהביטול יושלם. | Consent withdrawal is waiting for a connection. You can connect body data again after the withdrawal completes. |
| לחבר נתוני גוף | Connect body data |

Via helper `SRC()` (L380):

| Hebrew | English |
|---|---|
| רצועת דופק | Heart-rate strap |
| [מקור] דרך Health Connect | [source] via Health Connect |

Via helper `GBODY()` (L1330):

| Hebrew | English |
|---|---|
| גוף | Body |
| דופק במנוחה | Resting heart rate |
| לדקה | bpm |
| ממוצע 7 ימים | 7-day average |
| מ־Garmin Connect מוצג רק דופק במנוחה. כדי לראות מצב גוף, מחברים רצועה או Health Connect. | From Garmin Connect we show only resting heart rate. To see a body state, connect a strap or Health Connect. |
| Kokonada אינה מכשיר רפואי, ואינה מיועדת לאבחון, לטיפול, לריפוי או למניעה של מצב רפואי כלשהו. | Kokonada is not a medical device, and is not intended to diagnose, treat, cure or prevent any medical condition. |
| מקורות | Sources |
| מקור אחד{} | — |
| מה מחובר ומה לא | What is connected and what is not |


## `V.archive`

**Purpose:** The "Archive" tab: Moments list and a 7-day insights view, with loading, error, empty, few and list states.

- Defined: `prototype.html` L564
- Layout: pebble scene `SCN.archive` = [195, 420, 0, 0.8] (x, y, radius, ink; L388); highlights tab `archive`
- Value-driven variants (state field compared with literals): `archTab` = `moments` | `insights`; `archState` = `loading` | `error` | `empty` | `few` | `list`; `pending` = `1`; `lang` = `en`; `garmin` = `ok` | `waiting` | `expired`; `hc` = `false`; `acct` = `email`; `playState` = `device` | `spclosed` | `fail` | `end` | `acct` | `ext`
- Other state read while rendering (truthiness / values): `mgone`, `health`, `mq`, `offline`, `srvFail`, `taps`, `wdPend`, `tzAway`, `set`, `bleOn`, `hcGone`, `hcDenied`, `gModel`, `eEmail`, `ti`, `playing`, `scr`
- Fires (UI action keys, `A` key `:` arg): `atab:moments`, `atab:insights`, `go:session`, `noop:hc`, `archretry`, `mqretry`, `pmom:{i}`, `moment:{a.id}`, `go:you`, `go:playing`, `resume`, `pp`, `tab:session`, `tab:body`, `tab:archive`
- Navigates to: `session`, `you`, `playing`, `body`, `archive`
- Opens sheets: `pmoment` (via action `pmom`), `moment` (via action `moment`)
- Helpers used (transitively): `WDL`, `miniPeb`, `GONLY`, `hcOn`, `GNAME`, `AV` (shared strings), `MINI` (shared strings), `tr`, `MST` (shared strings), `STOP`, `PLY`, `TAB` (shared strings)
- Constants with text: `ARCH` (shared), `WEEK`
- Reached from: `V.receipt (UI go:archive)`

**Strings** (50 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| תצוגה | View |
| רגעים | Moments |
| 7 ימים | 7 days |
| אין כאן רגעים כרגע. | — |
| {} לסנכרון. | — |
| רגע אחד ממתין | — |
| {} רגעים ממתינים | — |
| הסיכום השבועי מחושב רק מהרגעים שנשארו בארכיון. | — |
| כל סט חדש יישמר כאן כרגע, עם הנקודות שסימנת. | Every new set is saved here as a moment, with the points you marked. |
| ליצור סט | Make a set |
| 7 הימים האחרונים לפי הסימונים שלך | The last 7 days, by what you marked |
| עוד אין שבוע שלם. | There is not a full week yet. |
| הסיכום יופיע כאן אחרי שבעה ימים. עד אז, כל יום עם נקודות יקבל כאן עיגול צבע משלו. | The summary appears here after seven days. Until then, each day with points gets its own coloured circle here. |
| כל חלוק הוא הממוצע של הנקודות שסימנת באותו יום. עיגול ריק: יום בלי נקודות. | Each pebble is the average of the points you marked that day. An empty circle: a day without points. |
| איפה היית ב־7 הימים האחרונים | Where you were over the last 7 days |
| סטים של מוזיקה | Music sets |
| ב־7 הימים האחרונים | in the last 7 days |
| דופק במנוחה | Resting heart rate |
| {} Kokonada אינה מכשיר רפואי, ואינה מיועדת לאבחון, לטיפול, לריפוי או למניעה של מצב רפואי כלשהו. לשאלות על הבריאות שלך כדאי לפנות לגורם רפואי. | e.g. «התובנות מחושבות מהנקודות שסימנת ומהדופק במנוחה מ־Health Connect. Kokonada אינה מכשיר רפואי…» → These insights are worked out from the points you marked and your resting heart rate from Health Connect. Kokonada is not a medical device, and is not intended to diagnose, treat, cure or prevent any medical condition. For questions about your health, talk to a healthcare professional. |
| {}, ובממוצע עם {} אנרגיה. {} נקודות ב־7 ימים. | e.g. «רוב הנקודות שלך היו נעימות, ובממוצע עם פחות אנרגיה. 8 נקודות ב־7 ימים.» → Most of your points were pleasant, on average with less energy. 8 points in 7 days. |
| בעיקר בצד הנעים. | Mostly on the pleasant side. |
| בעיקר בצד הפחות נעים. | — |
| רוב הנקודות שלך היו נעימות | — |
| רוב הנקודות שלך היו פחות נעימות | — |
| יותר | — |
| פחות | — |
| עוד מעט נקודות. | — |
| {} השבוע. התמונה תופיע מ־3 נקודות. | — |
| נקודה אחת | — |
| {} נקודות | — |
| בממוצע | on average |
| [מקור] דרך Health Connect | [source] via Health Connect |
| יופיע כאן אחרי חיבור נתוני גוף. | Appears here after body data is connected. |
| התובנות מחושבות מהנקודות שסימנת ומהדופק במנוחה מ־Garmin Connect. | — |
| התובנות מחושבות מהנקודות שסימנת ומהדופק במנוחה מ־Health Connect. | — |
| הארכיון לא נטען. | — |
| הרגעים שלך שמורים. זו רק בעיה בטעינה. | — |
| לנסות שוב | Try again |
| הרגעים שלך יחכו כאן. | — |
| כל סט נשמר כאן כרגע, עם הנקודות שסימנת, כדי שאפשר יהיה לחזור אליו וליצור ממנו סט חדש. | Every set is saved here as a moment, with the points you marked, so you can come back to it and make a new set from it. |
| ליצור את הסט הראשון | Make your first set |
| מחיקת רגע עוד לא הגיעה לשרת. ננסה שוב לבד.{} | — |
| לנסות עכשיו | Try now |
| ממתינים לסנכרון | — |
| רגע חדש | New moment |
| ממתין | — |
| יעלה אחרי שביטול ההסכמה יגיע לשרת, בלי קריאות הגוף | Uploads after the consent withdrawal reaches the server, without body readings |
| יעלה כשהחיבור יחזור | — |
| שעון הבית | Home time |
| ארכיון | Archive |

Via constant `WEEK` (L344):

| Hebrew | English |
|---|---|
| ו | Fr |
| ש | Sa |
| א | — |
| ב | — |
| ג | — |
| ד | D |
| היום | Today |


## `V.you`

**Purpose:** Personal area ("אישי"): account, connections, data, settings entry points, logout.

- Defined: `prototype.html` L578
- Layout: pebble scene `SCN.you` = [195, 128, 40, 0.85] (x, y, radius, ink; L388)
- Value-driven variants (state field compared with literals): `acct` = `email`; `spotify` = `expired`; `garmin` = `none` | `ok` | `waiting` | `unconf` | `expired` | `linking` | `noreturn` | `denied` | `failed`; `hcSt` = `update` | `unsupported` | `partial` | `throttled`; `hc` = `false`
- Other state read while rendering (truthiness / values): `eEmail`, `spRevoked`, `spotOk`, `wdPend`, `age`, `bleLost`, `bleRef`, `bleOn`, `consentGiven`, `adv`, `setLen`, `minor`, `wasMinor`, `gLinked`, `fieldFail`, `saver`, `fieldOn`, `health`, `wdDone`, `gModel`, `hcGone`, `hcDenied`, `lang`, `lockGone`, `noLock`, `appLock`, `lockAfter`, `remind`, `chanOff`, `remTime`, `ntfDenied`, `ntfPerm`, `tHist`
- Fires (UI action keys, `A` key `:` arg): `back:you`, `spotify`, `sheet:spotoff`, `sheet:gdisc`, `glink`, `sheet:hcdisc`, `hclink`, `bleoff`, `ble`, `noop:btset`, `go:music`, `go:teen`, `sheet:pwchg`, `sheet:emchg`, `sheet:gunlink`, `sheet:glinkacct`, `export`, `go:vault`, `sheet:logout`, `field`, `doc:what`, `doc:privacy`, `doc:terms`, `go:about`, `go:notif`, `sheet:lang`, `applock`, `lockafter:{k}`
- Navigates to: `you`, `music`, `teen`, `vault`, `doc`, `about`, `notif`, `{S.youBack}` (via action `back`), `session` (via action `back`), `{S.consentFrom}` (via action `glink`)
- Opens sheets: `spotoff`, `gdisc`, `hcdisc`, `pwchg`, `emchg`, `gunlink`, `glinkacct`, `logout`, `lang`, `spotify` (via action `spotify`), `spreconn` (via action `spotify`), `spnotlisted` (via action `spotify`), `garmin` (via action `glink`), `os` (via action `hclink`), `blepick` (via action `ble`), `bleloc` (via action `ble`), `exp` (via action `export`), `expauth` (via action `export`), `bio` (via action `export`, `applock`), `stepup` (via action `export→SUGATE`)
- Helpers used (transitively): `PW`, `GT` (shared strings), `GSUB` (shared strings), `GNAME`, `HT` (shared strings), `HSUB`, `hcOn`, `ST`, `DEVG`, `NSUB`, `NP`, `SWR`, `TSUB`
- Constants with text: `AGE` (shared), `ADV` (shared), `LANGN`
- Reached from: `V.session (UI go:you)`, `V.playing (UI go:you)`, `V.body (UI go:you)`, `V.archive (UI go:you)`, `V.you (UI back:you)`, `V.music (UI go:you)`, `V.vault (UI go:you)`, `V.doc (UI go:you)`, `V.about (UI go:you)`, `V.notif (UI go:you)`, `V.teen (UI go:you)`

**Strings** (53 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| חיבורים | Connections |
| סמל | Logo |
| רצועת דופק | Heart-rate strap |
| מוזיקה | Music |
| הנתונים שלך | Your data |
| השדה | The field |
| {}חזרה | — |
| ד | D |
| חשבון מייל | Email account |
| דניאל | Daniel |
| חשבון Google | Google account |
| החיבור פג, צריך לאשר שוב | — |
| הגישה ל־Spotify בוטלה. מה שהגיע מ־Spotify יימחק תוך 5 ימים. את הרשימה Kokonada Session אפשר למחוק ב־Spotify. | Access to Spotify was revoked. What came from Spotify will be deleted within 5 days. You can delete the Kokonada Session playlist in Spotify. |
| צריך Premium · גרסת בדיקה, לבודקים שנוספו מראש | Needs Premium · test version, for invited testers |
| לחבר מחדש | Reconnect |
| ניתוק | Disconnect |
| חיבור | Connect |
| לא מחובר | Not connected |
| ההסכמה בוטלה. הביטול יישלח לשרת כשיהיה חיבור | Consent withdrawn. The withdrawal is sent to the server when there is a connection |
| מחובר · דופק ו־HRV · עודכן {} | Connected · heart rate and HRV · updated {} |
| הגדרה | Settings |
| הרצועה התנתקה | — |
| אין הרשאת Bluetooth. אפשר לאשר בהגדרות. | — |
| מחוברת | Connected |
| Bluetooth · דופק חי בזמן סט. נשלח לשרת כדי להציע כוונון בזמן הסט, ונשמר עם הרגע 30 יום. המוזיקה משתנה רק כשמאשרים. | Bluetooth · live heart rate during a set. Sent to the server to offer tuning during the set, kept with the moment for 30 days. The music changes only when you confirm. |
| לחבר שוב | Connect again |
| להגדרות | — |
| הגדרות מוזיקה | Music settings |
| {} · סט של {} דק׳ | e.g. «באמצע · סט של 40 דק׳» → Middle · 40-min set |
| עד גיל 18 | Until 18 |
| הגדרות שמורות | Kept settings |
| הגדרות עד גיל 18 | Settings until 18 |
| ההגדרות מלפני גיל 18 | Settings from before 18 |
| החלפת סיסמה | Change password |
| החלפת מייל | Change email |
| כניסה עם Google | Sign in with Google |
| מחובר · אפשר להיכנס גם עם Google | Connected · you can also sign in with Google |
| לא מחובר · אפשר להוסיף | Not connected · you can add it |
| מייל | Email |
| המייל מגיע מ־Google, ואי אפשר לשנות אותו כאן. | Your email comes from Google and can't be changed here. |
| ייצוא של כל הנתונים | Export all your data |
| נתוני בריאות וחשבון | Health data and account |
| יציאה | Sign out |
| רקע חי | Living background |
| המכשיר הזה לא מריץ את הרקע החי, ולכן מוצג רקע קבוע באותם צבעים. כבוי = מסגרת שקטה. | This device does not run the living background, so a still background in the same colours is shown. Off = a still frame. |
| חיסכון בסוללה פעיל: הרקע זז לאט יותר ובלי הבהובים. | Battery saver is on: the background moves more slowly and without flicker. |
| השדה שנושם מאחורי המסכים. כבוי = מסגרת שקטה. | The field that breathes behind the screens. Off = a still frame. |
| ההסכמה לנתוני בריאות | Health data consent |
| הנוסח שאישרת, מילה במילה | The text you approved, word for word |
| הנוסח שיוצג לאישור | The text you will be asked to agree to |
| מדיניות הפרטיות | Privacy policy |
| תנאי השימוש | Terms of use |
| אודות, רישיונות ותמיכה | About, licences and support |

Via helper `HSUB()` (L379):

| Hebrew | English |
|---|---|
| הגישה ל־Health Connect הוסרה בהגדרות הטלפון. שום דבר חדש לא נקרא. | Access to Health Connect was removed in your phone settings. Nothing new is read. |
| צריך לעדכן את Health Connect כדי להתחבר. | — |
| Health Connect לא נתמך בטלפון הזה. | — |
| מחובר חלקית · חסרים נתונים | — |
| Android לא יציג שוב את הבקשה. אפשר לאשר בהגדרות של Health Connect. | — |

Via helper `DEVG()` (L1023):

| Hebrew | English |
|---|---|
| בטלפון הזה | On this phone |
| התראות | Notifications |
| שפה | Language |
| נעילת Kokonada | Kokonada lock |
| כבתה כי הוסרה נעילת המסך בטלפון. אפשר להפעיל שוב אחרי שמגדירים נעילת מסך. | Turned off because the phone's screen lock was removed. You can turn it on again after setting a screen lock. |
| צריך קודם נעילת מסך בטלפון. | Needs a phone screen lock first. |
| נפתחת עם טביעת אצבע, זיהוי פנים או קוד הטלפון | Opens with fingerprint, face or phone PIN |
| כבויה | Off |
| מתי לנעול | When to lock |
| כשהנעילה פעילה, ההתראות והווידג׳ט מראים רק את השם, בלי צבע, ו־Kokonada מוסתרת ברשימת האפליקציות האחרונות (Android 13 ומעלה). מעבר ל־Spotify, ל־Health Connect או להרשאה של Android לא נועל. המוזיקה ממשיכה לנגן. | While the lock is on, notifications and the widget show only the name, with no colour, and Kokonada is hidden in recent apps (Android 13 and later). Switching to Spotify, Health Connect or an Android permission doesn't lock. The music keeps playing. |
| מיד | Immediately |
| אחרי דקה | After 1 min |
| אחרי 5 דק׳ | After 5 min |

Via helper `NSUB()` (L1022):

| Hebrew | English |
|---|---|
| כבויות בהגדרות הטלפון | Off in phone settings |
| עוד לא אושרו | Not allowed yet |
| תזכורת בסביבות {} | e.g. «תזכורת בסביבות 20:00» → Reminder around 20:00 |
| התזכורת כבויה | Reminder off |

Via helper `TSUB()` (L1140):

| Hebrew | English |
|---|---|
| {} · בלי הצעות לתזכורת | e.g. «Health Connect רק מהיום · בלי הצעות לתזכורת» → Health Connect from today only · no reminder suggestions |
| Health Connect עם 90 יום אחורה | — |
| Health Connect רק מהיום | — |
| נשארו כמו שהיו לפני גיל 18 | Kept as they were before 18 |

Via constant `LANGN` (L1021):

| Hebrew | English |
|---|---|
| כמו בטלפון | Same as phone |
| עברית | עברית |


## `V.music`

**Purpose:** Music settings: Spotify provider row, set length and variety (`setlen`, `advset`), genres, "what Kokonada learned", the explicit-content note, the "keep set order" toggle (`guard`) and background offers (`bgtog`).

- Defined: `prototype.html` L588
- Layout: pebble scene `SCN.music` = [195, 440, 0, 0.85] (x, y, radius, ink; L388)
- Value-driven variants (state field compared with literals): `spotify` = `expired`; `lang` = `en`
- Other state read while rendering (truthiness / values): `offline`, `spRevoked`, `spotOk`, `spotOff`, `adv`, `setLen`, `guardOff`, `gLike`, `gNo`, `gSet`, `health`, `bgTune`, `bleOn`
- Fires (UI action keys, `A` key `:` arg): `go:you`, `spotify`, `sheet:spotoff`, `advset:{k}`, `setlen:{m}`, `sheet:genres`, `go:learned`, `guard`, `bgtog`, `noop:battery`
- Navigates to: `you`, `learned`
- Opens sheets: `spotoff`, `genres`, `spotify` (via action `spotify`), `spreconn` (via action `spotify`), `spnotlisted` (via action `spotify`), `bgintro` (via action `bgtog`)
- Helpers used (transitively): `backBar`, `GLINE` (shared strings), `GEFF`, `GNAMES`, `SWR`, `BGG`, `BGSRC`
- Constants with text: `ADV` (shared), `GENR` (shared)
- Reached from: `V.you (UI go:music)`, `V.notif (UI go:music)`, `V.learned (UI go:music)`

**Strings** (34 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| אורך הסט | Set length |
| הגדרות מוזיקה | Music settings |
| ההגדרות האלה משנות את הסט הבא, לא את מה שמתנגן עכשיו. | These settings change the next set, not what is playing now. |
| ספק | Provider |
| סמל | Logo |
| הסט | The set |
| כמה גיוון | How much variety |
| קרוב למה שסימנת | Close to what you marked |
| הרבה גיוון | Lots of variety |
| תוכן בוטה | Explicit content |
| Spotify לא מנגנת תוכן בוטה אם הוא כבוי בהגדרות של Spotify במכשיר הזה. | Spotify won't play explicit content if it is turned off in Spotify's settings on this device. |
| הלמידה | Learning |
| Spotify בזמן סט | Spotify during a set |
| Kokonada לא שומרת את האודיו ולא מחשבת מדדים מהשירים. שמות השירים בכל סט נשמרים בארכיון שלך עד 30 יום, ואז נמחקים. | Kokonada doesn't store audio or compute metrics from tracks. Track names in each set stay in your archive for up to 30 days, then are deleted. |
| אישי | You |
| שינויים נשמרים במכשיר ויעברו לסט הבא כשהחיבור יחזור. | Changes are saved on the device and apply to the next set when the connection is back. |
| הגישה ל־Spotify בוטלה. מה שהגיע מ־Spotify יימחק תוך 5 ימים. את הרשימה Kokonada Session אפשר למחוק ב־Spotify. | Access to Spotify was revoked. What came from Spotify will be deleted within 5 days. You can delete the Kokonada Session playlist in Spotify. |
| החיבור פג, צריך לאשר שוב | — |
| מחוברת · המוזיקה מתנגנת דרך Spotify. אם Spotify תבקש לאשר את החיבור מחדש, נראה את זה כאן. | Connected · music plays through Spotify. If Spotify asks to approve the connection again, you will see it here. |
| נותקה בטלפון · הניתוק בשרת ממתין לחיבור | Disconnected on this phone · the server disconnect waits for a connection |
| לא מחוברת. אפשר לשמור רגעים גם בלי מוזיקה. | Not connected. You can save moments without music too. |
| לחבר מחדש | Reconnect |
| ממתין לניתוק | — |
| ניתוק | Disconnect |
| חיבור | Connect |
| {} דק׳ | — |
| סגנונות | Styles |
| כל הסגנונות | All styles |
| Kokonada בוחרת מכל הסגנונות | Kokonada picks from all styles |
| מה Kokonada למדה | What Kokonada has learned |
| לראות, לשכוח שורה או לאפס הכול | See it, forget a row or reset everything |
| לשמור על סדר הסט | Keep the set's order |
| כבוי: ערבוב וחזרה ב־Spotify נשארים כמו שהם, והסט עלול להתנגן בסדר אחר. | Off: shuffle and repeat in Spotify stay as they are, and the set may play in a different order. |
| בזמן סט Kokonada מכבה ערבוב וחזרה ב־Spotify. בסוף הסט היא מחזירה אותם כמו שהיו ועוצרת את Kokonada Session, אם היא עוד מתנגנת. אם Android עוצר את Kokonada, ההגדרות חוזרות כשפותחים אותה. את Autoplay אפשר לכבות רק בהגדרות של Spotify. | During a set Kokonada turns off shuffle and repeat in Spotify. When the set ends it puts them back as they were and stops Kokonada Session, if it is still playing. If Android stops Kokonada, the settings come back when you open it. Autoplay can only be turned off in Spotify's settings. |

Via helper `BGG()` (L1024):

| Hebrew | English |
|---|---|
| כשהמסך כבוי | When the screen is off |
| הצעות כוונון כשהמסך כבוי | Tuning offers with the screen off |
| עם רצועת דופק, ההתראה הקבועה מציעה כוונון גם כשהמסך כבוי. כש־Health Connect הוא המקור, ההצעה מחכה עד שחוזרים לאפליקציה. | With a heart-rate strap, the ongoing notification offers tuning even with the screen off. When Health Connect is the source, the offer waits until you return to the app. |
| רק בזמן סט פעיל. כשהדופק משתנה, ההתראה הקבועה מציעה לכוון, והמוזיקה משתנה רק כשמאשרים. חל גם על הסט שמתנגן עכשיו. משתמש בסוללה. | Only during an active set. When your heart rate changes, the ongoing notification offers to tune, and the music changes only when you confirm. Applies to the set playing now too. Uses battery. |
| כבוי: הסט ממשיך לנגן כמו שנבנה, וההצעות מחכות עד שחוזרים לאפליקציה. | Off: the set keeps playing as it was built, and offers wait until you return to the app. |
| הגדרות הסוללה | Battery settings |
| בחלק מהטלפונים צריך לאפשר שם ל־Kokonada לפעול ברקע. | On some phones you need to allow Kokonada to run in the background there. |
| פועל רק כשרצועת דופק מחוברת. בלי רצועה אין הצעות כשהמסך כבוי. | Works only while a heart-rate strap is connected. Without a strap there are no offers while the screen is off. |


## `V.vault`

**Purpose:** Health data and account ("כספת"): consent state, age consent, connected phone, rights, withdraw, delete, export.

- Defined: `prototype.html` L600
- Layout: pebble scene `SCN.vault` = [195, 440, 0, 0.7] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Value-driven variants (state field compared with literals): `acct` = `email`; `garmin` = `ok` | `none` | `waiting` | `expired` | `linking` | `noreturn` | `denied` | `failed` | `unconf`
- Other state read while rendering (truthiness / values): `bgNote`, `wdHold`, `wdHeld`, `wdPend`, `health`, `consentGiven`, `wdDone`, `authExp`, `srvFail`, `bleLost`, `bleRef`, `bleOn`, `minor`, `newPhone`, `wdKept`, `gModel`
- Fires (UI action keys, `A` key `:` arg): `go:you`, `erelog`, `noop:relogin`, `wdretry`, `sheet:withdraw`, `consent:you`, `sheet:gdisc`, `glink`, `noop:hc`, `sheet:agewd`, `sheet:notme`, `sheet:rights`, `sheet:del`, `wdkeep`, `sheet:wdheldel`
- Navigates to: `you`, `consent`, `email` (via action `erelog`), `{S.consentFrom}` (via action `glink`)
- Opens sheets: `withdraw`, `gdisc`, `agewd`, `notme`, `rights`, `del`, `wdheldel`, `garmin` (via action `glink`)
- Helpers used (transitively): `backBar`, `WDHELD`, `GT` (shared strings), `GSUB` (shared strings), `GNAME`, `HT` (shared strings), `ST`, `SULIST`
- Reached from: `A.delundo`, `A.rightsdel`, `A.hcstart`, `V.you (UI go:vault)`, `SH.rights (UI go:vault)`

**Strings** (69 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| נתוני בריאות וחשבון | Health data and account |
| הסכמה לעיבוד נתוני בריאות | Consent to process health data |
| הסכמה לבדיקת הגיל | Consent to the age check |
| הטלפון המחובר | Signed-in phone |
| החשבון פתוח בטלפון אחד בכל פעם. כניסה בטלפון אחר מוציאה את הטלפון הזה. | The account is open on one phone at a time. Signing in on another phone signs this one out. |
| הטלפון הזה | This phone |
| עכשיו | Now |
| לפני כן: [דגם] · Android | Before: [model] · Android |
| יצא כשנכנסת בטלפון הזה | Signed out when you signed in on this phone |
| לפני 3 ימים | 3 days ago |
| כניסה מטלפון חדש שולחת מייל לכתובת של החשבון. | Signing in on a new phone sends an email to the account address. |
| מה נשמר וכמה זמן | What is kept and for how long |
| רגעים וסשנים | Moments and sessions |
| עד מחיקה | Until deleted |
| מילים שכתבת בסשן | Words you wrote in a session |
| 30 יום, רק בטלפון | 30 days, only on the phone |
| קריאות גוף | Body readings |
| 90 יום | 90 days |
| דופק מהסשן | Session heart rate |
| 30 יום | 30 days |
| שירים שהתנגנו | Tracks that played |
| עד 30 יום | Up to 30 days |
| מה שהכוונון למד | What tuning learned |
| קו הבסיס האישי | Personal baseline |
| 90 יום מהקריאה האחרונה | 90 days from the last reading |
| נתוני הבריאות נשמרים מוצפנים. אחרי ביטול ההסכמה, סשנים שהיה בהם דופק נשארים במקומם עם השעה, אבל בלי הכותרת והפעילות. | Health data is stored encrypted. After consent is withdrawn, sessions that had heart rate stay in place with their time, but without the title and activity. |
| מחיקת החשבון מוחקת קודם בשרת ואחר כך במכשיר. אחרי שהיא מתחילה בשרת אי אפשר לבטל אותה. | Account deletion deletes on the server first and then on the device. Once it starts on the server, it cannot be undone. |
| אישי | You |
| ביטול ההסכמה הושלם בשרת ב־[תאריך]. קריאות הגוף נמחקו. | — |
| ההסכמה בוטלה והקריאה נעצרה. כי הטלפון הזה חדש בחשבון, הנתונים יימחקו ב־[יום ושעה]. | Consent was withdrawn and reading stopped. Because this phone is new to the account, the data will be deleted on [day and time]. |
| בוטלה במכשיר | Withdrawn on the device |
| פעילה | Active |
| בוטלה | Withdrawn |
| לא ניתנה | Not given |
| כדי לשלוח את ביטול ההסכמה צריך להיכנס שוב לחשבון. הקריאות במכשיר עצורות. | — |
| ביטול ההסכמה עוד לא הגיע לשרת. ניסינו [N] פעמים מאז [תאריך]. הקריאות במכשיר עצורות, וננסה שוב לבד. | — |
| הקריאות ממקורות הגוף נעצרו במכשיר, ושום דבר חדש לא נשלח. מה שכבר שמור בשרת יימחק כשהביטול יגיע אליו. אפשר לחבר נתוני גוף שוב אחרי שהביטול יושלם. אם האפליקציה תימחק לפני שהחיבור יחזור, הבקשה לא תישלח. אפשר לבקש מחיקה גם באתר: [כתובת דף המחיקה]. | — |
| הביטול מיידי. המוזיקה ממשיכה לעבוד לפי מצב הרוח. | Withdrawal is immediate. Music keeps working from your mood. |
| אפשר לתת אותה בכל רגע, והיא נשמרת עם התאריך והנוסח שאישרת. | You can give it at any time, and it is saved with the date and the text you agreed to. |
| כניסה עם מייל | Sign in with email |
| כניסה עם Google | Sign in with Google |
| לנסות עכשיו | Try now |
| ביטול ההסכמה | Withdraw consent |
| לתת הסכמה | Give consent |
| לא מחובר. חיבור נפרד מ־Health Connect. | Not connected. A separate connection from Health Connect. |
| ההסכמה בוטלה, וביקשנו מ־Health Connect לסגור את ההרשאות. ייתכן שזה יופיע שם רק אחרי שהאפליקציה תיפתח מחדש. | Consent was withdrawn, and we asked Health Connect to close the permissions. This may show there only after the app is reopened. |
| ההרשאות ניתנו. הן נפרדות מההסכמה כאן. | Permissions granted. They are separate from the consent here. |
| עדיין לא נתת הרשאות שם. ההסכמה כאן לבד לא מספיקה לקריאה. | You have not granted permissions there yet. The consent here is not enough to read on its own. |
| ההרשאות שם נפרדות מההסכמה כאן | Permissions there are separate from the consent here |
| רצועת דופק | Heart-rate strap |
| לא פעילה · ההסכמה בוטלה | Inactive · consent withdrawn |
| הרצועה התנתקה. אפשר לחבר שוב באזור האישי. | — |
| אין הרשאת Bluetooth. אפשר לאשר בהגדרות. | — |
| {}דופק חי בזמן סט. נשלח לשרת כדי להציע כוונון בזמן הסט, ונשמר עם הרגע 30 יום. המוזיקה משתנה רק כשמאשרים. | e.g. «Bluetooth · דופק חי בזמן סט. נשלח לשרת כדי להציע כוונון בזמן הסט, ונשמר עם הרגע 30 יום. המ…» → Bluetooth · live heart rate during a set. Sent to the server to offer tuning during the set, kept with the moment for 30 days. The music changes only when you confirm. |
| מחוברת · | — |
| לא מחוברת · | — |
| נשמר שעברת את הבדיקה, מתי, ואיזה נוסח אישרת, וגם החודש והשנה שבהם מלאות 18. תאריך הלידה המלא לא נשמר. | We keep that you passed the check, when, which text you agreed to, and the month and year you turn 18. Your full date of birth is not saved. |
| נשמר שעברת את הבדיקה, מתי, ואיזה נוסח אישרת. תאריך הלידה לא נשמר. | We keep that you passed the check, when, and which text you agreed to. Your date of birth is not saved. |
| ביטול הסכמת הגיל | Withdraw age consent |
| מייל וסיסמה | Email and password |
| הטלפון הזה נכנס לחשבון לפני פחות מיממה. עד [יום ושעה], {} צריכים גם קוד שנשלח למייל. התקנה חדשה של האפליקציה נחשבת טלפון חדש. | e.g. «הטלפון הזה נכנס לחשבון לפני פחות מיממה. עד [יום ושעה], מחיקה, ייצוא, החלפת סיסמה ושינוי הכ…» → This phone signed in to the account less than a day ago. Until [day and time], deleting, exporting, changing the password and changing Google sign-in also need a code sent by email. A new install of the app counts as a new phone. |
| זה לא אני | This was not me |
| בקשה לגבי המידע שלך | A request about your data |
| עותק, תיקון, הגבלה ותלונה | Copy, correction, restriction and complaints |
| 90 יום מהשימוש האחרון, עד גיל 18 | 90 days from last use, until 18 |
| 365 יום מהשימוש האחרון | 365 days from last use |
| החודש והשנה שבהם מלאות 18 | Month and year you turn 18 |
| עד תחילת החודש שאחריהם | Until the start of the following month |
| מחיקת החשבון | Delete account |

Via helper `WDHELD()` (L1222):

| Hebrew | English |
|---|---|
| הנתונים נשמרו. ההסכמה עדיין בטלה, אז שום דבר חדש לא נקרא עד שנותנים אותה שוב. | The data was kept. Consent is still withdrawn, so nothing new is read until you give it again. |
| ההסכמה בוטלה מטלפון אחר | Consent was withdrawn from another phone |
| ב־[יום ושעה] ביטלו את ההסכמה לנתוני בריאות מ־[דגם הטלפון], שנכנס לחשבון לפני פחות מיממה. הקריאה נעצרה, והנתונים יימחקו ב־[יום ושעה]. אם זה לא היה ניסיון שלך, אפשר לשמור את הנתונים, וכדאי להחליף סיסמה. | On [day and time], health-data consent was withdrawn from [phone model], which signed in less than a day ago. Reading stopped, and the data will be deleted on [day and time]. If this wasn’t you, you can keep the data, and you should change your password. |
| לשמור את הנתונים | Keep the data |
| למחוק עכשיו | Delete now |

Via helper `SULIST()` (L1143):

| Hebrew | English |
|---|---|
| מחיקה, ייצוא, החלפת סיסמה או מייל ושינוי הכניסה עם Google | — |
| מחיקה וייצוא | — |


## `V.widget`

**Purpose:** Illustration of the Android home-screen widget (not an in-app screen); states with and without app lock.

- Defined: `prototype.html` L613
- Layout: pebble scene `SCN.widget` = [195, 330, 0, 0.35] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Other state read while rendering (truthiness / values): `set`, `appLock`
- Fires (UI action keys, `A` key `:` arg): `open:session`, `open:archive`
- Navigates to: `applock` (via action `open`)
- Helpers used (transitively): `miniPeb`

**Strings** (9 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מסך הבית של הטלפון · המחשה | Phone home screen · illustration |
| סט פעיל | Active set |
| סט חדש › | New set › |
| מה ההרגשה? | How do you feel? |
| נגיעה פותחת את הלוח | Tap to open the board |
| הארכיון שלך | Your archive |
| נגיעה פותחת | Tap to open |
| נעילת Kokonada פעילה, אז בווידג׳ט יש רק השם, בלי החלוק. | Kokonada lock is on, so the widget shows only the name, without the pebble. |
| בווידג׳ט יש רק השם וחלוק בצבע קבוע. בלי צבע של מצב, בלי מילת מצב, בלי דופק ובלי שם שיר, כי מסך הבית גלוי לכל מי שמחזיק את הטלפון. | The widget shows only the name and a pebble in a fixed colour. No mood colour, no state word, no heart rate and no song name, because the home screen is visible to anyone holding the phone. |


## `V.lock`

**Purpose:** Illustration of the lock-screen notification (not an in-app screen).

- Defined: `prototype.html` L619
- Layout: pebble scene `SCN.lock` = [195, 330, 0, 0.3] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Value-driven variants (state field compared with literals): `playState` = `end` | `ext`; `offerDir` = `dirUp` | `down`; `spotify` = `expired` | `nopremium`
- Other state read while rendering (truthiness / values): `set`, `remind`, `health`, `bgKilled`, `bgStopped`, `bgTune`, `bleOn`, `ntfDenied`, `ntfPerm`, `appLock`, `bleLostBg`, `hcStale`, `offerN`, `offer`, `playing`, `spotOk`, `srvDownMode`, `offline`, `bleWarm`, `steerWait`, `ti`
- Fires (UI action keys, `A` key `:` arg): `offerok`, `offerno`, `bgstop`
- Helpers used (transitively): `FGNOW`, `FGON`, `NP`, `NTF` (shared strings), `ONGB`, `NOFF`, `OFFON`, `NTFB`, `tr`

**Strings** (10 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| יום חמישי, 10 בדצמבר | Thursday, 10 December |
| Kokonada פעילה | Kokonada is active |
| Spotify · מנגן | Spotify · playing |
| ההתראה של Spotify עצמה, לא של Kokonada. | Spotify's own notification, not Kokonada's. |
| רגע לעצור? | A moment to pause? |
| נגיעה פותחת את הלוח. | Tap to open the board. |
| התזכורת לא נשלחת בזמן סט, וגם לא ביום שכבר היה בו סט. על מסך הנעילה אין מילת מצב, מספר דופק או שם שיר. | The reminder isn't sent during a set, or on a day that already had a set. The lock screen never shows a state word, heart-rate number or track name. |
| על מסך הנעילה אין מילת מצב, מספר דופק או שם שיר. השיר מופיע בהתראה של Spotify, לפי ההגדרות של Spotify. | The lock screen never shows a state word, heart-rate number or track name. The track appears in Spotify's notification, per Spotify's settings. |
| ההצעות כשהמסך כבוי כבויות. הסט ממשיך לנגן כמו שנבנה, וההצעות מחכות עד שחוזרים לאפליקציה. | Screen-off offers are off. The set keeps playing as it was built, and offers wait until you return to the app. |
| בלי רצועת דופק אין הצעות ברקע, אז Kokonada לא מציגה כאן התראה קבועה. | Without a heart-rate strap there are no background offers, so Kokonada shows no ongoing notification here. |

Via helper `ONGB()` (L1020):

| Hebrew | English |
|---|---|
| הסט מושהה. | The set is paused. |
| הסט ממשיך כמו שנבנה. | The set continues as it was built. |
| לפי הדופק: שהסט יעלה לאט יותר ממה שבחרת, מהשיר הבא? | By your heart rate: let the set rise more slowly than you chose, from the next track? |
| לפי הדופק: לעבור לשירים רכים יותר מהשיר הבא? | By your heart rate: switch to softer tracks from the next one? |
| לפי הדופק: לעבור לשירים חיים יותר מהשיר הבא? | By your heart rate: switch to livelier tracks from the next one? |
| זו ההצעה האחרונה בסט הזה. | This is the last offer in this set. |
| סט פעיל · אפשר לעצור את ההצעות מכאן. | A set is on · you can stop the offers from here. |

Via helper `NTFB()` (L1258):

| Hebrew | English |
|---|---|
| לאט יותר | More slowly |
| לעבור | Switch |
| כמו שבחרתי | As I chose |
| להשאיר כך | Keep as is |
| לעצור את ההצעות | Stop the offers |


## `V.doc`

**Purpose:** In-app document reader: `DOCS` (privacy, terms, licenses, a11y) and the health-consent record page.

- Defined: `prototype.html` L623
- Layout: pebble scene `SCN.doc` = [195, 440, 0, 0.6] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Value-driven variants (state field compared with literals): `doc` = `what`
- Other state read while rendering (truthiness / values): `docBack`, `health`, `consentGiven`, `wdPend`, `wdDone`, `consentV1`, `ilOnly`
- Fires (UI action keys, `A` key `:` arg): `go:{S.docBack}`, `go:you`, `consent:you`
- Navigates to: `{S.docBack}` (set in this code), `you`, `consent`
- Helpers used (transitively): `backBar`, `EUTAG`
- Constants with text: `DOCS`, `CONSENT` (shared), `EUROW`
- Reached from: `A.doc`, `V.age (UI doc:privacy)`, `V.signin (UI doc:terms)`, `V.signin (UI doc:privacy)`, `V.consent (UI doc:privacy)`, `V.you (UI doc:what)`, `V.you (UI doc:privacy)`, `V.you (UI doc:terms)`, `V.about (UI doc:licenses)`, `V.about (UI doc:a11y)`, `V.hcentry (UI doc:privacy)`, `SH.polchg (UI doc:privacy)`, `SH.termschg (UI doc:terms)`

**Strings** (24 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| חזרה | Back |
| ההסכמה לנתוני בריאות | Health data consent |
| אישרת ב־[תאריך ושעה] · גרסה [N] · עברית{} | — |
| · ביטלת ב־[תאריך] | — |
| עדיין לא נתת הסכמה | — |
| [גרסה ותאריך תחילה, ייקבעו כשהנוסח יאושר] | [Version and effective date, set once the text is approved] |
| ביקשת לבטל ב־[תאריך ושעה]. הקריאות נעצרו במכשיר, והביטול עוד לא הגיע לשרת. זה הנוסח שאישרת, מילה במילה. | — |
| ההסכמה בוטלה. זה הנוסח שאישרת, מילה במילה. | — |
| יש נוסח חדש שעוד לא אישרת. עד שהוא יאושר, הקריאה ממקורות הגוף עצורה. למטה הנוסח שאישרת קודם. | — |
| לקרוא ולאשר את הנוסח החדש | — |
| זה הנוסח שאישרת, מילה במילה. אם המשמעות של הנוסח תשתנה, נבקש ממך לאשר שוב לפני שנמשיך לקרוא. | This is the text you agreed to, word for word. If its meaning changes, we will ask you to agree again before we read anything more. |
| זה הנוסח שיוצג לאישור בחיבור נתוני גוף. בלי הסכמה שום דבר לא נקרא. | This is the wording you'll be asked to accept when you connect body data. Without consent nothing is read. |
| הנוסח העדכני נמצא תמיד בכתובת [כתובת המדיניות באתר]. | The current text is always at [policy web address]. |
| לפני שמחברים נתוני גוף | Before connecting body data |
| נתוני בריאות הם מידע רגיש. כאן כתוב מה נקרא, למה, ואיך מבטלים. | Health data is sensitive. Here is what is read, why, and how to withdraw. |
| לחבר נתוני גוף | Connect body data |
| כל הגרסאות שאישרת | Every version you agreed to |
| גרסה [N] | Version [N] |
| אישרת ב־[תאריך]{} | — |
| · בוטלה ב־[תאריך] | — |
| גרסה [N־1] | — |
| אישרת ב־[תאריך] · הוחלפה ב־[תאריך] | — |
| ההסכמה נשמרת עם התאריך והשעה, השפה, מספר הגרסה וטביעת אצבע של הנוסח ( | The consent is saved with the date and time, the language, the version number and a fingerprint of the text ( |
| ), כדי שתמיד יהיה ברור על מה הסכמת. | ), so it is always clear what you agreed to. |

Via helper `EUTAG()` (L1138):

| Hebrew | English |
|---|---|
| שלב אירופה | Europe phase |

Via constant `DOCS` (L339):

| Hebrew | English |
|---|---|
| מדיניות הפרטיות | Privacy policy |
| מי אחראי | Who is responsible |
| [שם בעל השליטה במידע, כתובת ופרטי קשר] | [Data controller name, address and contact details] |
| מה אנחנו אוספים | What we collect |
| שם וכתובת המייל מחשבון Google שלך, או כתובת המייל שנרשמת איתה. סיסמה לא נשמרת כמו שהיא, רק גיבוב חד־כיווני שלה, שממנו אי אפשר לשחזר אותה. קוד האימות שנשלח למייל נשמר רק כגיבוב, ונמחק אחרי 10 דקות. אישור התנאים ואישור בדיקת הגיל, עם הגרסה, השעה והשפה. למי שבגיל 16 או 17: גם החודש והשנה שבהם מלאות 18, בלי תאריך הלידה המלא. הנקודות שסימנת וההקשר שבחרת. הגדרות המוזיקה: אורך, גיוון, כיוון וסגנונות, עד שמשנים אותן. הכפתורים רך יותר וחי יותר, התשובות ל"התאים?" והסיבות, הנקודה של "ואיך עכשיו?" ומה שהשתנה בדרך, שנשמרים עם הרגע עד שמוחקים אותו. שורות שנגזרו מהדופק נמחקות אחרי 30 יום. מה ש־Kokonada למדה מהם. המילים שכתבת נשמרות רק בטלפון ולא מגיעות אלינו. הסטים שנוצרו בשבילך ושמות השירים בהם. ואם הסכמת: דופק, תנודתיות הדופק ודופק במנוחה מ־Health Connect, דופק במנוחה מהחשבון שלך ב־Garmin Connect אם חיברת אותו, ודופק חי מרצועה ב־Bluetooth בזמן סשן. המכשירים שנכנסו לחשבון: דגם, דרך הכניסה, מתי, ומפתח שמזהה את ההתקנה, נשמר [תקופה]. דיווחים ששלחת על משפט באפליקציה נשמרים [תקופה]. | The name and email address from your Google account, or the email address you signed up with. Your password is not stored as it is, only a one-way hash of it, from which it cannot be recovered. The verification code sent by email is stored only as a hash, and deleted after 10 minutes. Your acceptance of the terms and of the age check, with the version, time and language. For ages 16 and 17: also the month and year you turn 18, without the full date of birth. The points you marked and the context you chose. Music settings: length, variety, direction and styles, until you change them. The Softer and Livelier buttons, the answers to "Did it fit?" and the reasons, the "How is it now?" point and what changed along the way, which are kept with the moment until you delete it. Rows derived from heart rate are deleted after 30 days. What Kokonada learned from them. The words you wrote are kept only on the phone and never reach us. The sets made for you and the track names in them. And if you agreed: heart rate, heart-rate variability and resting heart rate from Health Connect, resting heart rate from your Garmin Connect account if you connected it, and live heart rate from a Bluetooth strap during a session. The devices that signed in to the account: model, sign-in method, when, and a key that identifies the install, kept for [period]. Reports you sent about a sentence in the app are kept for [period]. |
| למה | Why |
| לבנות לך מוזיקה לפי מה שסימנת, להעריך את מצב הגוף ולהציג אותו בצבע ובמילה, להציע לפיו כוונון לסט שמשתנה רק כשמאשרים, ולהראות לך בארכיון את הדופק במנוחה. לא למכירה ולא לפרסום. | To build music for you from what you marked, to estimate your body state and show it as a colour and a word, to suggest tuning for the set from it, which changes only when you agree, and to show you your resting heart rate in the archive. Not for sale and not for advertising. |
| פניות תמיכה | Support requests |
| כשכותבים לנו: כתובת המייל והפרטים שצורפו (גרסה, דגם הטלפון, גרסת Android, קוד תקלה). נשמרות [תקופה]. מייל של Spotify שנשלח כדי להצטרף לבדיקה נמחק אם לא מצרפים. | When you write to us: your email address and the details attached (version, phone model, Android version, error code). Kept for [period]. A Spotify email sent to join testing is deleted if you are not added. |
| איפה המידע נשמר | Where data is stored |
| השרתים של Kokonada אצל [ספק האחסון, אזור]. ספק הבינה המלאכותית [Groq] בארה״ב. [ספק דיווח התקלות, אם יהיה]. [ספק שליחת המיילים, מדינה]. [מידע עובר לחו״ל רק לספק שהתחייב בכתב להגן עליו: לפי תקנה 2(4) ותקנה 3, OD-11, לכל ספק בנפרד] אפשר לבקש עותק בכתובת הפרטיות. | Kokonada's servers are with [hosting provider, region]. The AI provider [Groq] is in the USA. [Crash-reporting provider, if any]. [Email-sending provider, country]. [Data goes abroad only to a provider that has committed in writing to protect it: under Regulations 2(4) and 3, OD-11, for each provider separately] You can ask for a copy at the privacy address. |
| העברה מאירופה | Transfers from Europe |
| העברה מהאיחוד האירופי ומבריטניה לארה״ב: [DPF או סעיפים חוזיים תקניים, לכל ספק]. | Transfers from the EU and the UK to the USA: [DPF or standard contractual clauses, per provider]. |
| נציג באיחוד האירופי ובבריטניה | Representative in the EU and the UK |
| [שם וכתובת הנציג באיחוד האירופי] · [שם וכתובת הנציג בבריטניה] | [EU representative name and address] · [UK representative name and address] |
| על איזה בסיס | Legal basis |
| [נתוני בריאות בהסכמה מפורשת; רשומות ההסכמה לפי חובה שבדין; מניעת חזרות וטעם נלמד לפי ההסכם; Spotify והיומנים: נוסח לאישור הבעלים] | [Health data: explicit consent; consent records: a legal obligation; avoiding repeats and learned taste: the agreement; Spotify and logs: wording for owner approval] |
| איך נקבע הסט | How the set is chosen |
| הסט נבנה כקו אחד של אנרגיית השירים, מהשיר הראשון עד האחרון, לפי הנקודות, ההקשר, הסגנונות והכיוון שבחרת. הדופק לא קובע את הסט לבד: בתחילת הסט ובזמנו Kokonada רק יכולה להציע שינוי לפיו, לכל היותר 2 הצעות בסט, והמוזיקה משתנה רק כשמאשרים. "רך יותר", "חי יותר" והצעה שאישרת מזיזים את כל ההמשך מהשיר הבא. כשהתשובות שלך יציבות, השאלה "התאים?" מופיעה רק בחלק מהסטים, באקראי. אם משהו נראה לא נכון, אפשר לדווח מתוך "למה המוזיקה הזו" או לכתוב לנו: [כתובת לפניות]. | The set is built as one line of song energy, from the first song to the last, from the points, context, styles and direction you chose. Heart rate does not decide the set on its own: at the start of the set and during it, Kokonada can only suggest a change based on it, at most 2 suggestions per set, and the music changes only when you agree. "Softer", "Livelier" and a suggestion you accepted shift everything that follows, from the next song. When your answers are stable, the question "Did it fit?" appears only in some sets, at random. If something looks wrong, you can report it from "Why this music" or write to us: [contact address]. |
| למי מוסרים | Who we share it with |
| Spotify מקבלת את פקודת הניגון של הסט, ו־Kokonada כותבת ב־Spotify שלך רשימה פרטית אחת, Kokonada Session. ספק הבינה המלאכותית [Groq, ארה״ב] לא מקבל קריאות גוף או משהו שנגזר מהן, ולא שם: רק את הנקודות שסימנת, ואת ההקשר והסגנונות מרשימות סגורות. הכיוון, הכפתורים והסיבות מופעלים אצלנו ולא נשלחים אליו. המילים שכתבת לא יוצאות מהטלפון. [ספק האחסון בענן]. Google מאמתת את הכניסה, למי שנכנס עם Google. [ספק שליחת המיילים] שולח את קודי האימות ואת ההודעות על החשבון (כניסה מטלפון חדש, קוד לפעולה מטלפון חדש, שינוי באבטחה, מחיקה), עם דגם המכשיר, השעה וסוג הפעולה שהתבקשה בלבד. | Spotify receives the set's play command, and Kokonada writes one private playlist in your Spotify, Kokonada Session. The AI provider [Groq, USA] does not receive body readings or anything derived from them, or a name: only the points you marked, and the context and styles from closed lists. The direction, the buttons and the reasons are applied by us and are not sent to it. The words you wrote do not leave the phone. [Cloud hosting provider]. Google verifies the sign-in, for those who sign in with Google. [Email-sending provider] sends the verification codes and the account notices (sign-in from a new phone, a code for an action from a new phone, a security change, deletion), with only the device model, the time and the kind of action requested. |
| חובה או רשות | Required or optional |
| פרטי החשבון ואישור הגיל נדרשים כדי להשתמש בשירות. נתוני הבריאות הם רשות: בלעדיהם המוזיקה עובדת לפי מה שסימנת. | Account details and the age check are required to use the service. Health data is optional: without it the music works from what you marked. |
| כמה זמן | How long |
| רגעים וסשנים נשמרים עד שמוחקים אותם. מילים שכתבת בסשן: 30 יום, רק בטלפון. קריאות גוף: 90 יום. דופק מהסשן: 30 יום. שירים שהתנגנו: עד 30 יום. מה שהכוונון למד: 365 יום מהשימוש האחרון, ולמי שבגיל 16 או 17: 90 יום עד גיל 18. חשבון מייל שלא אומת: נמחק אחרי [24 שעות]. קו הבסיס האישי: 90 יום מהקריאה האחרונה. החודש והשנה שבהם מלאות 18: עד תחילת החודש שאחריהם. רישום של ההסכמות ושל מחיקת החשבון, בלי המייל: 3 שנים מהמחיקה. יומני השרת: [תקופה]. מיילים לכתובת הפרטיות: [תקופה]. אחרי ניתוק Spotify, מה שהגיע מ־Spotify נמחק תוך 5 ימים. | Moments and sessions are kept until you delete them. Words you wrote in a session: 30 days, only on the phone. Body readings: 90 days. Heart rate from a session: 30 days. Songs that played: up to 30 days. What tuning learned: 365 days from last use, and for ages 16 and 17: 90 days until 18. An email account that was not verified: deleted after [24 hours]. Personal baseline: 90 days from the last reading. The month and year you turn 18: until the start of the following month. A record of your consents and of the account deletion, without your email: 3 years from deletion. Server logs: [period]. Mail to the privacy address: [period]. After you disconnect Spotify, what came from Spotify is deleted within 5 days. |
| הזכויות שלך | Your rights |
| לעיין במידע, לבקש לתקן אותו, להגביל את השימוש בו או להתנגד לו, בפנייה לכתובת הפרטיות. לקבל עותק בקובץ שאפשר להעביר הלאה. לבטל את ההסכמה לנתוני הבריאות או את הסכמת הגיל, ולמחוק את החשבון, באזור האישי, תחת נתוני בריאות וחשבון. לייצא את הנתונים באזור האישי. | To see your information, ask to correct it, restrict its use or object to it, by writing to the privacy address. To get a copy in a file you can take elsewhere. To withdraw your health-data consent or your age-check consent, and to delete the account, in You, under Health data and account. To export your data, in You. |
| תלונה | Complaints |
| בישראל: הרשות להגנת הפרטיות. אפשר תמיד לפנות קודם אלינו. | In Israel: the Privacy Protection Authority. You can always contact us first. |
| תלונה באיחוד האירופי ובבריטניה | Complaints in the EU and the UK |
| באיחוד האירופי ובאזור הכלכלי האירופי: רשות הגנת המידע במדינה שבה גרים, עובדים, או שבה קרתה ההפרה. בבריטניה: אפשר לפנות אלינו ונאשר קבלה תוך 30 יום, ואפשר לפנות ל־ICO בכל שלב. | In the EU and the EEA: the data protection authority in the country where you live or work, or where the breach happened. In the UK: you can contact us and we will confirm receipt within 30 days, and you can contact the ICO at any stage. |
| תנאי השימוש | Terms of use |
| השירות | The service |
| Kokonada מנגנת מוזיקה לפי מה שסימנת, ההקשר, הסגנונות והכיוון. לפי הערכה של מצב הגוף היא רק מציעה כוונון, והמוזיקה משתנה רק כשמאשרים. היא אינה מכשיר רפואי. | Kokonada plays music from what you marked, the context, the styles and the direction. From an estimate of your body state it only suggests tuning, and the music changes only when you agree. It is not a medical device. |
| גיל | Age |
| השירות מיועד לגיל 16 ומעלה. מי שבגיל 16 או 17 מקבל עד גיל 18 הגדרות שמורות יותר, ואפשר לראות ולשנות אותן באזור האישי, תחת הגדרות עד גיל 18. לפני שמאשרים את התנאים, אפשר להתייעץ עם הורה או עם מבוגר שסומכים עליו. | The service is for ages 16 and over. Anyone aged 16 or 17 gets more protective settings until 18, and can see and change them in You, under Settings until 18. Before accepting the terms, you can talk them over with a parent or an adult you trust. |
| הזכויות שלך כצרכן | Your consumer rights |
| מי שגר באיחוד האירופי או בבריטניה שומר על כל הזכויות שהחוק במדינה שלו נותן לצרכנים. | If you live in the EU or the UK, you keep all the rights that the law in your country gives consumers. |
| מוזיקה | Music |
| הנגינה עוברת דרך Spotify ולפי התנאים שלה. | Playback goes through Spotify and follows its terms. |
| [חמשת הסעיפים שתנאי המפתחים של Spotify דורשים, ‎§V.11.1–5: בלי התחייבות בשם Spotify, בלי יצירות נגזרות, בלי הנדסה לאחור, Kokonada אחראית למוצר שלה ואין אחריות על צדדים שלישיים, ו־Spotify צד שלישי מוטב. נוסח לאישור הבעלים] | [The five clauses the Spotify Developer Terms require, §V.11.1–5: no commitment on Spotify's behalf, no derivative works, no reverse engineering, Kokonada is responsible for its own product and there is no liability for third parties, and Spotify is a third-party beneficiary. Wording for owner approval] |
| [הסעיפים שהסכם Garmin דורש, §5.3] | [The clauses the Garmin agreement requires, §5.3] |
| תמיכה ודיווח | Support and reporting |
| אפשר לכתוב אל [כתובת התמיכה], גם כדי לדווח על שימוש לרעה. | You can write to [support address], also to report abuse. |
| שינויים | Changes |
| כשהתנאים משתנים, מבקשים לאשר אותם שוב באפליקציה. מי שלא מאשר יכול עדיין לייצא את הנתונים או למחוק את החשבון. | When the terms change, we ask you to accept them again in the app. If you don't accept, you can still export your data or delete the account. |
| רישיונות קוד פתוח | Open-source licences |
| גופנים | Fonts |
| Heebo ו־Bellefair, ברישיון SIL Open Font License 1.1. | Heebo and Bellefair, under the SIL Open Font License 1.1. |
| נוסח הרישיון | Licence text |
| [הנוסח המלא של OFL 1.1, מוצג כאן כמו שהוא] | [The full text of OFL 1.1, shown as is] |
| ספריות | Libraries |
| [רשימה שנוצרת לבד בכל בנייה: שם, גרסה, רישיון והנוסח המלא שלו] | [A list generated on every build: name, version, licence and its full text] |
| הצהרת נגישות | Accessibility statement |
| מה נגיש | What is accessible |
| קורא המסך TalkBack, טקסט גדול עד 200%, תנועה מופחתת, מצב יום ומצב לילה, וכל כפתור בגודל 48 לפחות. | The TalkBack screen reader, text up to 200%, reduced motion, light and dark mode, and every button at least 48 dp. |
| מה עוד לא נגיש | What is not accessible yet |
| [פערים ידועים, אחרי בדיקת נגישות] | [Known gaps, after an accessibility audit] |
| רכז או רכזת הנגישות | Accessibility coordinator |
| [שם, טלפון ומייל, לפי תקנה 35] | [Name, phone and email, per regulation 35] |
| עדכון אחרון | Last updated |
| [תאריך] | [Date] |

Via constant `EUROW` (L1137):

| Hebrew | English |
|---|---|
| נציג באיחוד האירופי ובבריטניה | Representative in the EU and the UK |
| העברה מאירופה | Transfers from Europe |
| תלונה באיחוד האירופי ובבריטניה | Complaints in the EU and the UK |
| הזכויות שלך כצרכן | Your consumer rights |


## `V.delpend`

**Purpose:** Account-deletion pending / in-progress screen with server and offline variants and undo.

- Defined: `prototype.html` L627
- Layout: pebble scene `SCN.delpend` = [195, 300, 84, 1] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Value-driven variants (state field compared with literals): `delErr` = `fail`; `delChk` = `done` | `unknown`; `pending` = `1`
- Other state read while rendering (truthiness / values): `delBusy`, `authExp`, `delFromAge`
- Fires (UI action keys, `A` key `:` arg): `go:age`, `delchk`, `delnow`, `noop:support`, `delundo`
- Navigates to: `age`, `vault` (via action `delundo`)
- Reached from: `A.delete`, `A.hcstart`

**Strings** (17 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מוחקים את החשבון… | Deleting the account… |
| המחיקה עוד לא הושלמה. | The deletion is not done yet. |
| המחיקה ממתינה לחיבור | Deletion is waiting for a connection |
| שלב 1 מתוך 2: מוחקים בשרת. אחר כך נמחק במכשיר. | Step 1 of 2: deleting on the server. Then on the device. |
| החשבון נמחק בשרת ב־[תאריך]. מה שהיה בטלפון הזה נמחק עכשיו. | The account was deleted on the server on [date]. What was on this phone is being deleted now. |
| לא הצלחנו לוודא אם המחיקה הגיעה לשרת. כשמחיקה מושלמת, נשלח מייל אישור לכתובת של החשבון. לא הגיע? אפשר למחוק בדף המחיקה באתר: [כתובת דף המחיקה]. החשבון נשאר נעול במכשיר הזה. | We could not confirm whether the deletion reached the server. When a deletion completes, a confirmation email is sent to the account address. No email? You can delete on the deletion page: [deletion page address]. The account stays locked on this device. |
| החיבור לחשבון פג בזמן שהמחיקה חיכתה. בודקים בשרת אם המחיקה כבר הושלמה, בלי להיכנס לחשבון. | Your sign-in expired while the deletion was waiting. We are checking with the server whether the deletion is already done, without signing in. |
| המחיקה עוד לא הגיעה לשרת. ניסינו [N] פעמים מאז [תאריך]. החשבון נשאר נעול במכשיר הזה, וננסה שוב לבד. | The deletion has not reached the server yet. We tried [N] times since [date]. The account stays locked on this device, and we will keep trying on our own. |
| החשבון נעול במכשיר הזה וכל הקריאות נעצרו. כשהחיבור יחזור הבקשה תישלח ברקע, גם כשהאפליקציה סגורה, ונמחק קודם בשרת ואז במכשיר. זה עלול להתעכב כשהטלפון חוסך סוללה. | The account is locked on this device and all reading has stopped. When the connection is back, the request is sent in the background, even when the app is closed, and we delete on the server first, then on the device. This can be delayed while the phone saves battery. |
| להתחלה | Back to the start |
| לבדוק שוב | Check again |
| לנסות עכשיו | Try now |
| פנייה לתמיכה | Contact support |
| {}אם האפליקציה תימחק לפני שהחיבור יחזור, הבקשה לא תישלח. אפשר לבקש מחיקה גם באתר: [כתובת דף המחיקה]. אם עוצרים אותה בכפייה, היא תישלח רק בפתיחה הבאה. | — |
| רגע אחד שעוד לא עלה יימחק גם הוא. | — |
| {} רגעים שעוד לא עלו יימחקו גם הם. | — |
| ביטול המחיקה | Cancel deletion |


## `V.about`

**Purpose:** About screen: version, open-source licences, fonts, data controller, complaint, accessibility statement, support.

- Defined: `prototype.html` L630
- Layout: pebble scene `SCN.about` = [195, 196, 46, 0.8] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Fires (UI action keys, `A` key `:` arg): `go:you`, `doc:licenses`, `sheet:rights`, `doc:a11y`, `sheet:support`, `noop:{a}`
- Navigates to: `you`, `doc`
- Opens sheets: `rights`, `support`
- Constants with text: `ABOUT`
- Reached from: `V.you (UI go:about)`

**Strings** (10 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| גרסה [מספר גרסה] · [build] | Version [version number] · [build] |
| {}אישי | — |
| גופנים | Fonts |
| מי אחראי על המידע | Who is responsible for your data |
| Kokonada אינה מכשיר רפואי | Kokonada is not a medical device |
| סימנים מסחריים | Trademarks |
| רישיונות קוד פתוח | Open-source licences |
| תלונה | Complaints |
| הצהרת נגישות | Accessibility statement |
| תמיכה | Support |

Via constant `ABOUT` (L340):

| Hebrew | English |
|---|---|
| רישיונות קוד פתוח | Open-source licences |
| הספריות, והגופנים Heebo ו־Bellefair (SIL OFL) | Libraries, and the Heebo and Bellefair fonts (SIL OFL) |
| גופנים | Fonts |
| Heebo ו־Bellefair, ברישיון SIL Open Font License | — |
| מי אחראי על המידע | Who is responsible for your data |
| [שם ופרטי הקשר של בעל השליטה במידע] | [Name and contact details of the data controller] |
| תלונה ובקשות לגבי המידע | Complaints and requests about your data |
| עותק, תיקון, הגבלה, ולמי פונים | Copy, correction, restriction, and who to contact in each country |
| הצהרת נגישות | Accessibility statement |
| מה נגיש באפליקציה ולמי פונים | What is accessible in the app and who to contact |
| תמיכה | Support |
| כתיבה במייל, דיווח על תקלה או על שימוש לרעה | Email us, report a problem or misuse |
| Kokonada אינה מכשיר רפואי | Kokonada is not a medical device |
| ואינה מיועדת לאבחון, לטיפול, לריפוי או למניעה של מצב רפואי כלשהו. לשאלות על הבריאות שלך כדאי לפנות לגורם רפואי. | and is not intended to diagnose, treat, cure or prevent any medical condition. For questions about your health, talk to a healthcare professional. |
| סימנים מסחריים | Trademarks |
| Spotify, Garmin, Google, Android ו־Health Connect הם סימנים מסחריים של בעליהם. Kokonada אינה קשורה אליהם ואינה מאושרת או ממומנת על ידם. | Spotify, Garmin, Google, Android and Health Connect are trademarks of their owners. Kokonada is not affiliated with, endorsed or sponsored by them. |


## `V.crash`

**Purpose:** Crash screen: restart and send a report by email.

- Defined: `prototype.html` L887
- Layout: pebble scene `SCN.crash` = [195, 300, 84, 1] (x, y, radius, ink; L900)
- Fires (UI action keys, `A` key `:` arg): `crashre`, `mailrep`
- Navigates to: `session` (via action `crashre`), `splash` (via action `crashre`)
- Opens sheets: `nomail` (via action `mailrep`)
- Helpers used (transitively): `PLAIN`

**Strings** (6 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| משהו נשבר באפליקציה. | Something broke in the app. |
| התקלה אצלנו. מה שכבר נשמר בטלפון נשאר שם. | The problem is on our side. What was already saved on the phone stays there. |
| קוד תקלה: | Error code: |
| ייפתח מייל עם קוד התקלה, הגרסה ודגם הטלפון. אפשר לקרוא אותו לפני השליחה. בלי נתוני בריאות ובלי רגעים. | An email opens with the error code, the version and the phone model. You can read it before sending. No health data and no moments. |
| לפתוח מחדש | Reopen |
| לשלוח דיווח במייל | Send a report by email |


## `V.update`

**Purpose:** Forced-update screen: the installed version no longer works with the server.

- Defined: `prototype.html` L888
- Layout: pebble scene `SCN.update` = [195, 300, 84, 1] (x, y, radius, ink; L900)
- Other state read while rendering (truthiness / values): `delPend`, `wdPend`
- Fires (UI action keys, `A` key `:` arg): `noop:store`, `sheet:support`
- Opens sheets: `support`
- Helpers used (transitively): `PLAIN`

**Strings** (9 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| צריך לעדכן את Kokonada. | Kokonada needs an update. |
| הגרסה בטלפון כבר לא עובדת עם השרת. רגעים שנשמרו בטלפון לא יימחקו, והם יעלו אחרי העדכון.{}{} | — |
| הגרסה שלך | Your version |
| · נדרשת | · required |
| ומעלה | or later |
| בקשת המחיקה שממתינה תישלח גם בלי עדכון. | — |
| ביטול ההסכמה שממתין יישלח גם בלי עדכון. | — |
| לעדכון ב־Google Play | Update on Google Play |
| תמיכה | Support |


## `V.down`

**Purpose:** Full-screen "cannot reach the server" family: no internet, wrong phone clock, maintenance, no answer.

- Defined: `prototype.html` L889
- Layout: pebble scene `SCN.down` = [195, 300, 84, 1] (x, y, radius, ink; L900)
- Value-driven variants (state field compared with literals): `netKind` = `captive` | `clock` | `maint`
- Other state read while rendering (truthiness / values): `acct`, `spotOk`, `downBusy`
- Fires (UI action keys, `A` key `:` arg): `downretry`, `downgo`
- Navigates to: `session` (via action `downretry`, `downgo`)
- Helpers used (transitively): `PLAIN`

**Strings** (12 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| אין גישה לאינטרנט. | No internet access. |
| השעה בטלפון לא נכונה. | The time on the phone is wrong. |
| Kokonada בתחזוקה. | Kokonada is under maintenance. |
| אין תשובה מהשרת. | No answer from the server. |
| הרשת מחוברת, אבל אין גישה לאינטרנט. ברשת של מלון, רכבת או שדה תעופה צריך קודם להתחבר בדפדפן. | The network is connected, but there is no internet access. On a hotel, train or airport network, sign in through the browser first. |
| בגלל זה אי אפשר להתחבר בבטחה. מתקנים בהגדרות › תאריך ושעה, ואז חוזרים. | Because of this we cannot connect securely. Fix it in Settings › Date and time, then come back. |
| עד [שעה]. מה שמסמנים נשמר בטלפון ויעלה אחר כך. | Until [time]. What you mark is saved on the phone and uploads later. |
| השרת של Kokonada לא עונה כרגע. אפשר לנסות שוב בעוד רגע{}. ננסה שוב לבד. | e.g. «השרת של Kokonada לא עונה כרגע. אפשר לנסות שוב בעוד רגע, או להמשיך ולסמן רגעים שיישמרו בטלפ…» → The Kokonada server is not responding right now. You can try again in a moment, or carry on and mark moments that are saved on the phone and upload when the server is back. We will also keep trying on our own. |
| , או להמשיך ולסמן רגעים שיישמרו בטלפון ויעלו כשהשרת יחזור | — |
| בודקים… | Checking… |
| לנסות שוב | Try again |
| להמשיך בלי שרת | Continue without the server |


## `V.hcentry`

**Purpose:** Entry screen when the app is opened from Health Connect (privacy-rationale intent): explains and routes to consent.

- Defined: `prototype.html` L890
- Layout: pebble scene `SCN.hcentry` = [195, 170, 84, 1] (x, y, radius, ink; L900)
- Other state read while rendering (truthiness / values): `consentGiven`
- Fires (UI action keys, `A` key `:` arg): `doc:privacy`, `hcstart`, `noop:hcback`
- Navigates to: `doc`, `delpend` (via action `hcstart`), `vault` (via action `hcstart`), `splash` (via action `hcstart`)

**Strings** (8 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| Kokonada ו־Health Connect | Kokonada and Health Connect |
| הכניסה הייתה מתוך Health Connect. Kokonada יכולה לקרוא משם דופק, תנודתיות הדופק ודופק במנוחה, כדי להעריך את מצב הגוף ולהציע כוונון כשהדופק משתנה. הסט עצמו נבנה רק לפי מה שבחרת. | You came here from Health Connect. Kokonada can read heart rate, heart-rate variability and resting heart rate from there, to estimate how your body is and offer a change when your heart rate shifts. The set itself is built only from what you chose. |
| שום דבר לא נקרא עד שיש חשבון, הסכמה מפורשת לעיבוד נתוני בריאות, ואישור בתוך Health Connect עצמו. אפשר לבטל כל אחד מהם בכל רגע. | Nothing is read until there is an account, explicit consent to process health data, and permission inside Health Connect itself. You can withdraw each of them at any time. |
| המדיניות שמורה בתוך האפליקציה, אז היא נפתחת גם בלי חיבור. | The policy is stored inside the app, so it opens even without a connection. |
| מה קורה עם הנתונים (מדיניות הפרטיות) | What happens with the data (privacy policy) |
| לנתוני בריאות וחשבון | To health data and account |
| להתחיל | Start |
| לא עכשיו | Not now |


## `V.remote`

**Purpose:** Account ended remotely: deleted, signed out elsewhere, or other (texts from `REMOTE`).

- Defined: `prototype.html` L938
- Layout: pebble scene `SCN.remote` = [195, 300, 84, 1] (x, y, radius, ink; L941)
- Other state read while rendering (truthiness / values): `remoteKind`
- Fires (UI action keys, `A` key `:` arg): `go:age`, `sheet:support`, `remotein`, `sheet:notme2`
- Navigates to: `age`
- Opens sheets: `support`, `notme2`
- Helpers used (transitively): `PLAIN`
- Constants with text: `REMOTE`

**Strings** (0 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

_none (text comes from helpers/constants)_

Via constant `REMOTE` (L934):

| Hebrew | English |
|---|---|
| החשבון נמחק. | The account was deleted. |
| החשבון נמחק מהאתר או מטלפון קודם. מה שהיה שמור בטלפון הזה נמחק גם הוא. | The account was deleted from the website or a previous phone. What was stored on this phone was erased too. |
| להתחלה | Back to the start |
| המחיקה לא נעשתה על ידך? | You didn't delete it? |
| יצאת מהחשבון בטלפון הזה. | You were signed out on this phone. |
| יצאת מהחשבון מהאתר או מטלפון אחר, או שהסיסמה הוחלפה. מה שהיה שמור בטלפון נמחק, גם רגעים שעוד לא עלו. מה שכבר עלה שמור בחשבון. ביטול הסכמה שחיכה לחיבור יישלח בכל זאת. מחיקה שחיכתה לא תישלח מהטלפון הזה: אפשר למחוק אחרי כניסה, או בדף המחיקה באתר: [כתובת דף המחיקה]. | You were signed out from the website or another phone, or the password was changed. What was saved on the phone was deleted, including moments not yet uploaded. What was already uploaded is kept in the account. A consent withdrawal that was waiting is still sent. A deletion that was waiting is not sent from this phone: you can delete after signing in, or on the deletion page: [deletion page address]. |
| כניסה | Sign in |
| Kokonada נפתחה בטלפון אחר. | Kokonada was opened on another phone. |
| נכנסו לחשבון ב־[דגם] ב־[שעה]. החשבון פתוח בטלפון אחד בכל פעם, אז הטלפון הזה יצא. מה שכבר עלה שמור בחשבון, ומה שהיה שמור רק כאן נמחק. ביטול הסכמה שחיכה לחיבור יישלח בכל זאת. מחיקה שחיכתה לא תישלח מהטלפון הזה: אפשר למחוק אחרי כניסה, או בדף המחיקה באתר: [כתובת דף המחיקה]. | The account was signed in on a [model] at [time]. The account is open on one phone at a time, so this phone was signed out. What was already uploaded is kept in the account, and what was saved only here was deleted. A consent withdrawal that was waiting is still sent. A deletion that was waiting is not sent from this phone: you can delete after signing in, or on the deletion page: [deletion page address]. |
| כניסה כאן | Sign in here |
| זה לא הייתי אני | This was not me |


## `V.termsno`

**Purpose:** Blocked state after declining new terms: re-read, export the data, or delete the account.

- Defined: `prototype.html` L939
- Layout: pebble scene `SCN.termsno` = [195, 300, 84, 1] (x, y, radius, ink; L941)
- Fires (UI action keys, `A` key `:` arg): `sheet:termschg`, `termsexp`, `termsdel`
- Opens sheets: `termschg`, `del` (via action `termsdel`)
- Helpers used (transitively): `PLAIN`
- Reached from: `A.termsno`

**Strings** (5 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| בלי התנאים החדשים אי אפשר להמשיך. | You cannot continue without the new terms. |
| הנתונים שלך לא נמחקו. אפשר לקרוא שוב ולאשר, לייצא את הנתונים, או למחוק את החשבון. | Your data was not deleted. You can read again and agree, export your data, or delete the account. |
| לקרוא שוב | Read again |
| ייצוא | Export |
| מחיקת החשבון | Delete account |


## `V.notif`

**Purpose:** Notification settings: reminder, updates, background offers, system-permission state.

- Defined: `prototype.html` L1026
- Layout: pebble scene `SCN.notif` = [195, 440, 0, 0.7] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Value-driven variants (state field compared with literals): `ntfReq` = `false`; `ntfSet` = `false`
- Other state read while rendering (truthiness / values): `chanOff`, `remind`, `remTime`, `ntfDenied`, `ntfPerm`, `appLock`, `health`, `bgTune`, `bleOn`
- Fires (UI action keys, `A` key `:` arg): `go:you`, `noop:ntfset`, `ntfask`, `remind2`, `noop:chanset`, `remtime:{h}`, `ntfreq`, `ntfsetr`, `go:music`
- Navigates to: `you`, `music`
- Opens sheets: `ntfask` (via action `ntfask`, `remind2`, `ntfreq`, `ntfsetr`)
- Helpers used (transitively): `NP`, `backBar`, `SWR`, `NTF` (shared strings), `FGON`
- Reached from: `V.you (UI go:notif)`, `V.teen (UI go:notif)`

**Strings** (29 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| התראות | Notifications |
| תזכורת | Reminder |
| עדכונים | Updates |
| בזמן הצעות ברקע | During background offers |
| כל ההתראות בלי צליל ובלי רטט, ונוצרות בטלפון עצמו, בלי שירות התראות חיצוני. באף התראה אין מילת מצב, מספר דופק או שם שיר, גם כשהטלפון פתוח. אין התראות פרסום, ו־Kokonada לא שולחת התראה קופצת בגלל המצב שלך. הצעות כוונון מופיעות רק בהתראה הקבועה, ורק אם הפעלת אותה. | All notifications are silent and vibration-free, and are created on the phone itself, with no external notification service. No notification shows a state word, heart-rate number or track name, even when the phone is unlocked. No promotional notifications, and Kokonada never sends a pop-up notification because of your state. Tuning offers appear only in the ongoing notification, and only if you turned it on. |
| אישי | You |
| ההתראות של Kokonada כבויות בהגדרות הטלפון. התזכורת לא תגיע, וההתראה הקבועה בזמן הצעות ברקע תופיע רק במנהל המשימות של Android. | Kokonada's notifications are off in phone settings. The reminder won't arrive, and the ongoing notification during background tuning shows only in Android's task manager. |
| עוד לא אושרו התראות בטלפון הזה. בלי אישור לא מגיעה שום התראה. | Notifications aren't allowed on this phone yet. Without permission, none will arrive. |
| להגדרות הטלפון | Phone settings |
| לאשר התראות | Allow notifications |
| רגע לעצור? | A moment to pause? |
| הערוץ של התזכורת כבוי בהגדרות הטלפון. | The reminder channel is off in phone settings. |
| תזכורת אחת ביום לכל היותר, בסביבות השעה שבוחרים. כבויה עד שמדליקים אותה. | At most one reminder a day, around the time you choose. Off until you turn it on. |
| שעת התזכורת | Reminder time |
| בסביבות | Around |
| לא נשלחת בזמן סט וגם לא ביום שכבר היה בו סט. נקבעת בטלפון עצמו, בלי השרת, ויכולה להגיע כמה דקות אחרי השעה. | Not sent during a set or on a day that already had a set. Scheduled on the phone itself, without the server, and may arrive a few minutes late. |
| בוקר | Morning |
| צהריים | Midday |
| ערב | Evening |
| כך היא נראית | How it looks |
| נגיעה פותחת את הלוח. | Tap to open the board. |
| בקשה שחיכתה לחיבור הושלמה | A request waiting for a connection is complete |
| למשל מחיקה או ביטול הסכמה שנשלחו ברקע והושלמו בשרת. הפרטים רק בתוך האפליקציה. | For example a deletion or consent withdrawal sent in the background and completed on the server. Details only inside the app. |
| הסט מוכן | Your set is ready |
| כשסט נבנה והאפליקציה ברקע. הוא לא מתחיל לנגן לבד. | When a set is built while the app is in the background. It doesn't start playing by itself. |
| התראה קבועה | Ongoing notification |
| {} מדליקים ומכבים בהגדרות המוזיקה. | e.g. «הכוונון ברקע כבוי, אז אין התראה קבועה. מדליקים ומכבים בהגדרות המוזיקה.» → Background tuning is off, so there's no ongoing notification. Turn it on or off in music settings. |
| כל עוד Kokonada מציעה כוונון כשהמסך כבוי, Android מחייב התראה קבועה. ממנה מאשרים הצעה, ואפשר גם לעצור את ההצעות. החלקה שלה הצידה עוצרת אותן. | While Kokonada offers tuning with the screen off, Android requires an ongoing notification. You confirm an offer from it, or stop the offers. Swiping it away stops them. |
| ההצעות כשהמסך כבוי כבויות, אז אין התראה קבועה. | Screen-off offers are off, so there is no ongoing notification. |


## `V.shade`

**Purpose:** Illustration of the Android notification shade (not an in-app screen).

- Defined: `prototype.html` L1034
- Layout: pebble scene `SCN.shade` = [195, 330, 0, 0.3] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Value-driven variants (state field compared with literals): `playState` = `end` | `ext`; `offerDir` = `dirUp` | `down`; `spotify` = `expired` | `nopremium`
- Other state read while rendering (truthiness / values): `set`, `appLock`, `bgKilled`, `bgStopped`, `health`, `bgTune`, `bleOn`, `ntfDenied`, `ntfPerm`, `bleLostBg`, `hcStale`, `offerN`, `offer`, `playing`, `spotOk`, `srvDownMode`, `offline`, `bleWarm`, `steerWait`
- Fires (UI action keys, `A` key `:` arg): `open:playing`, `remoff`, `offerok`, `offerno`, `bgstop`
- Navigates to: `applock` (via action `open`)
- Helpers used (transitively): `FGNOW`, `FGON`, `NP`, `NTF` (shared strings), `ONGB`, `NOFF`, `OFFON`, `NTFB`

**Strings** (12 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| לוח ההתראות כשהטלפון פתוח · המחשה | Notification shade with the phone unlocked · illustration |
| {}כל סוג התראה הוא ערוץ נפרד ב־Android, ואפשר לכבות כל אחד לבד. ההתראה הקבועה לא קופצת ולא משמיעה צליל. החלקה שלה הצידה עוצרת את ההצעות ברקע לסט הזה. | e.g. «נעילת Kokonada פעילה, אז כל ההתראות מראות רק את השם. כל סוג התראה הוא ערוץ נפרד ב־Android,…» → Kokonada lock is on, so every notification shows only the name. Each kind of notification is a separate Android channel, and each can be turned off on its own. The ongoing notification never pops up or makes a sound. Swiping it away stops background offers for this set. |
| Kokonada פעילה | Kokonada is active |
| לפתוח | Open |
| הסט מוכן | Your set is ready |
| נגיעה פותחת אותו. הוא לא מתחיל לנגן לבד. | Tap to open it. It doesn't start playing by itself. |
| בקשה שחיכתה לחיבור הושלמה | A request waiting for a connection is complete |
| הפרטים בתוך האפליקציה. | Details inside the app. |
| רגע לעצור? | A moment to pause? |
| נגיעה פותחת את הלוח. | Tap to open the board. |
| לכבות את התזכורת | Turn off reminder |
| נעילת Kokonada פעילה, אז כל ההתראות מראות רק את השם. | — |

Via helper `ONGB()` (L1020):

| Hebrew | English |
|---|---|
| הסט מושהה. | The set is paused. |
| הסט ממשיך כמו שנבנה. | The set continues as it was built. |
| לפי הדופק: שהסט יעלה לאט יותר ממה שבחרת, מהשיר הבא? | By your heart rate: let the set rise more slowly than you chose, from the next track? |
| לפי הדופק: לעבור לשירים רכים יותר מהשיר הבא? | By your heart rate: switch to softer tracks from the next one? |
| לפי הדופק: לעבור לשירים חיים יותר מהשיר הבא? | By your heart rate: switch to livelier tracks from the next one? |
| זו ההצעה האחרונה בסט הזה. | This is the last offer in this set. |
| סט פעיל · אפשר לעצור את ההצעות מכאן. | A set is on · you can stop the offers from here. |

Via helper `NTFB()` (L1258):

| Hebrew | English |
|---|---|
| לאט יותר | More slowly |
| לעבור | Switch |
| כמו שבחרתי | As I chose |
| להשאיר כך | Keep as is |
| לעצור את ההצעות | Stop the offers |


## `V.applock`

**Purpose:** App-lock screen ("Kokonada נעולה") with unlock by biometrics or phone code.

- Defined: `prototype.html` L1041
- Layout: pebble scene `SCN.applock` = [195, 300, 84, 1] (x, y, radius, ink; L388); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Other state read while rendering (truthiness / values): `set`
- Fires (UI action keys, `A` key `:` arg): `unlock`
- Opens sheets: `bio` (via action `unlock`)
- Reached from: `A.open`

**Strings** (4 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| Kokonada נעולה | Kokonada is locked |
| פותחים עם טביעת אצבע, זיהוי פנים או קוד הטלפון.{} | e.g. «פותחים עם טביעת אצבע, זיהוי פנים או קוד הטלפון. המוזיקה ממשיכה לנגן.» → Unlock with fingerprint, face or phone PIN. The music keeps playing. |
| המוזיקה ממשיכה לנגן. | — |
| לפתוח | Open |


## `V.teen`

**Purpose:** Settings page for ages 16-17 ("עד גיל 18") and the same page after turning 18 ("ההגדרות מלפני גיל 18").

- Defined: `prototype.html` L1148
- Layout: pebble scene `SCN.teen` = [195, 440, 0, 0.7] (x, y, radius, ink; L1158); in `LEGAL` (neutral colour, no mood tint; offline banner reads "אין חיבור כרגע.")
- Other state read while rendering (truthiness / values): `minor`, `tHist`, `remind`
- Fires (UI action keys, `A` key `:` arg): `go:you`, `thist`, `go:notif`
- Navigates to: `you`, `notif`
- Opens sheets: `teenchg` (via action `thist`), `teenoff` (via action `thist`)
- Helpers used (transitively): `backBar`, `SWR`
- Reached from: `V.you (UI go:teen)`

**Strings** (23 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מה שהכוונון למד | What tuning learned |
| תזכורת | Reminder |
| תוכן בוטה | Explicit content |
| Kokonada לא מסננת תוכן בוטה בעצמה. כדי לחסום אותו, אפשר לכבות אותו בהגדרות של Spotify, תחת תוכן ותצוגה. | Kokonada doesn't filter explicit content itself. To block it, turn it off in Spotify's settings, under Content and display. |
| בכל גיל | At any age |
| אין פרסומות, לא מוכרים מידע, ואין ניקוד או רצפים. | No ads, no selling of data, and no points or streaks. |
| מה נשמר על הגיל | What is kept about age |
| אם משהו כאן לא ברור, אפשר לשאול הורה או מבוגר שסומכים עליו, או לכתוב אל | If anything here is unclear, you can ask a parent or an adult you trust, or write to |
| אישי | You |
| עד גיל 18 | Until 18 |
| ההגדרות מלפני גיל 18 | Settings from before 18 |
| כמה הגדרות מתחילות במצב השמור יותר. אפשר לשנות אותן כאן, ולפני שינוי מסבירים מה הוא אומר. | A few settings start in the more protective position. You can change them here, and before a change we explain what it means. |
| ההגדרות נשארו כמו שהיו. אפשר לשנות אותן כאן. | The settings stayed as they were. You can change them here. |
| להביא גם 90 יום אחורה | Also bring in 90 days back |
| דופק ו־HRV מ־90 הימים שלפני החיבור, כדי לבנות בסיס אישי מהר יותר. | Heart rate and HRV from the 90 days before connecting, to build a personal baseline faster. |
| כבוי: הקריאה מתחילה מהיום שבו מחברים. | Off: reading starts on the day you connect. |
| עד גיל 18 נשמר 90 יום מהשימוש האחרון, במקום 365. | Until 18 it is kept 90 days from last use, instead of 365. |
| נשמר 365 יום מהשימוש האחרון. | Kept 365 days from last use. |
| רגע לעצור? | A moment to pause? |
| פועלת, כי הדלקת אותה | On, because you turned it on |
| כבויה. Kokonada לא מציעה להדליק אותה. אפשר להדליק לבד בהתראות. | Off. Kokonada does not suggest turning it on. You can turn it on yourself in Notifications. |
| נשמר שהגיל 16 או 17, ובאיזה חודש ושנה מלאות 18. תאריך הלידה המלא לא נשמר. בתחילת החודש שאחריו הנתון נמחק, וההגדרות נשארות כמו שהן עד שמשנים אותן. | We keep that you are 16 or 17, and the month and year you turn 18. Your full date of birth is not saved. At the start of the following month this is deleted, and the settings stay as they are until you change them. |
| החודש והשנה שבהם מלאו 18 נמחקו מהחשבון. נשמר רק שעברת את בדיקת הגיל. | The month and year you turned 18 were deleted from the account. We keep only that you passed the age check. |


## `V.learned`

**Purpose:** "What Kokonada learned": learned rows (from `LRN`/state), forget one, reset all.

- Defined: `prototype.html` L1273
- Layout: pebble scene `SCN.learned` = [195, 440, 0, 0.85] (x, y, radius, ink; L388)
- Other state read while rendering (truthiness / values): `lrnReset`, `lrnGone`, `offline`, `minor`
- Fires (UI action keys, `A` key `:` arg): `go:music`, `forget:{i}`, `sheet:lrnreset`
- Navigates to: `music`
- Opens sheets: `lrnreset`
- Helpers used (transitively): `backBar`
- Constants with text: `LRN`
- Reached from: `V.music (UI go:learned)`

**Strings** (10 own) — `{}` = value inserted at runtime; `—` = no English entry in the prototype

| Hebrew | English |
|---|---|
| מה Kokonada למדה | What Kokonada has learned |
| Kokonada לומדת רק ממה שעשית בעצמך: הנקודות, ההקשר, התשובות ל"התאים?", הכפתורים "רך יותר" ו"חי יותר" והסיבות שבחרת, חוץ מ"לא הסגנון", שנשמרת רק עם הרגע. דילוג על שיר משנה רק את הסט שמתנגן, ולא נשמר. היא לא לומדת מניתוח של השירים, ולא מהנקודה של "ואיך עכשיו?", שנשמרת רק עם הרגע. כשהתשובות שלך יציבות, השאלה "התאים?" מופיעה רק בחלק מהסטים, באקראי. | Kokonada learns only from what you did yourself: your points, the context, your "Did it fit?" answers, the "Softer" and "Livelier" buttons and the reasons you picked, except "Not the style", which is kept only with the moment. Skipping a track changes only the set that is playing, and is not kept. It never learns from analysing the tracks, or from the "How is it now?" point, which is kept only with the moment. When your answers are stable, "Did it fit?" appears only in some sets, at random. |
| {} השורות מתארות את המוזיקה שביקשנו, לא אותך. Kokonada לא לומדת מהדופק או מהתשובות להצעות. קו הבסיס של הדופק, שמשמש רק למילת מצב הגוף ולהצעות, נשמר בנפרד 90 יום, ונמחק כשמבטלים את ההסכמה לנתוני בריאות. | e.g. «נשמר 365 יום מהשימוש האחרון. השורות מתארות את המוזיקה שביקשנו, לא אותך. Kokonada לא לומדת …» → Kept 365 days from last use. The rows describe the music we asked for, not you. Kokonada doesn't learn from heart rate or from your answers to offers. The heart-rate baseline, used only for the body-state word and for offers, is kept separately for 90 days, and is deleted when you withdraw the health data consent. |
| הגדרות מוזיקה | Music settings |
| אין חיבור. אפשר לשכוח שורות כשהחיבור יחזור. | No connection. You can forget rows when the connection is back. |
| לשכוח | Forget |
| עוד לא נלמד כלום. אחרי כמה סטים יופיעו כאן שורות. | Nothing learned yet. After a few sets, rows will show up here. |
| נשמר 90 יום מהשימוש האחרון, עד גיל 18. | — |
| נשמר 365 יום מהשימוש האחרון. | Kept 365 days from last use. |
| לאפס את כל מה שנלמד | Reset everything learned |

Via constant `LRN` (L1272):

| Hebrew | English |
|---|---|
| כשמסמנים "נעים, פחות אנרגיה": קצב איטי יותר ויותר כלים אקוסטיים. | When you mark "pleasant, less energy": a slower tempo and more acoustic instruments. |
| מ־6 סטים | From 6 sets |
| בהליכה: קצב יציב יותר ופחות קפיצות בין שירים. | While walking: a steadier tempo and fewer jumps between tracks. |
| מ־4 סטים | From 4 sets |
| בערב: סטים רכים יותר קיבלו "כן". | In the evening: softer sets got a "yes". |
| מ־5 תשובות | From 5 answers |
| אחרי "חי מדי": תחילת הסט רכה יותר. | After "too lively": a softer start to the set. |
| מ־2 תשובות | From 2 answers |


# Shared helpers and constants (strings used by 3+ screens/sheets, or 2+ for constants)

Text below is rendered by more than one screen or sheet. Each section names its users.

## Helper `GT()` (L377)

Used by: `V.connect`, `V.you`, `V.vault`, `SH.garmin`

| Hebrew | English |
|---|---|
| אריח | Tile |

## Helper `HT()` (L377)

Used by: `V.connect`, `V.you`, `V.vault`

| Hebrew | English |
|---|---|
| סמל | Logo |

## Helper `GSUB()` (L378)

Used by: `V.connect`, `V.you`, `V.vault`

| Hebrew | English |
|---|---|
| מחובר · {} | e.g. «מחובר · דופק, HRV ושינה» → Connected · heart rate, HRV and sleep |
| מחובר · מחכים לנתונים הראשונים | — |
| הגישה ל־Garmin Connect בוטלה או פגה | — |
| מחכים לאישור ב־Garmin Connect… | — |
| לא חזרת מ־Garmin Connect | — |
| לא אישרת ב־Garmin Connect | — |
| החיבור נכשל אצלנו | — |
| עוד לא זמין | — |
| דופק במנוחה מהחשבון שלך, להצגה בלבד · מרגע החיבור · נפתח בדפדפן. | Resting heart rate from your account, display only · from the moment you connect · opens in the browser. |

## Helper `TAB()` (L438)

Used by: `V.session`, `V.playing`, `V.receipt`, `V.body`, `V.archive`

| Hebrew | English |
|---|---|
| ניווט | Navigation |
| עכשיו | Now |
| גוף | Body |
| ארכיון | Archive |

## Helper `MINI()` (L440)

Used by: `V.session`, `V.body`, `V.archive`

| Hebrew | English |
|---|---|
| השהיה | Pause |
| ניגון | Play |

## Helper `AV()` (L443)

Used by: `V.session`, `V.playing`, `V.body`, `V.archive`

| Hebrew | English |
|---|---|
| ד | D |
| האזור האישי | Your space |

## Helper `SPL()` (L447)

Used by: `V.playing`, `V.receipt`, `SH.upnext`, `SH.trackfull`

| Hebrew | English |
|---|---|
| לוגו Spotify המלא | Full Spotify logo |

## Helper `MST()` (L928)

Used by: `V.session`, `V.body`, `V.archive`

| Hebrew | English |
|---|---|
| מנגנת במכשיר אחר · לנגן כאן | — |
| Spotify נסגרה · לפתוח שוב | — |
| הנגינה נעצרה | — |
| הסט הסתיים | The set has ended |
| חשבון אחר ב־Spotify | — |

## Helper `NTF()` (L1019)

Used by: `V.lock`, `V.notif`, `V.shade`

| Hebrew | English |
|---|---|
| סט פעיל. | A set is on. |
| · עכשיו | — |

## Helper `GLINE()` (L1231)

Used by: `V.receipt`, `V.music`, `SH.setplan`

| Hebrew | English |
|---|---|
| כל הסגנונות | All styles |
| · בלי | — |

## Constant `ARCH` (L329)

Used by: `V.session`, `V.archive`, `SH.moment`, `SH.mdelc`, `SH.share`

| Hebrew | English |
|---|---|
| היום | Today |
| הפסקה שקטה | A quiet break |
| נגיעות · הליכה | Taps · walking |
| הסט התחיל לפי שתי נקודות. | The set started from two points. |
| הסט ירד לאט ונשאר רך. | The set came down slowly and stayed soft. |
| הליכה ארוכה באמצע יום עמוס. | A long walk in the middle of a busy day. |
| בוקר בדרך | Morning on the go |
| נגיעות ודופק · בדרך | Taps and heart rate · on the go |
| קצב יציב, בלי שיאים. | A steady pace, no peaks. |
| הסט התחיל לפי נקודה אחת. | The set started from one point. |
| אתמול | Yesterday |
| רגע | A moment |
| נגיעות ודופק | Taps and heart rate |
| ההסכמה בוטלה אחרי הסט הזה, אז נשארה רק השעה. | Consent was withdrawn after this set, so only the time is left. |
| לפני ריצה | Before a run |
| נגיעות · ריצה | Taps · running |
| אנרגיה שעלתה בהדרגה. | Energy that rose gradually. |
| הסט התחיל לפי שלוש נקודות. | The set started from three points. |
| ביקשת חי יותר: מהשיר הבא כל המשך הסט חי יותר מעט. | You asked for livelier: from the next track, the rest of the set is a little livelier. |
| יום ראשון | Sunday |
| לילה ארוך | Long night |
| נגיעות · מנוחה | Taps · resting |
| הסט האט לקראת הסוף. | The set slowed towards the end. |

## Constant `SECT` (L331)

Used by: `V.session`, `V.receipt`

| Hebrew | English |
|---|---|
| נעים. | Pleasant. |
| נעים, יותר אנרגיה. | Pleasant, more energy. |
| יותר אנרגיה. | More energy. |
| לא נעים, יותר אנרגיה. | Unpleasant, more energy. |
| לא נעים. | Unpleasant. |
| לא נעים, פחות אנרגיה. | Unpleasant, less energy. |
| פחות אנרגיה. | Less energy. |
| נעים, פחות אנרגיה. | Pleasant, less energy. |

## Constant `CONSENT` (L338)

Used by: `V.consent`, `V.doc`

| Hebrew | English |
|---|---|
| מי אחראי | Who is responsible |
| [Kokonada, בהפעלת | — |
| ] · [כתובת לפניות פרטיות] | — |
| מאיפה | Where from |
| רק מהמקורות שמחוברים, כל אחד בנפרד: Health Connect בטלפון (גם נתונים שאפליקציות כמו Garmin Connect כותבות אליו), החשבון שלך ב־Garmin Connect, ורצועת דופק ב־Bluetooth. אפשר לנתק כל אחד לבד. | Only from the sources you connect, each one separately: Health Connect on your phone (including data that apps like Garmin Connect write to it), your Garmin Connect account, and a Bluetooth heart-rate strap. You can disconnect each one on its own. |
| מה נקרא | What is read |
| דופק, תנודתיות הדופק (HRV) ודופק במנוחה. לא שינה. מ־Health Connect גם היסטוריה של עד 90 ימים אחורה, כמו זמן השמירה, ומהחשבון ב־Garmin Connect רק דופק במנוחה, מרגע החיבור. שום דבר אחר. המילים שכתבת בהקשר נשמרות רק בטלפון ולא נשלחות אלינו. | Heart rate, heart-rate variability (HRV) and resting heart rate. Not sleep. From Health Connect also up to 90 days of history, the same as the keeping time, and from your Garmin Connect account only resting heart rate, from the moment you connect. Nothing else. The words you write as context stay only on your phone and are not sent to us. |
| מתי | When |
| כשהאפליקציה פתוחה. ובזמן סט פעיל עם רצועת דופק, אם בוחרים בזה, גם כשהמסך כבוי: אז מופיעה התראה קבועה של Kokonada, ואפשר לעצור ממנה. Garmin Connect שולח לשרת גם כשהאפליקציה סגורה, כל עוד הוא מחובר, ומשם רק מציגים את הדופק במנוחה. | While the app is open. And during an active set with a heart-rate strap, if you choose it, also with the screen off: then a persistent Kokonada notification shows, and you can stop from it. Garmin Connect sends to the server even when the app is closed, as long as it is connected, and from there we only show resting heart rate. |
| למה | Why |
| כדי להעריך את מצב הגוף שלך, להציג אותו בצבע ובמילה כמו "שקט" או "פעיל", ולהציע לפיו כוונון לסט, בתחילתו ובזמן שהוא מתנגן. הסט עצמו נבנה רק לפי מה שבחרת. מילת רגש מופיעה רק אחרי שבחרת אותה בנגיעה. וגם כדי להראות לך בארכיון את הדופק במנוחה שלך. נתוני Garmin Connect מוצגים במסך הגוף בלבד ולא משפיעים על המוזיקה, גם כשהם מגיעים דרך Health Connect. | To estimate your body state, show it as a colour and a word such as "quiet" or "active", and suggest tuning the set from it, at its start and while it plays. The set itself is built only from what you chose. An emotion word appears only after you choose it with a tap. And to show you your resting heart rate in the archive. Garmin Connect data is shown on the Body screen only and does not affect the music, even when it arrives through Health Connect. |
| מי רואה | Who sees it |
| הקריאות מוצפנות בדרך ובשרת. ספק הבינה המלאכותית [Groq, ארה״ב] לא מקבל קריאות גוף או משהו שנגזר מהן, ולא את השם שלך. הוא מקבל רק את הנקודות שסימנת, ואת ההקשר והסגנונות שבחרת מרשימות סגורות. הכיוון שבחרת, הכפתורים והסיבות מופעלים אצלנו ולא נשלחים אליו. המילים שכתבת לא יוצאות מהטלפון. | Readings are encrypted in transit and on the server. The AI provider [Groq, USA] does not receive body readings or anything derived from them, or your name. It receives only the points you marked, and the context and styles you chose from closed lists. The direction you chose, the buttons and the reasons are applied by us and are not sent to it. The words you wrote do not leave the phone. |
| כמה זמן נשמר | How long it is kept |
| רגעים וסשנים נשמרים עד שמוחקים אותם. מילים שכתבת בסשן: 30 יום, רק בטלפון. קריאות גוף: 90 יום. דופק מהסשן: 30 יום. שירים שהתנגנו: עד 30 יום. מה שהכוונון למד: 365 יום מהשימוש האחרון, ולמי שבגיל 16 או 17: 90 יום עד גיל 18. קו הבסיס האישי: 90 יום מהקריאה האחרונה. | Moments and sessions are kept until you delete them. Words you wrote in a session: 30 days, only on the phone. Body readings: 90 days. Heart rate from a session: 30 days. Songs that played: up to 30 days. What tuning learned: 365 days from last use, and for ages 16 and 17: 90 days until 18. Personal baseline: 90 days from the last reading. |
| איך מבטלים | How to withdraw |
| בכל רגע, באזור האישי, תחת נתוני בריאות וחשבון. הביטול קל כמו ההסכמה, והמוזיקה ממשיכה לעבוד לפי מצב הרוח. | At any time, in You, under Health data and account. Withdrawing is as easy as agreeing, and the music keeps working from your mood. |

## Constant `MONTHS` (L341)

Used by: `V.age`, `SH.agepk`

| Hebrew | English |
|---|---|
| ינואר | January |
| פברואר | February |
| מרץ | March |
| אפריל | April |
| מאי | May |
| יוני | June |
| יולי | July |
| אוגוסט | August |
| ספטמבר | September |
| אוקטובר | October |
| נובמבר | November |
| דצמבר | December |

## Constant `AGE` (L342)

Used by: `V.session`, `V.body`, `V.you`

| Hebrew | English |
|---|---|
| עכשיו | Now |
| לפני 2 דק׳ | — |
| לפני 3 שעות | — |
| לפני יותר מיממה | — |

## Constant `ADV` (L347)

Used by: `V.you`, `V.music`

| Hebrew | English |
|---|---|
| קרוב מאוד | Very close |
| קרוב | Close |
| באמצע | Middle |
| מגוון | Varied |
| מגוון מאוד | Very varied |

## Constant `GENR` (L1228)

Used by: `V.receipt`, `V.music`, `SH.genres`, `SH.setplan`

| Hebrew | English |
|---|---|
| פופ | Pop |
| רוק | Rock |
| אינדי | Indie |
| אלקטרוני | Electronic |
| היפ הופ | Hip hop |
| R&B וסול | R&B and soul |
| ג׳אז | Jazz |
| קלאסי | Classical |
| אמביינט | Ambient |
| פולק ואקוסטי | Folk and acoustic |
| ישראלי | Israeli |
| מזרחית | Mizrahi |
| לטיני | Latin |
| מטאל | Metal |
| מוזיקת עולם | World music |

## Constant `DIRS` (L1233)

Used by: `V.session`, `V.playing`, `V.receipt`, `SH.setplan`

| Hebrew | English |
|---|---|
| Kokonada בוחרת | Kokonada chooses |
| לפי מה שסימנת וההקשר. עם נתוני דופק יכולה להופיע הצעה בזמן הסט. | By what you marked and the context. With heart-rate data, an offer can appear during the set. |
| להישאר כאן | Stay here |
| השירים נשארים באותה אנרגיה לאורך הסט. | The tracks keep the same energy across the set. |
| רך בהדרגה | Gradually softer |
| השירים נעשים רכים יותר לאורך הסט. | The tracks get softer across the set. |
| חי בהדרגה | Gradually livelier |
| השירים נעשים חיים יותר לאורך הסט. | The tracks get livelier across the set. |

## Constant `WHY` (L1261)

Used by: `V.playing`, `SH.moment`

| Hebrew | English |
|---|---|
| רך מדי | Too soft |
| חי מדי | Too lively |
| לא הסגנון | Not the style |

## Constant `WDC` (L1372)

Used by: `V.connect`, `V.consent`

| Hebrew | English |
|---|---|
| אפשר לחבר שוב אחרי שביטול ההסכמה יושלם. | You can connect again once the withdrawal is complete. |

# Global render layer (text drawn outside any `V` or `SH` key)

These functions add text on top of every screen: `render()` (L691: offline banners, the optional on-screen keyboard, the retry-save button), `BNR()`/`BNRB()` (the banner line under the status bar), `paint()` (writes the body-state sentence and word into `data-bh`, `data-bs`, `data-bw`, `data-w`, `data-wword` placeholders after each render), `renderToast()`, `MOMSYNC()` and `SYNCP()` (create mock moments in the archive when a set ends or pending moments sync). Toast texts live in the actions (see `actions.md`).

## Function `render()` (L691)

| Hebrew | English |
|---|---|
| לנסות שוב | Try again |
| אין חיבור כרגע. | No connection right now. |
| אין חיבור. כדי להמשיך צריך אינטרנט. | No connection. You need the internet to continue. |
| אין חיבור. נקודות חדשות יישמרו כשהחיבור יחזור. | No connection. New points will be saved when the connection is back. |
| אין חיבור. נקודות חדשות נשמרות במכשיר ויעלו כשהחיבור יחזור. | — |
| רווח | — |
| קראטוןםפ | — |
| שדגכעיחלךף | — |
| זסבהנמצתץ | — |

## Function `paint()` (L697)

| Hebrew | English |
|---|---|
| לא הצלחנו להכין את התמונה. אפשר לסגור ולנסות שוב. | — |
| לפי הדופק, הגוף שקט. | By your heart rate, your body is quiet. |
| הדופק קרוב לבסיס שלך. | Your heart rate is close to your baseline. |
| לפי הדופק, הגוף פעיל. | — |
| הדופק גבוה מהבסיס שלך. | — |
| לפי הדופק, הגוף מואט. | — |
| התנודתיות נמוכה מהבסיס שלך. | — |
| לפי הדופק, הגוף זריז. | By your heart rate, your body is brisk. |
| הדופק מעט מעל הבסיס שלך. | — |
| לפי הדופק, הגוף יציב. | — |
| אין מספיק נתונים עדכניים. | — |
| לכן החלוק ניטרלי עד הקריאה הבאה. | — |
| עוד אין בסיס אישי. בינתיים משווים לטווח כללי, ואחרי כמה ימים של קריאות נשווה אליך. | No personal baseline yet. For now we compare with a general range, and after a few days of readings we compare with you. |
| הנתונים מלפני 3 שעות. Health Connect לא מעדכן. | — |

## Function `BNR()` (L929)

| Hebrew | English |
|---|---|
| Android עצר את Kokonada ברקע לזמן מה, אז לא הגיעו הצעות כוונון. הסט המשיך לנגן כמו שנבנה. | Android paused Kokonada in the background for a while, so no tuning offers came. The set kept playing as it was built. |
| אין מקום בטלפון, הרגע לא נשמר. | No space on the phone. The moment wasn't saved. |
| המוזיקה לא זמינה כרגע לכולם. רגעים נשמרים. | Music is unavailable for everyone right now. Moments are still saved. |
| Health Connect · אין גישה. שום דבר חדש לא נקרא. | Health Connect · no access. Nothing new is read. |
| השרת לא עונה. הסט ממשיך לנגן כמו שנבנה. | The server isn't answering. The set keeps playing as it was built. |
| השרת לא עונה. רגעים נשמרים בטלפון ויעלו כשהוא יחזור. | — |

## Function `BNRB()` (L930)

| Hebrew | English |
|---|---|
| לסוללה | Battery |
| לאשר שוב | Allow again |

## Function `MOMSYNC()` (L1378)

| Hebrew | English |
|---|---|
| היום | Today |
| רגע של צהריים | A midday moment |
| חי | Live |
| ידני | Manual |
| הסט התחיל לפי {}. | e.g. «הסט התחיל לפי נקודה אחת ולפי הגוף.» → The set started from one point and your body. |
| ההקשר | — |

## Function `SYNCP()` (L1368)

| Hebrew | English |
|---|---|
| היום | Today |
| רגע חדש | New moment |
| נשמר בטלפון | Saved on the phone |
| נשמר בלי חיבור ועלה כשהחיבור חזר. | Saved offline and uploaded when the connection came back. |

