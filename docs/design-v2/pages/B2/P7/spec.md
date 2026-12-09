# P7 · Body (spec.md v2, B2, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: With a current grant only, show a person their own body readings, each plainly with its source and age. Say in one word how Kokonada reads them, never as a diagnosis.

**Base rules**
- B1 §0 applies by reference. Lab scenes live under `src/design/lab/pages/P7/`.
- Capture grammar: P1 §0.
- HALTs: CMP-086, and CMP-008 through the strip (R2, CA-B2-13).
- C-P7-1 (the server gate, drift removed) and RA-51 bind before any non-owner build.
- (R2, rulings 109 and 116) Watch values are owner-only numbers. The live heart rate on Body comes from the phone and never round-trips through the server. No number on this page is read from a server field for live display.
- (R2, ruling 114) Every grant state in the lab comes from a fake BodyPort. G11P runs on the owner's existing grant only.

## 1. Composition
- A ledger of readings, not a dashboard:
  - labels at the start;
  - values in `ui.title` tabular at the end;
  - source and age in `type.ui.meta` under each row.
- No gauges, fills, rings, charts or value colour.
- The headline "Read as {word}" is the only display line. It is never tinted.

## 2. Layout at 360 dp (P1 TopBar root, on the ground)

**Fixed:** the pinned AI line, the held `legal.aiDisclosure.short` (items 38 and 77), beside the headline's section (P7-M4). (R2, rulings 115 and 120) Its text is locked to the health-consent version, as in P2 §2; P7 never rewords it.

**Scroll:**
1. 24, then the **StateHeadline** (new, legal class):
   - `body.state.readAs` (R) in `ui.display`, start-aligned, wrapping;
   - 8, then `body.headline.meta` "{confidence} · {age}" (ui.body, secondary).
   - It is keyed from `affect` only. The legacy status never shows. Off-list or the `emotional` domain gives `state.fallback`. No affect gives no headline (P7-M3, P7-O2).
2. 32, then the **sections.** Each heading is `ui.label`, secondary, and the MetricRows sit 8 apart.
   - **Heart rate:** Now (BLE, warm store, only while the lane runs a feed and within `LIVE_HR_MAX_AGE`; RA-62), or Latest (Health Connect, never "live"); Resting; Variability (HRV). (R2, ruling 116; RB2-P7-2) Now reads the phone's own feed only, never a server value.
   - **Sleep last night:** Deep, Light, REM, with "Night of {date} · {source}".
   - **Readiness is dropped** (BE-013; compliance).
   - **Garmin is hidden in B2** (compliance X10, P7-E A: there is no Garmin-linked wire fact). A lab-only layout fixture proves the section: the heading with the text attribution "Garmin" beside it, above the fold at 2.0, and "Body Battery™" locked. (R3, CA-B2-21) The PDF is now read. The fixture renders one listing directly beside the section heading and above the fold at 2.0: "Garmin {model}" when the API supplies the model, and "Garmin" otherwise. It is never a separate meta line. That header attribution covers every row of the section, Body Battery™ included. The device model is an additive fact beside `garminLinked` (C-P7-1, T8, architect). No Garmin logo (DEC-194 item 60). (R2, RA-106) In app builds, `bodyBattery` and `dailyReadiness` are dropped at parse whatever the payload holds, until `garminLinked` and ADR-0018 allow them.
3. 24, then `body.manageHc` (CMP-070, through a BodyPort action), only when a Health Connect source exists.
4. 24, then the **Refresh row** (min 48): `body.updated` / `body.lastUpdated` at the start, and the text Button `body.refresh` at the end.
   - While refreshing, the button hides, and after 400 ms ProgressText `body.refreshing` replaces the age. Data stays.
   - The read is bounded (RA-74).
   - Focus refresh is single-flight, at most once per window, on a monotonic clock (RA-82).
5. 40, then the held `legal.medical.disclaimer` and `legal.medical.consult`. With the AI line, each line appears exactly once (the v2 legal-union pin).
6. 24, then P1's notice, the strip and the nav.

**MetricRow:**
- Min 72; one node.
- The value plus its unit (ui.body, secondary, LTR-isolated) sits on one row while it fits, otherwise stacked.
- **Honest-empty:** the value slot shows a sentence. Never a dash, a 0 or a %.
- A value outside its plausible range is absent (RA-83).
- Age = max(0, now − t); an invalid time gives no age.
- Stale past DEC-087 shows `body.lastUpdated`.

**Source line** (P7-M7, RA-76, compliance P7-C option C for the lab and the owner's cutover):
- (R2, CA-B2-10, RA-99) "From {app} via Health Connect" only for an origin this phone read whose package is in the closed client table of known apps (C-P7-3). No PackageManager lookup, no `<queries>`, no `QUERY_ALL_PACKAGES`.
- (R3, CA-B2-21) The closed table includes Garmin Connect, so a Garmin-origin record reads "From Garmin Connect via Health Connect", never abbreviated (BE-245 RA-4).
- Unknown, or a package outside the table, gives "via Health Connect".
- A package id never renders. There is never a "from" clause on BLE rows.

## 3. States

| State | Shown |
|---|---|
| no grant (`consent_required`) | no number and no headline. `body.consent.required.title` (R), a neutral explanation. **No action in B2:** no grant can be recorded before M4, so an action would lead nowhere (P7-M8). The action is a `reservedPlace` (the lab shows an inert outline; app builds render nothing). |
| stale grant | `body.consent.stale.title` (R), same rule |
| owed withdrawal (R2, rulings 112 and 119) | while this account's device flag for an unclear refusal is set: the no-grant state. No Health Connect read starts, no refresh read goes out, and no last-good number shows, even if the server still records a grant. |
| renewal refused after an unclear send (R2, ruling 115) | the no-grant state; last-good data cleared, never shown |
| insufficient access (CMP-071) | the rows read, plus `body.access.partial` (N, G5 condition), from the health lane's last known granted set carried to BodyPort. `bodyAdapter.ts` never calls `getGrantedPermissions` itself (R3, build note). The action → P6 is a reservedPlace until P6 exists. |
| grant, no source (mood-only, an equal path) | EmptyState `body.empty.noSource.*`. The action → `P6.integrations` is a reservedPlace in B2. Never "Open Garmin Connect". |
| HC only; BLE only; full; partial | rows as defined; honest-empty per null field |
| Garmin values arriving unfenced (R2, RA-106) | no Garmin row and no Readiness |
| stale data | ages per row |
| refreshing | as in the Refresh row |
| network error | InlineNotice `body.error.network` with `body.error.retry`; last data kept with its age |
| server error or timeout (R3, RA-114, DEC-201): a 5xx (the server's consent store down included), a non-consent 403 (an HTML, proxy or WAF answer; RA-73), a 429, or a read that ended at DEC-087's `T_timeout` (RA-74) | InlineNotice `body.error.server` with `body.error.retry`; last data kept with its age. Retry honours `Retry-After`: until it passes, the retry action is not shown and focus refresh sends no read; then the action returns in one frame, with no countdown. This is never the consent state: only a `consent_*` 403 clears to the no-grant state. |
| malformed | `body.error.malformed` with retry; last-good data or honest-empty |
| a consent 403 / withdrawal at foreground | numbers and headline clear at once to the no-grant state (RA-73, QA-020) |
| uid change | cleared (RA-51) |
| offline | P1's banner; last data with its age |

## 4. Motion, haptics, RTL, accessibility
- **Motion:** values swap instantly, with no count-up. Notices use P1's pattern. The headline crossfades over respond (150 reduced).
- **Haptics:** none.
- **RTL:** rows mirror; units, numerals, "Health Connect" and "Body Battery™" are isolated.
- **Accessibility:**
  - Order: avatar, AI line, headline (header), meta, then sections with one node per row, the HC link, refresh, legal, notice, strip, nav.
  - The live HR is never a live region.
  - Targets: 48.

## 5. Copy
**N keys:** as v1 (`body.section.heartRate|sleep`, `body.metric.now|latest|resting|hrv|deep|light|rem`, units and their a11y, `body.live`, `body.source.*`, `body.sleep.night`, `body.headline.meta`, `body.empty.*`, `body.updated`, `body.lastUpdated`, `body.refresh`, `body.refreshing`, `body.error.*`, `body.manageHc`), with these changes:
- **Removed:** `body.metric.readiness`; `body.empty.noSource.action` (it becomes a reservedPlace in B2).
- **Added:** `body.access.partial`: "Some readings aren't shared with Kokonada." / "חלק מהמדידות לא משותפות עם Kokonada." (48/48 · 2/3).
- **Added (R3, RA-114):** `body.error.server`: "Your readings didn't load." / "המדידות לא נטענו." (40/40 · 2/3). It names no consent and no cause.
- **Lab-only and locked:** `body.section.garmin`, `body.garmin.bodyBattery`.

**R keys:** `legal.aiDisclosure.short` (R2: locked to the health-consent version), `legal.medical.*`, `body.state.readAs`, `state.word.*` (no `emotional` domain), `state.fallback`, `body.confidence.*`, `body.consent.required.title`, `body.consent.stale.title`. (R2, CA-B2-11) `body.garmin.readiness` is removed: Readiness is dropped (BE-013).

**Never drawn:** drift, confidence or coverage numbers, clinical words, value colour, the state id, SpO₂, respiration or stress, charts, pull-to-refresh, morning buckets, readiness, or any number without a current grant.

## 6. Components
- **F10, planned:** AiDisclosure, MedicalDisclaimer, ReservedSlot (both kinds), Heading, InlineNotice, EmptyState, ProgressText, Button, Link, Icon, Announcer.
- **New (P7's G8):** MetricRow, StateHeadline (no tint prop).
- **Page:** `bodyModel.ts`, `labelKeys.ts` (Map lookups).

## 7. Capture list
- **P7-01** full ★⊕. **P7-02** no grant ★ (no action, an inert outline in the lab). **P7-03** stale grant.
- **P7-04** no source ★. **P7-05** partial ★.
- **P7-06** the Garmin layout fixture (lab only, layout proof) ★, (R3, CA-B2-21) with the listing as "Garmin {model}" and as "Garmin", beside the heading and above the fold at 2.0.
- **P7-07** stale ages ★. **P7-08** refreshing. **P7-09** network error ★. **P7-10** malformed.
- **P7-11** headline fallback. **P7-12** no affect. **P7-13** legal at 2.0 ★. **P7-14** RTL numerals ★.
- **P7-15** 320 dp. **P7-16** ≥ 600 dp.
- **P7-17** live HR filmstrip through expiry.
- **P7-18** the HC origin line with long names at 2.0, and the unknown origin ★, (R2, RA-99) plus a package outside the closed table → "via Health Connect".
- **P7-19** withdrawal while focused. **P7-20** insufficient access.
- **P7-21** zero `/\d+\s?%/` nodes. **P7-22** the legal-union pin output. **P7-23** the implausible-value fixture: honest-empty.
- **P7-24** (R2, rulings 112, 115 and 119) owed withdrawal and a refused renewal after an unclear send: the no-grant state, zero BodyPort reads, no last-good number.
- **P7-25** (R2, RA-106) a payload carrying `bodyBattery` and `dailyReadiness` with `garminLinked` absent: no Garmin row and no Readiness.
- **P7-26** (R3, RA-114) server error and timeout, `-D1` and `-L1`: a 500, an HTML 403, a 429 with `Retry-After` (no retry action until it passes, then one read) and a `T_timeout` read. Each keeps the last data with its age and shows no consent state. Pin: the store table (200, consent_required, consent_stale, a 403 with HTML, a 429 with Retry-After, 500, a network error, a non-JSON body).

**G8:** MetricRow (value, empty, stale, live, stacked at 2.0, RTL); StateHeadline (present at budget, absent; both faces; 2.0).

**G8d:** full, no grant and no source at `-D1` and `-L1`.

**G11P:**
- a real Health Connect read with origins;
- a BLE reading and its expiry when the strap is removed;
- a real network error;
- the owner's existing grant only.
