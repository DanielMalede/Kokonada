B1 PK round 2, G1 re-run: the compliance constraint briefs for P1, P12, P11 and P10 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e

Covering note (outside the markers)

Input. I read the worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) at I = `118e7fd25b246d41965236c83f5c3ff97d64eb8e`. That covers the R2 charters `docs/design-v2/pages/B1/<Pn>/charter.md` (input G `45a6c7998087609c3df3218391761b3368b45b49`), `docs/design-v2/decisions/DEC-194.md` items 66–80, `docs/design-v2/decisions/DEC-195.md`, my round-1 verdicts `docs/design-v2/pages/B1/verdicts/0003-G1-compliance-auditor-r1-9e78bb979e61.md` and `0007-G5-compliance-auditor-r1-279aeee337f2.md`, and `docs/design-v2/pages/B1/gates.json`. All paths are relative to the repository root.

This is a delta. I did no new web research. No ruling changed a question that a live source answers, so every quote below is from my 2026-11-26 fetches (sources listed in 0003). One question did move because of a ruling: whether the item-76 mistake line sits well with Spotify Policy III.8. I answer it from the III.8 text I fetched that day. Two facts were checked in the tree at I:
- `TASKS.md` and the Android gradle files carry no Credential Manager row and no `play-services-auth` / `googlePlayServicesAuthVersion` pin.
- `docs/design-v2/pages/B1/gates.json` carries no HALT list for any page (no match for "halt", case-insensitive).

What closed. Most of round 1's NEEDS CHANGE items are now in the R2 charters:
- P1-L B, P1-N A, P1-I B and P1-K B;
- X1-B with OPS-506;
- FY-1 A, with the settled frame at opacity 1;
- the DEC-186 address change on the held branch;
- the `configure` pin, the voice-role guard, the API 36 captures and the bare-contact pin;
- P10-E A and the reserved place (items 74 and 75).

My G5 BLOCK on P1, P11 and P10 rested on those items. It lifts on those items.

New findings (R2):
1. **R2-1 · P1 · item 80 not absorbed (binds P1 and P11).** P1 charter §7 and §15 still call O-7 open. The attestation in §4 (`{over16:true, on}`) and the LG-B1-1 record (`ageAttestation{over16:true, at}`) carry no purpose, text version, language or text hash. DEC-194 item 80 requires all four once recording is on.
2. **R2-2 · P1 · `gates.json` holds no per-page HALT list.** P1 charter §0.7 and DEC-192 ruling 6 make that list the condition for a lab-only batch to pass G1.
3. **R2-3 · P1 · the Credential Manager item is still not tracked.** Charter P11 §5 absorbs it, but at I there is no TASKS row and no version pin. CLAUDE.md requires a finding to become a row at once.
4. **R2-4 · P2 · CMP-008 placement.** Charter §0.7 says CMP-008 is on no B1 surface. I keep it listed under P1, because P1 hosts the strip on every main route, unless B2's gate list carries it.
5. **R2-5 · P2 · the item-76 mistake line and Spotify III.8.** A carried risk for the day Spotify leaves dormancy. Not a HALT today (item 34).
6. **R2-6 · P2 · the controller line must match the Play developer account name** at the first upload (item 29).
7. **R2-7 · P2 · the store target-audience answers must match the 16+ gate and the item-70 parental line** (carried to P13).
8. **R2-8 · P2 · P12's legacy `mipmap-<dpi>/ic_launcher*.png`.** They are unreachable but still in the APK. The custodian should remove them before the first Play upload. This is hygiene, not a rule.

No new HALT, and no fork is ruled into a HALT. P1-L B removes the conditional CMP-010 HALT.

Forks. DEC-195 ruled every fork I took a position on the way I recommended. The owner ruled the legal ones in DEC-194 items 66–80. I have no further fork position.

=== BEGIN P1 brief-compliance ===
# P1 · Shell and system states, plus the pre-sign-in age route: compliance constraint brief (G1, R2)

Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- Sources: my fetches of 2026-11-26 (verdict 0003's covering note). (R2) Nothing was re-fetched for R2.
- Charter (R2): `docs/design-v2/pages/B1/P1/charter.md` (round 2, input G 45a6c79).
- Rulings (R2): `docs/design-v2/decisions/DEC-194.md` items 1–6, 21–80, and `docs/design-v2/decisions/DEC-195.md`.
- (R2) Under P1-I B (DEC-195) the age route is P1's. Its compliance items are cleared here and only here (charter §1, §13).

## 1. External surfaces

| Surface | Detail at Y (R2: unchanged at I unless marked) |
|---|---|
| Endpoints, through ports only | GET /api/auth/me, POST /api/auth/refresh, GET /api/integrations/status; the `connection_error` socket event. No provider is called from P1. |
| Deep link | `kokonada://integrations` on the exported MainActivity (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:62-84`) |
| Injected strip | the F10 NowPlayingStrip (B2). It shows Spotify cover art and metadata while Spotify plays. In the B1 lab it is FakeStrip. (R2) Under P1-L B it reaches every main-group screen unless the route sets `showsNowPlaying` (charter §5, §6 Strip). |
| Age route `age` / `ageBlocked` | the pre-sign-in screen (DEC-194 items 1–5 and 66–79). It holds the privacy-policy link and the ⟦privacy contact⟧ link. (R2) New: the consent Checkbox `age.consent.label` (item 79); the controller line `age.controller` (item 78); the Hebrew twins of `PRIVACY_POLICY_*` (item 73); the end notice drawn by the age page (P1-K B). |
| OS permissions | none requested by P1. The manifest declares no POST_NOTIFICATIONS (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:4-33`). |
| Marks | none drawn by P1 itself. Provider names appear only as deep-link values. |
| Stored or streamed | nothing provider-sourced is stored by P1. The avatar is a monogram, never a remote photo. (R2) Charter §3 pins `shadow.noAvatarUrl`. |
| (R2) Age result off-device | nothing before `SIGNED_IN` (item 66). Nothing at all while `AGE_ATTESTATION_RECORDING` is off (item 69). Once it is on, a full consent record goes on the account (item 80). |

## 2. MUST

- **M1 · CMP-010.** No Spotify content plays without cover art and metadata on screen. Source: Spotify Developer Policy II.5, "there shall be no playback of Spotify Content without showing relevant cover art and metadata in your SDA".
  - (R2) **CLOSED in plan** by DEC-195 P1-L B. Charter §5 adds the strip to the pushed and modal `screenLayout`s. §6 Strip has absent, tabs, pushed, modal and `showsNowPlaying` states. §12 has the strip captures. §1 has the strip invariant in `src/app/__tests__/`.
  - The conditional HALT for option A does not arise.
  - Proof still owed: the composition-root test that every main-group route without `showsNowPlaying` mounts the strip while a track plays, and the §12 captures.
- **M2 · CMP-002 and CMP-008, on the strip P1 hosts.** The injected strip carries Spotify attribution with the logo. Source: Spotify Design Guidelines, "you must always attribute content from Spotify with the logo". Its cover art and metadata are accompanied by a link back to the item. Source: Policy II.4.2, metadata and cover art "must be accompanied by a link back to the applicable album, content or playlist on the Spotify Service"; DEC-193.
  - A tap that only pushes P3 is not a link back.
  - (R2) **CLOSED for P1** by charter §3 Strip: P1 defines the slot only, and the tap and the link-back belong to B2 G8-6. It binds the B2 component at G8-6, and binds P1 at the cutover.
- **M3 · CMP-037.** The lab's FakeStrip and every lab fixture use made-up titles, artists and art, labelled as lab content. They carry no Spotify, YouTube or Garmin mark and no real metadata.
- **M4 · CMP-110.** Every boot route applies the system-bar and cutout insets. None of these is ever under a system bar at any font scale or scroll position: the age route's privacy link, its ⟦privacy contact⟧ link, Continue and Close, and (R2) the consent Checkbox and the controller line. Source: Android 16 behaviour changes, "For apps targeting Android 16 (API level 36), R.attr#windowOptOutEdgeToEdgeEnforcement is deprecated and disabled, and your app can't opt-out of going edge-to-edge." The target is 36.
  - (R2) In plan: charter §12 captures the age ask and IME states on API 36 with 3-button and gesture navigation, plus API 30 and 34. The evidence is owed.
- **M5 · CMP-111.** No code depends on `onBackPressed` or on intercepting KEYCODE_BACK. Back on a root, including `age` and `ageBlocked`, exits the app. Back on a modal or disclosure means "no". Source: Android 16, "onBackPressed is not called and KeyEvent.KEYCODE_BACK is not dispatched anymore", with predictive back-to-home on by default.
  - RN 0.86 (`mobile/KokonadaHealth/package.json:22`) with react-native-screens 4.25.x on target 36 is UNVERIFIED.
  - Proof: the G11e API 36 back logs (push and pop, modal dismiss, root exit) on the lab RootStack scene, then keyevent 4 on the real activity at the cutover.
  - (R2) Charter §9 and §12 make the API 36 logs mandatory. The plan is absorbed, and the behaviour stays UNVERIFIED until the logs exist.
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
- **M10 · CMP-141, plus Play Deceptive Behavior and Apple 2.5.19.**
  - Page lab code lives only under `mobile/KokonadaHealth/src/design/lab/pages/P1/`, which `mobile/KokonadaHealth/scripts/lab/importGraph.mjs:95` and `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs:54,76` already cover.
  - A static test fails on any `lab/` directory under `mobile/KokonadaHealth/src/pages/`.
  - Before the cutover, no release bundle built from `mobile/KokonadaHealth/index.js` contains any `mobile/KokonadaHealth/src/pages/**` module (OPS-506, proven on a planted import).
  - Source, Play: "don't include any hidden, dormant, or undocumented features within your app". Source, Apple 2.5.19: "Don't include any hidden, dormant, or undocumented features in your app".
  - (R2) **CLOSED in plan** by charter §0.2 (X1-B, DEC-195; the OPS-506 release proof on every batch PR). The proof is owed at G13.
- **M11 · CMP-027 and CMP-094, on the age route.** The route blocks the whole app, and so the Spotify Platform, for anyone the age answer marks as under the minimum. Source: Policy III.8, "Do not build products and services which are targeted to children. If you have actual or suspected knowledge that specific people using your SDA or online service are children, you must block the use of the Spotify Platform for those people." The route's look carries no child-appeal styling (Play target audience: listings may be rejected when "youthful animation and young characters" suggest children).
  - (R2) The boundary month blocks (item 68; charter §2 Age contract). This is the stricter reading and complies.
  - (R2) See R2-5 for the item-76 mistake line.
- **M12 · CMP-026 and CMP-081, on the age route.** The hosted privacy-policy link shows on the age route before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA"; Play Health Content and Services, "a privacy policy link or text within the app itself".
  - The link opens through `openURL` only.
  - It never pre-fills or appends anything.
  - (R2) **CHANGED:** no longer conditional on P1-I, because DEC-195 rules P1-I B.
  - (R2) The Hebrew twins of `PRIVACY_POLICY_*` (item 73) open the same single address as the English ones. `legalLinks.test.ts` pins this equality too.
- **M13 · Data minimisation on the age route.** The ⟦privacy contact⟧ link is a bare `mailto:` (or https) with no query, subject or body. Nothing entered, no month or year, and no device or account identifier goes into it. The entered values never reach a log, the clipboard or autofill.
  - Source: Google API Services User Data Policy, "Don't request access to information that you don't need"; CMP-089's consistency rule.
  - An under-16 answer makes 0 requests and 0 writes (QA-173).
  - (R2) **CLOSED in plan** by charter §3 Contact row (exact-string jest pin) and §4 invariant 10.
  - (R2) The controller line (item 78) uses the same bound constants, ⟦controller⟧ and ⟦privacy contact⟧, with nothing appended.
- **M14 · CMP-089, the Data safety form.**
  - The month and year never leave the device. Play defines "Collect" as "transmitting data from your app off a user's device", and data "only processed locally on the user's device and not sent off device does not need to be disclosed".
  - (R2) **CHANGED** by items 66, 69 and 80:
    - nothing leaves before `SIGNED_IN`;
    - nothing is recorded while `AGE_ATTESTATION_RECORDING` is off;
    - once it is on, the account holds a full age-consent record: purpose, text version, language and text hash.
  - That record, and the terms version and time (item 33), are collected data. The Data safety answers must list them, in the category that regulatory and the owner choose, before any Play upload, under owner (c).
  - The R2 charter has not absorbed item 80: see R2-1.
- **M15 · CMP-102.** No OAuth runs in a WebView. P1 opens no auth surface itself.
- **(R2) M16 · The age consent action (item 79).** A separate Checkbox before Continue. It is never pre-ticked (charter §10). It sits in page memory only and is cleared on submit and unmount (§3). A submit without `consented` makes 0 effects (§3 Age result). Its label is R, approved at M4 with (c).
  - No provider mark and no provider name appear on it.
  - COMPLIANT in plan.
- **(R2) M17 · The controller line and the Play developer identity (item 29).** At the first Play upload, the controller name shown by `age.controller` and in the policy must match the name on the Google Play developer account (DEC-194 item 29). No account exists yet. See R2-6.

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

  It must not show "account" either, except in the two end notices (item 72: `shell.notice.accountDeleted` may say it, and `shell.notice.sessionEnded` is still worded without it). The item-76 mistake line ("closing and reopening the app asks again") is the owner's ruling and is allowed. It is not a retry control.
- **N6.** `shell.notice.accountDeleted` must not show before a 2xx DELETE. It must not claim more than the deletion completed (REG-217 is regulatory's).

## 4. Open questions

- **OQ-1 (P1-I).** (R2) **CLOSED** by DEC-195 P1-I B. The duplicate HALT listing under P11 for the age route is removed. P11 keeps CMP-026 and CMP-081 for its own privacy link.
- **OQ-2 (P1-L).** (R2) **CLOSED** by DEC-195 P1-L B.
- **OQ-3 (P1-N).** (R2) **CLOSED** by DEC-195 P1-N A.
- **OQ-4 (attestation storage).** (R2) **CLOSED** by item 66, memory only until `SIGNED_IN` (charter §4 `AGE_PASSED`).
- **OQ-5 (T9).** (R2) **CHANGED.** DEC-194 (items 1–6, 21–80) and DEC-195 are recorded at I. Still to record before a batch PR or gate verdict presumes them: DEC-065, DEC-075, DEC-066's existence, X-2/X-3, F10 rulings 6b and 9, and the DEC-087 values (charter §0.8). Any PR that presumes them fires T9, owner (c).
- **(R2) OQ-6 (P1-O, designer and orchestrator).** The order of the age-screen controls. No compliance constraint beyond M4 and M12: the privacy row must be reachable without scrolling past the consent box at font 1.0, and visible before Continue at 2.0.

## 5. Locked strings, bound read-only

| Key or constant | Value | Lock |
|---|---|---|
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21` |
| `PRIVACY_POLICY_OPEN_FAILED` | `:25` | — |
| `PRIVACY_POLICY_URL` | bound, but NEEDS CHANGE before any build reaches anyone else: `:15` spells the superseded DEC-116 address, and DEC-186 (`docs/design-v2/DECISIONS.md:193`) moves it to kokonada.com/privacy/. It changes together with `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`, on the held branch, under J18 and (c). (R2) Absorbed in plan: P11 charter §3 Privacy link. | — |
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
| Age consent record | (R2) NEEDS CHANGE: R2-1 (item 80 not absorbed) |
| Data safety | NEEDS CHANGE at the first Play upload (M14) |
| Gate record | (R2) NEEDS CHANGE: R2-2 (no HALT list in `gates.json`) |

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

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P1

They bind at the cutover: the cutover PR's G1 refresh and G12F, before anyone but the owner receives a build.

- **CMP-008** (`docs/design-v2/registry/INDEX.md:13,110`). Listed on P1 because P1-L B mounts the F10 strip on every main route (R2-4).
  - It closes with MB-201's device proof on v1, which compliance re-issues.
  - The v2 strip's own link-back is cleared at B2 G8-6 and G12.
- **CMP-026** (`docs/design-v2/registry/INDEX.md:128`). (R2) Listed unconditionally (P1-I B).
  - It closes when the policy is hosted at the address both spellings name (DEC-186, DAN-015, the owner's (c) on the exact text, DEC-156's gate).
  - Proof: a G11e capture of the age route with the link opening, in EN and (R2) HE.
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Listed and closed as CMP-026. The Play Console field half closes at the first Play upload.

No new HALT is opened on P1 at I. (R2) The conditional P1-L A HALT does not arise.

## 9. Carried to G5 and G12 on P1

- the DT-10 nav and person glyph sources, cleared at G5 before the NavItem, Icon and Avatar G8;
- M1's composition test;
- the M4–M6 captures;
- the FakeStrip fixture review (M3);
- (R2) the age-screen order (P1-O) against M4 and M12;
- (R2) the `shell.ending` wording (M9);
- (R2) the P1 spec's absorption of P11 spec §A (P1-C6);
- the Garmin notice: N/A, because no Garmin data shows on P1 (the item-60 tile is P6's).

VERDICT P1 (R2): BLOCK @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e. This is not a HALT, and it does not stop G4 authoring. It lifts when the charter absorbs item 80 (R2-1) and `gates.json` carries the HALT lists (R2-2).
=== END P1 brief-compliance ===

=== BEGIN P12 brief-compliance ===
# P12 · Splash, mark and icon: compliance constraint brief (G1, R2)

Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- Sources: my fetches of 2026-11-26. (R2) Nothing was re-fetched.
- Charter (R2): `docs/design-v2/pages/B1/P12/charter.md`, with DEC-195 P12-A to P12-E, P12-G, P12-H A, P12-I A and P12-J no.

## 1. External surfaces

| Surface | At Y (R2: plan at I) |
|---|---|
| Splash logo | `mobile/KokonadaHealth/android/app/src/main/res/values/styles.xml:9` points `bootSplashLogo` at `@drawable/bootsplash_logo`. No XML drawable exists, so the density PNGs serve it. (R2) Plan: one vector per face, `drawable/` and `drawable-notnight/` (P12-I A), with the five density PNGs deleted. |
| Splash ground | `mobile/KokonadaHealth/android/app/src/main/res/values/colors.xml:2` is `#060b11`. (R2) Plan: `#030C15` and `values-notnight` `#EFF7F8`, the token grounds. |
| Adaptive icon foreground | `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml:4` and `ic_launcher_round.xml:4` use the `@mipmap/ic_launcher_foreground` PNG. (R2) Plan: `drawable/ic_launcher_foreground.xml`, a vector, with the PNGs deleted. |
| Themed monochrome | `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml:5-7`: two concentric rings and a dot. (R2) In the slice, to be replaced. |
| (R2) Legacy launcher PNGs | `mipmap-<dpi>/ic_launcher*.png`, unreachable at minSdk 26 (P12-J no). Still packaged. |
| Launcher label | `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:2`, "KokonadaHealth". (R2) DEC-075 "Kokonada" was ruled at M1 and is still to be recorded (DEC-195). |
| Generator | react-native-bootsplash ^7.3.2 (`mobile/KokonadaHealth/package.json:24`) |
| Name and mark | "Kokonada" plus the interim lens-and-bead mark |
| Later surfaces | the OAuth consent screen's app logo, when uploaded; the 512 px store icon (P13) |

## 2. MUST

- **M1 · CMP-116.** The splash icon is a VectorDrawable. Source: "The app icon must be a vector drawable. It can be static or animated. Although animations can have an unlimited duration, we recommend not exceeding 1,000 milliseconds." Sizing source: "App icon without an icon background: this must be 288×288 dp and fit within a circle 192 dp in diameter."
  - Author `bootsplash_logo` as a vector from `markGeometry.ts`: a 288 dp viewport with the 128 dp mark centred. Dark goes in `drawable/`, light in `drawable-notnight/`.
  - Delete the five `drawable-<dpi>/bootsplash_logo.png` files (J14), because a density-qualified PNG outranks an unqualified vector.
  - Use no icon background and no branding image ("the design guidelines recommend against using a branding image").
  - The window background is one opaque colour per face ("Set a single window background color with no transparency").
  - (R2) **CLOSED in plan** by P12-I A and the charter slice. The re-pinned `bootsplash.test.ts` asserts that no density PNG remains (RA-148).
- **M2 · CMP-116, no second splash.** No JS splash (P12-B). The hide comes at the first routed frame. The budget is measured at the hide call (DEC-090).
  - (R2) Charter §4: a cold start never routes to `signIn` or `ageBlocked`, and every first route paints the same ground. COMPLIANT.
- **M3 · Adaptive icons.** All layers are 108×108 dp. The logo is "at least 48x48 dp. It must not exceed 66x66 dp". "Vectors are preferred" for both layers. The monochrome layer is one layer. The 60 dp lens inside the 66 dp safe zone complies. (R2) The vector foreground is now planned.
- **M4 · CMP-029 and CMP-129.**
  - The mark, the splash, the icons and the BrandMark use no Spotify Green and no YouTube red.
  - They use no circle-with-waves, arcs or rings, no play-button triangle, and nothing that resembles Garmin's tag logo.
  - The name never starts with "Spot". Source: Policy VI.2, the name "should not begin with "Spot" or be confusing in sound or spelling to Spotify".
  - The v1 concentric-ring monochrome (`ic_launcher_monochrome.xml:5-7`) is replaced by the lens silhouette with the bead knocked out.
  - The colours are token colours only: dark `field.restGlow` #6E8A9F and `text.primary`; light `plate.rim.base` #516676 and `bead.setting`. These comply.
  - The Play basis is the Deceptive Behavior rule against "falsely claim to be the official app of an established entity" and "Apps must not attempt to mimic functionality or warnings from the operating system or other apps".
- **M5 · Not a badge.** The bead never reads as a launcher notification dot or a store badge (CMP-097 for P13).
  - The lower-right placement is accepted.
  - Proof: the badge check (charter §9), a notification posted on API 34, where the launcher dot and the bead read as two different things.
- **M6 · CMP-039.** The name, the icon text and the listing title contain no "YouTube" and no variant of it. Today the icon carries no text.
- **M7 · Bootsplash licence.** Resources are hand-authored. Never run the generator's `--brand`, `--brand-width` or `--dark-*` options without a purchased key. Source, README: "In order to use the --brand, --brand-width and --dark-* options, you must specify a --license-key". Never patch the key check. The library itself is MIT.
- **M8 · 16 KB.** Every build bound for Play supports 16 KB pages. Source: "all apps targeting Android 15 (API level 35) and higher must support 16 KB memory page sizes on 64-bit devices on Google Play. Starting February 1, 2027, if your app updates don't support 16 KB memory page sizes, you won't be able to release these updates."
  - The first Play upload is a new app, so it must comply at upload.
  - Proof: `zipalign -c -P 16 -v 4`, ELF LOAD alignment of at least 2**14 for each `.so`, a launch on a 16 KB AVD at API 35 or above, and G12F's static check (charter §9).
- **M9 · CMP-120, CMP-117 and CMP-122.**
  - No FF-EULA font is in the app or the tree. At Y, `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts:604` guards the names.
  - Any font that reaches a release APK ships with its family's OFL and copyright line, viewable by the user (P14). Source: OFL 1.1 condition 2, "provided that each copy contains the above copyright notice and this license… as long as those fields can be easily viewed by the user".
  - P12 itself draws no text.
- **M10 · The resource PR** lands under LA's claim as its own PR on main (J6, J9). The compliance-auditor reviews it.

## 3. MUST NOT

- **N1.** No build carrying P12's resources goes to any Play track before CMP-137 is ruled (NEEDS OWNER) and the cutover has happened. CMP-093 also blocks every Play upload until an organisation account exists (`docs/design-v2/registry/INDEX.md:23`, item 18). No Play developer account exists yet (DEC-194 item 29).
- **N2.** No trademark-register search is run and the name goes to no outside service, unless the owner asks. A desk search goes to regulatory, then an owner DEC before the cutover.
- **N3.** The mark is never mirrored, animated past the system fade, recoloured by state, or tinted by an inferred state.
- **N4.** The launcher label does not change before the cutover. It is J18 and (c), with DEC-075 recorded first (R2: still to be recorded at I, charter §0.8).

## 4. Open questions

- **OQ-1.** CMP-137 desk search and owner DEC (M4). (R2) STILL OPEN.
- **OQ-2.** When the final plate-derived mark lands (P12-D′), it returns to compliance G5 against M4 and M5. (R2) STILL OPEN.
- **OQ-3.** Whether brand verification is required for an app with basic scopes only is UNVERIFIED. If the mark is uploaded as the OAuth consent-screen logo, that logo, the app name and the in-app identity must match. (R2) STILL OPEN.
- **OQ-4.** iOS is frozen. The HIG launch screen and App Icons were not fetched. (R2) STILL OPEN.

## 5. Locked strings

- `brand.mark.a11y` = "Kokonada".
- `brand.wordmark` = "Kokonada", Latin in every locale, bidi-isolated.
- The launcher label stays "KokonadaHealth" (`strings.xml:2`) until the cutover's (c).

## 6. Reserved slots

None on screen. The launcher label is a cutover slot under J18.

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Splash logo | COMPLIANT in plan (M1, P12-I A); captures owed |
| Splash ground | design only, planned to the token grounds; not a compliance rule |
| Adaptive foreground | COMPLIANT; (R2) now a vector (M3) |
| Themed monochrome | COMPLIANT in plan (M4); the rings are replaced |
| Interim mark geometry and colours | COMPLIANT with the M4 and M5 conditions; the badge check proves M5 |
| Bootsplash use | COMPLIANT (M7) |
| 16 KB | COMPLIANT in plan; evidence owed (M8) |
| Name clearance | OPEN, NEEDS OWNER (CMP-137) |
| (R2) Legacy launcher PNGs | P2 hygiene, R2-8 |

## 7a. (R2) Status of my round-1 items

- M1–M8 were all absorbed at G5 (verdict 0007) and stay CLOSED in plan. R2 adds P12-I A and the RA-148 pin.
- N1–N4 unchanged.
- OQ-1 to OQ-4 STILL OPEN, none blocking.

## 7b. (R2) New findings

- **R2-8 · P2 · the legacy `mipmap-<dpi>/ic_launcher*.png`.** P12-J keeps them out of the slice. They cannot be displayed at minSdk 26, but they still ship in the APK. No store rule I hold names unreachable resources, so this is not a rule finding. Fix: the custodian's J14 removal lands before the first Play upload, so that no older mark ships in the binary.

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P12

**CMP-120** (`docs/design-v2/registry/INDEX.md:222`). The fix is on main: the files were removed under UI-013, and the guard is `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts`. I do not re-issue it at I, because I hold neither of the two pieces of evidence DEC-101 needs:
1. a CI run of the mobile suite green on main at a named SHA, including `fontLicence.test.ts`;
2. the file listing of a release APK built at that SHA, showing no `GeneralSans*` and no `fonts/` entry.

When the session hands me both, I re-issue the status line. Until then it is listed. CMP-121 keeps the history question separate: no rewrite while the repo is private. (R2) STILL OPEN; see P1 R2-2 for the missing `gates.json` list.

No other HALT is on P12.

## 9. Carried to G5 and G12

- the vector resource XML and its colour pins against the tokens;
- the sampled ground and mark colours, 128 ± 1 dp, from the real variant, (R2) at 320 dp and at 600 dp or more;
- the adaptive, monochrome, badge and 16 KB evidence;
- the Garmin notice: N/A.

VERDICT P12 (R2): APPROVE @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e, as a brief. Every surface is COMPLIANT in plan, CMP-120 stays listed, and R2-8 is P2.
=== END P12 brief-compliance ===

=== BEGIN P11 brief-compliance ===
# P11 · Sign-in: compliance constraint brief (G1, R2)

Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- Sources: my fetches of 2026-11-26. (R2) Nothing was re-fetched.
- Charter (R2): `docs/design-v2/pages/B1/P11/charter.md`.
- Rulings (R2): `docs/design-v2/decisions/DEC-194.md` items 1–6, 22, 28–34, 38, 44, 66–80, and `docs/design-v2/decisions/DEC-195.md`.
- (R2) Under P1-I B the age route is P1's. Its items moved to P1's brief.

## 1. External surfaces

| Surface | Detail at Y (R2: unchanged at I unless marked) |
|---|---|
| Google sign-in SDK | `@react-native-google-signin/google-signin` ^16.1.2 (`mobile/KokonadaHealth/package.json:16`), configured with only `webClientId` (`mobile/KokonadaHealth/src/auth/auth.ts:85`), so it uses the default openid, email and profile scopes. `hasPlayServices` and `signIn` are at `:97-98`. |
| Endpoints | POST /api/auth/google with `{idToken, platform, client}` (`mobile/KokonadaHealth/src/auth/auth.ts:112`). (R2) Later, `ageAttestation` and `termsVersion`, each only while its switch is on, and both off until M4 (item 69; charter §2 C7). |
| Stored server-side | name, email, Google subject. The picture is no longer stored (`backend/app/controllers/authController.js:22,67`). Earlier stored values still exist in `backend/app/models/User.js:18` and are exported at `backend/app/services/privacy/userDataExport.js:56` until item 44's class (b) purge (R2: BE-277, charter LG-B1-1). (R2) Later: `termsAcceptance{version, at}` and the age record (see R2-1). |
| Google button assets | six pre-approved PNGs (`mobile/KokonadaHealth/assets/brand/google/README.md:9-22`), hashed by `mobile/KokonadaHealth/src/auth/__tests__/googleBrandAssets.test.ts:38-43` |
| Brand | BrandMark and the wordmark |
| Fonts | Heebo and Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md`) |
| Legal links | the privacy link (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15-25`); (R2) `TERMS_OF_USE_*`, added by the held branch (charter §3), with Hebrew twins |
| Terms checkbox | the F10 Checkbox, `signIn.terms.label` (item 31) |
| (R2) Parental line | `signIn.parental`, for everyone (item 70) |
| (R2) AI line | the shared `legal.aiDisclosure.short` heldCopy inside the first layer `use` (item 38). v1 keeps its own line until the cutover (item 77). |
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
- **M2 · CMP-100 and CMP-101.** The label is the drawn "Sign in with Google". Source: "Don't … use the term "Google" by itself in the button to represent the action". The button is "displayed at least as prominently as other third party sign-in options". On Android the Apple slot renders 0 nodes, so the Google button is the only third-party option.
- **M3 · The terms checkbox (items 30, 31 and 33) and the Google button.** An unticked checkbox must not change the Google image (M1).
  - (R2) **CLOSED** by DEC-195 FY-1 A, which is my option (b): the button is hidden until the tick, and every settled frame is at full opacity (charter §3, §4, §10).
  - Forbidden still: a dimmed, greyed, overlaid or `opacity` < 1 resting image.
  - The checkbox is never pre-ticked. Its wording is regulatory's.
- **M4 · CMP-026.** The hosted privacy policy is linked on sign-in before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA." The same address appears in the store listing.
- **M5 · CMP-081.** The link is in the app on P11. Source: Play Health Content and Services, "Your app must post a privacy policy link in the designated field within Play Console" and "a privacy policy link or text within the app itself". The in-app address, the Health Connect rationale address (`mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`), the Play Console field and the OAuth consent screen are one address.
  - At Y, both spellings name the superseded DEC-116 address. DEC-186 (`docs/design-v2/DECISIONS.md:193`) moved it to kokonada.com/privacy/.
  - Google's verification requirements: "The Privacy Policy should be hosted within the domain that hosts your homepage", it "must be linked from the OAuth consent screen", and the homepage link "should match the link you added on your OAuth consent screen configuration".
  - Change the address on the held branch, J18, (c), with `legalLinks.test.ts` keeping the two spellings equal.
  - (R2) **CLOSED in plan** by charter §3 Privacy link. (R2) The Hebrew twins (item 73) carry the same address. The HALTs stay listed.
- **M6 · Accurate first layer.** Source: Google API Services User Data Policy, "Be transparent about the data you access with clear and prominent privacy disclosures", and the disclosures must explain how the app accesses, uses, stores and shares Google user data. Since #310, Kokonada keeps the Google name, email address and account ID only.
  - The default `profile` scope means the ID token still carries the picture claim (`auth.ts:85`), which the server reads and discards (`authController.js:22`).
  - The first-layer text must not say the picture is kept. Whether it must name the picture as received and not kept is regulatory's to word.
  - Until item 44's purge runs, any stored values must be disclosed in the policy.
  - (R2) **CLOSED for the charter**: §6 `who` names "keeps" the Google name, email address and Google account ID. The wording is regulatory's.
- **M7 · Least privilege.** Request no Google scope beyond openid, email and profile. Source: "Only request access to the permissions necessary to implement your application's features or services." No `scopes`, `offlineAccess` or `forceCodeForRefreshToken` is added to `configure`. The age step adds nothing to the Google request.
  - (R2) **CLOSED** by the charter §2 C7 pin.
- **M8 · The Credential Manager decision (NEEDS CHANGE, not a HALT).** google-signin 16.1.2's Android module uses the legacy `GoogleSignInClient` / `GoogleSignIn` API, on play-services-auth 21.4.0 by default.
  - Google's guide: "Google Sign-In for Android (as part of com.google.android.gms:play-services-auth) is deprecated and will be removed from the Google Play services Auth SDK in a future release." The Play Games schedule says "Since September 2026, the Google Sign-In for Android API is no longer supported."
  - Required before the cutover: a TASKS row and decision to migrate to Credential Manager with "Sign in with Google". The pre-approved button assets stay valid there ("Fully supports the standard button").
  - Required until then: an explicit play-services-auth version pin that is never bumped past a release that removes GSI, and Google sign-in on the release client as a G11P item.
  - (R2) **CHANGED:** absorbed in charter §5 and §10 (G11P release sign-in). Still, at I `TASKS.md` has no row, and no `googlePlayServicesAuthVersion` pin exists under `mobile/KokonadaHealth/android/`. STILL OPEN as R2-3.
- **M9 · CMP-102.** Google sign-in uses the native SDK (Credential Manager after migration). No WebView.
- **M10 · CMP-130.** Locked spellings: "Google", "Google Play services" in `signIn.error.playServices`, and "Sign in with Google". They stay in Latin in Hebrew and are bidi-isolated.
- **M11 · CMP-103, CMP-099 and DEC-051.** The English pre-approved image is used until F7. Source: "Localization of this text … is permitted and encouraged", not required. (R2) **CLOSED** by DEC-195 P11-A.
- **M12 · CMP-122, the voice face.** No voice-role string (`signIn.tagline`, in EN or HE) may contain U+05F4 or any code point missing from the shipped Bellefair cmap (`mobile/KokonadaHealth/assets/fonts/README.md:68-70`). A planted ״ must fail the guard. Heebo strings are not restricted.
  - (R2) **CLOSED in plan** by charter §0.3, §6 and §10 Jest.
- **M13 · CMP-117.** Before any build reaches anyone else, the P14 licences page shows each family's copyright line and OFL. The fonts are not linked into the APK at Y (`mobile/KokonadaHealth/assets/fonts/README.md:75-80`). (R2) STILL OPEN, at P14.
- **M14 · CMP-110.** None of these is ever under a system bar at any font scale or scroll position: the first layer, (R2) the parental line, the links, the checkbox, the status line and the Google target (Android 16 edge-to-edge).
  - (R2) **CLOSED in plan** by charter §10, idle on API 36 with 3-button and gesture navigation. Evidence owed.
- **M15 · CMP-089.** (R2, CHANGED by items 33, 69 and 80) These are new collected fields:
  - the terms version and time;
  - the age consent record, which once recording is on must be the full item-80 record (R2-1).

  They are T4 and owner (c), and they go into the Data safety answers before any Play upload. Both switches are off until M4.
- **M16 · CMP-104 and CMP-105, iOS later.** Wherever Google sign-in is offered on iOS, Sign in with Apple is offered as an equivalent. Source: App Review 4.8, "must also offer as an equivalent option another login service" limited to name and email, which "allows users to keep their email address private", with no ad tracking without consent. The Android slot stays code-only (DEC-195 P11-B, P11-C). The HIG was not fetched (iOS is frozen).
- **(R2) M17 · The AI line in the first layer (CMP-134, CMP-109).**
  - It names no provider and suggests no provider feeds or endorses the inference. Source: Spotify Policy II.1.
  - It is the one shared key `legal.aiDisclosure.short`, bound and never re-typed, entering only with the held branch (item 77).
  - It is truth-gated with OQ-3.
- **(R2) M18 · Store identity (item 29).** The ⟦controller⟧ in `who` must match the Play developer account name at the first upload (R2-6).
- **(R2) M19 · Target audience (item 70; CMP-027, CMP-094).** The `signIn.parental` line states that a user under 18 uses the app with a parent's consent. The store target-audience answers at the first upload must be consistent with the 16+ gate and that line, with no child-appeal listing elements. Carried to P13 (R2-7). The form's current age groups were not re-fetched, and that is UNVERIFIED here.

## 3. MUST NOT

- **N1.** No home-made Google button, no Google Sans text button, no G without the button boundary and text, no busy spinner over the image.
- **N2.** No email sign-in surface. POST /signup and /login are not consumed. (R2) Charter §2 amends BE-256 or files a new row for their bypass of both fields.
- **N3.** No health claim in the first layer beyond the truth-gated optional clause (charter §6, item 37). No provider name in any AI text (CMP-134). (R2) The age-route half of N3 moved to P1's brief.
- **N4.** No build reaches anyone but the owner while §8's HALTs are open. No Play upload while CMP-093 is open.
- **N5.** No terms text on screen before it exists and is hosted. The terms link is a reserved place until the held branch (R2, charter §3). The terms must carry CMP-048 (YouTube III.A.1) before YouTube is unsealed, and CMP-065 (the Garmin protections) before Garmin opens under item 42.

## 4. Open questions

- **OQ-1 (checkbox scope).** (R2) **CHANGED.** Item 31 rules a separate terms-only checkbox. YouTube III.A.2 ("Each API Client must require users to agree to a privacy policy before users can access the API Client's features") stays dormant while YouTube is sealed. When it unseals, a privacy-policy agreement is owed, in the terms text or as its own tick. The checkbox design allows both.
- **OQ-2.** CMP-065: the Garmin agreement §5.3 terms protections (repo copy, not re-fetchable). If Garmin keys open before 12-19 (item 42), the hosted terms must carry them at the cutover. (R2) STILL OPEN.
- **OQ-3.** Whether the tagline "Music tuned to how you feel." and the AI line in the first layer are true, with Spotify dormant (item 34) and the music provider open (DAN-135). CMP-098 and Play Deceptive Behavior ("misrepresent their functionality, or claim impossible features") apply. This is truth-gated at M4. (R2) STILL OPEN. Item 38 now fixes the AI line's meaning.
- **OQ-4.** Whether OAuth brand verification applies to basic scopes is UNVERIFIED. The homepage and policy must sit on the verified domain regardless (M5). (R2) STILL OPEN.
- **OQ-5 (T9).** (R2) **CLOSED** for the rulings this page presumes. DEC-194 and DEC-195 are recorded at I.

## 5. Locked strings

| Key | Value | Lock |
|---|---|---|
| `signIn.google.a11y` | "Sign in with Google" | DEC-104, the drawn words |
| `brand.wordmark` | "Kokonada" | — |
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21` |
| `PRIVACY_POLICY_OPEN_FAILED` | — | `:25` |
| `PRIVACY_POLICY_URL` | bound, with the M5 change on the held branch | — |
| (R2) Hebrew twins of `PRIVACY_POLICY_*` | held branch, item 73; same URL | — |
| `signIn.error.playServices` | must keep "Google Play services" verbatim | — |
| (R2) `TERMS_OF_USE_LABEL` | "Terms of use" (replaces my `signIn.links.terms`) | reserved until the held branch |

## 6. Reserved slots

All are heldCopy unless marked:
- `signIn.tagline` (collapsible; voice role under the U+05F4 guard);
- `signIn.notice.firstLayer.who`, `.use` and `.choice` (required, never collapsible);
- (R2) `signIn.parental` (required, item 70);
- `TERMS_OF_USE_*` (reserved place until the held branch; R2 replaces `signIn.links.terms`);
- `signIn.terms.label` with its required state (never pre-ticked);
- ⟦controller⟧ (item 28) and ⟦privacy contact⟧ (item 22), bound constants on the held branch (J18, (c));
- (R2) the age slots moved to P1 (P1-I B).

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Google button assets | COMPLIANT on hashes. The re-hash against Google's current archive is UNVERIFIED. |
| Busy, idle and tick-gated states | COMPLIANT (M1, M3; FY-1 A) |
| Privacy link | HALT open (§8); the address is COMPLIANT in plan (M5) |
| First layer | COMPLIANT in the charter (M6, M17); the wording is regulatory's; OQ-3 is truth-gated |
| Parental line | COMPLIANT as a reserved slot; R2-7 carried |
| Scopes | COMPLIANT (M7) |
| SDK | NEEDS CHANGE (M8; R2-3): no TASKS row and no pin at I |
| Fonts | COMPLIANT on licences and the voice guard in plan; P14 owed (M13) |
| Apple slot | COMPLIANT for Android |
| Exchange body and stored record | (R2) NEEDS CHANGE: R2-1 |
| Data safety | NEEDS CHANGE at the first upload (M15) |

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

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P11

They bind at the cutover's G1 refresh and G12F:
- **CMP-026** (`docs/design-v2/registry/INDEX.md:128`). It closes when the policy is hosted at the single address of M5 (DEC-186, DAN-015, the owner's (c) on the exact text, DEC-156's sweep gate, ruling 16's gates), and the link is captured opening on P11's idle state, in EN and (R2) HE.
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Its in-app half closes as CMP-026, with the address equal in `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`. Its Play Console half closes at the first Play upload.
- **CMP-099** (`docs/design-v2/registry/INDEX.md:201`). The fix is on main: v1 `mobile/KokonadaHealth/src/auth/SignInScreen.tsx:85` uses the pre-approved image. It closes on two pieces of evidence:
  - a G11e capture of the settled ticked frame in both faces, pixel-equal to the shipped asset, and at font 2.0 and in RTL;
  - a fresh download of the archive whose SHA-256 is compared to `mobile/KokonadaHealth/assets/brand/google/README.md:9`.

  Compliance re-issues the status line.

(R2) The age-route listing of CMP-026 and CMP-081 moved to P1. No new HALT on P11 at I.

## 9. Carried to G5 and G12

- the six-image manifest and hashes;
- the tick-gated state matrix, with no dimmed settled frame;
- the first-layer accuracy against `backend/app/controllers/authController.js` at the cutover head;
- the M12 guard output;
- the §10 captures, including `signIn.parental` at budget;
- (R2) the R2-1 record shape at the LG-B1-1 G7 test;
- the Garmin notice: N/A.

VERDICT P11 (R2): BLOCK @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e. This is not a new HALT. The three listed HALTs are open, and BATCH MODE ruling 6 allows the lab-only batch to proceed with them. The BLOCK lifts when R2-1 is absorbed and R2-3's row and pin exist.
=== END P11 brief-compliance ===

=== BEGIN P10 brief-compliance ===
# P10 · Onboarding: compliance constraint brief (G1, R2)

Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- Sources: my fetches of 2026-11-26. (R2) Nothing was re-fetched.
- Charter (R2): `docs/design-v2/pages/B1/P10/charter.md`.
- Rulings (R2): DEC-194 items 38, 58, 74, 75 and 77, and DEC-195 P10-A A, P10-C, P10-E A, FY-6 and the CTA wiring.
- P10 has no age stage (item 1).

## 1. External surfaces

| Surface | Detail |
|---|---|
| Providers | none (charter §5) |
| Permissions | none: QA-156's AST guard. (R2) `shadow.p10Closure` also bans consent modules. |
| Network | none: taps are page-local, never emitted or persisted |
| (R2) Device storage | a per-uid onboarding flag `koko.onboarding.<uid>.seen`, no backend field (P10-A A), with a REG-206 entry |
| Copy | (R2) the AI line, now the R heldCopy `legal.aiDisclosure.short` with no import of `legalCopy.ts` (P10-E A); the step lines (R); the rim words (R) |
| Consent | (R2) a `reservedPlace` that renders nothing in app builds, with inert outlines in the lab only (items 74 and 75). Its existence is DEC-066, still to be recorded. |
| Fonts | Bellefair for voice, Heebo for UI |
| Marks | none |

## 2. MUST

- **M1 · CMP-079.** No OS permission request, and no Health Connect, BLE or `NativeModules` entry point anywhere in P10's closure. The AST guard needs a planted file. P10 is never the target of Health Connect's onboarding or rationale intents (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:86-107` targets PermissionsRationaleActivity only).
- **M2 · CMP-086.** No step line, rim word, AI line or asset states a misleading or clinical health claim, or a capability the product lacks.
  - Source: Play Health Content and Services, "We don't allow apps with health and medical related functionalities that are misleading or potentially harmful", and "misleading health claims that contradict existing medical consensus".
  - Source: Play Deceptive Behavior, apps must not "misrepresent their functionality, or claim impossible features".
  - Step 3 ("Each time, Kokonada tunes the music to your points.") and every "music" claim are true only once a music provider is ruled and live at the cutover (DAN-135; Spotify dormant, item 34). They stay held until then. (R2) STILL OPEN, truth-gated (charter §6).
- **M3 · CMP-134 and CMP-109.** The AI line names no provider and suggests no provider feeds or endorses the inference. Source: Spotify Policy II.1.
  - (R2) **CLOSED** by DEC-195 P10-E A and charter §3: one never-collapsing heldCopy key, shared with P11, no `legalCopy.ts` import, text per item 38 at M4, entering only with the new interface (item 77). G5 re-clears the approved sentence against II.1 and M2.
- **M4 · CMP-037.** No real artists, tracks, covers or sound anywhere on P10, in the lab, or in its captures.
- **M5 · CMP-015.** No sound, earcon or audio layer. Haptics only. (R2) Through `ports/onboarding.ts` `haptics`, never `playbackServices.ts`.
- **M6 · CMP-027 and CMP-094.** P10's style does not suggest the app is for children. Source: Play target audience, apps whose listing elements suggest child appeal "may" be rejected; "youthful animation and young characters" are named. The Abyss direction is accepted. This is re-checked at P13 for store art.
- **M7 · CMP-098, with items 58, 74 and 75.** The lab's reserved consent place has no tappable choice controls: no button role, no press handler, no focus, and the "RESERVED · not final" tag. In app builds it renders nothing and takes no space.
  - (R2) **CLOSED** by items 74 and 75 and charter §0.3 and §3 Consent place. Inert outlines are allowed in the lab only, the plate stays inert while they show, and the place does not block navigation.
- **M8 · CMP-122, the voice face.** No step line or rim word in the voice role, in EN or HE, contains U+05F4 or any code point missing from Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md:68-70`).
  - (R2) **CLOSED in plan** by charter §0.3, §3 and §11 Jest.
- **M9 · CMP-110.** The AI line, pinned and present on the first frame, and Skip are never under a system bar at any font scale (Android 16 edge-to-edge).
  - (R2) **CLOSED in plan** by charter §11, the AI line and Skip at 2.0 on API 36. Evidence owed.
- **M10 · CMP-141 and X1-B.** Lab files go only under `mobile/KokonadaHealth/src/design/lab/pages/P10/`. The same static test and OPS-506 apply as for P1.
  - (R2) **CLOSED in plan** (charter §0.2). Proof at G13.

## 3. MUST NOT

- **N1.** None of these: an age question, a consent control, a body reading, an estimate or confidence number, "reads your mind", or a clinical or predictive label (CMP-086).
- **N2.** No consent grant is recorded by any build before the final text (ruling 9), or in production before the cutover (rulings 12 and 17).
- **N3.** No analytics and no shader-failure report. DEC-065 (`docs/design-v2/DECISIONS.md:98`) is OPEN at I; the M1 ruling "no report" must be recorded (T9). (R2) STILL OPEN (charter §0.8, §8).
- **N4.** No release build reaches anyone but the owner while §8's HALT is open.

## 4. Open questions

- **OQ-1 (owner, T9).** DEC-066 for P10, the reserved place's existence. (R2) STILL OPEN as a T9 record. Items 74 and 75 settle how it renders, and that it does not block navigation.
- **OQ-2 (the AI line).** (R2) **CHANGED.** Item 38 fixes the meaning: one sentence true for all, that the AI chooses music from the points marked, also infers the state when there is health data, and can be wrong. Item 77 fixes when it enters. Still owed: the exact text at M4 with (c), and G5's check that the health clause stays conditional, because onboarding runs before any health consent.
- **OQ-3.** DAN-135, the music provider, decides M2's step 3. (R2) STILL OPEN.

## 5. Locked strings

`onboarding.continue`, `.begin`, `.skip` and `.pager.a11y` are N and carry no compliance lock. No provider name appears on P10.

## 6. Reserved slots

- `onboarding.step.1.line`, `.2.line` and `.3.line` (heldCopy);
- the shared `plate.rim.*` and `plate.a11y.*` keys (heldCopy, classified at P2's G1);
- (R2) `legal.aiDisclosure.short` (heldCopy, never collapsible, shared with P11);
- the consent place (reservedPlace; inert outlines in the lab only, M7).

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Permissions | COMPLIANT (M1), with the planted guard |
| Copy | (R2) COMPLIANT in plan (M3) |
| Step 3 | held, truth-gated (M2) |
| Consent place | (R2) COMPLIANT (M7; items 74 and 75) |
| No real content or sound | COMPLIANT (M4, M5) |
| Style | COMPLIANT (M6) |
| Voice guard | (R2) COMPLIANT in plan (M8) |
| Edge-to-edge | (R2) COMPLIANT in plan; the API 36 evidence is owed (M9) |

## 7a. (R2) Status of my round-1 items

- **G1 items:**
  - M1, M4, M5 and M6 COMPLIANT.
  - M2 STILL OPEN (truth gate).
  - M3 CLOSED (P10-E A).
  - M7 CLOSED (items 74 and 75).
  - M8, M9 and M10 CLOSED in plan.
  - N3 STILL OPEN (T9).
  - OQ-1 STILL OPEN (T9 record only). OQ-2 CHANGED. OQ-3 STILL OPEN.
- **G5 items:**
  - P10-C1 CLOSED (charter §3, §6).
  - P10-C2 CLOSED (charter §3 Consent place).
  - P10-C3 CLOSED in plan.
  - P10-C4 CLOSED in plan (§11).
  - P10-C5 CLOSED in plan (§0.2).

## 7b. (R2) New findings

None on P10. The P1 R2-2 HALT-list gap applies to P10's CMP-086 too.

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P10

**CMP-086** (`docs/design-v2/registry/INDEX.md:188`), its open half on P10's copy. The v1 "read confidence" surface is retired (`mobile/KokonadaHealth/src/experience/pulse/__tests__/PulseScreen.test.tsx:190`); UI-020's half stays with P2 and P8. On P10 it closes at the cutover when three things are true:
- the step lines, rim words and AI line show the owner-approved text (ruling 14);
- each music or inference claim is true on the cutover head with the ruled music provider (DAN-135);
- G12F's captures show that exact text.

Compliance re-issues the status line. No other HALT is on P10. (R2) STILL OPEN.

## 9. Carried to G5 and G12

- the AST guard's planted-file output, and (R2) `shadow.p10Closure`'s consent-module ban;
- the copy table against M2 and M3, and (R2) the item-38 sentence at M4;
- the AI line at 2.0 on API 36, at 4.5:1 over the worst field frame, and the inert lab outlines;
- the Garmin notice: N/A.

VERDICT P10 (R2): APPROVE @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e, as a brief. Every G1 and G5 NEEDS CHANGE item is absorbed, and CMP-086 stays listed. The batch-level R2-2 still applies.
=== END P10 brief-compliance ===

TASKS rows for the scribe (R2). Check each for an existing row first; round-1 rows 1–13 in verdict 0003 stand unless closed above.
1. P1 (R2-1): absorb DEC-194 item 80 into P1 charter §4, §7 and §15, and P11 charter C7 and LG-B1-1. The full age-consent record goes in the exchange body, `User.js`, the echo-and-refuse rule, the G7 test, the export and `docs/PRIVACY_DECLARATIONS.md`. T4 and owner (c); off until M4.
2. P1 (R2-2): write the per-page HALT lists into `docs/design-v2/pages/B1/gates.json`:
   - P1: CMP-008, CMP-026, CMP-081;
   - P12: CMP-120;
   - P11: CMP-026, CMP-081, CMP-099;
   - P10: CMP-086.
3. P1 (R2-3): the Credential Manager migration decision, plus an explicit `play-services-auth` version pin in LA's lane. This is round-1 row 2, which is not filed at I.
4. P2 (R2-4): record where CMP-008 is listed (P1 or B2) for the cutover's G1 refresh.
5. P2 (R2-5): re-review the item-76 mistake line against Spotify Policy III.8 at any Spotify re-activation and before any US launch.
6. P2 (R2-6): at the first Play upload, the ⟦controller⟧ name and the policy match the Play developer account name (item 29).
7. P2 (R2-7): the store target-audience answers are consistent with the 16+ gate and the item-70 parental line (P13).
8. P2 (R2-8): the custodian removes the unreachable legacy `mipmap-<dpi>/ic_launcher*.png` before the first Play upload.

VERDICT: BLOCK @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e

This is a BLOCK under my rule that every surface must be COMPLIANT. No new HALT is opened, and the BLOCK does not stop G4 authoring. It lifts when R2-1 (item 80) is absorbed into the P1 and P11 charters, R2-2's HALT lists are in `gates.json`, and R2-3's row and pin exist. P12 and P10 are APPROVE as briefs. Under BATCH MODE (DEC-192 ruling 6), these HALTs are open and listed:
- **P1:** CMP-008 (through the hosted strip), CMP-026, CMP-081.
- **P12:** CMP-120.
- **P11:** CMP-026, CMP-081, CMP-099.
- **P10:** CMP-086.