B1 PK round 3 (targeted), wave 1 — G1 compliance brief delta for P1 and P11 @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13

## Covering note

Read at M1: the R3 charters `docs/design-v2/pages/B1/P1/charter.md` and `docs/design-v2/pages/B1/P11/charter.md`, `docs/design-v2/decisions/DEC-194.md` (items 91–98), my round-2 blocks in `docs/design-v2/pages/B1/P1/brief.md` and `docs/design-v2/pages/B1/P11/brief.md`, my verdict `docs/design-v2/pages/B1/verdicts/0021-G5-compliance-auditor-r2-1f483b367914.md`, the `halts` block of `docs/design-v2/pages/B1/gates.json`, and `TASKS.md:1235-1238` (MB-059). `docs/design-v2/decisions/DEC-196.md` exists at M1; I relied on the charters' account of it and did not re-read it. Items 99 and 100 are taken from the dispatch; I did not open the private record.

Web research: one fetch, because a charter change needed it. The policy-changed notice (item 92) is new, and my record held no clause on what Google requires when a policy changes. Source: Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy), fetched 2026-11-27, page dated "Last updated February 15, 2024". The fetch returned the sentences in segments; they are quoted as returned in P1's M19 c. Everything else rests on my 2026-11-26 fetches.

Result in short:
- Every 0021 finding that named a charter line is closed in the R3 charters, except P11-D3, which is closed in the charter but still open in the tree: MB-059 is unamended and still P2, and no `play-services-auth` or `play-services-base` pin exists in any Gradle file under `mobile/KokonadaHealth/android/`.
- P1-D3 (`shell.ending`) named a spec line. The charter was already right; it stays open until the R3 spec rewords it.
- Three new findings, none a HALT and none blocking the lab-only batch:
  - **R3-1 (P1 at the first policy version bump):** the order between raising `PRIVACY_POLICY_VERSION` and publishing the hosted page is not stated. A merge deploys the backend, so the notice could send people to a page that has not changed yet.
  - **R3-2 (P1 at the first policy version bump):** the notice is not a consent. Google's policy asks for a consent prompt before Google user data is used in a new way. A policy version of that kind cannot rely on the notice alone.
  - **R3-3 (P2):** the lab's policy-notice scenes should use a reserved example address, as P1-D10 already rules for the sample document.
- No new HALT. The listed HALTs are unchanged and match `gates.json` at M1.
- T9 note: items 99 and 100 are not in DEC-194 at M1, and the charter still lists F-95E and F-97P as the owner's to confirm. A batch PR or gate verdict that presumes them waits for the record.

=== BEGIN P1 brief-compliance ===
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
=== END P1 brief-compliance ===

=== BEGIN P11 brief-compliance ===
# P11 · Sign-in: compliance constraint brief (G1, R2, R2b)

Input SHA (R2b): ffc07a83436946ab6869fdee4f29a8140199e360. Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- (R3) Input SHA (M1): 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13. "(R3)" marks this round's changes. The round is limited to DEC-194 items 91–97 (item 98).
- Sources: my fetches of 2026-11-26. (R2) Nothing was re-fetched. (R2b) One re-fetch: Play User Data policy (https://support.google.com/googleplay/android-developer/answer/10144311), 2026-11-26. (R3) One fetch, for P1's policy-changed notice: Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy), 2026-11-27, page dated "Last updated February 15, 2024".
- Charter (R2): `docs/design-v2/pages/B1/P11/charter.md`. (R2b) The R2b revision, input J1b 2b1d03a3. (R3) The R3 revision, input L2 a12b6c2a, read at M1.
- Rulings (R2): `docs/design-v2/decisions/DEC-194.md` items 1–6, 22, 28–34, 38, 44, 66–80, and `docs/design-v2/decisions/DEC-195.md`. (R2b) DEC-194 items 81–88, and items 89–90 as the charter cites them. (R3) DEC-194 items 89–98 as recorded at M1, and DEC-196 as the charter cites it. Items 99 and 100 as the dispatch states them, not in DEC-194 at M1.
- (R2) Under P1-I B the age route is P1's. Its items moved to P1's brief.

## 1. External surfaces

| Surface | Detail at Y (R2: unchanged at I unless marked) |
|---|---|
| Google sign-in SDK | `@react-native-google-signin/google-signin` ^16.1.2 (`mobile/KokonadaHealth/package.json:16`), configured with only `webClientId` (`mobile/KokonadaHealth/src/auth/auth.ts:85`), so it uses the default openid, email and profile scopes. `hasPlayServices` and `signIn` are at `:97-98`. (R3) Every outcome of the v2 port carries `stage: 'google' | 'exchange'`, read only by the sign-in adapter (charter §2 C7). Nothing new is sent to Google. |
| Endpoints | POST /api/auth/google with `{idToken, platform, client}` (`mobile/KokonadaHealth/src/auth/auth.ts:112`). (R2) Later, `ageAttestation` and `termsVersion`, each only while its switch is on, and both off until M4 (item 69; charter §2 C7). (R2b) Also `ageConsent:{version, language, hash}` while recording is on. The response gains the codes `no_email`, `terms_version_mismatch`, `age_consent_mismatch`, `recording_off` and `attestation_required` (T8, charter §9). (R3) Also the request field `termsLanguage` whenever `termsVersion` is sent, the echo `terms:{version, language}`, and the response field `policy:{version}` on the 200. All are additive and absent at today's defaults (T8, charter §9). |
| Stored server-side | name, email, Google subject. The picture is no longer stored (`backend/app/controllers/authController.js:22,67`). Earlier stored values still exist in `backend/app/models/User.js:18` and are exported at `backend/app/services/privacy/userDataExport.js:56` until item 44's class (b) purge (R2: BE-277, charter LG-B1-1). (R2) Later: `termsAcceptance{version, at}` and the age record (see R2-1). (R2b) `ageAttestation{over16, at}` and `ageConsent{purpose:'age_check', version, language, textHash, at}`, written once (items 86, 90), erased with the User document, and exported (charter LG-B1-1). (R3) `termsAcceptance{version, language, at}` (item 93; T4), exported with its language. Nothing is stored for the policy version. |
| Google button assets | six pre-approved PNGs (`mobile/KokonadaHealth/assets/brand/google/README.md:9-22`), hashed by `mobile/KokonadaHealth/src/auth/__tests__/googleBrandAssets.test.ts:38-43` |
| Brand | BrandMark and the wordmark |
| Fonts | Heebo and Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md`) |
| Legal links | the privacy link (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15-25`); (R2) `TERMS_OF_USE_*`, added by the held branch (charter §3), with Hebrew twins. (R2b) Both open P1's in-app reader as bundled text, never `openURL` (items 88, 89). (R3) The ⟦privacy contact⟧ is selectable text inside `who`, never a link. P11's closure makes 0 `openURL` calls (charter §3, §10). |
| Terms checkbox | the F10 Checkbox, `signIn.terms.label` (item 31). (R2b) The reader opens over the mounted page, so the tick is kept. (R3) The tick survives an exchange failure. It does not survive a cancel or a Google-step error, because the page unmounts (charter §3). |
| (R2) Parental line | `signIn.parental`, for everyone (item 70) |
| (R2) AI line | the shared `legal.aiDisclosure.short` heldCopy inside the first layer `use` (item 38). v1 keeps its own line until the cutover (item 77). (R3) It is bound as its own element after `signIn.notice.firstLayer.recipients`; `use` is retired as a key name (charter §6). |
| Apple | iOS-only slot (CMP-104) |
| OS permissions | none |
| Spotify and YouTube | not called. YouTube is sealed (`backend/app/config/youtubeSeal.js:3-9`). Spotify is dormant through version 1 (item 34). |

## 2. MUST

- **M1 · CMP-099.** The button is Google's pre-approved image, unmodified, for the current face.
  - Source: "Your website or app must follow these guidelines to complete the app verification process."
  - Source: "you must preserve the aspect ratio so that the Google logo is not stretched."
  - Source: "you can't change the size or color of the Google "G" logo."
  - Never tinted, dimmed, padded, cropped, overlaid, mirrored or re-exported.
  - The busy state leaves the image untouched and inert, with "Signing in…" as text. v1's ActivityIndicator (`mobile/KokonadaHealth/src/auth/GoogleSignInButton.tsx:2`) does not carry into v2.
  - (R2) Charter §3 and §8: every settled frame is at opacity 1 and native scale, and there is no tint at any settled frame. The crossfade runs at most once per 400 ms. COMPLIANT.
  - (R2b) Under F-WAIT B, the Well holds the hint in the button's place while the wait runs. The image is absent, never dimmed. COMPLIANT.
  - (R3) Item 91 leaves the image untouched. After a cancel or a Google-step error the page unmounts; while a wait runs, on return too, the image is absent, never dimmed (charter §4, §11). COMPLIANT.
- **M2 · CMP-100 and CMP-101.** The label is the drawn "Sign in with Google". Source: "Don't … use the term "Google" by itself in the button to represent the action". The button is "displayed at least as prominently as other third party sign-in options". On Android the Apple slot renders 0 nodes, so the Google button is the only third-party option.
- **M3 · The terms checkbox (items 30, 31 and 33) and the Google button.** An unticked checkbox must not change the Google image (M1).
  - (R2) **CLOSED** by DEC-195 FY-1 A, which is my option (b): the button is hidden until the tick, and every settled frame is at full opacity (charter §3, §4, §10).
  - Forbidden still: a dimmed, greyed, overlaid or `opacity` < 1 resting image.
  - The checkbox is never pre-ticked. Its wording is regulatory's.
- **M4 · CMP-026.** The hosted privacy policy is linked on sign-in before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA." The same address appears in the store listing.
  - (R2b) **CHANGED by DEC-194 items 88 and 89.** On P11 the policy is displayed in P1's reader as bundled text, which meets "display". The hosted address stays the store listing's address and is shown in the reader as selectable text. The conditions of P1's M18 a and d bind here.
  - (R3) P1's M18 f (labelling) and the reader's top line (item 97) bind here too.
- **M5 · CMP-081.** The link is in the app on P11. Source: Play Health Content and Services, "Your app must post a privacy policy link in the designated field within Play Console" and "a privacy policy link or text within the app itself". The in-app address, the Health Connect rationale address (`mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`), the Play Console field and the OAuth consent screen are one address.
  - At Y, both spellings name the superseded DEC-116 address. DEC-186 (`docs/design-v2/DECISIONS.md:193`) moved it to kokonada.com/privacy/.
  - Google's verification requirements: "The Privacy Policy should be hosted within the domain that hosts your homepage", it "must be linked from the OAuth consent screen", and the homepage link "should match the link you added on your OAuth consent screen configuration".
  - Change the address on the held branch, J18, (c), with `legalLinks.test.ts` keeping the two spellings equal.
  - (R2) **CLOSED in plan** by charter §3 Privacy link. (R2) The Hebrew twins (item 73) carry the same address. The HALTs stay listed.
  - (R2b) **CHANGED.** The in-app half is met by text in the app (Play User Data, re-fetched: "a privacy policy link or text within the app itself"). The single hosted address still binds the Play Console field, the OAuth consent screen, `strings.xml:6` and the address shown in the reader. Play adds that it must be "available on an active, publicly accessible and non-geofenced URL (no PDFs)" and "non-editable".
- **M6 · Accurate first layer.** Source: Google API Services User Data Policy, "Be transparent about the data you access with clear and prominent privacy disclosures", and the disclosures must explain how the app accesses, uses, stores and shares Google user data. Since #310, Kokonada keeps the Google name, email address and account ID only.
  - The default `profile` scope means the ID token still carries the picture claim (`auth.ts:85`), which the server reads and discards (`authController.js:22`).
  - The first-layer text must not say the picture is kept. Whether it must name the picture as received and not kept is regulatory's to word.
  - Until item 44's purge runs, any stored values must be disclosed in the policy.
  - (R2) **CLOSED for the charter**: §6 `who` names "keeps" the Google name, email address and Google account ID. The wording is regulatory's.
  - (R2b) The truth-gated `who` clause for the terms version and the age record once recording is on (charter §6, REG-P11-R2-2) keeps the first layer accurate. COMPLIANT.
  - (R3) That clause now also covers the language of the terms accepted (item 93). "Error reports" and "email" in `recipients` are each truth-gated, and a recipient that receives nothing is not named (charter §6). Source, re-read for R3: "Your Privacy Policy and all in-product privacy notifications should be accurate, comprehensive, and easily accessible." COMPLIANT in the charter; the two facts are settled before M4.
- **M7 · Least privilege.** Request no Google scope beyond openid, email and profile. Source: "Only request access to the permissions necessary to implement your application's features or services." No `scopes`, `offlineAccess` or `forceCodeForRefreshToken` is added to `configure`. The age step adds nothing to the Google request.
  - (R2) **CLOSED** by the charter §2 C7 pin.
- **M8 · The Credential Manager decision (NEEDS CHANGE, not a HALT).** google-signin 16.1.2's Android module uses the legacy `GoogleSignInClient` / `GoogleSignIn` API, on play-services-auth 21.4.0 by default.
  - Google's guide: "Google Sign-In for Android (as part of com.google.android.gms:play-services-auth) is deprecated and will be removed from the Google Play services Auth SDK in a future release." The Play Games schedule says "Since September 2026, the Google Sign-In for Android API is no longer supported."
  - Required before the cutover: a TASKS row and decision to migrate to Credential Manager with "Sign in with Google". The pre-approved button assets stay valid there ("Fully supports the standard button").
  - Required until then: an explicit play-services-auth version pin that is never bumped past a release that removes GSI, and Google sign-in on the release client as a G11P item.
  - (R2) **CHANGED:** absorbed in charter §5 and §10 (G11P release sign-in). Still, at I `TASKS.md` has no row, and no `googlePlayServicesAuthVersion` pin exists under `mobile/KokonadaHealth/android/`. STILL OPEN as R2-3.
  - (R2b) **CHANGED, corrected.** The row exists: MB-059 (`TASKS.md:1235-1238`). Its compliance update of 2026-11-25 records that `play-services-auth` 22.0.0 (2026-08-26) and `play-services-base` 18.11.0 (2026-09-17) removed the legacy API. So the pin must hold `play-services-auth` below 22.0.0 and `play-services-base` below 18.11.0, with a dependency-report guard. At J2, no pin exists under `mobile/KokonadaHealth/android/`. Charter §5's new MB- row would duplicate MB-059; see R2b-5.
  - (R3) **CHANGED.** Charter §5 now cites MB-059, files no duplicate, names both pins with the guard, and binds them to any release build. That closes the charter half. In the tree at M1, MB-059 is still P2 and unamended (`TASKS.md:1235-1238`), and no Gradle file under `mobile/KokonadaHealth/android/` names `play-services-auth` or `play-services-base`. The amendment and the pin are STILL OPEN, as a release-build condition.
  - (R3) Charter §5 also records that a Credential Manager bottom sheet may never report the app in the background, so the item-91 reset never depends on a background being observed. The migration therefore cannot weaken the reset.
- **M9 · CMP-102.** Google sign-in uses the native SDK (Credential Manager after migration). No WebView. (R2b) The legal reader uses no WebView either.
- **M10 · CMP-130.** Locked spellings: "Google", "Google Play services" in `signIn.error.playServices`, and "Sign in with Google". They stay in Latin in Hebrew and are bidi-isolated.
  - (R3) **CHANGED.** `signIn.error.playServices` is retired (item 94; charter §6). A Play services failure is a Google-stage outcome: it lands on P1's age route under a line that names no provider. No v2 string now carries "Google Play services". The locks on "Google" and "Sign in with Google" stand, and bind any exchange-stage copy that names Google, such as `signIn.error.noEmail`.
- **M11 · CMP-103, CMP-099 and DEC-051.** The English pre-approved image is used until F7. Source: "Localization of this text … is permitted and encouraged", not required. (R2) **CLOSED** by DEC-195 P11-A.
- **M12 · CMP-122, the voice face.** No voice-role string (`signIn.tagline`, in EN or HE) may contain U+05F4 or any code point missing from the shipped Bellefair cmap (`mobile/KokonadaHealth/assets/fonts/README.md:68-70`). A planted ״ must fail the guard. Heebo strings are not restricted.
  - (R2) **CLOSED in plan** by charter §0.3, §6 and §10 Jest.
  - (R2b) The bundled terms and policy opened from P11 fall under P1's R2b-2.
  - (R3) P1's R2b-2 is closed in plan: the reader renders no voice-role text, with a pin (P1 charter §7).
- **M13 · CMP-117.** Before any build reaches anyone else, the P14 licences page shows each family's copyright line and OFL. The fonts are not linked into the APK at Y (`mobile/KokonadaHealth/assets/fonts/README.md:75-80`). (R2) STILL OPEN, at P14.
- **M14 · CMP-110.** None of these is ever under a system bar at any font scale or scroll position: the first layer, (R2) the parental line, the links, the checkbox, the status line and the Google target (Android 16 edge-to-edge).
  - (R2) **CLOSED in plan** by charter §10, idle on API 36 with 3-button and gesture navigation. Evidence owed.
  - (R3) The wait hint in the button's place is in the same list.
- **M15 · CMP-089.** (R2, CHANGED by items 33, 69 and 80) These are new collected fields:
  - the terms version and time;
  - the age consent record, which once recording is on must be the full item-80 record (R2-1).

  They are T4 and owner (c), and they go into the Data safety answers before any Play upload. Both switches are off until M4.
  - (R2b) **CLOSED in the charter** (C7, LG-B1-1, the export and the declarations). The Data safety answers remain owed at the first upload: they "must consistently match your app's privacy policy disclosures" (Play User Data).
  - (R3) Item 93 adds the language of the terms acceptance: a new field on a user-data path (T4, owner (c)). **CLOSED in the charter:** C7 sends `termsLanguage`, LG-B1-1 records and echoes it, and the export and `docs/PRIVACY_DECLARATIONS.md` carry it. The Data safety answers at the first upload cover it. The policy version adds no user field.
- **M16 · CMP-104 and CMP-105, iOS later.** Wherever Google sign-in is offered on iOS, Sign in with Apple is offered as an equivalent. Source: App Review 4.8, "must also offer as an equivalent option another login service" limited to name and email, which "allows users to keep their email address private", with no ad tracking without consent. The Android slot stays code-only (DEC-195 P11-B, P11-C). The HIG was not fetched (iOS is frozen).
- **(R2) M17 · The AI line in the first layer (CMP-134, CMP-109).**
  - It names no provider and suggests no provider feeds or endorses the inference. Source: Spotify Policy II.1.
  - It is the one shared key `legal.aiDisclosure.short`, bound and never re-typed, entering only with the held branch (item 77).
  - It is truth-gated with OQ-3.
  - (R3) It is bound as its own element after `recipients`, not inside a key (charter §6). No compliance effect.
- **(R2) M18 · Store identity (item 29).** The ⟦controller⟧ in `who` must match the Play developer account name at the first upload (R2-6). (R2b) CLOSED as carried (charter §6).
- **(R2) M19 · Target audience (item 70; CMP-027, CMP-094).** The `signIn.parental` line states that a user under 18 uses the app with a parent's consent. The store target-audience answers at the first upload must be consistent with the 16+ gate and that line, with no child-appeal listing elements. Carried to P13 (R2-7). The form's current age groups were not re-fetched, and that is UNVERIFIED here. (R2b) CLOSED as carried (charter §6).
- **(R2b) M20 · Refusal copy (CMP-098, CMP-130).** `signIn.error.termsOutdated` and `signIn.error.attestationRequired` (charter §6, proposed N): from compliance's side, N is acceptable on three conditions:
  - they name no store, or name it only as "Google Play" in locked Latin, bidi-isolated;
  - they promise an update only when one can exist, which charter §2's rule (no server version bump before a forced-update path) secures;
  - they blame no provider.
  - (R3) Both are exchange-stage outcomes, so they still show on this page with the pass and the tick kept (charter §4).
- **(R2b) M21 · The rate-limited wait (CMP-098).** Copy never promises a wait shorter than the server's (charter §8). F-WAIT B meets this, A does not.
  - (R3) **CLOSED in the charter.** F-WAIT B is ruled (DEC-196). The hold lives in the adapter, so it outlives the page's unmount and a new pass, and a press inside it makes 0 Google calls. Above 900 s no number is shown. `signIn.wait.over` says only that the person can try again (charter §2, §6, §8; P11-D4).
- **(R3) M22 · The stage of an outcome (DEC-194 items 91 and 94).** Only exchange-stage outcomes are drawn on this page. A Google-stage outcome never shows here as an error, and this page has no wording for a cancel (charter §3, §4, §8). The line a person sees after such a reset is P1's, under P1's M20. My 0021 conditions are met: `signIn.error.noEmail` stays on this page, no provider is blamed, and the wait outlives the reset.
- **(R3) M23 · The policy version on the exchange (DEC-194 items 92 and 97).** The 200 may carry `policy:{version}`, handed to P1's policy port after the install. It is never required, it comes from Kokonada's own backend, and nothing is stored for it (charter §2). P1's M19 holds the constraints. No new recipient.

## 3. MUST NOT

- **N1.** No home-made Google button, no Google Sans text button, no G without the button boundary and text, no busy spinner over the image.
- **N2.** No email sign-in surface. POST /signup and /login are not consumed. (R2) Charter §2 amends BE-256 or files a new row for their bypass of both fields.
- **N3.** No health claim in the first layer beyond the truth-gated optional clause (charter §6, item 37). No provider name in any AI text (CMP-134). (R2) The age-route half of N3 moved to P1's brief.
- **N4.** No build reaches anyone but the owner while §8's HALTs are open. No Play upload while CMP-093 is open.
- **N5.** No terms text on screen before it exists and is hosted. The terms link is a reserved place until the held branch (R2, charter §3). The terms must carry CMP-048 (YouTube III.A.1) before YouTube is unsealed, and CMP-065 (the Garmin protections) before Garmin opens under item 42. (R2b) Whether selectable text in the reader meets those providers' link duties is UNVERIFIED (P1's R2b-4).
- **(R2b) N6.** P11 never calls `openURL` for the policy or the terms (charter §10 Jest), and never builds a second reader. (R3) P11's closure makes 0 `openURL` calls at all: the contact is selectable text (charter §10).
- **(R3) N7.** No Google-step error and no wording for a cancel on this page. No claim that sign-in will work once a wait is over. No promised wait shorter than the server's (charter §8).

## 4. Open questions

- **OQ-1 (checkbox scope).** (R2) **CHANGED.** Item 31 rules a separate terms-only checkbox. YouTube III.A.2 ("Each API Client must require users to agree to a privacy policy before users can access the API Client's features") stays dormant while YouTube is sealed. When it unseals, a privacy-policy agreement is owed, in the terms text or as its own tick. The checkbox design allows both.
- **OQ-2.** CMP-065: the Garmin agreement §5.3 terms protections (repo copy, not re-fetchable). If Garmin keys open before 12-19 (item 42), the hosted terms must carry them at the cutover. (R2) STILL OPEN.
- **OQ-3.** Whether the tagline "Music tuned to how you feel." and the AI line in the first layer are true, with Spotify dormant (item 34) and the music provider open (DAN-135). CMP-098 and Play Deceptive Behavior ("misrepresent their functionality, or claim impossible features") apply. This is truth-gated at M4. (R2) STILL OPEN. Item 38 now fixes the AI line's meaning.
- **OQ-4.** Whether OAuth brand verification applies to basic scopes is UNVERIFIED. The homepage and policy must sit on the verified domain regardless (M5). (R2) STILL OPEN.
- **OQ-5 (T9).** (R2) **CLOSED** for the rulings this page presumes. DEC-194 and DEC-195 are recorded at I. (R2b) Items 89–90 wait for their DEC-194 entry before a batch PR or gate verdict presumes them (P1 charter §0.8). (R3) Items 89–98 are recorded at M1. Items 99 and 100 are not; nor are the rulings on F-96K, F-ABANDON and F-93. A batch PR or gate verdict that presumes any of them waits for the record.
- **(R2b) OQ-6 (the reader, G5).** Answered in P1's brief, §7c. For this page: the in-app copies meet Google's sign-in and OAuth duties, because the OAuth consent screen keeps the hosted URL and the branding guidelines set no link duty. The contact row's reset on `signIn` engages no store or provider rule (O-9 is regulatory's and the owner's). (R3) Recorded in charter §5. O-9 is not raised: the contact is selectable text, so no reset arises.
- **(R3) OQ-7 (F-93, the wire shape of the terms language).** The architect's. No store or provider rule bears on it. Either shape meets M15, as long as the server refuses one field without the other before any write, which the charter pins.

## 5. Locked strings

| Key | Value | Lock |
|---|---|---|
| `signIn.google.a11y` | "Sign in with Google" | DEC-104, the drawn words |
| `brand.wordmark` | "Kokonada" | — |
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21`. (R2b) v1 only; false and unused on v2 |
| `PRIVACY_POLICY_OPEN_FAILED` | — | `:25`. (R2b) v1 only |
| `PRIVACY_POLICY_URL` | bound, with the M5 change on the held branch | — (R2b) shown as selectable text in the reader |
| (R2) Hebrew twins of `PRIVACY_POLICY_*` | held branch, item 73; same URL | — |
| `signIn.error.playServices` | must keep "Google Play services" verbatim | — (R3) retired with the key (item 94; M10). No v2 string carries the phrase |
| (R2) `TERMS_OF_USE_LABEL` | "Terms of use" (replaces my `signIn.links.terms`) | reserved until the held branch. (R2b) `_HINT` and `_OPEN_FAILED` are not needed (charter §3) |

## 6. Reserved slots

All are heldCopy unless marked:
- `signIn.tagline` (collapsible; voice role under the U+05F4 guard);
- `signIn.notice.firstLayer.who`, `.use` and `.choice` (required, never collapsible);
  - (R3) `.recipients` replaces `.use` as the key name (charter §6). The shared AI constant follows it as its own bound element;
- (R2) `signIn.parental` (required, item 70);
- `TERMS_OF_USE_*` (reserved place until the held branch; R2 replaces `signIn.links.terms`);
- `signIn.terms.label` with its required state (never pre-ticked);
- ⟦controller⟧ (item 28) and ⟦privacy contact⟧ (item 22), bound constants on the held branch (J18, (c));
- (R2) the age slots moved to P1 (P1-I B);
- (R2b) the bundled terms and policy (`src/legal/documents/**`, R, shared with P1, P9 and P14);
- (R3) N, not held: `signIn.error.rateLimitedLater`, `signIn.wait.hint` and `signIn.wait.over`, under M21 and N7.

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Google button assets | COMPLIANT on hashes. The re-hash against Google's current archive is UNVERIFIED. |
| Busy, idle and tick-gated states | COMPLIANT (M1, M3; FY-1 A) |
| Privacy link | HALT open (§8); the address is COMPLIANT in plan (M5). (R2b) It opens in the in-app reader: COMPLIANT in design (M4, M5) |
| First layer | COMPLIANT in the charter (M6, M17); the wording is regulatory's; OQ-3 is truth-gated |
| Parental line | COMPLIANT as a reserved slot; R2-7 carried |
| Scopes | COMPLIANT (M7) |
| SDK | NEEDS CHANGE (M8; R2-3): no TASKS row and no pin at I. (R2b) MB-059 is the row; the pin is owed before any release build (R2b-5). (R3) The charter cites MB-059; at M1 the row is unamended and the pin is absent, so NEEDS CHANGE stands for any release build |
| Fonts | COMPLIANT on licences and the voice guard in plan; P14 owed (M13) |
| Apple slot | COMPLIANT for Android |
| Exchange body and stored record | (R2) NEEDS CHANGE: R2-1. (R2b) COMPLIANT in the charter. (R3) Still COMPLIANT in the charter with the terms language (M15) |
| (R2b) Refusal copy and wait | COMPLIANT as proposed N, under M20 and M21 (F-WAIT B). (R3) M21 is closed in the charter |
| Data safety | NEEDS CHANGE at the first upload (M15) |
| (R3) Reset on the Google step | COMPLIANT in plan (M22; M1 unaffected) |
| (R3) Policy version on the exchange | COMPLIANT in plan (M23) |

## 7a. (R2) Status of my round-1 items

- **G1 items:**
  - M1, M2, M9, M10 and M16 COMPLIANT.
  - M3 CLOSED (FY-1 A).
  - M4 STILL OPEN (HALT).
  - M5 CLOSED in plan (charter §3).
  - M6 CLOSED for the charter (§6).
  - M7 CLOSED (§2 pin).
  - M8 CHANGED, STILL OPEN (R2-3).
  - M11 CLOSED (P11-A).
  - M12 CLOSED in plan.
  - M13 STILL OPEN (P14).
  - M14 CLOSED in plan (§10).
  - M15 CHANGED (item 80).
  - OQ-1 CHANGED. OQ-2, OQ-3 and OQ-4 STILL OPEN. OQ-5 CLOSED.
- **G5 items:**
  - P11-C1 COMPLIANT.
  - P11-C2 CLOSED (charter §3, §10).
  - P11-C3 CLOSED in plan (§3).
  - P11-C4 CHANGED, STILL OPEN (R2-3).
  - P11-C5 CLOSED in plan.
  - P11-C6 CLOSED in plan (§10; P1 §12 for the age screens).
  - P11-C7 CLOSED (P1 §3 Contact; P11 §10 Jest).
  - P11-C8 CLOSED (§2 pin).
  - P11-C9 CLOSED by item 66 and P1-I B. The age section leaves P11's spec.

## 7b. (R2) New findings

- **R2-1 · P1 · item 80 against LG-B1-1 and C7.** The server half records `ageAttestation{over16:true, at}` and the client half sends `ageAttestation:{over16:true}`. Item 80 requires purpose, text version, language and text hash once recording is on.
  - Fix: as in P1's brief R2-1. The exchange body, `User.js`, the echo-and-refuse rule and the G7 contract test carry the full record. The export and `docs/PRIVACY_DECLARATIONS.md` list it. It stays off until M4. T4 and owner (c).
- **R2-3 · P1 · the Credential Manager decision is not tracked.**
  - Rule: Google's deprecation notice (M8). CLAUDE.md § Working rules, "Every finding becomes a `TASKS.md` row at once".
  - Fix: file the row now. Add the explicit `play-services-auth` pin in LA's lane before any release build.
- **R2-6 · P2 · item 29.** As in P1's brief.
- **R2-7 · P2 · item 70 and the store target audience.** Carried to P13 and the first upload (M19).

## 7c. (R2b) Status of my round-2 findings, and new findings at J2

- **R2-1: CLOSED** by charter C7 (`ageConsent` in the exchange; the hash form; `shadow.ageConsentHash`; the echo with strict comparison; both directions pinned), LG-B1-1 (`AGE_CONSENT_VERSION` and `AGE_CONSENT_TEXT_HASHES`; 409 `age_consent_mismatch`; written once per items 86 and 90; refuse first, write once; the export; the declarations) and the G7 file `backend/tests/shadow.ssoAttestation.test.js` on MongoMemoryServer. The behaviour is NOT VERIFIED until that file runs.
- **R2-3: CHANGED, corrected.** My round-2 statement that no TASKS row existed was wrong: MB-059 (`TASKS.md:1235-1238`) is the row. The pin is still absent at J2.
- **R2-6: CLOSED as carried** (charter §6).
- **R2-7: CLOSED as carried** (charter §6).
- **R2b-5 · P1 · use MB-059, file no duplicate.**
  - Problem: charter §5 tells the scribe to file a new MB- row for the Credential Manager decision and the pin. MB-059 already holds it, as P2.
  - Fix:
    - Amend MB-059 instead: raise it to P1; add "P11's decision recorded before the cutover"; name the pin as `play-services-auth` below 22.0.0 and `play-services-base` below 18.11.0, enforced by a Gradle dependency-report guard (its own 2026-11-25 update); review J7, plus J6 if a native file changes.
    - Change charter §5's bullet to cite MB-059.
    - The pin is a condition for any release build, not for this lab-only batch's G1.
- **The reader on P11:** P1's R2b-2 (typeface) and R2b-3 (one text) bind P11's terms and privacy rows too.

## 7d. (R3) Status of my wave-2 findings (verdict 0021), and my fork positions

**Findings of verdict 0021 that named a line:**
- **P11-D1 (item 91): CLOSED** in the charter. §1 Scope, §3 (Terms box, Error), §4 (`cancelled` is no longer a state; where each error lands), §7, §8 and §10 (the exit filmstrip; G11P's cancel lands on the age route). Item 94 keeps exchange failures on this page, so my conditions are met as M22 states.
- **P11-D2 (item 93): CLOSED** in the charter. C7 (`termsLanguage`, the echo with its language), LG-B1-1 (`termsAcceptance{version, language, at}`, the 409 for one field without the other, the export, the declarations) and the G7 cases. The Data safety answers stay owed at the first upload. NOT VERIFIED until `backend/tests/shadow.ssoAttestation.test.js` runs.
- **P11-D3 (MB-059 and the pin): CHANGED.** CLOSED in the charter (§5). STILL OPEN in the tree at M1: MB-059 is unamended and P2, and no pin exists. The charter's amendment does not raise the row's priority; I do not insist on the label, as long as the row says it binds any release build. R2b-5 has the same status.
- **P11-D4 (`signIn.wait.over`): CLOSED** in the charter (§6, §8). The designer's wording is confirmed at G5.
- **O-9: CLOSED.** The contact is selectable text, and P11's closure makes 0 `openURL` calls. The exact-string pin of P11-C7 is replaced by that zero.

**Fork positions (non-legal, the orchestrator's under DEC-142):**
- **F-ABANDON (charter §12; P1 §14): A, abort.** It fails closed on the device; under B a person who pressed back could be signed in, and an account made, without seeing it happen.
- **F-96K (P1 §14): A, per account.** It fails toward showing, and the key goes with the account at deletion.

**New findings at M1:** none on P11's own surfaces. P1's R3-1 (the order of a policy version bump) and R3-2 (a notice is not a consent prompt) touch LG-B1-1's `PRIVACY_POLICY_VERSION` line and are recorded in P1's brief.

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P11

They bind at the cutover's G1 refresh and G12F. (R2b) The binding list is P11's entry in `gates.json` (charter §11; P1 §0.7).
- **CMP-026** (`docs/design-v2/registry/INDEX.md:128`). It closes when the policy is hosted at the single address of M5 (DEC-186, DAN-015, the owner's (c) on the exact text, DEC-156's sweep gate, ruling 16's gates), and the link is captured opening on P11's idle state, in EN and (R2) HE. (R2b, CHANGED by items 88 and 89) "The link opening" becomes the reader opening from sign-in, in EN and HE, with the version, the date and the hosted address shown. It also needs the bundled copy equal to the hosted page at the cutover head (P1's R2b-3). (R3) The policy-notice capture that P1's CMP-026 now needs is taken once, on P1; P11's entry closes with it.
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Its in-app half closes as CMP-026, with the address equal in `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`. Its Play Console half closes at the first Play upload. (R2b) The in-app half is met by text in the app, and the address equality still binds.
- **CMP-099** (`docs/design-v2/registry/INDEX.md:201`). The fix is on main: v1 `mobile/KokonadaHealth/src/auth/SignInScreen.tsx:85` uses the pre-approved image. It closes on two pieces of evidence:
  - a G11e capture of the settled ticked frame in both faces, pixel-equal to the shipped asset, and at font 2.0 and in RTL;
  - a fresh download of the archive whose SHA-256 is compared to `mobile/KokonadaHealth/assets/brand/google/README.md:9`.

  Compliance re-issues the status line. (R3) Item 91 does not touch it: the image is absent, never dimmed.

(R2) The age-route listing of CMP-026 and CMP-081 moved to P1. No new HALT on P11 at I. (R2b) None at J2 either. (R3) None at M1 either.

## 9. Carried to G5 and G12

- the six-image manifest and hashes;
- the tick-gated state matrix, with no dimmed settled frame;
- the first-layer accuracy against `backend/app/controllers/authController.js` at the cutover head;
- the M12 guard output;
- the §10 captures, including `signIn.parental` at budget;
- (R2) the R2-1 record shape at the LG-B1-1 G7 test;
- (R2b) the `shadow.ssoAttestation.test.js` run output (raw reads, strict-mode control);
- (R2b) the reader-over-ticked-frame capture, pixel-equal after back (charter §10);
- (R2b) the M20 refusal-copy wording, and the F-WAIT ruling's copy;
- (R2b) MB-059 amended, and the pin in the tree before any release build;
- (R3) the exit filmstrip and the wait-on-return capture (charter §10), against M1 and M21;
- (R3) the wording of `signIn.wait.hint`, `signIn.wait.over` and `signIn.error.rateLimitedLater` against N7;
- (R3) the two recipient facts behind `recipients` (error reports, email), settled before M4 (M6);
- (R3) the terms-language and policy-version cases in the `shadow.ssoAttestation.test.js` output;
- (R3) the zero-`openURL` pin on P11's closure;
- the Garmin notice: N/A.

VERDICT P11 (R2b): APPROVE @ ffc07a83436946ab6869fdee4f29a8140199e360, as a brief. R2-1 is closed in the charter. R2-3 was my own error, and R2b-5 moves it to MB-059 with the pin as a release-build condition. No HALT is new, and CMP-026, CMP-081 and CMP-099 stay listed.

VERDICT P11 (R3): APPROVE @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13, as a brief. P11-D1, D2 and D4 are closed in the charter. P11-D3 is closed in the charter and still open in the tree, as a release-build condition. No HALT is new, and CMP-026, CMP-081 and CMP-099 stay listed.
=== END P11 brief-compliance ===

## Status of my round-2 wave-2 findings that named a charter line

| Finding | Status | Where |
|---|---|---|
| P1-D1 (item 91) | CLOSED | P1 charter §2 (settle table), §4 (invariants 16, 18), §9, §12 |
| P1-D2 (item 92) | CLOSED | P1 charter §2 C10, §3, §5, §7, §8, §12, §13 |
| P1-D3 (`shell.ending`) | STILL OPEN, in the spec only | the charter (§8) was already right; closes on the R3 spec |
| P1-D4 (reader on API 36) | CLOSED in plan | P1 charter §12 |
| P1-D5 (typeface pin) | CLOSED in plan | P1 charter §7, §12 |
| P1-D6 (one text) | CLOSED; CHANGED by R3-1 | P1 charter §12, C10 parity; the bump order is new |
| P1-D7 (labelling) | CLOSED in plan | P1 charter §7 |
| P1-D8 (`age.notice`) | CLOSED | P1 charter §8 |
| P1-D9 (stale O-7 sentence) | CLOSED | P1 charter §7 |
| P1-D10 (sample address) | CLOSED | P1 charter §7 Lab |
| P11-D1 (item 91) | CLOSED | P11 charter §1, §3, §4, §7, §8, §10 |
| P11-D2 (item 93) | CLOSED | P11 charter C7, LG-B1-1, G7 cases |
| P11-D3 (MB-059, pin) | CHANGED | closed in P11 charter §5; MB-059 unamended and no pin in the tree at M1 |
| P11-D4 (`signIn.wait.over`) | CLOSED | P11 charter §6, §8 |

## Fork positions

- **F-96K: A, per account.** It fails toward showing, and the key is removed with the account at deletion, so nothing outlives a deleted account.
- **F-ABANDON: A, abort.** It fails closed on the device; letting it finish could sign a person in, and create an account, after they pressed back.

## Rows for the scribe (after checking for an existing row)

- R3-1: the `PRIVACY_POLICY_VERSION` bump merges only after the hosted page of that version is live; state it in P11 charter LG-B1-1 and P1 charter §12.
- R3-2: a policy version that changes the use of Google user data needs a consent prompt before the new use (Google API Services User Data Policy); one line in P1 charter §7 Scope, joined to the open owner (c) question on the first version bump.
- R3-3: the lab's policy-notice scenes use a reserved example address.
- MB-059: amend as P11 charter §5 states; the pin is still absent.

VERDICT: APPROVE @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13

Open HALTs by page, binding at the cutover's G1 refresh and G12F, before anyone but the owner receives a build:
- P1: CMP-008, CMP-026, CMP-081.
- P11: CMP-026, CMP-081, CMP-099.
- No new HALT at M1. Also still binding: no Play upload while CMP-093 is open, and the Data safety answers owed at the first upload now include the language of `termsAcceptance`.