## compliance-auditor
# P4 Receipt — G1 compliance brief (B2, wave 1)
Input SHA `4bc06ef61f4541815983d8ce86d555785bf6bfb3`.

## External surfaces
- Spotify metadata, cover (64, playing track only), AttributionSlot `.m` and LinkBack.
- `receipt.codes` and `aims` on the wire (C-P4-1), and `setAimsStore` (memory only).
- The Health Connect app-permissions link (`receipt.manageHc`).
- The held AI and medical lines.

## MUST
1. **The item.** It carries its own AttributionSlot and LinkBack, with the title and cover linked to the item page (CMP-008; Policy II.4.1, II.4.2; DEC-193). The modal keeps the strip, and with it the playing cover, visible (X3).
2. **The aims are Kokonada's own targets.**
   - They are labelled as what the set aimed for, in plain words.
   - No Spotify field names (`energy`, `acousticness`), no per-track audio values, no match %.
   - AttainmentBar shows the aim only (Policy III.13).
   - G9 check: confirm the backend does not filter Spotify tracks by audio features. That would be analysis of Spotify Content; it is UNVERIFIED.
3. **`targetBpm` is null on heart and Live sets** (RA-56). The tempo is never next to heart wording. This resolves my draft's near-raw-heart-rate flag; G5 confirms it with the security and regulatory reviews.
4. **The confidence word** comes from the affect engine only. It is never "accurate", "certain" or "precise", and always sits in the frame "It can be wrong" (CMP-086; Play "Health Content and Services": "misleading or potentially harmful").
5. **The Why block, the confidence and the readings line** render only with a current grant and an estimate-shaped set, and fail closed. Ruling 108 makes this match the server: there is no estimate without consent.
6. **The medical lines.** The held `legal.medical.disclaimer` and `legal.medical.consult` are never truncated. Play also requires the store description to say the app "is not a medical device and does not diagnose, treat, cure, or prevent any medical condition". That is a `docs/store/**` row, owner (c).
7. **The Health Connect link** is shown when Health Connect data shaped the set (CMP-070, SETTLED). Health Connect is never called "live".
8. **`setAimsStore`** is memory only, cleared on logout, on Spotify disconnect and on a new set (Terms IV.3.2).

## MUST NOT
- A caption (DEC-061 OPEN), a state name, a coverage or confidence number, inferred magnitudes, Garmin credit, or a TrajectoryFigure.
- Scalar aims on a set shaped by readings.

## Findings
- **CA-B2-13:** none new for P4. CMP-008 is already listed.
- **Fork P4-B, option C:** COMPLIANT from the compliance side.

## Verdict per surface @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
| Surface | Verdict |
|---|---|
| Item and link-back | HALT CMP-008 (MB-201) |
| Aims | COMPLIANT under MUST 2, with the G9 backend check UNVERIFIED |
| Confidence, Why and readings | HALT CMP-086 until G5 freezes the R copy |
| Health Connect link | COMPLIANT |
| Medical and AI lines | COMPLIANT (held) |

HALTs for `gates.json`: CMP-008, CMP-086.
## regulatory-researcher
# P4 · Receipt, "why this music" · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

B2 common part: the P2 brief §0, incorporated by reference.

## 1. Facts
- **`targets.healthInputs` is the wrong source for readings attribution.** It is true whenever `affect != null` (`backend/app/services/generation/targetsBuilder.js:138` (4bc06ef)). The charter correctly sources readings from `hrDriven || profileShaped` instead (C-P4-1).
- **The activity on a set may not be the person's chip.**
  - On the emotion path it is the chip, or else the watch-detected activity (`backend/app/sockets/biometricHandler.js:1057-1062` (4bc06ef)).
  - On the heart path it is always watch-detected.
  - The LLM path can also take an activity from the note (`backend/app/services/geminiEngine.js:189` (4bc06ef)).
  - The cadence lock follows the activity (`backend/app/services/biosonic/translate.js:277` (4bc06ef)).
- **Under item 108 the estimate is never built for a person without a grant,** so the Why block has no input on that branch.
- **After the cutover, testers can hold grants** (P2 brief §0.3). The Why, confidence and readings lines then reach people other than the owner.

## 2. MUST
- **P4-M1. Legal lines.** The held `legal.aiDisclosure.short` sits in view with the why line and the confidence word when they first appear. The held `legal.medical.disclaimer` and `legal.medical.consult` are never truncated at 2.0 (REG-005, REG-079, REG-082).
- **P4-M2. The Why block fails closed.** It shows only with a current grant, an estimate-shaped set, a non-null `confidenceWord` and a `whyKey` in the closed Map. Item 108 makes the server side true before any non-owner build.
- **P4-M3. Readings attribution comes only from `hrDriven || profileShaped`, plus watch-detected activity** (RB2-P4-1). Never from `healthInputs`. Health Connect is never called "live" (QA-136).
- **P4-M4. Why lines are written new for M4.** They describe tempo, energy, texture and shape only. No feeling, body, need or change of state (REG-070, REG-081, REG-082, REG-208, REG-227, REG-244). The server templates are not mirrored (11-24 §0.3).
- **P4-M5. Confidence is one word, never a number, never `targets.confidence`** (DEC-059 still OPEN, so T9 fires).
- **P4-M6. Aims.**
  - A readings-shaped set gets coarse codes only.
  - `targetBpm` is null on heart and Live sets (RA-56; I confirm the regulatory side of this at G5).
  - Brightness shows only on a set built from taps, as the person's own placement.
  - Tempo is never next to heart wording (REG-227).
- **P4-M7. Favorites claims nothing about mood or heart.**

## 3. MUST NOT
- No state ID or name.
- No inferred magnitudes.
- No TrajectoryFigure (an effect claim, REG-070 and REG-208).
- No caption.
- No match percentage.

## 4. Findings
- **RB2-P4-1 · Medium · charter C-P4-1 and spec §5.** `receipt.activity.driven` ("Shaped by the activity you chose.") and `.cadence` ("Tempo matched to your activity.") are N keys. The first is false whenever the activity was watch-detected or taken from the note (§1; A7; REG-217; Consumer Protection Law s.2). A watch-detected activity is also a reading that `shapedByReadings` omits.
  - Fix:
    - C-P4-1 adds `codes.activitySource: chip|watch|note|null`.
    - "you chose" renders only for `chip`.
    - `watch` sets `shapedByReadings` and falls under the grant display rule, with its own R wording in `receipt.readings.*`.
    - `note` gets its own R wording or no line.
    - Move `receipt.activity.*` to N with a G5 condition. Its watch variant is R.
- **RB2-P4-2 · Low · spec §5.** The confidence frame "How sure the reading was: {word}. It can be wrong." is R. G5 checks that it does not read as a second AI disclosure that diverges from item 38's sentence.

## 5. OPEN
- **REG-046 and REG-056 (Art. 22 is not engaged):** neither blocks.
- **REG-001:** EU calendar only.

## 6. Strings
- **Held R:**
  - `legal.aiDisclosure.short`, with the RB2-4 constraint;
  - `legal.medical.disclaimer`, `legal.medical.consult`;
  - HE twins at M4.
- **R ▢:**
  - `receipt.basis.*`, `receipt.why.*`, `receipt.confidence.*`, `receipt.readings.*`;
  - `receipt.aim.tempo`, `receipt.aim.tempoBand.*`;
  - `receipt.trust`;
  - the watch variant of `receipt.activity.*`.
- **N with a G5 condition:**
  - `receipt.section.*`, `receipt.legend.ceiling`;
  - `receipt.aim.brightness.fromPoints`;
  - `receipt.activity.driven|cadence` (RB2-P4-1).
- **N:** `receipt.title`, `receipt.kind.*`, `receipt.stale`, `receipt.partial.*`, `receipt.close`, `receipt.manageHc`.

## 7. Device storage
- None. `setAimsStore` is memory only.

## 8. By market
- **Israel:** Consumer Protection Law s.2, the Medical Equipment Law, REG-259.
- **EU grade:** Art. 50(3), Art. 5(1)(a) and (d), REG-071, REG-081, REG-082.

## 9. HALTs on this page (the compliance-auditor's; for gates.json)
- CMP-008
- CMP-086

## 10. What I am not saying
- I do not say the receipt is required by Recital 60.
- I do not say any proposed R wording is approved.
## resilience-auditor
# P4 · Receipt: G1 resilience brief (B2, wave 1)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. CH and SP as in the P2 brief. B2 §0's findings and tests (P2 brief) apply; RA-52, RA-54, RA-75 and RA-87 bear on P4.

## 1. State matrix (QA ids)

| State | Expected | QA | Proof tier |
|---|---|---|---|
| full, music-only | bars from validated aims | QA-135 | jest + G11e |
| full, reading-shaped | coarse words only; no scalar bar, no brightness | QA-177 (proposed), RA-56 | shadow.aimsNoVital + jest |
| no grant, grant unknown, not estimate-shaped | Why block absent; fails closed on `unknown` | QA-020 | jest |
| grant withdrawn while P4 is open | Why, confidence and readings vanish without a remount | QA-020 | jest (port flip) |
| partial (no aims; no why) | `receipt.partial.*`; never a dash or zero | QA-004 | jest |
| favorites; heart basis | no mood or heart claim; no brightness | REG-082 | jest |
| stale (`trackId` not in the set, incl. after logout) | Item only | QA-005, QA-019 | jest |
| malformed, unknown or prototype keys | each block omitted; never a crash | QA-146, QA-147, RA-80 | jest fuzz |
| invalid aim (NaN, ±Infinity, out of domain, floor > ceiling) | row dropped; no NaN width | QA-004, RA-81 | seeded fuzz |
| a buffered payload written before C-P4-1 | no codes → partial | QA-094 | backend + jest |
| 200% font | legal and trust lines in full; no line caps | QA-013, QA-136 | static + G11e dump |
| RTL | bars mirror; numerals LTR-isolated | QA-014 | G11e |
| 320 dp; ≥ 600 dp | no clipping | QA-015, QA-016 | G11e |
| modal ×50 open and close | back to baseline; Back never prevented | QA-103, CMP-111 | route fixture |

## 2. Stress and boundary cases
- `targetBpm` of 39, 40, 220, 221, NaN or a string → absent outside 40–220. Null on every heart or Live set.
- `whyKey` set to `constructor`, `__proto__`, `toString` or `hasOwnProperty` → no line (Map lookup).
- Two heart rates in one tempo band → byte-equal aims. Sleep, battery and HRV at one heart rate → byte-equal aims (QA-177).
- `confidenceWord` absent, or present with no grant → no word.
- Zero `%` nodes, and no numeric confidence anywhere.

## 3. Findings
- RA-56 S1 INTRODUCED: charter-closed by C-P4-1 (CH:525-531) and fork P4-B C (CH:598). pin: `backend/tests/shadow.aimsNoVital.test.js` (below).
  - NOT VERIFIED: whether even `tempoBand` on a heart set is allowed under ruling 109 and the planned ADR-0019. It quantizes the heart rate. Needs the security-auditor and the regulatory-researcher.
- RA-80, RA-81: charter-closed (CH:137; SP:512). pin: the receiptModel tables with prototype keys, and the mulberry32 seeded fuzz.
- RA-91 S0 PRE-EXISTING: `backend/app/sockets/biometricHandler.js:1448` at 4bc06ef still logs `bpmCenter`, `bpmWidth`, the energy band, `valence`, `conf` and the last tap.
  - On heart runs, `bpmCenter` gives the heart rate to within 1 bpm.
  - C-P4-1 carries the fix (CH:533).
  - pin: a backend log-sink test: a heart run at HR 137 writes no number within 2 of 0.85·137 + 12.5, and no tap coordinates. For the security-auditor.
- No new INTRODUCED finding on P4 in wave 1. The display rule (CH:554; SP:488-492) fails closed as the brief asked.

## 4. Required captures
- **jest and backend:**
  - shadow.aimsNoVital;
  - C-P4-1: codes on every ready path; a pre-change buffered payload → no codes; `whyKey` is the template key; excluded keys absent; `DISCOVERY_CAPTION_LLM` off in a release;
  - the receiptModel tables;
  - the static legal-line guard (no `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier`);
  - setAimsStore: no storage import; cleared on logout, on Spotify disconnect and on a new set; unchanged by a refused push;
  - the modal ROUTE_FIXTURE ×50.
- **G11e, lab:** P4-01..P4-16, the QA-136 dump, the RTL bars, the TalkBack order.
- **G11P:** a real receipt and its link-back landing.
- **Ruling 114:** the grant pair P4-11 uses the lab fake only until 2026-12-18.

## 5. Proposed tests

```js
// backend/tests/shadow.aimsNoVital.test.js
'use strict';
// RA-56 (S1, INTRODUCED) · QA-095 (P0), QA-177 (proposed), CMP-086, ADR-0013: the set-level `aims` the client
// receives (C-P4-1) carry no scalar that moves with a reading. translate()'s targets are functions of the heart rate
// on the heart and Live paths: E = (HR-60)/100, so bpmCenter = round(0.85·HR + 0.15·intentBpm); energyCeiling carries
// recovery; bpmWidth and acousticnessBias step on stress. Block 1 is GREEN (why a name whitelist fails). Block 2 is RED
// until C-P4-1 exports the projection its ready emits use (only the binding `clientAims` may adapt). The mocks are the
// existing suites' own.

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

jest.mock('../app/services/wearable/adapter', () => ({ normalize: jest.fn() }));
jest.mock('../app/models/User', () => ({}));
jest.mock('../app/models/MusicProfile', () => ({}));
jest.mock('../app/models/BiometricLog', () => ({}));
jest.mock('../app/models/PlaylistSession', () => ({}));
jest.mock('../app/services/spotify', () => ({ getValidToken: jest.fn(), getRecommendations: jest.fn() }));
jest.mock('../app/services/youtube', () => ({ getValidToken: jest.fn(), searchRecommendations: jest.fn() }));
jest.mock('../app/services/geminiEngine', () => ({ buildEmotionPlaylist: jest.fn(), adjustBiometricPlaylist: jest.fn() }));
jest.mock('../app/services/playlistMixer', () => ({ mixPlaylist: jest.fn(), generateFallbackPlaylist: jest.fn() }));

const fc = require('fast-check');
const { translate } = require('../app/services/biosonic/translate');
const { clientAims } = require('../app/sockets/biometricHandler');

const BASELINES = { rhrMedian: 58, rhrMAD: 4, hrvMedian: 55, hrvMAD: 10 };
const heartSet = (hr, extra = {}) => translate({
  live: { heartRate: hr, activity: 'resting' },
  baselines: BASELINES,
  sleep: {},
  state: {},
  hourOfDay: 12,
  moodKey: 'bio:resting:resting',
  ...extra,
});
const SPENT = { sleep: { lastNight: { deep: 10, light: 60, rem: 5 } }, state: { hrv: 20, bodyBattery: 8 } };
const RESTING_INTENT_BPM = 70 + 0.15 * 90;

describe('shadow · RA-56 · fact: the targets a name whitelist would pass move with the readings', () => {
  it('on the heart path, bpmCenter recovers the heart rate to within 1 bpm (60-160)', () => {
    fc.assert(fc.property(fc.integer({ min: 60, max: 160 }), (hr) => {
      const t = heartSet(hr);
      return Math.abs((t.bpmCenter - 0.15 * RESTING_INTENT_BPM) / 0.85 - hr) <= 1;
    }));
  });

  it('sleep, battery and HRV move energyCeiling and bpmWidth at a fixed heart rate', () => {
    const rested = heartSet(72);
    const spent = heartSet(72, SPENT);
    expect([spent.energyCeiling, spent.bpmWidth]).not.toEqual([rested.energyCeiling, rested.bpmWidth]);
  });
});

describe('shadow · RA-56 · the aims of a set shaped by readings carry nothing that moves with them', () => {
  it('C-P4-1 exports the projection the ready emits use', () => {
    expect(typeof clientAims).toBe('function');
  });

  it('two heart rates in one tempo band give byte-equal aims', () => {
    fc.assert(fc.property(fc.integer({ min: 60, max: 160 }), fc.integer({ min: 60, max: 160 }), (h1, h2) => {
      const t1 = heartSet(h1);
      const t2 = heartSet(h2);
      fc.pre(t1.tempoBand === t2.tempoBand);
      expect(clientAims(t1, { shapedByReadings: true })).toStrictEqual(clientAims(t2, { shapedByReadings: true }));
    }));
  });

  it('sleep, battery and HRV at one heart rate give byte-equal aims', () => {
    expect(clientAims(heartSet(72, SPENT), { shapedByReadings: true }))
      .toStrictEqual(clientAims(heartSet(72), { shapedByReadings: true }));
  });
});
```

## 6. False-green traps
- A key-name whitelist test of the aims (RA-56).
- A fuzz corpus without prototype keys (RA-80).
- Fixtures written by hand from the charter instead of the producer's committed fixture (RA-75, RA-67).
- A receipt test that never feeds a buffered payload written before the change.
- A display-rule test with only `granted` and `notGranted`, never `unknown` or a mid-view flip.

## 7. NOT VERIFIED
- RA-56: whether any owner-only scalar, or `tempoBand` on a heart set, is allowed under ruling 109 and ADR-0019 (planned). Needs the security-auditor and the regulatory-researcher at G5.
- RA-91 S0 PRE-EXISTING: whether the hosted log keeps `[gen.targets]` lines. Needs the security-auditor.

QA P4: CHANGES (shared §0 blockers only)
