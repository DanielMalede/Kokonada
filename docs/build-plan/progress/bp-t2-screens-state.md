# Track 2 · screens and state — progress

Branch `feat/bp-t2-screens-state`, slot M03, draft PR #378. Updated 2026-12-18.

The v3 app (Pebble & Glass) is a separate root, `src/navigation/v3/PebbleRoot.tsx`, entered through
`src/app/PebbleApp.tsx`. Nothing shipped mounts it yet: `App.tsx` may not reach `src/pages/` before the cutover
(`scripts/lab/assertPagesBoundary`, J15), so its 51 tested exports sit on the dead list under MB-410 until the cutover
PR mounts it behind `PEBBLE_APP_ENABLED` (`src/app/flags.ts`, off) and passes
`productionServices(() => grantConsent(grantProvenance()))` from its mount file. The app is exactly the v2 app.

Hebrew copy uses a plain hyphen where the prototype has a maqaf (U+05BE, e.g. `מ-Spotify`): the font-coverage guard
(`src/design/__tests__/fontLicence.test.ts`) holds the source's U+05B0–U+05C7 at none today.

## Built (tests first, all green)

| Layer | Files | Tests |
|---|---|---|
| Plate taps | `src/state/v3/plate.ts` | `plate.test.ts` |
| Set state machine (frozen plan, steer, offers, withdrawal, end of set) | `src/state/v3/setMachine.ts` | `setMachine.test.ts` |
| Next-set draft (one-shots consumed only by the set_playing ack) | `src/state/v3/planDraft.ts` | `planDraft.test.ts` |
| Pebble face (body before a tap = colour + estimate; mood word only after a tap) | `src/state/v3/pebbleFace.ts` | `pebbleFace.test.ts` |
| Splash gate (until ready, 600–1500 ms) | `src/splash/splashGate.ts` | `splashGate.test.ts` |
| One string file, Hebrew + English | `src/i18n/v3/strings.ts`, `t.ts` | `strings.test.ts` |
| v3 clients (S-01…S-17, H-01…H-11, H-22…H-25) | `src/net/{setClient,offerClient,momentsApi,learnedApi}.ts`, `src/state/v3/consentClient.ts` | `net.clients.test.ts` |
| App store (zustand) | `src/state/v3/appStore.ts` | `appStore.testerPath`, `appStore.consent`, `appStore.pauseEnd` |
| Theme module + primitives (48dp, one primary, erasure dialog, no vibration) | `src/app/theme/pebble.ts`, `src/app/ui/*` | `primitives.test.tsx` |
| Device layer (Spotify link, Health Connect, strap, notifications, on-phone settings, body read, receipt, a moment waiting on the phone) | `src/state/v3/{deviceServices,pulseClient,trailCopy}.ts`, the `device` and `pulse` parts of `appStore.ts`, `src/app/{deviceServices,productionDevice}.ts`, screens `P1 HcEntry`, `P4 Receipt`, `P6 Connect` + `ConnectSheets`, `P7 Body`, `P9 Music/Notif/NotifSheets/SettingsRows`, `P3 PlayingSheets/SpotifyMark`, the pending rows and dialog in `P8 Archive` | `appStore.device`, `deviceServices`, `productionDevice`, `ConnectScreen`, `BodyScreen`, `ReceiptScreen`, `MusicNotif`, `HcEntryScreen`, `PlayingSheets`, `ArchivePending` |
| Production adapters (wire-3 socket, REST port, App Remote player) | `src/net/socketFactory.ts`, `src/app/{services,productionServices,PebbleApp}.ts(x)`, `src/app/spotifyPlayer.ts`, `src/app/ids.ts` | `adapters`, `services`, `spotifyPlayer`, `productionServices`, `PebbleApp` |

All tests run against a stateful fake server (`src/state/v3/__tests__/__fixtures__/fakeServer.ts`) that enforces the
contract's rules, and a stateful fake player.

## Screens (prototype `V.*`, 33)

Done (behind the flag): `splash` (P12), `onb` (P10), `session` (P2), `genesis` (P2), `playing` with the end-of-set card
(P3), `archive` (P8), `consent` (P5) with the withdrawal, `learned` (P9), `you` (P9: learned, what to connect, music,
notifications, consent, language), and the device layer's six: `connect` (P6), `receipt` (P4), `body` (P7, with its tab),
`music` and `notif` (P9), `hcentry` (P1).

Pending: `age`, `blocked`, `signin` and `email` (track 6), `vault`, `widget`, `lock`, `doc`, `delpend`, `about`, `crash`,
`update`, `down`, `remote`, `termsno`, `shade`, `applock`, `teen`. Not in navigation.
(P3), `archive` (P8), `consent` (P5) with the withdrawal, `learned` (P9), `you` (P9: learned, health data and account, about, language).

Lane B (accounts and privacy, built on the same store through the narrow account port, see below): `age` and `blocked` (P11), `signin` (P11, Google only; the two email buttons are drawn only when `EMAIL_ACCOUNTS_ENABLED`), `email` (P11: sign-up, sign-in and reset with the 6-digit code, behind the flag), `vault` (P9, FLAG_SECURE while shown), `lock` (the lock-screen preview) and `applock` (both always neutral), `doc` (privacy, terms, licences, accessibility, what we read), `delpend`, `about`, `remote`, `termsno`.

Pending: `connect` (lane A; after sign-in the store goes to `session` with a TODO naming it), `receipt`, `body`, `music`, `widget`,
`crash`, `update`, `down`, `hcentry`, `notif`, `shade`, `teen`. Not in navigation.

## Sheets (prototype `SH.*`, 56)

Done: `pick`, `context`, `setplan`, `moment`, `mdelc`, `withdraw` (the consent screen's dialog), `lrnreset`; `lang`
as rows on "אישי"; the device layer's fifteen: `spotify`, `nopremium`, `spnotlisted`, `spreconn`, `spotoff`, `trackfull`,
`upnext`, `pmoment` (in the archive), `blepick`, `bleloc`, `hcdisc`, `ntfask`, `ntfsys`, `bgintro`, `os`.

Pending: `pwchg`, `logout`, `del`, `share`, `polchg`, `photodeny`, `exp`, `garmin`, `gdisc`, `agewd`, `expired`,
`glinkacct`, `gunlink`, `bio`, `support`, `rights`, `notme`, `termschg`, `aireport`, `agepk`, `expauth`, `remotewd`,
`notme2`, `lost`, `nomail`, `teenhi`, `teenchg`, `adult`, `teenoff`, `stepup`, `wdheldel`, `genres`, `emchg`.
as rows on "אישי". Lane B: `logout`, `del`, `wdheldel`, `share`, `photodeny`, `exp`, `expauth`, `expired`, `stepup`, `pwchg`, `emchg`, `nomail`, `notme`, `notme2`, `lost`, `remotewd`, `rights`, `support`, `bio`, `termschg`, `polchg`, `aireport` (22; `stepup` is drawn over the sheet it came from, which stays mounted).

Pending: `upnext`, `pmoment`, `spotify`, `os`, `spotoff`, `garmin`, `hcdisc`, `gdisc`, `agewd`, `glinkacct`, `gunlink`,
`nopremium`, `spnotlisted`, `spreconn`, `trackfull`, `blepick`, `ntfask`, `ntfsys`, `bgintro`, `bleloc`, `teenhi`, `teenchg`,
`adult`, `teenoff`, `genres`. `agepk` is not a sheet: the age check draws its two pickers inline and the birth date stays in the screen's memory.

## Flags

- `PEBBLE_APP_ENABLED = false` (`src/app/flags.ts`) — the whole v3 app.
- `EMAIL_ACCOUNTS_ENABLED = false` (`src/app/flags.ts`) — email sign-up, sign-in and reset. Google is the tester path; the
  email screens are built and tested against a stateful fake account, and the production port answers `NOT_BUILT` for them.
- Heart-rate offers: the server's `GET /api/features` `hrOffers` (fails closed); the card also needs a current grant.
- "התאם לגוף" (BE-414): not rendered at all — there is no contract item or DEC for it yet.

## Blocked (needs another track)

- Health Connect: the JS build answers "unsupported" (`src/app/deviceServices.ts`). DEC-212 reads heart rate and resting
  heart rate for 30 days; the existing v1 permission set (`src/health/permissions.ts`) asks for more, so the real grant,
  read, and "close the permissions" wait for the native layer (track 5). Until then the connect row says it is not
  supported and the body screen shows only what the server holds.
- The strap: `src/native/strap.ts` is the JS fallback (`isSupported() === false`); the row says the phone cannot connect a
  strap. The chooser and location sheets are drawn (as illustrations of Android's own dialogs) only when the device layer
  says `systemDialogs: 'illustrated'`; production says `'native'`.
- Spotify "not on the tester list" and "no Premium" have no server code in the contract: the production adapter never
  produces them (a refused link is "error"). The sheets and flows exist and are tested against the fake.
- Reminder scheduling and the battery-settings row (the preference is kept on the phone; nothing is scheduled).
- The player does not read `keepOrder` yet (the preference is kept and shown).
- Server-side Health-Connect-only erasure: the `hcdisc` copy claims only what is done (reading stops, the permissions are
  closed, kept data ages out at 30 days).

- **REST client (track 6, `src/net/apiClient.ts`)**: no `put()` and no per-request headers, so H-02 (If-Match) and the
  Idempotency-Key calls (H-07, H-11, H-25) cannot be sent. `restHttpPort` refuses them with `CLIENT_UNSUPPORTED`
  instead of sending them without the header. In production the next-set edit, the end-of-set answers, the learned
  reset and the consent withdrawal fail until then.
- **Token module (track 1)**: `src/app/theme/pebble.ts` holds the contract's values so the screens can be built; the
  design-system lint (`kokonada/no-color-literals`, the CI gate `scripts/lint/designSystemLint.mjs`) allows literal
  values only in token files under `src/design/`. That file carries 185 lint errors (all its own definitions; every
  screen reads from it and has none). It goes away when track 1's generated module lands: re-point the imports of
  `src/app/theme/pebble.ts` and delete it.
- **Device id for H-25 (track 6)**: the app has no device id the server knows; `productionServices` passes `''`.
- **Account routes (track 6, http.md H-30..H-48)**: `src/state/v3/accountPort.ts` is the narrow port (TODO names H-30..H-48); `src/app/accountPort.ts` implements Google over `src/auth/` and answers `NOT_BUILT` for every email, step-up, deletion and export route, so on the tester build deletion and export say they failed. `verify` carries `{email, code, password, purpose, installation}` (BE-494): the port's `verify(email, code, password)` takes the password from the in-memory holder `signupSecret.ts`, which is cleared on success, on back and on unmount (tested). If `src/auth/wire.ts` `VerifyBody` lacks `password`, the coordinator reconciles it at integration.
- **Services without a session**: `productionServices` returns null until there is a token, but sign-in happens before one; `src/app/accountServices.ts` builds the account part (account, device, app lock, outbox, flag) without a session and the mount site must merge the two.
- **Exchange sends**: `googleAccountPort` calls `exchangeGoogle(idToken)` with no `ageAttestation`, `ageConsent` or `terms`; a server that requires them answers `attestationRequired` / `termsOutdated`, which the sign-in screen shows. Wiring those sends is for integration.
- **Sign-in (track 6)**: without a session `PebbleApp` falls back to the v2 flow, which owns sign-in.

## Contract gaps found

- H-07 requires `fit`, so "ואיך עכשיו?" cannot be saved in a set that asked nothing (no-learn, or not drawn).
- `STEER_LIMIT` has no copy; the press does nothing visible.
- The learned rows' sentence grammar from `copyKey` is not approved; rows read `learned.row.unknown` with counts.

- Account contract gaps (lane B): no route for the held health data a withdrawal from a new phone keeps (`deleteHeldHealthData?`, the vault notice stays empty until one exists) nor for sentence reports (`reportSentence?`, the sheet says it cannot send yet); the native outbox (N-02) has no cancel, so "ביטול המחיקה" is not offered in production; no terms-acceptance route (`termsAccept` closes the sheet locally); no trigger for `applock` / `expired` (no app-lock toggle state yet); no support or deletion-page address (bracketed placeholders remain).
- Not built from the prototype: the `teenhi` sheet after age 16-17; the "unsent from the previous account" note; the mail-app button on the code step; the Europe-phase rows, the Spotify / Garmin legal clauses and the minor-specific export wording; the Google official brand button (CMP-099, v2 theme) must replace the primary "המשך עם Google" at the cutover.
- Clipboard, save-to-photos and file sharing have no library in this build: the device port answers `unsupported` and the sheets say so.

## Legal copy (owner (c))

- `consent.s.keep.body` is the prototype's text, which still says 90 days where DEC-212 / OPEN-11 say 30.
- `consent.s.who.body` is the prototype's placeholder for the data controller (open).
- The device layer's Hebrew changed from the prototype wherever it named HRV, sleep or 90 days (DEC-212: heart rate and resting
  heart rate, 30 days): `connect.hc.*`, `os.data`, `hcentry.*`, `bodyScr.empty`, `connect.why.body`. The `hcd.body` (disconnect
  Health Connect) claims only what is done, since no server route erases Health Connect data alone. English for all of it is
  `drafted`, awaiting (c).
- Lane B's privacy-policy, terms and consent-record sections are the prototype's text verbatim; the vault's retention table too (heart-rate rows 30 / 90 days as in the prototype). 32 Hebrew strings in `strings.account.ts` still carry a bracketed placeholder (data controller, retention periods, support address, version and dates): `age.controller`, `doc.s.*.body`, `doc.date`, `doc.versionDate`, `support.address`, `support.reply`, `about.controller.sub` among them. A bracketed address is never handed to the mail app.
- OPEN-26 English, marked `open`: `ai.notice`, `ai.bodyNotice`, `offer.softer`, `offer.livelier`, plus
  `consent.s.who.body`.

## English not final

557 strings; 5 `open` (above), 0 `pending`, 97 `drafted` (the prototype has no English for them; the device layer's families `connect.*`, `spotify.*`, `bodyScr.*`, `rcpt.*`, `music.*`, `notif.*`, `hcentry.*` and the rest of this round are listed by `englishNotFinal()`), the first 35 being: `common.cannotRestore`,
845 strings (319 + 526 in `strings.account.ts`); 5 `open` (above), 0 `pending`, 110 `drafted` (the 75 marked `enStatus: D` in `strings.account.ts` are lane B's; `englishNotFinal()` lists them) (the prototype has no English for them): `common.cannotRestore`,
`session.planPill`, `session.matchBody`, `toast.playingLast`, `plan.minutes`, `gen.fail.*` (7), `gen.playLast`,
`play.skipToast`, `trail.offer_unanswered`, `end.again.dir`, `end.again.next`, `archive.empty.title`,
`archive.error.title`, `archive.error.sub`, `moment.fitQ`, `mdel.failed`, `mdel.failedSub`, `mdel.busy`,
`consent.saving`, `consent.offline`, `learned.keepMinor`, `learned.fromMoments`, `learned.fromAnswers`,
`learned.row.unknown`, `banner.entryOffline`, `banner.serverDownPlaying`, `banner.serverDownSession`, `saving.wait`.
`t.ts` `englishNotFinal()` lists them at runtime.

## Not built yet inside the built screens

- Motion: the Field, the pebble's breath and glide, sheet and screen transitions (A-02's 200 ms reduced-motion
  crossfade is a token, not drawn yet).
- The remaining-time line ("נשארו N דק׳") and album art on the playing screen.
- "סט חדש מהרגע הזה" in the moment sheet; the receipt's dashed continuation and its tempo and energy ranges; the
  prototype's Garmin rows and sheets, HRV and the 90-day history (dropped by DEC-211 and DEC-212); the `genres` sheet and
  the persistent-styles and variety rows (no plan field); the `aireport` and `nomail` sheets and "ask to join" (they need
  a support address); the privacy-policy link and `doc` screen on `hcentry`; the `consentV1` gate on the screen-off switch.
- Onboarding's "seen" is kept in memory only (the app shows onboarding on every launch).
- Day theme follows the system setting; both faces use the same layout.

## Maestro (written, not run)

`e2e/maestro/v3/`: `tester_path.yaml` and the portable parts of `fixB_t1`, `fixC_click19C`, `fixD_fixD`
(`fixC_fixC` is legal texts and account states — the screens are not built). Each file names the prototype
assertions it ports and those it cannot (state hooks, forced server failures, a strap, the notification shade).

## Evidence

No emulator capture this round: the v3 app is off and its server is not deployed. The closing device evidence comes
when the flag can be turned on against the v3 server.
