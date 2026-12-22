# Kokonada — Google Play Health Connect Declaration + Data Safety (copy-paste draft)

> **What this is:** ready-to-paste text for the Google Play Console **Health apps declaration
> form** and the **Data Safety** section, for the Android app that reads Health Connect data.
> This is a drafting aid — Daniel files it in the portal (Pause & Guide). Grounded in the
> actual permissions declared in
> `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml`.
>
> **Single source of truth:** the wording here MUST match, verbatim in substance, (1) the
> published privacy policy, (2) the in-app permission-rationale screen
> (`PermissionsRationaleActivity` / `ViewPermissionUsageActivity`), and (3) the new consent
> screen (`docs/SCREENS.md` §11). Any drift between them is a rejection risk. <!-- verified rationale wiring: mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:70-95 -->
>
> **Do not submit until:** the Groq DPA is executed + Zero-Data-Retention enabled (see the
> "Shared: No" caveat), and the consent screen + server consent gate are live; the owner's NF-A
> decision (DAN015-Q3) and a re-check of every Health and fitness answer; `DAN-050`'s sweep record
> (the 'within a day' answers and the `MedicalProfile` E-3 count); the sub-processor list complete
> (Sentry, `DAN-018`; the Atlas region).

## 0. App summary (for the declaration intro)

Kokonada generates music from the mood the listener taps and the context the listener chooses,
and may offer a change when the listener's heart rate moves. It reads **heart rate and resting
heart rate only** from Health Connect (DEC-212: no HRV, no sleep, no history permission). A
set's own targets read no heart rate, baseline, stored profile, night or state estimate
(`backend/app/services/generation/targetsBuilder.js:20-31`). Heart rate is used for three
things: (1) **the body word**, one of five closed words (slowed, quiet, steady, brisk, active)
that the server computes from a fresh reading and the personal resting heart rate and shows on
the Pulse screen (`backend/app/services/body/bodyState.js`); (2) **heart-rate offers**: a
sustained rise or fall may *offer* livelier or softer music, and the music changes only when the
listener taps to accept (`backend/app/services/offers/offerEngine.js` header; the offers exist
only while the server flag `HR_OFFERS_ENABLED` is on, default off,
`backend/app/config/features.js:12`), where an accepted offer is kept as a `src:'hr'` change row
for 30 days and as a shift in the playing set's cache keys until the set ends or the key
expires; (3) **the stored profile** (a baseline and a state estimate) that the server's
state and nightly jobs compute. Health data is transmitted to Kokonada's own backend
(encrypted in transit and at rest); the offer state keeps the body word, never the number
(`backend/app/services/offers/offerStore.js:33`); raw biometric values are never sent to any
advertiser, and never sent to the third-party inference provider. <!-- verified: backend/app/services/geminiEngine.js:158-193 (_buildEmotionPrompt), 233-238 (buildEmotionPlaylist); backend/app/services/offers/restingHr.js:15-26 (the resting heart rate's reader) -->

## 1. Health Connect data types read — and why (one line each)

The manifest declares **exactly two** Health Connect permissions. Both are **read-only**,
requested in the **foreground only**, and **scope-minimized**: only record types with a real
reader in the shipped feature are requested. The app asks for heart rate only (DEC-212, R-14 and
R-15, the owner's ruling of 2026-12-17); it does not request `READ_HEART_RATE_VARIABILITY`,
`READ_SLEEP` or `READ_HEALTH_DATA_HISTORY`, and `scripts/lab/uploadPermissions.mjs` refuses a
build that declares any of them (`DEC_212_REMOVED`). <!-- verified permission set: mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:4-12 (the two declarations at :11-12); mobile/KokonadaHealth/src/health/permissions.ts:3-14; mobile/KokonadaHealth/scripts/lab/uploadPermissions.mjs (DEC_212_REMOVED); DEC-212 is DECIDED in docs/design-v2/DECISIONS.md -->

| Health Connect permission | Data type | Why the app needs it (user benefit) |
| :--- | :--- | :--- |
| `READ_HEART_RATE` | Heart rate | The body word and the heart-rate offers. The server turns a fresh reading, against the personal resting heart rate, into one of five closed words (slowed, quiet, steady, brisk, active) shown on the Pulse screen, and a sustained rise or fall may *offer* the listener livelier or softer music, which changes only if the listener accepts. A Health Connect sample counts as fresh for 120 seconds (`backend/app/services/offers/params.js:13-15`). The 30-day history the app reads on connect is stored on the server for the user's own profile and nightly analysis; a set's targets read none of it (`backend/app/services/generation/targetsBuilder.js:20-31`). <!-- verified the upload and its consent gate: backend/app/routes/integrations.js:88 (medical-profile backfill) --> |
| `READ_RESTING_HEART_RATE` | Resting heart rate | The personal baseline the body word is measured against (`backend/app/services/offers/restingHr.js:15-26`: Health Connect source only, the last 30 days), so a live heart rate reads as "elevated *for this user*", and the resting tile on the body screen. |

Heart rate also feeds what the offers leave behind: a `src:'hr'` change row for an offer that was accepted, declined or left unanswered, and for a body-word change (30 days), the body word kept in the offer state while a set plays (`offer:hr:`, at most 120 seconds), and a shift in the playing set's cache keys until the set ends or the key expires. A consent withdrawal does not yet erase every one of these (see `docs/PRIVACY_DECLARATIONS.md`, **PENDING CODE FIX BE-567**).

**Common purpose statement (reuse verbatim; the in-app rationale and the consent screen must change with it, TASKS `MB-467`):** "Kokonada reads your heart rate and resting heart rate solely to show you one word about your body, to offer you a change to the music that happens only if you accept it, and to keep your own baseline. The data is used for no other purpose, is never used for advertising, and is never sold or shared with third parties for their own use."

## 2. Special permission — `READ_HEALTH_DATA_IN_BACKGROUND` — NOT REQUESTED

Kokonada does **not** request background Health Connect access. Every read happens while the
app is in the foreground (the on-demand backfill and the live-poll fallback only run while a
screen is mounted); the scope was confirmed to have zero readers and was removed rather than
requested-and-unused (PR #152, T3). No background-read justification or demo video is needed
for this declaration. <!-- verified: mobile/KokonadaHealth/src/health/permissions.ts:11-14 (the background read is not requested); mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:4-12 -->

**Separate live-HR lane (not Health Connect, flag honestly if asked):** the app also reads
live heart rate over Bluetooth LE from a paired Garmin "Broadcast Heart Rate" device
(`BLUETOOTH_SCAN`/`BLUETOOTH_CONNECT`, not a Health Connect scope), including a periodic
foreground/background HTTP push from the watch companion. This lane is now **also** gated
behind the same GDPR Art.9 consent record as the Health Connect paths (server-side, on the
device token's resolved user) — H-9 is fully closed, see `docs/PRIVACY_DECLARATIONS.md`'s
GDPR Art.9 section. It remains outside the scope of *this* Health Connect declaration (it is
not a Health Connect permission), but is consent-gated identically.

## 3. Special permission — `READ_HEALTH_DATA_HISTORY` — NOT REQUESTED

Kokonada does **not** request the historic-read permission (DEC-212, R-14). The history window
is 30 days (`HISTORY_DAYS`), which Health Connect grants without `READ_HEALTH_DATA_HISTORY`, so no
historic-access justification is filed. <!-- verified: mobile/KokonadaHealth/src/health/config.ts:19-21; mobile/KokonadaHealth/src/health/permissions.ts:3-15; mobile/KokonadaHealth/scripts/lab/uploadPermissions.mjs (DEC_212_REMOVED) -->

## 4. Data Safety form answers (Android app)

| Field | Answer |
| :--- | :--- |
| Data collected | **Yes.** |
| Data type (health) | **Health and fitness → Health info** (heart rate) + **Fitness info** (resting heart rate). SpO₂ and respiratory rate are **not** collected, and since DEC-212 the Android app reads and sends no HRV and no sleep (`mobile/KokonadaHealth/src/health/mapToBackend.ts:3-5`). |
| Other data types collected | Personal info → Email (required), Name (optional), User IDs (required: the account ID and the sign-in identifier, and the Garmin user ID when Garmin is connected); App activity → user-generated music/taste content + in-app actions; Device or other IDs → the installation ID, the installation's public key and the phone's model name (`backend/app/models/Device.js`; purpose App functionality and account security; linked to the user), and a push token (the sign-in receives one and stores none since R-31, `backend/tests/auth.noPushTokens.test.js`; whether to keep that answer is the owner's call). |
| Data shared with third parties | **No.** Derived, non-identifying tokens are processed by Groq as a service provider under a DPA + Zero-Data-Retention; OAuth calls go to the user's chosen providers at their direction — neither is "sharing" per Google's definition. **This answer is conditional on the Groq DPA being executed + ZDR enabled** (business action — confirm before submission). |
| Is data collection optional? | **Yes** for health/fitness — the app has a "mood only" path that works without any wearable. <!-- NEEDS VERIFICATION: NF-A, owner decision pending (DAN015-Q3 restated): the state estimate (bio:affect:, Retention, the user-scoped cache row) is written only by the consent-gated state recompute job, for an account with a current health-data grant, and kept 2 hours; whether it is health data collected, and so whether "Optional" holds for it, is the owner's decision and is not made here. File no Health and fitness answer before that decision. --> |
| Encrypted in transit | **Yes** (HTTPS/TLS on every network call). |
| Encrypted at rest | **Yes** — AES-256-GCM field-level encryption of biometric and OAuth fields (ADR 0005). |
| Users can request deletion | **Yes** — in-app **Delete account** (`DELETE /api/auth/account`) hard-deletes all user-owned data (incl. `BiometricLog`, `MedicalProfile`, `ConsentRecord`) + user-scoped Redis (the heart-rate offer keys, best-effort), plus a documented deletion URL. <!-- verified: backend/app/controllers/authController.js:211-244; backend/app/services/privacy/erasure.js:69-172 --> |
| Users can access/export their data | **Yes** — authenticated `GET /api/auth/account/export` returns the subject's own records (health decrypted, credentials redacted); on a phone the account does not yet know it first needs a step-up code sent by email, and every export sends a mail to the account's address. <!-- verified: backend/app/services/privacy/userDataExport.js:42-68,87-113; backend/app/routes/auth.js:57; backend/app/services/auth/stepUp.js:1-9,38-42; backend/app/controllers/authController.js:258-271 --> |
| Purposes | App functionality; Personalization. **Not** advertising, **not** tracking. |
| Third-party SDK collection | None — no ad/analytics SDKs. |

**Related biometric inputs (declare consistently so the form is complete):** heart rate is also
read live over Bluetooth LE from a Garmin "Broadcast Heart Rate" device (`BLUETOOTH_SCAN`
`neverForLocation` / `BLUETOOTH_CONNECT`), feeding the same biometric pipeline. `ACCESS_FINE_LOCATION`
is declared **only up to Android 11** (`maxSdkVersion="30"`), solely to enable BLE scanning there; on
Android 12+ no location permission is declared, and `ACCESS_COARSE_LOCATION` and background location
are declared on no Android version. The Bluetooth library's own API 23+ location entries
(rxandroidble, with no cap) are removed in the app's manifest, and CI checks the merged manifest that
the uploaded build declares (MB-093) — **no location is read, stored, or transmitted.** <!-- verified: the merged release manifest (android/app/build/intermediates/merged_manifest/release/processReleaseMainManifest/AndroidManifest.xml, a build output), checked by mobile/KokonadaHealth/scripts/lab/assertManifests.mjs with scripts/lab/uploadPermissions.mjs; the cap and the removal: mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:28-33 -->

## 5. In-app rationale copy — single source of truth (requirement, not drafted here)

The permission-rationale screen reached via `PermissionsRationaleActivity` (Android ≤13) and
the `ViewPermissionUsageActivity` alias (Android 14+) MUST state the **same** data types,
purposes, background-read use, history-read use, and "never shared/never for ads" claim as this
declaration **and** the consent screen. <!-- verified: mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:70-95 --> Do not author divergent copy in any one of the three places — a mismatch between the declaration, the rationale WebView, and the consent screen is a direct Health Connect rejection/enforcement risk. (Rationale copy itself is drafted with `designer` alongside the consent screen; this document only fixes the requirement.)

## 6. Pre-submission gate

- [ ] Groq DPA executed + ZDR enabled + Groq listed as sub-processor (blocks the "Shared: No" answer).
- [ ] The owner's NF-A decision (DAN015-Q3) made, and every Health and fitness answer re-checked against it.
- [ ] `DAN-050`'s sweep record on file (the 'within a day' answers and the `MedicalProfile` E-3 count).
- [ ] The sub-processor list complete (Sentry, `DAN-018`; the Atlas region).
- [ ] Consent screen live and writing versioned `ConsentRecord`; server `requireConsent` gate confirmed on all user-facing health-ingest routes.
- [ ] Privacy policy URL + account-deletion URL live and consistent with this doc.
- [ ] ~~Demo video~~ — not required (Health Connect background read is not requested; the app is foreground-only). Reassess if the BLE/watch live-HR lane (§2) needs its own disclosure.
- [ ] Rationale WebView copy == this declaration == consent screen (verbatim in substance).
- [ ] **The Design Lab is absent from the exact file being uploaded (QA-077).** This applies on any Play track, internal app sharing included. From `mobile/KokonadaHealth`, run `node scripts/lab/assertLabExcluded.mjs --scan <the .aab or .apk to upload>`, and keep the artifact's name, its SHA-256 and the exit 0 with the upload record. Exit 1 or 2 blocks the upload. Until the release harness exists (OPS-028, OPS-030), this line is where the check is enforced.
