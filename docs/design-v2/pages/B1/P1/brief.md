## compliance-auditor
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
## regulatory-researcher
# P1 · Shell and system states: regulatory G1 brief
Input SHA ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · sources dated per line · prepares, never decides; under DEC-190 the owner stands where counsel would.

## 0. Sources (status)
- [IL-PPL] Protection of Privacy Law 5741-1981, s.11 (notice at a request for data), with ss.13 and 14. Amendment 13 has been in force since 14 Aug 2025.
  - The text is REPRODUCTION (Nevo, via `docs/design-v2/registry/REG-252.md:23`, retrieved 2026-09-29).
  - The official consolidation (`fs.knesset.gov.il/25/law/25_ls_bk_4704176.pdf`) was fetched on 2026-11-26 but is not machine-readable here, so it is UNRETRIEVED.
- [IL-CPL] Consumer Protection Law 5741-1981, s.2(א): "לא יעשה עוסק דבר – במעשה או במחדל, בכתב או בעל פה או בכל דרך אחרת…", and item (4): "השימוש שניתן לעשות בנכס או בשירות, התועלת שניתן להפיק מהם והסיכונים הכרוכים בהם". Nevo (law00/70305.htm, version 30-09-2026), REPRODUCTION, fetched 2026-11-26.
- [US-FTCA] 15 U.S.C. §45(a)(1). REPRODUCTION, LII (REG-217).
- [EU-WP260] WP260 rev.01 ¶35. RETRIEVED 2026-11-24, not re-fetched.
- [UK-PECR] PECR Sch. A1, inserted 5 Feb 2026. RETRIEVED 2026-11-24, not re-fetched.
- [EU-ePD] Dir. 2002/58 Art. 5(3). REPRODUCTION (REG-066); the OJ text is UNRETRIEVED.

## 1. IN FORCE NOW / APPLIES FROM
- **Israel, the only market of policy v1** (owner items 26 and 27). Every Israeli source above is in force now; none is deferred.
  - [IL-PPL] and Amendment 13 since 14 Aug 2025 (the date is from commentary; the enacted text is UNRETRIEVED).
  - [IL-CPL] is in force.
- **EU, UK, US: no market of v1.** The owner's stated fact (item 27) is that no recipient is in the EU, the UK or the US. Their texts are carried at "EU grade" by his choice (item 49), not as live exposure.
  - GDPR has applied since 25 May 2018.
  - PECR Sch. A1 since 5 Feb 2026.
- **B1's own calendar:**
  - B1 is lab-only: fakes only, and no build reaches anyone but the owner (DEC-192 ruling 6).
  - Exposure begins at the cutover (M4, about 2026-12-18), when the pages enter navigation and builds can reach testers resident in Israel.

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | PPL s.11, ss.13–14 | the controller's seat and the users (item 27) | REPRODUCTION; official text UNRETRIEVED |
| IL | Consumer Protection Law s.2 | a "עוסק" in a "עסקה" (whether a free service is a transaction is open: REG-262) | REPRODUCTION |
| EU, by choice | GDPR Arts. 12–13, WP260 | Art. 3(2): no EU user on item 27 | RETRIEVED 11-24 |
| UK, by choice | PECR Sch. A1 (device storage) | no UK user | RETRIEVED 11-24 |
| US, by choice | FTC Act §5 (truth) | no US user | REPRODUCTION |

Finding for the owner:
- "Israel only" is held by hand distribution. There is no Play developer account and no country list (item 29).
- No technical control limits where a build is used.

## 3. THE PIVOT
P1 draws no regulated content except one string. Its pivot is factual:
- **Is `shell.notice.accountDeleted` ever shown before the deletion it reports has finished, and does its text claim more than the deletion completes?**
- At Y, DELETE `/api/auth/account` answers 2xx only after `eraseUserChildData` and `User.deleteOne` (`backend/app/controllers/authController.js:216-238`).
- What stays elsewhere:
  - server logs at Railway, for a retention UNVERIFIED (DEC-190 facts);
  - Sentry events;
  - provider-side copies.
- Atlas M0 has no backup (DEC-190 facts).

## 4. OBLIGATIONS THAT ATTACH REGARDLESS (actionable now)
MUST
- P1-M1 (REG-217; [IL-CPL] s.2(א)(4); [EU-WP260] ¶35):
  - `accountDeleted` shows only after a 2xx DELETE (charter: `ACCOUNT_DELETED` is accepted only after a 2xx).
  - Its text states only what that 2xx completes.
  - [CUTOVER-BLOCKING: its approved text]
- P1-M2 (T1; REG-066): no log line, crash report or console line carries:
  - an age input or age result;
  - a uid, token or email;
  - a reading value.
- P1-M3 (owner ruling 2):
  - every session end clears the device copy of the age attestation (the teardown removes the single record);
  - logout makes the next sign-in ask again.
- P1-M4 (owner ruling 4): an under-16 result routes only to the blocked screen, writes nothing and sends nothing (invariant 10; QA-173).
- P1-M5 (REG-206, EU grade by item 49; [UK-PECR] Sch. A1): every device key P1 creates or purges has its storage exception on record, under DAN-032.
  - Keychain `com.kokonadahealth.session` (`mobile/KokonadaHealth/src/auth/session.ts:11`): tokens, the uid and the attestation. Sch. A1 4(2)(e)(i), strictly necessary.
  - Keychain `com.kokonadahealth.mmkvKey` (`mobile/KokonadaHealth/src/platform/mmkvBackend.ts:11`).
  - Legacy Keychain `com.kokonadahealth.jwt` (`mobile/KokonadaHealth/src/experience/profile/profileServices.ts:24`), purged at the first v2 boot.
  - MMKV `koko.onboarding.<uid>.seen`.
  - Legacy `koko.onboarding.seen` (`mobile/KokonadaHealth/src/onboarding/onboardingStore.ts:16`), purged.
- P1-M6 (REG-057): the chrome, the banner and the strip never change colour, order, wording or prominence because of an inferred state.
- P1-M7 (REG-048): the banner, the strip and the chrome rects never cover a LegalLinks row or a legal line on any page.
- P1-M8 (REG-066; DEC-030): no analytics, telemetry or crash SDK.

MUST NOT
- P1-N1 (REG-217): `accountDeleted` never says "all your data", "everything" or "permanently erased everywhere". Logs, Sentry and provider copies are outside the 2xx.
- P1-N2 (owner rulings 1 and 4): no route, notice or string says "account" to a person who has not signed in. No string says "yet", or names or hints at an age threshold.
- P1-N3: the deep-link hold never carries an age fact.

OPEN (each the owner's)
- P1-Q1 = F-R4: may the owner's G11P pass at the cutover head write an age attestation (and, under P11, a terms acceptance) to production before M4 approves the text they rest on?
- P1-Q2: does P1-J A (the attestation in memory until sign-in, then in the session record) implement ruling 2's "kept on the device … cleared at logout"? My reading only:
  - after sign-in, A meets all three clauses;
  - before sign-in it keeps the result in memory, on the device but not on disk;
  - ruling 2 does not speak to that period.

## 5. BRANCH MAP
- **P1-Q2, if A is accepted:**
  - the age notice says "on this phone" (true);
  - a process death before sign-in asks again;
  - nothing else changes.
- **P1-Q2, if the owner wants it persisted before sign-in:** a new device key written before any account exists.
  - It conflicts with the charter's "before sign-in nothing is persisted" (§0.4).
  - It needs a REG-206 entry and a teardown rule for a shared phone (RA-4).
- **The age screen's placement (P1 or P11): either way,** P11's §AGE items apply verbatim to whichever page draws it.

## 6. REGULATED SLOTS (OPS-522) and owner (c)
| Key | Duty | Held branch (F3-B) | On the cutover (c) list |
|---|---|---|---|
| `shell.notice.accountDeleted` | a data statement (REG-217, OD-8) | yes, heldCopy, never collapses | yes |
| `shell.notice.sessionEnded` | none found | no (N) | listed as N, for completeness |
| `shell.notice.readingsRejected` | none found: it names no value, condition or state | no (N) | listed as N |
| `shell.offline.*`, `shell.unreachable.*`, `shell.ending`, `shell.error.*`, `shell.nav.*`, `shell.link.notConnected` | none found (a truth duty about connectivity, not a privacy statement) | no (N) | no |

Proposal, not approved, for the owner at M4:
- accountDeleted EN: "Your account was deleted."
- accountDeleted HE: "החשבון שלך נמחק."
- Once BE-122/BE-123's daily completion job exists (OD-8) and the 2xx can come before every part has finished, the true text adds: "If any part didn't finish, it is completed within a day." / "אם חלק כלשהו לא הסתיים, הוא יושלם תוך יום."
- At Y the 2xx is synchronous, so the short text is the one that matches.

## 7. LOCKED STRINGS
None of P1's own strings is locked. Bound read-only (J18):
- `PRIVACY_POLICY_LABEL`, `PRIVACY_POLICY_HINT`, `PRIVACY_POLICY_OPEN_FAILED` (`mobile/KokonadaHealth/src/legal/legalLinks.ts:18,21,25`), wherever P1's error fallback or chrome hosts them.

## 8. T9: open DECs and unrecorded rulings P1 presumes
- DEC-050, OPEN: the age route and its order, which rulings 1–4 rule but are unrecorded.
- DEC-087, OPEN: the thresholds and timeouts.
- DEC-088, OPEN: the seam set.
- DEC-090, OPEN: the splash budget through the handoff.
- DEC-094, OPEN: no touch-target exemptions.
- Non-legal entries may be ruled by the orchestrator under DEC-142. DEC-050 is the owner's.

## 9. THE COUNTER-CASE
- **The argument:** B1 is lab-only and runs on fakes; no person's data is requested, so no s.11 duty and no truth duty attaches to anything P1 shows now.
- **What it must overcome:**
  - The cutover is the same code, fed real ports, and the owner's ruling 12 lets a page into navigation only with final approved text in every regulated slot.
  - So the strings are written now for the moment they become live.
  - The duties above are design constraints today and binding at the cutover.

## 10. UNRETRIEVED
- The official PPL consolidation after Amendment 13. It would settle s.11's exact items. Open the Knesset PDF in a browser and search "פניה לאדם".
- Railway's log retention period. It would settle what the deletion leaves behind. The owner reads the Railway plan page.

## 11. QUESTIONS FOR COUNSEL (the owner, DEC-190)
P1-Q1 and P1-Q2. Their Hebrew text is in the covering note's questions 3 and 8.

## 12. WHAT I AM NOT SAYING
- Not that P1 is compliant.
- Not that the UK or EU rules "do not apply". On the owner's stated fact they have no market in v1, and he chose EU grade.
- Not that "Your account was deleted." is approved. It is a proposal for M4.
## resilience-auditor
P1 · shell, boot machine, ignition, session end, connection banner, deep links, error boundary — resilience constraint brief @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

Roots: m/ = mobile/KokonadaHealth/ at Y; be/ = backend/ at Y (both in the page worktree, repository-relative); CH = Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md; SP = Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md; OR = Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md. QA ids marked (p) are proposals while the registry is frozen; each needs a TASKS row.

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-160, QA-168(p) | loading: local facts reading | `boot` (native splash) only; no network before the route resolves; route resolves while the API fake hangs forever | totality test; prodBootstrap local-first "/me never settles" |
| QA-168(p) | loading: Keychain or secure store hung | `boot` within the deadline, then a pre-sign-in route; tokens kept (non-destructive) | useBoot test with a never-resolving loadTokens |
| QA-106 | empty: no session | age, ageBlocked or signIn only; never onboarding, connect or main | totality inv 1 |
| QA-157 | partial: session, flags of another uid or unread | `boot` until the deadline, then fail toward onboarding, never main | totality inv 2 and the main rule |
| QA-019, QA-165(p) | stale: stored record's uid ≠ /me id | SESSION_DEAD before any socket, health, cold-lane or emit work | prodBootstrap local-first "mismatched record" |
| QA-007, QA-167(p) | stale: access token past the 15 min TTL (cold or warm) | one refresh, one reopen, no "offline" banner past the grace period | shadow.socketStaleToken; cutover G11e TTL run |
| QA-007, QA-166(p) | offline cold start with a session | main; session kept; 0 mints, 0 Health Connect reads; banner after grace; Retry single-flight | prodBootstrap local-first offline; G11e airplane mode |
| QA-006 | offline → online flap | hysteresis; no "Back online." on the first connect; capped announcements; monotonic clock | connectionDisplay.test.ts seeded flap |
| RA-18 | server unreachable or 429 while the network is up | "unreachable", never "You're offline." | connectionDisplay.test.ts |
| QA-174(p) | error: refresh dead mid-session | one teardown, `sessionEnded` notice once, Google sign-out, health lane stopped before resetWarm | shadow.sessionEndBridge; sessionTeardown race |
| QA-121 | error: render crash | PageErrorBoundary with catalog copy; no Error.message rendered or logged; splash hidden first | PageErrorBoundary.test.tsx |
| QA-009-class | slow: /me, refresh or teardown slow | refresh bounded 15 s (session.ts:28); each teardown step bounded 1500 ms (CH:309); ending hold bounded | shadow.refreshNeverSettles; teardown deadline test |
| QA-010, QA-035 | reduced motion / battery saver | route fade → fadeReduced; no frame callback at still; low tier under power save; an unanswered signal reads 'low' (m/src/design/v2/motion/useMotionPolicy.ts:27-28) | motion fake; manifest records the observed tier |
| QA-013 | 200% font | no numberOfLines, adjustsFontSizeToFit or maxFontSizeMultiplier on nav labels or banner; a font change at runtime does not strand the splash (P12 RA-25) | static check; cutover G11e font_scale 2.0 |
| QA-038, QA-088 | RTL | tabs and back mirror; banner text start-aligned; LTR column needs RA-48's launch argument | harness refuses a capture when the requested and observed direction differ |
| QA-028 | width 320 dp | 48 dp targets; banner and Retry fit | G11e 320 dp AVD |
| — | large screen (≥600 dp) | the 560 column; chrome rects via useChromeRects | G11e 600 dp AVD |
| QA-017 | process death (any route) | a fresh module graph over the persisted record resolves the same route; no replayed link | jest.resetModules case; cutover G11e am kill + Recents |
| QA-169(p) | activity recreation (remount) | ignition once per process; the machine's facts kept (module store, CH:420); splash hidden again if shown | ShellRoot remount test |
| QA-170(p), QA-120 | deep link cold, warm, signed out, malformed, replayed from history | held through boot, delivered once on connect/main to its uid, dropped otherwise | linking.test.ts; cutover G11e am start |
| QA-086 | back on a root / pushed / modal | root exits (BackHandler false); push pops; modal beforeRemove never prevented | MainTabs tests |
| QA-103, QA-018 | blur / unmount of every route | teardown parity per route; 0 frame callbacks blurred | ROUTE_FIXTURE per route (needs RA-13) |

FAILURE MODES (id · severity · origin · where · what happens · fix · pin; status at Y)
- RA-1 S0 INTRODUCED-if-built-as-11-23 · m/src/auth/authSession.ts:7-10,141-147 · RESOLVED IN CHARTER (CH:36,238-241,260), not built. The risk: identity and tokens written apart mix accounts, and A's health lane then serves B. Fix as charter: one Keychain record {v:2, access, refresh, uid, age?}; setSession validates non-empty tokens and uid ^[a-f0-9]{24}$; a /me id mismatch → SESSION_DEAD first. Pin: QA-165; prodBootstrap.test.ts over both ignitions, case "mismatched record → never main as A, 0 health requests, 0 emits".
- RA-2 S1 · m/src/experience/profile/sessionTeardown.ts:24-40 · RESOLVED IN CHARTER (CH:312). Pin: sessionTeardown.test.ts "every end reason clears the record (uid and age result) before clearCurrentUser".
- RA-3 S1 · m/src/experience/profile/profileServices.ts:30 (unscoped clear) · RESOLVED IN CHARTER (CH:242,308,366). Pin: totality inv 6 (below); a race test with a deferred disposePlayer and a sign-in inside the window.
- RA-4 S1 · CH:343-420 · RESOLVED IN CHARTER (age: unasked|passed|blocked; routes age and ageBlocked). Pin: totality test below (1944 facts).
- RA-5 S1 (remainder) INTRODUCED-if-unfixed · m/src/net/apiClient.ts:47-49 · After an unavailable refresh a 401 is indistinguishable from dead; any P1 consumer reading `status:401` as "ended" signs a user out over a network blip. Fix: `sessionKept:true` (CH:245). Pin: shadow.apiClient401 (RED at Y).
- RA-6 S1 · FIXED @ m/src/auth/session.ts:25-41,76-80 and authSession.ts:163-166. Pin owed: shadow.refreshNeverSettles (green expected at Y; a regression pin).
- RA-7 S1 INTRODUCED-if-unfixed · m/src/net/socketClient.ts:110; m/src/experience/playback/playbackServices.ts:70; m/src/auth/authSession.ts:194-202,107-109 · Under local-first, a foreground or a request before the Keychain read lands erases the stored session from disk. Fix: no token at connect = "not ready", never onLoggedOut; onLoggedOut only for a session that really ended (CH:288-289,299). Pin: shadow.tokenlessConnect (RED at Y).
- RA-8 S1 · FIXED @ m/src/auth/authSession.ts:101-111, pinned by authSession.test.ts:75-100.
- RA-9 S1 INTRODUCED-if-unfixed · m/src/net/socketClient.ts:131-132,210-221; be/app/sockets/index.js:42-71 · A refused handshake waits for an outside trigger, so the banner shows down while online. Fix: one single-flight refresh and reopen per refusal, counted by the storm cap; foreground and Retry take the same path; additive `data.code`. Pin: shadow.socketStaleToken (RED at Y), including a deleted account (refused forever) that stays bounded.
- RA-10 S2 · CH:403-406 · RESOLVED IN CHARTER. Pin: useBoot test with a deferred KV; a late record after an age submit is discarded (an adult's old session never opens under a child who just answered).
- RA-11 S0 · m/src/__tests__/prodBootstrap.test.ts · RESOLVED IN CHARTER (CH:264-268). Pin: describe.each over both ignitions; QA-098 amendment.
- RA-12 S2 (from S1) · m/src/__tests__/shadow.socketSessionSwitch.test.ts:110 counts totals · The planted proof is still owed, and C4 adds connection_error. Pin: shadow.socketListenerParity (R24:558-611, unchanged).
- RA-13 S1 · m/src/testing/teardown.ts:169-189,199 · OPEN. The manifest reads only literal `name="…"`, so a route-table navigator is invisible. Pin: teardown.test.tsx planted "a table route without a fixture fails".
- RA-14 S1 · m/android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt:36-37 (forces RTL); the lab has no MainActivity or BootSplash · OPEN as an evidence constraint. Fix: owed hops listed per id in gates.json and proven at the cutover G11e on the real activity. Pin: gates.json (QA-031, QA-037).
- RA-15 S2 · m/android/app/src/main/java/com/kokonadahealth/MainActivity.kt:20-23 (no from-history clear) · OPEN. Pin: linking.test.ts; QA-170(p).
- RA-16 S2 · be/app/controllers/integrationsController.js (producer formats) · OPEN. Pin: linking table generated from the producer.
- RA-17, RA-18 S2 · m/src/net/socketClient.ts:53,156,213,229 · OPEN. Pin: connectionDisplay.test.ts.
- RA-19 S2 · m/src/net/apiClient.ts:50-57; be/app/services/auth/tokenService.js:64 · OPEN. A deactivated user's refresh succeeds and the retry 401s, so the session becomes a zombie. Fix: a 401 on the retried request ends the session as dead. Pin: shadow.apiClient401 (RED at Y).
- RA-20 S2 · RESOLVED IN CHARTER (CH:396). Pin: precedence table over all 6 orders → one teardown, one notice of the right kind.
- RA-21 S1 EXPOSED · m/src/auth/auth.ts:165-168 unused by m/src/experience/profile/profileServices.ts:26-44 · OPEN in code, RESOLVED IN CHARTER (CH:307). Pin: sessionTeardown.test.ts "each end reason calls GoogleSignin.signOut once before the token clear; revokeAccess on accountDeleted". The device half is G11P.
- RA-23 S2 · TopBar monogram · OPEN. Pin: monogram.test.ts with Intl.Segmenter deleted; G11e P1-18 on the Hermes release build.
- RA-24 S2 · PageErrorBoundary · OPEN. Pin: a marker message absent from the tree and from console spies.
- RA-45 S0 PRE-EXISTING · FIXED @ m/src/net/socketClient.ts:413-414. The repo-wide guard is owed: shadow.noVitalInLogs (amended below).
- RA-46 S2 PRE-EXISTING · be/app/routes/auth.js:11-17; be/app/middleware/rateLimiter.js:23-25 · OPEN. Pin: backend "refresh does not consume the sign-in budget".
- RA-47 S3 · FIXED @ m/src/net/socketClient.ts:71-77,211-212.
- RA-48 S2 · m/android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt:36-37; m/src/design/v2/motion/useMotionPolicy.ts:27-28 · OPEN. Pin: harness "requested LTR, observed RTL → capture refused".
- RA-49 S3 · G9 madge on the judged head · OPEN.
- RA-117 S1 PRE-EXISTING · m/src/auth/authSession.ts:135-139,203-207 emits `ended`; nothing in m/src subscribes (no `authSession.subscribe` outside tests) · A refresh the server refuses mid-session (a revoked family, reuse detection) clears the tokens and nothing else. v1 stays on the tabs with no session: currentUser is set, the cold writer is attached, and the health lane keeps streaming on its own credential after the session has ended; every REST call then fails. P1 must own the bridge: on `ended{reason:'dead'}`, ENDED → SESSION_DEAD → the teardown (CH:394). `reason:'cleared'` is the teardown's own clear and never starts another. · fix: a single subscription at ignition, unsubscribed on process teardown; reason filter. · pin: shadow.sessionEndBridge (RED until P1 lands); QA-174(p).
- RA-118 S2 INTRODUCED-risk · m/src/auth/authSession.ts:24,194-207 · end() bumps the epoch (:196) before the listeners run (:204), and the event carries no epoch. If C1 adds `epoch: this.epoch` at the emit (CH:236), the event names the NEXT session. "An end of the same epoch is already running" then never matches, so a logout's own clear starts a second teardown and can show "You've been signed out" after a voluntary logout. · fix: capture the epoch before the bump and emit `{type, reason, epoch: endedEpoch}`. · pin: shadow.endedEpoch (RED at Y).
- RA-119 S2 PRE-EXISTING · m/src/auth/authSession.ts:79-81,93,161; m/src/net/socketClient.ts:312-315 · The refresh hold is measured on the wall clock. Set the phone's clock back by N hours during a hold and refresh sends nothing for N hours: the socket stays down and REST 401s while the session "stands". The storm window has the same class. · fix: a monotonic source for the hold, or clamp it (a hold whose remaining time exceeds its own length is over). · pin: shadow.refreshHoldClock (RED at Y); QA-178(p).
- RA-121 S2 INTRODUCED · OR:57-58,74-76 (rulings 10, 14) · No page may enter navigation while a regulated slot it renders shows anything but the final approved text. No guard exists; a route-table entry added at the cutover with a proposed or placeholder AI line, first layer or age notice would ship it. · fix: each regulated key carries a status; the production ROUTE_TABLE accepts a route only if every regulated key it renders is 'approved'; the lab renders 'proposed' only with its "not in force" mark (OR:153). · pin: shadow.regulatedSlots (below); QA-177(p).
- RA-124 S3 · comments at m/src/net/socketClient.ts:178,223,336,351,433; m/src/auth/session.ts:25,43; m/src/auth/authSession.ts:28,46,128; m/src/prodBootstrap.ts:69; m/src/auth/auth.ts:21,53,64 · #309's RA ids collide with this brief's, so a reader can close the wrong finding. · fix: B1 pins and comments cite `B1-RA-<n>`. · pin: none (hygiene).
- RA-125 S2 PRE-EXISTING · be/app/controllers/authController.js:38; m/src/experience/profile/ProfileScreen.tsx:305-306 · A picture stored before #310 is still returned and loaded as a remote image: an outbound request to the provider's image host on each render. It is bounded to accounts created before #310; OR:139 plans the deletion. · fix for B1: P1's avatar reads displayName only. · pin: shadow.noAvatarUrl (below).

STRESS CASES (write RED first where a defect is suspected)
- 20 foregrounds in 10 s with a refused token → ≤ 1 refresh per refusal, bounded opens, no logout.
- A deleted account (handshake refused forever, refresh succeeding, RA-19) → refreshes ≤ the storm cap (5 per 60 s, socketClient.ts:62-63), then stays down and asks for one /me probe; never an unbounded loop.
- Logout, SESSION_DEAD and ACCOUNT_DELETED in all 6 arrival orders → one teardown per epoch, the right notice once (RA-20, RA-118).
- A sign-in tapped while the teardown runs → impossible: `ending` holds `boot` (CH:366); the teardown deadline releases it.
- A Keychain read landing after an age submit → discarded; the tokens are kept for the next launch (CH:405).
- Clock jumps: wall clock back 2 h and forward 2 h during a hold, a banner grace or a notice window → no stretch and no early fire (RA-119, RA-17).
- A 429 with Retry-After 900, an HTTP date, a garbage value and none → hold ≤ 15 min (authSession.ts:53); "unreachable", not offline.
- A captive portal answering 200 HTML to /me and refresh → unavailable, session kept, no install.
- A process kill during the teardown → next launch: the record is gone or intact, never half (one Keychain item); the boot resolves.
- A deep link: 512/513 characters, a trailing slash, duplicate parameters, percent-encoded or uppercase forms, and code/token/state anywhere including the fragment → dropped or a neutral notice; replay from Recents → nothing.
- Activity recreation via a font-scale or locale change mid-boot → one ignition, splash hidden, age and blocked facts kept.

RED-FIRST TESTS (owned by P1)
1. shadow.bootMachine.totality.test.ts (updated to CH:343-420; full source below).
2. shadow.tokenlessConnect.test.ts (updated; RED at Y).
3. shadow.socketStaleToken.test.ts (updated; RED at Y).
4. shadow.socketListenerParity.test.ts (R24:558-611 unchanged; green at Y).
5. shadow.endedEpoch.test.ts (new; RED at Y). 6. shadow.sessionEndBridge.test.ts (new; RED until P1).
7. shadow.refreshHoldClock.test.ts (new; RED at Y). 8. shadow.apiClient401.test.ts (new; RED at Y).
9. shadow.refreshNeverSettles.test.ts (updated for the hold; green expected at Y: a regression pin).
10. shadow.noVitalInLogs.test.ts (amended; result at Y unknown). 11. shadow.regulatedSlots.test.ts (new). 12. shadow.noAvatarUrl.test.ts (new).
13. As R24 items 1–9 (prodBootstrap over both ignitions, sessionTeardown, linking, connectionDisplay, ShellRoot, PageErrorBoundary, MainTabs, monogram), unchanged in substance.

EVIDENCE PLAN (DEC-192)
- jest at B1: the tests above, with real modules over the Q3 fakes (FakeApi, FakeSocketServer, teardown, focus, motion, mutant).
- G11e at B1 (lab, fake ports; the manifest names the AVD, its API level and its GPU renderer): frames P1-01..P1-23 by the column rule at font 1.0, 1.5 and 2.0; 320 dp and ≥600 dp AVDs; LTR only after RA-48.
- G11e at the cutover (real activity, real ports, local evidence backend, OR:98): airplane-mode cold start; a cold start past the TTL (AUTH_ACCESS_TTL=1m on the local backend); `am start -W` deep links (cold, warm, signed out, malformed); `am kill` + Recents; "Don't keep activities"; font_scale 2.0 in the foreground; keyevent 4; TalkBack's own announcement log; a server-side family revoke mid-session (RA-117), with logcat showing the teardown and the lane stopped.
- G11P only (never from an emulator): the 50-transition leak loop, frame timing, cold start ≤ 1000 ms, a real network loss, a deep link on the release build, Google sign-in on the release client, the chooser after an involuntary end (RA-21).

FALSE-GREEN TRAPS
- An app-written P1-20 log proves the call was made, not that TalkBack spoke.
- jest.setup.js:130 makes BootSplash.isVisible resolve false, so a "hide if visible" branch never runs unless the test sets it.
- FakeApi ignores AbortSignal; use a fetch that honours it.
- Modern fake timers fake Date too, so a banner driven by Date.now passes timer tests.
- loginFlow.test.ts mocks `../session` whole (:35-38), so it proves nothing about the token plane.
- A route-table navigator makes assertRouteManifest pass vacuously (RA-13).
- Each of RA-11, RA-12, RA-13 and RA-14.

PROPOSED TESTS (P1) — each file goes in m/src/__tests__/; read as untrusted; only fakes and import bindings may adapt.

=== shadow.bootMachine.totality.test.ts ===
// RA-3, RA-4, RA-127 · QA-106, QA-157, QA-168 (proposed): P1's boot route machine (CH rev 11-24, "P1's boot
// route machine") is total over its fact space and holds invariants 1, 2, 6 and 9. RED until
// src/pages/P1/boot/bootMachine.ts exists. Only the import binding may be adapted; the fact names are the charter's.
export {};

import { resolveBootRoute } from '../pages/P1/boot/bootMachine';

type Facts = Parameters<typeof resolveBootRoute>[0];
type Flags = { uid: string; onboardingSeen: boolean; connectResolved: boolean } | null;
type Shape = { phase: string; session: string; uid: string | null; flags: Flags; age: string; endReason: string };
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
                  out.push({ phase, session, uid, flags, age, endReason } as unknown as Facts);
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
  it("the space is the whole product of the charter's fact values (2·3·3·9·3·4)", () => {
    expect(ALL).toHaveLength(1944);
  });

  it('every fact set resolves to a named route without throwing, mutating or varying', () => {
    for (const f of ALL) {
      const frozen = deepFreeze(JSON.parse(JSON.stringify(f)) as Facts);
      const first = resolveBootRoute(frozen);
      expect(typeof first.name).toBe('string');
      expect(resolveBootRoute(frozen)).toStrictEqual(first);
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

=== shadow.tokenlessConnect.test.ts ===
// RA-7: a connect attempt before the token plane is read is "not ready", never "the session ended".
// RED at ba8c303: src/net/socketClient.ts:110 calls onLoggedOut, which the app wires to authSession.clear()
// (src/experience/playback/playbackServices.ts:70); with no held pair, clear() still bumps the epoch and resets
// the Keychain (src/auth/authSession.ts:194-202), so the pending bootstrap discards its load (:107-109).
export {};

import { KokonadaSocket } from '../net/socketClient';
import { AuthSession, type TokenPair } from '../auth/authSession';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const intent = () => ({ taps: [], textPrompt: '', activity: null });

describe('shadow · RA-7 · no token yet is not a session end', () => {
  it('connect() and ensureOpen() with no token neither end the session nor open a socket', () => {
    const server = new FakeSocketServer();
    const onLoggedOut = jest.fn();
    const c = new KokonadaSocket({
      createSocket: server.createSocket,
      getAccessToken: () => null,
      refreshToken: jest.fn(async () => null),
      isSessionActive: () => false,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut,
    });
    c.connect();
    c.ensureOpen();
    expect(onLoggedOut).not.toHaveBeenCalled();
    expect(server.sockets).toHaveLength(0);
  });

  it("the app's wiring: a request before the Keychain read lands never wipes the stored session", async () => {
    let land!: (p: TokenPair | null) => void;
    const deps = {
      loadTokens: jest.fn(() => new Promise<TokenPair | null>((r) => { land = r; })),
      saveTokens: jest.fn(async () => {}),
      clearTokens: jest.fn(async () => {}),
      refreshEndpoint: jest.fn(async () => ({ kind: 'unavailable' as const })),
    };
    const session = new AuthSession(deps);
    const server = new FakeSocketServer({ validTokens: ['access-1'] });
    const sock = new KokonadaSocket({ // playbackServices.ts:57-70
      createSocket: server.createSocket,
      getAccessToken: () => session.getAccessToken(),
      refreshToken: () => session.refresh(),
      isSessionActive: () => session.hasSession(),
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: () => { void session.clear(); },
    });
    const boot = session.bootstrap();
    sock.ensureOpen(); // a foreground or a request before the read lands (local-first)
    land({ access: 'access-1', refresh: 'krt-1' });
    await boot;
    expect(deps.clearTokens).not.toHaveBeenCalled();
    expect(session.hasSession()).toBe(true);
    sock.ensureOpen();
    server.flush();
    expect(server.latest().token).toBe('access-1');
    expect(server.latest().state).toBe('connected');
  });
});

=== shadow.socketStaleToken.test.ts ===
// RA-9 · QA-167 (proposed), QA-007: a handshake refused as 'unauthorized' (backend/app/sockets/index.js:42-71)
// is refreshed once and reopened, with no outside trigger. RED at ba8c303: src/net/socketClient.ts:210-221 drops
// the socket and sets needsRefresh, and nothing reopens until a request (:131-132).
export {};

import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)); };

function client(server: FakeSocketServer, first: string, next: () => string | null) {
  let token: string | null = first;
  const refreshToken = jest.fn(async () => { token = next(); return token; });
  const onLoggedOut = jest.fn();
  const c = new KokonadaSocket({
    createSocket: server.createSocket,
    getAccessToken: () => token,
    refreshToken,
    isSessionActive: () => token !== null,
    getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
    onPlaylist: jest.fn(),
    onLoggedOut,
  });
  return { c, refreshToken, onLoggedOut };
}

describe('shadow · RA-9 · a refused handshake refreshes once and reconnects', () => {
  it('cold start on an expired stored token: one refresh, then a connected socket on the fresh token', async () => {
    const server = new FakeSocketServer({ validTokens: ['access-2'] });
    const { c, refreshToken, onLoggedOut } = client(server, 'access-1', () => 'access-2');
    c.connect();
    server.flush(); // access-1 refused → connect_error 'unauthorized'
    await settle();
    server.flush(); // the reopened socket's handshake
    expect(refreshToken).toHaveBeenCalledTimes(1);
    expect(server.latest().token).toBe('access-2');
    expect(server.latest().state).toBe('connected');
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it("a warm return after the token expired: the manager's reconnect is refused, then refreshed once", async () => {
    const server = new FakeSocketServer({ validTokens: ['access-1', 'access-2'] });
    const { c, refreshToken, onLoggedOut } = client(server, 'access-1', () => 'access-2');
    c.connect();
    server.flush();
    server.expire('access-1');
    server.drop();
    server.flush();
    await settle();
    server.flush();
    expect(refreshToken).toHaveBeenCalledTimes(1);
    expect(server.latest().token).toBe('access-2');
    expect(server.latest().state).toBe('connected');
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it('a deleted account (every handshake refused, every refresh "succeeds", RA-19): bounded, never a loop', async () => {
    const server = new FakeSocketServer({ validTokens: [] });
    let n = 0;
    const { c, refreshToken, onLoggedOut } = client(server, 'access-0', () => `access-${(n += 1)}`);
    c.connect();
    for (let i = 0; i < 30; i += 1) { server.flush(); await settle(); }
    expect(refreshToken.mock.calls.length).toBeGreaterThan(0);
    expect(refreshToken.mock.calls.length).toBeLessThanOrEqual(5); // DEFAULT_MAX_AUTH_REFRESHES, socketClient.ts:62
    expect(server.sockets.length).toBeLessThanOrEqual(6);
    expect(onLoggedOut).not.toHaveBeenCalled(); // the session still stands; the shell probes /me (CH C4)
  });
});

=== shadow.endedEpoch.test.ts ===
// RA-118 · QA-174 (proposed): AuthSession's end event names the epoch of the session that ENDED, so the shell can
// tell its own teardown's clear from a new end. RED at ba8c303: src/auth/authSession.ts:24 has no epoch, and
// end() bumps the epoch (:196) before the listeners run (:204).
export {};

import { AuthSession, type RefreshOutcome } from '../auth/authSession';

function make(outcome: RefreshOutcome) {
  return new AuthSession({
    loadTokens: async () => null,
    saveTokens: async () => {},
    clearTokens: async () => {},
    refreshEndpoint: async () => outcome,
  });
}

describe('shadow · RA-118 · the ended event carries the ended epoch', () => {
  it('a dead refresh', async () => {
    const session = make({ kind: 'dead' });
    await session.setSession({ access: 'a1', refresh: 'r1' });
    const ended = session.sessionEpoch();
    const events: unknown[] = [];
    session.subscribe((e) => events.push(e));
    await session.refresh();
    expect(events).toEqual([{ type: 'ended', reason: 'dead', epoch: ended }]);
    expect(session.sessionEpoch()).not.toBe(ended);
  });

  it('a clear()', async () => {
    const session = make({ kind: 'unavailable' });
    await session.setSession({ access: 'a1', refresh: 'r1' });
    const ended = session.sessionEpoch();
    const events: unknown[] = [];
    session.subscribe((e) => events.push(e));
    await session.clear();
    expect(events).toEqual([{ type: 'ended', reason: 'cleared', epoch: ended }]);
  });
});

=== shadow.sessionEndBridge.test.ts ===
// RA-117 · QA-174 (proposed): a refresh the server refuses mid-session starts the teardown, once, as sessionEnded;
// the teardown's own clear() never starts a second one. RED at ba8c303: nothing in src subscribes to AuthSession.
// Only the import binding may adapt (CH: ENDED{reason, epoch} → SESSION_DEAD).
export {};

import { AuthSession } from '../auth/authSession';
import { bindSessionEnd } from '../pages/P1/boot/sessionEnd';

describe('shadow · RA-117 · the shell owns the end signal', () => {
  it('dead → one teardown as sessionEnded; cleared → none; unbinding stops delivery', async () => {
    const session = new AuthSession({
      loadTokens: async () => null,
      saveTokens: async () => {},
      clearTokens: async () => {},
      refreshEndpoint: async () => ({ kind: 'dead' }),
    });
    await session.setSession({ access: 'a1', refresh: 'r1' });
    const startTeardown = jest.fn();
    const unbind = bindSessionEnd(session, startTeardown);
    await session.refresh();
    expect(startTeardown).toHaveBeenCalledTimes(1);
    expect(startTeardown).toHaveBeenCalledWith(expect.objectContaining({ reason: 'sessionEnded' }));
    await session.setSession({ access: 'a2', refresh: 'r2' });
    await session.clear(); // the teardown's own credential clear
    expect(startTeardown).toHaveBeenCalledTimes(1);
    unbind();
    await session.setSession({ access: 'a3', refresh: 'r3' });
    await session.refresh();
    expect(startTeardown).toHaveBeenCalledTimes(1);
  });
});

=== shadow.refreshHoldClock.test.ts ===
// RA-119 · QA-178 (proposed): a wall clock set back during the refresh hold never stretches the hold past its own
// length. RED at ba8c303: src/auth/authSession.ts:93,161 compare the wall clock to holdUntil. If the fix moves the hold
// to a monotonic dependency, inject it here advancing 2001 ms while `now` jumps back; the assertions do not change.
export {};

import { AuthSession } from '../auth/authSession';

describe('shadow · RA-119 · the hold is measured in elapsed time', () => {
  function make() {
    let wall = Date.UTC(2026, 10, 26, 12, 0, 0);
    const refreshEndpoint = jest.fn(async () => ({ kind: 'unavailable' as const }));
    const session = new AuthSession({
      loadTokens: async () => null, saveTokens: async () => {}, clearTokens: async () => {},
      refreshEndpoint, now: () => wall, random: () => 1, // first hold: exactly 2000 ms (BACKOFF_FIRST_MS)
    });
    return { session, refreshEndpoint, move: (ms: number) => { wall += ms; } };
  }

  it('control: inside the hold nothing is sent', async () => {
    const { session, refreshEndpoint, move } = make();
    await session.setSession({ access: 'a1', refresh: 'r1' });
    await session.refresh();
    move(500);
    await session.refresh();
    expect(refreshEndpoint).toHaveBeenCalledTimes(1);
  });

  it('the clock set back two hours, then more than the hold elapses: the next refresh reaches the server', async () => {
    const { session, refreshEndpoint, move } = make();
    await session.setSession({ access: 'a1', refresh: 'r1' });
    await session.refresh();
    move(-2 * 3_600_000);
    move(2_001);
    await session.refresh();
    expect(refreshEndpoint).toHaveBeenCalledTimes(2);
    expect(session.hasSession()).toBe(true);
  });
});

=== shadow.apiClient401.test.ts ===
// RA-5 (remainder), RA-19: through the production singletons. A 401 whose refresh reached no verdict says the
// session was kept (CH C1 `sessionKept`); a 401 on the retry with a just-rotated token ends the session as dead.
// RED at ba8c303: src/net/apiClient.ts:47-57.
export {};

import { apiClient } from '../net/apiClient';
import { authSession } from '../auth/session';
import { BACKEND_URL } from '../health/config';

type Reply = { status: number; body?: unknown };

function serve(routes: Record<string, Reply[]>) {
  const calls: string[] = [];
  (global as any).fetch = jest.fn(async (url: string, init?: { method?: string }) => {
    const p = url.replace(BACKEND_URL, '');
    calls.push(`${init?.method ?? 'GET'} ${p}`);
    const r = routes[p]?.shift();
    if (!r) throw new TypeError('Network request failed');
    return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(), json: async () => r.body ?? {} };
  });
  return calls;
}

beforeEach(async () => { await authSession.clear(); });

describe('shadow · RA-5 / RA-19 · what a 401 means after a refresh', () => {
  it('RA-5: 401, then a 503 refresh → not ok, the session kept, and the result says so', async () => {
    await authSession.setSession({ access: 'a1', refresh: 'r1' });
    serve({ '/api/x': [{ status: 401 }], '/api/auth/refresh': [{ status: 503 }] });
    const res = await apiClient.get('/api/x');
    expect(res.ok).toBe(false);
    expect(authSession.hasSession()).toBe(true);
    expect((res as { sessionKept?: boolean }).sessionKept).toBe(true);
  });

  it('RA-19: 401, refresh 200, the retry 401 → the session ends as dead, once', async () => {
    await authSession.setSession({ access: 'a1', refresh: 'r1' });
    const events: unknown[] = [];
    const off = authSession.subscribe((e) => events.push(e));
    const calls = serve({
      '/api/x': [{ status: 401 }, { status: 401 }],
      '/api/auth/refresh': [{ status: 200, body: { token: 'a2', refreshToken: 'r2' } }],
    });
    const res = await apiClient.get('/api/x');
    off();
    expect(calls).toEqual(['GET /api/x', 'POST /api/auth/refresh', 'GET /api/x']);
    expect(res.ok).toBe(false);
    expect(authSession.hasSession()).toBe(false);
    expect(events).toEqual([expect.objectContaining({ type: 'ended', reason: 'dead' })]);
  });
});

=== shadow.refreshNeverSettles.test.ts ===
// RA-6 · QA-166 (proposed): a refresh that never settles still ends as "unavailable", keeps the pair, and frees the
// single flight. Expected GREEN at ba8c303 (src/auth/session.ts:25-41 bounds it at 15 s): a regression pin, since no
// test drives the deadline path. The fetch honours AbortSignal; FakeApi.never() does not.
export {};

import { AuthSession } from '../auth/authSession';
import { keychainSession } from '../auth/session';

const CEILING_MS = 30_000;
const PAST_FIRST_HOLD_MS = 2_001; // authSession.ts:51 BACKOFF_FIRST_MS: an unavailable answer holds ≤ 2000 ms

describe('shadow · RA-6 · a hung refresh ends and frees the latch', () => {
  afterEach(() => { jest.useRealTimers(); });

  it('settles within the ceiling, keeps the pair, and after the hold a refresh reaches the network again', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const fetchHung = jest.fn((_url: string, init?: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
    }));
    (global as any).fetch = fetchHung;
    const deps = {
      loadTokens: jest.fn(async () => ({ access: 'access-1', refresh: 'krt-1' })),
      saveTokens: jest.fn(async () => {}),
      clearTokens: jest.fn(async () => {}),
      refreshEndpoint: keychainSession.refreshEndpoint,
    };
    const session = new AuthSession(deps);
    await session.bootstrap();

    let settled = false;
    void session.refresh().then(() => { settled = true; }, () => { settled = true; });
    await jest.advanceTimersByTimeAsync(CEILING_MS);
    expect(settled).toBe(true);
    expect(deps.clearTokens).not.toHaveBeenCalled();
    expect(session.getAccessToken()).toBe('access-1');

    await jest.advanceTimersByTimeAsync(PAST_FIRST_HOLD_MS);
    void session.refresh();
    await jest.advanceTimersByTimeAsync(0);
    expect(fetchHung).toHaveBeenCalledTimes(2);
  });
});

=== shadow.noVitalInLogs.test.ts ===
// RA-45 (PRE-EXISTING S0, fixed at src/net/socketClient.ts:413-414) · QA-096, T1: no console call in app source passes
// a vital, a credential or an identifier. A presence check (x != null, typeof x, !x) passes no value and is allowed;
// R24's version flagged socketClient.ts:414. The planted cases prove the walk is not blind.
export {};

import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, parseSource, readSource } from '../testing/guards/sourceFiles';

const CONSOLE = new Set(['log', 'warn', 'info', 'error', 'debug']);
const SENSITIVE = /^(hr|heartRate|liveHr|restingHr|hrv|bpm|beatsPerMinute|spo2|token|accessToken|refreshToken|idToken|identityToken|password|email|userId|uid|displayName|month|year|birthMonth|birthYear)$/i;
const PRESENCE = new Set([ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken]);
const nullish = (n: ts.Node) => n.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(n) && n.text === 'undefined');

function sensitiveNames(node: ts.Node, out: string[]): void {
  if (ts.isBinaryExpression(node) && PRESENCE.has(node.operatorToken.kind) && (nullish(node.left) || nullish(node.right))) return;
  if (ts.isTypeOfExpression(node)) return;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) return;
  if (ts.isIdentifier(node) && SENSITIVE.test(node.text)) out.push(node.text);
  if (ts.isPropertyAccessExpression(node) && SENSITIVE.test(node.name.text)) out.push(node.name.text);
  ts.forEachChild(node, (child) => sensitiveNames(child, out));
}

function offencesIn(source: string, label: string): string[] {
  const sf = parseSource(source, label);
  const found: string[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
      && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'console'
      && CONSOLE.has(n.expression.name.text)) {
      const names: string[] = [];
      for (const arg of n.arguments) sensitiveNames(arg, names);
      if (names.length) found.push(`${label}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} (${[...new Set(names)].join(', ')})`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}

describe('shadow · RA-45 · no log line carries a vital, a credential or an identifier', () => {
  it('planted: a value is flagged, a presence check is not', () => {
    expect(offencesIn("console.log('x', heartRate);", 'planted.ts')).toHaveLength(1);
    expect(offencesIn("console.warn('x', user.email);", 'planted.ts')).toHaveLength(1);
    expect(offencesIn("console.log('x', heartRate != null, typeof token, !uid);", 'planted.ts')).toEqual([]);
  });

  it('every console call in src (tests and the harness excluded) passes none of them', () => {
    const files = walkSources(SRC_ROOT).filter((f) => !isTestFile(f) && !f.split(path.sep).includes('testing'));
    expect(files.length).toBeGreaterThan(100);
    const rel = (f: string) => path.relative(SRC_ROOT, f).split(path.sep).join('/');
    expect(files.flatMap((f) => offencesIn(readSource(f), rel(f)))).toEqual([]);
  });
});

=== shadow.regulatedSlots.test.ts ===
// RA-121 · QA-177 (proposed), owner rulings 10 and 14: no route enters production navigation while a regulated slot it
// renders shows anything but the final approved text. Green while no v2 page is in the route table; it is the gate the
// cutover meets. Only the import bindings may adapt (the copy port's status and the route table's copy keys).
export {};

import { ROUTE_TABLE } from '../app/routeTable';
import { REGULATED_KEYS, copyStatus } from '../app/copy/regulated';

describe('shadow · RA-121 · regulated slots gate navigation', () => {
  it('the regulated set is not empty and names the B1 slots', () => {
    expect(REGULATED_KEYS.length).toBeGreaterThan(0);
    expect(REGULATED_KEYS).toEqual(expect.arrayContaining(['legal.aiDisclosure.short']));
  });

  it('every regulated key a production route renders is approved', () => {
    const offending = ROUTE_TABLE.flatMap((r: { name: string; copyKeys: readonly string[] }) =>
      r.copyKeys.filter((k) => REGULATED_KEYS.includes(k) && copyStatus(k) !== 'approved').map((k) => `${r.name}: ${k}`));
    expect(offending).toEqual([]);
  });
});

=== shadow.noAvatarUrl.test.ts ===
// RA-125: no v2 shell or page reads the provider picture (#310; the stored value is still returned by
// backend/app/controllers/authController.js:38). It fails while src/app or src/pages is missing, so it cannot pass empty.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, readSource } from '../testing/guards/sourceFiles';

describe('shadow · RA-125 · no remote picture in v2', () => {
  it('no file under src/app or src/pages names avatarUrl', () => {
    const roots = ['app', 'pages'].map((d) => path.join(SRC_ROOT, d));
    for (const r of roots) expect(fs.existsSync(r)).toBe(true);
    const files = roots.flatMap((r) => walkSources(r)).filter((f) => !isTestFile(f));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => /\bavatarUrl\b/.test(readSource(f)))).toEqual([]);
  });
});

STABILITY: Read at Y, not run. #309 holds: the tri-state refresh, the bounded refresh, the epoch-guarded bootstrap, the Keychain issue-order chain and socket recovery as single-flight, each pinned by its own suite. Nothing in B1 is pinned yet. Accepted: none.
