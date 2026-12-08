# Kokonada — Google Play Data safety: answers mapped to the code

> **DRAFT — test build only; not for submission; regulated copy needs the owner's (c) approval at M4.**
> Lane P13 of the design-v2 TEST build (`own:v2-test-build`). This file maps every data type the
> app handles to Play's Data safety categories and cites the code for each row. It does not replace
> `docs/PRIVACY_DECLARATIONS.md` (the source of truth for store privacy copy) or
> `docs/store/play-health-connect-declaration.md`; where this file disagrees with them, the
> disagreement is listed under **Mismatches** below as a finding, not resolved here. Not reviewed by
> `compliance-auditor`, `security-auditor` or `regulatory-researcher`.
>
> Read at the worktree HEAD of `lane/v2t-p13` (base `test/v2-full`). Line numbers are of that tree.

## Blocking conditions carried from the declarations

No answer below may be filed while any of these stands (each is already recorded in
`docs/PRIVACY_DECLARATIONS.md` or `docs/store/play-health-connect-declaration.md` § 6):

1. **"Shared: No" is conditional** on the Groq DPA and Zero-Data-Retention (`docs/PRIVACY_DECLARATIONS.md:94-103,167`).
2. **No Health and fitness answer before NF-A** (DAN015-Q3): the state estimate `bio:affect:` is written for every user who generates a playlist and kept 2 hours (`docs/PRIVACY_DECLARATIONS.md:137,170`), so "Optional" may not hold.
3. **The sub-processor list is incomplete**: Sentry is initialised on the server (`backend/app/index.js:9,32`; `backend/app/config/sentry.js:115-128`, DSN from `SENTRY_DSN`) and is not a listed recipient (`docs/PRIVACY_DECLARATIONS.md:89`; `BE-020`, `DAN-018`, REG-217).
4. **"Within a day" deletion answers** wait on `DAN-050`'s sweep record (`docs/PRIVACY_DECLARATIONS.md:176`).
5. **Health data is never "processed ephemerally"** (CMP-089 amendment): it passes through an asynchronous Redis queue on a persisted volume (`docs/PRIVACY_DECLARATIONS.md:87,130-131`).

## Data collected — one row per Play data type

Legend: **Coll.** collected (leaves the device to Kokonada's server); **Shared** transferred to a third party for its own use (Play's definition); **Req.** required or optional to the user; **Del.** the user can request deletion. Every row is encrypted in transit: the API is reached only over `https://` (`mobile/KokonadaHealth/src/health/config.ts:1,4`) and release builds do not allow cleartext (`mobile/KokonadaHealth/android/app/build.gradle:147-151`, the React Native plugin's release default). Account deletion is `DELETE /api/auth/account` (`backend/app/routes/auth.js:22` → `backend/app/controllers/authController.js:216`; cascade `backend/app/services/privacy/erasure.js:43-99`), called from the app (`mobile/KokonadaHealth/src/experience/profile/profileController.ts:117-118`).

| # | Play category → type | What exactly, and where the code puts it | Coll. | Shared | Req. | Purposes | Del. | Notes |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | Personal info → **Email address** | `User.email`, required (`backend/app/models/User.js:16`); taken from the Google or Apple sign-in profile (`backend/app/controllers/authController.js:62-66`); a sign-up with no email is refused (`authController.js:57-60`) | Yes | No | Required | Account management | Yes (`erasure.js`, User doc removed last) | Apple may give a private-relay address. |
| 2 | Personal info → **Name** | `User.displayName` (`User.js:17`), written from the provider's profile at account creation (`authController.js:66`) | Yes | No | **See M3** | Account management | Yes | The declarations answer "Optional"; the code stores it whenever the provider sends it, with no user choice (M3). No profile picture is stored (`authController.js:67`, BE-276; `User.avatarUrl` stays at its default, `User.js:18`). |
| 3 | Personal info → **User IDs** | sign-in subject `User.ssoProvider` + `User.ssoId` (`User.js:14-15`); the account ID; Garmin user ID, encrypted, with its blind index (`User.js:48,51`) only when Garmin is connected | Yes | No | Required (sign-in subject); optional (Garmin) | Account management; App functionality | Yes | Garmin is not offered to the public build (`docs/design-v2/pages/B3/P6/spec.md:11,16`), so the Garmin ID is collected from no public user today. |
| 4 | Health and fitness → **Health info** | heart rate: Health Connect `READ_HEART_RATE` (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:13`; `mobile/KokonadaHealth/src/health/permissions.ts:8`), the Bluetooth strap lane (Heart Rate Service 0x180D, `mobile/KokonadaHealth/src/health/hrMeasurement.ts:6-8`) sent to `POST /integrations/watch/hr` (`backend/app/routes/integrations.js:47`; `mobile/KokonadaHealth/src/health/liveHr.ts:12`) and the socket event `biometric_push` (`backend/app/sockets/biometricHandler.js:2229`); HRV `READ_HEART_RATE_VARIABILITY` (`AndroidManifest.xml:14`; `permissions.ts:9`). Stored encrypted in `BiometricLog` (`backend/app/models/BiometricLog.js:9`), `VitalSample`, `MedicalProfile`, `MorningState`, and the session snapshot (`backend/app/models/PlaylistSession.js:20`) | Yes | No (conditional, blocking 1) | Optional (conditional, blocking 2) | App functionality; **Personalization** (see M5) | Yes — account deletion, consent withdrawal (`mobile/KokonadaHealth/src/health/consentApi.ts:109-112`), per-source disconnect | Every ingest lane is gated by the Art.9 consent record (`backend/app/routes/integrations.js:84,88,104`; `integrationsController.js:801` inline gate). History beyond 30 days: `READ_HEALTH_DATA_HISTORY` (`AndroidManifest.xml:19`). |
| 5 | Health and fitness → **Fitness info** | sleep `READ_SLEEP` (`AndroidManifest.xml:15`; `permissions.ts:10`); resting heart rate `READ_RESTING_HEART_RATE` (`AndroidManifest.xml:16`; `permissions.ts:11`); **physical activity type** recorded with each reading: resting, walking, running, cycling, swimming, strength (`backend/app/models/BiometricLog.js:10-14`) | Yes | No (conditional) | Optional (conditional) | App functionality; Personalization (M5) | Yes, as row 4 | The activity type is not in the declared Fitness info list (M4). |
| 6 | App activity → **Other user-generated content** | the mood points (up to three, each an x/y in [−1, 1]) and the optional note, sent as `emotion_update` (`mobile/KokonadaHealth/src/net/socketClient.ts:558-563`; `backend/app/sockets/biometricHandler.js:2258`) and stored on the session (`PlaylistSession.js:6-7,14`; note encrypted, `PlaylistSession.js:16`); the music taste profile from the connected music service: top genres and artists, library features (`backend/app/models/MusicProfile.js:19-36`) | Yes | No | Mood points required to generate; note optional; taste profile only with a connected music service | App functionality; Personalization | Yes — account deletion; the note is also removed before the session is 31 days old; the taste profile on music-service disconnect (`docs/PRIVACY_DECLARATIONS.md:136,139`) | **Classification open (M6):** the mood points are an emotion input that the app uses to infer a state; whether Play's form should carry them under Health info is unanswered. The raw note never goes to the LLM, only closed-vocabulary intent tags (`docs/PRIVACY_DECLARATIONS.md:26-31`). |
| 7 | App activity → **App interactions** | serve events: the track served, when, the request number, and the heart-rate band and activity it was matched to (`backend/app/models/ServeEvent.js:15-23`); the skip count (`PlaylistSession.js:59`); the activity chip (`socketClient.ts:563`) | Yes | No | Required (generated as the app is used) | App functionality (history, anti-repetition) | Yes — account deletion; serve events expire at 90 days (`docs/PRIVACY_DECLARATIONS.md:132`) | The server also listens for `playback_event` (`biometricHandler.js:2331`), but the v2 client has no emitter (P3 spec, `docs/design-v2/pages/B2/P3/spec.md:8`, H-B2-1). If a future provider adds one, CMP-089's amendment applies: Health/Fitness info and App interactions add Personalization. |
| 8 | App activity → **Other actions** | consent records: purpose, version, data categories, status, time, app version and locale (`backend/app/models/ConsentRecord.js:16-39`) | Yes | No | Recorded when the person answers the consent screen | App functionality (legal record of consent) | Yes — erased with the account (`erasure.js:99`) | Not listed in the declarations' Data safety section (M7). |
| 9 | Device or other IDs | **None declared for the public build.** The model can hold push tokens (`User.js:68-71`) and sign-in accepts `deviceToken` (`authController.js:72-75`), but the app never sends one (grep of `mobile/KokonadaHealth/src` for `deviceToken`: no match) and the manifest has no `POST_NOTIFICATIONS` (`AndroidManifest.xml:4-33`). The watch token is a credential stored only as a hash (`User.js:59-62`), not a device identifier. | No | No | — | — | — | The declarations still list push tokens (M2; CMP-115). |
| 10 | App info and performance → **Crash logs / Diagnostics** | server-side error events to Sentry (`backend/app/index.js:9,32`; `backend/app/config/sentry.js:115-128`), scrubbed of credentials, bodies, query strings and client addresses before sending (`sentry.js:60-75`); the app itself ships no crash or analytics SDK (`mobile/KokonadaHealth/package.json:13-38`) | **Undecided (M1)** | Sentry is a processor | — | App functionality (stability) | — | Play's form covers data the app collects; whether a server-side error event carrying a request's user context counts is the compliance-auditor's call (CMP-089 names "the planned server failure report", OPS-040). |

## Not collected (answer "No" for each)

- **Location** (approximate and precise): no location is read, stored or sent. `ACCESS_FINE_LOCATION` is declared only up to Android 11 for the legacy Bluetooth scan (`AndroidManifest.xml:28`); the library's API 23+ location entries are removed (`AndroidManifest.xml:32-33`); on Android 12+ the scan is `neverForLocation` (`AndroidManifest.xml:23`).
- **Age or date of birth**: the age step checks a month and year on the phone and stores, sends and logs nothing (`mobile/KokonadaHealth/src/auth/ageGate.ts:1-3`).
- **Financial info / purchases**: the app is free; `User.entitlements` holds a tier with no payment data (`User.js:77-81`), and no billing SDK is in `mobile/KokonadaHealth/package.json:13-38`.
- **Contacts, messages, photos and videos, audio files, files and docs, calendar, web browsing, installed apps**: no code path reads them.
- **SpO₂ and respiratory rate**: no Health Connect scope requested (`permissions.ts:7-12`; `AndroidManifest.xml:13-19`).

## SDKs in the app and what each handles (CMP-089)

| SDK | Where | Data it handles | Play answer |
| :-- | :-- | :-- | :-- |
| Google Sign-In | `@react-native-google-signin/google-signin` (`mobile/KokonadaHealth/package.json:16`) | the Google account's ID token (email, name, subject) passed to Kokonada's server | Rows 1–3 |
| Sign in with Apple | `@invertase/react-native-apple-authentication` (`package.json:14`) | Apple identity token | Rows 1–3 (iOS frozen; Android build carries the package) |
| Health Connect | `react-native-health-connect` (`package.json:28`) | rows 4–5, read only, foreground only (`permissions.ts:23-26`) | Rows 4–5 |
| Bluetooth LE | `react-native-ble-plx` (`package.json:23`) | live heart rate from a strap | Row 4 |
| Spotify App Remote | local module `@kokonada/spotify-remote` (`package.json:15`; `mobile/KokonadaHealth/modules/spotify-remote`) | playback control on the device; the provider is `halted` for the public (`mobile/KokonadaHealth/src/experience/connect/providers.ts:26-33`) | Row 6 (taste profile, server-side); nothing new collected by the SDK in the public build |
| socket.io client | `package.json:36` | transport for rows 4, 6, 7 | — |

## Who receives data (for the "shared" answer)

- **Groq** (`https://api.groq.com/openai/v1`, `backend/app/services/llmCall.js:74`) — a processor; receives the mood coordinates, the chosen activity, intent tags and genre words, never health data or the raw note (`docs/PRIVACY_DECLARATIONS.md:83`). "Not sharing" only under the DPA + ZDR (blocking 1).
- **Railway** (hosting, Redis) and **MongoDB Atlas** (database) — processors (`docs/PRIVACY_DECLARATIONS.md:87-88`); Atlas region unrecorded (`DAN-018`).
- **Sentry** — a processor in the code, absent from the list (blocking 3, M1).
- **Spotify** — receives OAuth calls at the user's direction; halted for the public build.

## Security practices

| Question | Answer | Evidence |
| :-- | :-- | :-- |
| Encrypted in transit | Yes | `config.ts:1,4`; `build.gradle:147-151` |
| Users can request deletion | Yes — in the app; a public web deletion URL is still owed (CMP-082) | `profileController.ts:117-118`; `routes/auth.js:22`; `erasure.js:43-99` |
| Committed to the Families policy | No — not a Families app (CMP-027, CMP-094) | — |
| Independent security review | No | — |

## Mismatches found (each is a finding for TASKS)

- **M1 · Sentry is a live recipient with no Data safety or sub-processor answer.** `backend/app/index.js:9,32`; `backend/app/config/sentry.js:115-128` against `docs/PRIVACY_DECLARATIONS.md:81-89`. Known as `BE-020`/`DAN-018`; still open here, and the Data safety "Crash logs / Diagnostics" answer is undecided.
- **M2 · Push tokens declared, never collected.** `docs/PRIVACY_DECLARATIONS.md:69,172` and `docs/store/play-health-connect-declaration.md:83` list them; the app sends no `deviceToken` and has no `POST_NOTIFICATIONS`. CMP-115 rules that the declarations stop listing them and that the server path (`authController.js:72-75`, `User.js:68-71`) be closed.
- **M3 · "Name: Optional" is not what the code does.** `docs/PRIVACY_DECLARATIONS.md:169` says optional; `authController.js:66` stores the provider's display name at sign-up with no user choice.
- **M4 · Physical activity type is collected but not declared.** `BiometricLog.js:10-14` stores an activity per reading (wearable-sourced); the declared Fitness info is sleep and resting heart rate only (`docs/PRIVACY_DECLARATIONS.md:170`; `play-health-connect-declaration.md:82`).
- **M5 · Purposes for health data likely need "Personalization".** The declarations answer App functionality only for Health and fitness (`docs/PRIVACY_DECLARATIONS.md:170`), but heart-rate bands shape learned ranking (`RewardEvent`, `PersonalWeights`, `docs/PRIVACY_DECLARATIONS.md:128-130`); CMP-089's amendment makes this conditional on the learning lane being live.
- **M6 · The mood points have no settled Data safety category.** They are an emotion input used to infer a state (CMP-077 requires every surface to say an AI infers emotional state); the declarations file them under App activity. A compliance-auditor ruling is owed.
- **M7 · Consent records are not in the Data safety section.** `ConsentRecord.js:16-39` (including app version and locale) is in the inventory (`docs/PRIVACY_DECLARATIONS.md:68`) but not in the form's category list (`:168-172`).
- **M8 · The export ("users can request their data") has no in-app caller.** `GET /api/auth/account/export` exists (`backend/app/routes/auth.js:24`) and both declaration files answer "Yes" with an in-app entry point (`docs/PRIVACY_DECLARATIONS.md:146,177`; `play-health-connect-declaration.md:89`); no code in `mobile/KokonadaHealth/src` calls it (REG-217's second contradiction, still open in this tree; P9's Download row is the planned caller).
- **M9 · The health-connect declaration still says data is "reduced to an abstract physiological intensity band"** (`play-health-connect-declaration.md:25-27`) while the inventory says raw encrypted values are stored for up to 90 days and the baseline profile with no limit of its own (`docs/PRIVACY_DECLARATIONS.md:121-127`). The summary should say what is stored.
