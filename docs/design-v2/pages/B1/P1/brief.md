## compliance-auditor
# P1 · Shell and system states, plus the pre-sign-in age route: compliance constraint brief (G1, R2, R2b)

Input SHA (R2b): ffc07a83436946ab6869fdee4f29a8140199e360. Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- (R3) Input SHA (M1): 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13. "(R3)" marks this round's changes. The round is limited to DEC-194 items 91–97 (item 98).
- Sources: my fetches of 2026-11-26 (verdict 0003's covering note). (R2) Nothing was re-fetched for R2. (R2b) One re-fetch: Play User Data policy (https://support.google.com/googleplay/android-developer/answer/10144311), 2026-11-26, for the in-app reader. (R3) One fetch: Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy), 2026-11-27, page dated "Last updated February 15, 2024", for the policy-changed notice. Nothing else was re-fetched.
- Charter (R2): `docs/design-v2/pages/B1/P1/charter.md` (round 2, input G 45a6c79). (R2b) The R2b revision, input J1b 2b1d03a3. (R3) The R3 revision, input L2 a12b6c2a, read at M1.
- Rulings (R2): `docs/design-v2/decisions/DEC-194.md` items 1–6, 21–80, and `docs/design-v2/decisions/DEC-195.md`. (R2b) DEC-194 items 81–88 (Rounds 12–14); items 89–90 as the R2b charter cites them (Round 15 of the primary record, not yet in DEC-194). (R3) DEC-194 items 89–98 as recorded at M1, and DEC-196 as the charter cites it. Items 99 and 100 as the dispatch states them (Round 19 of the primary record, not in DEC-194 at M1).
- (R2) Under P1-I B (DEC-195) the age route is P1's. Its compliance items are cleared here and only here (charter §1, §13).

## 1. External surfaces

| Surface | Detail at Y (R2: unchanged at I unless marked) |
|---|---|
| Endpoints, through ports only | GET /api/auth/me, POST /api/auth/refresh, GET /api/integrations/status; the `connection_error` socket event. No provider is called from P1. (R3) GET /api/auth/me gains the response field `policy:{version}`, as does the 200 of the sign-in exchange (T8, additive, omitted while null; charter §2 C10). No route, request or recipient is added, and no request is made before sign-in (item 97). |
| Deep link | `kokonada://integrations` on the exported MainActivity (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:62-84`) |
| Injected strip | the F10 NowPlayingStrip (B2). It shows Spotify cover art and metadata while Spotify plays. In the B1 lab it is FakeStrip. (R2) Under P1-L B it reaches every main-group screen unless the route sets `showsNowPlaying` (charter §5, §6 Strip). |
| Age route `age` / `ageBlocked` | the pre-sign-in screen (DEC-194 items 1–5 and 66–79). It holds the privacy-policy link and the ⟦privacy contact⟧ link. (R2) New: the consent Checkbox `age.consent.label` (item 79); the controller line `age.controller` (item 78); the Hebrew twins of `PRIVACY_POLICY_*` (item 73); the end notice drawn by the age page (P1-K B). (R2b) The privacy row opens the in-app reader `P1.legalDoc{doc:'privacy'}` (items 88, 89). Every pre-sign-in exit resets the age state (item 81). (R3) A cancel or an error of Google's own step also resets it and lands here; when it settled in the foreground, the age page draws the N line `shell.notice.signInIncomplete` above the question (items 91, 94 and 95; charter §3, §4). On the age ask, the ⟦privacy contact⟧ is selectable text inside `age.controller`; the tappable row remains on `ageBlocked` only (charter §3). |
| (R2b) Legal reader `P1.legalDoc` | a modal over the boot group, shared with P11, P9 and P14. It shows the bundled approved privacy policy or terms, offline. It makes no network request, has no WebView, no Custom Tab and no tappable link, and shows the hosted address as selectable text (charter §2, §3, §7). (R3) Its top line always says where the current text is, through the R key `legal.reader.online` (item 97). The document reaches it through an injected resolver and the address through a route prop (charter §2, §5). |
| (R3) Policy-changed notice | on `main` only, with an active session (items 92, 96 and 97; item 100 per the dispatch). It shows the R key `shell.notice.policyChanged` with the bound `PRIVACY_POLICY_URL`, and a dismiss. A link is allowed there: `openURL` receives exactly that constant. It never shows before sign-in, on the splash or over the reader (charter §3, §5, §7). |
| (R3) Policy device key | one per-account integer: the last policy version whose notice the person dismissed. It is written only at a dismissal and removed at account deletion (charter §2 C9, C10). It never leaves the device, and no server field exists for it (item 96). |
| OS permissions | none requested by P1. The manifest declares no POST_NOTIFICATIONS (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:4-33`). |
| Marks | none drawn by P1 itself. Provider names appear only as deep-link values. |
| Stored or streamed | nothing provider-sourced is stored by P1. The avatar is a monogram, never a remote photo. (R2) Charter §3 pins `shadow.noAvatarUrl`. |
| (R2) Age result off-device | nothing before `SIGNED_IN` (item 66). Nothing at all while `AGE_ATTESTATION_RECORDING` is off (item 69). Once it is on, a full consent record goes on the account (item 80). (R2b) A User subdocument `ageConsent{purpose, version, language, textHash, at}`, written once, at account creation or at an existing account's first valid sign-in after recording starts. The server refuses a hash that is not the approved one (items 86, 87, 90; charter §7). The device keeps only `{over16, on}`. |

## 2. MUST

- **M1 · CMP-010.** No Spotify content plays without cover art and metadata on screen. Source: Spotify Developer Policy II.5, "there shall be no playback of Spotify Content without showing relevant cover art and metadata in your SDA".
  - (R2) **CLOSED in plan** by DEC-195 P1-L B. Charter §5 adds the strip to the pushed and modal `screenLayout`s. §6 Strip has absent, tabs, pushed, modal and `showsNowPlaying` states. §12 has the strip captures. §1 has the strip invariant in `src/app/__tests__/`.
  - The conditional HALT for option A does not arise.
  - Proof still owed: the composition-root test that every main-group route without `showsNowPlaying` mounts the strip while a track plays, and the §12 captures.
  - (R3) The policy notice sits in the shell's notice slot on `main` (charter §5). It never covers the strip slot. The §12 notice captures show it with FakeStrip present.
- **M2 · CMP-002 and CMP-008, on the strip P1 hosts.** The injected strip carries Spotify attribution with the logo. Source: Spotify Design Guidelines, "you must always attribute content from Spotify with the logo". Its cover art and metadata are accompanied by a link back to the item. Source: Policy II.4.2, metadata and cover art "must be accompanied by a link back to the applicable album, content or playlist on the Spotify Service"; DEC-193.
  - A tap that only pushes P3 is not a link back.
  - (R2) **CLOSED for P1** by charter §3 Strip: P1 defines the slot only, and the tap and the link-back belong to B2 G8-6. It binds the B2 component at G8-6, and binds P1 at the cutover.
- **M3 · CMP-037.** The lab's FakeStrip and every lab fixture use made-up titles, artists and art, labelled as lab content. They carry no Spotify, YouTube or Garmin mark and no real metadata. (R2b) The same goes for the reader's lab document `sampleLegalDoc.ts`: marked "SAMPLE · not the policy", with no real policy text and no provider name. (R3) The sample passes a reserved example-domain address to the reader (charter §7 Lab; P1-D10). The lab's policy-notice scenes follow the same rule: see R3-3.
- **M4 · CMP-110.** Every boot route applies the system-bar and cutout insets. None of these is ever under a system bar at any font scale or scroll position: the age route's privacy link, its ⟦privacy contact⟧ link, Continue and Close, and (R2) the consent Checkbox and the controller line. Source: Android 16 behaviour changes, "For apps targeting Android 16 (API level 36), R.attr#windowOptOutEdgeToEdgeEnforcement is deprecated and disabled, and your app can't opt-out of going edge-to-edge." The target is 36.
  - (R2) In plan: charter §12 captures the age ask and IME states on API 36 with 3-button and gesture navigation, plus API 30 and 34. The evidence is owed.
  - (R2b) The reader's top line (version, date, hosted address), its Close and its last line join that list. They are captured at 2.0 on API 36 with the sample document.
  - (R3) **CLOSED in plan** for the reader: charter §12 adds the reader on API 36 with 3-button and gesture navigation, the top line with Close and the last line above the inset (P1-D4). The sign-in-incomplete line and the policy notice join the list: neither is ever under a system bar.
- **M5 · CMP-111.** No code depends on `onBackPressed` or on intercepting KEYCODE_BACK. Back on a root, including `age` and `ageBlocked`, exits the app. Back on a modal or disclosure means "no". Source: Android 16, "onBackPressed is not called and KeyEvent.KEYCODE_BACK is not dispatched anymore", with predictive back-to-home on by default.
  - RN 0.86 (`mobile/KokonadaHealth/package.json:22`) with react-native-screens 4.25.x on target 36 is UNVERIFIED.
  - Proof: the G11e API 36 back logs (push and pop, modal dismiss, root exit) on the lab RootStack scene, then keyevent 4 on the real activity at the cutover.
  - (R2) Charter §9 and §12 make the API 36 logs mandatory. The plan is absorbed, and the behaviour stays UNVERIFIED until the logs exist.
  - (R2b) Charter §9: on the three pre-sign-in roots, back first dispatches `PRE_SIGNIN_EXIT` and then returns false. It is never prevented. Back in the reader pops it (`beforeRemove` observed, never prevented). COMPLIANT in plan.
  - (R3) Back on `signIn` while a sign-in is pending does the same and also abandons the attempt (charter §9). It is still never prevented. COMPLIANT in plan.
- **M6 · CMP-112.** Every route has a large-screen layout at sw600dp or more. Source: Android 16, "orientation, resizability, and aspect ratio restrictions no longer apply on displays with smallest width >= 600dp". The temporary opt-out "won't apply when targeting API level 37". Do not rely on `PROPERTY_COMPAT_ALLOW_RESTRICTED_RESIZABILITY`. Proof: an AVD at 600 dp or more (charter §6 closing line).
- **M7 · CMP-079 and CMP-115.** P1 and the age route request no OS permission and declare no POST_NOTIFICATIONS. No push token is sent. (R3) The policy notice is an in-app line, never an OS notification.
- **M8 · CMP-133.** System copy never blames or disparages a provider, and never implies a tie to one. Source: Policy II.1, do not "imply or suggest any endorsement, tie-in, co-branding or promotion by Spotify".
  - `shell.link.notConnected` stays provider-neutral.
  - If a provider name ever enters a notice, it is bidi-isolated in its official Latin form (CMP-130).
  - (R3) `shell.notice.signInIncomplete` names no provider and no cause (charter §8, §10). COMPLIANT in plan.
- **M9 · CMP-098.** No copy states a capability or a state the app cannot know.
  - (R2) **CLOSED** by DEC-195 P1-N A and charter §8: one cause-neutral down copy, and `shell.offline.title`, `.still` and the offline state removed.
  - `shell.unreachable.*` is true as written.
  - `docs/SCREENS.md:44` ("cached content; the music never stops") is false and must not be carried into any v2 copy.
  - (R2) The new N key `shell.ending` (charter §8) must be true after both a logout and an involuntary end. "Signing out…" fails that test. G5 confirms the designer's wording.
  - (R2b) `PRIVACY_POLICY_HINT` ("Opens in your browser") is false on v2 surfaces, because the reader opens in the app. It is not used there, and a v2 hint key goes on the held branch (charter §7, §8). COMPLIANT in plan.
  - (R3) Three new strings fall under this rule:
    - `shell.notice.signInIncomplete` must be true after a cancel and after a Google-step error alike (item 95; item 99 per the dispatch). "Not completed" is true of both. It never says the person cancelled.
    - `shell.notice.policyChanged` is true only when the page at the hosted address already carries a version newer than the bundled one. See M19 b and R3-1.
    - `legal.reader.online` never calls the bundled text the same as the online one (charter §7, §10). COMPLIANT in plan.
  - (R3) The v2 hint key is `legal.reader.hint` (charter §8).
- **M10 · CMP-141, plus Play Deceptive Behavior and Apple 2.5.19.**
  - Page lab code lives only under `mobile/KokonadaHealth/src/design/lab/pages/P1/`, which `mobile/KokonadaHealth/scripts/lab/importGraph.mjs:95` and `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs:54,76` already cover.
  - A static test fails on any `lab/` directory under `mobile/KokonadaHealth/src/pages/`.
  - Before the cutover, no release bundle built from `mobile/KokonadaHealth/index.js` contains any `mobile/KokonadaHealth/src/pages/**` module (OPS-506, proven on a planted import).
  - Source, Play: "don't include any hidden, dormant, or undocumented features within your app". Source, Apple 2.5.19: "Don't include any hidden, dormant, or undocumented features in your app".
  - (R2) **CLOSED in plan** by charter §0.2 (X1-B, DEC-195; the OPS-506 release proof on every batch PR). The proof is owed at G13.
  - (R3) `fakePolicyPort.ts` is a lab file under the same directory and the same guard (charter §1).
- **M11 · CMP-027 and CMP-094, on the age route.** The route blocks the whole app, and so the Spotify Platform, for anyone the age answer marks as under the minimum. Source: Policy III.8, "Do not build products and services which are targeted to children. If you have actual or suspected knowledge that specific people using your SDA or online service are children, you must block the use of the Spotify Platform for those people." The route's look carries no child-appeal styling (Play target audience: listings may be rejected when "youthful animation and young characters" suggest children).
  - (R2) The boundary month blocks (item 68; charter §2 Age contract). This is the stricter reading and complies.
  - (R2) See R2-5 for the item-76 mistake line.
  - (R2b) Item 81 shortens the block: it lasts until the person leaves the screen, not until the process ends (charter §4 invariant 12). R2-5 is CHANGED accordingly (§7c).
  - (R3) Items 91 and 94 tighten the gate: a pass no longer survives a cancel or an error of Google's own step, in the foreground or the background (charter §4 invariant 16). One stated bound remains: a person who leaves during the exchange and returns before it fails keeps the pass, for at most the 15 s exchange deadline. No provider rule is engaged while Spotify is dormant (item 34). R2-5 stays carried.
- **M12 · CMP-026 and CMP-081, on the age route.** The hosted privacy-policy link shows on the age route before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA"; Play Health Content and Services, "a privacy policy link or text within the app itself".
  - The link opens through `openURL` only.
  - It never pre-fills or appends anything.
  - (R2) **CHANGED:** no longer conditional on P1-I, because DEC-195 rules P1-I B.
  - (R2) The Hebrew twins of `PRIVACY_POLICY_*` (item 73) open the same single address as the English ones. `legalLinks.test.ts` pins this equality too.
  - (R2b) **CHANGED by DEC-194 items 88 and 89.** On v2 surfaces the policy opens through `ShellPorts.links.openLegalDoc('privacy')` only, as bundled text in the reader, never through `openURL`.
    - Source, Play User Data (re-fetched for R2b): "a privacy policy link or text within the app itself." Bundled text meets the in-app half, and meets "display" under Spotify V.12.
    - The reader opens nothing external. The hosted address shows as selectable text.
    - The bundled document is the approved text of the rendered language (EN or HE).
  - (R3) The policy notice is the one v2 place that may open the hosted page, and only with a session. Its address is the same single address: `openURL` receives exactly `PRIVACY_POLICY_URL`, with nothing appended (charter §7). The address equality of CMP-081 therefore covers the notice too.
- **M13 · Data minimisation on the age route.** The ⟦privacy contact⟧ link is a bare `mailto:` (or https) with no query, subject or body. Nothing entered, no month or year, and no device or account identifier goes into it. The entered values never reach a log, the clipboard or autofill.
  - Source: Google API Services User Data Policy, "Don't request access to information that you don't need"; CMP-089's consistency rule.
  - An under-16 answer makes 0 requests and 0 writes (QA-173).
  - (R2) **CLOSED in plan** by charter §3 Contact row (exact-string jest pin) and §4 invariant 10.
  - (R2) The controller line (item 78) uses the same bound constants, ⟦controller⟧ and ⟦privacy contact⟧, with nothing appended.
  - (R2b) The consent triple (version, language, hash) is held to the same zeros until `SIGNED_IN` (charter §4 invariant 10). Opening the contact resets the pass (item 81). No store or provider rule bears on that; the choice is regulatory's (O-9).
  - (R3) **CHANGED.** On the age ask the contact is selectable text inside `age.controller`, so the ask makes no `openURL` call for it. The tappable row and its exact-string pin bind `ageBlocked` only (charter §3; O-9 answered at G5). The policy notice keeps the same zeros: no request and no key write before `SIGNED_IN` (invariant 10). The sign-in-incomplete line carries nothing the person entered.
- **M14 · CMP-089, the Data safety form.**
  - The month and year never leave the device. Play defines "Collect" as "transmitting data from your app off a user's device", and data "only processed locally on the user's device and not sent off device does not need to be disclosed".
  - (R2) **CHANGED** by items 66, 69 and 80:
    - nothing leaves before `SIGNED_IN`;
    - nothing is recorded while `AGE_ATTESTATION_RECORDING` is off;
    - once it is on, the account holds a full age-consent record: purpose, text version, language and text hash.
  - That record, and the terms version and time (item 33), are collected data. The Data safety answers must list them, in the category that regulatory and the owner choose, before any Play upload, under owner (c).
  - The R2 charter has not absorbed item 80: see R2-1.
  - (R2b) **CLOSED in the charter** (P1 §2 age-consent wiring, §4, §7, §15; P11 C7, LG-B1-1, the `PRIVACY_DECLARATIONS.md` change). Still owed at the first upload: the Data safety answers for `ageConsent`, `ageAttestation` and `termsAcceptance`. Source, Play User Data: the Data safety section "must consistently match your app's privacy policy disclosures."
  - (R3) The policy device key is processed on the device only and is never sent, so by the definition quoted above it needs no Data safety entry. That holds only while it is never sent. `policy.version` on the response is not user data. The answers owed at the first upload now also cover the language of `termsAcceptance` (item 93; P11).
- **M15 · CMP-102.** No OAuth runs in a WebView. P1 opens no auth surface itself. (R2b) The reader uses no WebView either (item 89).
- **(R2) M16 · The age consent action (item 79).** A separate Checkbox before Continue. It is never pre-ticked (charter §10). It sits in page memory only and is cleared on submit and unmount (§3). A submit without `consented` makes 0 effects (§3 Age result). Its label is R, approved at M4 with (c).
  - No provider mark and no provider name appear on it.
  - COMPLIANT in plan.
  - (R2b) Item 82 makes it tickable in the lab and at G11P, with nothing recorded server-side before M4. No compliance effect.
- **(R2) M17 · The controller line and the Play developer identity (item 29).** At the first Play upload, the controller name shown by `age.controller` and in the policy must match the name on the Google Play developer account (DEC-194 item 29). No account exists yet. See R2-6.
  - (R2b) CLOSED as carried (charter §8 Carried).
- **(R2b) M18 · The in-app legal reader (DEC-194 items 88 and 89).**
  - a. **One text (R2b-3).** Each bundled document comes from the same source as the hosted page. Every release build bundles the same version and date as the hosted page at upload, and G12F compares them. No server-side change that alters a disclosure goes live before both the hosted page and a release carrying that version are live. Source, Play User Data: the Data safety section "must consistently match your app's privacy policy disclosures".
    - (R3) **CLOSED in the charter** as checks: §12 lists the three cutover checks (P1-D6), and C10's parity pin keeps the bundled privacy version equal to `PRIVACY_POLICY_VERSION` at every commit. The order of a later version bump is R3-1.
  - b. **Hosted URL stays canonical.** The Play Console field and the OAuth consent screen name the hosted address, which is "available on an active, publicly accessible and non-geofenced URL (no PDFs)" and "non-editable". The reader's top line always shows the version, the date and that address.
    - (R3) The top line also says that the current text is at that address (`legal.reader.online`, R; item 97). It serves a person who has not signed in, without a request.
  - c. **No new recipient (T3).** No network request, no WebView, no Custom Tab, no `Linking`, no new dependency (charter §7, §12 Jest). COMPLIANT in plan.
  - d. **Typeface (R2b-2, CMP-122).** No document text renders in Bellefair unless the U+05F4 guard covers `src/legal/documents/**` with a planted control. Otherwise all reader text, headings included, is Heebo, pinned statically.
    - (R3) **CLOSED in plan:** the reader's closure renders no voice-role text, pinned by jest with a planted control (charter §7 Typeface, §12; P1-D5).
  - e. **Provider duties inside the documents (R2b-4).** Whether selectable text meets a provider's "link" duty (YouTube's reference to Google's privacy policy under III.A; the Garmin protections, CMP-065) is UNVERIFIED. It is dormant while YouTube is sealed and Garmin is closed, and is re-checked before either opens.
  - f. (R3) **Labelling (P1-D7).** Source, Play User Data: "Clear labeling as a privacy policy (for example, listed as "privacy policy" in title)." The bundled privacy document's title contains "Privacy policy" and its Hebrew twin, pinned on the held branch (charter §7 Labelling). CLOSED in plan.
- **(R3) M19 · The policy-changed notice (DEC-194 items 92, 96 and 97).**
  - a. **Our own backend only.** The version rides on GET /api/auth/me and on the exchange 200. No new recipient, no new request, and nothing before sign-in (charter §2 C10). T3 does not fire; T8 does. COMPLIANT in plan.
  - b. **True when shown (CMP-098; R3-1).** The notice says the policy changed and gives the hosted address. That is true only if the page at that address already carries the newer version when the server starts returning it. Source, Google API Services User Data Policy: "Your Privacy Policy and all in-product privacy notifications should be accurate, comprehensive, and easily accessible."
  - c. **A notice is not a consent (R3-2).** Source, Google API Services User Data Policy, as the fetch returned it in segments: "If you change the way your application uses Google user data, you must notify users" … "prompt them to consent to an updated privacy policy before you make use of Google user data" … "in a new way or for a different purpose than originally disclosed." The notice meets "notify". It does not prompt for consent, and the charter rightly forbids wording that implies acceptance. So a policy version that changes how the Google name, email address or account ID is used needs a consent prompt before the new use starts, and cannot rest on this notice.
  - d. **The link.** With a session only. `openURL` receives exactly `PRIVACY_POLICY_URL`. It never opens the in-app reader, which holds the older text (charter §7).
  - e. **Placement.** On `main` only. Never over the strip slot, a legal line or the reader, and never blocking use (charter §5, §10).
  - f. **Cutover.** The first build anyone receives carries the mechanism, and the notice capture joins CMP-026's closure evidence (charter §7, §12, §13). CLOSED in the charter.
  - g. **Lab.** A fake port and the sample marker. The address in lab scenes is a reserved example one (R3-3).
- **(R3) M20 · The sign-in-incomplete line (DEC-194 item 95).** From compliance's side, N is acceptable on these conditions, all in charter §8 and §10:
  - no "account", no threshold and no hint of age (N5);
  - no provider name, no cause and no error kind (M8);
  - one wording for a cancel and for a Google-step error (item 99 per the dispatch);
  - it is drawn by the age page in the end notice's place, and no timer clears it.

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

  It must not show "account" either, except in the two end notices (item 72: `shell.notice.accountDeleted` may say it, and `shell.notice.sessionEnded` is still worded without it). The item-76 mistake line ("closing and reopening the app asks again") is the owner's ruling and is allowed. It is not a retry control. (R2b) Its intent is now "leaving this screen and coming back asks again" (item 81; charter §8), and it remains allowed. (R3) The sign-in-incomplete line is not an end notice: it never says "account". The age route must not show a cause for it, a provider's name in it, or an error kind (item 95; charter §10).
- **N6.** `shell.notice.accountDeleted` must not show before a 2xx DELETE. It must not claim more than the deletion completed (REG-217 is regulatory's).
- **(R2b) N7.** The reader shows no real policy or terms text in the lab or in any batch PR (charter §0.3, §10). It never fetches the hosted page.
- **(R3) N8.** The policy notice must not show before sign-in, on the splash or over the reader. It must not say or imply that continuing accepts the new policy, and must not block use (charter §10). It must not be used as the consent prompt that M19 c requires.

## 4. Open questions

- **OQ-1 (P1-I).** (R2) **CLOSED** by DEC-195 P1-I B. The duplicate HALT listing under P11 for the age route is removed. P11 keeps CMP-026 and CMP-081 for its own privacy link.
- **OQ-2 (P1-L).** (R2) **CLOSED** by DEC-195 P1-L B.
- **OQ-3 (P1-N).** (R2) **CLOSED** by DEC-195 P1-N A.
- **OQ-4 (attestation storage).** (R2) **CLOSED** by item 66, memory only until `SIGNED_IN` (charter §4 `AGE_PASSED`).
- **OQ-5 (T9).** (R2) **CHANGED.** DEC-194 (items 1–6, 21–80) and DEC-195 are recorded at I. Still to record before a batch PR or gate verdict presumes them: DEC-065, DEC-075, DEC-066's existence, X-2/X-3, F10 rulings 6b and 9, and the DEC-087 values (charter §0.8). Any PR that presumes them fires T9, owner (c). (R2b) Items 81–88 are recorded at J1b. Items 89–90 are not yet in DEC-194, and a batch PR or gate verdict that presumes them waits (charter §0.8). (R3) Items 89–98 are recorded at M1, and the charter records DEC-196. Items 99 and 100 are not in DEC-194 at M1, and charter §14 still lists F-95E and F-97P as the owner's to confirm; a batch PR or gate verdict that presumes them waits for the record. The rulings on F-96K, F-ABANDON and P11's F-93 are also still to record (charter §0.8).
- **(R2) OQ-6 (P1-O, designer and orchestrator).** The order of the age-screen controls. No compliance constraint beyond M4 and M12: the privacy row must be reachable without scrolling past the consent box at font 1.0, and visible before Continue at 2.0.
- **(R2b) OQ-7 (the reader, G5).** My answers are in §7c. The notice owed to people on older builds after a policy update is regulatory's. (R3) **CLOSED:** items 92, 96 and 97 rule that notice, and charter §7 records the G5 answers.
- **(R3) OQ-8 (this round's forks).** My positions are in §7d.

## 5. Locked strings, bound read-only

| Key or constant | Value | Lock |
|---|---|---|
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21`. (R2b) v1 only; not used on v2 surfaces, where it is false (M9) |
| `PRIVACY_POLICY_OPEN_FAILED` | `:25` | — (R2b) v1 only; not used on v2 surfaces |
| `PRIVACY_POLICY_URL` | bound, but NEEDS CHANGE before any build reaches anyone else: `:15` spells the superseded DEC-116 address, and DEC-186 (`docs/design-v2/DECISIONS.md:193`) moves it to kokonada.com/privacy/. It changes together with `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`, on the held branch, under J18 and (c). (R2) Absorbed in plan: P11 charter §3 Privacy link. (R2b) On v2 it is shown as selectable text inside the reader. (R3) It is also the address in the policy notice, where it may be a link (M19 d). | — |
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
- (R3) R, on the held branch and on the (c) list: `legal.reader.online`, `shell.notice.policyChanged` and `legal.reader.hint` (charter §8). `shell.notice.policyChanged` joins the `regulatedKeys` of the `main` routes, so the RA-121 gate covers it (charter §7).
- (R3) N: `shell.notice.signInIncomplete` (under M20) and `legal.reader.version`.
- (R3) `age.notice` at its new budget (EN ≤ 320, HE ≤ 350) scopes "only" to the answer and names the consent record once recording is on (charter §8; P1-D8).

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Manifest and permissions | COMPLIANT (M7) |
| Deep-link filter | COMPLIANT for compliance; T2 is security's |
| Edge-to-edge | COMPLIANT in plan; NEEDS CHANGE until the §12 API 36 captures exist (M4) |
| Back on API 36 | COMPLIANT in plan; UNVERIFIED until the logs exist (M5) |
| Large screen | COMPLIANT in plan; captures owed (M6) |
| Strip | (R2) COMPLIANT in plan under P1-L B (M1). M2 is carried to B2 G8-6. |
| Copy | (R2) COMPLIANT (M9 closed). `shell.ending` is confirmed at G5. (R3) The charter's intent is unchanged and right; the R3 spec's wording is confirmed at G5 (P1-D3). |
| Lab placement | COMPLIANT under X1-B with OPS-506 (M10); proof at G13 |
| Age route | COMPLIANT in design (M11–M13, M16). The §8 HALTs are open on its privacy link. R2-5 is carried. |
| Age consent record | (R2) NEEDS CHANGE: R2-1 (item 80 not absorbed). (R2b) COMPLIANT in the charter; Data safety at upload (M14) |
| Data safety | NEEDS CHANGE at the first Play upload (M14) |
| Gate record | (R2) NEEDS CHANGE: R2-2 (no HALT list in `gates.json`). (R2b) The charter makes it a G1 pass condition (§0.7); at J2 the list is still owed in `gates.json`. (R3) COMPLIANT: `gates.json` holds the `halts` block at M1, with P1's three entries |
| (R2b) Legal reader | COMPLIANT in design (M18 c), with M18 a and d as conditions; R2b-4 UNVERIFIED and dormant. (R3) M18 a, d and f are closed in the charter or in plan |
| (R3) Reset on the Google step, and its line | COMPLIANT in plan (M11, M20; charter §2 settle table, §4 invariant 16) |
| (R3) Policy-changed notice | COMPLIANT in design (M19 a, d, e, f). M19 b and c are conditions that bind at the first policy version bump (R3-1, R3-2). The cutover capture is owed |
| (R3) Policy device key | COMPLIANT (M14): on the device only; its REG-206 entry is regulatory's and the owner's |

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

## 7d. (R3) Status of my wave-2 findings (verdict 0021), my fork positions, and new findings at M1

**Findings of verdict 0021 that named a line:**
- **P1-D1 (item 91): CLOSED** in the charter. §2 (the settle classification table), §4 (`SIGN_IN_PENDING(off)` with `SignInSettle`; invariants 16 and 18), §9, and §12 (the adapter-driven settle cases; cutover runs 4 and 7 to 10). My condition on the message is met by §8 and §10 (M20).
- **P1-D2 (item 92): CLOSED** in the charter. §2 C10, §3, §5, §7, §8 and §12. Two parts of my 0021 fix are overtaken by items 96 and 97: nothing is requested before sign-in, and nothing shows on a pre-sign-in root. The cutover condition and the CMP-026 capture are in §7, §12 and §13.
- **P1-D3 (`shell.ending`): STILL OPEN in the spec.** It named a spec line. Charter §8 already asks for a cause-neutral wording and is unchanged. It closes when the R3 spec rewords it, confirmed at G5.
- **P1-D4 (the reader on API 36): CLOSED in plan** (charter §12). The captures are owed before the reader's G8d.
- **P1-D5 (the typeface pin): CLOSED in plan** (charter §7 Typeface; §12 Jest).
- **P1-D6 (one text, at the cutover): CLOSED** in the charter (§12, the three cutover checks; C10 parity). R3-1 adds the order of a later bump.
- **P1-D7 (labelling): CLOSED in plan** (charter §7 Labelling).
- **P1-D8 (`age.notice`, "only"): CLOSED** in the charter (§8). The wording is the regulatory side's, and the Data safety answers must match.
- **P1-D9 (the stale O-7 sentence): CLOSED** (charter §7, first Consent bullet). R2b-1 closes with it.
- **P1-D10 (the sample's address): CLOSED** (charter §7 Lab). R3-3 extends the same rule to the notice scenes.

**My earlier carried items:**
- R2-2: CLOSED. `gates.json` holds the `halts` block at M1.
- R2-5: CHANGED, still carried. Items 91 and 94 narrow it again (M11).
- R2b-2: CLOSED in plan (P1-D5). R2b-3: CLOSED in the charter (P1-D6).
- R2b-4: UNVERIFIED and dormant, unchanged.

**Fork positions (non-legal, the orchestrator's under DEC-142):**
- **F-96K: A, per account.** It fails toward showing, and the key leaves the phone with the account at deletion, so nothing outlives a deleted account.
- **F-ABANDON: A, abort.** It fails closed on the device; under B a person who pressed back could be signed in, and an account made, without seeing it happen.
- F-95E and F-97P are the owner's. From compliance's side A is acceptable on both: one neutral line keeps every cause and provider name off the age route, and `main` keeps the notice clear of the onboarding frame.

**New findings at M1:**
- **R3-1 · P1 at the first policy version bump · the order of the bump and the publication.**
  - Rule: CMP-098. Google API Services User Data Policy: "Your Privacy Policy and all in-product privacy notifications should be accurate, comprehensive, and easily accessible."
  - Problem: P11 charter LG-B1-1 raises `PRIVACY_POLICY_VERSION` "in the PR that carries the bundled document of that version". A merge to main deploys the backend, so the server returns the new version at once. If the hosted page is not yet live at that version, every older build shows "the policy changed" and points to a page that has not changed. Charter §12's third cutover check covers disclosure-changing server behaviour, not this constant.
  - Fix: state the order in LG-B1-1's `config/terms.js` line and in P1 §12. The PR that raises `PRIVACY_POLICY_VERSION` merges only after the hosted page of that version is live at the DEC-186 address; the publication itself is owner (c). A release that carries the new bundle need not be live first, since the notice exists for the builds that lack it.
  - Lab-only build: not blocked. The constant is null until M4, and the first build has the server and bundled versions equal.
- **R3-2 · P1 at the first policy version bump · the notice is not a consent prompt.**
  - Rule: Google API Services User Data Policy, quoted in M19 c.
  - Problem: charter §7 scopes the notice as "a notice, not an acceptance", which is right for the notice. Nothing yet says what a policy version needs when it changes how Google user data is used. For that kind of change Google asks for a consent prompt before the new use.
  - Fix: one line in charter §7 Scope, and a carried row. A policy version that changes the use of the Google name, email address or account ID does not go live until a consent prompt for the updated policy exists, or the new use waits for it. It joins the open owner (c) question on the first version bump (P11 charter §2, the forced-update path). No design change in B1.
  - Lab-only build: not blocked. Policy v1 is the first version, and no changed use exists.
- **R3-3 · P2 · the lab's policy-notice address.**
  - Rule: CMP-037 and CMP-098, as P1-D10.
  - Problem: the notice binds `PRIVACY_POLICY_URL`. In the lab it would say the policy changed and show the real address, under a sample marker.
  - Fix: `fakePolicyPort.ts` scenes pass a reserved example-domain address, as the sample document does.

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
  - (R3) It also needs the policy-notice capture of charter §12: the server's version above the bundled one, the notice shown right after sign-in, dismissed, and absent at the next launch (verdict 0021, P1-D2; charter §13).
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Listed and closed as CMP-026. The Play Console field half closes at the first Play upload. (R2b) Its in-app half is now met by "text within the app itself". The address equality between `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6` (the Health Connect rationale) still binds. (R3) The policy notice's link uses the same constant, so the equality covers it (M12).

No new HALT is opened on P1 at I. (R2) The conditional P1-L A HALT does not arise. (R2b) None at J2 either. (R3) None at M1 either.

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
- (R3) the wording of `shell.notice.signInIncomplete` against M20, and its captures at 1.0 and 2.0;
- (R3) the wording of `shell.notice.policyChanged` and `legal.reader.online` against M9, M19 and N8, at M4;
- (R3) the policy-notice captures, with FakeStrip present and with the down banner (M1, M19 e, R3-3);
- (R3) the reader's API 36 captures (M4) and its labelling pin (M18 f);
- (R3) cutover runs 4 and 7 to 10 of charter §12, and the policy-notice run that joins CMP-026;
- (R3) R3-1 and R3-2, as rows that bind at the first policy version bump;
- the Garmin notice: N/A, because no Garmin data shows on P1 (the item-60 tile is P6's).

VERDICT P1 (R2b): APPROVE @ ffc07a83436946ab6869fdee4f29a8140199e360, as a brief. R2-1 is closed. R2-2 is a charter-stated G1 pass condition, and the scribe writes it into `gates.json`. R2b-2 and R2b-3 are constraints this brief carries to the reader's G5. No HALT is new, and CMP-008, CMP-026 and CMP-081 stay listed.

VERDICT P1 (R3): APPROVE @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13, as a brief. P1-D1, D2 and D4 to D10 are closed in the charter or in plan; P1-D3 waits for the R3 spec. R3-1 and R3-2 bind at the first policy version bump, and R3-3 is a lab fixture rule. No HALT is new, and CMP-008, CMP-026 and CMP-081 stay listed.
## regulatory-researcher
# P1 · Shell, system states and (R2) the age route: regulatory G1 brief, round 2
(R2b) Input SHA ffc07a83436946ab6869fdee4f29a8140199e360 (J2; at I: 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3) · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · (R2b) charter R2b at J1b 2b1d03a, read at J2 · sources dated per line · prepares, never decides; under DEC-190 the owner stands where counsel would.
(R3) Input SHA 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13 (M1) · charter R3 (input L2 a12b6c2a55d056d681612ac74deb86a39d9b49c4), read at M1 · a third, targeted round limited to DEC-194 items 91–97 (item 98) · items 99 and 100 read in `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` Round 19; they are not in DEC-194 at M1 · no source fetched · "(R3)" marks every change.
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

(R3) The R3 charter has renumbered them again. R3 references are to the R3 charter by section, read at M1.

## (R2b) Disposition of round-2 findings
| Finding | Status | Closed by, or what remains |
|---|---|---|
| REG-P1-R2-1 (item 80 not carried) | CLOSED | items 80, 83, 86, 87 and 90. Charter §0.8 `:147`, `:151-155`; C1 `:237` (the device keeps `{over16, on}`); age-consent wiring `:316-321`; §7 `:485-497`; §15 `:686-689`. Owner question 3 is answered by item 83 (everything on the screen). Stale line `:484`: REG-P1-R2b-3 |
| REG-P1-R2-2 (what "close" resets) | CLOSED by item 81; CHANGED in one part | `PRE_SIGNIN_EXIT` `:390-394`; invariant 12 `:418-423`; §9 `:568`; six cutover runs `:632-639`, NOT VERIFIED until run. The `signInPending` deferral (`:394`, invariant 16 `:427`) is a reading the owner was not asked about: REG-P1-R2b-1 |
| REG-P1-R2-3 (items 58 and 61 versus the age consent) | CLOSED | item 82; §7 `:498-501`; §12 `:601`, `:647` |
| REG-P1-R2-4 (recipients of the account copy) | CLOSED in charter | §8 `:552` (both the notice and the first layer). The wording must avoid "account": REG-P1-R2b-4 |
| REG-P1-R2-5 (withdrawal) | CLOSED by item 84; remainder STILL OPEN (P2) | §7 `:502-504`. §8 `:553` leaves the EU-grade question to G5: REG-P1-R2b-2 |
| REG-P1-R2-6 (DEC statuses, T9) | CHANGED | item 85; §0.8 `:148-149`. T9 on DEC-050, DEC-044, DEC-056 and DEC-075 stands until the records PR merges |

## (R3) Disposition of the round-2 wave-2 findings (verdict 0022) and of the R2b findings left open
| Finding | Status | Closed by, or what remains |
|---|---|---|
| REG-P1-G5R2-1 (item 91; the deferral line of charter §4) | CLOSED in charter | Items 91 and 94 (0022's owner question 1) and item 95 (question 2). Charter §2 "The settle classification"; §4 the `PRE_SIGNIN_EXIT` deferral bullet, `SIGN_IN_PENDING(off)`, invariants 16, 18 and 19; §9; §12 run 4 flipped and runs 7 to 10 added. Remainder: REG-P1-R3-1. The spec errata are the designer's in this wave and were not re-read. The runs are NOT VERIFIED until run |
| REG-P1-G5R2-2 (item 92, the launch notice) | CLOSED in charter; [CUTOVER-BLOCKING: the mechanism] stands | Items 92, 96 and 97. (a) §8 `shell.notice.policyChanged`, R; (b) §7 and §10; (c) §2 C10 and invariant 10; (d) C10 "Parity"; (e) C10 "The device key", whose REG-206 entry is owed: REG-P1-R3-2; (f) §7 "The address"; (g) §12. Remainders: REG-P1-R3-3 and REG-P1-R3-4 |
| REG-P1-G5R2-3 (withdrawal clause, budget) | CLOSED in charter | §8 `age.notice`: the clause, EN ≤ 320, HE ≤ 350. My own proposal runs over that budget (§6) |
| REG-P1-G5R2-4 ("only" scoped to the answer) | CLOSED in charter as intent | §8. The wording is M4's |
| REG-P1-G5R2-5 (the mistake-line draft) | CLOSED in charter | §8 `age.blocked.mistake`: true only once runs 1 and 3 pass on every API level shipped. The draft itself is a spec line |
| REG-P1-G5R2-6 (`legal.reader.online`) | CLOSED in charter | §3 Legal reader; §7 "The top line"; §8 (R, on the (c) list); §10 |
| REG-P1-G5R2-7 ("the app"; where the copy sits) | CLOSED in charter | §8 |
| REG-P1-G5R2-8 (scope of the "account" rule) | CLOSED | §8 "The 'account' rule's scope"; P11 charter §6. P1-N2 in §4a below is corrected to match |
| REG-P1-R2b-1 (the chooser deferral) | CLOSED by items 91 and 94 | as REG-P1-G5R2-1 |
| REG-P1-R2b-2 (told of withdrawal before the tick) | CLOSED in charter | as REG-P1-G5R2-3 |
| REG-P1-R2b-3 (two stale lines) | CLOSED | §7 Consent bullet (the O-7 sentence is gone); §6 "Age, blocked" row (struck) |
| REG-P1-R2b-4 ("account" in `age.notice`) | CLOSED | §8; §10 |
| 0022's row: the spec's device-key list omits the legacy `koko.onboarding.seen` purge | STILL OPEN (a spec line; not re-read) | — |
| P1-Q7 (the chooser deferral) | CLOSED | items 91 and 94 |
| P1-Q8 (policy updates on older builds) | CLOSED | items 92, 96 and 97; the placement by item 100, which is not yet recorded |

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
- **REG-P1-R2b-1 · item 81 · P1 · cutover-binding, not lab-blocking; the owner's** (R3: CLOSED by items 91 and 94)
  - The problem: item 81 resets the age state on "going to the background" (`DEC-194.md:196`). The charter defers a `background` exit while `signInPending` and applies it only "if the app is still in the background then" (`:394`; invariant 16 `:427`; P11 §7 `:257`).
    - The deferral serves the ruling's purpose: the chooser and the Play services dialog put the app in the background while the person has not left.
    - But the owner was not asked about it. When asked about the other way the app goes to the background (the links, item 88), he chose to remove the cause rather than exempt it ("no exemption to item 81").
    - Residual: Home or Recents pressed while the chooser is open, followed by a return and a cancel, settles in the foreground, so the pass survives. A real leave is then not reset, which is the risk item 81's question named. If an account is picked instead, whoever picked it is signed in.
    - Cutover run 4 (`:636`) proves only the cancel path without a leave.
  - Fix: owner question 1. Until he answers, the deferral is chartered but not ruled. The six runs gain a seventh: "Pass, open the chooser, Home, return, cancel: the observed outcome is recorded."
- **REG-P1-R2b-2 · item 84; item 49; GDPR Art. 7(3), by choice (RETRIEVED, OJ, 2026-11-24) · P2** (R3: CLOSED in charter)
  - Art. 7(3): "Prior to giving consent, the data subject shall be informed thereof. It shall be as easy to withdraw as to give consent." Item 49 keeps everything at EU grade, so the person is told of withdrawal before the tick. §8 `:553` leaves this to G5.
  - Fix: `age.notice` carries a short withdrawal clause that points to the policy, where item 84's answer (withdrawal leads to an offer to delete the account) is written out. That keeps the word "account" off the age screen (REG-P1-R2b-4). Proposal in §6.
  - "As easy as giving" is met only if the deletion offer is reachable in the app (P9) as well as by email. That is P9's G1.
- **REG-P1-R2b-3 · P2 · stale R2 lines** (R3: CLOSED)
  - §7 `:484` still reads "Whether the age consent also needs a consent record … is O-7".
  - §6 `:469` still reads "the mistake line says that closing and reopening the app asks again", beside the R2b note that its intent changed.
  - Fix: strike both R2 phrases, so the charter states only item 81's intent (§8 `:559`).
- **REG-P1-R2b-4 · item 72; P1-A-N2 · P2 (it corrects my own proposals at I)**
  - The problem: item 72's question records that the word "account" does not appear on the age screen, and the owner allowed it in the two end notices only (`DEC-194.md:172`). §10 `:581` bans "account" on the age route outside the end notices. But §8 `:552` asks `age.notice` to "name the account copy", and my proposal at I wrote "with your account once you sign in". P1-A-N2 at I allowed that one use, which item 72 then narrowed.
  - Fix: `age.notice` says where the copy goes without the word: "and, after sign-in, also with Kokonada" / "ואחרי הכניסה גם אצל Kokonada". The withdrawal clause points to the policy (REG-P1-R2b-2). The proposals in §6 are revised.

## (R3) New findings
Severity as in verdict 0022: P1 must be carried before the cutover; P2 is a row. None is P0, and none stops a lab-only build.

- **REG-P1-R3-1 · items 81, 91 and 94 · P2 · cutover-binding, not lab-blocking; the owner's reading**
  - What the charter does (§4, `SIGN_IN_PENDING(off)`, "Neither"): after an exchange failure the pass is kept. A background that was deferred during the step applies only if the app is still in the background when the exchange fails. The charter states the bound itself: "a person who leaves during the exchange and returns before it fails keeps the pass", for at most the 15 s exchange deadline.
  - What the rulings say:
    - Item 81: going to the background resets the age state.
    - Item 91: the reset is deferred while the Google step is in flight.
    - Item 94: a failure of Kokonada's exchange, after an account was chosen, keeps the pass.
    - None was asked about a person who leaves during the exchange. At that moment Google's window is already closed, so no Google surface explains the background.
  - The residual: a person passes, chooses an account and presses Home; within 15 s someone returns; the exchange then fails. The screen is sign-in, with the pass kept. Whoever holds the phone can choose an account and sign in without the age question. It is the case item 81's question named, in a narrow window.
  - Fix: owner question 1 of the covering note. Until he answers, the bound is chartered, not ruled.
    - If he chooses the stricter branch, the rule is one line in the settle table: a background reported after the Google stage returned, followed by an exchange failure, resets whether or not the app is back in the foreground. A success still signs in (DEC-196's RA-163 condition).
    - Either way the cutover runs gain an eleventh: "Pass, choose an account, Home during the exchange, return, the exchange fails: the observed outcome is recorded."
- **REG-P1-R3-2 · item 96; REG-206; J12, then owner (c) · P1 · a navigation condition (charter §2 C10)**
  - The charter makes the REG-206 entry for the policy notice's device key a condition of the route entering navigation. This is what the entry must state, as a brief for his (c). It is not the entry.
    - **What:** one key per account, under the per-account flags' prefix (F-96K A, as chartered), holding one positive integer: the last policy version whose notice the person dismissed.
    - **Why:** item 96, once per version.
    - **When written and read:** written only at a dismissal, only with a session. Read at launch with the other per-account flags. Never before `SIGNED_IN` (item 97; invariant 10).
    - **How long:** kept through a logout and an involuntary end. Removed at an account deletion carried out on that phone (charter C9).
    - **What that leaves, stated plainly:** if the flags' prefix carries the uid, as `koko.onboarding.<uid>.seen` does, a signed-out phone still holds a key named for the account. A second phone of the same account keeps its key after the account is deleted from the first. The other per-account flags behave the same way today.
    - **Never sent:** no server field (item 96). The Data safety reading of a device-only value is the compliance side's.
    - **The exception it relies on. Open; I do not settle it.** REG-206 allows nothing outside "strictly necessary" unless the para 5 conditions or consent are met. Its quoted test is Sch. A1 para 4: "strictly necessary for the provision of an information society service requested by the subscriber or user" (RETRIEVED 2026-09-29, per the registry).
      - Branch (i): the entry claims para 4, on the ground that the notice the owner ruled cannot be "once per version" without a memory. What it must overcome: a dismissal memory serves the notice, and the person did not request the notice.
      - Branch (ii): the entry cannot claim para 4. At UK grade the key then needs consent, or item 96's other option returns (the notice at every launch, nothing stored).
      - The UK and the EU are no market of v1 (item 27); the rule is carried by his choice (item 49). No Israeli rule on device storage as such is among my retrieved sources, and the value never leaves the phone.
  - Dated: REG-206 carries `re-verify by: 2026-11-28`. The Sch. A1 text was not re-fetched for this dispatch, so the entry's (c) should not rest on the 2026-09-29 retrieval alone.
  - Also owed at M4: policy v1 names this key among what is kept on the device.
- **REG-P1-R3-3 · item 92; REG-217; [IL-CPL] s.2(א) · P1 · binds at the first policy version bump, not at M4**
  - The notice says the policy changed and that the current text is at the hosted address. It shows as soon as the server's version passes the bundled one.
  - P11 charter §2 raises `PRIVACY_POLICY_VERSION` "in the PR that carries the bundled document of that version". A merge deploys production. Publishing the hosted page is a separate act under owner (c).
  - The problem: if that PR merges before the hosted page shows the new text, every installed build tells people the policy changed and sends them to an address that still shows the old one. That is a false statement about where the current text is.
  - The other order is a delay, not a falsehood: the hosted page changes first, and people are told when the server's version rises.
  - Charter §12's P1-D6 line covers a different order (no disclosure-changing server change before the hosted page and a release are live). It does not cover this one.
  - Fix: one rule, in the publication runbook and in G12F. The PR that raises the server's policy version merges only after the hosted page shows that version. At M4 the server's version equals the bundled one, so nothing shows and the rule first bites at version 2.
- **REG-P1-R3-4 · items 97 and 100 · P2 · a row for P10's and P5's next G1; no change in this round**
  - Item 100 (not yet recorded) puts the notice on `main` only. Onboarding and connect do not change.
  - What follows on a build older than a policy update: a new person passes onboarding and connect before the notice. Until then the reader's top line is the only pointer to the current text.
  - If either route collects a consent or connects a provider, that act rests on the bundled text of the build. Its record's version field then says which text. Whether those routes collect one is outside this round, and I did not read P10 or P5.
  - Fix: a TASKS row for the G1 of P10 and P5. It does not reopen item 100.
- **REG-P1-R3-5 · items 95 and 99; item 83 · P2 · the class of `shell.notice.signInIncomplete`**
  - Class: N, as the charter proposes (§8). I find a truth duty only: the line is true after a cancel, after a Google-step error and after a result with no idToken, because in all three the sign-in was not completed and no request was made.
  - Conditions on that class:
    - it carries no statement about data, so nothing in it bears on what the person consents to;
    - it never says "account", never hints at a threshold, names no provider and no cause (item 95; charter §8, §10);
    - it is listed on the cutover (c) list with the other N keys of the age screen, so the owner sees the whole screen.
  - Outside the hash: charter §7 keeps it out of the consent hash, with the end notices. That follows the R2b reading of item 83 (the notice, the controller line and the checkbox sentence). Item 83's own words are "everything shown before the tick", so the three-text reading is confirmed only when his (c) at M4 approves the hash. It holds only while the line says nothing about data.
  - Draft, not approved; the designer words it (budget EN ≤ 80, HE ≤ 80):
    - EN: "Sign-in wasn't completed, so the question is shown again."
    - HE: "הכניסה לא הושלמה, ולכן השאלה מופיעה שוב."
- **REG-P1-R3-6 · P2 · three charter lines cite verdict 0022 for more than it said**
  - P1 charter §15 (O-9): "G5 found no rule that requires a tappable contact (verdicts 0021 and 0022)". P1 charter §7 and P11 charter §5 (R3): the questions are "answered (verdicts 0021 and 0022)" and the in-app copies "satisfy the duties".
  - What 0022 said: on the s.11 text as reproduced in REG-252, the contact is content and not a link, so the regulatory side did not raise O-9. The official text after Amendment 13 is UNRETRIEVED. 0022 said nothing about an in-app copy meeting any duty; its §4 said the opposite of a finding.
  - Fix: the lines attribute the provider and store answers to verdict 0021 alone, and state the regulatory side as "raised no objection on the reproduced s.11 text; the official text is unretrieved". A brief is not a ruling, and being cited does not make it one.

## 0. Sources (status)
- [IL-PPL] Protection of Privacy Law 5741-1981, s.11 (notice at a request for data), with ss.13 and 14. Amendment 13 has been in force since 14 Aug 2025.
  - The text is REPRODUCTION (Nevo, via `docs/design-v2/registry/REG-252.md:23`, retrieved 2026-09-29).
  - The official consolidation (`fs.knesset.gov.il/25/law/25_ls_bk_4704176.pdf`) was fetched on 2026-11-26 but is not machine-readable here, so it is UNRETRIEVED.
- [IL-CPL] Consumer Protection Law 5741-1981, s.2(א): "לא יעשה עוסק דבר – במעשה או במחדל, בכתב או בעל פה או בכל דרך אחרת…", and item (4): "השימוש שניתן לעשות בנכס או בשירות, התועלת שניתן להפיק מהם והסיכונים הכרוכים בהם". Nevo (law00/70305.htm, version 30-09-2026), REPRODUCTION, fetched 2026-11-26.
- [US-FTCA] 15 U.S.C. §45(a)(1). REPRODUCTION, LII (REG-217).
- [EU-WP260] WP260 rev.01 ¶35. RETRIEVED 2026-11-24, not re-fetched. (R2b) Its paragraphs on changes to the information and on access to it are UNRETRIEVED.
- [UK-PECR] PECR Sch. A1, inserted 5 Feb 2026. RETRIEVED 2026-11-24, not re-fetched. (R3) REG-206 quotes reg. 6(1) and Sch. A1 paras 4 and 5 as retrieved on 2026-09-29, and is due for re-verification on 2026-11-28. Not re-fetched for this dispatch.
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
- (R3) No source was fetched for this round. The owner's items 91–98 are read in `docs/design-v2/decisions/DEC-194.md` at M1, and items 99 and 100 in the primary record named in the header.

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
  - (R3) This replaces the bullet above: items 89–98 are in `docs/design-v2/decisions/DEC-194.md` at M1 (charter §0.8). Items 99 and 100 were ruled on 2026-11-27 and are not in it; a batch PR or a gate verdict that presumes them waits.
  - (R3) The policy notice's mechanism binds at the cutover: the first build anyone receives carries it (charter §7). The notice itself can first show only at the first policy version after M4. Until then the server's version equals the bundled one, and while `PRIVACY_POLICY_VERSION` is null the field is absent.

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | PPL s.11, ss.13–14 | the controller's seat and the users (item 27); (R2) the age route is a request for data that enters the account (ruling 2, item 80) | REPRODUCTION; official text UNRETRIEVED |
| IL | (R2) PPA age-assurance draft | age-assurance practice; ¶34 consent | RETRIEVED 11-24 (draft) |
| IL | (R2) PPA consent paper | the age answer as consent (item 79) | UNRETRIEVED (403 twice) |
| IL | Consumer Protection Law s.2 | a "עוסק" in a "עסקה" (whether a free service is a transaction is open: REG-262); (R2b) the truth of bundled policy text on older builds; (R3) the truth of the policy-changed notice and of the reader's top line (REG-P1-R3-3) | REPRODUCTION |
| EU, by choice | GDPR Arts. 7, 12–13, WP260, (R2) EDPB 1/2025 | Art. 3(2): no EU user on item 27 | RETRIEVED 11-24 |
| UK, by choice | PECR Sch. A1 (device storage); (R3) the policy notice's device key (REG-P1-R3-2) | no UK user | RETRIEVED 11-24; (R3) REG-206 re-verification due 2026-11-28 |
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
  - (R3) Items 91 and 94 answered that: the chooser's background is not an exit, and a Google step that ends without a sign-in resets. What remains is one case of his intent: **a real leave during Kokonada's own exchange, after Google's window has closed** (REG-P1-R3-1).
- **(R3) The policy notice.** Its pivot is factual: **when the server first returns version n, does the hosted address already show version n?** The notice's truth turns on it (REG-P1-R3-3).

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
  - (R3, item 96) The policy notice's per-account key (charter §2 C10): one integer. Its entry, and the exception it claims, are REG-P1-R3-2.
- P1-M6 (REG-057): the chrome, the banner and the strip never change colour, order, wording or prominence because of an inferred state.
- P1-M7 (REG-048): the banner, the strip and the chrome rects never cover a LegalLinks row or a legal line on any page. (R2b) Nor the reader (`:461`).
- P1-M8 (REG-066; DEC-030): no analytics, telemetry or crash SDK.
- (R2b, new) P1-M9 (items 88 and 89; T3; REG-217): the in-app reader.
  - It makes no request (`:508`).
  - It shows each bundled document's version and date at its top, and the hosted address as selectable text.
  - It shows only approved text, under the RA-121 gate (`:64`).
  - The lab uses only the marked sample (`:510`).
  - [CUTOVER-BLOCKING: the documents]
  - (R3, item 97) Its top line always says where the current text is, in words that stay true on a build older than a policy update. It never calls the bundled text the same as the online one (charter §7, §10).
- (R3, new) P1-M10 (items 92, 96, 97 and 100; REG-217; [IL-CPL] s.2(א)): the policy-changed notice.
  - It shows only with a session, on `main`, once the server's version is known and is above the bundled one, until the person dismisses it; then never again for that version.
  - It makes no request of its own: the version rides on `/me` and on the exchange response (charter §2 C10). No new recipient.
  - It says only that the privacy policy changed, and gives the hosted address.
  - It is true when shown: the hosted page already carries that version (REG-P1-R3-3).
  - Its dismissal is remembered on the device only, under the REG-206 entry (REG-P1-R3-2).
  - The first build anyone receives carries the mechanism. [CUTOVER-BLOCKING: the mechanism and the approved text of `shell.notice.policyChanged`]

MUST NOT
- P1-N1 (REG-217): `accountDeleted` never says "all your data", "everything" or "permanently erased everywhere". Logs, Sentry and provider copies are outside the 2xx.
- P1-N2 (owner rulings 1 and 4; (R2) item 72): no route, notice or string says "account" to a person who has not signed in, except `shell.notice.accountDeleted`. `shell.notice.sessionEnded` is worded without it. No string says "yet", or names or hints at an age threshold.
  - (R3, REG-P1-G5R2-8) Corrected: the "account" rule binds the `age` and `ageBlocked` routes only (item 72; charter §8, §10). It does not bind P11's first layer or its error copy. The rest of P1-N2 stands.
- P1-N3: the deep-link hold never carries an age fact.
- (R3, new) P1-N4 (items 92 and 97; P11-S-N1): the policy notice never shows before sign-in, on the splash or over the reader. It never says or implies that continuing accepts the new policy, and it never blocks use. It never opens the in-app reader, which holds the older text.

### 4b. (R2, moved from round-1 P11 §4a) The age route
MUST
- P1-A-M1 (owner ruling 1; [US-FTC-FAQ] H.3, by choice; [IL-PPA-AGE] ¶14):
  - the age screen comes before the Google step;
  - no account, no request and no write before a passing result. (R2) Also none after a pass until `SIGNED_IN` (item 66; invariant 10).
  - (R2b) The sign-in adapter also refuses before the Google step without a pass (invariant 15 `:426`).
  - (R3, items 91 and 94) A Google step that ends without a sign-in, by a cancel or by an error of Google's own step, leaves the age state unasked, whether or not a background was observed (invariant 16). An exchange failure keeps the pass, within the bound REG-P1-R3-1 puts to the owner.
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
  - (R3) On the age ask the privacy contact is selectable text inside `age.controller`; the tappable row remains on the blocked screen only (charter §3). On the s.11 text as reproduced, the contact is content and not a link.
- (R2, new) P1-A-M4b (item 79; [IL-PPA-AGE] ¶34; GDPR Art. 7(2) and 4(11), by choice):
  - a separate explicit consent action, the F10 Checkbox, before Continue;
  - never pre-ticked, page memory only, cleared on submit and on unmount (charter `:302`);
  - its label is R and approved at M4 under (c);
  - the adapter ignores a submit without `consented` (`:303`).
  - (R2b) Tickable in the lab and at G11P, with nothing recorded before M4 (item 82).
  - (R2b) The hash covers `age.notice`, `age.controller` and `age.consent.label` as rendered (item 83), so any change to them bumps the version.
  - (R2b) The person is told before the tick that they may withdraw (REG-P1-R2b-2).
  - (R3) After every reset the box is unticked again: the age screen is keyed by `ageEpoch` and remounts empty (invariant 21). A consent is never carried across a reset.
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
- (R3, new) P1-A-M9 (items 95 and 99; REG-217): the sign-in-incomplete line.
  - One neutral line above the question, after a Google step that was cancelled or failed while the app was in the foreground. The same line serves both.
  - It is true in every case that shows it, and it says nothing about data (REG-P1-R3-5).
  - The next pass, block or pre-sign-in exit clears it; no timer does.

MUST NOT
- P1-A-N1 ([US-FTC-FAQ] D.7; ruling 5):
  - no number, "minimum", "yet", "old enough" or "under/over";
  - no statement that features are unavailable below an age;
  - no threshold on the age screen or the blocked screen. (R2) That includes the consent label and the purpose line (item 71's wording names no threshold);
  - the age line on P11 is removed (ruling 5).
  - (R3) That includes the sign-in-incomplete line (item 95).
- P1-A-N2 (ruling 1; (R2) item 72): the word "account" never appears on the blocked screen, and appears on the age screen only in `accountDeleted` and to say where the result goes after sign-in.
  - (R2b) CHANGED by item 72's premise and §10 `:581`: on the age screen it appears only in the two end notices.
  - (R3) The sign-in-incomplete line is not an end notice and never uses the word (item 95).
- P1-A-N3: no retry control and no "change your answer" (ruling 4). (R2) Item 76's line is the owner's chosen exception, as text only, with no control.
- P1-A-N4 (REG-057): nothing on these screens is tinted.
- (R2, new) P1-A-N5 (item 79; REG-035): the age consent box is never bundled with the terms, the privacy policy or any other consent. Ticking it is never taken as acceptance of anything on P11.
- (R3, new) P1-A-N6 (items 95 and 99): the sign-in-incomplete line names no cause, no provider and no error kind (charter §10).

OPEN (each the owner's)
- (R2) P1-Q1 to P1-Q2 of round 1 are closed (items 69 and 66).
- (R2) P1-Q3 = REG-P1-R2-2: what resets the age state (owner question 1). (R2b) CLOSED by item 81.
- (R2) P1-Q4 = REG-P1-R2-3: do items 58 and 61 reach the age consent (owner question 2)? (R2b) CLOSED by item 82.
- (R2) P1-Q5 = REG-P1-R2-1: which text the hash covers (owner question 3). (R2b) CLOSED by item 83.
- (R2) P1-Q6 = REG-P1-R2-5: withdrawal of the age consent (owner question 4). (R2b) CLOSED by item 84.
- (R2b) P1-Q7 = REG-P1-R2b-1: the deferral while the chooser is open (covering note question 1). (R3) CLOSED by items 91 and 94.
- (R2b) P1-Q8: how existing users learn of a policy change, given the bundled text (item 89; covering note question 2). (R3) CLOSED by items 92, 96 and 97; its placement by item 100, not yet recorded.
- (R3) P1-Q9 = REG-P1-R3-1: a leave during the exchange, then a return before it fails (the covering note's question 1 at M1).
- (R3) For his (c), not a question now: the REG-206 entry and the exception it claims (REG-P1-R3-2).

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
  - (R3) Ruled: (b), by item 91, narrowed by item 94 to Google's own step. An exchange failure keeps the pass.
- (R2b) **P1-Q8, policy updates for older builds (item 89; covering note question 2):**
  - (a) Every policy version ships with an app version, and older builds are refused at sign-in: this needs a forced-update path (P1-G is not drawn; DEC-195's TASKS row). It is the only branch in which the bundled text is never out of date at sign-in.
  - (b) A launch notice driven by a policy version the server already returns (for example in `/me`), naming the hosted address: no new recipient, but the old text stays in the reader until the app is updated.
  - (c) Email from the privacy address: outside the app; a mailing duty and a record of who was told.
  - In every branch, the reader shows the document's own version and date (P1-M9), so it never presents old text as current without saying so ([IL-CPL] s.2(א); REG-217).
  - (R3) Ruled: (b), by item 92; once per version with a device key and no server field (item 96); no request before sign-in, with the reader's top line instead (item 97); on `main` only (item 100, not yet recorded). P1-M10 and P1-N4 are what attaches.
- (R3) **P1-Q9, a leave during the exchange (REG-P1-R3-1):**
  - (a) As chartered: a return before the exchange fails keeps the pass. Attaches: the stated bound of at most 15 s, and run 11 records it.
  - (b) A background reported after the Google stage returned resets on an exchange failure, wherever the app is by then. Attaches: one more row in the settle table, and run 11's expectation becomes "age". The person who left and came back answers the age question again and does not see the exchange's error on sign-in.
  - In both: a success signs in and is never discarded (invariant 18), and a leave that lasts past the failure resets.
- (R3) **F-96K, the scope of the device key (non-legal; the orchestrator's):**
  - Per account: each person who signs in on the phone is told once per version. The REG-206 entry states a key named for the account that outlives a logout.
  - Per device: the entry is one unnamed integer. The first person's dismissal silences the notice for every later account on that phone.
  - Either way: the entry is owed before the route enters navigation, and nothing is written before sign-in.

## 6. REGULATED SLOTS (OPS-522) and owner (c)
| Key | Duty | Held branch (F3-B) | On the cutover (c) list |
|---|---|---|---|
| `shell.notice.accountDeleted` | a data statement (REG-217, OD-8); (R2) "account" allowed (item 72) | yes, heldCopy, never collapses | yes |
| `shell.notice.sessionEnded` | none found; (R2) worded without "account" (item 72) | no (N) | listed as N, for completeness |
| `shell.notice.readingsRejected` | none found: it names no value, condition or state | no (N) | listed as N |
| (R2) `shell.unreachable.*`, `shell.offline.body`, `.retry`, `shell.reconnecting`, `shell.backOnline`, `shell.ending`, `shell.error.*`, `shell.nav.*`, `shell.link.notConnected` | none found (a truth duty about connectivity, not a privacy statement) | no (N) | no |
| (R2, moved) `age.title` | a neutral question (FTC D.7; PPA ¶29) | R | yes |
| (R2, moved) `age.notice` | the s.11 notice at the age step; item 71's purpose | R; budget EN ≤ 300, HE ≤ 330. (R2b) Proposed EN ≤ 320, HE ≤ 350 with the withdrawal clause; in the hash. (R3) The charter adopts EN ≤ 320, HE ≤ 350 (§8) | yes |
| (R2, new) `age.controller` | s.11 controller and contact (item 78) | R. (R2b) In the hash | yes |
| (R2, new) `age.consent.label` | item 79's consent action; item 80's hashed text | R; `proposed` until M4. (R2b) In the hash; tickable in the lab (item 82) | yes |
| (R2, moved) `age.blocked.title`, `.body`, `.mistake` | neutrality; truth; redress; (R2) item 76. (R2b) `.mistake` per item 81 | R | yes |
| (R2, moved) `legal.privacyContact` = privacy@kokonada.com | s.11 contact | R (a new constant in `mobile/KokonadaHealth/src/legal/legalLinks.ts`, J18) | yes |
| (R2, moved) `age.hint`, `age.invalid.month`, `.year`, `.future`, `age.field.*`, `age.continue`, `age.blocked.close` | neutrality only | N | yes, so the owner sees the whole age screen |
| (R2b) the bundled documents `src/legal/documents/**` | the policy and the terms (items 88 and 89) | R, J18, (c); each an R key under the gate (`:64`) | yes |
| (R2b) the v2 privacy hint key (§7 `:517`) | truth: `PRIVACY_POLICY_HINT` "Opens in your browser" becomes false on v2 | R. (R3) Named `legal.reader.hint` (charter §8) | yes |
| (R2b) `legal.reader.close`, the lab's sample document | none found | N (the sample is lab only and marked) | no |
| (R3) `shell.notice.signInIncomplete` | a truth duty only; neutrality on the age route (items 95 and 99; REG-P1-R3-5) | N; not in the hash | yes, with the other N keys of the age screen |
| (R3) `shell.notice.policyChanged` | a statement about the privacy policy and where its current text is (item 92; REG-217) | R, J18; budget EN ≤ 110, HE ≤ 120 | yes |
| (R3) `legal.reader.online` | truth on an older build (item 97; REG-P1-G5R2-6) | R | yes |
| (R3) `legal.reader.version` | accuracy only | N | no |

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
  - (R3, REG-P1-G5R2-4) The second sentence opens "From your answer, only a yes-or-no and today's date are kept…" / "מהתשובה שלך נשמרים רק כן או לא והתאריך של היום…", as in verdict 0022. The consent record is then named in P11's `who` (P11 brief, §6).
  - (R3) With that opening the EN text is about 346 characters by my count, against the chartered 320. I did not count the HE. Either the designer re-cuts it or the budget is raised before the age captures are taken. The hash covers whichever text M4 approves.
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
  - (R3) Superseded by the shorter draft in verdict 0022 (REG-P1-G5R2-5), which fits the 100 / 110 budget.
- (R2b) the v2 privacy hint
  - EN: "Opens here in the app"
  - HE: "נפתח כאן באפליקציה"
- (R3) `shell.notice.signInIncomplete` (N; a draft for the designer)
  - EN: "Sign-in wasn't completed, so the question is shown again."
  - HE: "הכניסה לא הושלמה, ולכן השאלה מופיעה שוב."
- (R3) `shell.notice.policyChanged` and `legal.reader.online`: the proposals in verdict 0022 (REG-P1-G5R2-2 (a) and REG-P1-G5R2-6) stand, not approved.

## 7. LOCKED STRINGS
None of P1's own strings is locked. Bound read-only (J18):
- `PRIVACY_POLICY_LABEL`, `PRIVACY_POLICY_HINT`, `PRIVACY_POLICY_OPEN_FAILED` (`mobile/KokonadaHealth/src/legal/legalLinks.ts:18,21,25`), wherever P1's error fallback, chrome or (R2) age route hosts them. (R2) Their Hebrew twins come on the held branch (item 73). (R2b) On v2 surfaces `_HINT` and `_OPEN_FAILED` are unused and `PRIVACY_POLICY_URL` is shown as text in the reader (`:562`). v1 keeps its own hint until the cutover.
- (R2) privacy@kokonada.com (item 22), and the controller line's shape (item 28).
- (R3) `PRIVACY_POLICY_URL` is also the address in the policy notice. With a session it may be a link, and `openURL` receives exactly that constant (charter §7).

## 8. T9: open DECs and unrecorded rulings P1 presumes
- (R2) DEC-194 (items 1–6 and 21–80) is recorded at I: rulings 1–4 and items 66–80 no longer fire T9 by themselves.
- (R2b) Items 81–88 are recorded at J1b. Items 89–90 are ruled and await recording (`:152-155`).
- (R3) Items 89–98 are recorded at M1. Items 99 and 100 are ruled and await recording. The orchestrator's rulings on F-96K and F-ABANDON, and the architect's F-93, also await recording (charter §0.8).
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
  - (R3) Settled by items 91 and 94.
- **(R2b) The argument against a policy-update duty (P1-Q8):** the policy is published at its hosted address, which the reader names. Whoever wants the current text can read it, and the bundled copy is labelled with its version and date.
  - What it must overcome: s.11's notice ties to each request for data, and a returning user signs in again (ruling 2). If the bundled text is the only text the sign-in screen offers, an outdated copy is what the person is told at that request. At EU grade, Art. 13(3) asks for information before any further processing for a new purpose.
  - (R3) The owner ruled a notice (item 92). What that notice must still overcome at EU grade: it says that the policy changed and not what changed, and the source that would say whether that is enough is UNRETRIEVED (§10).
- **(R3) The argument for the exchange-window bound (REG-P1-R3-1):** the window is at most 15 s, the account was chosen by the person who passed, and a leave that outlasts the failure resets anyway. Resetting a person who glanced away and came back hides the very error item 94 wanted shown on sign-in.
  - What it must overcome: item 81 names the background without a time limit, and item 91 deferred the reset for Google's window, which is closed by then. A pass kept across a real leave is a reading only he can accept, however short the window.
- **(R3) The argument against a per-account key (F-96K):** one unnamed integer for the device is less data than a key named for each account, and it leaves nothing behind after a logout.
  - What it must overcome: the notice is owed to each person. A device-wide key lets the first person's dismissal stand for the next account, which fails toward a person never being told.

## 10. UNRETRIEVED
- The official PPL consolidation after Amendment 13. It would settle s.11's exact items. Open the Knesset PDF in a browser and search "פניה לאדם".
- Railway's log retention period. It would settle what the deletion leaves behind. The owner reads the Railway plan page.
- (R2) [IL-PPA-CONSENT], the gov.il page `consent-2026` (403 on 2026-11-24 and 2026-11-26). It would settle three things: consent as the basis for an age check, conditioning a service on consent, and withdrawal (P1-Q6). Open it in a browser from an Israeli connection. (R2b) It would also settle whether withdrawal through account deletion meets the Authority's position.
- (R2) [IL-PPA-AGE], verbatim and with its final status. It would settle ¶34 for item 79. gov.il, the age-assurance PDF in a browser.
- (R2) Emulator and real-activity evidence of which close actions end the process (REG-P1-R2-2). This is a fact, not a source: a capture on API 30, 34 and 36, owed at the cutover's G11e. (R2b) Now the six runs (`:632-639`) plus REG-P1-R2b-1's seventh. (R3) Now runs 1 to 10 of charter §12, plus REG-P1-R3-1's eleventh.
- (R2b) The WP260 paragraphs on changes to the information and on its accessibility. They would settle the EU-grade notice duty for a policy update (P1-Q8) and for selectable-text links (G5 question b). edpb.europa.eu. (R3) They now bear on the content of `shell.notice.policyChanged`.
- (R3) PECR Sch. A1 at today's revision. It would settle which exception the new device key may claim (REG-P1-R3-2). legislation.gov.uk, `uksi/2003/2426/schedule/A1`. REG-206's own re-verification falls due on 2026-11-28.

## 11. QUESTIONS FOR COUNSEL (the owner, DEC-190)
(R2) P1-Q3 to P1-Q6 and REG-P1-R2-6. Their Hebrew text is in the covering note's questions 1 to 5. (R2b) All answered by items 81–85. Open now: P1-Q7 and P1-Q8, the covering note's questions 1 and 2 at J2.
(R3) P1-Q7 and P1-Q8 are answered by items 91–97, and their two follow-ups by items 99 and 100. Open now: P1-Q9, the covering note's question 1 at M1. For his (c) on the PRs that carry them: the REG-206 entry with its exception, and the R keys `shell.notice.policyChanged` and `legal.reader.online`.

## 12. WHAT I AM NOT SAYING
- Not that P1 is compliant.
- Not that the UK or EU rules "do not apply". On the owner's stated fact they have no market in v1, and he chose EU grade.
- Not that "Your account was deleted." is approved. It is a proposal for M4.
- (R2) Not that item 76's line is false. On API 31 and above it may be false for Back, Close and Home, and the evidence decides that.
- (R2) Not that consent is the wrong basis for the age step. Item 79 is the owner's ruling, and §9 states what it must overcome at EU grade only.
- (R2) None of the age proposals is approved text.
- (R2b) Not that the chooser deferral is unfaithful to item 81. It is a reading he has not made.
- (R2b) Not that a bundled policy breaks s.11. The duty attaches to its truth at each request, and P1-Q8 is how that truth is kept.
- (R3) Not that the policy-changed notice meets a notice-of-change duty. He ruled the mechanism; the EU-grade source on its content is unretrieved.
- (R3) Not that the device key is, or is not, "strictly necessary". The entry names its exception and he approves it.
- (R3) Not that the exchange-window bound departs from his rulings. It is a case he was not asked about.
- (R3) Not that verdict 0022 found the in-app copy or a selectable contact sufficient under any provider's or store's terms. It did not address them.
- (R3) My fork positions on F-96K and F-ABANDON are positions on mechanism, not findings of law.
## resilience-auditor
## resilience-auditor
P1 · shell, boot machine, (R2) the pre-sign-in age step (`P1.age`, `P1.ageBlocked`, P1-I B), (R2b) the in-app legal reader route `P1.legalDoc`, ignition, session end, connection banner, deep links, error boundary, (R3) the reset on the Google step and the policy notice — resilience constraint brief, round 3 @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13 (round 2b @ ffc07a83436946ab6869fdee4f29a8140199e360; round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

Roots: m/ = mobile/KokonadaHealth/; be/ = backend/ (repository-relative). Code lines are at Y unless marked "at I". (R2) "Charter" means docs/design-v2/pages/B1/P1/charter.md at I; (R2b) at J2; (R3) at M1 (2ff1630). QA ids marked (p) are proposals while the registry is frozen; each needs a TASKS row. (R2) Pins and comments cite B1-RA-<n> (charter §0.4).

(R2) Inputs that bind:
- DEC-194 items 66 (memory only), 67 (every end clears), 68 (the boundary month blocks), 69 (recording off until M4), 71, 72, 76 (the mistake line), 78, 79 (the consent box) and 80 (the full consent record);
- (R2b) DEC-194 items 81 (leaving the age route resets: Back, Close, background), 82 (the box is tickable in the lab and at G11P), 83 (the hash covers the checkbox sentence, the notice and the controller line), 84, 86, 87, 88 (the policy and the terms open inside the app), 89 (as bundled offline text) and 90;
- DEC-195: P1-I B, P1-K B, P1-L B, P1-N A, late facts, X-LTR A, P1-P B, FY-2;
- (R2b) F-EXIT, open (charter §14; recommended A).
- (R3) F-EXIT is ruled A (DEC-196), with RA-162 and RA-163 as its conditions.
- (R3) DEC-194 items 91 and 94 (only a cancel or an error of Google's own step resets; an exchange failure keeps the pass), 95 (a neutral line after such a reset), 92, 96 and 97 (the policy notice: a server version, once per version, a device key, nothing before sign-in) and 98 (this round).
- (R3) Items 99 and 100, as the dispatch states them (the same line after a cancel and after a Google-step error; the notice on `main` only). They are not in DEC-194 at M1, so what rests on them is T9 until recorded.
- (R3) Open forks: F-96K and F-ABANDON (charter §14; my positions are at the end of this block).

STATE MATRIX — shell
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160, QA-168(p) | loading: local facts reading | `boot` (native splash) only; no network before the route resolves; the route resolves while the API fake hangs forever | totality test; prodBootstrap local-first "/me never settles" |
| QA-168(p) | loading: Keychain or secure store hung | `boot` within the deadline, then a pre-sign-in route; tokens kept (non-destructive) | useBoot test with a never-resolving loadTokens |
| QA-106 | empty: no session | (R2) `P1.age`, `P1.ageBlocked` or `signIn` only; never onboarding, connect or main | totality inv 1 |
| QA-157 | partial: session, flags of another uid or unread | `boot` until the deadline, then fail toward onboarding, never main | totality inv 2 and the main rule |
| QA-019, QA-165(p) | stale: the stored record's uid ≠ the /me id | SESSION_DEAD before any socket, health, cold-lane or emit work; (R2, RA-137) then `boot` (ending), then `age{notice:'sessionEnded'}` | prodBootstrap local-first "mismatched record" |
| QA-007, QA-167(p) | stale: access token past the 15 min TTL (cold or warm) | one refresh, one reopen, (R2) no down banner past the grace period | shadow.socketStaleToken; cutover G11e TTL run |
| QA-007, QA-166(p) | offline cold start with a session | main; session kept; 0 mints, 0 Health Connect reads; (R2, P1-N A) the cause-neutral down banner after the grace period; Retry single-flight; (R3, C10) no policy version arrives, so no policy notice, and nothing waits for one | prodBootstrap local-first offline; G11e airplane mode |
| QA-006 | offline → online flap | hysteresis; no "Back online." on the first connect; capped announcements; monotonic clock | connectionDisplay.test.ts seeded flap |
| RA-18 | (R2, P1-N A) no network, server unreachable, or 429 while the network is up | one cause-neutral down state (`shell.unreachable.*`); no key, glyph or copy claims "offline" | connectionDisplay.test.ts; a static check that `shell.offline.title` and `shell.offline.still` are absent from both catalogs |
| (R2, RA-136) | Try again inside the hold | retry failed, with 0 requests | connectionDisplay.test.ts with the hold fake |
| (R2, RA-136) | storm cap reached | down, plus exactly one /me probe | shadow.socketStaleToken deleted-account case |
| QA-174(p) | error: refresh dead mid-session | one teardown; the `sessionEnded` notice once, (R2, P1-K B) drawn by the age page from `route.notice`; Google sign-out; health lane stopped before resetWarm; (R2, item 67) age reset to unasked; (R3) `signInIncomplete` and the in-memory policy version cleared | shadow.sessionEndBridge; sessionTeardown race |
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
| QA-086 | back on a root / pushed / modal | root exits (BackHandler false); push pops; modal beforeRemove never prevented; (R2, RA-159) an exit from a pre-sign-in root resets age; (R2b, charter §9) the listener acts only while its root is focused, so back inside `P1.legalDoc` pops the reader and dispatches nothing; (R3, RA-166 hole 6) back on `signIn` while a sign-in is pending also clears `signInPending`, abandons the attempt and frees the latch | MainTabs tests; shadow.ageNoTrace exit cases; (R3) shadow.ageNoTrace "back while pending" |
| QA-103, QA-018 | blur / unmount of every route | teardown parity per route; 0 frame callbacks while blurred | ROUTE_FIXTURE per route (needs RA-13) |
| (R2b, items 88 and 89) | legal reader `P1.legalDoc` (privacy, terms; both languages; top, scrolled, end; font 2.0; RTL and LTR; offline) | a modal over whatever the machine resolves, never a machine route; 0 requests; no pressable inside the document; back and Close pop it to the same mounted screen with every fact unchanged; never under the down banner; a background while it is open on a pre-sign-in root applies the exit, and the return shows `age` with the reader dismissed; (R3, item 97) the top line with the current-text address in every state, with no request; (R3, P1-R2-3) the document comes from the injected resolver; (R3, P1-R2-4) a change of `ageEpoch` closes it | shadow.ageNoTrace reader case; the reader closure test (no network module, no `Linking`); navigation test "background exit with the reader open → age, reader gone"; cutover run 6; (R3) navigation test "a reset while the reader is open → the reader gone, the ask empty and unticked" |
| (R3, RA-172) | the reader over `main` while the connection is down | no banner over it | navigation test; G11e frame |
| (R3, items 92, 96 and 97; RA-168) | policy notice: hidden · shown · shown behind the down banner · dismissed · not dismissed, then a relaunch | shown only with an active session, on `main`, when S and B are positive integers, S > B, and L is absent or S > L; never on `age`, `ageBlocked`, `signIn`, the splash or over the reader; never blocks use; nothing waits for S (no route, no splash hide, no deadline); the banner wins the slot and the notice shows when it frees; a dismissal hides it at once and writes L for the record's uid only; a failed write shows it again at the next launch; 0 requests and 0 key writes before `SIGNED_IN` | shadow.policyNotice (R3, below); the policy port test (item 19 of the list); G11e P1-30 and P1-30b on the fake policy port; the cutover capture (charter §12) |
| (R3, item 96; F-96K A) | policy key across accounts and ends | another uid's key is ignored; a logout and an involuntary end keep it; `accountDeleted` removes it by prefix; a dismissal after the session ended writes nothing | the policy port test; sessionTeardown.test.ts |

STATE MATRIX — age (R2, moved from P11 under P1-I B; charter §3, §6, §8)
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-173(p) | empty | the Well holds the hint; Continue absent (never disabled); no default value | age page test |
| QA-173(p) | partial: month only or year only | the hint; the IME done key does not submit | age page test; shadow.ageGate "incomplete" |
| (R2, item 79) | date valid, consent box unticked | the Well keeps the hint; 0 effects | age page test |
| (R2, item 79) | date valid, box ticked | Continue crossfades in, at most one Well change per 400 ms; (R2b, item 82) tickable in the lab and at G11P | age page test on the Well clock |
| (R2) | untick after valid; or the date edited to partial or invalid while ticked | Continue leaves; the box keeps its own state | age page test |
| QA-173(p) | invalid.month / invalid.year / invalid.future (FY-2) | one line at a time; nothing submitted | shadow.ageGate |
| QA-173(p) | valid + ticked → pass | `age: passed` in process memory; 0 KV writes, 0 Keychain writes, 0 requests, 0 logs carrying the input; fields and box cleared; (R2b, RA-154) with recording on, the attestation also carries `consent{version, language, hash}` for the rendered catalog, under the same zeros; with recording off, none; (R3) `signInIncomplete` cleared | shadow.ageNoTrace; the attestation jest case (charter §12) |
| QA-173(p) | valid + ticked → block | `ageBlocked`; the same zeros; no "yet", threshold, retry or entered values; the item-76 mistake line, (R2b, item 81) worded "leaving this screen and coming back asks again"; (R3) `signInIncomplete` cleared | shadow.ageNoTrace |
| (R2, item 79) | a submit without `consented` | 0 effects; age stays unasked | shadow.ageNoTrace |
| RA-127 | (R2b) a pure JS remount, no lifecycle transition | blocked, passed and the notice survive (module store, invariant 12) | shadow.ageNoTrace remount case |
| RA-127 | process death | blocked and passed reset to unasked | shadow.ageNoTrace isolateModules case |
| (R2, RA-159; R2b, item 81) | exit by Back on `age`, `ageBlocked` or `signIn`, by Close on `ageBlocked`, or the app going to the background on any of the three (with or without the reader over it) | `PRE_SIGNIN_EXIT{cause}`: age unasked, the attestation discarded, the notice cleared, before the default back handler runs; (R3) `signInIncomplete` cleared and `ageEpoch` bumped | shadow.ageNoTrace exit cases; cutover runs 1–3 |
| (R2b, invariant 16) | a background while the Google step (Play services check included, RA-162) is in flight | deferred, never dropped: applied at the step's outcome if the app is still in the background then; never applied before a successful outcome installs (RA-163) | shadow.ageNoTrace deferral case; shadow.signInAttestation RA-162/RA-163 cases; cutover run 4 |
| (R3, items 91 and 94; invariant 16; this replaces the row above) | the Google step settles without a sign-in: a cancel, an error of the Play services check or of the chooser, a result with no idToken | `age` unasked, the attestation discarded, `ageEpoch` bumped, 0 requests, whether or not a background was reported; the route is `age` | shadow.ageNoTrace settle cases (R3), both delivery orders; shadow.signInAttestation; cutover runs 4 and 7 |
| (R3, item 95; RA-166 hole 2; RA-173) | `age` with the sign-in-incomplete line | drawn from `route.notice === 'signInIncomplete'` above the question; empty and unticked (keyed by `ageEpoch`); no cause, no provider, no "account"; gone after a pass, a block, an exit, a sign-in or a teardown; no timer. RA-173: it must show after an ordinary cancel whichever of the settle and the resume JS sees first | shadow.ageNoTrace settle cases; the age page test; G11e P1-A16 at 1.0 and 2.0; cutover run 4; G11P |
| (R3, item 94) | the exchange fails after an account was chosen | `age` stays passed; the route stays `signIn` with its error; no line. A background reported during the exchange and still in force at the failure resets (no line). RA-173: the chooser's own background must not count as that | shadow.ageNoTrace exchange cases, both delivery orders; cutover run 10 |
| (R3, RA-166 hole 3) | a second press while a step is in flight | 0 SDK calls, no `off`, the pass kept, still busy | shadow.ageNoTrace "second press" |
| (R3, RA-163; invariant 18) | the exchange succeeds while the app is in the background | signed in; `SIGNED_IN` before `off`; the route leaves for onboarding, connect or main, never `age` | shadow.ageNoTrace "success in the background"; cutover run 9 |
| — | with notice: sessionEnded, accountDeleted | drawn by the age page from `route.notice`, once; (R2, item 72) sessionEnded worded without "account"; (R2b) cleared by a pre-sign-in exit | totality "age carries notice"; copy guard |
| QA-013 | 200% font | fields, lines and the box reflow; no truncation; (R2b, P1-O condition) the label is never separated from its box; (R3) the sign-in-incomplete line reflows above the question | static check; G11e A-frames at 2.0 |
| QA-038 | RTL | month on the right, year on the left, LTR digits isolated | G11e |
| RA-44 | non-ASCII digits, pasted whitespace | normalised (\p{Nd} → ASCII), trimmed | shadow.ageGate |
| RA-44 | device clock wrong (1970, 2099) | (R2, charter §2) today floored at the committed date and capped at floor + 3 years; no adult blocked | shadow.ageGate |
| (R2, regulatory P11-2) | year bounds | `[trusted year − 120, trusted year]`, never the threshold | shadow.ageGate |
| — | offline | the age step needs no network; (R2b) the reader works offline too | shadow.ageNoTrace (0 requests) |
| — | width 320 / large | the fields keep their min widths | G11e |
| (R2, items 73 and 78; R2b, items 81 and 88) | privacy row, controller line, contact row | privacy opens `P1.legalDoc{doc:'privacy'}`, never `openURL`, and the page stays mounted; the contact `openURL` receives exactly the constant, and its trip to the background resets the age state (item 81; O-9 if G5 objects); contact open failed: OPEN_FAILED plus the address as selectable text; never canOpenURL; (R3, O-9 answered) on the age ask the contact is selectable text inside `age.controller`, so the ask makes 0 `openURL` calls; the tappable row and its open-failed state remain on `ageBlocked` only | age page test; exact-string pin (R3: on `ageBlocked`); LegalLinks test |

FAILURE MODES (id · severity · origin · where · what happens · fix · pin; (R2) status at I; (R2b) status at J2; (R3) status at M1)
- RA-1 S0 · m/src/auth/authSession.ts:7-10,141-147 · (R2) CLOSED in charter (§2 C1: one record {v:2, access, refresh, uid, age?}, validated; §4 invariant 13). Pin owed: QA-165; prodBootstrap.test.ts over both ignitions, case "mismatched record → never main as A, 0 health requests, 0 emits".
- RA-2 S1 · (R2) CLOSED (C9 "the record goes with the tokens, so the age pass goes too"; TEARDOWN_DONE; item 67). Pin: sessionTeardown.test.ts "every end reason clears the record (uid and age result) before clearCurrentUser".
- RA-3 S1 · (R2) CLOSED (C9 clear scoped to the ended epoch; invariant 6). Pin: totality inv 6; a race test with a deferred disposePlayer and a sign-in inside the window.
- RA-4 S1 · (R2) CLOSED by item 66 and invariants 9 and 10. Pin: totality test (R2b: 3888 facts; R3: 7776).
- RA-5 S1 (remainder) · m/src/net/apiClient.ts:47-49 · (R2) CLOSED in charter (C1 `sessionKept:true`). Pin: shadow.apiClient401.
- RA-6 S1 · FIXED @ m/src/auth/session.ts:25-41,76-80 and authSession.ts:163-166. Pin owed: shadow.refreshNeverSettles.
- RA-7 S1 · m/src/net/socketClient.ts:110 · (R2) CLOSED in charter (C4 "a tokenless connect() means not ready"; C5). Pin: shadow.tokenlessConnect (RED at Y).
- RA-8 S1 · FIXED @ m/src/auth/authSession.ts:101-111.
- RA-9 S1 · (R2) CLOSED in charter (C4 refusal recovery; LG-B1-2's `data.code` optional). Pin: shadow.socketStaleToken (RED at Y).
- RA-10 S2 · (R2) CLOSED by DEC-195 (late facts never re-route the running process). Pin: useBoot test with a deferred KV.
- RA-11 S0 · (R2) CLOSED in charter (C2: every QA-098 case over both ignitions). Pin: describe.each over both ignitions.
- RA-12 S2 · (R2) CLOSED in charter (C4: a planted dropped detach). Pin: shadow.socketListenerParity (R24:558-611, unchanged).
- RA-13 S1 · m/src/testing/teardown.ts:169-189,199 · (R2) STILL OPEN; the R2 charter does not name it, and verdict 0001:99 gives it to LE. Pin: teardown.test.tsx planted "a table route without a fixture fails". (R2b) STILL OPEN; the new `P1.legalDoc` modal route also needs its fixture. (R3) STILL OPEN; R3 adds no route.
- RA-14 S1 · the lab has no MainActivity or BootSplash · STILL OPEN as an evidence constraint (charter §0.2). Each owed hop is listed by id in gates.json (QA-031, QA-037) and proven at the cutover G11e. (R2b) The pre-sign-in exit-and-relaunch runs join that list (charter §0.2). (R3) Runs 7 to 10 and the policy-notice capture join it. The lab cannot show the order in which a real chooser's settle and the resume arrive (RA-173).
- RA-15 S2 · m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:20-26 at I · (R2) CLOSED in charter (§2 Native, LA). Pin: linking.test.ts; QA-170(p).
- RA-16 S2 · STILL OPEN. Pin: a linking table generated from the producer.
- RA-17 S2 · m/src/net/socketClient.ts:156,213,229 · STILL OPEN. Pin: connectionDisplay.test.ts.
- RA-18 S2 · (R2) CLOSED by P1-N A (one cause-neutral down state; charter §6, §8).
- RA-19 S2 · (R2) CLOSED in charter (C1: a 401 on the retried request ends the session as dead). Pin: shadow.apiClient401.
- RA-20 S2 · CLOSED (charter §4 precedence). Pin: a precedence table over all 6 orders.
- RA-21 S1 EXPOSED · (R2) CLOSED in charter (C9 `signOutProvider`, retiring deadList.ts:10). Pin: sessionTeardown.test.ts. The device half is G11P.
- RA-23 S2 · TopBar monogram · STILL OPEN. Pin: monogram.test.ts with Intl.Segmenter deleted; G11e on the Hermes release build.
- RA-24 S2 · (R2) CLOSED in charter (§3: a message is never rendered or logged). Pin owed: a marker message absent from the tree and from the console spies.
- RA-44 S2 (R2: moved from P11) · planned m/src/auth/ageGate.ts and m/src/pages/P1/age/ageInput.ts · (R2) CHANGED. The boundary month is ruled (item 68: it blocks). The charter splits the parser (FY-2's three invalid lines; `incomplete` is never invalid) from the evaluator (a boolean over a trusted today, floored and capped at floor + 3 years), and `yearBounds()` hides the threshold. Pin: shadow.ageGate (R2, below). (R2b) Unchanged. (R3) Unchanged.
- RA-45 S0 PRE-EXISTING · FIXED @ m/src/net/socketClient.ts:413-414. The repo-wide guard is owed: shadow.noVitalInLogs.
- RA-46 S2 PRE-EXISTING · be/app/routes/auth.js:11-17; be/app/middleware/rateLimiter.js:23-29 at I · STILL OPEN (LG-B1-2 is optional). Pin: backend test "refresh does not consume the sign-in budget".
- RA-47 S3 · FIXED.
- RA-48 S2 · (R2) CLOSED by X-LTR A, its own PR before any G8d (charter §0.2).
- RA-49 S3 · G9 madge on the judged head · STILL OPEN.
- RA-117 S1 PRE-EXISTING · m/src/auth/authSession.ts:135-139,203-207 · (R2) CLOSED in charter (C2: one subscription at ignition; dead → ENDED → SESSION_DEAD; cleared never starts another). Pin: shadow.sessionEndBridge; the cutover revoke capture (§12).
- RA-118 S2 · (R2) CLOSED in charter (C1: the ended epoch is captured before the bump). Pin: shadow.endedEpoch.
- RA-119 S2 PRE-EXISTING · (R2) CLOSED in charter (C1: a monotonic source for the hold and the storm window). Pin: shadow.refreshHoldClock.
- RA-121 S2 · (R2) CLOSED in charter (§0.3 statuses; the ROUTE_TABLE gate), with a gap (RA-158). Pin: shadow.regulatedSlots (R2, below). (R2b) The reader's route counts each bundled document as an R key under the same gate (charter §0.3). (R3) `shell.notice.policyChanged` joins the `main` routes' derived keys and `legal.reader.online` the reader's (charter §7, §8); the derived-equality case covers both without a source change.
- RA-124 S3 · (R2) CLOSED (charter §0.4).
- RA-125 S2 PRE-EXISTING · (R2) CLOSED in charter (§3 Avatar). Pin: shadow.noAvatarUrl.
- RA-127 S2 (R2: moved from P11) · (R2) CHANGED: invariant 12 adopted the module store and "a new process asks again". (R2b) CHANGED again by item 81. Every pre-sign-in exit resets. Under F-EXIT A a configuration recreation is an exit, so only a pure JS remount keeps the answer. This fails toward asking again and breaks no ruling. Pin: shadow.ageNoTrace remount case (pure JS) and cutover run 5 (the observed outcome recorded). (R3) F-EXIT A is ruled (DEC-196).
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
  - (R3) Its deferral part is CHANGED by items 91 and 94 (RA-166). Run 4's expected result is now `age` with the line; runs 7 to 10 are added. Pin: shadow.ageNoTrace (R3, below).
- RA-162 S2 (P2) INTRODUCED (R2b) · P11 charter §2 C7 ("raises `SIGN_IN_PENDING(on)` before the Google step"); P1 §4 ("the Google chooser and the Play services dialog put the app in the background"); m/src/auth/auth.ts:97-98 (`hasPlayServices`, then `signIn`).
  - What happens: §4 counts on the deferral covering the Play services dialog, but C7 ties the latch only to "the Google step". If the latch is raised between `hasPlayServices` and `signIn`, a Play services update dialog backgrounds the app with no pending flag. The exit applies, and the person returns from Google's own dialog to the age step with the pass and the tick gone.
  - Fix: C7 states that `SIGN_IN_PENDING(on)` is raised before `hasPlayServices` and lowered at the port's typed outcome, after `completeSignIn` (RA-163).
  - Pin: shadow.signInAttestation "B1-RA-162" (P11 block).
  - (R3) CLOSED in charter (DEC-196; §4 "`on` is raised before `hasPlayServices`"; P11 C7), and its expected result is CHANGED by item 91: a failed check is a Google-stage error, so the person lands on `age` with the line. A check that passes still goes on to the chooser with the pass kept.
  - (R3) A fact for the evidence: in google-signin 16.1.2 the check rejects as soon as it shows the dialog, not when the dialog is dismissed, and the dialog is drawn over the app's own activity. The reset and the line therefore arrive while Google's dialog is still up. "The dialog dismissed lands there" (charter §12, P11 §10) should read "the dialog shown".
- RA-163 S2 (P2) INTRODUCED (R2b) · P1 charter §4 `SIGN_IN_PENDING(on|off)` ("off at its typed outcome"), invariant 16 ("leaves age at unasked unless it signed in"), `SIGNED_IN` ("completeSignIn without passed makes 0 requests").
  - What happens: the charter does not order the deferred exit against `completeSignIn`. If `off` is dispatched first on a success while the app is in the background (the person pressed Home during the exchange), the deferred exit sets `age:'unasked'`. `completeSignIn` then finds no pass and refuses, so a sign-in the server completed is discarded (the account exists, the client asks again). A later sign-in with that account is still fine, which bounds the effect.
  - Fix:
    - On a success, `SIGNED_IN` (with `completeSignIn`) runs first and `SIGN_IN_PENDING(off)` after it.
    - On any other outcome, `off` applies the deferred exit.
    - Invariant 16 states the order.
  - Pin: shadow.signInAttestation "B1-RA-163" (P11 block); the deferral cases of shadow.ageNoTrace (below).
  - (R3) CLOSED in charter (§4 `SIGNED_IN` "dispatched before `SIGN_IN_PENDING(off{signedIn:true})`"; invariant 18; DEC-196). The second Fix bullet is superseded by the settle table (§2). Pin: shadow.ageNoTrace "success in the background" (R3), which reads the order from the store.
- RA-165 S3 (P2) INTRODUCED (R2b) · charter §7 line 484 at J2 ("Whether the age consent also needs a consent record on the account once recording is on is O-7"), directly above the R2b line that closes O-7 · Two contradicting sentences in one section; a reader can implement the stale one. Fix: strike the R2 sentence, or mark it "(superseded by item 80)". Pin: none (hygiene). (R3) CLOSED (§7: the sentence is struck).
- (R3) RA-166 S1 (P1) INTRODUCED by item 91 (round 2 wave 2, verdict 0024) · the deferral reset only while a background was still in force · CLOSED in charter, hole by hole:
  - hole 1, the step boundary: item 94; §2 settle classification (the one table that decides a reset); P11 C7 `stage`;
  - hole 2, no surface for a Google-step error: §3 "Sign-in-incomplete line"; §4 `signInIncomplete`; invariant 20; §8 `shell.notice.signInIncomplete`. Its trigger is RA-173;
  - hole 3, IN_PROGRESS: §4 "IN_PROGRESS is not a settle"; P11 C7. The SDK model is RA-175;
  - hole 4, no dependence on an observed background: §4 `resetAge` "whether or not a background was reported"; invariant 16;
  - hole 5, the order on success: §4 `SIGNED_IN`;
  - hole 6, the latch: §4 "`back` and `close` are never deferred"; invariant 19; §9; P11 C7 "An abandoned attempt". Closed on F-ABANDON A; it reopens if B is ruled.
  - Pin: shadow.ageNoTrace settle cases and reducer property (R3, below); P11's shadow.signInAttestation. NOT VERIFIED until they run and until cutover runs 4 and 7 to 10.
- (R3) RA-167 S2 · CLOSED in charter (§4 `on` bullet; invariant 18; §6 "Foreground and remount"; §12 runs 8 and 9; P11 §2, §4, §10).
- (R3) RA-168 S2 at B1, S1 at the cutover · the policy notice had no state · CLOSED in charter (§2 C10: the wire field, the bundled version, the device key, the pure rule; §3; §5 the notice slot and its precedence; §6 Main; §7; §12). It stays a cutover blocker until the capture of §12 and the REG-206 entry exist. Residual: RA-174. Pin: shadow.policyNotice (R3, below) and the policy port test.
- (R3) RA-172 S3 · the P1 parts are CLOSED (§6 and §12: the reader over `main` while down; `am force-stop` and a relaunch on a pre-sign-in root give `age`, unasked). The P12 line is outside this round and STILL OPEN.
- (R3) RA-173 S2 (P2) INTRODUCED (R3) · NOT VERIFIED · charter §4 `SIGN_IN_PENDING(off)`: `resetAge` ("`signInIncomplete` is set only if the app is in the foreground at that moment; in the background the return shows the plain question") and the exchange-failure bullet ("a deferred background applies … only if the app is still in the background then"); invariant 20 ("only after a foreground settle").
  - What happens: both rules read whether the app is in the foreground at the instant the step settles. The charter itself says the chooser puts the app in the background (§4). In google-signin 16.1.2 the chooser's result is produced in the activity-result callback, which Android delivers before the activity resumes. If JS sees the settle before the resume:
    - an ordinary cancel is a settle "in the background", so no line is set, and the person returns to an empty age question with no reason. That is hole 2 again, on item 95's main path;
    - an exchange that fails fast (no network right after the chooser) finds the chooser's own deferred background still in force, so the pass is reset and the error is never shown. That is item 94 unmet, and cutover run 10 becomes order-dependent.
  - Why nothing at B1 catches it: `BootFacts` holds no foreground fact and no event reports a return to the foreground, so the 7776-fact totality cannot see either rule. A jest case that reports `active` before the settle is green on both orders. The lab's fake port has no real chooser. The first real evidence is cutover run 4.
  - Fix, the architect's to write:
    - set `signInIncomplete` on every `resetAge` settle, whatever the lifecycle state, and let the next applied exit clear it. The line is neutral, and under F-EXIT A no JS signal separates "the chooser is on top" from "the person went Home". No ruling asks for the plain question after a settle in the background;
    - when the Google step returns an account, drop the chooser-era deferred background. Only a background reported after that moment, and not followed by a return, resets at an exchange failure;
    - carry what the adapter observed in the settle (or add a foreground fact and its event), so the pure machine decides and the totality covers it.
  - Pin: shadow.ageNoTrace settle and exchange cases in both delivery orders (R3, below). The "settle is seen first" cases are RED against §4 as written. Device: cutover runs 4, 7 and 10 with the AppState log beside the settle; G11P's cancel.
- (R3) RA-174 S3 (P2) INTRODUCED (R3) · charter §2 C10 ("written only at a dismissal … and never lowered"; show only when "L is absent or S > L").
  - What happens: one mistaken high value of `PRIVACY_POLICY_VERSION` (20 for 2), once dismissed, is stored as L. After the server is corrected, every real version up to 20 shows nothing for that account until it is deleted. The parity pin holds the constant equal to the bundled version at each commit; it does not bound its step.
  - Fix: state that the constant rises by exactly 1 per publication and pin it in the backend test that reads `config/terms.js` beside the bundled version; or show on `S > B && S !== L`, which heals itself and fails toward showing.
  - Pin: shadow.policyNotice "a rollback after a dismissal" records today's rule, so a change of rule is a visible edit.
- (R3) RA-175 S3 (P2) INTRODUCED (R3) · charter §2 settle table, row "IN_PROGRESS | — | false | false", against §4 "without an `off`"; P11 C7.
  - What happens: the table gives IN_PROGRESS a settle value while §4 says it dispatches nothing. And the SDK model is reversed: in google-signin 16.1.2 a second native call rejects the earlier call's promise with IN_PROGRESS and takes over. With the adapter's single-flight latch, the only attempt that can receive IN_PROGRESS is one an exit already abandoned, which dispatches nothing.
  - Fix: say so in §4 and C7, and drop the table row or mark it "no dispatch".
  - Pin: shadow.ageNoTrace "second press" (0 SDK calls, no `off`).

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
  - (R3, items 91 and 94; this replaces the second case above) Pass, open the chooser, cancel → `age`, asked again, with the line. Pass, open the chooser, Home, return, cancel → `age`.
- (R2b, RA-162) Pass, tap the Google button on an AVD whose Play services ask for an update → the dialog appears and is dismissed → still sign-in with the tick.
  - (R3, item 91; this replaces the expected result above) → `age`, unasked, with the line, 0 chooser calls and 0 requests.
- (R2b, items 88 and 89) Pass, tick, open the terms, scroll to the end, back; then open the policy in airplane mode, back → sign-in with the tick, 0 requests, no background transition. Press back twice fast on the reader → first press pops, second exits with the reset.
- (R2b) The reader open on `signIn`, then Home, then return → `age`, the reader dismissed.
- (R2, item 79) 10 box toggles in 1 s with a valid date → the Well settles to the box's last state. A Continue press while the Well still shows Continue but the box is already unticked → 0 effects (the submit reads `consented` from the box at press time, never from the Well).
- (R2) An under-16 answer, then a second answer of 1990 in the same process → still blocked.
- (R2) Device clock at 1970-01-01 and at 2099 → floored and capped; an adult passes either way.
- (R3, RA-173) The same cancel with the resume seen before the settle and with the settle seen before the resume → `age` with the line both times.
- (R3, item 94) Pass, choose an account, the exchange fails at once (airplane mode after the chooser) → still sign-in with its error and the pass, in both orders. Home during the exchange and the failure while away → `age`, no line. Home, a return, then the failure → still sign-in.
- (R3, hole 6) Pass, press Google, back during the exchange, the 200 arrives 5 s later → 0 Keychain writes, no session, and the next visit starts at `age` with the button live. Back in the same tick the install's first write began → signed in, exactly one install, never half.
- (R3, hole 3) Ten presses of the Google button in 1 s → 1 Play services check, 1 chooser call, 1 exchange.
- (R3) Cancel 20 times in a row → 20 resets, `ageEpoch` up by 20, the age page empty and unticked each time, 0 requests, 0 writes.
- (R3, C10) `policy.version` as "3", 3.5, 0, −1, NaN, Infinity, 2^53, null, absent, an object → no notice and no key write. S above B by 1 and by 1000 → the notice. The same S on every `/me` of a session → one notice, and after a dismissal none.
- (R3, C10) Dismiss, then a logout and a sign-in as another account on the phone → that account sees the notice (F-96K A). Dismiss, delete the account, sign in again → shown again (toward showing). Dismiss while the key store throws → hidden now, shown at the next launch.
- (R3, C10) `/me` hangs forever at a cold start → `main` resolves, the splash hides, no notice. S arrives 30 s later → the notice appears with no route change.

RED-FIRST TESTS (owned by P1)
1. (R2b) shadow.bootMachine.totality.test.ts (R2b, below: the fact space gains `signInPending`). (R3) Re-cut below: the space gains `signInIncomplete` (7776) and the age route's notice rule.
2. shadow.tokenlessConnect.test.ts (unchanged; P1/brief.md:492-558 at I).
3. shadow.socketStaleToken.test.ts (unchanged; :559-631).
4. shadow.socketListenerParity.test.ts (R24:558-611, unchanged).
5. shadow.endedEpoch.test.ts (unchanged; :632-671).
6. shadow.sessionEndBridge.test.ts (unchanged; :672-704). (R2) The subscription lives in C2's ignition, so the `bindSessionEnd` binding may adapt to it.
7. shadow.refreshHoldClock.test.ts (unchanged; :705-744).
8. shadow.apiClient401.test.ts (unchanged; :745-797).
9. shadow.refreshNeverSettles.test.ts (unchanged; :798-841).
10. shadow.noVitalInLogs.test.ts (unchanged; :842-898).
11. shadow.regulatedSlots.test.ts (R2, below). (R3) Unchanged; carried by reference.
12. shadow.noAvatarUrl.test.ts (unchanged; :921-941).
13. (R2, moved from P11) shadow.ageGate.test.ts (R2, below). (R3) Unchanged; carried by reference.
14. (R2, moved from P11) shadow.ageNoTrace.test.ts (R2b, below). (R3) Re-cut below.
15. As R24 items 1–9 (prodBootstrap over both ignitions, sessionTeardown, linking, connectionDisplay, ShellRoot, PageErrorBoundary, MainTabs, monogram), unchanged in substance. (R3) prodBootstrap adds "phase 2 hands `policy.version` of `/me` to the policy port; phase 1 makes 0 requests". sessionTeardown adds "`accountDeleted` removes the policy key; a logout and an involuntary end keep it".
16. (R2) The age page test: the box gates Continue, the box is cleared on submit and unmount, Close and back dispatch the RA-159 exit, and the contact `openURL` gets the exact constant. (R2b) The privacy row calls `openLegalDoc` and never `openURL` (charter §12). (R3) The line shows for `notice:'signInIncomplete'` and is gone after a pass, a block and an exit; a change of `ageEpoch` remounts the page empty and unticked; the ask makes 0 `openURL` calls, and the exact-constant pin moves to `ageBlocked`.
17. (R2b) The reader closure test: `LegalReader`'s closure imports no network module and no `Linking`, and a rendered document has no pressable node (charter §12). (R3) Also: no voice-role text, with a planted control; `LegalDocRoute.tsx` imports nothing under `src/legal/documents`; the injected resolver covers every `LegalDocName` × language.
18. (R2b) The attestation case: recording on → the triple for the rendered catalog; recording off → `{over16, on}` alone (charter §12).
19. (R3) shadow.policyNotice.test.ts (new, below), and the policy port test through the shell adapter with the key-value fake: a dismissal writes one integer under the record's uid and nothing else; another uid's key is ignored; a failed write hides the notice now and shows it at the next launch; a dismissal after the session ended writes nothing; 0 requests and 0 key writes before `SIGNED_IN`; S is cleared at `TEARDOWN_DONE`.
20. (R3) The navigation tests: a reset while the reader is open closes it and leaves the ask empty; the policy notice's slot order (the banner, then the link notice, then the policy notice, then the readings notice), one at a time; the reader over `main` while down shows no banner.

EVIDENCE PLAN (DEC-192)
- jest at B1: the tests above, with real modules over the Q3 fakes.
- G11e at B1 (lab, fake ports; the manifest names the AVD, its API level and its GPU renderer):
  - the shell frames by the column rule at font 1.0, 1.5 and 2.0; 320 dp and ≥600 dp AVDs; LTR after X-LTR;
  - (R2) the age ask, consent box and IME states on API 30, 34 and 36, with 3-button and gesture navigation on 36; (R2b, item 82) with the box actually ticked;
  - the blocked state; with-notice frames;
  - (R2b) the reader over the age ask with the sample document, at 1.0 and 2.0, RTL and LTR, then back: the ask frame pixel-equal to before.
  - (R3) the age ask with the sign-in-incomplete line at 1.0 and 2.0 (P1-A16); the policy notice alone and behind the down banner, both faces, at 2.0 and RTL (P1-30, P1-30b); the reader on API 36 with 3-button and gesture navigation; the reader over `main` while down; a reset while the reader is open.
- G11e at the cutover (real activity, real ports, local evidence backend):
  - airplane-mode cold start; a cold start past the TTL; `am start -W` deep links (including one held through the age route);
  - `am kill` + Recents; "Don't keep activities"; font_scale 2.0 in the foreground; keyevent 4; TalkBack's own log;
  - a server-side family revoke mid-session, with logcat showing one teardown and the lane stopped (RA-117);
  - (R2b, RA-159) the charter's six runs (§12) on API 30, 34 and 36, from the launcher, no force-stop, plus the RA-162 Play services dialog and the RA-163 background success.
  - (R3) Run 4 now expects `age` with the line, and runs 7 to 10 are added (charter §12). For runs 4, 7 and 10 the capture carries the app's own log of AppState transitions beside the settle, in arrival order (RA-173). The policy notice with the server's version above the bundled one: shown right after sign-in, dismissed, absent at the next launch. `am kill` or `am force-stop` on a pre-sign-in root, then a relaunch: `age`, unasked.
- G11P only (never from an emulator): the 50-transition leak loop, frame timing, cold start ≤ 1000 ms, a real network loss, a deep link on the release build, Google sign-in on the release client, the chooser after an involuntary end (RA-21); (R2b, item 82) the age box ticked on the way, nothing recorded server-side before M4; (R3, items 91 and 95) a cancel in the real chooser lands on `age` with the line.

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
- (R3) A totality space without `signInIncomplete` (3888) leaves half of the space unchecked, and no totality sees the foreground rules at all (RA-173).
- (R3, RA-173) A lifecycle fake that reports `active` before the chooser's settle models one of two delivery orders. A cancel case run only in that order proves the line on a path the device may never take.
- (R3, RA-175) A Google mock whose second `signIn()` rejects with IN_PROGRESS models nothing the SDK does: 16.1.2 rejects the earlier call. The single-flight proof is "0 SDK calls on the second press".
- (R3) jest.setup.js:30-37 mocks the Google module without `isErrorWithCode` and `statusCodes`. On that mock `auth.ts:14` throws a TypeError inside the failure mapper, so a "Google-step error resets" case can pass on an accident. The cases below mock the module whole, inside the isolated registry.
- (R3, hole 6) An abandon test whose fake transport honours the abort proves the abort, not the mark. The case below answers 200 after the abort.
- (R3, C10) Before M4 the bundled version is null and the server omits the field, so every policy-notice case is "nothing shows". The table plants B and S; a test that reads the real constants passes on an empty mechanism.
- (R3, RA-162) A Play services case that settles "when the dialog is dismissed" models the wrong moment: the check rejects when the dialog is shown.

PROPOSED TESTS (P1) — m/src/__tests__/; read as untrusted; only fakes and import bindings may adapt. Unchanged sources are as listed above, verbatim at their lines in docs/design-v2/pages/B1/P1/brief.md at I (118e7fd). (R3) Two more are carried by reference, verbatim at their lines in docs/design-v2/pages/B1/P1/brief.md at M1 (2ff1630): shadow.ageGate.test.ts (:1013-1082) and shadow.regulatedSlots.test.ts (:1230-1269). The three sources below replace or add to the round-2b ones.

=== shadow.bootMachine.totality.test.ts (R3) ===
// RA-3, RA-4, RA-127, B1-RA-159, B1-RA-166 · QA-106, QA-157, QA-168 (proposed): P1's boot route machine (charter §4 at
// 2ff1630) is total over its fact space and holds invariants 1, 2, 6 and 9. (R2b) The space gained `signInPending`.
// (R3) It gains `signInIncomplete` (7776 facts), which changes only the notice of the age route. Neither new fact ever
// changes a route's name. The space includes combinations no event sequence reaches; the machine must still be total
// there. RED until src/pages/P1/boot/bootMachine.ts exists. Only the import binding may be adapted; the fact names are
// the charter's.
export {};

import { resolveBootRoute } from '../pages/P1/boot/bootMachine';

type Facts = Parameters<typeof resolveBootRoute>[0];
type Flags = { uid: string; onboardingSeen: boolean; connectResolved: boolean } | null;
type Shape = {
  phase: string; session: string; uid: string | null; flags: Flags; age: string; endReason: string;
  signInPending: boolean; signInIncomplete: boolean;
};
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
                    for (const signInIncomplete of [false, true])
                      out.push({ phase, session, uid, flags, age, endReason, signInPending, signInIncomplete } as unknown as Facts);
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
const preSignIn = (f: Facts) => x(f).phase === 'ready' && x(f).session !== 'ending' && !(x(f).session === 'active' && x(f).uid !== null);

describe('shadow · P1 boot route machine · total, pure, and holding its invariants', () => {
  it("the space is the whole product of the charter's fact values (2·3·3·9·3·4·2·2)", () => {
    expect(ALL).toHaveLength(7776);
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

  it('B1-RA-166: signInIncomplete never changes a route name, and changes a route only on the unasked age route', () => {
    let changed = 0;
    for (const f of ALL) {
      if (x(f).signInIncomplete) continue;
      const off = resolveBootRoute(f);
      const on = resolveBootRoute(patch(f, { signInIncomplete: true }));
      expect(on.name).toBe(off.name);
      if (preSignIn(f) && x(f).age === 'unasked') {
        expect(on).toStrictEqual({ name: 'age', notice: 'signInIncomplete' });
        changed += 1;
      } else {
        expect(on).toStrictEqual(off);
      }
    }
    expect(changed).toBeGreaterThan(0);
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

  it('before sign-in: blocked gives ageBlocked, passed gives signIn, and unasked gives age with its notice (item 95 ahead of the end reason)', () => {
    let checked = 0;
    for (const f of ALL) {
      if (!preSignIn(f)) continue;
      if (x(f).age === 'blocked') expect(resolveBootRoute(f)).toStrictEqual({ name: 'ageBlocked' });
      if (x(f).age === 'passed') expect(resolveBootRoute(f)).toStrictEqual({ name: 'signIn' });
      if (x(f).age === 'unasked') {
        const notice = x(f).signInIncomplete ? 'signInIncomplete' : x(f).endReason;
        expect(resolveBootRoute(f)).toStrictEqual({ name: 'age', notice });
      }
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

=== shadow.ageNoTrace.test.ts (R3) ===
// B1-RA-127, B1-RA-159, B1-RA-166, B1-RA-167, B1-RA-173, B1-RA-175 · QA-173 (proposed); DEC-194 items 4, 66, 67, 79,
// 81, 88, 91, 94 and 95; P1 charter §2 (settle classification) and §4 invariants 10, 12 and 16 to 21 at 2ff1630.
// An answer leaves no trace (no KV write, no Keychain write, no request, no log carrying the input); a submit without
// the tick does nothing; a pure JS remount keeps the answer; every pre-sign-in exit resets it; opening the policy or
// the terms is not an exit. (R3) A Google step that settles without a sign-in resets the pass and shows the neutral
// line; an exchange failure keeps the pass; a second press reaches no SDK; a success is never discarded; back while
// pending abandons the attempt. The settle cases run through the sign-in adapter with the Google module mocked whole,
// never by a hand-dispatched SIGN_IN_PENDING; only the last case dispatches by hand, and it says so.
// Two delivery orders are run for every chooser outcome: the resume seen before the settle, and the settle seen before
// the resume (google-signin 16.1.2 settles in the activity-result callback, which comes before the resume). The
// "settle is seen first" cases are RED against charter §4 as written at 2ff1630 (B1-RA-173); they stand or fall with
// the architect's answer to it. Every mock is required inside the isolated registry. RED until P1's adapters and boot
// store land. Only the bindings may adapt: the modules and exports, the lifecycle report's name, the events' shapes,
// the store's subscribe, where `ageEpoch` is read, and the Google literals (owned by src/auth/authErrors.ts).
export {};

const LOGS = ['log', 'warn', 'info', 'error', 'debug'] as const;
const OFF = { TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, AGE_CONSENT_VERSION: null, AGE_CONSENT_TEXT_HASHES: {} };
const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };
type Reply = { status: number; body?: unknown; headers?: Record<string, string> };
const OK200: Reply = { status: 200, body: { token: 'acc', refreshToken: 'krt', user: USER } };
const ACCOUNT = { type: 'success', data: { idToken: 'id-1' } };
const coded = (code: string) => Object.assign(new Error('native'), { code });
const tick = () => new Promise<void>((r) => setImmediate(r));
type St = { age: string; session: string; signInPending: boolean; signInIncomplete: boolean; ageEpoch: number };

function load() {
  jest.doMock('../legal/terms', () => OFF);
  jest.doMock('@react-native-google-signin/google-signin', () => ({
    GoogleSignin: {
      configure: jest.fn(), hasPlayServices: jest.fn().mockResolvedValue(true), signIn: jest.fn(),
      signOut: jest.fn().mockResolvedValue(undefined), revokeAccess: jest.fn().mockResolvedValue(undefined),
    },
    statusCodes: { SIGN_IN_CANCELLED: '12501', IN_PROGRESS: 'ASYNC_OP_IN_PROGRESS', PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE', SIGN_IN_REQUIRED: '4' },
    isErrorWithCode: (e: unknown) => typeof e === 'object' && e !== null && 'code' in e,
  }));
  const Keychain = require('react-native-keychain');
  const { MMKV } = require('react-native-mmkv');
  const { Linking } = require('react-native');
  const { GoogleSignin } = require('@react-native-google-signin/google-signin');
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const net: { exchange: (init: any) => Promise<Reply> } = { exchange: async () => ({ status: 503 }) };
  const fetchSpy = jest.fn(async (_url: string, init?: any) => {
    const r = await net.exchange(init);
    return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(r.headers ?? {}), json: async () => r.body ?? {} };
  });
  (global as any).fetch = fetchSpy;
  const kv = jest.spyOn(MMKV.prototype as any, 'set');
  const logs = LOGS.map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
  const { ageAdapter } = require('../app/adapters/ageAdapter');
  const { shellAdapter } = require('../app/adapters/shellAdapter');
  const { signInAdapter } = require('../app/adapters/signInAdapter');
  const { bootStore } = require('../pages/P1/boot/useBoot');
  const { resolveBootRoute } = require('../pages/P1/boot/bootMachine');
  const zeros = () => {
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(kv).not.toHaveBeenCalled();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  };
  const submit = (a: { month: string; year: string; consented?: boolean }) => ageAdapter.submit({ language: 'en', ...a });
  const pass = () => submit({ month: '1', year: '1990', consented: true });
  const state = () => bootStore.getState() as St;
  const age = () => state().age;
  const route = () => resolveBootRoute(bootStore.getState()) as { name: string; notice?: string };
  const report = (s: 'background' | 'active') => shellAdapter.lifecycle.report(s);
  const start = (): Promise<unknown> => signInAdapter.start({ termsAccepted: true, language: 'en' });
  return { submit, pass, state, age, route, report, start, net, fetchSpy, kv, Keychain, GoogleSignin, ageAdapter, shellAdapter, bootStore, openURL, logs, zeros };
}
type Ctx = ReturnType<typeof load>;

const ORDERS = ['the resume is seen before the settle', 'the settle is seen before the resume (B1-RA-173)'] as const;
// The chooser covers the activity (a background report), then settles; the resume is reported before or after it.
function chooser(c: Ctx, order: (typeof ORDERS)[number], settle: () => unknown) {
  (c.GoogleSignin.signIn as jest.Mock).mockImplementation(async () => {
    c.report('background');
    if (order === ORDERS[0]) c.report('active');
    return settle();
  });
  return async () => { await c.start(); if (order !== ORDERS[0]) c.report('active'); };
}

const GOOGLE_STEP: [string, () => unknown][] = [
  ['a cancel', () => ({ type: 'cancelled', data: null })],
  ["Google's own network error (code 7)", () => { throw coded('7'); }],
  ['DEVELOPER_ERROR (code 10)', () => { throw coded('10'); }],
  ['an error with no code', () => { throw new Error('x'); }],
  ['a result with no idToken', () => ({ type: 'success', data: {} })],
];
const EXCHANGE_FAILS: [string, () => Promise<Reply>][] = [
  ['a thrown fetch', async () => { throw new TypeError('Network request failed'); }],
  ['a 500', async () => ({ status: 500 })],
  ['a 429', async () => ({ status: 429, headers: { 'Retry-After': '30' } })],
  ['a 422', async () => ({ status: 422, body: { code: 'no_email' } })],
  ['a 409 with a refusal code', async () => ({ status: 409, body: { code: 'terms_version_mismatch' } })],
  ['a 200 with no tokens', async () => ({ status: 200, body: { user: USER } })],
];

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
      const { pass, age, zeros } = load();
      await pass();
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

  it('invariant 17 (items 88 and 89): opening the terms or the policy keeps the pass and never calls openURL', async () => {
    await jest.isolateModulesAsync(async () => {
      const { pass, age, shellAdapter, openURL, zeros } = load();
      await pass();
      shellAdapter.links.openLegalDoc('terms');
      shellAdapter.links.openLegalDoc('privacy');
      expect(age()).toBe('passed');
      expect(openURL).not.toHaveBeenCalled();
      zeros();
    });
  });
});

describe.each(ORDERS)('shadow · B1-RA-166 · the Google step settles through the adapter · %s', (order) => {
  it.each(GOOGLE_STEP)('invariant 16 (items 91, 94 and 95): %s resets the pass and shows the line, with 0 requests and 0 writes', async (_l, settle) => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      const before = c.state().ageEpoch;
      await chooser(c, order, settle)();
      expect(c.state()).toMatchObject({ age: 'unasked', signInPending: false, session: 'none' });
      expect(c.state().ageEpoch).toBeGreaterThan(before);
      expect(c.route()).toEqual({ name: 'age', notice: 'signInIncomplete' });
      c.zeros();
    });
  });

  it.each(EXCHANGE_FAILS)('item 94: an account is chosen and the exchange fails with %s: the pass is kept and sign-in stays', async (_l, fail) => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      c.net.exchange = fail;
      await chooser(c, order, () => ACCOUNT)();
      expect(c.fetchSpy).toHaveBeenCalledTimes(1);
      expect(c.state()).toMatchObject({ age: 'passed', signInPending: false, signInIncomplete: false, session: 'none' });
      expect(c.route()).toEqual({ name: 'signIn' });
      expect(c.Keychain.setGenericPassword).not.toHaveBeenCalled();
    });
  });
});

describe('shadow · B1-RA-166 / B1-RA-167 · the edges of the Google step', () => {
  it('B1-RA-162: the Play services check fails (its dialog is shown over the app): reset with the line, and the chooser is never opened', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      (c.GoogleSignin.hasPlayServices as jest.Mock).mockRejectedValue(coded('PLAY_SERVICES_NOT_AVAILABLE'));
      await c.start();
      expect(c.GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(c.route()).toEqual({ name: 'age', notice: 'signInIncomplete' });
      expect(c.state().signInPending).toBe(false);
      c.zeros();
    });
  });

  it('item 95: the line is gone after the next exit, and after the next pass', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      await chooser(c, ORDERS[0], () => ({ type: 'cancelled', data: null }))();
      expect(c.route()).toEqual({ name: 'age', notice: 'signInIncomplete' });
      c.report('background');
      c.report('active');
      expect(c.route()).toEqual({ name: 'age', notice: 'none' });
      await c.pass();
      await chooser(c, ORDERS[0], () => ({ type: 'cancelled', data: null }))();
      await c.pass();
      expect(c.state()).toMatchObject({ age: 'passed', signInIncomplete: false });
    });
  });

  it('item 81 inside the exchange: Home after the account was chosen, and the exchange fails while away: asked again, no line', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      c.net.exchange = async () => { c.report('background'); return { status: 500 }; };
      await chooser(c, ORDERS[0], () => ACCOUNT)();
      c.report('active');
      expect(c.route()).toEqual({ name: 'age', notice: 'none' });
    });
  });

  it("the charter's stated bound: Home during the exchange and a return before it fails keeps the pass", async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      c.net.exchange = async () => { c.report('background'); c.report('active'); return { status: 500 }; };
      await chooser(c, ORDERS[0], () => ACCOUNT)();
      expect(c.state().age).toBe('passed');
      expect(c.route()).toEqual({ name: 'signIn' });
    });
  });

  it('hole 3 (B1-RA-175): a second press while a step is in flight reaches no SDK, dispatches no off and keeps the pass', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      let release!: (v: unknown) => void;
      (c.GoogleSignin.signIn as jest.Mock).mockImplementation(() => new Promise((r) => { release = r; }));
      const first = c.start();
      await tick();
      await c.start();
      expect(c.GoogleSignin.hasPlayServices).toHaveBeenCalledTimes(1);
      expect(c.GoogleSignin.signIn).toHaveBeenCalledTimes(1);
      expect(c.state()).toMatchObject({ age: 'passed', signInPending: true });
      release({ type: 'cancelled', data: null });
      await first;
      expect(c.state().signInPending).toBe(false);
    });
  });

  it('B1-RA-163 and hole 5 (invariant 18): a success while the app is in the background signs in, and SIGNED_IN precedes the off', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      c.net.exchange = async () => OK200;
      (c.GoogleSignin.signIn as jest.Mock).mockImplementation(async () => { c.report('background'); return ACCOUNT; });
      const seen: St[] = [];
      const un = c.bootStore.subscribe(() => seen.push({ ...c.state() }));
      await c.start();
      un();
      expect(c.Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
      expect(seen.some((s) => s.signInPending)).toBe(true);
      const raised = seen.findIndex((s) => s.signInPending);
      const lowered = seen.slice(raised).find((s) => !s.signInPending);
      expect(lowered && lowered.session).toBe('active');
      c.report('active');
      expect(c.state().session).toBe('active');
      expect(['age', 'ageBlocked', 'signIn']).not.toContain(c.route().name);
    });
  });

  it('hole 6 (invariant 19, F-ABANDON A): back while pending resets, frees the latch, and a late 200 installs nothing', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      await c.pass();
      (c.GoogleSignin.signIn as jest.Mock).mockResolvedValue(ACCOUNT);
      let answer!: (r: Reply) => void;
      let sent: any;
      c.net.exchange = (init) => new Promise<Reply>((r) => { sent = init; answer = r; });
      const first = c.start();
      for (let i = 0; i < 10 && !c.fetchSpy.mock.calls.length; i += 1) await tick();
      expect(c.fetchSpy).toHaveBeenCalledTimes(1);
      c.ageAdapter.exit('back');
      expect(c.state()).toMatchObject({ age: 'unasked', signInPending: false, signInIncomplete: false });
      expect(sent && sent.signal && sent.signal.aborted).toBe(true);
      answer(OK200); // a transport that ignored the abort: the mark, not the abort, is the guard
      await Promise.resolve(first).catch(() => undefined);
      await tick();
      expect(c.Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(c.kv).not.toHaveBeenCalled();
      expect(c.state().session).toBe('none');
      expect(c.route()).toEqual({ name: 'age', notice: 'none' });
      await c.pass();
      (c.GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({ type: 'cancelled', data: null });
      await c.start();
      expect(c.GoogleSignin.signIn).toHaveBeenCalledTimes(2);
    });
  });

  it('reducer property, hand-dispatched (it proves the reducer, never the adapter): invariants 9, 16, 19, 20 and 21 over every event sequence up to length 5', async () => {
    await jest.isolateModulesAsync(async () => {
      const c = load();
      const d = (e: object) => c.bootStore.dispatch(e);
      const EVENTS = ['pass', 'block', 'back', 'bg', 'fg', 'on', 'offReset', 'offKeep'] as const;
      type Ev = (typeof EVENTS)[number];
      let m = { age: 'unasked', pending: false, fg: true, deferred: false };
      const reset = () => { d({ type: 'PRE_SIGNIN_EXIT', cause: 'back' }); c.report('active'); m = { age: 'unasked', pending: false, fg: true, deferred: false }; };
      const valid = (e: Ev) =>
        e === 'pass' || e === 'block' ? m.age === 'unasked' && !m.pending
        : e === 'on' ? m.age === 'passed' && !m.pending
        : e === 'offReset' || e === 'offKeep' ? m.pending
        : true;
      function step(e: Ev) {
        const epoch = c.state().ageEpoch;
        let resets = false;
        if (e === 'pass') { d({ type: 'AGE_PASSED', attestation: { over16: true, on: '2026-11-27' } }); m.age = 'passed'; }
        if (e === 'block') { d({ type: 'AGE_BLOCKED' }); m.age = 'blocked'; }
        if (e === 'back') { d({ type: 'PRE_SIGNIN_EXIT', cause: 'back' }); m = { ...m, age: 'unasked', pending: false, deferred: false }; resets = true; }
        if (e === 'bg') { c.report('background'); m.fg = false; if (m.pending) m.deferred = true; else { m.age = 'unasked'; resets = true; } }
        if (e === 'fg') { c.report('active'); m.fg = true; }
        if (e === 'on') { d({ type: 'SIGN_IN_PENDING', on: true }); m.pending = true; }
        if (e === 'offReset') { d({ type: 'SIGN_IN_PENDING', on: false, settle: { signedIn: false, resetAge: true } }); m = { ...m, age: 'unasked', pending: false, deferred: false }; resets = true; }
        if (e === 'offKeep') {
          d({ type: 'SIGN_IN_PENDING', on: false, settle: { signedIn: false, resetAge: false } });
          if (m.deferred && !m.fg) { m.age = 'unasked'; resets = true; }
          m = { ...m, pending: false, deferred: false };
        }
        const s = c.state();
        const r = c.route();
        expect([e, s.age, s.signInPending]).toEqual([e, m.age, m.pending]);
        if (r.name === 'signIn') expect(s.age).toBe('passed'); // invariant 9
        if (s.signInIncomplete) expect([s.age, r.name, r.notice]).toEqual(['unasked', 'age', 'signInIncomplete']); // invariant 20
        if (e === 'pass' || e === 'block' || e === 'back' || (e === 'bg' && resets) || e === 'offKeep') expect(s.signInIncomplete).toBe(false);
        if (resets) expect(s.ageEpoch).toBeGreaterThan(epoch); // invariant 21
        else expect(s.ageEpoch).toBe(epoch);
      }
      let ran = 0;
      const walk = (depth: number, path: Ev[]) => {
        if (depth === 0) return;
        for (const e of EVENTS) {
          reset();
          let ok = true;
          for (const p of path) { if (!valid(p)) { ok = false; break; } step(p); }
          if (!ok || !valid(e)) continue;
          step(e);
          ran += 1;
          walk(depth - 1, [...path, e]);
        }
      };
      walk(5, []);
      expect(ran).toBeGreaterThan(1000);
      expect(c.Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(c.kv).not.toHaveBeenCalled();
      expect(c.fetchSpy).not.toHaveBeenCalled();
    });
  });
});

=== shadow.policyNotice.test.ts (R3) ===
// B1-RA-168, B1-RA-174 · DEC-194 items 92, 96 and 97; P1 charter §2 C10 at 2ff1630. The pure rule of
// src/pages/P1/system/policyNotice.ts. With S the server's version, B the bundled version and L the dismissed key:
// show only when S and B are positive integers, S > B, and L is absent, malformed or below S. Everything else shows
// nothing: equal, a rollback, an absent, null or malformed S, a null B. A dismissal stores S and never lowers the key.
// Every value is planted: before M4 the real constants are null and the rule would pass on an empty mechanism.
// RED until the module lands. Only the two exports' names and argument shapes may adapt.
export {};

import { shouldShowPolicyNotice, keyAfterDismiss } from '../pages/P1/system/policyNotice';

const show = (server: unknown, bundled: unknown, last: unknown) => shouldShowPolicyNotice({ server, bundled, last } as never);
const posInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
const BAD = [undefined, null, 0, -1, 1.5, NaN, Infinity, 2 ** 53, '3', true, {}, []];

describe('shadow · B1-RA-168 · the policy-changed notice', () => {
  it.each([
    ['S above B, never dismissed', 3, 2, undefined, true],
    ['S above B by a thousand', 1002, 2, undefined, true],
    ['S above B, an older version dismissed', 3, 2, 2, true],
    ['S above B, this version dismissed', 3, 2, 3, false],
    ['S equal to B (a first install of a current build)', 2, 2, undefined, false],
    ['S below B (a server rollback)', 1, 2, undefined, false],
    ['a rollback after a dismissal (B1-RA-174: today a higher L silences S)', 3, 2, 20, false],
    ['a malformed key reads as absent: toward showing', 3, 2, 'x', true],
    ['a zero key reads as absent', 3, 2, 0, true],
    ['the bundled version is null (before the held branch)', 3, null, undefined, false],
    ['no server version (unreachable, or omitted while null)', undefined, 2, undefined, false],
  ])('%s', (_l, s, b, l, expected) => {
    expect(show(s, b, l)).toBe(expected);
  });

  it('a malformed server or bundled version never shows, and never throws', () => {
    for (const bad of BAD) {
      expect(show(bad, 2, undefined)).toBe(false);
      expect(show(3, bad, undefined)).toBe(false);
      expect(show(bad, bad, bad)).toBe(false);
    }
  });

  it('the rule over a grid of every value: show exactly when S and B are positive integers, S > B, and L is not a positive integer at or above S', () => {
    const GRID = [...BAD, 1, 2, 3, 4];
    let shown = 0;
    for (const s of GRID) for (const b of GRID) for (const l of GRID) {
      const want = posInt(s) && posInt(b) && s > b && !(posInt(l) && l >= s);
      expect([s, b, l, show(s, b, l)]).toEqual([s, b, l, want]);
      if (want) shown += 1;
    }
    expect(shown).toBeGreaterThan(0);
  });

  it('item 96: a dismissal stores the version shown, never lowers the key, and then shows nothing for that version', () => {
    expect(keyAfterDismiss(undefined, 3)).toBe(3);
    expect(keyAfterDismiss(2, 3)).toBe(3);
    expect(keyAfterDismiss(5, 3)).toBe(5);
    expect(keyAfterDismiss('x' as never, 3)).toBe(3);
    for (const [l, s] of [[undefined, 3], [2, 3], [5, 3], [3, 3]] as const) {
      expect(show(s, 2, keyAfterDismiss(l as never, s))).toBe(false);
    }
  });
});

STABILITY: Read at M1, not run. #309 holds: the tri-state refresh, the bounded refresh, the epoch-guarded bootstrap, the Keychain issue-order chain and socket recovery as single-flight, each pinned by its own suite. (R2b) The R2b charter closes RA-154, RA-158 and RA-159 in design. (R3) The R3 charter closes RA-162, RA-163, RA-165, RA-166, RA-167 and RA-168 in design, and the P1 parts of RA-172. Open: RA-173 (S2, NOT VERIFIED: the two foreground rules against the order a real chooser delivers), RA-174 and RA-175 (S3), RA-13 (S1, round 1, LE's), RA-14 (an evidence constraint), RA-16, RA-17, RA-23 and RA-46 (S2). None stops a lab-only build; RA-173's answer comes before the settle tests are written. Every S0 and S1 pin is owed before G7. Accepted, with where it is recorded: F-EXIT A's over-reset on a configuration recreation (DEC-196); a person who chooses an account in a chooser someone else left open signs in on the earlier pass (DEC-194 item 91, the owner chose against a timed deferral); a pass kept when the person leaves during the exchange and returns before it fails, at most 15 s (charter §4). Positions on the open forks: F-96K A (per account: it fails toward showing, and a device key would outlive every account); F-ABANDON A (abort: the mark is the guard, the commit point is pinned, and a late 429 of an abandoned attempt still sets P11's wait).
