B1 PK round 1, wave 1, G1: the compliance constraint briefs for P1, P12, P11 and P10 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 (path-only re-issue)

Covering note (outside the markers)

Input. The page worktree is `.claude/worktrees/v2-b1` (branch `design/v2-b1`) at Y = `ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3`, which I read from `.git/refs/heads/design/v2-b1`. Every repo path below and in the artefacts is relative to the repository root, at Y in that worktree. Private sources are written as `Kokonada-private/design-v2/<file>`.

Changes since my 11-24 draft, which was summarised against 306b746:
1. X4 (font licences) is closed at Y. `mobile/KokonadaHealth/assets/fonts/OFL-Heebo.txt` and `OFL-Bellefair.txt` exist, and `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts:484-581` maps each font file to its own family's licence and checks CMP-122 coverage (`:544-572`). One new item is open: the Bellefair gershayim gap (`mobile/KokonadaHealth/assets/fonts/README.md:68-70`) needs my ruling on CMP-122 for the voice face. I give it under P11 and P10.
2. P11 row 10 (the Google picture) is half closed. #310 stopped storing it (`backend/app/controllers/authController.js:22,67`). Two things are new:
   - The Google ID token still carries the picture claim, because the default sign-in config requests the `profile` scope (`mobile/KokonadaHealth/src/auth/auth.ts:85`). The first layer must separate what Google sends from what Kokonada keeps.
   - The stored values still need ruling 44's class (b) purge.
3. X1 (the lab guard) changes shape. The architect's X1-B puts page lab code under `mobile/KokonadaHealth/src/design/lab/pages/<P>/`, which `mobile/KokonadaHealth/scripts/lab/importGraph.mjs:95` and `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs:54,76` already cover. I accept B, with two conditions: a static "no `lab/` under `mobile/KokonadaHealth/src/pages`" test, and the OPS-506 boundary guard.
4. The 11-25 rulings 21–63 add a terms-of-use checkbox to P11 (rulings 30, 31, 33). The 11-24 charter still says "cannot be drawn: a terms link". That line is superseded, and P11 gains a reserved slot.
5. Ruling 38 changes the AI line. P10's binding to `AI_DISCLOSURE_SHORT` (`mobile/KokonadaHealth/src/legal/legalCopy.ts:15`) becomes a held-copy slot.
6. DEC-186 (`docs/design-v2/DECISIONS.md:193`) moved the policy to kokonada.com/privacy/. Both address spellings at Y are still the superseded GitHub Pages address (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15`; `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`).
7. The legacy Google Sign-In finding is verified, not UNVERIFIED as on 11-24. google-signin 16.1.2 (`mobile/KokonadaHealth/package.json:16`) uses the legacy `GoogleSignInClient` API.
8. CMP-141's Apple clause is now confirmed as 2.5.19 against the live page (registry drift).
9. Nothing in the hero-lab move to `.claude/worktrees/v2-hero-lab` (at 13635c2) bears on compliance.

Forks I take a position on:
- P1-L: B, or C. A is a HALT if chosen.
- P1-N: cause-neutral copy unless the cause is known.
- P1-I: the HALT list carries CMP-026 and CMP-081 under P1 and P11 until P1-I is ruled.
- The age-attestation storage split between the charter (P1-J A: memory, then the session record) and the spec (the device AgePort at pass) is regulatory's question. My constraint holds under either option.
- The P10 consent placeholder: no tappable choice shapes.

What I could not verify:
- the six shipped PNGs against Google's current archive (WebFetch cannot hash a zip);
- whether Google's pre-approved files come in Hebrew;
- whether any shipped play-services-auth version has already removed the legacy GSI API (the migration guide gives no date; the Play Games page says "no longer supported" since September 2026);
- whether OAuth brand verification applies to an app with basic scopes only;
- Hebrew coverage in Google Sans;
- the Garmin agreement FRM-0952 (repo copy only, not public);
- the Health Connect "Promote" page and the YouTube and Garmin branding pages (not re-fetched; I rely on them only where marked);
- trademark registers (not searched; no name goes to an outside service without the owner's ask);
- the Apple HIG for Sign in with Apple and App Icons (iOS is frozen).

The google-signin finding comes from the installed package's Android sources under the main checkout's node_modules. That is not a tracked worktree file, so the artefacts state it without a path. G9 re-reads the lane's node_modules.

Sources re-fetched on 2026-11-26:
- Spotify Developer Terms, V.12 and IV.3 (https://developer.spotify.com/terms, "Version 10, effective as of 15 May, 2025");
- Spotify Developer Policy, II.1, II.4.2, II.5, III.8 and VI.2 (https://developer.spotify.com/policy);
- Spotify Design Guidelines (https://developer.spotify.com/documentation/design);
- Sign in with Google branding guidelines (https://developers.google.com/identity/branding-guidelines);
- Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy);
- OAuth verification requirements (https://support.google.com/cloud/answer/13464321);
- legacy GSI migration (https://developer.android.com/identity/sign-in/legacy-gsi-migration);
- the Play Games deprecation schedule (https://developer.android.com/games/pgs/deprecation);
- Play Health Content and Services (https://support.google.com/googleplay/android-developer/answer/16679511);
- Play Deceptive Behavior (https://support.google.com/googleplay/android-developer/answer/9888077);
- Play target audience (https://support.google.com/googleplay/android-developer/answer/9867159);
- Play Data safety (https://support.google.com/googleplay/android-developer/answer/10787469);
- Android splash screen (https://developer.android.com/develop/ui/views/launch/splash-screen);
- adaptive icons (https://developer.android.com/develop/ui/views/launch/icon_design_adaptive);
- Android 16 behaviour changes (https://developer.android.com/about/versions/16/behavior-changes-16);
- 16 KB page sizes (https://developer.android.com/guide/practices/page-sizes);
- YouTube API Developer Policies, III.A.1 and III.A.2 (https://developers.google.com/youtube/terms/developer-policies);
- App Review Guidelines 4.8, 2.3.1(a), 2.5.19, 5.1.1(v) and 1.4.1 (https://developer.apple.com/app-store/review/guidelines/);
- SIL OFL 1.1 (https://openfontlicense.org/open-font-license-official-text/);
- the react-native-bootsplash README (https://github.com/zoontek/react-native-bootsplash).

=== BEGIN P1 brief-compliance ===
# P1 · Shell and system states, plus the pre-sign-in age route: compliance constraint brief (G1)

Input SHA: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. Paths are relative to the repository root at that SHA. Sources were re-fetched on 2026-11-26 (see the covering note). The charter is `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md` §1 and the spec is `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`, P1 and P1·AGE.

## 1. External surfaces

| Surface | Detail at Y |
|---|---|
| Endpoints, through ports only | GET /api/auth/me, POST /api/auth/refresh, GET /api/integrations/status; the `connection_error` socket event. No provider is called from P1. |
| Deep link | `kokonada://integrations` on the exported MainActivity (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:62-84`) |
| Injected strip | the F10 NowPlayingStrip (B2). It shows Spotify cover art and metadata while Spotify plays. In the B1 lab it is FakeStrip. |
| Age route `age` / `ageBlocked` | the pre-sign-in screen (owner rulings Q1–Q5, `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` items 1–5). It holds the privacy-policy link and a ⟦privacy contact⟧ link. |
| OS permissions | none requested by P1. The manifest declares no POST_NOTIFICATIONS (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:4-33`). |
| Marks | none drawn by P1 itself. Provider names appear only as deep-link values. |
| Stored or streamed | nothing provider-sourced is stored by P1. The avatar is a monogram, never a remote photo. |

## 2. MUST

- **M1 · CMP-010.** No Spotify content plays without cover art and metadata on screen. Source: Spotify Developer Policy II.5, "there shall be no playback of Spotify Content without showing relevant cover art and metadata in your SDA". The strip must therefore appear on every main-group screen while Spotify plays: P1-L option B (tabs, plus the pushed and modal group `screenLayout`), or option C (pause on leaving the tabs).
  - P1-L option A leaves P9, P6, P14, P5 and P4 without a cover while Spotify plays. That is a BAN RISK. If A is chosen it is a HALT on P1.
  - Pin: the composition-root test (charter P1-L) that every main-group route without `showsNowPlaying` mounts the strip while a track plays.
- **M2 · CMP-002 and CMP-008, on the strip P1 hosts.** The injected strip carries Spotify attribution with the logo. Source: Spotify Design Guidelines, "you must always attribute content from Spotify with the logo". Its cover art and metadata are accompanied by a link back to the item. Source: Policy II.4.2, metadata and cover art "must be accompanied by a link back to the applicable album, content or playlist on the Spotify Service"; DEC-193.
  - A tap that only pushes P3 is not a link back.
  - This binds the B2 component at G8-6 and binds P1 at the cutover, because P1 renders the strip on every main route.
- **M3 · CMP-037.** The lab's FakeStrip and every lab fixture use made-up titles, artists and art, labelled as lab content. They carry no Spotify, YouTube or Garmin mark and no real metadata.
- **M4 · CMP-110.** Every boot route applies the system-bar and cutout insets. The age route's privacy link, its ⟦privacy contact⟧ link, Continue and Close are never under a system bar at any font scale or scroll position. Source: Android 16 behaviour changes, "For apps targeting Android 16 (API level 36), R.attr#windowOptOutEdgeToEdgeEnforcement is deprecated and disabled, and your app can't opt-out of going edge-to-edge." The target is 36 (charter header).
- **M5 · CMP-111.** No code depends on `onBackPressed` or on intercepting KEYCODE_BACK. Back on a root, including `age` and `ageBlocked`, exits the app. Back on a modal or disclosure means "no". Source: Android 16, "onBackPressed is not called and KeyEvent.KEYCODE_BACK is not dispatched anymore", with predictive back-to-home on by default.
  - RN 0.86 (`mobile/KokonadaHealth/package.json:22`) with react-native-screens 4.25.x on target 36 is UNVERIFIED.
  - Proof: the G11e API 36 back logs (push and pop, modal dismiss, root exit) on the lab RootStack scene, then keyevent 4 on the real activity at the cutover.
- **M6 · CMP-112.** Every route has a large-screen layout at sw600dp or more. Source: Android 16, "orientation, resizability, and aspect ratio restrictions no longer apply on displays with smallest width >= 600dp". The temporary opt-out "won't apply when targeting API level 37". Do not rely on `PROPERTY_COMPAT_ALLOW_RESTRICTED_RESIZABILITY`. Proof: an AVD at 600 dp or more (P1-14, A10).
- **M7 · CMP-079 and CMP-115.** P1 and the age route request no OS permission and declare no POST_NOTIFICATIONS. No push token is sent.
- **M8 · CMP-133.** System copy never blames or disparages a provider, and never implies a tie to one. Source: Policy II.1, do not "imply or suggest any endorsement, tie-in, co-branding or promotion by Spotify".
  - `shell.link.notConnected` stays provider-neutral.
  - If a provider name ever enters a notice, it is bidi-isolated in its official Latin form (CMP-130).
- **M9 · CMP-098.** No copy states a capability or a state the app cannot know.
  - The "offline" title is true only when the device reports no network. A transport error with an unknown cause takes the cause-neutral line (charter P1-N A).
  - `shell.unreachable.*` (a refusal or a 429) is true as written.
  - `docs/SCREENS.md:44` ("cached content; the music never stops") is false and must not be carried into any v2 copy.
- **M10 · CMP-141, plus Play Deceptive Behavior and Apple 2.5.19.**
  - Page lab code lives only under `mobile/KokonadaHealth/src/design/lab/pages/P1/`, which `mobile/KokonadaHealth/scripts/lab/importGraph.mjs:95` (`isLabPath`) and `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs:54,76` already cover.
  - A static test fails on any `lab/` directory under `mobile/KokonadaHealth/src/pages/`.
  - Before the cutover, no release bundle built from `mobile/KokonadaHealth/index.js` contains any `mobile/KokonadaHealth/src/pages/**` module (OPS-506, proven on a planted import).
  - Source, Play: "don't include any hidden, dormant, or undocumented features within your app". Source, Apple 2.5.19: "Don't include any hidden, dormant, or undocumented features in your app".
- **M11 · CMP-027 and CMP-094, on the age route.** The route is the gate that blocks the whole app, and so the Spotify Platform, for anyone the age answer marks as under the minimum. Source: Policy III.8, "Do not build products and services which are targeted to children. If you have actual or suspected knowledge that specific people using your SDA or online service are children, you must block the use of the Spotify Platform for those people." The route's look carries no child-appeal styling (Play target audience: listings may be rejected when "youthful animation and young characters" suggest children).
- **M12 · CMP-026 and CMP-081, on the age route.** If P1 owns the age route (fork P1-I), the hosted privacy-policy link shows on it before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA"; Play Health Content and Services, "a privacy policy link or text within the app itself".
  - The link opens through `openURL` only.
  - It never pre-fills or appends anything.
- **M13 · Data minimisation on the age route.** The ⟦privacy contact⟧ link is a bare `mailto:` (or https) with no query, subject or body. Nothing entered, no month or year, and no device or account identifier goes into it. The entered values never reach a log, the clipboard or autofill.
  - Source: Google API Services User Data Policy, "Don't request access to information that you don't need"; CMP-089's consistency rule.
  - An under-16 answer makes 0 requests and 0 writes (QA-173).
- **M14 · CMP-089, the Data safety form.**
  - The month and year never leave the device. Play defines "Collect" as "transmitting data from your app off a user's device", and data "only processed locally on the user's device and not sent off device does not need to be disclosed".
  - The account copy of the attestation (ruling 2; charter P11-E, LG-B1-1) is collected data. The Data safety answers must list it, in the category that regulatory and the owner choose, before any Play upload, under owner (c).
- **M15 · CMP-102.** No OAuth runs in a WebView. P1 opens no auth surface itself.

## 3. MUST NOT

- **N1.** P1 must not show the strip's real content before B2's G8-6 passes the strip at G5 and G12. In B1, only FakeStrip (M3).
- **N2.** No route may tint from an inferred state (ADR-0013). No chrome may use a provider colour (CMP-029, CMP-129).
- **N3.** No log line may carry a token, an id, an email, a health value or an age input (T1). The deep-link parser drops any link that carries `code`, `token`, `access_token` or `state` (T2). Security owns both; listed here because they bind P1's surfaces.
- **N4.** No build carrying P1 may go to any Play track while CMP-093 is open (`docs/design-v2/registry/INDEX.md:23`, item 18). No release build may reach anyone but the owner while any HALT in §8 is open (`docs/design-v2/registry/INDEX.md:23`; DEC-192 ruling 6).
- **N5.** The age route must not show a threshold, a hint of one, a default, "yet", "account", a retry, or the AI line.
- **N6.** `shell.notice.accountDeleted` must not show before a 2xx DELETE. It must not claim more than the deletion completed (REG-217 is regulatory's).

## 4. Open questions

- **OQ-1 (P1-I, orchestrator).** Which page owns `age` and `ageBlocked`? The HALT list carries CMP-026 and CMP-081 under both P1 and P11 until this is ruled. The ruling removes the duplicate.
- **OQ-2 (P1-L, orchestrator, on this brief).** B (recommended) or C. A is a HALT (M1).
- **OQ-3 (P1-N).** Does the "offline" title use a network fact (NetInfo, J7), or the cause-neutral line? M9 binds either way. I hold it at P2, never blocking.
- **OQ-4 (regulatory and the owner).** Where the attestation lives between the age step and sign-in: the charter's P1-J A (memory, then the session record) or the spec's AgePort write at pass. M13 and M14 hold under either.
- **OQ-5 (T9).** Rulings Q1–Q6 and 21–63, and the M1 rulings (DEC-050, 065 and 075 are OPEN; DEC-066 for P10 is not ruled: `docs/design-v2/DECISIONS.md:83,98,99,108`), are not recorded as DEC entries at Y. Any batch PR that presumes them fires T9, owner (c).

## 5. Locked strings, bound read-only

| Key or constant | Value | Lock |
|---|---|---|
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21` |
| `PRIVACY_POLICY_OPEN_FAILED` | `:25` | — |
| `PRIVACY_POLICY_URL` | bound, but NEEDS CHANGE before any build reaches anyone else: `:15` spells the superseded DEC-116 address, and DEC-186 (`docs/design-v2/DECISIONS.md:193`) moves it to kokonada.com/privacy/. It changes together with `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`, on the held branch, under J18 and (c). | — |
| `shell.nav.you` | "Your profile" | avatar label |

Provider names, when used, keep their official Latin form and bidi isolation: "Spotify", "YouTube", "Garmin Connect", "Health Connect", "Google" (CMP-130).

## 6. Reserved slots

- `shell.notice.accountDeleted`: heldCopy, non-collapsible.
- On the age route: `age.title`, `age.notice`, `age.blocked.title`, `age.blocked.body`, `age.blocked.mistake`, and the ⟦privacy contact⟧ constant (none exists at Y; `mobile/KokonadaHealth/src/legal/legalLinks.ts:13-30`). All are heldCopy.
- The strip slot: a ReservedSlot tagged "RESERVED · not final" in the lab. It renders empty in app builds.
- Under ruling 14 and O1, a page enters navigation only with the final approved text in every regulated slot. In app builds, a reservedPlace renders nothing.

## 7. Surface verdicts

| Surface | Verdict |
|---|---|
| Manifest and permissions | COMPLIANT (M7) |
| Deep-link filter | COMPLIANT for compliance; T2 is security's |
| Edge-to-edge | NEEDS CHANGE until the G11e captures prove M4: P1-01 on API 36, and A5/A9 with the IME |
| Back on API 36 | NEEDS CHANGE until the G11e logs exist (M5; UNVERIFIED) |
| Large screen | NEEDS CHANGE until P1-14 and A10 exist (M6) |
| Strip | NEEDS CHANGE: P1-L must be B or C (M1). A is a HALT. M2 is carried to B2 G8-6. |
| Copy | COMPLIANT for the N keys, except the "offline" title (M9, P2) |
| Lab placement | COMPLIANT under X1-B, with the M10 static test and OPS-506 |
| Age route | COMPLIANT in design (M11–M14). The HALTs in §8 are open on its privacy link. |
| Data safety | NEEDS CHANGE at the first Play upload (M14) |

## 8. HALTs for `docs/design-v2/pages/b1/gates.json`, under P1

They bind at the cutover: the cutover PR's G1 refresh and G12F, before anyone but the owner receives a build.

- **CMP-008** (`docs/design-v2/registry/INDEX.md:13,110`). Listed on P1 because P1-L mounts the F10 strip on every main route.
  - It closes with MB-201's device proof on v1, which compliance re-issues.
  - The v2 strip's own link-back is cleared at B2 G8-6 and G12.
- **CMP-026** (`docs/design-v2/registry/INDEX.md:128`). Listed only while P1-I leaves the age route on P1.
  - It closes when the policy is hosted at the address both spellings name (DEC-186, DAN-015, the owner's (c) on the exact text, DEC-156's gate).
  - Proof: a G11e capture of A0 with the link opening.
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Listed and closed as CMP-026. The Play Console field half closes at the first Play upload.

No new HALT is opened on P1 at Y.

## 9. Carried to G5 and G12 on P1

- the DT-10 nav and person glyph sources, cleared at G5 before the NavItem, Icon and Avatar G8;
- M1's composition test;
- the M4–M6 captures;
- the FakeStrip fixture review (M3);
- the Garmin notice: N/A, because no Garmin data shows on P1 (the ruling 60 tile is P6's).

VERDICT P1: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. This is not a HALT. It lifts at G5 when the charter and spec absorb M1, M9, M10 and the §7 NEEDS CHANGE items.
=== END P1 brief-compliance ===

=== BEGIN P12 brief-compliance ===
# P12 · Splash, mark and icon: compliance constraint brief (G1)

Input SHA: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. Paths are relative to the repository root at that SHA. Sources were re-fetched on 2026-11-26. The charter is §2 of `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md` and the spec is P12 in `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`.

## 1. External surfaces

| Surface | At Y |
|---|---|
| Splash logo | `mobile/KokonadaHealth/android/app/src/main/res/values/styles.xml:9` points `bootSplashLogo` at `@drawable/bootsplash_logo`. No XML drawable exists, so the density PNGs serve it. |
| Splash ground | `mobile/KokonadaHealth/android/app/src/main/res/values/colors.xml:2` is `#060b11` |
| Adaptive icon foreground | `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml:4` and `ic_launcher_round.xml:4` use the `@mipmap/ic_launcher_foreground` PNG |
| Themed monochrome | `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml:5-7`: two concentric rings and a dot |
| Launcher label | `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:2`, "KokonadaHealth" (DEC-075 is OPEN at `docs/design-v2/DECISIONS.md:108`) |
| Generator | react-native-bootsplash ^7.3.2 (`mobile/KokonadaHealth/package.json:24`) |
| Name and mark | "Kokonada" plus the interim lens-and-bead mark |
| Later surfaces | the OAuth consent screen's app logo, when uploaded; the 512 px store icon (P13) |

## 2. MUST

- **M1 · CMP-116.** The splash icon is a VectorDrawable. Source: "The app icon must be a vector drawable. It can be static or animated. Although animations can have an unlimited duration, we recommend not exceeding 1,000 milliseconds." Sizing source: "App icon without an icon background: this must be 288×288 dp and fit within a circle 192 dp in diameter." (Android splash screen page, re-fetched.)
  - Author `bootsplash_logo` as a vector from `markGeometry.ts`: a 288 dp viewport with the 128 dp mark centred. Dark goes in `drawable/`, light in `drawable-notnight/`, or one vector with per-qualifier `@color` fills.
  - Delete the five `mobile/KokonadaHealth/android/app/src/main/res/drawable-<dpi>/bootsplash_logo.png` files (J14 evidence), because a density-qualified PNG outranks an unqualified vector.
  - Use no icon background and no branding image ("the design guidelines recommend against using a branding image").
  - The window background is one opaque colour per face ("Set a single window background color with no transparency").
- **M2 · CMP-116, no second splash.** No JS splash (P12-B). The hide comes at the first routed frame. The budget is measured at the hide call (DEC-090).
- **M3 · Adaptive icons.** All layers are 108×108 dp. The logo is "at least 48x48 dp. It must not exceed 66x66 dp". "Vectors are preferred" for both layers. The monochrome layer is one layer. The spec's 60 dp lens inside the 66 dp safe zone complies.
- **M4 · CMP-029 and CMP-129.**
  - The mark, the splash, the icons and the BrandMark use no Spotify Green and no YouTube red.
  - They use no circle-with-waves, arcs or rings, no play-button triangle, and nothing that resembles Garmin's tag logo.
  - The name never starts with "Spot". Source: Policy VI.2, the name "should not begin with "Spot" or be confusing in sound or spelling to Spotify".
  - The v1 concentric-ring monochrome (`mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml:5-7`) is replaced by the lens silhouette with the bead knocked out.
  - The colours are token colours only: dark `field.restGlow` #6E8A9F and `text.primary`; light `plate.rim.base` #516676 and `bead.setting`. These comply.
  - The Play basis is the Deceptive Behavior rule against "falsely claim to be the official app of an established entity" and "Apps must not attempt to mimic functionality or warnings from the operating system or other apps".
- **M5 · Not a badge.** The bead never reads as a launcher notification dot or a store badge (CMP-097 for P13).
  - The lower-right placement is accepted.
  - Proof: P12-08, a notification posted on API 34, where the launcher dot and the bead read as two different things.
- **M6 · CMP-039.** The name, the icon text and the listing title contain no "YouTube" and no variant of it. Today the icon carries no text.
- **M7 · Bootsplash licence.** Resources are hand-authored. Never run the generator's `--brand`, `--brand-width` or `--dark-*` options without a purchased key. Source, README: "In order to use the --brand, --brand-width and --dark-* options, you must specify a --license-key". Never patch the key check. The library itself is MIT.
- **M8 · 16 KB.** Every build bound for Play supports 16 KB pages. Source: "all apps targeting Android 15 (API level 35) and higher must support 16 KB memory page sizes on 64-bit devices on Google Play. Starting February 1, 2027, if your app updates don't support 16 KB memory page sizes, you won't be able to release these updates."
  - The first Play upload is a new app, so it must comply at upload.
  - Proof: `zipalign -c -P 16 -v 4`, ELF LOAD alignment of at least 2**14 for each `.so`, a launch on a 16 KB AVD at API 35 or above (P12-09), and G12F's static check.
- **M9 · CMP-120, CMP-117 and CMP-122.**
  - No FF-EULA font is in the app or the tree. At Y, `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts:604` guards the names.
  - Any font that reaches a release APK ships with its family's OFL and copyright line, viewable by the user (P14). Source: OFL 1.1 condition 2, "provided that each copy contains the above copyright notice and this license… as long as those fields can be easily viewed by the user".
  - P12 itself draws no text.
- **M10 · The resource PR** lands under LA's claim as its own PR on main (J6, J9). The compliance-auditor reviews it.

## 3. MUST NOT

- **N1.** No build carrying P12's resources goes to any Play track before CMP-137 is ruled (NEEDS OWNER) and the cutover has happened. CMP-093 also blocks every Play upload until an organisation account exists (`docs/design-v2/registry/INDEX.md:23`, item 18). The owner states that no Play developer account exists yet (ruling 29).
- **N2.** No trademark-register search is run and the name goes to no outside service, unless the owner asks. A desk search goes to regulatory, then an owner DEC before the cutover.
- **N3.** The mark is never mirrored, animated past the system fade, recoloured by state, or tinted by an inferred state.
- **N4.** The launcher label does not change before the cutover. It is J18 and (c), with DEC-075 recorded first.

## 4. Open questions

- **OQ-1.** CMP-137 desk search and owner DEC (M4).
- **OQ-2.** When the final plate-derived mark lands (P12-D'), it returns to compliance G5 against M4 and M5.
- **OQ-3.** Whether brand verification is required for an app with basic scopes only is UNVERIFIED. If the mark is uploaded as the OAuth consent-screen logo, that logo, the app name and the in-app identity must match.
- **OQ-4.** iOS is frozen. The HIG launch screen and App Icons were not fetched (TASKS row with P12-G).

## 5. Locked strings

- `brand.mark.a11y` = "Kokonada".
- `brand.wordmark` = "Kokonada", Latin in every locale, bidi-isolated.
- The launcher label stays "KokonadaHealth" (`mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:2`) until the cutover's (c).

## 6. Reserved slots

None on screen. The launcher label is a cutover slot under J18.

## 7. Surface verdicts

| Surface | Verdict |
|---|---|
| Splash logo | NEEDS CHANGE (M1): it is a PNG today |
| Splash ground | NEEDS CHANGE, design only: `#060b11` to the token grounds per qualifier. It is not a compliance rule. |
| Adaptive foreground | COMPLIANT as a PNG. The vector is preferred (M3). |
| Themed monochrome | NEEDS CHANGE (M4): rings to the lens silhouette |
| Interim mark geometry and colours | COMPLIANT with M4 and M5 conditions; P12-08 proves M5 |
| Bootsplash use | COMPLIANT (M7) |
| 16 KB | NEEDS CHANGE until the P12-09 and G12F evidence exists (M8) |
| Name clearance | OPEN, NEEDS OWNER (CMP-137) |

## 8. HALTs for `docs/design-v2/pages/b1/gates.json`, under P12

**CMP-120** (`docs/design-v2/registry/INDEX.md:222`). The fix is on main: the files were removed under UI-013, and the guard is `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts`. I do not re-issue it at Y because I hold neither of the two pieces of evidence DEC-101 needs:
1. a CI run of the mobile suite green on main at a named SHA, including `fontLicence.test.ts`;
2. the file listing of a release APK built at that SHA, showing no `GeneralSans*` and no `fonts/` entry.

When the session hands me both, I re-issue the status line. Until then it is listed. CMP-121 keeps the history question separate: no rewrite while the repo is private.

No other HALT is on P12.

## 9. Carried to G5 and G12

- the vector resource XML and its colour pins against the tokens;
- P12-01 and P12-02 (sampled ground and mark colours, 128 ± 1 dp, from the real variant);
- P12-03 to P12-05, P12-08 and P12-09;
- the Garmin notice: N/A.

VERDICT P12: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. This is not a HALT. It lifts at G5 when M1, M4 and M8 are carried into the resource plan and captures.
=== END P12 brief-compliance ===

=== BEGIN P11 brief-compliance ===
# P11 · Sign-in (and, per fork P1-I, the age route): compliance constraint brief (G1)

Input SHA: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. Paths are relative to the repository root at that SHA. Sources were re-fetched on 2026-11-26. The charter is §3 and the spec is P11 in `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md` and `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`. The rulings are items 1–6, 22, 28 and 30–38 of `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`.

## 1. External surfaces

| Surface | Detail at Y |
|---|---|
| Google sign-in SDK | `@react-native-google-signin/google-signin` ^16.1.2 (`mobile/KokonadaHealth/package.json:16`), configured with only `webClientId` (`mobile/KokonadaHealth/src/auth/auth.ts:85`), so it uses the default openid, email and profile scopes. `hasPlayServices` and `signIn` are at `:97-98`. |
| Endpoints | POST /api/auth/google with `{idToken, platform, client}` (`mobile/KokonadaHealth/src/auth/auth.ts:112`); later, the optional age attestation (P11-E) and the terms version and time (ruling 33) |
| Stored server-side | name, email, Google subject. The picture is no longer stored (`backend/app/controllers/authController.js:22,67`). Earlier stored values still exist in `backend/app/models/User.js:18` and are exported at `backend/app/services/privacy/userDataExport.js:56` until ruling 44's class (b) purge. |
| Google button assets | six pre-approved PNGs (`mobile/KokonadaHealth/assets/brand/google/README.md:9-22`), hashed by `mobile/KokonadaHealth/src/auth/__tests__/googleBrandAssets.test.ts:38-43` |
| Brand | BrandMark and the wordmark |
| Fonts | Heebo and Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md`) |
| Legal links | the privacy link (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15-25`); a terms link, which is new under ruling 30 |
| Terms checkbox | new under ruling 31 |
| Apple | iOS-only slot (CMP-104) |
| OS permissions | none |
| Spotify and YouTube | not called. YouTube is sealed (`backend/app/config/youtubeSeal.js:3-9`). Spotify is dormant through version 1 (ruling 34). |

## 2. MUST

- **M1 · CMP-099.** The button is Google's pre-approved image, unmodified, for the current face.
  - Source: "Your website or app must follow these guidelines to complete the app verification process."
  - Source: "you must preserve the aspect ratio so that the Google logo is not stretched."
  - Source: "you can't change the size or color of the Google "G" logo." (Sign in with Google branding guidelines, re-fetched.)
  - Never tinted, dimmed, padded, cropped, overlaid, mirrored or re-exported.
  - The busy state leaves the image untouched and inert, with "Signing in…" as text. The guidelines say nothing about busy states, so an unchanged image is the only position that is safe. v1's ActivityIndicator (`mobile/KokonadaHealth/src/auth/GoogleSignInButton.tsx:2`) does not carry into v2.
- **M2 · CMP-100 and CMP-101.** The label is the drawn "Sign in with Google". Source: "Don't … use the term "Google" by itself in the button to represent the action". The button is "displayed at least as prominently as other third party sign-in options". On Android the Apple slot renders 0 nodes, so the Google button is the only third-party option.
- **M3 · The terms checkbox (rulings 30, 31 and 33) and the Google button.** An unticked checkbox must not change the Google image (M1).
  - Allowed: (a) the image is always shown, and a tap without a tick shows one neutral inline line and does not open Google (recommended); or (b) the image appears only after the tick.
  - Forbidden: a dimmed, greyed, overlaid or `opacity` < 1 image.
  - The checkbox is never pre-ticked. Its wording and the bundling question are regulatory's.
- **M4 · CMP-026.** The hosted privacy policy is linked on sign-in, and on the age route, before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA." The same address appears in the store listing.
- **M5 · CMP-081.** The link is in the app on P11. Source: Play Health Content and Services, "Your app must post a privacy policy link in the designated field within Play Console" and "a privacy policy link or text within the app itself". The in-app address, the Health Connect rationale address (`mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`), the Play Console field and the OAuth consent screen are one address.
  - At Y, both spellings name the superseded DEC-116 address. DEC-186 (`docs/design-v2/DECISIONS.md:193`) moved it to kokonada.com/privacy/.
  - Google's verification requirements: "The Privacy Policy should be hosted within the domain that hosts your homepage", it "must be linked from the OAuth consent screen", and the homepage link "should match the link you added on your OAuth consent screen configuration".
  - Change the address on the held branch, J18, (c), with `legalLinks.test.ts` keeping the two spellings equal.
- **M6 · Accurate first layer.** Source: Google API Services User Data Policy, "Be transparent about the data you access with clear and prominent privacy disclosures", and the disclosures must explain how the app accesses, uses, stores and shares Google user data. Since #310, Kokonada keeps the Google name, email address and account ID only.
  - The default `profile` scope means the ID token Kokonada's server receives still carries the picture claim (`mobile/KokonadaHealth/src/auth/auth.ts:85`), which the server reads and discards (`backend/app/controllers/authController.js:22`).
  - The first-layer text must not say the picture is kept. Whether it must name the picture as received and not kept is regulatory's to word. The designer's 11-24 PROPOSAL "…account ID and profile picture with Kokonada…" is no longer accurate as written.
  - Until ruling 44's purge runs, any stored values must be disclosed in the policy.
- **M7 · Least privilege.** Request no Google scope beyond openid, email and profile. Source: "Only request access to the permissions necessary to implement your application's features or services." No `scopes`, `offlineAccess` or `forceCodeForRefreshToken` is added to `configure`. The age step adds nothing to the Google request.
- **M8 · The Credential Manager decision (NEEDS CHANGE, not a HALT).** google-signin 16.1.2's Android module uses the legacy `GoogleSignInClient` / `GoogleSignIn` API, on play-services-auth 21.4.0 by default. No `googlePlayServicesAuthVersion` pin exists in `mobile/KokonadaHealth/android/` at Y.
  - Google's guide: "Google Sign-In for Android (as part of com.google.android.gms:play-services-auth) is deprecated and will be removed from the Google Play services Auth SDK in a future release." The Play Games schedule says "Since September 2026, the Google Sign-In for Android API is no longer supported."
  - Required before the cutover: a TASKS row and decision to migrate to Credential Manager with "Sign in with Google". The pre-approved button assets stay valid there ("Fully supports the standard button").
  - Required until then: an explicit play-services-auth version pin that is never bumped past a release that removes GSI, and Google sign-in on the release client as a G11P item.
- **M9 · CMP-102.** Google sign-in uses the native SDK (Credential Manager after migration). No WebView.
- **M10 · CMP-130.** Locked spellings: "Google", "Google Play services" in `signIn.error.playServices`, and "Sign in with Google". They stay in Latin in Hebrew and are bidi-isolated.
- **M11 · CMP-103, CMP-099 and DEC-051.** The English pre-approved image is used until F7. Source: "Localization of this text … is permitted and encouraged", not required. Google's localised pre-approved files and Hebrew in Google Sans are UNVERIFIED; that is option C at the cutover.
- **M12 · CMP-122, the voice face.** My ruling on the gap pinned at `mobile/KokonadaHealth/assets/fonts/README.md:68-70`. No voice-role string (`signIn.tagline`, in EN or HE) may contain U+05F4 (gershayim) or any code point missing from the shipped Bellefair cmap. Add a catalog guard that reads the voice-role keys against `fontLicence.test.ts`'s cmap reader, and plant a ״ to prove it fails. Heebo strings are not restricted.
- **M13 · CMP-117.** Before any build reaches anyone else, the P14 licences page shows each family's copyright line and OFL. The fonts are not linked into the APK at Y (`mobile/KokonadaHealth/assets/fonts/README.md:75-80`).
- **M14 · CMP-110.** The first layer, the links, the checkbox, the status line and the Google target are never under a system bar at any font scale or scroll position (Android 16 edge-to-edge, re-fetched).
- **M15 · CMP-089.** The account copy of the attestation (rulings 2 and P11-E) and the terms version and time (ruling 33) are new collected fields. They are T4 and owner (c), and they go into the Data safety answers before any Play upload.
- **M16 · CMP-104 and CMP-105, iOS later.** Wherever Google sign-in is offered on iOS, Sign in with Apple is offered as an equivalent. Source: App Review 4.8, "must also offer as an equivalent option another login service" limited to name and email, which "allows users to keep their email address private", with no ad tracking without consent. The Android slot stays code-only. The HIG was not fetched (iOS is frozen).

## 3. MUST NOT

- **N1.** No home-made Google button, no Google Sans text button, no G without the button boundary and text, no busy spinner over the image.
- **N2.** No email sign-in surface. POST /signup and /login are not consumed; see charter §6 item 14 for the security and regulatory finding.
- **N3.** No AI line or health claim on the age route. No provider name in any AI text (CMP-134).
- **N4.** No build reaches anyone but the owner while §8's HALTs are open. No Play upload while CMP-093 is open.
- **N5.** No terms text on screen before it exists and is hosted. The terms link is a reserved slot. The terms must carry CMP-048 (YouTube III.A.1) before YouTube is unsealed, and CMP-065 (the Garmin protections) before Garmin opens under ruling 42.

## 4. Open questions

- **OQ-1 (regulatory and the owner).** The checkbox wording, and whether it also records agreement to the privacy policy. When YouTube is unsealed, YouTube III.A.2 requires that "Each API Client must require users to agree to a privacy policy before users can access the API Client's features". While YouTube stays sealed (`backend/app/config/youtubeSeal.js:3-9`) this is dormant. The checkbox design must allow it.
- **OQ-2.** CMP-065: the Garmin agreement §5.3 terms protections (repo copy, not re-fetchable). If Garmin keys open before 12-19 (ruling 42), the hosted terms must carry them at the cutover.
- **OQ-3.** The truth of the tagline "Music tuned to how you feel." and of the AI line in the first layer, with Spotify dormant (ruling 34) and the music provider open (DAN-135). CMP-098 and Play Deceptive Behavior ("misrepresent their functionality, or claim impossible features") apply. This is truth-gated at M4.
- **OQ-4.** Whether OAuth brand verification applies to basic scopes is UNVERIFIED. The homepage and policy must sit on the verified domain regardless (M5).
- **OQ-5 (T9).** Rulings 1–6 and 21–63 are not recorded as DEC entries at Y.

## 5. Locked strings

| Key | Value | Lock |
|---|---|---|
| `signIn.google.a11y` | "Sign in with Google" | DEC-104, the drawn words |
| `brand.wordmark` | "Kokonada" | — |
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21` |
| `PRIVACY_POLICY_OPEN_FAILED` | — | `:25` |
| `PRIVACY_POLICY_URL` | bound, with the M5 change on the held branch | — |
| `signIn.error.playServices` | must keep "Google Play services" verbatim | — |
| `signIn.links.terms` | "Terms of use" | reserved |

## 6. Reserved slots

All are heldCopy unless marked:
- `signIn.tagline` (collapsible);
- `signIn.notice.firstLayer.who`, `.use` and `.choice` (required, never collapsible);
- `signIn.links.terms` (reserved link);
- the new terms checkbox label with its required state (heldCopy, required, never pre-ticked);
- ⟦controller⟧ (ruling 28) and ⟦privacy contact⟧ (ruling 22), bound constants on the held branch (J18, (c));
- if P1-I places the age route on P11: `age.title`, `age.notice` and `age.blocked.*`.

## 7. Surface verdicts

| Surface | Verdict |
|---|---|
| Google button assets | COMPLIANT on hashes (`mobile/KokonadaHealth/assets/brand/google/README.md:9-22`, the test at `:38-43`). The re-hash against Google's current archive is UNVERIFIED. |
| Busy and idle treatment | COMPLIANT (M1) |
| Checkbox interplay | NEEDS CHANGE: add the slot and M3 to the charter and spec |
| Privacy link | HALT open (§8), plus NEEDS CHANGE on the address (M5) |
| First layer | NEEDS CHANGE (M6) |
| Scopes | COMPLIANT (M7) |
| SDK | NEEDS CHANGE (M8), P1 severity, not a ban or rejection risk today |
| Fonts | COMPLIANT on licences at Y; NEEDS CHANGE for the voice guard (M12) and P14 (M13) |
| Apple slot | COMPLIANT for Android |
| Data safety | NEEDS CHANGE at the first upload (M15) |

## 8. HALTs for `docs/design-v2/pages/b1/gates.json`, under P11

They bind at the cutover's G1 refresh and G12F:
- **CMP-026** (`docs/design-v2/registry/INDEX.md:128`). It closes when the policy is hosted at the single address of M5 (DEC-186, DAN-015, the owner's (c) on the exact text, DEC-156's sweep gate, ruling 16's gates), and the link is captured opening on P11-01 and on the age route's A0.
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Its in-app half closes as CMP-026, with the address equal in `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`. Its Play Console half closes at the first Play upload.
- **CMP-099** (`docs/design-v2/registry/INDEX.md:201`). The fix is on main: v1 `mobile/KokonadaHealth/src/auth/SignInScreen.tsx:85` uses the pre-approved image. It closes on two pieces of evidence:
  - a G11e capture P11-01 in both faces, pixel-equal to the shipped asset (and P11-14 at font 2.0 and in RTL);
  - a fresh download of the archive whose SHA-256 is compared to `mobile/KokonadaHealth/assets/brand/google/README.md:9`.
  Compliance re-issues the status line.

These three are the HALTs DEC-097 tied to hosting (`docs/design-v2/registry/INDEX.md:23`) plus the branding HALT. No new HALT on P11 at Y.

## 9. Carried to G5 and G12

- the six-image manifest and hashes;
- the checkbox state matrix, with no dimmed image;
- the first-layer accuracy against `backend/app/controllers/authController.js` at the cutover head;
- the M12 guard output;
- P11-01, P11-03, P11-09, P11-10 and P11-14;
- the Garmin notice: N/A.

VERDICT P11: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. This is not a new HALT. The three listed HALTs are open, and BATCH MODE ruling 6 allows the lab-only batch to proceed with them. The BLOCK lifts at G5 when M3, M5, M6, M8 and M12 are absorbed.
=== END P11 brief-compliance ===

=== BEGIN P10 brief-compliance ===
# P10 · Onboarding: compliance constraint brief (G1)

Input SHA: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. Paths are relative to the repository root at that SHA. Sources were re-fetched on 2026-11-26. The charter is §4 and the spec is P10 in `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md` and `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`. P10 has no age stage (ruling Q1).

## 1. External surfaces

| Surface | Detail |
|---|---|
| Providers | none (charter §4) |
| Permissions | none: QA-156's AST guard (charter, Permissions) |
| Network | none: taps are page-local, never emitted or persisted |
| Copy | the AI line (bound today to `AI_DISCLOSURE_SHORT`, `mobile/KokonadaHealth/src/legal/legalCopy.ts:15`); the step lines (R); the rim words (R) |
| Consent | a lab-only reserved consent placeholder (DEC-066 for P10 is not ruled: `docs/design-v2/DECISIONS.md:99`) |
| Fonts | Bellefair for voice, Heebo for UI |
| Marks | none |

## 2. MUST

- **M1 · CMP-079.** No OS permission request, and no Health Connect, BLE or `NativeModules` entry point anywhere in P10's closure. The AST guard needs a planted file. P10 is never the target of Health Connect's onboarding or rationale intents (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:86-107` targets PermissionsRationaleActivity only).
- **M2 · CMP-086.** No step line, rim word, AI line or asset states a misleading or clinical health claim, or a capability the product lacks.
  - Source: Play Health Content and Services, "We don't allow apps with health and medical related functionalities that are misleading or potentially harmful", and "misleading health claims that contradict existing medical consensus".
  - Source: Play Deceptive Behavior, apps must not "misrepresent their functionality, or claim impossible features".
  - Step 3 ("Each time, Kokonada tunes the music to your points.") and every "music" claim are true only once a music provider is ruled and live at the cutover (DAN-135; Spotify dormant, ruling 34). They stay held until then.
- **M3 · CMP-134 and CMP-109.** The AI line names no provider and suggests no provider feeds or endorses the inference. Source: Spotify Policy II.1. Ruling 38 changes the line to one sentence that is true for everyone, so P10's AI line becomes a heldCopy slot, no longer a binding to `AI_DISCLOSURE_SHORT`. G5 re-clears it. Under ruling 14 and O1, P10 enters navigation only with the approved line.
- **M4 · CMP-037.** No real artists, tracks, covers or sound anywhere on P10, in the lab, or in its captures.
- **M5 · CMP-015.** No sound, earcon or audio layer. Haptics only, per the spec.
- **M6 · CMP-027 and CMP-094.** P10's style does not suggest the app is for children. Source: Play target audience, apps whose listing elements suggest child appeal "may" be rejected; "youthful animation and young characters" are named. The Abyss direction is accepted. This is re-checked at P13 for store art.
- **M7 · CMP-098, with ruling 58.** The lab's reserved consent placeholder has no tappable choice controls. The spec's "two equal blank 48 dp pills" must have no button role, no press handler and no focus, and must carry the "RESERVED · not final" tag. Ruling 58 says the lab consent screen shows only the proposed text, marked "not in force", "with no choice buttons". In app builds it renders nothing. Regulatory confirms the reading of ruling 58 for P10.
- **M8 · CMP-122, the voice face.** The same guard as P11 M12: no step line or rim word in the voice role, in EN or HE, contains U+05F4 or any code point missing from Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md:68-70`).
- **M9 · CMP-110.** The AI line, which is pinned and present on the first frame, and Skip are never under a system bar at any font scale. Android 16 edge-to-edge applies.
- **M10 · CMP-141 and X1-B.** Lab files go only under `mobile/KokonadaHealth/src/design/lab/pages/P10/`. The same static test and OPS-506 apply as for P1.

## 3. MUST NOT

- **N1.** No age question, no consent control, no body reading, no estimate or confidence number, no "reads your mind", no clinical or predictive label (CMP-086).
- **N2.** No consent grant is recorded by any build before the final text (ruling 9), or in production before the cutover (rulings 12 and 17).
- **N3.** No analytics and no shader-failure report. DEC-065 (`docs/design-v2/DECISIONS.md:98`) is OPEN at Y; the M1 ruling "no report" must be recorded (T9).
- **N4.** No release build reaches anyone but the owner while §8's HALT is open.

## 4. Open questions

- **OQ-1 (owner, T9).** DEC-066 for P10: the reserved place. M1's ruling is not recorded at Y.
- **OQ-2 (regulatory and the owner, M4 on 12-18).** The ruling 38 AI line text, and whether onboarding before any health consent may say the AI "infers the state". This bears on CMP-086's truth test.
- **OQ-3.** DAN-135, the music provider, decides M2's step 3.

## 5. Locked strings

`onboarding.continue`, `.begin`, `.skip` and `.pager.a11y` are N and carry no compliance lock. No provider name appears on P10.

## 6. Reserved slots

- `onboarding.step.1.line`, `.2.line` and `.3.line` (heldCopy);
- the shared `plate.rim.*` keys (heldCopy, set at P2's G4);
- the AI line (heldCopy under ruling 38, never collapsible);
- the consent placeholder (reservedPlace, lab only, M7).

## 7. Surface verdicts

| Surface | Verdict |
|---|---|
| Permissions | COMPLIANT (M1), with the planted guard |
| Copy | NEEDS CHANGE: the AI-line binding becomes heldCopy (M3) |
| Step 3 | held, truth-gated (M2) |
| Consent placeholder | NEEDS CHANGE (M7) |
| No real content or sound | COMPLIANT (M4, M5) |
| Style | COMPLIANT (M6) |
| Voice guard | NEEDS CHANGE (M8) |
| Edge-to-edge | NEEDS CHANGE until P10-D at font 2.0 on API 36 is captured (M9) |

## 8. HALTs for `docs/design-v2/pages/b1/gates.json`, under P10

**CMP-086** (`docs/design-v2/registry/INDEX.md:188`), its open half on P10's copy. The v1 "read confidence" surface is retired (`mobile/KokonadaHealth/src/experience/pulse/__tests__/PulseScreen.test.tsx:190`); UI-020's half stays with P2 and P8. On P10 it closes at the cutover when three things are true:
- the step lines, rim words and AI line show the owner-approved text (ruling 14);
- each music or inference claim is true on the cutover head with the ruled music provider (DAN-135);
- G12F's captures show that exact text.

Compliance re-issues the status line. No other HALT is on P10.

## 9. Carried to G5 and G12

- the AST guard's planted-file output;
- the copy table against M2 and M3;
- P10-D (the AI line at 2.0, 4.5:1 over the worst field frame) and P10-K (the placeholder, inert);
- the Garmin notice: N/A.

VERDICT P10: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. This is not a new HALT. The BLOCK lifts at G5 when M3, M7 and M8 are absorbed.
=== END P10 brief-compliance ===

TASKS rows for the scribe. Check each for an existing row first.
1. P1, P11: change `PRIVACY_POLICY_URL` (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15`) and `privacy_policy_url` (`mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`) to DEC-186's address on the held branch (J18, (c)). The Play Console field and the OAuth homepage and policy must match.
2. P1, P11: the Credential Manager migration decision. Pin `googlePlayServicesAuthVersion` until then. Google sign-in on the release client is a G11P item.
3. P1, P11: the first-layer accuracy after #310 (the picture claim is received and not kept). The ruling 44 purge plan, under owner (b).
4. P1, P11: the terms checkbox slot and the no-dimmed-image rule. Before unseal or Garmin opening, the terms must carry CMP-048 and CMP-065.
5. P1, P11 and P10: the catalog guard that keeps U+05F4, and any glyph Bellefair lacks, out of voice-role strings, with a planted control.
6. P1, P10: the AI line becomes heldCopy under ruling 38.
7. P1, P10: the inert lab consent placeholder (ruling 58).
8. P1: a static test that no `lab/` directory exists under `mobile/KokonadaHealth/src/pages`. OPS-506 is a CMP-141 dependency.
9. P1: P1-L must rule B or C. Add the composition-root strip test.
10. P2: the strip link-back and attribution at B2 G8-6 (CMP-002, CMP-008).
11. P2, registry drift (when unfrozen): CMP-141's Apple clause should read 2.5.19; CMP-099's "Google Sans is not licensed" needs re-verification; the Data safety category for the attestation and terms fields is owed.
12. P2: the CMP-120 re-issue evidence (green CI on main plus a release APK listing).
13. P3: CMP-137 desk search, then an owner DEC.

VERDICT: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

This is a BLOCK under my rule that every surface must be COMPLIANT. No new HALT is opened, and the BLOCK does not stop G4 authoring. It lifts at G5 when the charters and specs absorb the NEEDS CHANGE items above. Under BATCH MODE (DEC-192 ruling 6), the lab-only batch passes G1 with these HALTs listed in `docs/design-v2/pages/b1/gates.json`:
- **P1:** CMP-008 (through the hosted strip); CMP-026 and CMP-081 while fork P1-I leaves the age route on P1.
- **P12:** CMP-120.
- **P11:** CMP-026, CMP-081, CMP-099.
- **P10:** CMP-086.