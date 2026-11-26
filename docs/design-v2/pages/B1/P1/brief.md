## compliance-auditor
# P1 · Shell and system states, plus the pre-sign-in age route: compliance constraint brief (G1, R2, R2b)

Input SHA (R2b): ffc07a83436946ab6869fdee4f29a8140199e360. Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- Sources: my fetches of 2026-11-26 (verdict 0003's covering note). (R2) Nothing was re-fetched for R2. (R2b) One re-fetch: Play User Data policy (https://support.google.com/googleplay/android-developer/answer/10144311), 2026-11-26, for the in-app reader.
- Charter (R2): `docs/design-v2/pages/B1/P1/charter.md` (round 2, input G 45a6c79). (R2b) The R2b revision, input J1b 2b1d03a3.
- Rulings (R2): `docs/design-v2/decisions/DEC-194.md` items 1–6, 21–80, and `docs/design-v2/decisions/DEC-195.md`. (R2b) DEC-194 items 81–88 (Rounds 12–14); items 89–90 as the R2b charter cites them (Round 15 of the primary record, not yet in DEC-194).
- (R2) Under P1-I B (DEC-195) the age route is P1's. Its compliance items are cleared here and only here (charter §1, §13).

## 1. External surfaces

| Surface | Detail at Y (R2: unchanged at I unless marked) |
|---|---|
| Endpoints, through ports only | GET /api/auth/me, POST /api/auth/refresh, GET /api/integrations/status; the `connection_error` socket event. No provider is called from P1. |
| Deep link | `kokonada://integrations` on the exported MainActivity (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:62-84`) |
| Injected strip | the F10 NowPlayingStrip (B2). It shows Spotify cover art and metadata while Spotify plays. In the B1 lab it is FakeStrip. (R2) Under P1-L B it reaches every main-group screen unless the route sets `showsNowPlaying` (charter §5, §6 Strip). |
| Age route `age` / `ageBlocked` | the pre-sign-in screen (DEC-194 items 1–5 and 66–79). It holds the privacy-policy link and the ⟦privacy contact⟧ link. (R2) New: the consent Checkbox `age.consent.label` (item 79); the controller line `age.controller` (item 78); the Hebrew twins of `PRIVACY_POLICY_*` (item 73); the end notice drawn by the age page (P1-K B). (R2b) The privacy row opens the in-app reader `P1.legalDoc{doc:'privacy'}` (items 88, 89). Every pre-sign-in exit resets the age state (item 81). |
| (R2b) Legal reader `P1.legalDoc` | a modal over the boot group, shared with P11, P9 and P14. It shows the bundled approved privacy policy or terms, offline. It makes no network request, has no WebView, no Custom Tab and no tappable link, and shows the hosted address as selectable text (charter §2, §3, §7). |
| OS permissions | none requested by P1. The manifest declares no POST_NOTIFICATIONS (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:4-33`). |
| Marks | none drawn by P1 itself. Provider names appear only as deep-link values. |
| Stored or streamed | nothing provider-sourced is stored by P1. The avatar is a monogram, never a remote photo. (R2) Charter §3 pins `shadow.noAvatarUrl`. |
| (R2) Age result off-device | nothing before `SIGNED_IN` (item 66). Nothing at all while `AGE_ATTESTATION_RECORDING` is off (item 69). Once it is on, a full consent record goes on the account (item 80). (R2b) A User subdocument `ageConsent{purpose, version, language, textHash, at}`, written once, at account creation or at an existing account's first valid sign-in after recording starts. The server refuses a hash that is not the approved one (items 86, 87, 90; charter §7). The device keeps only `{over16, on}`. |

## 2. MUST

- **M1 · CMP-010.** No Spotify content plays without cover art and metadata on screen. Source: Spotify Developer Policy II.5, "there shall be no playback of Spotify Content without showing relevant cover art and metadata in your SDA".
  - (R2) **CLOSED in plan** by DEC-195 P1-L B. Charter §5 adds the strip to the pushed and modal `screenLayout`s. §6 Strip has absent, tabs, pushed, modal and `showsNowPlaying` states. §12 has the strip captures. §1 has the strip invariant in `src/app/__tests__/`.
  - The conditional HALT for option A does not arise.
  - Proof still owed: the composition-root test that every main-group route without `showsNowPlaying` mounts the strip while a track plays, and the §12 captures.
- **M2 · CMP-002 and CMP-008, on the strip P1 hosts.** The injected strip carries Spotify attribution with the logo. Source: Spotify Design Guidelines, "you must always attribute content from Spotify with the logo". Its cover art and metadata are accompanied by a link back to the item. Source: Policy II.4.2, metadata and cover art "must be accompanied by a link back to the applicable album, content or playlist on the Spotify Service"; DEC-193.
  - A tap that only pushes P3 is not a link back.
  - (R2) **CLOSED for P1** by charter §3 Strip: P1 defines the slot only, and the tap and the link-back belong to B2 G8-6. It binds the B2 component at G8-6, and binds P1 at the cutover.
- **M3 · CMP-037.** The lab's FakeStrip and every lab fixture use made-up titles, artists and art, labelled as lab content. They carry no Spotify, YouTube or Garmin mark and no real metadata. (R2b) The same goes for the reader's lab document `sampleLegalDoc.ts`: marked "SAMPLE · not the policy", with no real policy text and no provider name.
- **M4 · CMP-110.** Every boot route applies the system-bar and cutout insets. None of these is ever under a system bar at any font scale or scroll position: the age route's privacy link, its ⟦privacy contact⟧ link, Continue and Close, and (R2) the consent Checkbox and the controller line. Source: Android 16 behaviour changes, "For apps targeting Android 16 (API level 36), R.attr#windowOptOutEdgeToEdgeEnforcement is deprecated and disabled, and your app can't opt-out of going edge-to-edge." The target is 36.
  - (R2) In plan: charter §12 captures the age ask and IME states on API 36 with 3-button and gesture navigation, plus API 30 and 34. The evidence is owed.
  - (R2b) The reader's top line (version, date, hosted address), its Close and its last line join that list. They are captured at 2.0 on API 36 with the sample document.
- **M5 · CMP-111.** No code depends on `onBackPressed` or on intercepting KEYCODE_BACK. Back on a root, including `age` and `ageBlocked`, exits the app. Back on a modal or disclosure means "no". Source: Android 16, "onBackPressed is not called and KeyEvent.KEYCODE_BACK is not dispatched anymore", with predictive back-to-home on by default.
  - RN 0.86 (`mobile/KokonadaHealth/package.json:22`) with react-native-screens 4.25.x on target 36 is UNVERIFIED.
  - Proof: the G11e API 36 back logs (push and pop, modal dismiss, root exit) on the lab RootStack scene, then keyevent 4 on the real activity at the cutover.
  - (R2) Charter §9 and §12 make the API 36 logs mandatory. The plan is absorbed, and the behaviour stays UNVERIFIED until the logs exist.
  - (R2b) Charter §9: on the three pre-sign-in roots, back first dispatches `PRE_SIGNIN_EXIT` and then returns false. It is never prevented. Back in the reader pops it (`beforeRemove` observed, never prevented). COMPLIANT in plan.
- **M6 · CMP-112.** Every route has a large-screen layout at sw600dp or more. Source: Android 16, "orientation, resizability, and aspect ratio restrictions no longer apply on displays with smallest width >= 600dp". The temporary opt-out "won't apply when targeting API level 37". Do not rely on `PROPERTY_COMPAT_ALLOW_RESTRICTED_RESIZABILITY`. Proof: an AVD at 600 dp or more (charter §6 closing line).
- **M7 · CMP-079 and CMP-115.** P1 and the age route request no OS permission and declare no POST_NOTIFICATIONS. No push token is sent.
- **M8 · CMP-133.** System copy never blames or disparages a provider, and never implies a tie to one. Source: Policy II.1, do not "imply or suggest any endorsement, tie-in, co-branding or promotion by Spotify".
  - `shell.link.notConnected` stays provider-neutral.
  - If a provider name ever enters a notice, it is bidi-isolated in its official Latin form (CMP-130).
- **M9 · CMP-098.** No copy states a capability or a state the app cannot know.
  - (R2) **CLOSED** by DEC-195 P1-N A and charter §8: one cause-neutral down copy, and `shell.offline.title`, `.still` and the offline state removed.
  - `shell.unreachable.*` is true as written.
  - `docs/SCREENS.md:44` ("cached content; the music never stops") is false and must not be carried into any v2 copy.
  - (R2) The new N key `shell.ending` (charter §8) must be true after both a logout and an involuntary end. "Signing out…" fails that test. G5 confirms the designer's wording.
  - (R2b) `PRIVACY_POLICY_HINT` ("Opens in your browser") is false on v2 surfaces, because the reader opens in the app. It is not used there, and a v2 hint key goes on the held branch (charter §7, §8). COMPLIANT in plan.
- **M10 · CMP-141, plus Play Deceptive Behavior and Apple 2.5.19.**
  - Page lab code lives only under `mobile/KokonadaHealth/src/design/lab/pages/P1/`, which `mobile/KokonadaHealth/scripts/lab/importGraph.mjs:95` and `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs:54,76` already cover.
  - A static test fails on any `lab/` directory under `mobile/KokonadaHealth/src/pages/`.
  - Before the cutover, no release bundle built from `mobile/KokonadaHealth/index.js` contains any `mobile/KokonadaHealth/src/pages/**` module (OPS-506, proven on a planted import).
  - Source, Play: "don't include any hidden, dormant, or undocumented features within your app". Source, Apple 2.5.19: "Don't include any hidden, dormant, or undocumented features in your app".
  - (R2) **CLOSED in plan** by charter §0.2 (X1-B, DEC-195; the OPS-506 release proof on every batch PR). The proof is owed at G13.
- **M11 · CMP-027 and CMP-094, on the age route.** The route blocks the whole app, and so the Spotify Platform, for anyone the age answer marks as under the minimum. Source: Policy III.8, "Do not build products and services which are targeted to children. If you have actual or suspected knowledge that specific people using your SDA or online service are children, you must block the use of the Spotify Platform for those people." The route's look carries no child-appeal styling (Play target audience: listings may be rejected when "youthful animation and young characters" suggest children).
  - (R2) The boundary month blocks (item 68; charter §2 Age contract). This is the stricter reading and complies.
  - (R2) See R2-5 for the item-76 mistake line.
  - (R2b) Item 81 shortens the block: it lasts until the person leaves the screen, not until the process ends (charter §4 invariant 12). R2-5 is CHANGED accordingly (§7c).
- **M12 · CMP-026 and CMP-081, on the age route.** The hosted privacy-policy link shows on the age route before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA"; Play Health Content and Services, "a privacy policy link or text within the app itself".
  - The link opens through `openURL` only.
  - It never pre-fills or appends anything.
  - (R2) **CHANGED:** no longer conditional on P1-I, because DEC-195 rules P1-I B.
  - (R2) The Hebrew twins of `PRIVACY_POLICY_*` (item 73) open the same single address as the English ones. `legalLinks.test.ts` pins this equality too.
  - (R2b) **CHANGED by DEC-194 items 88 and 89.** On v2 surfaces the policy opens through `ShellPorts.links.openLegalDoc('privacy')` only, as bundled text in the reader, never through `openURL`.
    - Source, Play User Data (re-fetched for R2b): "a privacy policy link or text within the app itself." Bundled text meets the in-app half, and meets "display" under Spotify V.12.
    - The reader opens nothing external. The hosted address shows as selectable text.
    - The bundled document is the approved text of the rendered language (EN or HE).
- **M13 · Data minimisation on the age route.** The ⟦privacy contact⟧ link is a bare `mailto:` (or https) with no query, subject or body. Nothing entered, no month or year, and no device or account identifier goes into it. The entered values never reach a log, the clipboard or autofill.
  - Source: Google API Services User Data Policy, "Don't request access to information that you don't need"; CMP-089's consistency rule.
  - An under-16 answer makes 0 requests and 0 writes (QA-173).
  - (R2) **CLOSED in plan** by charter §3 Contact row (exact-string jest pin) and §4 invariant 10.
  - (R2) The controller line (item 78) uses the same bound constants, ⟦controller⟧ and ⟦privacy contact⟧, with nothing appended.
  - (R2b) The consent triple (version, language, hash) is held to the same zeros until `SIGNED_IN` (charter §4 invariant 10). Opening the contact resets the pass (item 81). No store or provider rule bears on that; the choice is regulatory's (O-9).
- **M14 · CMP-089, the Data safety form.**
  - The month and year never leave the device. Play defines "Collect" as "transmitting data from your app off a user's device", and data "only processed locally on the user's device and not sent off device does not need to be disclosed".
  - (R2) **CHANGED** by items 66, 69 and 80:
    - nothing leaves before `SIGNED_IN`;
    - nothing is recorded while `AGE_ATTESTATION_RECORDING` is off;
    - once it is on, the account holds a full age-consent record: purpose, text version, language and text hash.
  - That record, and the terms version and time (item 33), are collected data. The Data safety answers must list them, in the category that regulatory and the owner choose, before any Play upload, under owner (c).
  - The R2 charter has not absorbed item 80: see R2-1.
  - (R2b) **CLOSED in the charter** (P1 §2 age-consent wiring, §4, §7, §15; P11 C7, LG-B1-1, the `PRIVACY_DECLARATIONS.md` change). Still owed at the first upload: the Data safety answers for `ageConsent`, `ageAttestation` and `termsAcceptance`. Source, Play User Data: the Data safety section "must consistently match your app's privacy policy disclosures."
- **M15 · CMP-102.** No OAuth runs in a WebView. P1 opens no auth surface itself. (R2b) The reader uses no WebView either (item 89).
- **(R2) M16 · The age consent action (item 79).** A separate Checkbox before Continue. It is never pre-ticked (charter §10). It sits in page memory only and is cleared on submit and unmount (§3). A submit without `consented` makes 0 effects (§3 Age result). Its label is R, approved at M4 with (c).
  - No provider mark and no provider name appear on it.
  - COMPLIANT in plan.
  - (R2b) Item 82 makes it tickable in the lab and at G11P, with nothing recorded server-side before M4. No compliance effect.
- **(R2) M17 · The controller line and the Play developer identity (item 29).** At the first Play upload, the controller name shown by `age.controller` and in the policy must match the name on the Google Play developer account (DEC-194 item 29). No account exists yet. See R2-6.
  - (R2b) CLOSED as carried (charter §8 Carried).
- **(R2b) M18 · The in-app legal reader (DEC-194 items 88 and 89).**
  - a. **One text (R2b-3).** Each bundled document comes from the same source as the hosted page. Every release build bundles the same version and date as the hosted page at upload, and G12F compares them. No server-side change that alters a disclosure goes live before both the hosted page and a release carrying that version are live. Source, Play User Data: the Data safety section "must consistently match your app's privacy policy disclosures".
  - b. **Hosted URL stays canonical.** The Play Console field and the OAuth consent screen name the hosted address, which is "available on an active, publicly accessible and non-geofenced URL (no PDFs)" and "non-editable". The reader's top line always shows the version, the date and that address.
  - c. **No new recipient (T3).** No network request, no WebView, no Custom Tab, no `Linking`, no new dependency (charter §7, §12 Jest). COMPLIANT in plan.
  - d. **Typeface (R2b-2, CMP-122).** No document text renders in Bellefair unless the U+05F4 guard covers `src/legal/documents/**` with a planted control. Otherwise all reader text, headings included, is Heebo, pinned statically.
  - e. **Provider duties inside the documents (R2b-4).** Whether selectable text meets a provider's "link" duty (YouTube's reference to Google's privacy policy under III.A; the Garmin protections, CMP-065) is UNVERIFIED. It is dormant while YouTube is sealed and Garmin is closed, and is re-checked before either opens.

## 3. MUST NOT

- **N1.** P1 must not show the strip's real content before B2's G8-6 passes the strip at G5 and G12. In B1, only FakeStrip (M3).
- **N2.** No route may tint from an inferred state (ADR-0013). No chrome may use a provider colour (CMP-029, CMP-129).
- **N3.** No log line may carry a token, an id, an email, a health value or an age input (T1). The deep-link parser drops any link that carries `code`, `token`, `access_token` or `state` (T2). Security owns both; they are listed here because they bind P1's surfaces.
- **N4.** No build carrying P1 may go to any Play track while CMP-093 is open (`docs/design-v2/registry/INDEX.md:23`, item 18). No release build may reach anyone but the owner while any HALT in §8 is open (DEC-192 ruling 6).
- **N5.** (R2, CHANGED by items 72, 76 and 79) The age route must not show:
  - a threshold or a hint of one;
  - a default;
  - "yet";
  - a retry control;
  - the AI line;
  - a pre-ticked box.

  It must not show "account" either, except in the two end notices (item 72: `shell.notice.accountDeleted` may say it, and `shell.notice.sessionEnded` is still worded without it). The item-76 mistake line ("closing and reopening the app asks again") is the owner's ruling and is allowed. It is not a retry control. (R2b) Its intent is now "leaving this screen and coming back asks again" (item 81; charter §8), and it remains allowed.
- **N6.** `shell.notice.accountDeleted` must not show before a 2xx DELETE. It must not claim more than the deletion completed (REG-217 is regulatory's).
- **(R2b) N7.** The reader shows no real policy or terms text in the lab or in any batch PR (charter §0.3, §10). It never fetches the hosted page.

## 4. Open questions

- **OQ-1 (P1-I).** (R2) **CLOSED** by DEC-195 P1-I B. The duplicate HALT listing under P11 for the age route is removed. P11 keeps CMP-026 and CMP-081 for its own privacy link.
- **OQ-2 (P1-L).** (R2) **CLOSED** by DEC-195 P1-L B.
- **OQ-3 (P1-N).** (R2) **CLOSED** by DEC-195 P1-N A.
- **OQ-4 (attestation storage).** (R2) **CLOSED** by item 66, memory only until `SIGNED_IN` (charter §4 `AGE_PASSED`).
- **OQ-5 (T9).** (R2) **CHANGED.** DEC-194 (items 1–6, 21–80) and DEC-195 are recorded at I. Still to record before a batch PR or gate verdict presumes them: DEC-065, DEC-075, DEC-066's existence, X-2/X-3, F10 rulings 6b and 9, and the DEC-087 values (charter §0.8). Any PR that presumes them fires T9, owner (c). (R2b) Items 81–88 are recorded at J1b. Items 89–90 are not yet in DEC-194, and a batch PR or gate verdict that presumes them waits (charter §0.8).
- **(R2) OQ-6 (P1-O, designer and orchestrator).** The order of the age-screen controls. No compliance constraint beyond M4 and M12: the privacy row must be reachable without scrolling past the consent box at font 1.0, and visible before Continue at 2.0.
- **(R2b) OQ-7 (the reader, G5).** My answers are in §7c. The notice owed to people on older builds after a policy update is regulatory's.

## 5. Locked strings, bound read-only

| Key or constant | Value | Lock |
|---|---|---|
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21`. (R2b) v1 only; not used on v2 surfaces, where it is false (M9) |
| `PRIVACY_POLICY_OPEN_FAILED` | `:25` | — (R2b) v1 only; not used on v2 surfaces |
| `PRIVACY_POLICY_URL` | bound, but NEEDS CHANGE before any build reaches anyone else: `:15` spells the superseded DEC-116 address, and DEC-186 (`docs/design-v2/DECISIONS.md:193`) moves it to kokonada.com/privacy/. It changes together with `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`, on the held branch, under J18 and (c). (R2) Absorbed in plan: P11 charter §3 Privacy link. (R2b) On v2 it is shown as selectable text inside the reader. | — |
| (R2) the Hebrew twins of `PRIVACY_POLICY_*` | held branch, approved at M4 (item 73); same URL | — |
| (R2) `legal.privacyContact` | privacy@kokonada.com (item 22), bare | held branch |
| `shell.nav.you` | "Your profile" | avatar label |

Provider names, when used, keep their official Latin form and bidi isolation: "Spotify", "YouTube", "Garmin Connect", "Health Connect", "Google" (CMP-130).

## 6. Reserved slots

- `shell.notice.accountDeleted`: heldCopy, non-collapsible.
- On the age route, all heldCopy:
  - `age.title`, `age.notice` (carrying the item-71 purpose);
  - (R2) `age.controller` (item 78) and `age.consent.label` (item 79);
  - `age.blocked.title`, `age.blocked.body`, `age.blocked.mistake` (item 76);
  - the ⟦privacy contact⟧ constant.
- The strip slot: a ReservedSlot tagged "RESERVED · not final" in the lab. It renders empty in app builds.
- Under ruling 14 and O1, a page enters navigation only with the final approved text in every regulated slot. In app builds, a reservedPlace renders nothing. (R2) Charter §0.3 pins this with the `regulatedKeys` gate (RA-121).
- (R2b) The bundled documents `src/legal/documents/**` (R, held branch, each counted as an R key under the RA-121 gate, charter §0.3), and the v2 privacy hint key. `legal.reader.close` is N.

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Manifest and permissions | COMPLIANT (M7) |
| Deep-link filter | COMPLIANT for compliance; T2 is security's |
| Edge-to-edge | COMPLIANT in plan; NEEDS CHANGE until the §12 API 36 captures exist (M4) |
| Back on API 36 | COMPLIANT in plan; UNVERIFIED until the logs exist (M5) |
| Large screen | COMPLIANT in plan; captures owed (M6) |
| Strip | (R2) COMPLIANT in plan under P1-L B (M1). M2 is carried to B2 G8-6. |
| Copy | (R2) COMPLIANT (M9 closed). `shell.ending` is confirmed at G5. |
| Lab placement | COMPLIANT under X1-B with OPS-506 (M10); proof at G13 |
| Age route | COMPLIANT in design (M11–M13, M16). The §8 HALTs are open on its privacy link. R2-5 is carried. |
| Age consent record | (R2) NEEDS CHANGE: R2-1 (item 80 not absorbed). (R2b) COMPLIANT in the charter; Data safety at upload (M14) |
| Data safety | NEEDS CHANGE at the first Play upload (M14) |
| Gate record | (R2) NEEDS CHANGE: R2-2 (no HALT list in `gates.json`). (R2b) The charter makes it a G1 pass condition (§0.7); at J2 the list is still owed in `gates.json` |
| (R2b) Legal reader | COMPLIANT in design (M18 c), with M18 a and d as conditions; R2b-4 UNVERIFIED and dormant |

## 7a. (R2) Status of my round-1 items

- **G1 items:**
  - M1 CLOSED (DEC-195 P1-L B; charter §5, §6, §12).
  - M2 CLOSED for P1 (charter §3), carried to B2.
  - M3, M7, M8 and M15 COMPLIANT, unchanged.
  - M4, M5 and M6 absorbed; evidence STILL OPEN.
  - M9 CLOSED (P1-N A; charter §8).
  - M10 CLOSED in plan (charter §0.2).
  - M11 unchanged, plus R2-5.
  - M12 CHANGED (now unconditional; item 73).
  - M13 CLOSED in plan (charter §3).
  - M14 CHANGED (items 66, 69, 80).
  - N5 CHANGED (items 72, 76, 79).
  - OQ-1 to OQ-4 CLOSED. OQ-5 CHANGED.
- **G5 items:**
  - P1-C1 CLOSED (P1-L B).
  - P1-C2 CLOSED (P1-N A; charter §6 Connection, §8).
  - P1-C3 CLOSED in plan (charter §0.2).
  - P1-C4 CLOSED (charter §3 Strip).
  - P1-C5 CLOSED (item 72; charter §6 and §8).
  - P1-C6 CLOSED (DEC-195 P1-I B; charter §1, §12, §13). The P1 spec must still take P11 spec §A at G4 R2. G5 checks it.

## 7b. (R2) New findings

- **R2-1 · P1 · item 80 not absorbed.**
  - Rule: DEC-194 item 80, "once recording is on (M4), the age consent is recorded on the account as a full consent record: purpose, text version, language and text hash (as item 53)". Also CMP-089: collection and the Data safety answers must agree.
  - Problem: charter §7 says "Whether the age consent also needs a consent record on the account once recording is on is O-7", and §15 lists O-7 as open. §4 `AGE_PASSED{attestation}` carries `{over16:true, on}` only. P11 charter LG-B1-1 records `ageAttestation{over16:true, at}` only.
  - Fix:
    - close O-7 by item 80;
    - the in-memory attestation carries the version and language of the shown `age.notice` and `age.consent.label`, and a hash of that shown text;
    - the exchange body and the server record carry `{purpose, version, language, textHash, at}` with the over-16 result;
    - echo-and-refuse covers the version;
    - `userDataExport.js` and `docs/PRIVACY_DECLARATIONS.md` list it;
    - it stays off until M4 (item 69).
  - This is T4 and owner (c). The architect and regulatory own the shape. Compliance needs only that the Data safety answers match it.
- **R2-2 · P1 · no HALT list in the gate record.**
  - Rule: P1 charter §0.7 and DEC-192 ruling 6. A lab-only batch passes G1 "with its open HALTs listed per page in `docs/design-v2/pages/B1/gates.json`".
  - Problem: at I, `gates.json` has no HALT field for any page.
  - Fix: the scribe writes the §8 lists of all four briefs into `gates.json` before B1's G1 counts as passed.
- **R2-4 · P2 · CMP-008 placement.**
  - Problem: charter §0.7 says CMP-008 sits on no B1 surface. Under P1-L B, P1 mounts the strip on every main route, so at the cutover the hosted strip is on P1's surface.
  - Fix: keep CMP-008 listed under P1 in `gates.json`, or record that B2's gate list carries it and that the cutover's G1 refresh reads both lists.
- **R2-5 · P2 · the item-76 mistake line and Spotify III.8.**
  - Rule: Policy III.8 requires blocking the Spotify Platform for people the app has "actual or suspected knowledge" are children.
  - Problem: a line telling a blocked person that reopening the app asks again makes a second, different answer easy. Today this exposes nothing: Spotify is dormant through policy v1 (item 34), and items 4 and 76 are the owner's legal rulings.
  - Fix: register the risk. Re-review the line at G1 of any PR that re-activates Spotify, or any provider with a child-blocking term, and before any US launch (item 4). No change to the owner's ruling is proposed.
- **R2-6 · P2 · the controller name and the Play developer account (item 29).**
  - Fix: a carried check at the first Play upload. The ⟦controller⟧ constant, the policy and the Play developer account name match. Owed: the DAN row named by item 29.

## 7c. (R2b) Status of my round-2 findings, and new findings at J2

- **R2-1: CLOSED** by charter §2 (age-consent wiring; C1 keeps `{over16, on}` on the device), §4 (`Attestation.consent`, invariant 10), §7 (the full record, items 80, 83, 86, 87, 90) and §15 (O-7 closed), with P11 C7 and LG-B1-1. One residual is R2b-1.
- **R2-2: CHANGED.** Closed in the charter: §0.7 makes the per-page lists the batch record's job and a G1 pass condition, and §13 points to them. At J2, `docs/design-v2/pages/B1/gates.json` still holds none, so the scribe writes them at G1 close. This is no longer a charter finding.
- **R2-4: CLOSED** by charter §0.7 and §13. CMP-008 is listed under P1, and the cutover's G1 refresh reads P1's list.
- **R2-5: CHANGED, still carried, not a HALT.** Item 81 shortens the block to "until the person leaves the screen", and the mistake line now says so (charter §8). The III.8 tension is larger than in round 2 but has the same exposure: none while Spotify is dormant (item 34). Charter §8 carries the re-review trigger. Recorded.
- **R2-6: CLOSED as carried** (charter §8 Carried).
- **R2b-1 · P2 · a stale sentence.** P1 charter §7, first Consent bullet, still ends "Whether the age consent also needs a consent record on the account once recording is on is O-7". The R2b bullet below it and §15 close O-7. Fix: strike the sentence.
- **R2b-2 · P1 · CMP-122, the reader's typeface.**
  - Rule: CMP-122 and the gap pinned at `mobile/KokonadaHealth/assets/fonts/README.md:68-70`. Bellefair has no U+05F4.
  - Problem: Hebrew legal text routinely carries ״. The §0.3 voice guard reads catalog voice-role keys only, and `src/legal/documents/**` is outside the catalog.
  - Fix: either all reader text, headings included, renders in Heebo, with a static pin; or the U+05F4 guard extends to `src/legal/documents/**` with a planted ״ control. Bind it in the F10 `LegalReader` charter line (P1 §7) before its G8.
- **R2b-3 · P1 · Play User Data, one text.**
  - Rule: the Data safety section "must consistently match your app's privacy policy disclosures"; the in-app half is "a privacy policy link or text within the app itself".
  - Problem: bundled text can drift from the hosted page and from the Data safety answers.
  - Fix: M18 a. The bundled and hosted documents come from one source. A release build's bundled version and date equal the hosted page's at upload, checked at G12F. No disclosure-changing server change goes live before both are live.
- **R2b-4 · P2 · UNVERIFIED, dormant.** Provider "link" duties inside the documents (YouTube III.A, the Garmin CMP-065 protections), against a reader with no tappable link. Fix: re-check against the live provider text before YouTube is unsealed and before the Garmin keys open (item 42).
- **The reader, answers for G5 (OQ-7).**
  - The in-app duty is met by bundled text (Play: "link or text within the app itself"; Spotify V.12: "display").
  - Google's sign-in branding sets no duty for a tappable policy link, and the User Data Policy's "clear and prominent privacy disclosures" is met in the app.
  - The OAuth consent screen and the Play Console keep the hosted URL.
  - CMP-026 no longer closes on hosting alone (§8).

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P1

They bind at the cutover: the cutover PR's G1 refresh and G12F, before anyone but the owner receives a build. (R2b) The binding list is P1's entry in `gates.json` (charter §0.7, §13).

- **CMP-008** (`docs/design-v2/registry/INDEX.md:13,110`). Listed on P1 because P1-L B mounts the F10 strip on every main route (R2-4).
  - It closes with MB-201's device proof on v1, which compliance re-issues.
  - The v2 strip's own link-back is cleared at B2 G8-6 and G12.
- **CMP-026** (`docs/design-v2/registry/INDEX.md:128`). (R2) Listed unconditionally (P1-I B).
  - It closes when the policy is hosted at the address both spellings name (DEC-186, DAN-015, the owner's (c) on the exact text, DEC-156's gate).
  - Proof: a G11e capture of the age route with the link opening, in EN and (R2) HE.
  - (R2b, CHANGED by items 88 and 89) It also needs:
    - the bundled privacy documents at the cutover head equal, in version and date, to the hosted page (R2b-3);
    - a G11e capture of the reader opening from the age route, in EN and HE, showing the version, the date and the hosted address. This replaces "the link opening".
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Listed and closed as CMP-026. The Play Console field half closes at the first Play upload. (R2b) Its in-app half is now met by "text within the app itself". The address equality between `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6` (the Health Connect rationale) still binds.

No new HALT is opened on P1 at I. (R2) The conditional P1-L A HALT does not arise. (R2b) None at J2 either.

## 9. Carried to G5 and G12 on P1

- the DT-10 nav and person glyph sources, cleared at G5 before the NavItem, Icon and Avatar G8;
- M1's composition test;
- the M4–M6 captures;
- the FakeStrip fixture review (M3);
- (R2) the age-screen order (P1-O) against M4 and M12;
- (R2) the `shell.ending` wording (M9);
- (R2) the P1 spec's absorption of P11 spec §A (P1-C6);
- (R2b) the F10 `LegalReader` at its G5: M18, R2b-2's face or guard, the sample document's marking, and the §12 Jest pin that it imports no network module and no `Linking`;
- (R2b) the cutover case 6 of charter §12 (the reader in airplane mode, with no background transition);
- the Garmin notice: N/A, because no Garmin data shows on P1 (the item-60 tile is P6's).

VERDICT P1 (R2b): APPROVE @ ffc07a83436946ab6869fdee4f29a8140199e360, as a brief. R2-1 is closed. R2-2 is a charter-stated G1 pass condition, and the scribe writes it into `gates.json`. R2b-2 and R2b-3 are constraints this brief carries to the reader's G5. No HALT is new, and CMP-008, CMP-026 and CMP-081 stay listed.
## regulatory-researcher
# P1 · Shell, system states and (R2) the age route: regulatory G1 brief, round 2
(R2b) Input SHA ffc07a83436946ab6869fdee4f29a8140199e360 (J2; at I: 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3) · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · (R2b) charter R2b at J1b 2b1d03a, read at J2 · sources dated per line · prepares, never decides; under DEC-190 the owner stands where counsel would.
(R2) Under P1-I B (DEC-195) P1 owns `age` and `ageBlocked`. The age obligations from round 1's P11 §4a are carried here as §4b, word for word except where marked.

## R2 · Disposition of round-1 items
| Item | Status | Closed by, or what remains |
|---|---|---|
| G1 P1-M1 (accountDeleted after a 2xx) | STILL OPEN (cutover) | charter §4 `:341` keeps "only after a 2xx"; the text waits for M4 |
| G1 P1-M2 (no age, id or value in logs) | STILL OPEN (a standing rule) | charter §0.4 `:63` |
| G1 P1-M3 (every end clears the attestation) | CLOSED | item 67; charter C9 `:262`; `TEARDOWN_DONE` `:342` |
| G1 P1-M4 (under-16: 0 writes, 0 sends) | CLOSED in charter | invariant 10 `:359` |
| G1 P1-M5 (REG-206 device keys) | STILL OPEN | the entries are owed under DAN-032, and the spec's data note is owed (G5 P1 #6) |
| G1 P1-M6, M7, M8 | STILL OPEN (standing rules) | P1-M7 is also DEC-195 P1-L B's condition |
| G1 P1-N1, N3 | STILL OPEN (standing rules) | — |
| G1 P1-N2 ("account" before sign-in) | CHANGED | item 72: allowed in the two end notices only; `sessionEnded` is worded without it (charter §8 `:432`, `:437`) |
| G1 P1-Q1 = F-R4 (production writes before M4) | CLOSED | item 69; charter `:339` |
| G1 P1-Q2 (pass in memory before sign-in) | CLOSED, but see REG-P1-R2-2 | item 66; charter `:313`, `:337` |
| G5 REG-P1-G5-1 ("or P11", `idle.reason`) | CLOSED in charter | machine rule 3 `:328`; P11 charter §1 `:13`. The spec re-cut is owed (the specs at I carry no R2 marks) |
| G5 REG-P1-G5-2 (AgePort write) | CLOSED in charter | invariant 10 `:359`; `AgePort` has no write (`:378`). Spec re-cut owed |
| G5 REG-P1-G5-3 (`sessionEnded` wording) | CLOSED | item 72, charter `:432`. My proposal "You've been signed out." / "נותקת מ-Kokonada." stands for the designer |
| G5 #4 (accountDeleted budget) | STILL OPEN (spec, P2) | — |
| G5 #5 ("offline") | CLOSED | DEC-195 P1-N A; charter §8 `:450`. Remainder (P2): `shell.backOnline` "Back online." still implies a network; "Connected again." matches the neutral HE |
| G5 #6 (device keys in the spec) | STILL OPEN (spec, P2) | — |
| Round-1 P11 §4a, the age route | MOVED here (§4b) | dispositions are inline |
| G5 P11-1 (`age.notice` s.11 items, budget) | CLOSED in charter | item 71; charter §8 `:439-445` |
| G5 P11-2 (`yearBounds` leak) | CLOSED in charter | `:279` |
| G5 P11-3 (blocked state) | CHANGED | item 76: the mistake line now says close and reopen. Its truth is REG-P1-R2-2 |
| G5 P11-10 (key names, age half) | CLOSED | charter `:435` ("These names are final") |

(R2b) The line references in the table above are to the R2 charter at G, as they stood at I. The R2b charter at J2 has renumbered them; R2b references below are at J2.

## (R2b) Disposition of round-2 findings
| Finding | Status | Closed by, or what remains |
|---|---|---|
| REG-P1-R2-1 (item 80 not carried) | CLOSED | items 80, 83, 86, 87 and 90. Charter §0.8 `:147`, `:151-155`; C1 `:237` (the device keeps `{over16, on}`); age-consent wiring `:316-321`; §7 `:485-497`; §15 `:686-689`. Owner question 3 is answered by item 83 (everything on the screen). Stale line `:484`: REG-P1-R2b-3 |
| REG-P1-R2-2 (what "close" resets) | CLOSED by item 81; CHANGED in one part | `PRE_SIGNIN_EXIT` `:390-394`; invariant 12 `:418-423`; §9 `:568`; six cutover runs `:632-639`, NOT VERIFIED until run. The `signInPending` deferral (`:394`, invariant 16 `:427`) is a reading the owner was not asked about: REG-P1-R2b-1 |
| REG-P1-R2-3 (items 58 and 61 versus the age consent) | CLOSED | item 82; §7 `:498-501`; §12 `:601`, `:647` |
| REG-P1-R2-4 (recipients of the account copy) | CLOSED in charter | §8 `:552` (both the notice and the first layer). The wording must avoid "account": REG-P1-R2b-4 |
| REG-P1-R2-5 (withdrawal) | CLOSED by item 84; remainder STILL OPEN (P2) | §7 `:502-504`. §8 `:553` leaves the EU-grade question to G5: REG-P1-R2b-2 |
| REG-P1-R2-6 (DEC statuses, T9) | CHANGED | item 85; §0.8 `:148-149`. T9 on DEC-050, DEC-044, DEC-056 and DEC-075 stands until the records PR merges |

## R2 · New findings
- **REG-P1-R2-1 · item 80; T4 · P1 · cutover-binding, not lab-blocking** (R2b: CLOSED, see the table above)
  - The problem: charter §0.8 (`:127`) records DEC-194 items 1–6 and 21–79 only. §7 (`:412`) says "Whether the age consent also needs a consent record on the account once recording is on is O-7", and §15 (`:519`) keeps O-7 open. Item 80 (`DEC-194.md:190`) ruled it: "once recording is on (M4), the age consent is recorded on the account as a full consent record: purpose, text version, language and text hash (as item 53)".
  - Fix:
    - (a) §15: O-7 is closed by item 80, and §7 says so.
    - (b) §0.8 adds item 80.
    - (c) `SIGNED_IN`'s exchange carries the consent's text version, its language and its text hash, as well as `{over16:true, on}`. The server-side half is P11's REG-P11-R2-1.
    - (d) The language is the language of the catalog actually rendered on the age screen, not the device's setting (item 53 refines DEC-120).
    - (e) An age-consent text version constant, null until M4, flips with `AGE_ATTESTATION_RECORDING` in the same PR as the approved copy (item 69).
  - The device copy in the session record stays `{over16, on}`. Item 80 speaks of "the account", and ruling 2 of a yes/no and a date on the device. Which text the hash covers is owner question 3.
- **REG-P1-R2-2 · items 66 and 76; REG-217; [IL-CPL] s.2(א) · P1 · cutover-binding** (R2b: CLOSED by item 81, with REG-P1-R2b-1 remaining)
  - The problem: item 76's line, "closing and reopening the app asks again, since nothing was kept", and item 66's premise, "if the app closes, the question appears again" (`DEC-194.md:160`), are true only if the person's "close" ends the process.
    - Invariant 12 (`:361`) keeps `blocked` and `passed` in a module-level store for the life of the process.
    - The charter makes Close do what Back does, and makes Back on a root "exit the app" (§9 `:453`).
    - [AND-12] says that from Android 12, Back on a root launcher activity "moves the activity and its task to the background instead of finishing the activity", which "matches the current behavior when navigating out of an app using the Home button or gesture".
    - `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/MainActivity.kt` overrides no back handling (grep at I).
  - Consequences, each UNVERIFIED until captured:
    - on API 31 and above, Back, Close or Home followed by reopening shows `ageBlocked` again, so the line would be false;
    - a pass stays in memory for whoever next picks up the phone (round 1's RA-4 concern, now in memory rather than on disk);
    - on API 26–30, Back finishes the activity, but whether the JS module graph survives inside the process is also UNVERIFIED.
  - Fix:
    - Lab and real-activity evidence on API 30, 34 and 36 of exactly which actions reset `blocked` and `passed`: Back, Close, Home, swipe from Recents, `am force-stop`, and process death in the background. This is owed at the cutover's G11e, since the lab cannot capture process behaviour (RA-14).
    - Then either the line names the action that resets, or the machine resets on an action the person will take. That choice touches the premise of his rulings, so it is owner question 1.
  - Context, by choice and not a v1 market: [US-FTC-FAQ] D.7 advises against letting a person go back and enter a different age, and item 76 publishes the way to do it. The owner chose it knowingly; ruling 4 asks to revisit before any US launch.
- **REG-P1-R2-3 · items 58 and 61; DEC-192 ruling 16; item 79 · P1 · constrains the evidence plan** (R2b: CLOSED by item 82)
  - The problem: ruling 16 (`DEC-192.md:139-144`, "before M4 no consent grant is made at G11P"), extended by item 61 to the cutover merge, and item 58 (the consent screen before the final text shows "only the proposed text, marked 'not in force', with no choice buttons") were asked about the health consent.
  - Item 79 makes the age answer a consent, with a checkbox. The charter's lab states include "date valid and ticked" (§6 `:397`), and G11P passes the age route to reach sign-in (§12 `:499-505`; P11 §10 `:189`). On their face, both rulings could reach the age checkbox. Nothing is recorded either way while item 69 holds.
  - Fix: owner question 2. Until he answers, `age.consent.label` stays `proposed` (RA-121), and the lab marks it "not in force".
- **REG-P1-R2-4 · [IL-PPL] s.11 (recipients); item 80 · P2** (R2b: CLOSED in charter)
  - The problem: the content list for `age.notice` (§8 `:439-445`) names everyone asked, the purpose, voluntariness, what is kept and where. Once recording is on, the account copy goes to the account database (Atlas, Sydney, item 43). s.11 also asks for the recipients and the purposes of transfer.
  - Fix: either `age.notice`'s "where" names the account copy's place, or P11's first layer lists the age consent record among what is kept (REG-P11-R2-2), so its recipients line covers it. Approve it with the switch (item 69).
- **REG-P1-R2-5 · item 79; [IL-PPA-CONSENT] UNRETRIEVED; GDPR Art. 7(3), by choice · P2** (R2b: CLOSED by item 84; the EU-grade remainder is REG-P1-R2b-2)
  - The problem: a consent is ordinarily withdrawable. Item 80 creates a consent record that can be withdrawn, but no ruling says what withdrawing the age consent does. At EU grade (item 49), Art. 7(3) also asks that the person be told, before consenting, that they may withdraw.
  - Fix: owner question 4. The policy and, at EU grade, the label or the notice follow his answer.
  - Context only: an IDI comment letter of March 2025 opposed the Authority's draft adding a right to withdraw consent. Whether the final paper keeps it is UNRETRIEVED.
- **REG-P1-R2-6 · T9 · P2** (R2b: CHANGED, item 85)
  - The problem: DEC-194 records the age rulings, and its own scribe line says rounds 1 and 2 "refine DEC-050". But its `refines` line does not name DEC-050, and `docs/design-v2/DECISIONS.md:83` still shows DEC-050 OPEN. A batch PR that presumes the age step therefore still fires T9 on DEC-050. The same holds for DEC-044 (`:77`; DEC-147 interim) and DEC-056 (DEC-148 interim; item 26).
  - Fix: the owner updates the status (a DEC on law: J18, owner (c)). Owner question 5.
- Note, not a finding: charter `:280` says the regulatory-researcher reviews `ageGate.ts` at G5 although no jurisdiction row requires it. Widening a row is class (a) and the owner's. (R2b) The charter records this (`:314`).
- (R2) Position on P1-O (the order of the controls; non-legal): no objection to "notice, controller line, privacy row, fields, invalid line, consent box, Well". The condition is that the consent box sits after the notice and the controller line it rests on, and that at font 2.0 the label is never separated from its box. (R2b) Recorded at `:659`.

## (R2b) New findings
- **REG-P1-R2b-1 · item 81 · P1 · cutover-binding, not lab-blocking; the owner's**
  - The problem: item 81 resets the age state on "going to the background" (`DEC-194.md:196`). The charter defers a `background` exit while `signInPending` and applies it only "if the app is still in the background then" (`:394`; invariant 16 `:427`; P11 §7 `:257`).
    - The deferral serves the ruling's purpose: the chooser and the Play services dialog put the app in the background while the person has not left.
    - But the owner was not asked about it. When asked about the other way the app goes to the background (the links, item 88), he chose to remove the cause rather than exempt it ("no exemption to item 81").
    - Residual: Home or Recents pressed while the chooser is open, followed by a return and a cancel, settles in the foreground, so the pass survives. A real leave is then not reset, which is the risk item 81's question named. If an account is picked instead, whoever picked it is signed in.
    - Cutover run 4 (`:636`) proves only the cancel path without a leave.
  - Fix: owner question 1. Until he answers, the deferral is chartered but not ruled. The six runs gain a seventh: "Pass, open the chooser, Home, return, cancel: the observed outcome is recorded."
- **REG-P1-R2b-2 · item 84; item 49; GDPR Art. 7(3), by choice (RETRIEVED, OJ, 2026-11-24) · P2**
  - Art. 7(3): "Prior to giving consent, the data subject shall be informed thereof. It shall be as easy to withdraw as to give consent." Item 49 keeps everything at EU grade, so the person is told of withdrawal before the tick. §8 `:553` leaves this to G5.
  - Fix: `age.notice` carries a short withdrawal clause that points to the policy, where item 84's answer (withdrawal leads to an offer to delete the account) is written out. That keeps the word "account" off the age screen (REG-P1-R2b-4). Proposal in §6.
  - "As easy as giving" is met only if the deletion offer is reachable in the app (P9) as well as by email. That is P9's G1.
- **REG-P1-R2b-3 · P2 · stale R2 lines**
  - §7 `:484` still reads "Whether the age consent also needs a consent record … is O-7".
  - §6 `:469` still reads "the mistake line says that closing and reopening the app asks again", beside the R2b note that its intent changed.
  - Fix: strike both R2 phrases, so the charter states only item 81's intent (§8 `:559`).
- **REG-P1-R2b-4 · item 72; P1-A-N2 · P2 (it corrects my own proposals at I)**
  - The problem: item 72's question records that the word "account" does not appear on the age screen, and the owner allowed it in the two end notices only (`DEC-194.md:172`). §10 `:581` bans "account" on the age route outside the end notices. But §8 `:552` asks `age.notice` to "name the account copy", and my proposal at I wrote "with your account once you sign in". P1-A-N2 at I allowed that one use, which item 72 then narrowed.
  - Fix: `age.notice` says where the copy goes without the word: "and, after sign-in, also with Kokonada" / "ואחרי הכניסה גם אצל Kokonada". The withdrawal clause points to the policy (REG-P1-R2b-2). The proposals in §6 are revised.

## 0. Sources (status)
- [IL-PPL] Protection of Privacy Law 5741-1981, s.11 (notice at a request for data), with ss.13 and 14. Amendment 13 has been in force since 14 Aug 2025.
  - The text is REPRODUCTION (Nevo, via `docs/design-v2/registry/REG-252.md:23`, retrieved 2026-09-29).
  - The official consolidation (`fs.knesset.gov.il/25/law/25_ls_bk_4704176.pdf`) was fetched on 2026-11-26 but is not machine-readable here, so it is UNRETRIEVED.
- [IL-CPL] Consumer Protection Law 5741-1981, s.2(א): "לא יעשה עוסק דבר – במעשה או במחדל, בכתב או בעל פה או בכל דרך אחרת…", and item (4): "השימוש שניתן לעשות בנכס או בשירות, התועלת שניתן להפיק מהם והסיכונים הכרוכים בהם". Nevo (law00/70305.htm, version 30-09-2026), REPRODUCTION, fetched 2026-11-26.
- [US-FTCA] 15 U.S.C. §45(a)(1). REPRODUCTION, LII (REG-217).
- [EU-WP260] WP260 rev.01 ¶35. RETRIEVED 2026-11-24, not re-fetched. (R2b) Its paragraphs on changes to the information and on access to it are UNRETRIEVED.
- [UK-PECR] PECR Sch. A1, inserted 5 Feb 2026. RETRIEVED 2026-11-24, not re-fetched.
- [EU-ePD] Dir. 2002/58 Art. 5(3). REPRODUCTION (REG-066); the OJ text is UNRETRIEVED.
- (R2, moved from P11) [IL-PPA-AGE] the Privacy Protection Authority's draft "הגנת פרטיות בשימוש באמצעים לאימות גיל", 11 June 2026.
  - RETRIEVED 2026-11-24: ¶14, ¶26(ד), ¶29, ¶34 and fn 23.
  - Re-fetched 2026-11-26: not machine-readable, so the verbatim quotes are owed.
  - Final status UNVERIFIED. (R2) ¶34 (explicit consent where assurance rests on consent) now bears directly on item 79.
- (R2, moved from P11) [IL-PPA-CONSENT] the Authority's consent paper: UNRETRIEVED.
  - 403 on 2026-11-24.
  - (R2) 403 again on 2026-11-26 at `https://www.gov.il/he/pages/consent-2026`, a page a search attributes to the Authority. I did not verify that attribution.
- (R2, moved from P11) [IL-CAP] Legal Capacity and Guardianship Law, ss.3, 4 and 6: REPRODUCTION (Nevo, 2026-11-26).
- (R2, moved from P11) [US-FTC-FAQ] FTC "Complying with COPPA: FAQs", D.7 and H.3: RETRIEVED 2026-11-26 (ftc.gov).
- (R2, moved from P11) [EU-EDPB-AGE] EDPB Statement 1/2025, ¶20, ¶24, ¶29 and ¶36: RETRIEVED 2026-11-24.
- (R2, moved from P11) [EU-GDPR] Arts. 7, 8, 12 and 13: RETRIEVED (OJ) 2026-11-24, not re-fetched. (R2b) Art. 7(3) is quoted in REG-P1-R2b-2.
- (R2, new) [AND-12] Android Developers, "Behavior changes: all apps" (Android 12), § "Root launcher activities are no longer finished on Back press": "In Android 12, the system now moves the activity and its task to the background instead of finishing the activity. The new behavior matches the current behavior when navigating out of an app using the Home button or gesture." RETRIEVED 2026-11-26 (developer.android.com). It is the platform vendor's documentation, a source of fact and not of law.

## 1. IN FORCE NOW / APPLIES FROM
- **Israel, the only market of policy v1** (owner items 26 and 27). Every Israeli source above is in force now; none is deferred.
  - [IL-PPL] and Amendment 13 since 14 Aug 2025 (the date is from commentary; the enacted text is UNRETRIEVED).
  - [IL-CPL] and [IL-CAP] are in force.
  - [IL-PPA-AGE] is draft guidance, not law.
- **EU, UK, US: no market of v1.** The owner's stated fact (item 27) is that no recipient is in the EU, the UK or the US. Their texts are carried at "EU grade" by his choice (item 49), not as live exposure.
  - GDPR has applied since 25 May 2018.
  - PECR Sch. A1 since 5 Feb 2026.
- **B1's own calendar:**
  - B1 is lab-only: fakes only, and no build reaches anyone but the owner (DEC-192 ruling 6).
  - Exposure begins at the cutover (M4, about 2026-12-18), when the pages enter navigation and builds can reach testers resident in Israel.
  - (R2) Recording of the age consent and of the terms stays off until M4 and flips in the same PR as the approved copy (item 69). From then on, item 80's record attaches.
  - (R2b) Items 89 and 90 are ruled but not yet in `docs/design-v2/decisions/DEC-194.md` (charter §0.8 `:152-155`). A batch PR or a gate verdict that presumes them waits until they are recorded.

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | PPL s.11, ss.13–14 | the controller's seat and the users (item 27); (R2) the age route is a request for data that enters the account (ruling 2, item 80) | REPRODUCTION; official text UNRETRIEVED |
| IL | (R2) PPA age-assurance draft | age-assurance practice; ¶34 consent | RETRIEVED 11-24 (draft) |
| IL | (R2) PPA consent paper | the age answer as consent (item 79) | UNRETRIEVED (403 twice) |
| IL | Consumer Protection Law s.2 | a "עוסק" in a "עסקה" (whether a free service is a transaction is open: REG-262); (R2b) the truth of bundled policy text on older builds | REPRODUCTION |
| EU, by choice | GDPR Arts. 7, 12–13, WP260, (R2) EDPB 1/2025 | Art. 3(2): no EU user on item 27 | RETRIEVED 11-24 |
| UK, by choice | PECR Sch. A1 (device storage) | no UK user | RETRIEVED 11-24 |
| US, by choice | FTC Act §5 (truth); (R2) COPPA FAQ D.7, H.3 | no US user | REPRODUCTION / RETRIEVED |

Finding for the owner:
- "Israel only" is held by hand distribution. There is no Play developer account and no country list (item 29).
- No technical control limits where a build is used.

## 3. THE PIVOT
- **The shell (carried).** P1's shell draws no regulated content except one string. Its pivot is factual:
  - **Is `shell.notice.accountDeleted` ever shown before the deletion it reports has finished, and does its text claim more than the deletion completes?**
  - At Y, DELETE `/api/auth/account` answers 2xx only after `eraseUserChildData` and `User.deleteOne` (`backend/app/controllers/authController.js:216-238`).
  - What stays elsewhere:
    - server logs at Railway, for a retention UNVERIFIED (DEC-190 facts);
    - Sentry events;
    - provider-side copies.
  - Atlas M0 has no backup (DEC-190 facts).
- **(R2) The age route.** The question of fact on which the truth of items 66 and 76 turns:
  - **On the release build, which of the actions a person uses to "close" the app (Back, Close, Home, swipe from Recents, force-stop) ends the process, and so resets `blocked` and `passed`?**
  - Everything about the age route's honesty follows from it (REG-P1-R2-2).
  - (R2b) Item 81 answered it: every pre-sign-in exit resets, whether or not the process ends. The remaining question, of law and of the owner's intent, is whether the Google step's background counts as an exit (REG-P1-R2b-1).

## 4. OBLIGATIONS THAT ATTACH REGARDLESS (actionable now)

### 4a. The shell (carried)
MUST
- P1-M1 (REG-217; [IL-CPL] s.2(א)(4); [EU-WP260] ¶35):
  - `accountDeleted` shows only after a 2xx DELETE (charter: `ACCOUNT_DELETED` is accepted only after a 2xx).
  - Its text states only what that 2xx completes.
  - [CUTOVER-BLOCKING: its approved text]
- P1-M2 (T1; REG-066): no log line, crash report or console line carries:
  - an age input or age result;
  - a uid, token or email;
  - a reading value.
- P1-M3 (owner ruling 2; (R2) item 67): every end (logout, server end, account deletion) clears the age attestation with the session record, and the age route is always first after an end. CLOSED in charter.
- P1-M4 (owner ruling 4): an under-16 result routes only to the blocked screen, writes nothing and sends nothing (invariant 10; QA-173).
- P1-M5 (REG-206, EU grade by item 49; [UK-PECR] Sch. A1): every device key P1 creates or purges has its storage exception on record, under DAN-032.
  - Keychain `com.kokonadahealth.session` (`mobile/KokonadaHealth/src/auth/session.ts:11`): tokens, the uid and the attestation. Sch. A1 4(2)(e)(i), strictly necessary.
  - Keychain `com.kokonadahealth.mmkvKey` (`mobile/KokonadaHealth/src/platform/mmkvBackend.ts:11`).
  - Legacy Keychain `com.kokonadahealth.jwt` (`mobile/KokonadaHealth/src/experience/profile/profileServices.ts:24`), purged at the first v2 boot.
  - MMKV `koko.onboarding.<uid>.seen`.
  - Legacy `koko.onboarding.seen` (`mobile/KokonadaHealth/src/onboarding/onboardingStore.ts:16`), purged.
- P1-M6 (REG-057): the chrome, the banner and the strip never change colour, order, wording or prominence because of an inferred state.
- P1-M7 (REG-048): the banner, the strip and the chrome rects never cover a LegalLinks row or a legal line on any page. (R2b) Nor the reader (`:461`).
- P1-M8 (REG-066; DEC-030): no analytics, telemetry or crash SDK.
- (R2b, new) P1-M9 (items 88 and 89; T3; REG-217): the in-app reader.
  - It makes no request (`:508`).
  - It shows each bundled document's version and date at its top, and the hosted address as selectable text.
  - It shows only approved text, under the RA-121 gate (`:64`).
  - The lab uses only the marked sample (`:510`).
  - [CUTOVER-BLOCKING: the documents]

MUST NOT
- P1-N1 (REG-217): `accountDeleted` never says "all your data", "everything" or "permanently erased everywhere". Logs, Sentry and provider copies are outside the 2xx.
- P1-N2 (owner rulings 1 and 4; (R2) item 72): no route, notice or string says "account" to a person who has not signed in, except `shell.notice.accountDeleted`. `shell.notice.sessionEnded` is worded without it. No string says "yet", or names or hints at an age threshold.
- P1-N3: the deep-link hold never carries an age fact.

### 4b. (R2, moved from round-1 P11 §4a) The age route
MUST
- P1-A-M1 (owner ruling 1; [US-FTC-FAQ] H.3, by choice; [IL-PPA-AGE] ¶14):
  - the age screen comes before the Google step;
  - no account, no request and no write before a passing result. (R2) Also none after a pass until `SIGNED_IN` (item 66; invariant 10).
  - (R2b) The sign-in adapter also refuses before the Google step without a pass (invariant 15 `:426`).
- P1-A-M2 (ruling 3; [US-FTC-FAQ] D.7, H.3):
  - month and year from everyone;
  - the fields are empty, with no default, no example and no placeholder date;
  - autofill is off.
  - (R2) The boundary month blocks (item 68; charter `:277`), and `yearBounds()` never reveals the threshold (`:279`).
- P1-A-M3 (rulings 2 and 3; [IL-PPA-AGE] ¶26(ד); [EU-EDPB-AGE] ¶20, ¶36):
  - only `{over16:true}` and a date are kept;
  - the month and year are cleared on submit and never logged (T1).
  - (R2) On the account, once recording is on, the item-80 consent record also holds the purpose, the text version, the language and the text hash. It never holds the month or the year.
  - (R2b) It is a User subdocument written once, at creation or at an existing account's first valid sign-in after recording is on, and erased with the account (items 86 and 90; §7 `:485-497`).
- P1-A-M4 ([IL-PPL] s.11, as [IL-PPA-AGE] ¶29 applies it; [EU-EDPB-AGE] ¶24):
  - the result enters the account database (ruling 2), so the notice on the age screen states: what is asked and why (with no threshold); what is kept and where; that answering is voluntary and what follows from not answering; and a link to the policy;
  - (R2) the purpose is "to check that the app is open to you" (item 71);
  - (R2) the controller and the privacy address are on this screen (item 78; `age.controller`);
  - (R2) the recipients of the account copy are covered once recording is on (REG-P1-R2-4). (R2b) Without the word "account" (REG-P1-R2b-4).
  - (R2b) The policy link opens the in-app reader (item 88), so following it keeps the fields, the tick and the age state (invariant 17 `:428`).
- (R2, new) P1-A-M4b (item 79; [IL-PPA-AGE] ¶34; GDPR Art. 7(2) and 4(11), by choice):
  - a separate explicit consent action, the F10 Checkbox, before Continue;
  - never pre-ticked, page memory only, cleared on submit and on unmount (charter `:302`);
  - its label is R and approved at M4 under (c);
  - the adapter ignores a submit without `consented` (`:303`).
  - (R2b) Tickable in the lab and at G11P, with nothing recorded before M4 (item 82).
  - (R2b) The hash covers `age.notice`, `age.controller` and `age.consent.label` as rendered (item 83), so any change to them bumps the version.
  - (R2b) The person is told before the tick that they may withdraw (REG-P1-R2b-2).
- P1-A-M5 (ruling 4; [EU-EDPB-AGE] ¶29):
  - the blocked screen is calm and stores nothing;
  - it has one line pointing to privacy@kokonada.com (item 22) in case the answer was a mistake.
  - (R2) CHANGED by item 76: the mistake line says that closing and reopening the app asks again, since nothing was kept. It is true only per REG-P1-R2-2. The contact row stays as the s.11 contact.
  - (R2b) CHANGED by item 81: the line's intent is that leaving this screen and coming back asks again, since nothing was kept (§8 `:559`). It must be true on every Android level shipped, which cutover runs 1 and 3 prove (`:633`, `:635`).
- P1-A-M6 (REG-217; [IL-CPL] s.2(א)):
  - every claim on these screens is true of the code at the cutover;
  - "with your account once you sign in" only once LG-B1-1 has landed and recording is on (item 69). (R2b) Worded per REG-P1-R2b-4.
- P1-A-M7 (REG-043, by choice; GDPR Art. 12(1)): 16- and 17-year-olds read these screens, so the language is plain enough for them, in English and in Hebrew.
- P1-A-M8 ([IL-ACC]; IS 5568 UNRETRIEVED):
  - the fields are named by their visible labels;
  - the invalid line is announced politely;
  - there is no time limit.
  - (R2) The checkbox's accessible name is its visible label.

MUST NOT
- P1-A-N1 ([US-FTC-FAQ] D.7; ruling 5):
  - no number, "minimum", "yet", "old enough" or "under/over";
  - no statement that features are unavailable below an age;
  - no threshold on the age screen or the blocked screen. (R2) That includes the consent label and the purpose line (item 71's wording names no threshold);
  - the age line on P11 is removed (ruling 5).
- P1-A-N2 (ruling 1; (R2) item 72): the word "account" never appears on the blocked screen, and appears on the age screen only in `accountDeleted` and to say where the result goes after sign-in.
  - (R2b) CHANGED by item 72's premise and §10 `:581`: on the age screen it appears only in the two end notices.
- P1-A-N3: no retry control and no "change your answer" (ruling 4). (R2) Item 76's line is the owner's chosen exception, as text only, with no control.
- P1-A-N4 (REG-057): nothing on these screens is tinted.
- (R2, new) P1-A-N5 (item 79; REG-035): the age consent box is never bundled with the terms, the privacy policy or any other consent. Ticking it is never taken as acceptance of anything on P11.

OPEN (each the owner's)
- (R2) P1-Q1 to P1-Q2 of round 1 are closed (items 69 and 66).
- (R2) P1-Q3 = REG-P1-R2-2: what resets the age state (owner question 1). (R2b) CLOSED by item 81.
- (R2) P1-Q4 = REG-P1-R2-3: do items 58 and 61 reach the age consent (owner question 2)? (R2b) CLOSED by item 82.
- (R2) P1-Q5 = REG-P1-R2-1: which text the hash covers (owner question 3). (R2b) CLOSED by item 83.
- (R2) P1-Q6 = REG-P1-R2-5: withdrawal of the age consent (owner question 4). (R2b) CLOSED by item 84.
- (R2b) P1-Q7 = REG-P1-R2b-1: the deferral while the chooser is open (covering note question 1).
- (R2b) P1-Q8: how existing users learn of a policy change, given the bundled text (item 89; covering note question 2).

## 5. BRANCH MAP
- (R2) P1-Q2 is closed (item 66, memory only). The branch "persisted before sign-in" is not taken.
- (R2) **P1-Q3, the reset (owner question 1):**
  - (a) The line names the action that resets: the line changes, the machine does not. It is true only where the evidence shows that action ends the process on API 30, 34 and 36. The shared-phone pass in memory remains.
  - (b) The machine resets on leaving the age route: ruling 4's "until the app closes" becomes "until you leave the screen". The pass cannot be inherited. Item 76's line is then true for Close and Back.
  - (c) A pass resets on leaving, and a block lasts until a real process end: the line names that end.
  - In every branch, P1-A-N3 holds: there is no retry control.
  - (R2b) Ruled: (b), by item 81.
- (R2) **P1-Q4, consent in the lab and at G11P (owner question 2):**
  - (a) Health consent only: the lab captures the ticked state with `age.consent.label` marked `proposed`, and G11P ticks the box. Nothing is recorded while item 69 holds.
  - (b) Every consent: the lab shows the box inert and marked "not in force", and the ticked state is proved in jest only. G11P stops at the age route until the cutover merges, so P11's G11P items (`charter P11 §10 :189`) and every later page's G11P wait for the merge.
  - (R2b) Ruled: (a), by item 82.
- (R2) **P1-Q5, the hash (owner question 3):**
  - (a) The label only: the record proves the sentence ticked, not what the person was told.
  - (b) The label plus `age.notice` and `age.controller`: the record proves the s.11 notice too, and any change to the notice bumps the version.
  - (R2b) Ruled: (b), by item 83. Its form is fixed in P11 C7, and the server refuses a mismatch (item 87).
- (R2) **P1-Q6, withdrawal (owner question 4):**
  - (a) Withdrawal leads to deletion of the account: the policy states it.
  - (b) An appended `withdrawn` row, and the next sign-in asks again.
  - (c) None offered: the policy states that the check is a condition of use. At EU grade this sits uneasily with Art. 7(3); see §9.
  - (R2b) Ruled: (a), by item 84. The pre-tick information is REG-P1-R2b-2.
- **The age screen's placement:** settled as P1 (P1-I B).
- (R2b) **P1-Q7, the chooser deferral (covering note question 1):**
  - (a) Defer as chartered: the reset waits for the Google step's outcome, and the residual (a leave from inside the chooser, then a cancel) is accepted.
  - (b) Any non-success outcome applies the deferred reset: no residual; every cancel asks the age question again, and cutover run 4's expectation becomes "age".
  - (c) A time bound on the deferral: a new DEC-087 value, the orchestrator's once the owner picks (c).
  - In every branch, a successful sign-in leaves the age state as `SIGNED_IN` already sets it (`:396`).
- (R2b) **P1-Q8, policy updates for older builds (item 89; covering note question 2):**
  - (a) Every policy version ships with an app version, and older builds are refused at sign-in: this needs a forced-update path (P1-G is not drawn; DEC-195's TASKS row). It is the only branch in which the bundled text is never out of date at sign-in.
  - (b) A launch notice driven by a policy version the server already returns (for example in `/me`), naming the hosted address: no new recipient, but the old text stays in the reader until the app is updated.
  - (c) Email from the privacy address: outside the app; a mailing duty and a record of who was told.
  - In every branch, the reader shows the document's own version and date (P1-M9), so it never presents old text as current without saying so ([IL-CPL] s.2(א); REG-217).

## 6. REGULATED SLOTS (OPS-522) and owner (c)
| Key | Duty | Held branch (F3-B) | On the cutover (c) list |
|---|---|---|---|
| `shell.notice.accountDeleted` | a data statement (REG-217, OD-8); (R2) "account" allowed (item 72) | yes, heldCopy, never collapses | yes |
| `shell.notice.sessionEnded` | none found; (R2) worded without "account" (item 72) | no (N) | listed as N, for completeness |
| `shell.notice.readingsRejected` | none found: it names no value, condition or state | no (N) | listed as N |
| (R2) `shell.unreachable.*`, `shell.offline.body`, `.retry`, `shell.reconnecting`, `shell.backOnline`, `shell.ending`, `shell.error.*`, `shell.nav.*`, `shell.link.notConnected` | none found (a truth duty about connectivity, not a privacy statement) | no (N) | no |
| (R2, moved) `age.title` | a neutral question (FTC D.7; PPA ¶29) | R | yes |
| (R2, moved) `age.notice` | the s.11 notice at the age step; item 71's purpose | R; budget EN ≤ 300, HE ≤ 330. (R2b) Proposed EN ≤ 320, HE ≤ 350 with the withdrawal clause; in the hash | yes |
| (R2, new) `age.controller` | s.11 controller and contact (item 78) | R. (R2b) In the hash | yes |
| (R2, new) `age.consent.label` | item 79's consent action; item 80's hashed text | R; `proposed` until M4. (R2b) In the hash; tickable in the lab (item 82) | yes |
| (R2, moved) `age.blocked.title`, `.body`, `.mistake` | neutrality; truth; redress; (R2) item 76. (R2b) `.mistake` per item 81 | R | yes |
| (R2, moved) `legal.privacyContact` = privacy@kokonada.com | s.11 contact | R (a new constant in `mobile/KokonadaHealth/src/legal/legalLinks.ts`, J18) | yes |
| (R2, moved) `age.hint`, `age.invalid.month`, `.year`, `.future`, `age.field.*`, `age.continue`, `age.blocked.close` | neutrality only | N | yes, so the owner sees the whole age screen |
| (R2b) the bundled documents `src/legal/documents/**` | the policy and the terms (items 88 and 89) | R, J18, (c); each an R key under the gate (`:64`) | yes |
| (R2b) the v2 privacy hint key (§7 `:517`) | truth: `PRIVACY_POLICY_HINT` "Opens in your browser" becomes false on v2 | R | yes |
| (R2b) `legal.reader.close`, the lab's sample document | none found | N (the sample is lab only and marked) | no |

Proposal, not approved, for the owner at M4 (carried):
- accountDeleted EN: "Your account was deleted."
- accountDeleted HE: "החשבון שלך נמחק."
- Once BE-122/BE-123's daily completion job exists (OD-8) and the 2xx can come before every part has finished, the true text adds: "If any part didn't finish, it is completed within a day." / "אם חלק כלשהו לא הסתיים, הוא יושלם תוך יום."
- At Y the 2xx is synchronous, so the short text is the one that matches.

(R2) PROPOSALS for the age route, none approved, all for M4 (EN / HE):
- `age.title`
  - EN: "When were you born?"
  - HE: "מתי נולדת?"
- `age.notice`, the recording-on build that M4 approves together with the switch (item 69). (R2b) Revised for REG-P1-R2b-2 and REG-P1-R2b-4, with no "account":
  - EN: "Kokonada asks everyone this before sign-in, to check that the app is open to you. Only a yes-or-no and today's date are kept, never your month or year: on this phone and, after sign-in, also with Kokonada. You don't have to answer, but Kokonada can't be used without one. You can withdraw later; the privacy policy explains how."
  - HE: "Kokonada שואלת את כולם לפני הכניסה, כדי לבדוק שהאפליקציה פתוחה עבורך. נשמרים רק כן או לא והתאריך של היום, אף פעם לא החודש או השנה: בטלפון הזה, ואחרי הכניסה גם אצל Kokonada. אין חובה לענות, אבל בלי תשובה אי אפשר להשתמש ב-Kokonada. אפשר לבטל בהמשך; מדיניות הפרטיות מסבירה איך."
  - The designer re-cuts against the proposed budget.
- `age.controller`
  - EN: "Kokonada, operated by ⟦his full name⟧ · privacy@kokonada.com"
  - HE: "Kokonada, בהפעלת ⟦שם מלא⟧ · privacy@kokonada.com"
- `age.consent.label` (budget proposal EN ≤ 120, HE ≤ 130)
  - EN: "I agree that Kokonada uses my answer for this check and keeps the result as described above."
  - HE: "אני מסכים/ה ש-Kokonada תשתמש בתשובה שלי לבדיקה הזו ותשמור את התוצאה כמתואר למעלה."
- `age.blocked.title`
  - EN: "Kokonada isn't available to you."
  - HE: "Kokonada אינה זמינה עבורך."
- `age.blocked.body`
  - EN: "Nothing you entered was kept."
  - HE: "שום דבר ממה שהזנת לא נשמר."
- `age.blocked.mistake` (R2b: item 81; true once cutover runs 1 and 3 pass)
  - EN: "If your answer was a mistake, leave this screen and open Kokonada again: it will ask again, because nothing was kept."
  - HE: "אם התשובה שלך הייתה טעות, אפשר לצאת מהמסך ולפתוח את Kokonada שוב: השאלה תופיע שוב, כי שום דבר לא נשמר."
- (R2b) the v2 privacy hint
  - EN: "Opens here in the app"
  - HE: "נפתח כאן באפליקציה"

## 7. LOCKED STRINGS
None of P1's own strings is locked. Bound read-only (J18):
- `PRIVACY_POLICY_LABEL`, `PRIVACY_POLICY_HINT`, `PRIVACY_POLICY_OPEN_FAILED` (`mobile/KokonadaHealth/src/legal/legalLinks.ts:18,21,25`), wherever P1's error fallback, chrome or (R2) age route hosts them. (R2) Their Hebrew twins come on the held branch (item 73). (R2b) On v2 surfaces `_HINT` and `_OPEN_FAILED` are unused and `PRIVACY_POLICY_URL` is shown as text in the reader (`:562`). v1 keeps its own hint until the cutover.
- (R2) privacy@kokonada.com (item 22), and the controller line's shape (item 28).

## 8. T9: open DECs and unrecorded rulings P1 presumes
- (R2) DEC-194 (items 1–6 and 21–80) is recorded at I: rulings 1–4 and items 66–80 no longer fire T9 by themselves.
- (R2b) Items 81–88 are recorded at J1b. Items 89–90 are ruled and await recording (`:152-155`).
- (R2) DEC-050 is still OPEN at `docs/design-v2/DECISIONS.md:83`, although DEC-149 and DEC-194 answer it (REG-P1-R2-6). (R2b) Item 85 rules that the records PR updates DEC-050, DEC-075, DEC-044 and DEC-056; T9 stands until that PR merges.
- DEC-087, OPEN: the thresholds and timeouts.
- DEC-088, OPEN: the seam set.
- DEC-090, OPEN: the splash budget through the handoff.
- DEC-094, OPEN: no touch-target exemptions.
- Non-legal entries may be ruled by the orchestrator under DEC-142. DEC-050 is the owner's.

## 9. THE COUNTER-CASE
- **The argument (carried):** B1 is lab-only and runs on fakes; no person's data is requested, so no s.11 duty and no truth duty attaches to anything P1 shows now.
  - What it must overcome:
    - The cutover is the same code, fed real ports, and the owner's ruling 12 lets a page into navigation only with final approved text in every regulated slot.
    - So the strings are written now for the moment they become live.
    - The duties above are design constraints today and binding at the cutover.
- **(R2) The argument (REG-P1-R2-2):** "close" in ordinary speech means swiping the app away, and most people who want to retry will do that, so the line is true enough.
  - What it must overcome:
    - Close on the blocked screen is the app's own control, and it does what Back does;
    - [AND-12] makes Back the same as Home on Android 12 and above;
    - a line that tells the person their own Close button resets, when it does not, is a statement about "השימוש שניתן לעשות … בשירות" ([IL-CPL] s.2(א)(4), REG-262 open on whether a free app is a transaction).
  - (R2b) Moot: item 81 made the machine reset on leaving.
- **(R2) The argument against item 79's basis, at EU grade only (item 49):** the age check would rest better on a legal obligation or a legitimate interest than on consent. GDPR Art. 7(4), with recital 43, presumes consent is not freely given where a service is made conditional on it, and the age step is a condition of use.
  - What it must overcome: Israeli law carries no such presumption (the owner's own framing of item 21, `DEC-194.md:62`). [IL-PPA-AGE] ¶34 contemplates consent where assurance rests on it. The owner chose consent knowingly (item 79). This is a note for a future EU version, not a v1 exposure.
- **(R2b) The argument for the deferral (REG-P1-R2b-1):** item 81's purpose is the next person on a shared phone. A person looking at Google's chooser has not left, so reading "background" as "leaving" is the ruling's own sense, and a literal reading would make sign-in impossible: every chooser would reset the pass it needs.
  - What it must overcome: the owner was asked about the one other background cause (item 88) and chose to remove it rather than exempt it. The residual leave from inside the chooser is exactly the harm item 81 named. A reading that keeps a pass across a real leave is his to accept, not the build's.
- **(R2b) The argument against a policy-update duty (P1-Q8):** the policy is published at its hosted address, which the reader names. Whoever wants the current text can read it, and the bundled copy is labelled with its version and date.
  - What it must overcome: s.11's notice ties to each request for data, and a returning user signs in again (ruling 2). If the bundled text is the only text the sign-in screen offers, an outdated copy is what the person is told at that request. At EU grade, Art. 13(3) asks for information before any further processing for a new purpose.

## 10. UNRETRIEVED
- The official PPL consolidation after Amendment 13. It would settle s.11's exact items. Open the Knesset PDF in a browser and search "פניה לאדם".
- Railway's log retention period. It would settle what the deletion leaves behind. The owner reads the Railway plan page.
- (R2) [IL-PPA-CONSENT], the gov.il page `consent-2026` (403 on 2026-11-24 and 2026-11-26). It would settle three things: consent as the basis for an age check, conditioning a service on consent, and withdrawal (P1-Q6). Open it in a browser from an Israeli connection. (R2b) It would also settle whether withdrawal through account deletion meets the Authority's position.
- (R2) [IL-PPA-AGE], verbatim and with its final status. It would settle ¶34 for item 79. gov.il, the age-assurance PDF in a browser.
- (R2) Emulator and real-activity evidence of which close actions end the process (REG-P1-R2-2). This is a fact, not a source: a capture on API 30, 34 and 36, owed at the cutover's G11e. (R2b) Now the six runs (`:632-639`) plus REG-P1-R2b-1's seventh.
- (R2b) The WP260 paragraphs on changes to the information and on its accessibility. They would settle the EU-grade notice duty for a policy update (P1-Q8) and for selectable-text links (G5 question b). edpb.europa.eu.

## 11. QUESTIONS FOR COUNSEL (the owner, DEC-190)
(R2) P1-Q3 to P1-Q6 and REG-P1-R2-6. Their Hebrew text is in the covering note's questions 1 to 5. (R2b) All answered by items 81–85. Open now: P1-Q7 and P1-Q8, the covering note's questions 1 and 2 at J2.

## 12. WHAT I AM NOT SAYING
- Not that P1 is compliant.
- Not that the UK or EU rules "do not apply". On the owner's stated fact they have no market in v1, and he chose EU grade.
- Not that "Your account was deleted." is approved. It is a proposal for M4.
- (R2) Not that item 76's line is false. On API 31 and above it may be false for Back, Close and Home, and the evidence decides that.
- (R2) Not that consent is the wrong basis for the age step. Item 79 is the owner's ruling, and §9 states what it must overcome at EU grade only.
- (R2) None of the age proposals is approved text.
- (R2b) Not that the chooser deferral is unfaithful to item 81. It is a reading he has not made.
- (R2b) Not that a bundled policy breaks s.11. The duty attaches to its truth at each request, and P1-Q8 is how that truth is kept.
## resilience-auditor
P1 · shell, boot machine, (R2) the pre-sign-in age step (`P1.age`, `P1.ageBlocked`, P1-I B), (R2b) the in-app legal reader route `P1.legalDoc`, ignition, session end, connection banner, deep links, error boundary — resilience constraint brief, round 2b @ ffc07a83436946ab6869fdee4f29a8140199e360 (round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

Roots: m/ = mobile/KokonadaHealth/; be/ = backend/ (repository-relative). Code lines are at Y unless marked "at I". (R2) "Charter" means docs/design-v2/pages/B1/P1/charter.md at I; (R2b) at J2. QA ids marked (p) are proposals while the registry is frozen; each needs a TASKS row. (R2) Pins and comments cite B1-RA-<n> (charter §0.4).

(R2) Inputs that bind:
- DEC-194 items 66 (memory only), 67 (every end clears), 68 (the boundary month blocks), 69 (recording off until M4), 71, 72, 76 (the mistake line), 78, 79 (the consent box) and 80 (the full consent record);
- (R2b) DEC-194 items 81 (leaving the age route resets: Back, Close, background), 82 (the box is tickable in the lab and at G11P), 83 (the hash covers the checkbox sentence, the notice and the controller line), 84, 86, 87, 88 (the policy and the terms open inside the app), 89 (as bundled offline text) and 90;
- DEC-195: P1-I B, P1-K B, P1-L B, P1-N A, late facts, X-LTR A, P1-P B, FY-2;
- (R2b) F-EXIT, open (charter §14; recommended A).

STATE MATRIX — shell
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160, QA-168(p) | loading: local facts reading | `boot` (native splash) only; no network before the route resolves; the route resolves while the API fake hangs forever | totality test; prodBootstrap local-first "/me never settles" |
| QA-168(p) | loading: Keychain or secure store hung | `boot` within the deadline, then a pre-sign-in route; tokens kept (non-destructive) | useBoot test with a never-resolving loadTokens |
| QA-106 | empty: no session | (R2) `P1.age`, `P1.ageBlocked` or `signIn` only; never onboarding, connect or main | totality inv 1 |
| QA-157 | partial: session, flags of another uid or unread | `boot` until the deadline, then fail toward onboarding, never main | totality inv 2 and the main rule |
| QA-019, QA-165(p) | stale: the stored record's uid ≠ the /me id | SESSION_DEAD before any socket, health, cold-lane or emit work; (R2, RA-137) then `boot` (ending), then `age{notice:'sessionEnded'}` | prodBootstrap local-first "mismatched record" |
| QA-007, QA-167(p) | stale: access token past the 15 min TTL (cold or warm) | one refresh, one reopen, (R2) no down banner past the grace period | shadow.socketStaleToken; cutover G11e TTL run |
| QA-007, QA-166(p) | offline cold start with a session | main; session kept; 0 mints, 0 Health Connect reads; (R2, P1-N A) the cause-neutral down banner after the grace period; Retry single-flight | prodBootstrap local-first offline; G11e airplane mode |
| QA-006 | offline → online flap | hysteresis; no "Back online." on the first connect; capped announcements; monotonic clock | connectionDisplay.test.ts seeded flap |
| RA-18 | (R2, P1-N A) no network, server unreachable, or 429 while the network is up | one cause-neutral down state (`shell.unreachable.*`); no key, glyph or copy claims "offline" | connectionDisplay.test.ts; a static check that `shell.offline.title` and `shell.offline.still` are absent from both catalogs |
| (R2, RA-136) | Try again inside the hold | retry failed, with 0 requests | connectionDisplay.test.ts with the hold fake |
| (R2, RA-136) | storm cap reached | down, plus exactly one /me probe | shadow.socketStaleToken deleted-account case |
| QA-174(p) | error: refresh dead mid-session | one teardown; the `sessionEnded` notice once, (R2, P1-K B) drawn by the age page from `route.notice`; Google sign-out; health lane stopped before resetWarm; (R2, item 67) age reset to unasked | shadow.sessionEndBridge; sessionTeardown race |
| QA-121 | error: render crash | PageErrorBoundary with catalog copy; no Error.message rendered or logged; splash hidden first; (R2, RA-135) on a tab, a pushed screen, a modal and at the root | PageErrorBoundary.test.tsx |
| QA-009-class | slow: /me, refresh or teardown slow | refresh bounded at 15 s (session.ts:28); (R2, C1) REST requests bounded at 15 s; each teardown step bounded at 1500 ms; the ending hold bounded | shadow.refreshNeverSettles; teardown deadline test; apiClient deadline test |
| QA-010, QA-035 | reduced motion / battery saver | route fade → fadeReduced; no frame callback at still; low tier under power save; an unanswered signal reads 'low' (m/src/design/v2/motion/useMotionPolicy.ts:27-28) | motion fake; the manifest records the observed tier |
| QA-013 | 200% font | no numberOfLines, adjustsFontSizeToFit or maxFontSizeMultiplier on nav labels or the banner; a font change at runtime does not strand the splash (P12 RA-25) | static check; cutover G11e font_scale 2.0 |
| QA-038, QA-088 | RTL | tabs and back mirror; banner text start-aligned; (R2) LTR comes from X-LTR | the harness refuses a capture whose requested and observed direction differ |
| QA-028 | width 320 dp | 48 dp targets; (R2, RA-139) the down banner and Try again fit | G11e 320 dp AVD |
| — | large screen (≥600 dp) | the 560 column; chrome rects via useChromeRects | G11e 600 dp AVD |
| (R2, RA-131) | strip | absent; above the NavBar on tabs; at the bottom of pushed screens and of modals with `useChromeRects().strip` clearance; hidden on `showsNowPlaying` | composition-root strip test; G11e |
| QA-017 | process death (any route) | a fresh module graph over the persisted record resolves the same route; no replayed link | jest.resetModules case; cutover G11e am kill + Recents |
| QA-169(p) | activity recreation (remount) | ignition once per process; the machine's facts kept (module store, invariant 12); splash hidden again if shown; (R2b, F-EXIT A) on a pre-sign-in root, a configuration recreation passes through the background and counts as an exit: asked again | ShellRoot remount test; cutover run 5 |
| QA-170(p), QA-120 | deep link cold, warm, signed out, malformed, replayed from history; (R2, RA-138) held through the age route | held through boot, delivered once on connect/main to its uid, dropped otherwise; the `shell.link.notConnected` notice on main | linking.test.ts; cutover G11e am start |
| QA-086 | back on a root / pushed / modal | root exits (BackHandler false); push pops; modal beforeRemove never prevented; (R2, RA-159) an exit from a pre-sign-in root resets age; (R2b, charter §9) the listener acts only while its root is focused, so back inside `P1.legalDoc` pops the reader and dispatches nothing | MainTabs tests; shadow.ageNoTrace exit cases |
| QA-103, QA-018 | blur / unmount of every route | teardown parity per route; 0 frame callbacks while blurred | ROUTE_FIXTURE per route (needs RA-13) |
| (R2b, items 88 and 89) | legal reader `P1.legalDoc` (privacy, terms; both languages; top, scrolled, end; font 2.0; RTL and LTR; offline) | a modal over whatever the machine resolves, never a machine route; 0 requests; no pressable inside the document; back and Close pop it to the same mounted screen with every fact unchanged; never under the down banner; a background while it is open on a pre-sign-in root applies the exit, and the return shows `age` with the reader dismissed | shadow.ageNoTrace reader case; the reader closure test (no network module, no `Linking`); navigation test "background exit with the reader open → age, reader gone"; cutover run 6 |

STATE MATRIX — age (R2, moved from P11 under P1-I B; charter §3, §6, §8)
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-173(p) | empty | the Well holds the hint; Continue absent (never disabled); no default value | age page test |
| QA-173(p) | partial: month only or year only | the hint; the IME done key does not submit | age page test; shadow.ageGate "incomplete" |
| (R2, item 79) | date valid, consent box unticked | the Well keeps the hint; 0 effects | age page test |
| (R2, item 79) | date valid, box ticked | Continue crossfades in, at most one Well change per 400 ms; (R2b, item 82) tickable in the lab and at G11P | age page test on the Well clock |
| (R2) | untick after valid; or the date edited to partial or invalid while ticked | Continue leaves; the box keeps its own state | age page test |
| QA-173(p) | invalid.month / invalid.year / invalid.future (FY-2) | one line at a time; nothing submitted | shadow.ageGate |
| QA-173(p) | valid + ticked → pass | `age: passed` in process memory; 0 KV writes, 0 Keychain writes, 0 requests, 0 logs carrying the input; fields and box cleared; (R2b, RA-154) with recording on, the attestation also carries `consent{version, language, hash}` for the rendered catalog, under the same zeros; with recording off, none | shadow.ageNoTrace; the attestation jest case (charter §12) |
| QA-173(p) | valid + ticked → block | `ageBlocked`; the same zeros; no "yet", threshold, retry or entered values; the item-76 mistake line, (R2b, item 81) worded "leaving this screen and coming back asks again" | shadow.ageNoTrace |
| (R2, item 79) | a submit without `consented` | 0 effects; age stays unasked | shadow.ageNoTrace |
| RA-127 | (R2b) a pure JS remount, no lifecycle transition | blocked, passed and the notice survive (module store, invariant 12) | shadow.ageNoTrace remount case |
| RA-127 | process death | blocked and passed reset to unasked | shadow.ageNoTrace isolateModules case |
| (R2, RA-159; R2b, item 81) | exit by Back on `age`, `ageBlocked` or `signIn`, by Close on `ageBlocked`, or the app going to the background on any of the three (with or without the reader over it) | `PRE_SIGNIN_EXIT{cause}`: age unasked, the attestation discarded, the notice cleared, before the default back handler runs | shadow.ageNoTrace exit cases; cutover runs 1–3 |
| (R2b, invariant 16) | a background while the Google step (Play services check included, RA-162) is in flight | deferred, never dropped: applied at the step's outcome if the app is still in the background then; never applied before a successful outcome installs (RA-163) | shadow.ageNoTrace deferral case; shadow.signInAttestation RA-162/RA-163 cases; cutover run 4 |
| — | with notice: sessionEnded, accountDeleted | drawn by the age page from `route.notice`, once; (R2, item 72) sessionEnded worded without "account"; (R2b) cleared by a pre-sign-in exit | totality "age carries notice"; copy guard |
| QA-013 | 200% font | fields, lines and the box reflow; no truncation; (R2b, P1-O condition) the label is never separated from its box | static check; G11e A-frames at 2.0 |
| QA-038 | RTL | month on the right, year on the left, LTR digits isolated | G11e |
| RA-44 | non-ASCII digits, pasted whitespace | normalised (\p{Nd} → ASCII), trimmed | shadow.ageGate |
| RA-44 | device clock wrong (1970, 2099) | (R2, charter §2) today floored at the committed date and capped at floor + 3 years; no adult blocked | shadow.ageGate |
| (R2, regulatory P11-2) | year bounds | `[trusted year − 120, trusted year]`, never the threshold | shadow.ageGate |
| — | offline | the age step needs no network; (R2b) the reader works offline too | shadow.ageNoTrace (0 requests) |
| — | width 320 / large | the fields keep their min widths | G11e |
| (R2, items 73 and 78; R2b, items 81 and 88) | privacy row, controller line, contact row | privacy opens `P1.legalDoc{doc:'privacy'}`, never `openURL`, and the page stays mounted; the contact `openURL` receives exactly the constant, and its trip to the background resets the age state (item 81; O-9 if G5 objects); contact open failed: OPEN_FAILED plus the address as selectable text; never canOpenURL | age page test; exact-string pin; LegalLinks test |

FAILURE MODES (id · severity · origin · where · what happens · fix · pin; (R2) status at I; (R2b) status at J2)
- RA-1 S0 · m/src/auth/authSession.ts:7-10,141-147 · (R2) CLOSED in charter (§2 C1: one record {v:2, access, refresh, uid, age?}, validated; §4 invariant 13). Pin owed: QA-165; prodBootstrap.test.ts over both ignitions, case "mismatched record → never main as A, 0 health requests, 0 emits".
- RA-2 S1 · (R2) CLOSED (C9 "the record goes with the tokens, so the age pass goes too"; TEARDOWN_DONE; item 67). Pin: sessionTeardown.test.ts "every end reason clears the record (uid and age result) before clearCurrentUser".
- RA-3 S1 · (R2) CLOSED (C9 clear scoped to the ended epoch; invariant 6). Pin: totality inv 6; a race test with a deferred disposePlayer and a sign-in inside the window.
- RA-4 S1 · (R2) CLOSED by item 66 and invariants 9 and 10. Pin: totality test (R2b: 3888 facts).
- RA-5 S1 (remainder) · m/src/net/apiClient.ts:47-49 · (R2) CLOSED in charter (C1 `sessionKept:true`). Pin: shadow.apiClient401.
- RA-6 S1 · FIXED @ m/src/auth/session.ts:25-41,76-80 and authSession.ts:163-166. Pin owed: shadow.refreshNeverSettles.
- RA-7 S1 · m/src/net/socketClient.ts:110 · (R2) CLOSED in charter (C4 "a tokenless connect() means not ready"; C5). Pin: shadow.tokenlessConnect (RED at Y).
- RA-8 S1 · FIXED @ m/src/auth/authSession.ts:101-111.
- RA-9 S1 · (R2) CLOSED in charter (C4 refusal recovery; LG-B1-2's `data.code` optional). Pin: shadow.socketStaleToken (RED at Y).
- RA-10 S2 · (R2) CLOSED by DEC-195 (late facts never re-route the running process). Pin: useBoot test with a deferred KV.
- RA-11 S0 · (R2) CLOSED in charter (C2: every QA-098 case over both ignitions). Pin: describe.each over both ignitions.
- RA-12 S2 · (R2) CLOSED in charter (C4: a planted dropped detach). Pin: shadow.socketListenerParity (R24:558-611, unchanged).
- RA-13 S1 · m/src/testing/teardown.ts:169-189,199 · (R2) STILL OPEN; the R2 charter does not name it, and verdict 0001:99 gives it to LE. Pin: teardown.test.tsx planted "a table route without a fixture fails". (R2b) STILL OPEN; the new `P1.legalDoc` modal route also needs its fixture.
- RA-14 S1 · the lab has no MainActivity or BootSplash · STILL OPEN as an evidence constraint (charter §0.2). Each owed hop is listed by id in gates.json (QA-031, QA-037) and proven at the cutover G11e. (R2b) The pre-sign-in exit-and-relaunch runs join that list (charter §0.2).
- RA-15 S2 · m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:20-26 at I · (R2) CLOSED in charter (§2 Native, LA). Pin: linking.test.ts; QA-170(p).
- RA-16 S2 · STILL OPEN. Pin: a linking table generated from the producer.
- RA-17 S2 · m/src/net/socketClient.ts:156,213,229 · STILL OPEN. Pin: connectionDisplay.test.ts.
- RA-18 S2 · (R2) CLOSED by P1-N A (one cause-neutral down state; charter §6, §8).
- RA-19 S2 · (R2) CLOSED in charter (C1: a 401 on the retried request ends the session as dead). Pin: shadow.apiClient401.
- RA-20 S2 · CLOSED (charter §4 precedence). Pin: a precedence table over all 6 orders.
- RA-21 S1 EXPOSED · (R2) CLOSED in charter (C9 `signOutProvider`, retiring deadList.ts:10). Pin: sessionTeardown.test.ts. The device half is G11P.
- RA-23 S2 · TopBar monogram · STILL OPEN. Pin: monogram.test.ts with Intl.Segmenter deleted; G11e on the Hermes release build.
- RA-24 S2 · (R2) CLOSED in charter (§3: a message is never rendered or logged). Pin owed: a marker message absent from the tree and from the console spies.
- RA-44 S2 (R2: moved from P11) · planned m/src/auth/ageGate.ts and m/src/pages/P1/age/ageInput.ts · (R2) CHANGED. The boundary month is ruled (item 68: it blocks). The charter splits the parser (FY-2's three invalid lines; `incomplete` is never invalid) from the evaluator (a boolean over a trusted today, floored and capped at floor + 3 years), and `yearBounds()` hides the threshold. Pin: shadow.ageGate (R2, below). (R2b) Unchanged.
- RA-45 S0 PRE-EXISTING · FIXED @ m/src/net/socketClient.ts:413-414. The repo-wide guard is owed: shadow.noVitalInLogs.
- RA-46 S2 PRE-EXISTING · be/app/routes/auth.js:11-17; be/app/middleware/rateLimiter.js:23-29 at I · STILL OPEN (LG-B1-2 is optional). Pin: backend test "refresh does not consume the sign-in budget".
- RA-47 S3 · FIXED.
- RA-48 S2 · (R2) CLOSED by X-LTR A, its own PR before any G8d (charter §0.2).
- RA-49 S3 · G9 madge on the judged head · STILL OPEN.
- RA-117 S1 PRE-EXISTING · m/src/auth/authSession.ts:135-139,203-207 · (R2) CLOSED in charter (C2: one subscription at ignition; dead → ENDED → SESSION_DEAD; cleared never starts another). Pin: shadow.sessionEndBridge; the cutover revoke capture (§12).
- RA-118 S2 · (R2) CLOSED in charter (C1: the ended epoch is captured before the bump). Pin: shadow.endedEpoch.
- RA-119 S2 PRE-EXISTING · (R2) CLOSED in charter (C1: a monotonic source for the hold and the storm window). Pin: shadow.refreshHoldClock.
- RA-121 S2 · (R2) CLOSED in charter (§0.3 statuses; the ROUTE_TABLE gate), with a gap (RA-158). Pin: shadow.regulatedSlots (R2, below). (R2b) The reader's route counts each bundled document as an R key under the same gate (charter §0.3).
- RA-124 S3 · (R2) CLOSED (charter §0.4).
- RA-125 S2 PRE-EXISTING · (R2) CLOSED in charter (§3 Avatar). Pin: shadow.noAvatarUrl.
- RA-127 S2 (R2: moved from P11) · (R2) CHANGED: invariant 12 adopted the module store and "a new process asks again". (R2b) CHANGED again by item 81. Every pre-sign-in exit resets. Under F-EXIT A a configuration recreation is an exit, so only a pure JS remount keeps the answer. This fails toward asking again and breaks no ruling. Pin: shadow.ageNoTrace remount case (pure JS) and cutover run 5 (the observed outcome recorded).
- RA-154 S1 (P1) INTRODUCED (R2) · item 80 missing from the charter · (R2b) CLOSED in charter:
  - §7 "The full age-consent record. O-7 is closed by item 80" (items 83, 86, 87, 90);
  - §2 age-consent wiring (recording on: `consent{version, language, hash}` from `src/legal/terms.ts` and the rendered catalog; off: none);
  - §3 Age result (`submit` gains `language`);
  - §4 `AGE_PASSED`, `Attestation`, invariant 10 (the triple under the same zeros);
  - REG-P1-R2-1: the device keeps only `{over16, on}` in the record.
  - Pin: the attestation jest case (charter §12); P11's shadow.signInAttestation and be shadow.ssoAttestation. NOT VERIFIED until they run.
- RA-158 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter (§0.3 "not opt-in"; §5 `regulatedKeys` required, typed from the page's `copy/keys.ts` R class and derived; §1 the derived-equality test with a planted undeclared key). Pin: shadow.regulatedSlots (R2, below).
- RA-159 S1 (P1) INTRODUCED (R2) · back, Close and Home kept `blocked` and `passed` in a living process · (R2b) CLOSED in charter by item 81:
  - §4 `PRE_SIGNIN_EXIT{cause}` (back, close, background, dispatched before the default handler) and `SIGN_IN_PENDING` with the background deferral;
  - invariants 12, 16 and 17;
  - §9 Back (focused-root listener; never prevented);
  - §8 the mistake line's new intent;
  - §12 cutover runs 1–6 on API 30, 34 and 36 from the launcher with no force-stop.
  - Pin: shadow.ageNoTrace (R2b, below); the age page test (Close and hardware back through the BackHandler fake). NOT VERIFIED until the six runs.
- RA-162 S2 (P2) INTRODUCED (R2b) · P11 charter §2 C7 ("raises `SIGN_IN_PENDING(on)` before the Google step"); P1 §4 ("the Google chooser and the Play services dialog put the app in the background"); m/src/auth/auth.ts:97-98 (`hasPlayServices`, then `signIn`).
  - What happens: §4 counts on the deferral covering the Play services dialog, but C7 ties the latch only to "the Google step". If the latch is raised between `hasPlayServices` and `signIn`, a Play services update dialog backgrounds the app with no pending flag. The exit applies, and the person returns from Google's own dialog to the age step with the pass and the tick gone.
  - Fix: C7 states that `SIGN_IN_PENDING(on)` is raised before `hasPlayServices` and lowered at the port's typed outcome, after `completeSignIn` (RA-163).
  - Pin: shadow.signInAttestation "B1-RA-162" (P11 block).
- RA-163 S2 (P2) INTRODUCED (R2b) · P1 charter §4 `SIGN_IN_PENDING(on|off)` ("off at its typed outcome"), invariant 16 ("leaves age at unasked unless it signed in"), `SIGNED_IN` ("completeSignIn without passed makes 0 requests").
  - What happens: the charter does not order the deferred exit against `completeSignIn`. If `off` is dispatched first on a success while the app is in the background (the person pressed Home during the exchange), the deferred exit sets `age:'unasked'`. `completeSignIn` then finds no pass and refuses, so a sign-in the server completed is discarded (the account exists, the client asks again). A later sign-in with that account is still fine, which bounds the effect.
  - Fix:
    - On a success, `SIGNED_IN` (with `completeSignIn`) runs first and `SIGN_IN_PENDING(off)` after it.
    - On any other outcome, `off` applies the deferred exit.
    - Invariant 16 states the order.
  - Pin: shadow.signInAttestation "B1-RA-163" (P11 block); the deferral cases of shadow.ageNoTrace (below).
- RA-165 S3 (P2) INTRODUCED (R2b) · charter §7 line 484 at J2 ("Whether the age consent also needs a consent record on the account once recording is on is O-7"), directly above the R2b line that closes O-7 · Two contradicting sentences in one section; a reader can implement the stale one. Fix: strike the R2 sentence, or mark it "(superseded by item 80)". Pin: none (hygiene).

STRESS CASES (write RED first where a defect is suspected)
- 20 foregrounds in 10 s with a refused token → ≤ 1 refresh per refusal, bounded opens, no logout.
- A deleted account (handshake refused forever, refresh succeeding, RA-19) → refreshes ≤ the storm cap (5 per 60 s), then down and (R2) exactly one /me probe; never an unbounded loop.
- Logout, SESSION_DEAD and ACCOUNT_DELETED in all 6 arrival orders → one teardown per epoch, the right notice once (RA-20, RA-118).
- A sign-in tapped while the teardown runs → impossible: `ending` holds `boot`; the teardown deadline releases it.
- A Keychain read landing after an age submit → discarded; the tokens are kept for the next launch.
- Clock jumps: wall clock back 2 h and forward 2 h during a hold, a banner grace or a notice window → no stretch and no early fire (RA-119, RA-17).
- A 429 with Retry-After 900, an HTTP date, a garbage value and none → hold ≤ 15 min; (R2) the one down state.
- A captive portal answering 200 HTML to /me and refresh → unavailable, session kept, no install.
- A process kill during the teardown → next launch: the record gone or intact, never half; the boot resolves.
- A deep link: 512/513 characters, a trailing slash, duplicate parameters, percent-encoded or uppercase forms, code/token/state anywhere including the fragment → dropped or a neutral notice; replay from Recents → nothing.
- Activity recreation via a font-scale or locale change mid-boot → one ignition, splash hidden; (R2b, F-EXIT A) on a pre-sign-in root the age facts reset, elsewhere they are kept.
- (R2, RA-159) Block, Close, relaunch; pass, back on sign-in, relaunch → asked, asked. (R2b) Block, font_scale 2.0 → asked again under F-EXIT A (run 5 records what is observed).
- (R2b, item 81) Pass, Home, return → age. Pass, open the chooser, cancel → sign-in. Pass, open the chooser, Home, cancel in the background → age on return. Pass, open the chooser, Home, the exchange succeeds in the background → signed in (RA-163).
- (R2b, RA-162) Pass, tap the Google button on an AVD whose Play services ask for an update → the dialog appears and is dismissed → still sign-in with the tick.
- (R2b, items 88 and 89) Pass, tick, open the terms, scroll to the end, back; then open the policy in airplane mode, back → sign-in with the tick, 0 requests, no background transition. Press back twice fast on the reader → first press pops, second exits with the reset.
- (R2b) The reader open on `signIn`, then Home, then return → `age`, the reader dismissed.
- (R2, item 79) 10 box toggles in 1 s with a valid date → the Well settles to the box's last state. A Continue press while the Well still shows Continue but the box is already unticked → 0 effects (the submit reads `consented` from the box at press time, never from the Well).
- (R2) An under-16 answer, then a second answer of 1990 in the same process → still blocked.
- (R2) Device clock at 1970-01-01 and at 2099 → floored and capped; an adult passes either way.

RED-FIRST TESTS (owned by P1)
1. (R2b) shadow.bootMachine.totality.test.ts (R2b, below: the fact space gains `signInPending`).
2. shadow.tokenlessConnect.test.ts (unchanged; P1/brief.md:492-558 at I).
3. shadow.socketStaleToken.test.ts (unchanged; :559-631).
4. shadow.socketListenerParity.test.ts (R24:558-611, unchanged).
5. shadow.endedEpoch.test.ts (unchanged; :632-671).
6. shadow.sessionEndBridge.test.ts (unchanged; :672-704). (R2) The subscription lives in C2's ignition, so the `bindSessionEnd` binding may adapt to it.
7. shadow.refreshHoldClock.test.ts (unchanged; :705-744).
8. shadow.apiClient401.test.ts (unchanged; :745-797).
9. shadow.refreshNeverSettles.test.ts (unchanged; :798-841).
10. shadow.noVitalInLogs.test.ts (unchanged; :842-898).
11. shadow.regulatedSlots.test.ts (R2, below).
12. shadow.noAvatarUrl.test.ts (unchanged; :921-941).
13. (R2, moved from P11) shadow.ageGate.test.ts (R2, below).
14. (R2, moved from P11) shadow.ageNoTrace.test.ts (R2b, below).
15. As R24 items 1–9 (prodBootstrap over both ignitions, sessionTeardown, linking, connectionDisplay, ShellRoot, PageErrorBoundary, MainTabs, monogram), unchanged in substance.
16. (R2) The age page test: the box gates Continue, the box is cleared on submit and unmount, Close and back dispatch the RA-159 exit, and the contact `openURL` gets the exact constant. (R2b) The privacy row calls `openLegalDoc` and never `openURL` (charter §12).
17. (R2b) The reader closure test: `LegalReader`'s closure imports no network module and no `Linking`, and a rendered document has no pressable node (charter §12).
18. (R2b) The attestation case: recording on → the triple for the rendered catalog; recording off → `{over16, on}` alone (charter §12).

EVIDENCE PLAN (DEC-192)
- jest at B1: the tests above, with real modules over the Q3 fakes.
- G11e at B1 (lab, fake ports; the manifest names the AVD, its API level and its GPU renderer):
  - the shell frames by the column rule at font 1.0, 1.5 and 2.0; 320 dp and ≥600 dp AVDs; LTR after X-LTR;
  - (R2) the age ask, consent box and IME states on API 30, 34 and 36, with 3-button and gesture navigation on 36; (R2b, item 82) with the box actually ticked;
  - the blocked state; with-notice frames;
  - (R2b) the reader over the age ask with the sample document, at 1.0 and 2.0, RTL and LTR, then back: the ask frame pixel-equal to before.
- G11e at the cutover (real activity, real ports, local evidence backend):
  - airplane-mode cold start; a cold start past the TTL; `am start -W` deep links (including one held through the age route);
  - `am kill` + Recents; "Don't keep activities"; font_scale 2.0 in the foreground; keyevent 4; TalkBack's own log;
  - a server-side family revoke mid-session, with logcat showing one teardown and the lane stopped (RA-117);
  - (R2b, RA-159) the charter's six runs (§12) on API 30, 34 and 36, from the launcher, no force-stop, plus the RA-162 Play services dialog and the RA-163 background success.
- G11P only (never from an emulator): the 50-transition leak loop, frame timing, cold start ≤ 1000 ms, a real network loss, a deep link on the release build, Google sign-in on the release client, the chooser after an involuntary end (RA-21); (R2b, item 82) the age box ticked on the way, nothing recorded server-side before M4.

FALSE-GREEN TRAPS
- An app-written announcement log proves the call was made, not that TalkBack spoke.
- jest.setup.js:130 makes BootSplash.isVisible resolve false.
- FakeApi ignores AbortSignal.
- Modern fake timers fake Date too.
- loginFlow.test.ts mocks `../session` whole (:35-38).
- A route-table navigator makes assertRouteManifest pass vacuously (RA-13).
- RA-11, RA-12, RA-13, RA-14.
- (R2) `am force-stop` proves a new process asks again; it says nothing about Close or back (RA-159).
- (R2) A mock imported at the top of a file that tests inside `jest.isolateModules` is a different instance from the one the code under test sees, so `not.toHaveBeenCalled()` passes vacuously. Require every mock inside the isolated scope.
- (R2) shadow.regulatedSlots passes on an empty route table; only its planted case carries the gate before the cutover.
- (R2b) A jest lifecycle fake proves the reducer, not that the reader opens without a background transition. Only run 6's log of AppState transitions proves that.
- (R2b) A deferral test that dispatches `SIGN_IN_PENDING` by hand proves the reducer, not where the adapter raises the latch. RA-162 and RA-163 are pinned through the adapter with the Google module's own mocks.
- (R2b) A totality space without `signInPending` (round 1's 1944) leaves half of the new fact space unchecked.

PROPOSED TESTS (P1) — m/src/__tests__/; read as untrusted; only fakes and import bindings may adapt. Unchanged sources are as listed above, verbatim at their lines in docs/design-v2/pages/B1/P1/brief.md at I (118e7fd).

=== shadow.bootMachine.totality.test.ts (R2b) ===
// RA-3, RA-4, RA-127, B1-RA-159 · QA-106, QA-157, QA-168 (proposed): P1's boot route machine (charter §4 at ffc07a8) is
// total over its fact space and holds invariants 1, 2, 6 and 9. (R2b) The space gains `signInPending` (3888 facts),
// which only defers an exit and never changes a route. RED until src/pages/P1/boot/bootMachine.ts exists. Only the
// import binding may be adapted; the fact names are the charter's.
export {};

import { resolveBootRoute } from '../pages/P1/boot/bootMachine';

type Facts = Parameters<typeof resolveBootRoute>[0];
type Flags = { uid: string; onboardingSeen: boolean; connectResolved: boolean } | null;
type Shape = { phase: string; session: string; uid: string | null; flags: Flags; age: string; endReason: string; signInPending: boolean };
const A = 'a'.repeat(24);
const B = 'b'.repeat(24);
const INTERACTIVE = new Set(['age', 'ageBlocked', 'signIn', 'onboarding', 'connect', 'main']);
const x = (f: Facts) => f as unknown as Shape;
const patch = (f: Facts, p: Partial<Shape>) => ({ ...(f as object), ...p }) as unknown as Facts;

function factSpace(): Facts[] {
  const out: Facts[] = [];
  for (const phase of ['reading', 'ready'])
    for (const session of ['none', 'active', 'ending'])
      for (const uid of [null, A, B])
        for (const flagsUid of [null, A, B])
          for (const onboardingSeen of [false, true])
            for (const connectResolved of [false, true]) {
              if (flagsUid === null && (onboardingSeen || connectResolved)) continue;
              const flags = flagsUid === null ? null : { uid: flagsUid, onboardingSeen, connectResolved };
              for (const age of ['unasked', 'passed', 'blocked'])
                for (const endReason of ['none', 'loggedOut', 'sessionEnded', 'accountDeleted'])
                  for (const signInPending of [false, true])
                    out.push({ phase, session, uid, flags, age, endReason, signInPending } as unknown as Facts);
            }
  return out;
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
    Object.freeze(o);
  }
  return o;
}

const ALL = factSpace();
const name = (f: Facts) => resolveBootRoute(f).name as string;

describe('shadow · P1 boot route machine · total, pure, and holding its invariants', () => {
  it("the space is the whole product of the charter's fact values (2·3·3·9·3·4·2)", () => {
    expect(ALL).toHaveLength(3888);
  });

  it('every fact set resolves to a named route without throwing, mutating or varying', () => {
    for (const f of ALL) {
      const frozen = deepFreeze(JSON.parse(JSON.stringify(f)) as Facts);
      const first = resolveBootRoute(frozen);
      expect(typeof first.name).toBe('string');
      expect(resolveBootRoute(frozen)).toStrictEqual(first);
    }
  });

  it('B1-RA-159: signInPending defers an exit and never changes a route', () => {
    for (const f of ALL) {
      if (x(f).signInPending) continue;
      expect(resolveBootRoute(patch(f, { signInPending: true }))).toStrictEqual(resolveBootRoute(f));
    }
  });

  it('local facts still being read hold the boot route', () => {
    for (const f of ALL) if (x(f).phase === 'reading') expect(name(f)).toBe('boot');
  });

  it('invariant 1 (QA-106): no active session, or no uid, never reaches onboarding, connect or main', () => {
    for (const f of ALL) {
      if (x(f).session === 'active' && x(f).uid !== null) continue;
      expect(['onboarding', 'connect', 'main']).not.toContain(name(f));
    }
  });

  it('invariant 6 (RA-3): while a session is ending, no interactive route shows, age and sign-in included', () => {
    for (const f of ALL) if (x(f).session === 'ending') expect(INTERACTIVE.has(name(f))).toBe(false);
  });

  it('invariant 9 (RA-4): sign-in shows only after the age step passed in this process', () => {
    for (const f of ALL) if (name(f) === 'signIn') expect(x(f).age).toBe('passed');
  });

  it('before sign-in, blocked gives ageBlocked and unasked gives age with the end notice', () => {
    let checked = 0;
    for (const f of ALL) {
      if (x(f).phase !== 'ready' || x(f).session !== 'none') continue;
      if (x(f).age === 'blocked') expect(name(f)).toBe('ageBlocked');
      if (x(f).age === 'unasked') expect(resolveBootRoute(f)).toStrictEqual({ name: 'age', notice: x(f).endReason });
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('an age fact never moves an active session with an identity (an answer never ends or opens a session)', () => {
    for (const f of ALL) {
      if (x(f).phase !== 'ready' || x(f).session !== 'active' || x(f).uid === null) continue;
      const base = resolveBootRoute(patch(f, { age: 'unasked' }));
      expect(resolveBootRoute(patch(f, { age: 'passed' }))).toStrictEqual(base);
      expect(resolveBootRoute(patch(f, { age: 'blocked' }))).toStrictEqual(base);
    }
  });

  it('invariant 2 (QA-157): onboarding only for an active session whose own flags say not seen', () => {
    for (const f of ALL) {
      if (name(f) !== 'onboarding') continue;
      expect(x(f).session).toBe('active');
      expect(x(f).flags).toMatchObject({ uid: x(f).uid, onboardingSeen: false });
    }
  });

  it('main only for the account the flags belong to, with onboarding seen and connect resolved', () => {
    for (const f of ALL) {
      if (name(f) !== 'main') continue;
      expect(x(f).phase).toBe('ready');
      expect(x(f).session).toBe('active');
      expect(x(f).flags).toStrictEqual({ uid: x(f).uid, onboardingSeen: true, connectResolved: true });
    }
  });
});

=== shadow.ageGate.test.ts (R2) ===
// B1-RA-44 · QA-173 (proposed); DEC-194 items 3 and 68. Moved to P1 (P1-I B). The evaluator src/auth/ageGate.ts (a
// normalised month and year plus a trusted today give a boolean; the boundary month blocks) and the page's parser
// src/pages/P1/age/ageInput.ts (FY-2: three invalid lines; partial input is incomplete, never invalid). RED until
// both land. Only the import bindings and export names may adapt.
export {};

import { isOver16, trustedToday, yearBounds, AGE_CLOCK_FLOOR } from '../auth/ageGate';
import { parseAge } from '../pages/P1/age/ageInput';

const TODAY = new Date(2026, 10, 15, 12, 0, 0); // 15 Nov 2026, device local time
const BOUNDS = yearBounds(TODAY);
const THREE_YEARS_MS = 3 * 366 * 24 * 3_600_000;

describe('shadow · B1-RA-44 · month and year against a trusted today', () => {
  it.each([
    ['born Oct 2010 (16 last month)', 10, 2010, true],
    ['born Nov 2010 (the boundary month, item 68: blocks)', 11, 2010, false],
    ['born Dec 2010', 12, 2010, false],
    ['born Jan 2011', 1, 2011, false],
    ['born Jan 1990', 1, 1990, true],
  ])('%s', (_l, month, year, expected) => {
    expect(isOver16({ month, year }, TODAY)).toBe(expected);
  });

  it('the year boundary in local time: Dec 31 23:59:59 versus Jan 1 00:00:00', () => {
    expect(isOver16({ month: 12, year: 2010 }, new Date(2026, 11, 31, 23, 59, 59))).toBe(false);
    expect(isOver16({ month: 12, year: 2010 }, new Date(2027, 0, 1, 0, 0, 0))).toBe(true);
  });

  it.each([
    ['month 0', { month: '0', year: '1990' }, 'month'],
    ['month 13', { month: '13', year: '1990' }, 'month'],
    ['letters in the month', { month: 'ab', year: '1990' }, 'month'],
    ['a three-digit year', { month: '5', year: '199' }, 'year'],
    ['a year below the 120-year floor', { month: '5', year: String(BOUNDS.min - 1) }, 'year'],
    ['a year after this one', { month: '1', year: String(BOUNDS.max + 1) }, 'year'],
    ['a later month of this year', { month: '12', year: '2026' }, 'future'],
  ])('%s is one invalid line, never a pass or a block', (_l, raw, reason) => {
    expect(parseAge(raw, TODAY)).toEqual({ kind: 'invalid', reason });
  });

  it.each([
    ['empty', { month: '', year: '' }],
    ['month only', { month: '5', year: '' }],
    ['year only', { month: '', year: '1990' }],
  ])('%s is incomplete: the hint, no invalid line', (_l, raw) => {
    expect(parseAge(raw, TODAY)).toEqual({ kind: 'incomplete' });
  });

  it.each([
    ['Arabic-Indic', { month: '٠١', year: '١٩٩٠' }],
    ['Persian', { month: '۰۱', year: '۱۹۹۰' }],
    ['full-width', { month: '０１', year: '１９９０' }],
    ['pasted whitespace', { month: ' 1 ', year: ' 1990\n' }],
  ])('%s digits normalise to the ASCII answer', (_l, raw) => {
    expect(parseAge(raw, TODAY)).toEqual({ kind: 'valid', month: 1, year: 1990 });
  });

  it('the trusted today is floored at the committed date and capped at the floor plus 3 years', () => {
    expect(AGE_CLOCK_FLOOR.getTime()).toBeGreaterThan(new Date(2026, 0, 1).getTime());
    expect(trustedToday(new Date(1970, 0, 1)).getTime()).toBe(AGE_CLOCK_FLOOR.getTime());
    expect(trustedToday(new Date(2099, 0, 1)).getTime()).toBeLessThanOrEqual(AGE_CLOCK_FLOOR.getTime() + THREE_YEARS_MS);
    expect(isOver16({ month: 1, year: 1990 }, trustedToday(new Date(1970, 0, 1)))).toBe(true);
  });

  it('regulatory P11-2: yearBounds is 120 years up to this year and carries nothing of the threshold', () => {
    expect(BOUNDS).toStrictEqual({ min: 2026 - 120, max: 2026 });
  });
});

=== shadow.ageNoTrace.test.ts (R2b) ===
// B1-RA-127, B1-RA-159 · QA-173 (proposed); DEC-194 items 4, 66, 67, 79, 81 and 88; P1 charter §4 invariants 10, 12,
// 16 and 17 at ffc07a8. An answer leaves no trace (no KV write, no Keychain write, no request, no log carrying the
// input); a submit without the tick does nothing; a pure JS remount keeps the answer; every pre-sign-in exit (back,
// close, background) resets it; a background while the Google step is in flight is deferred to its outcome and never
// lost; opening the policy or the terms is not an exit. Every mock is required inside the isolated registry: a
// top-level import would be another instance. RED until P1's age adapter, shell adapter and boot store land. Only the
// bindings may adapt: the modules and exports, the lifecycle report's name and the pending event's shape.
export {};

const LOGS = ['log', 'warn', 'info', 'error', 'debug'] as const;

function load() {
  const Keychain = require('react-native-keychain');
  const { MMKV } = require('react-native-mmkv');
  const { Linking } = require('react-native');
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const fetchSpy = jest.fn();
  (global as any).fetch = fetchSpy;
  const kv = jest.spyOn(MMKV.prototype as any, 'set');
  const logs = LOGS.map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
  const { ageAdapter } = require('../app/adapters/ageAdapter');
  const { shellAdapter } = require('../app/adapters/shellAdapter');
  const { bootStore } = require('../pages/P1/boot/useBoot');
  const zeros = () => {
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(kv).not.toHaveBeenCalled();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  };
  const submit = (a: { month: string; year: string; consented?: boolean }) => ageAdapter.submit({ language: 'en', ...a });
  const age = () => bootStore.getState().age as string;
  const report = (s: 'background' | 'active') => shellAdapter.lifecycle.report(s);
  const pending = (on: boolean) => bootStore.dispatch({ type: 'SIGN_IN_PENDING', on });
  return { submit, age, report, pending, ageAdapter, shellAdapter, openURL, logs, zeros };
}

afterEach(() => { jest.restoreAllMocks(); jest.clearAllMocks(); });

describe('shadow · QA-173 · the age step stores and sends nothing, and leaving it asks again', () => {
  it('an under-16 answer: blocked, zeros everywhere, and a second answer in the same process stays blocked', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, logs, zeros } = load();
      await submit({ month: '6', year: '2020', consented: true });
      expect(age()).toBe('blocked');
      await submit({ month: '6', year: '1990', consented: true });
      expect(age()).toBe('blocked');
      zeros();
      for (const s of logs) for (const call of s.mock.calls) expect(JSON.stringify(call)).not.toMatch(/2020|1990/);
    });
  });

  it('a passing answer: passed in memory, with the same zeros until sign-in', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, zeros } = load();
      await submit({ month: '1', year: '1990', consented: true });
      expect(age()).toBe('passed');
      zeros();
    });
  });

  it('item 79: a submit without the consent tick has no effect at all', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, zeros } = load();
      await submit({ month: '1', year: '1990' });
      await submit({ month: '6', year: '2020', consented: false });
      expect(age()).toBe('unasked');
      zeros();
    });
  });

  it('RA-127: a pure JS remount keeps the answer, and a new process asks again', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = load();
      await submit({ month: '6', year: '2020', consented: true });
      expect(require('../pages/P1/boot/useBoot').bootStore.getState().age).toBe('blocked'); // same graph, no lifecycle
    });
    await jest.isolateModulesAsync(async () => {
      expect(require('../pages/P1/boot/useBoot').bootStore.getState().age).toBe('unasked');
    });
  });

  it.each([
    ['a block, then Close', { month: '6', year: '2020' }, 'close'],
    ['a block, then back', { month: '6', year: '2020' }, 'back'],
    ['a pass, then back on sign-in', { month: '1', year: '1990' }, 'back'],
  ])('RA-159: %s: asked again', async (_l, answer, cause) => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, ageAdapter, zeros } = load();
      await submit({ ...answer, consented: true });
      expect(age()).not.toBe('unasked');
      ageAdapter.exit(cause);
      expect(age()).toBe('unasked');
      zeros();
    });
  });

  it.each([
    ['a block', { month: '6', year: '2020' }],
    ['a pass', { month: '1', year: '1990' }],
  ])('item 81: %s, then the app goes to the background: asked again', async (_l, answer) => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, report } = load();
      await submit({ ...answer, consented: true });
      report('background');
      report('active');
      expect(age()).toBe('unasked');
    });
  });

  it('invariant 16: a background during the Google step is deferred; back in front before the outcome, the pass stays', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, report, pending } = load();
      await submit({ month: '1', year: '1990', consented: true });
      pending(true);
      report('background'); // the chooser or the Play services dialog
      expect(age()).toBe('passed');
      report('active');
      pending(false); // a cancel, with the app in front
      expect(age()).toBe('passed');
    });
  });

  it('invariant 16: a deferred background is never lost: an outcome that lands in the background resets', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, report, pending } = load();
      await submit({ month: '1', year: '1990', consented: true });
      pending(true);
      report('background');
      pending(false); // a cancel or a failure while still in the background
      expect(age()).toBe('unasked');
    });
  });

  it('invariant 17 (items 88 and 89): opening the terms or the policy keeps the pass and never calls openURL', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit, age, shellAdapter, openURL, zeros } = load();
      await submit({ month: '1', year: '1990', consented: true });
      shellAdapter.links.openLegalDoc('terms');
      shellAdapter.links.openLegalDoc('privacy');
      expect(age()).toBe('passed');
      expect(openURL).not.toHaveBeenCalled();
      zeros();
    });
  });
});

=== shadow.regulatedSlots.test.ts (R2) ===
// B1-RA-121, B1-RA-158 · QA-177 (proposed); DEC-192 rulings 9 and 12; DEC-194 item 74. A route enters production
// navigation only when every regulated key its page renders is 'approved', and no route can leave a key out of its
// declared set (an optional `regulatedKeys` makes the gate opt-in). A reservedPlace that renders nothing has no key.
// While the route table holds no page (B1 is lab-only), cases 2 and 3 pass on an empty table; case 4 plants. Only the
// import bindings may adapt: the route table, the gate, the catalog status and each page's declared copy keys.
export {};

import { ROUTE_TABLE, acceptRoute } from '../app/routeTable';
import { REGULATED_KEYS, copyStatus } from '../app/copy/regulated';
import { PAGE_COPY_KEYS } from '../app/copy/pageKeys';

type Key = { key: string; cls: 'N' | 'R' };
type Route = { name: string; regulatedKeys: readonly string[] };
const declaredR = (name: string) =>
  ((PAGE_COPY_KEYS as Record<string, Key[]>)[name] ?? []).filter((k) => k.cls === 'R').map((k) => k.key).sort();

describe('shadow · B1-RA-121 / B1-RA-158 · regulated slots gate navigation', () => {
  it('the regulated set names the B1 slots', () => {
    expect(REGULATED_KEYS).toEqual(expect.arrayContaining(['legal.aiDisclosure.short', 'age.notice', 'age.consent.label', 'signIn.parental']));
  });

  it('every production route declares exactly the regulated keys its page renders', () => {
    for (const r of ROUTE_TABLE as readonly Route[]) expect([...r.regulatedKeys].sort()).toEqual(declaredR(r.name));
  });

  it('every regulated key a production route renders is approved', () => {
    const offending = (ROUTE_TABLE as readonly Route[]).flatMap((r) =>
      r.regulatedKeys.filter((k) => copyStatus(k) !== 'approved').map((k) => `${r.name}: ${k}`));
    expect(offending).toEqual([]);
  });

  it('planted: the gate refuses a proposed key and a route that leaves out a key its page declares', () => {
    const approved = () => 'approved' as const;
    const proposed = () => 'proposed' as const;
    expect(acceptRoute({ name: 'planted', regulatedKeys: ['age.notice'] }, { statusOf: proposed, declaredR: ['age.notice'] })).toBe(false);
    expect(acceptRoute({ name: 'planted', regulatedKeys: [] }, { statusOf: approved, declaredR: ['age.notice'] })).toBe(false);
    expect(acceptRoute({ name: 'planted', regulatedKeys: ['age.notice'] }, { statusOf: approved, declaredR: ['age.notice'] })).toBe(true);
  });
});

STABILITY: Read at J2, not run. #309 holds: the tri-state refresh, the bounded refresh, the epoch-guarded bootstrap, the Keychain issue-order chain and socket recovery as single-flight, each pinned by its own suite. (R2b) The R2b charter closes RA-154, RA-158 and RA-159 in design. RA-162, RA-163 (S2) and RA-165 (S3) are open, and none blocks. Every S0 and S1 pin is owed before G7. Accepted: F-EXIT A's over-reset on a configuration recreation, if the orchestrator rules A (charter §14).
