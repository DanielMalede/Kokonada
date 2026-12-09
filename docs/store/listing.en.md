# Kokonada — Google Play store listing, English (en-US)

> **DRAFT — test build only; not for submission; regulated copy needs the owner's (c) approval at M4.**
> Lane P13 of the design-v2 TEST build (`own:v2-test-build`). Not reviewed by `compliance-auditor` or `regulatory-researcher`; every sentence that names health, consent, age, privacy or a medical statement is owner class (c) (CLAUDE.md § The merge rule) and the T3/T4/T11 triggers apply before any of it is filed.

## Limits and how they were counted

Counts are Unicode code points of the exact text between the fences (no trailing newline), counted with `[...text].length` in Node. Play's limits: title 30 (CMP-095), short description 80, full description 4000.

| Field | Characters | Limit |
| :--- | ---: | ---: |
| App name | 8 | 30 |
| Short description | 71 | 80 |
| Full description | 2117 | 4000 |

## App name

```text
Kokonada
```

## Short description

```text
Mark how you feel. An AI picks music for this moment and tells you why.
```

## Full description

```text
Kokonada turns how you feel right now into a set of music.

HOW IT WORKS
• Place up to three points on the mood plate to mark how you feel.
• Add an activity or a short note if you want to. Nothing else is asked.
• Press once. An AI chooses music for the moment. Kokonada says so on screen, and it can be wrong.
• Open "Why this music" to see what you chose and what the set aimed for, in the music's own terms: tempo, energy and brightness.
• Your past moments stay in your archive, so you can begin again from one.

MOOD ONLY, OR WITH YOUR HEART RATE: YOUR CHOICE
Kokonada works fully with mood only. No watch, no sensor and no health data are needed.
If you want, you can also let Kokonada use your heart rate to shape the music. This is off until you turn it on, and it needs your separate, explicit consent first. You can turn it off at any time, as easily as you turned it on.
Heart rate can come from:
• Health Connect on your phone (Android 8.0 or later with the Health Connect app). Kokonada reads only heart rate, heart rate variability, resting heart rate and sleep, and only while the app is open.
• A Bluetooth heart-rate strap or a watch that broadcasts heart rate over the standard Bluetooth Heart Rate profile.
The heart-rate features do not work without one of these.

LISTENING
Kokonada chooses the music; it does not include a music catalogue of its own. To listen, you need an account with a supported music service. Which services are available can change, and during testing they may be limited.

YOUR DATA
• No ads, no tracking, and your data is never sold.
• Health data is never sent to an AI model and never used for advertising.
• Delete your account, and the data stored with it, from inside the app.
• Read exactly what is kept, for how long and who processes it in our privacy policy, linked on this page.

IMPORTANT
Kokonada is a music app for everyday wellbeing. Kokonada is not a medical device and does not diagnose, treat, cure, or prevent any medical condition. Consult a healthcare professional for medical advice, diagnosis, or treatment.
Kokonada is for people aged 16 and over.
```

## The rules this copy was written against

- **Not a medical device** — the full description carries the CMP-084 sentence verbatim, as the app has it (`mobile/KokonadaHealth/src/legal/legalCopy.ts:18-19`), and the consult reminder (`legalCopy.ts:24`). REG-079 holds that the statement protects nothing on its own: one contrary claim anywhere sets the intended purpose, so the rest of the copy makes none.
- **No health claims** (REG-070, REG-075, REG-208, CMP-086): the copy describes the music and how it was chosen. It never says the music calms, reduces stress, lowers heart rate, improves sleep or HRV, regulates or treats. `docs/VISION.md` § 6 ("a Regulator") stays internal (REG-075).
- **The AI says so and can be wrong** — the same promise the session page makes (`docs/design-v2/pages/B2/P2/spec.md:3`) and the receipt (`docs/design-v2/pages/B2/P4/spec.md:3`).
- **Provider-neutral music** (CMP-001, CMP-038, CMP-039): no music service is named, no playback is promised to the public, and neither "Spotify" nor "YouTube" appears. Spotify is today's provider and is shown as unavailable in the app (`mobile/KokonadaHealth/src/experience/connect/providers.ts:26-33`, state `halted`); naming it would both promise what the public build cannot do and tie the listing to one provider. When a provider is open to the public and is named, its own brand rules apply (Spotify: the name in plain text, never in the app name, no logo without its guidelines; CMP-039 for YouTube).
- **Hardware stated** (CMP-085): Health Connect needs Android 8.0+ (`mobile/KokonadaHealth/android/build.gradle:4`, `minSdkVersion = 26`); the strap lane reads the standard Bluetooth Heart Rate Service 0x180D (`mobile/KokonadaHealth/src/health/hrMeasurement.ts:6-8`). The Health Connect types listed are exactly the four the app requests (`mobile/KokonadaHealth/src/health/permissions.ts:7-12`; `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:13-16`), and "only while the app is open" rests on the background scope not being requested (`permissions.ts:23-26`).
- **Garmin is not named** (CMP-052; `docs/design-v2/pages/B3/P6/spec.md:11,16`): Garmin is not offered when a person connects, and no Garmin interface may reach the build or the screenshots before notice plus 30 days.
- **Data promises kept to what the code does** (REG-217, CMP-087): account deletion has an in-app caller (`mobile/KokonadaHealth/src/experience/profile/profileController.ts:117-118` → `backend/app/routes/auth.js:22`). A **download of your data is not promised**: the export endpoint exists (`backend/app/routes/auth.js:24`) but no mobile code calls it (grep of `mobile/KokonadaHealth/src` for `/export`: no caller). "Never sent to an AI model" rests on the egress summary in `docs/PRIVACY_DECLARATIONS.md:26-40`.
- **Not for children or the workplace** (CMP-027, CMP-094, REG-014): the age line follows the app's threshold (`mobile/KokonadaHealth/src/auth/ageGate.ts:12`, 16); the minimum age itself is the owner's with counsel (CMP-094, NEEDS OWNER). Nothing targets teams, employees or schools.
- **Privacy policy link** (CMP-026, CMP-081): the description points to the policy field of the listing; the hosted policy is not published yet (CMP-026 HALT), so the listing cannot be filed until it is.

## Open before this can be filed
- CMP-137 trademark clearance of "Kokonada" (NEEDS OWNER) before the name is fixed.
- CMP-026 / CMP-081: the hosted privacy policy live at the URL the listing names.
- CMP-094: the minimum age set by the owner; the "16 and over" line changes with it.
- Owner (c) approval of every regulated sentence at M4, quoted with its SHA.
