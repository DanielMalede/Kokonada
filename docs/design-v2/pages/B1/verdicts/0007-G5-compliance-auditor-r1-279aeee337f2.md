B1 PK round 1, wave 2 — G5 compliance pre-clearance of each spec.md @ 279aeee337f27ec994c0ab27ada417a7148289bc

Read at D: `docs/design-v2/pages/B1/<P1|P12|P11|P10>/{charter,brief,spec}.md`. Sources re-fetched on 2026-11-26:
- Spotify Developer Policy, effective 15 May 2025: II.1, II.4.2, II.5, III.8, VI.2.
- Spotify Developer Terms v10, V.12.
- Sign in with Google branding guidelines.
- Android legacy GSI migration guide.
- Android 16 behaviour changes.
- Android splash screen guide.
- Play Deceptive Behavior.
- Google API Services User Data Policy.

The Play Health Content and 16 KB quotes are from my G1 fetch earlier the same day and were not re-fetched. Whether my G1 BLOCK lifts depends on whether each spec absorbed its G1 NEEDS CHANGE items. It lifts on P12 only.

## P1 · Shell and system states

**P1-C1 · CMP-010, fork P1-L · P0 · NEEDS CHANGE (becomes a HALT if option A is ruled)**
- Rule: Policy II.5, "there shall be no playback of Spotify Content without showing relevant cover art and metadata in your SDA".
- Problem: the spec builds option A, which the charter rejected.
  - Spec §2 strip slot: "Shows on every main tab".
  - §3 has only strip.present and strip.absent; P1-21 is tab-only.
  - Charter §14 P1-L recommends B. Charter §5 adds the strip to the pushed and modal `screenLayout`s. Charter §12 requires "the strip on a tab and on a pushed screen".
- Fix:
  - The strip shows on every main-group screen (tabs, pushed and modal) unless the route sets `showsNowPlaying`.
  - Add the states strip.pushed and strip.modal, and a capture of each (for example P1-21b).
  - Name the composition-root test that every main-group route without `showsNowPlaying` mounts the strip while a track is loaded.
- If the orchestrator rules A, this is a HALT (ban risk) until B or C is chosen.
- No exposure today: Spotify is dormant (item 34), and the lab shows only the ReservedSlot.

**P1-C2 · CMP-098 (M9), fork P1-N · P1 · NEEDS CHANGE**
- Problem: the spec keeps `shell.offline.title` "You're offline." and `.still` "Still offline.", and splits states on "the network offline" (§1 session table, §3 offline and offline.coldStart, P1-05, P1-08).
- The charter's ruling goes the other way:
  - §14 P1-N recommends A.
  - §8 lists the "You're offline" title as Removed.
  - B (NetInfo) is rejected, and no field in charter §3 can know the device's network state.
  - The cause enum (transport, refused, unavailable) does not tell you whether the device has a network.
- So the spec chose option C, the one the charter shows to be false (RA-18).
- Fix:
  - One cause-neutral down copy (`shell.unreachable.*`, with `shell.offline.body` and `.retry`) for every cause, and the cause drives only the retry.
  - Rename the offline states and captures to down.*.
  - If B is ruled instead, the spec must name the network-fact source (J7).
- I raise this from the P2 I gave at G1. That P2 assumed A or B; the spec chose the false option.

**P1-C3 · CMP-141 / Play Deceptive Behavior · P1 · NEEDS CHANGE (common rule; also binds P10, P11 and P12)**
- Rule: "don't include any hidden, dormant, or undocumented features within your app".
- Problem: the OPS-506 proof is missing from charter §0.2 and from every spec. That proof: before the cutover, no release bundle built from `mobile/KokonadaHealth/index.js` contains any `mobile/KokonadaHealth/src/pages/**` module, proven on a planted import.
- Fix: add it to §0.2's static tests.
- The lab path (X1-B) and the "no `lab/` under `src/pages`" test are absorbed.

**P1-C4 · CMP-008, Policy II.4.2 · P2 · NEEDS CHANGE**
- Rule: "Metadata, cover art and Audio Preview Clips must be accompanied by a link back to the applicable album".
- Problem: spec §2 fixes the strip's tap as "pushes P3". A tap that only pushes P3 is not a link back.
- Fix: P1 defines only the slot. The tap and the link-back belong to B2 G8-6.

**P1-C5 · Age-route wording, my G1 N5 and regulatory P1-N2 · P2 · open question for the owner**
- Problem: the reason notices drawn on the age route say "account".
  - The HE `shell.notice.sessionEnded` is "החיבור לחשבון הסתיים".
  - The `accountDeleted` proposal is "Your account was deleted."
  - Charter §10 forbids "account" on the age route.
- Fix:
  - Regulatory re-words the HE line without "חשבון" (the EN line has none).
  - The owner rules whether the deletion notice is exempt, since it reports a past fact. This touches the age-step rulings, so it is owner (c).

**P1-C6 · Gate hygiene, forks P1-I and P1-K · P1 · NEEDS CHANGE (the architect's finding first)**
- Problem: the specs disagree with both charters on who owns the age screen.
  - Both charters (P1 §14 P1-I B; P11 §1) put the age screens in `src/pages/P1/age/`, with the age screen drawing its own notice (P1-K B).
  - The P11 spec (§Scope) says the charter puts them in P11's slice, and P1 spec §1 has BootFrame draw the notice.
- Compliance consequence: the age-route items (my P1 G1 items M4 and M11–M14, CMP-026, CMP-081) must be cleared in the pack that owns the slice. Otherwise one page's change makes the other's G5 stale.
- Fix: move P11 spec §A into P1's spec, or record a contrary P1-I ruling.

**COMPLIANT on P1**
- Edge-to-edge: P1-01 ⊕ includes @36 (Android 16: "your app can't opt-out of going edge-to-edge").
- Back: P1-26 has the API 36 logs. The plan is absorbed; the behaviour stays UNVERIFIED until the logs exist. Source: "onBackPressed is not called and KeyEvent.KEYCODE_BACK is not dispatched anymore".
- Large screen: P1-14.
- No permissions, and no POST_NOTIFICATIONS.
- The avatar is never a photo.
- The lab strip is a ReservedSlot with no marks.
- `shell.link.notConnected` and the unreachable copy blame no provider and imply no tie to one (Policy II.1).
- `docs/SCREENS.md:44` ("the music never stops") is not carried into any copy.
- `accountDeleted` shows only after a 2xx.
- Garmin notice: N/A.

## P11 · Sign-in (and the age screens, as written in this pack)

**P11-C1 · CMP-099 · COMPLIANT**
- The button is image-only, 180×40 per `mobile/KokonadaHealth/assets/brand/google/README.md:13`, never tinted, padded or mirrored.
- Busy leaves the image unchanged, with "Signing in…" as text.
- FY-1/P11-H option A (the button appears only after the tick) is allowed. The live guidelines say nothing on states; the page shows only "The default state of the buttons".
- The aspect-ratio and "G" rules are respected: "you must preserve the aspect ratio…"; "you can't change the size or color of the Google "G" logo".

**P11-C2 · CMP-099 · P2 · NEEDS CHANGE**
- Problem: the Well crossfade (§M) puts the image below opacity 1 while it changes.
- Fix: state that every settled frame is at opacity 1 and native scale, with no resting dimmed state, and extend P11-14's pixel-equality to the settled P11-01b frame.

**P11-C3 · CMP-026 and CMP-081, my P11 G1 M5 · P1 · NEEDS CHANGE (the HALTs stay listed)**
- Problem: the DEC-186 address change is not absorbed.
- Fix: charter §6 Bound and spec §C record these points:
  - The held branch changes `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6` together, under J18 and (c).
  - `legalLinks.test.ts` pins the two spellings equal.
  - The same address goes in the Play Console field and on the OAuth consent screen.

**P11-C4 · M8, Credential Manager · P1 · NEEDS CHANGE (not a ban or rejection risk today)**
- Source, live: "Google Sign-In for Android (as part of com.google.android.gms:play-services-auth) is deprecated and will be removed from the Google Play services Auth SDK in a future release."
- Problem: not absorbed in the charter or the spec.
- Fix:
  - a TASKS row and a decision before the cutover;
  - an explicit play-services-auth version pin;
  - the G11P release sign-in, which the spec already lists.

**P11-C5 · CMP-122, my P11 G1 M12 · P1 · NEEDS CHANGE**
- Problem: the voice-face guard is missing.
- Fix: add to spec §Q jest a catalog guard on the voice-role keys (`signIn.tagline`, EN and HE) against Bellefair's cmap: no U+05F4. A planted ״ must fail it.

**P11-C6 · CMP-110, my P11 G1 M14 · P1 · NEEDS CHANGE**
- Problem: no API 36 capture covers sign-in or the age step. P11-01 has @28 only, and P11-A3 (IME) has @30 only.
- Fix: add ⊕ (@36, with 3-button and gesture nav) to P11-A0, P11-A3 with the IME open, P11-01 and P11-01b.

**P11-C7 · Data minimisation, my P1 G1 M13 · P1 · NEEDS CHANGE**
- Rule: User Data Policy, "Don't request access to information that you don't need."
- Problem: §A.4 says only "openURL only".
- Fix: state that the contact is the bare constant, with no query, subject or body, and nothing entered or identifying appended. The privacy URL is never pre-filled. Add a jest pin on the exact string passed to `openURL`.

**P11-C8 · Least privilege, my P11 G1 M7 · P2 · NEEDS CHANGE**
- Rule: "Only request access to the permissions necessary to implement your application's features or services."
- Fix: pin that `GoogleSignin.configure` carries only `webClientId`, with no `scopes`, `offlineAccess` or `forceCodeForRefreshToken`.

**P11-C9 · CMP-098 and CMP-089 · P2 · NEEDS CHANGE (architect and regulatory)**
- Problem: spec §A ("a pass: one AgePort write"; "AgePort keeps … on the device") contradicts charter P1 §4 invariant 10 and O-2 (`AGE_ATTESTATION_RECORDING` off).
- My M14 holds either way, because the month and year never leave the device.
- Fix: align the spec to the charter. `age.notice` must describe what the build actually does with recording off and on.

**COMPLIANT on P11**
- First layer: the picture is no longer named (M6); the wording is regulatory's.
- The Apple slot has 0 nodes on Android.
- No email surface.
- The terms link and label are reserved slots.
- There is no AI line on the age step.
- "Google Play services" and "Sign in with Google" stay Latin and bidi-isolated.
- Garmin notice: N/A.

## P12 · Splash, mark and icon: COMPLIANT

All my G1 items (M1–M8) are absorbed:
- **M1 (CMP-116), live source.** "The app icon must be a vector drawable." The icon without a background "must be 288×288 dp and fit within a circle 192 dp in diameter". The window background is "a single window background color with no transparency". The guide recommends against a branding image.
  - The spec has a 288 viewport with the 128 lens, the bead inside it, the PNGs retired and no background.
- **M3.** The lens is 60 dp, inside the 66 dp safe zone.
- **M4.** The monochrome rings are replaced by the lens silhouette. Only token colours are used. No "Spot" (Policy VI.2, "should not begin with "Spot"").
- **M5.** P12-08 is the badge check.
- **M7.** Resources are hand-authored.
- **M8.** P12-09 covers zipalign, the ELF alignment and a 16 KB AVD.
- **N1.** It is carried in §12.

Still open, not blocking: CMP-120 stays listed until DEC-101's two pieces of evidence exist; CMP-137 is open (owner); P12-D′ returns to G5.

## P10 · Onboarding

**P10-C1 · CMP-134, CMP-109, my P10 G1 M3 · P2 · NEEDS CHANGE**
- Problem: spec §1.2 and §6 read as a binding to `legal.aiDisclosure.short` "on Y `legalCopy.ts:15`". Charter P10-E A makes it a heldCopy slot and removes `legalCopy.ts`.
- Fix: call it an R heldCopy ReservedSlot that never collapses, with no import of `legalCopy.ts`, under O1.

**P10-C2 · CMP-098, ruling 58, my P10 G1 M7 · P2 · NEEDS CHANGE**
- Absorbed: the pills are inert, with no role, label or action.
- Fix, add:
  - the "RESERVED · not final" marker, as the reservedPlace kind;
  - not focusable;
  - renders nothing in app builds (the charter already says so).

**P10-C3 · CMP-122, my P10 G1 M8 · P1 · NEEDS CHANGE**
- Problem: the voice guard is missing for the step lines (`voice.m`) and the rim words.
- Fix: the same guard and planted ״ as P11-C5.

**P10-C4 · CMP-110, my P10 G1 M9 · P1 · NEEDS CHANGE**
- Problem: P10-D is ★ with no @36.
- Fix: add the AI line and Skip at font 2.0 on API 36 (P10-D or P10-D2 `-D2@36`).

**P10-C5 · CMP-141 · P1**
- As P1-C3.

**COMPLIANT on P10**
- M1: the charter's AST guard has its planted file.
- M2: step 3 is an R slot, truth-gated at M4.
- M4 and M5: no real content and no sound; haptics only.
- M6: style.

CMP-086 stays listed. Garmin notice: N/A.

**No new HALT on any page.** One HALT is conditional: P1-L option A.

## Fork positions

**P1**

| Fork | Position | Reason | Kind |
|---|---|---|---|
| P1-A | B′ | no compliance impact | non-legal |
| P1-B | B′ | the Google sign-out at a session end matches least privilege | non-legal |
| P1-C | A | the API 36 back logs are mandatory | non-legal |
| P1-D | B | — | non-legal |
| P1-E | C | the payload is dropped | non-legal |
| P1-F | B′ | the allow-list plus the T2 drop | non-legal |
| P1-G | defer | — | non-legal |
| P1-H | as charter | — | non-legal |
| P1-I | B | one pack clears the age surface once (P1-C6) | non-legal |
| P1-J | A | nothing on disk before an account exists; for regulatory to confirm | privacy, owner |
| P1-K | B | — | non-legal, but P1-C5 rides on it and goes to the owner |
| P1-L | B | CMP-010 holds everywhere; A is a HALT | non-legal, compliance-critical |
| P1-M | accept | — | non-legal |
| P1-N | A | the only always-true copy (CMP-098) | non-legal |

P1 owner questions:
- O-1: no compliance position (privacy, owner).
- O-2: keep recording off until M4 (privacy, owner; flipping it is T12).

**Common forks**
- X1-B: support it, with OPS-506 added (non-legal).
- The CTA wiring: no compliance position.

**P11**

| Fork | Position | Reason | Kind |
|---|---|---|---|
| P11-A | the English image | localisation is "permitted and encouraged", not required | non-legal |
| P11-B | as built | — | non-legal |
| P11-C | as built | — | non-legal |
| P11-E | A | atomic recording; T4 | privacy, owner (c) |
| P11-G | A | — | non-legal |
| P11-H / FY-1 | A | branding-compliant (P11-C1) | placement: orchestrator; the gating ruling: owner |
| FY-2 | support | — | non-legal |
| FY-3 | support | — | non-legal |
| FY-4 | support | — | non-legal |
| FY-5 (= P11-E) | — | — | owner (c) |
| FY-6 | support | — | non-legal |

O-6, the terms version stays null until the owner approves the text: support. Privacy, owner (c).

**P12**
- P12-A to P12-G as the charter states, and P12-H A (CMP-116). All non-legal.
- P12-F / CMP-137: an owner DEC.

**P10**

| Fork | Position | Kind |
|---|---|---|
| P10-A | A (no new collection) | non-legal |
| P10-B | a reserved place | DEC-066 is the owner's (T9) |
| P10-C | accept | non-legal |
| P10-E | A | the wiring is non-legal; the sentence is owner (c) |

## Verdict lines

G5 P1: NEEDS CHANGE @ 279aeee337f27ec994c0ab27ada417a7148289bc
G5 P12: COMPLIANT @ 279aeee337f27ec994c0ab27ada417a7148289bc
G5 P11: NEEDS CHANGE @ 279aeee337f27ec994c0ab27ada417a7148289bc
G5 P10: NEEDS CHANGE @ 279aeee337f27ec994c0ab27ada417a7148289bc

My G1 BLOCK lifts on P12. It stands on P1, P11 and P10 until the P0 and P1 items above are absorbed. If P1-L is ruled A, P1 becomes a HALT.

VERDICT: BLOCK @ 279aeee337f27ec994c0ab27ada417a7148289bc
