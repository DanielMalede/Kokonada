## compliance-auditor
# P7 Body: G1 compliance brief, round 2 @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

## External surfaces
- **`GET /api/pulse/state`**, gated by C-P7-1 `requireConsent`.
- **Health Connect:** records, their origins and the last known granted set, carried to BodyPort.
- **The strap:** the on-phone live heart-rate number. It is never sent to show it (items 109 and 116).
- **Garmin, lab fixture only:** the "Garmin {model}" or "Garmin" listing and "Body Battery™".
- **The strip.**
- **Held lines:** the AI line and the medical lines.

## MUST
1. **Numbers and the headline need a current grant.** The server enforces it and the client fails closed. No `/api/pulse/state` refresh goes out while a withdrawal is owed (E-P7-2).
2. **Readiness is dropped** (BE-013). Garmin values are dropped at parse while `garminLinked` is absent (RA-106).
3. **Garmin attribution** (CA-B2-21; Garmin API Brand Guidelines V 6.30.2025, round-2 read, UNVERIFIED today):
   - one listing directly beneath or beside the section heading, above the fold at 2.0;
   - "Garmin {model}" when the API supplies the model, "Garmin" otherwise;
   - never a separate meta line;
   - the header covers every row, Body Battery™ included;
   - no Garmin logo (item 60).
4. **Garmin rows are hidden in app builds** until the `garminLinked` fact and the device-model fact land (C-P7-1, FK-B2-3).
5. **The source line** comes from the closed table, which includes "Garmin Connect" ("From Garmin Connect via Health Connect", never abbreviated). Unknown sources read "via Health Connect". There is no `QUERY_ALL_PACKAGES`, `<queries>` or PackageManager lookup (CA-B2-10).
6. **Health Connect:**
   - the app-permissions link when a Health Connect source exists (CMP-070);
   - the named insufficient-access state, with an action to P6 (CMP-071);
   - nothing logged or persisted (Play "Health Content and Services": personal and sensitive user data).
7. **The error row** (RA-114): `body.error.server` names no consent and no cause. Only a `consent_*` 403 clears to the no-grant state.
8. **The headline** comes from the closed Map, with no clinical wording (CMP-086).

## MUST NOT
- Drift, alerts, confidence or coverage numbers, value colour, gauges, SpO₂, respiration or stress.
- Pull-to-refresh.
- A Garmin prompt to a non-Garmin user.
- A Garmin logo.
- Showing Garmin data beyond the lab before CMP-052's 30-day notice plus 30 days.

## Open questions
- **FK-B2-3 A's source** (CA-B2R3-04).
- **DEC-087 `LIVE_HR_MAX_AGE`:** OPEN, T9.
- **BE-245 RA-4:** whether Garmin-origin data that arrives through Health Connect is "Garmin device-sourced data" (UNVERIFIED).

## Locked strings
"Body Battery™", "Garmin", "Garmin Connect", "Health Connect" (Latin script, bidi-isolated).

## Words cleared at G5
- `body.access.partial`.
- `body.error.server`: "Your readings didn't load." / "המדידות לא נטענו."

## Reserved slots
- The Garmin listing line in the lab fixture.
- The R headline keys.
- The held AI and medical lines.

## HALTs on this page's surfaces
- CMP-086.
- CMP-008 (strip).
- **Cutover conditions, not HALTs:**
  - CMP-052 (NEEDS OWNER, the Garmin 30-day notice);
  - C-P7-1's device-model fact;
  - CA-B2-09 (J11 widening to `src/pages/P7/**` and `bodyAdapter.ts`, owner (a)).

## Verdict
COMPLIANT for lab-only design @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91. CA-B2-10, -11 and -12 are closed; CA-B2-12 became CA-B2-21, which round 3 closes in the documents.
## regulatory-researcher
# P7 · Body · G1 brief-regulatory, round 2 · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

B2 common part: the P2 brief §0, by reference.

## 1. Facts
- **The route has no consent gate until C-P7-1** (round 1: `backend/app/routes/pulse.js:7`). Drift is still sent (DEC-072 OPEN).
- **Item 109:** watch values are owner-only. Item 116 reads (b): the number on Body comes from the phone. Item 121: raw heart rate leaves client-bound messages at the cutover.
- **Item 124:** the same strap reading that Body shows leaves the phone while Live is on, or on a press.
- **While a withdrawal is owed, P7 sends no `/api/pulse/state` refresh** (E-P7-2; item 119).

## 2. MUST
- **P7-M1. Enforcement in two places.** C-P7-1 on the server, plus fail-closed rendering. A consent-store failure gives a 5xx, never a 200 with data (REG-026, REG-250).
- **P7-M2. Drift is removed; no alert** (DEC-072 OPEN, T9; REG-077).
- **P7-M3. The headline** is "Read as {word}" from a closed Map keyed from `affect` only. It is never tinted and never the state ID (REG-076, REG-081, REG-083).
- **P7-M4. Legal lines.** The held AI line sits beside the headline. Each medical line appears once and is never truncated at 2.0.
- **P7-M5. Confidence** is one word from `affect.confidence`, absent without `affect`.
- **P7-M6. Numbers** are plain, with units. No ranges, "normal", value colours, verdicts, trends or readiness (REG-078, REG-084, REG-226).
- **P7-M7. The live number** comes only from the phone, under a current grant and an armed lane, within one `LIVE_HR_MAX_AGE` (DEC-087 OPEN, T9). It is never logged or persisted by P7 (A9).
- **P7-M8. Source lines** come from the closed table only. A Garmin-origin record reads "From Garmin Connect via Health Connect" (REG-217; s.2).
- **P7-M9. Error states never show the consent state for a non-consent failure.** `body.error.server` names no consent and no cause (RA-114; A7).
- **P7-M10. No-grant and stale-grant states:** neutral, with no repeated prompting (REG-036, REG-041).
- **P7-M11. Garmin is hidden in app builds** until the device-model fact lands (CA-B2-21). When shown: "Garmin {model}" or "Garmin", Body Battery™ locked, owner-only (item 109(a)).

## 3. MUST NOT
- No SpO₂, respiration or stress.
- No history charts.
- No `%` node.
- No "Open Garmin Connect" for a non-Garmin user.
- **(new, RB2-R2-P7-1)** No P7 copy says or implies that the number stays on the phone. The same reading leaves the phone under item 124's trigger.

## 4. Open questions
- **P7-O1.** REG-002 (the classifier as an AI system): moot for display.
- **P7-O2.** REG-221 (HBNR): not engaged on item 27.
- **P7-O3.** REG-260, REG-080 and REG-211 (medical or not): P7's copy sets the intended purpose.
- **P7-O4.** P7-C option B (a server-side origin) is T4 and the owner's (c).

## 5. Strings
- **Held R:** `legal.aiDisclosure.short`, `legal.medical.*`.
- **R ▢:** `body.state.readAs`, `state.word.*`, `state.fallback`, `body.confidence.*`, `body.consent.required.title`, `body.consent.stale.title`.
- **Locked:** `body.garmin.bodyBattery`.
- **N with a G5 condition:** `body.empty.*`, `body.section.*`, `body.access.partial`.
- **N:** metric names, units, `body.refresh*`, `body.error.network|server|retry`, `body.source.*`.

## 6. Device storage
None.

## 7. NOT VERIFIED
- Whether any stored Garmin data holds a device model (FK-B2-3).

## 8. By market
- **Israel:** s.3; s.13 (showing a person their own data); no treatment claim.
- **EU grade:** Art. 9(2)(a); REG-075 to REG-081 and REG-084.

## 9. HALTs
CMP-086, CMP-008.

**Pre-cutover:** C-P7-1; DEC-080 and DEC-072 recorded; ADR-0019; the device-model fact before any Garmin row.

## 10. What I am not saying
- That P7 is a personal health record, a medical device, or wellness.
- That on-device display falls outside privacy law.
## resilience-auditor
# P7 · Body: G1 resilience brief, round 2 (B2) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
B2 §0 (P2 brief) applies.

## 1. State matrix
| State | Expected | QA | Proof tier |
|---|---|---|---|
| no grant / stale grant | no number, no headline; neutral line | QA-020 | store table + G11e |
| owed withdrawal | the no-grant state; 0 `/api/pulse/state` reads; no last-good number (SP:63; CH:83) | items 112, 119 | P7-24 |
| a refused renewal after an unclear send | the no-grant state; last-good data cleared | item 115 | store table |
| server error: 5xx, an HTML/proxy 403, a 429, a T_timeout read | `body.error.server` + retry; last data with its age; never the consent state; Retry-After bounded and parsed (RA-159) | QA-003, RA-73, RA-74, RA-114 | store table + P7-26 + `shadow.retryAfterBounded` |
| network error / offline | `body.error.network` + retry; last data with its age | QA-006, QA-008 | G11e |
| loading / slow / hung | bounded by T_timeout; a late answer dropped by epoch | QA-009, RA-74 | `shadow.pulseRefreshBounded` |
| malformed; partial; Health Connect only; BLE only; full | honest-empty per field | QA-004, QA-147, QA-148 | fuzz + 2^n table |
| implausible value; stale data; clock skew | absent; age = max(0, now − t) | QA-005, RA-82, RA-83 | bodyModel |
| live HR | only while armed and within `LIVE_HR_MAX_AGE`; never a live region | QA-005, QA-102, RA-62 | `shadow.liveHrLiveness` |
| withdrawal at foreground; uid change; a read in flight at logout | cleared; a late read never lands | QA-019, QA-020, RA-51 | `shadow.pulseCrossAccount` |
| Garmin | hidden in app builds until the device-model fact lands; "Garmin {model}" or "Garmin" beside the heading, above the fold at 2.0; the model string sanitised (RA-161) | CMP-051, CA-B2-21 | parse test + P7 fixture |
| Health Connect origin | closed table incl. "Garmin Connect"; unknown → "via Health Connect" | RA-76, RA-99 | bodyModel |
| insufficient access | `body.access.partial` from the lane's last known granted set | CMP-071 | bodyModel |
| fonts; RTL; widths; reduced motion; battery saver | legal lines in full; numerals isolated | QA-010..016, QA-136 | G11e |

## 2. Stress and boundary cases
- Carried from G1·B2 P7 §2.
- **Retry-After values:**
  - seconds: 0, −5, 1e9, 86400;
  - an HTTP-date in the past and one in the future;
  - absent, or not a number → bounded, parsed, never a retry hidden for hours.
- **Device model:** U+0000-001F, U+202A-202E, U+2066-2069, an empty string, whitespace, 200 characters.

## 3. Findings
**RA-159 · S2 · INTRODUCED · SP:72; CH:70 (RA-114 as ruled) · Retry-After has no bound and no parse rule.**
- What happens:
  - "Until it passes, the retry action is not shown and focus refresh sends no read … with no countdown".
  - A `Retry-After: 86400`, or an HTTP-date a day out, hides the only action for a day with no sign of why. A malformed header has no defined fallback.
  - A monotonic clock that stops in deep sleep stretches the wait further.
- Fix: one parser. It accepts seconds or an HTTP-date, clamps to [0, a ceiling ≤ 300 s], and treats invalid or absent as the default backoff. The wait is re-evaluated at foreground.
- Pin: `shadow.retryAfterBounded.test.ts` (below).
- TASKS: MB P2 · RA-159 · P7 Retry-After bound and parser.

**RA-161 · S3 · INTRODUCED · fork FK-B2-3 A (AR3 FORKS); CH EDIT 3 and 6 · The Garmin device-model string is drawn raw.**
- A server-stored, provider-sourced string beside a trademark heading could carry bidi overrides or controls, or overflow the line at 2.0.
- Fix: strip C0 controls and U+202A-202E and U+2066-2069, trim, cap at P6's device-name cap; empty → "Garmin".
- Pin: `shadow.garminListing.test.ts` (below).
- TASKS: MB P3 · RA-161 · sanitise the Garmin model.

**Carried:**
- RA-51 (S0, EXPOSED), RA-52, RA-73, RA-74, RA-82, RA-83, RA-99, RA-106: charter-closed. RA-95 is their landing site.
- RA-114: CLOSED.
- RA-100: C-P2-6.

## 4. Required captures
- **jest and backend:** as G1·B2 P7 §4, plus `shadow.retryAfterBounded`, `shadow.garminListing` and the store table at CH:70.
- **G11e:** P7-01..26.
- **Cutover:** a backend that never answers.
- **Owed after 2026-12-18:** the two-account run and the withdrawal through the API.
- **G11P:** a real Health Connect read; BLE expiry.

## 5. Proposed tests
The round-1 sources stand. New:

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.retryAfterBounded.test.ts
// RA-159 (S2, INTRODUCED) · RA-114 as ruled (CH:70, SP:72): Retry-After is parsed (seconds or HTTP-date) and bounded, so
// P7's retry is never hidden for hours. null means "use the default backoff". Only the export names `retryAfterMs` and
// `RETRY_AFTER_CEILING_MS` and the module path may adapt; the ceiling must be at most 300 s. RED until C-P7-2's parser exists.
export {};
import { retryAfterMs, RETRY_AFTER_CEILING_MS } from '../app/adapters/bodyAdapter';

const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);

describe('shadow · RA-159 · Retry-After is parsed and bounded', () => {
  it('the ceiling is at most 300 s', () => {
    expect(RETRY_AFTER_CEILING_MS).toBeGreaterThan(0);
    expect(RETRY_AFTER_CEILING_MS).toBeLessThanOrEqual(300_000);
  });
  it.each<[string | null, number | null | 'ceil']>([
    ['120', 120_000], ['0', 0], ['-5', 0], ['86400', 'ceil'], ['1e9', 'ceil'],
    ['abc', null], ['', null], [null, null],
    [new Date(NOW + 60_000).toUTCString(), 60_000],
    [new Date(NOW - 60_000).toUTCString(), 0],
    [new Date(NOW + 86_400_000).toUTCString(), 'ceil'],
  ])('%s → %s', (header, want) => {
    const got = retryAfterMs(header, NOW);
    expect(got).toBe(want === 'ceil' ? Math.min(RETRY_AFTER_CEILING_MS, 300_000) : want);
  });
});
```

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.garminListing.test.ts
// RA-161 (S3, INTRODUCED) · FK-B2-3 A, CA-B2-21: the "Garmin {model}" listing never draws controls or bidi overrides and
// never overflows. Only the export names `garminListing` and `DEVICE_NAME_MAX` and the module path may adapt.
export {};
import { garminListing, DEVICE_NAME_MAX } from '../pages/P7/model/bodyModel';

describe('shadow · RA-161 · the Garmin listing is sanitised', () => {
  it.each<[unknown, string]>([
    [null, 'Garmin'], [undefined, 'Garmin'], ['', 'Garmin'], ['   ', 'Garmin'],
    ['Forerunner 965', 'Garmin Forerunner 965'],
    ['Fenix‮7', 'Garmin Fenix7'], ['A\u0000B\u001F', 'Garmin AB'], ['⁦Edge⁩', 'Garmin Edge'],
  ])('%j → %s', (model, want) => { expect(garminListing(model as any)).toBe(want); });
  it('a long model is capped', () => {
    expect(garminListing('x'.repeat(200))).toBe(`Garmin ${'x'.repeat(DEVICE_NAME_MAX)}`);
  });
});
```

## 6. False-green traps
- Carried.
- A Retry-After test with only small integer seconds.

## 7. NOT VERIFIED
- RA-51 (S0, EXPOSED) on a device: the two-account cutover run, owed after 2026-12-18.
- RA-74: the cutover stall.
- RA-106: whether Garmin values reach production payloads.

QA P7: OK (rows RA-159, RA-161)
