G4 co-sign, architect, round 3 (PK, delta only, DEC-194 item 136). Inputs: B2 at `291aaa917a8f4187deb8b0cc4c1c66dff503cb91` (worktree `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2`) and B3 at `54010c1e93ea4e708765d84e9ce55c53c0524e25` (worktree `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3`).

**Summary: every page signs.** All of my round-2 REVISE findings are closed in the specs: AG4-B2-01 on P2, AG4-B3-01 and -02 on P5, AG4-B3-10 and -11 on P6. Two SIGNs depend on DEC-202:
- **P2** needs errata AG4R3-B2-01, which follows from F-R3-1 A.
- **P4** needs errata AG4R3-B2-03, which follows from FK-B2-2 A and item 137.

Each fix follows directly from a fork already ruled, with no design choice left, the same way DEC-201 adopted my round-2 errata. If DEC-202 does not record them, those two lines read REVISE.

What I could not check: I have no shell, so I did not confirm that each worktree's HEAD equals the SHA given; I read the files on disk. I read DEC-194, DEC-201 and TASKS in `C:/Users/danie/Videos/Kokonada/.claude/worktrees/b2b3-dec-records`, which is outside the two input worktrees, only to confirm N1, item 137 and the OPS-587 row.

TASKS IDs: rows marked "new" take the next free ID when the scribe commits. The header on b2b3-dec-records shows `OPS-609`, `ARCH-040`, `BE-301`, `MB-220` and `UI-324` as next free.

=== BEGIN B2/P2 G4 cosign architect r3 ===
Input SHA `291aaa917a8f4187deb8b0cc4c1c66dff503cb91`. Files read: `docs/design-v2/pages/B2/P2/spec.md`, `charter.md`, `verdicts/0009`, `0013`, `0014`.

Round-2 finding closed:
- **AG4-B2-01 is closed.** Spec §3's list row and capture P2-05 now carry the auto-open: once per app session, under a screen reader, focus back on PlateEntry after Close. This matches charter §3, as edited by my r3 edit 19, and QA-127.
- E-P2-1 to E-P2-4, R-P2-5 and R-P2-6 are all applied in the spec, and so are the build notes: the bounded owed send, the commit haptic, the strip height and `openStoreListing()`.

**AG4R3-B2-01 · S2 · F-R3-1 A with CA-B2R3-02. Fixed by DEC-202 errata, so it does not block the line. TASKS: a new UI row for the `well.explainBand` token and the band rule.**

*Is a band computed per font scale feasible inside the plate law?* Yes, and it is required:
- The key's budget (`60/66 · 2/2 · 4/5`) allows 4 to 5 lines at 2.0.
- A band fixed at two lines at font 1.0 would clip the line at 1.3 to 2.0, which breaks "never truncated".
- So A without CA-B2R3-02 is not buildable.

*The rule to record:*
- **How the band is measured.** band(s, locale, width) = `spacing.3` 8 plus the height of the key's full-budget pseudo-text (EN 60 / HE 66 characters, in the locale's script), laid out at the Well's text width with the platform's real scaled metrics.
  - Never use the 1.0 line height × s: Android 14 and later scale fonts non-linearly.
  - Measure it in `useSessionLayout` before the first paint (a layout effect on the new architecture), so the first frame never jumps.
- **The token.** `well.explainBand` (planned, about 40) is the font-1.0 floor, and the only band value that H_free uses.
- **Every mode.** The band is reserved in every Well mode at the current scale. So P2-32 (the plate centre pixel-equal across modes) holds at each scale.
- **What happens to D.** D = clamp(min(W − 32, H_free(1.0 band) − R), 264, 340). D stays once per window and locale, and font scale never changes it. At s > 1.0, the band's growth comes out of the scroll viewport, never out of D or the plate's place in the block.
  - Compared with A: 360×800 EN goes from [≈294] to the 264 floor and scrolls. HE is already 264. 412×915 EN keeps [340] only if its headroom is at least the band (G11e measures). 320×640 does not change.
  - CA-B2R3-02 costs D nothing beyond A.

*Spec text to change in DEC-202:*
- §2's Well row: add `+ well.explainBand(s)`.
- H_free: "with the strip slot, the pinned Well and the font-1.0 explain band counted".
- The D prediction table.
- §2's heart-mode row: replace "geometry: fork F-R3-1" with the rule above.
- P2-14 already captures 1.0, 1.3, 1.5 and 2.0 at 320 dp. It adds the measured band in dp at each scale.

**AG4R3-B2-02 · S2 · does not block (CA-B2R3-02 makes an older risk worse). TASKS: a new UI row, measured at G11e before G12.**
- Four things stay pinned at every font scale: the AI header (EN 4 / HE 5 lines at 1.0), the Well (now with band(s)), the strip slot ([≈160] at 2.0) and the nav.
- At 2.0, HE, on 320×640, the scroll viewport may come close to zero. No spec line bounds this. These are predictions, not measurements.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. A minimum scroll viewport. Below it, at that scale, the AI header scrolls with the block. It is still in the first frame at the scroll top, never truncated, still one node read before the plate** | The plate stays reachable at every scale | `useSessionLayout.ts`, the zone table, P2-14 and P2-32 at 2.0 | low | high | Designer and compliance must confirm that QA-126 needs "in the first frame", not "pinned" |
| B. In heart mode only (taps 0, no CTA), the Well unpins at s ≥ 1.5 | Keeps the header pinned | the Well's crossfade-in-place rule | medium | high | A mode change moves the layout, which breaks P2-32 |
| C. Accept it, and G11e measures | none | none | the open risk | high | An unusable viewport at 2.0 |

I recommend A. The geometry is the designer's call; he should rule it before G7.

**AG4R3-B2-06 · S3 · N2, a cross-package port contract · binding reading, does not block. TASKS: a new ARCH row.**
- B2's charter C-P2-3 says `HealthStatePort.sendOwedWithdrawal()`. B3 says `ConsentPort.settleOwed()`.

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. `ConsentPort.settleOwed()` is the only operation. HealthStatePort exposes `owedWithdrawal` as a read only. The composition root hands `settleOwed` to the sessionAdapter. There is one single-flight per uid, shared by P2's commit, the launch and foreground retry, P5's `checking` and P9** | One owner for consent writes; HealthStatePort stays a read model (SRP) | P2 charter C-P2-3 (an erratum), `sessionAdapter`, the composition root. B3's port does not change | none | high | none known |
| B. HealthStatePort keeps `sendOwedWithdrawal()` and delegates to `settleOwed` | Both names survive | the same, plus a delegating method | low | high | A second port surface for one write |
| C. Two implementations | none | — | high | — | Two single-flights send two compensating calls and keep two backoff states |

I recommend A. The P2 spec names no method, so it does not change.

**AG4R3-B2-07 · S3 · N1, a record defect · does not block. TASKS: the scribe's DEC-202 item, or a new OPS row.**
- `DEC-201.md:25` adopts RA-110 "as written". `DEC-201.md:18` overrules it.
- The spec and the charter both follow `:18`. DEC-202 strikes RA-110 from the errata row.

**AG4R3-B2-08 · S3 · FK-B2-1 A · there is no spec delta, does not block. TASKS: the lane row L1, owed since round 2.**
- L1's interim demand in `prodBootstrap.ts` (J5) is the stored v1 Live preference ∧ AppState `active`. C-P2-3 replaces it with the effective mode.
- L1's pin: Live off under the interim gives 0 `/watch/hr` requests.
- The lane's armed gate still covers grant and owed. The spec's P2-45 runs on the fake lane, so it does not depend on this.

**Also: CA-B2-16 has no TASKS row** (the designer's note). The scribe files a UI row: `session.heart.explain` wording, owner, M4, item 134.

Line: SIGN, carrying AG4R3-B2-01, which binds through DEC-202.
=== END ===

=== BEGIN B2/P3 G4 cosign architect r3 ===
Input SHA `291aaa917a8f4187deb8b0cc4c1c66dff503cb91`.
- R-P3-1 is applied (`showsNowPlaying: true`, pinned by the composition-root test), and so is R-P3-2 (`playbackEvents.ts` struck; `shadow.b2Closures` bans `playback_event` and `track_skipped`).
- E-P3-4 is applied (`toggle` stays lab-only until C-P3-5's SDK proves the field), and so are both build notes: SourceTag `provider: 'none'` and `openStoreListing()` through the adapter.
- CA-B2-17 to -19 and RA-118 fit charter C-P3-1, C-P3-2 and C-P3-5 as edited in r3.
- E-P3-3 (`moreLikeThis` through SessionPort's commit path) is charter-only, as I ruled in round 2.

No findings.

Line: SIGN.
=== END ===

=== BEGIN B2/P4 G4 cosign architect r3 ===
Input SHA `291aaa917a8f4187deb8b0cc4c1c66dff503cb91`.
- E-P4-1 and E-P4-2 are applied (estimate-shaped ≡ `aims.confidenceWord !== null`; no DTO field, so no T4), and so is the `openHcPermissions()` build note.
- RA-121 (a payload buffered before C-P4-1 reads as partial) is feasible on the receiptModel's omit-per-block rule.

**AG4R3-B2-03 · S2 · FK-B2-2 A with item 137 and CA-B2R3-01. Fixed by DEC-202 errata, so it does not block the line. TASKS: amend `OPS-587`.**

The spec contradicts the ruled fork in two places:
- **`P4/spec.md:107`** reads "through the adapter's owner-only fact, the charter's mechanism".
  - A has no owner-only fact. The codes reach only the owner's sets by construction, because only he has a Spotify link (item 34).
  - A builder who follows `:107` would add a DTO field or an env allow-list. That is option B or C, and it fires T4 or T8.
  - Erratum: "by construction under item 34 (FK-B2-2 A); a receiptModel test pins that a no-provider set carries neither code."
- **`P4/spec.md:119`** reads "removed, unless Spotify's written permission is held".
  - Item 137 has struck that branch: the owner ruled the taste model off now (`DEC-194.md:36`, `:336`).
  - Erratum: "Both keys show to the owner only until `OPS-587`'s code PR turns the Spotify taste model off (item 137). From that PR on, the server emits neither the `favorites` basis nor the `familiar` kind, and both keys leave the catalog."

My own charter text is re-anchored the same way:
- `P4/charter.md:53`'s "until then" becomes "until OPS-587's PR (item 137)".
- FK-B2-2 A's "revisit at OPS-587 before Spotify reaches anyone else" becomes "ends at OPS-587's PR".

Pins:
- the receiptModel no-provider test (A);
- in OPS-587's PR, an assertion in `playlistReady.contract.test.js` that neither code is emitted once the model is off.

Not verified: whether `kind.familiar` comes from the Spotify taste model or from the person's own play history. G9 reads it. If it comes from history, item 137 does not remove it, but item 125's owner-only rule still holds by construction.

Line: SIGN, carrying AG4R3-B2-03, which binds through DEC-202.
=== END ===

=== BEGIN B2/P7 G4 cosign architect r3 ===
Input SHA `291aaa917a8f4187deb8b0cc4c1c66dff503cb91`.
- CA-B2-21's single listing beside the heading and RA-114's server-error row are applied, and so is the `body.access.partial` build note (the lane's last granted set; `bodyAdapter.ts` never reads grants itself).
- Both fit charter edits 3, 6, 7 and 8.

**AG4R3-B2-04 · S3 · FK-B2-3 A with CA-B2R3-04 · does not block. TASKS: a new BE row.**
- **What I verified at this worktree:** no Garmin file under `backend/app` reads or stores a device or model field (`services/wearable/garmin.js`, `garminIngest.js`, `garminUserLookup.js`; no `deviceName`, `deviceModel` or `productName` anywhere under `backend/app`).
- So A, which reads only what is already stored, always returns null and the listing reads "Garmin". That is compliant while nothing reaches the server.
- CA-B2R3-04's "A must keep it" means persisting a field the server drops today. That is option B: a new stored field (J4, T4, owner (c)), not A.
- So A stands for C-P7-1. G9 reads real Garmin push payloads from the lab account for a model field. If one is present, a separate owner-(c) PR adds it (B).
- Garmin stays hidden in app builds until then. The existing cutover condition covers this. The spec does not change.

**AG4R3-B2-05 · S3 · RA-114's Retry-After · does not block. TASKS: a new MB row.**
- Parse both forms, delta-seconds and HTTP-date. An invalid value is ignored, meaning an immediate retry action.
- Clamp the value to one bound constant, so a hostile or huge value can never hide retry indefinitely.
- The value is not persisted across process death.
- The store-table pin adds "Retry-After huge" and "Retry-After invalid".

Line: SIGN.
=== END ===

G4 cosign architect B2 r3: SIGN @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

=== BEGIN B3/P5 G4 cosign architect r3 ===
Input SHA `54010c1e93ea4e708765d84e9ce55c53c0524e25`. Files read: `docs/design-v2/pages/B3/P5/spec.md`, `verdicts/0011`, `0013`, `0014`.

Round-2 findings closed:
- **AG4-B3-01** (Decline + Try again with equal geometry, 0 grant POSTs, the `textRevision` tuple, no notice key in the hash), at spec :198 and edits 11, 12, 14, 16, 20 and 29.
- **AG4-B3-02** (the erase line follows `consent_stale`; the declared intent is the framing on screen), at spec :198 and edits 17, 22 and 29.
- **AG4-B3-03** to **-08**:
  - item 127's renew line;
  - the four confirmations and `grantedAt` struck, at spec :99, :100 and :125;
  - the synchronous presence gate, at :101;
  - the shell port;
  - the union of the two hash-scope lists;
  - the run from the held branch's head.
- **AG4-B3-09:** the spec keeps `consent.notice.unavailable`, and OPS-592 is the owner's.

**AG4R3-B3-01 · S3 · binding reading plus an erratum to my own charter (r3 edit 21) · does not block. TASKS: a new MB row.**
- Spec :109, :193 and :313 say that `superseded` in `checking` reads `ready` and settles `proceed`, unconditionally.
- If the other device's grant was recorded at an older consent version, the fresh GET reads stale.
- Reading: after `superseded`, the fresh GET decides. `ready` gives `proceed`; stale gives `consent_stale`.
- The fake (P5-15) and P9-24 each add a stale case.

**AG4R3-B3-02 · S3 · binding reading · does not block. TASKS: a new MB row (a consentModel table row).**
- When `declining` gets `superseded`, P5 returns `declined` to the route (this screen's answer) and clears the flag.
- The next fresh GET reads granted, the lane arms on that grant, and P9 reads On (P9-24).
- This is item 126 as the owner ruled it: a Decline pressed after the other device's grant does not withdraw that grant. I record it so it is not built by accident; I do not re-rule it.

**AG4R3-B3-03 · S2 · build notes for C-P5-6 under FK-B3-1 A and FK-B3-2 B · do not block P5's line, because the spec stays neutral on the mechanism. TASKS: amend the RR317-9 row at `TASKS.md:3954` (b2b3-dec-records), and add a new BE row.**

*The lock:*
- The grant POST and the compensating call both take the per-user lock.
- The tombstone check on the grant and the tombstone write on the compensation both sit inside it. Without that, a late grant can pass the check before the tombstone lands.
- The critical section has a server-side bound (`maxTimeMS`) well under the lock TTL, and the lease is re-checked before each write.
- If the lock is unavailable or the store is down, the answer is 503, fail-closed:
  - on a grant POST, it takes the existing path: the submitting bound, a re-read, then `submit_error`;
  - on a compensating call, it is "not confirmed", so the flag is kept (`decline_error`, `check_error`, or P2's failure line).
- The lock key joins `userRedisPurge.js` (J5).
- G9 reads the cache's eviction policy. Under a `volatile-*` policy, TTL keys are the first to be evicted, so the lock could vanish under memory pressure. `noeviction` is safe; anything else is a recorded residual.

*The tombstone collection (FK-B3-2 B):*
- It fires T8 (a new collection, architect), T4 (owner (c)), T5 for its TTL index (owner (b)) and T6 for the deletion cascade (owner (b)).
- Whether the user data export includes it is the regulatory-researcher's question at the code PR.

Line: SIGN.
=== END ===

=== BEGIN B3/P6 G4 cosign architect r3 ===
Input SHA `54010c1e93ea4e708765d84e9ce55c53c0524e25`.

Round-2 findings closed:
- **AG4-B3-10:** the strap's states come from on-phone readings; "refused" shows only after a push was attempted; `health.off` can also come from ConsentPort's read. See spec :109-110 and edits 7, 8, 9, 22 and 23.
- **AG4-B3-11:** the split between reading and sending, the lazy `whr_` mint, and nothing sent at pairing. See edits 1 and 5.
- **AG4-B3-12** to **-15**:
  - P6-H A: the link stops on background, reconnects by address, no foreground service;
  - `garmin:{linked}` only;
  - item 124's copy intents, worded by the owner at M4;
  - revoked derived from `koko.liveHr.<uid>.link`.
- **AG4-B3-16:** answered by item 130 (edit 1).

FK-B2-1 A keeps P6's promise from L1 on: the interim demand includes the foreground, so nothing is sent from the background.

Carried from round 2, not new: reconnecting by address after a return from the background on API 34 and 36 needs X-3 evidence.

No new findings.

Line: SIGN.
=== END ===

=== BEGIN B3/P8 G4 cosign architect r3 ===
Input SHA `54010c1e93ea4e708765d84e9ce55c53c0524e25`. The one delta, VoiceText and P1's banner signal in the SHARED BASE, is AG4-B3-17 as written. No findings.

Line: SIGN.
=== END ===

=== BEGIN B3/P9 G4 cosign architect r3 ===
Input SHA `54010c1e93ea4e708765d84e9ce55c53c0524e25`.
- The deltas match AG4-B3-13 A, -18 and -19: Connections from `garmin:{linked}` and the local strap key; the `superseded` row; `ports/integrations.ts`, `integrationsAdapter.ts` and `Skeleton` in the SHARED BASE.
- The owner's M4 slots (OPS-590, OPS-593, OPS-598, OPS-599) do not affect feasibility.
- P9-24 picks up AG4R3-B3-01's stale case: a re-read that shows stale reads `.stale`, not On. That is covered by the same row.

Line: SIGN.
=== END ===

=== BEGIN B3/P14 G4 cosign architect r3 ===
Input SHA `54010c1e93ea4e708765d84e9ce55c53c0524e25`.
- The deltas match AG4-B3-20 and -21: `notices.generated.ts` stays in the PAGE SLICE, RA-143 is withdrawn, and `Sheet` is in the SHARED BASE.
- CA-B3W2-04's Garmin-tile condition is consistent with P6.

No findings.

Line: SIGN.
=== END ===

G4 cosign architect B3 r3: SIGN @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

The answers you asked for directly:
- **F-R3-1 and CA-B2R3-02:** a band computed per font scale is feasible inside P2's plate law. A needs it, or the line clips at 1.3 to 2.0. It costs D nothing beyond A (360×800 EN goes from about 294 to the 264 floor), because D reads only the font-1.0 band. The rest of the band at larger scales comes out of the scroll viewport. Ruling it surfaces the pinned-stack overflow at 2.0 (AG4R3-B2-02, a fork for the designer).
- **FK-B2-2 and CA-B2R3-01:** agreed. The written-permission branch is struck, the line is re-anchored to item 137 and OPS-587's PR, and spec :107's "owner-only fact" goes (AG4R3-B2-03).
- **FK-B2-3 and CA-B2R3-04:** A can keep only what the server already stores, and at this head it stores no Garmin device model. Keeping a model that arrives in a payload is option B, an owner-(c) PR (AG4R3-B2-04).
- **FK-B3-1 A and FK-B3-2 B:** feasible with the lock and tombstone rules in AG4R3-B3-03.
- **N1** is AG4R3-B2-07, and **N2** is AG4R3-B2-06 (recommend `ConsentPort.settleOwed()` as the only operation).
