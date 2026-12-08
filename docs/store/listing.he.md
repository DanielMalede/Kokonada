# Kokonada — Google Play store listing, Hebrew (iw-IL)

> **DRAFT — test build only; not for submission; regulated copy needs the owner's (c) approval at M4.**
> Lane P13 of the design-v2 TEST build (`own:v2-test-build`). Not reviewed by `compliance-auditor` or `regulatory-researcher`; every sentence that names health, consent, age, privacy or a medical statement is owner class (c) (CLAUDE.md § The merge rule) and the T3/T4/T11 triggers apply before any of it is filed.

## Limits and how they were counted

Counts are Unicode code points of the exact text between the fences (no trailing newline), counted with `[...text].length` in Node. Play's limits: title 30 (CMP-095), short description 80, full description 4000.

| Field | Characters | Limit |
| :--- | ---: | ---: |
| App name | 8 | 30 |
| Short description | 54 | 80 |
| Full description | 1763 | 4000 |

## App name

```text
Kokonada
```

## Short description

```text
מסמנים איך מרגישים. AI בוחר מוזיקה לרגע הזה ואומר למה.
```

## Full description

```text
Kokonada הופכת את מה שאתם מרגישים עכשיו לסט של מוזיקה.

איך זה עובד
• מסמנים עד שלוש נקודות על לוח מצב הרוח, כדי לומר איך אתם מרגישים.
• אם רוצים, מוסיפים פעילות או הערה קצרה. שום דבר אחר לא נדרש.
• לוחצים פעם אחת. AI בוחר מוזיקה לרגע הזה. Kokonada אומרת את זה על המסך, והבחירה יכולה לטעות.
• ב"למה המוזיקה הזו" רואים מה בחרתם ולמה כיוון הסט, במונחים של המוזיקה עצמה: קצב, אנרגיה ובהירות.
• הרגעים הקודמים שלכם נשמרים בארכיון, ואפשר להתחיל מאחד מהם מחדש.

רק מצב רוח, או גם הדופק שלכם: אתם בוחרים
Kokonada עובדת במלואה גם עם מצב רוח בלבד. לא צריך שעון, חיישן או נתוני בריאות.
אם תרצו, אפשר גם לתת ל-Kokonada להשתמש בדופק שלכם כדי לכוון את המוזיקה. האפשרות כבויה עד שאתם מפעילים אותה, והיא דורשת קודם הסכמה נפרדת ומפורשת. אפשר לכבות אותה בכל רגע, באותה קלות שבה הופעלה.
הדופק יכול להגיע מ:
• Health Connect בטלפון (Android 8.0 ומעלה, עם האפליקציה Health Connect). Kokonada קוראת רק דופק, שונות דופק, דופק במנוחה ושינה, ורק כשהאפליקציה פתוחה.
• רצועת דופק ב-Bluetooth או שעון שמשדר דופק בפרופיל הדופק הסטנדרטי של Bluetooth.
התכונות שמבוססות על דופק לא עובדות בלי אחד מאלה.

האזנה
Kokonada בוחרת את המוזיקה, ואין לה קטלוג מוזיקה משלה. כדי להאזין צריך חשבון בשירות מוזיקה נתמך. השירותים הזמינים יכולים להשתנות, ובתקופת הבדיקות ייתכן שיהיו מוגבלים.

הנתונים שלכם
• בלי פרסומות, בלי מעקב, והנתונים שלכם לעולם לא נמכרים.
• נתוני בריאות לעולם לא נשלחים למודל AI ולעולם לא משמשים לפרסום.
• אפשר למחוק את החשבון, ואת הנתונים שנשמרו איתו, מתוך האפליקציה.
• מה נשמר, לכמה זמן ומי מעבד אותו כתוב במדיניות הפרטיות, שהקישור אליה מופיע בדף הזה.

חשוב לדעת
Kokonada היא אפליקציית מוזיקה לרווחה יומיומית. Kokonada אינה מכשיר רפואי, ואינה מאבחנת, מטפלת, מרפאה או מונעת מצב רפואי כלשהו. לייעוץ רפואי, לאבחון או לטיפול יש לפנות לאיש מקצוע בתחום הבריאות.
Kokonada מיועדת לבני 16 ומעלה.
```

## The rules this copy was written against

- **Not a medical device** — the full description carries the CMP-084 sentence in a draft Hebrew translation (see the notes below). REG-079 holds that the statement protects nothing on its own: one contrary claim anywhere sets the intended purpose, so the rest of the copy makes none.
- **No health claims** (REG-070, REG-075, REG-208, CMP-086): the copy describes the music and how it was chosen. It never says the music calms, reduces stress, lowers heart rate, improves sleep or HRV, regulates or treats. `docs/VISION.md` § 6 ("a Regulator") stays internal (REG-075).
- **The AI says so and can be wrong** — the same promise the session page makes (`docs/design-v2/pages/B2/P2/spec.md:3`) and the receipt (`docs/design-v2/pages/B2/P4/spec.md:3`).
- **Provider-neutral music** (CMP-001, CMP-038, CMP-039): no music service is named, no playback is promised to the public, and neither "Spotify" nor "YouTube" appears. Spotify is today's provider and is shown as unavailable in the app (`mobile/KokonadaHealth/src/experience/connect/providers.ts:26-33`, state `halted`); naming it would both promise what the public build cannot do and tie the listing to one provider. When a provider is open to the public and is named, its own brand rules apply (Spotify: the name in plain text, never in the app name, no logo without its guidelines; CMP-039 for YouTube).
- **Hardware stated** (CMP-085): Health Connect needs Android 8.0+ (`mobile/KokonadaHealth/android/build.gradle:4`, `minSdkVersion = 26`); the strap lane reads the standard Bluetooth Heart Rate Service 0x180D (`mobile/KokonadaHealth/src/health/hrMeasurement.ts:6-8`). The Health Connect types listed are exactly the four the app requests (`mobile/KokonadaHealth/src/health/permissions.ts:7-12`; `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:13-16`), and "only while the app is open" rests on the background scope not being requested (`permissions.ts:23-26`).
- **Garmin is not named** (CMP-052; `docs/design-v2/pages/B3/P6/spec.md:11,16`): Garmin is not offered when a person connects, and no Garmin interface may reach the build or the screenshots before notice plus 30 days.
- **Data promises kept to what the code does** (REG-217, CMP-087): account deletion has an in-app caller (`mobile/KokonadaHealth/src/experience/profile/profileController.ts:117-118` → `backend/app/routes/auth.js:22`). A **download of your data is not promised**: the export endpoint exists (`backend/app/routes/auth.js:24`) but no mobile code calls it (grep of `mobile/KokonadaHealth/src` for `/export`: no caller). "Never sent to an AI model" rests on the egress summary in `docs/PRIVACY_DECLARATIONS.md:26-40`.
- **Not for children or the workplace** (CMP-027, CMP-094, REG-014): the age line follows the app's threshold (`mobile/KokonadaHealth/src/auth/ageGate.ts:12`, 16); the minimum age itself is the owner's with counsel (CMP-094, NEEDS OWNER). Nothing targets teams, employees or schools.
- **Privacy policy link** (CMP-026, CMP-081): the description points to the policy field of the listing; the hosted policy is not published yet (CMP-026 HALT), so the listing cannot be filed until it is.

## Open before this can be filed
- The Hebrew of the not-a-medical-device sentence and of the consult reminder is a **draft translation**. In the app both are held R slots with no approved Hebrew yet (`docs/design-v2/pages/B3/P14/spec.md:89`, OD-3). CMP-084 asks for the English sentence verbatim; whether the Hebrew listing carries a translation, the English verbatim, or both is an owner (c) decision with `regulatory-researcher`.
- The app name stays in Latin letters ("Kokonada"). A Hebrew transliteration ("קוקונדה", as it appears in `docs/design-v2/pages/B2/verdicts/0012-G5-regulatory-researcher-r2-0291a1aaaa5c.md:138`) is an owner choice; it waits on the trademark clearance (CMP-137).
- Hebrew addresses the reader in the plural ("אתם") to stay gender-neutral, as the app copy does.
- CMP-137 trademark clearance of "Kokonada" (NEEDS OWNER) before the name is fixed.
- CMP-026 / CMP-081: the hosted privacy policy live at the URL the listing names.
- CMP-094: the minimum age set by the owner; the "16 and over" line changes with it.
- Owner (c) approval of every regulated sentence at M4, quoted with its SHA.
