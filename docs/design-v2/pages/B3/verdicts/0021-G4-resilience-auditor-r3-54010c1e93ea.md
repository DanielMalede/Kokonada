## Covering note (outside the markers)

RUN: generation 5.5 (family name withheld: the dispatch bars AI tool and vendor names) · effort medium · H B2 291aaa917a8f4187deb8b0cc4c1c66dff503cb91, B3 54010c1e93ea4e708765d84e9ce55c53c0524e25 · 2026-11-28 UTC (no shell, so no time of day)

EVIDENCE: backend not handed (docs-only PK gate, no B2 or B3 code exists) · mobile not handed (same) · CI on H: none applies · NOT EXERCISED: every B2 and B3 hop.
- I read the committed files in place. I did not verify that the worktrees sit at the HEADs named (no shell). Every `file:line` below is the file as read.
- Short names used in the citations:
  - CH = `docs/design-v2/pages/<batch>/<Pn>/charter.md`
  - SP = the matching `spec.md`
  - AR3 = `verdicts/0013-G0-architect-r3-*.md`
  - DS3 = `verdicts/0014-G4-designer-r3-*.md`
  - G1·B2 = `B2/verdicts/0005-G1-resilience-auditor-r1-008032458d9c.md`
  - G1·B3 = `B3/verdicts/0005-G1-resilience-auditor-r1-13e4589429f1.md`
  - CS·B2 = `B2/verdicts/0010-G4-resilience-auditor-r2-0291a1aaaa5c.md`
  - CS·B3 = `B3/verdicts/0012-G4-resilience-auditor-r2-920cfe24787f.md`
- Rulings read: `b2b3-dec-records/docs/design-v2/decisions/DEC-194.md` items 124–140 (:296–:330), `DEC-201.md` and `DEC-203.md`. The round-3 forks are as the dispatch states them (to be DEC-202).
- Code re-read at the B3 worktree: `backend/app/services/privacy/providerContentErasure.js:24-59`, `backend/app/services/privacy/spotifyErasure.js:9-75`, `backend/app/config/retention.js:17-23`, `backend/app/models/PlaylistSession.js:40,59`, `backend/tests/helpers/realRedis.js:1-89`, `backend/tests/orphanSweep.integration.test.js:1-117`, `backend/tests/accountDeletionConsentMark.integration.test.js:87-88,289`.
- IDs: the new findings are RA-153 to RA-169, unique across both batches. Inside a batch's own brief a bare id is that batch's, as in G1·B3's opening section; outside, cite `B2·RA-n` or `B3·RA-n` (B3·RA-142). B3·RA-93..125 collide with B2's ids of the same numbers.
- Item 137 (DEC-194:327) postdates FK-B2-2 and is not in the B2 texts: see RA-160.
- DEC-201's errata row still lists RA-110 as adopted while its AG4-B2-01 row overrules it (AR3 N1). That is the scribe's correction, not a finding of mine.

=== BEGIN B2/P2 G1 brief-resilience ===
# P2 · Session: G1 resilience brief, round 2 (B2) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

This replaces my wave-1 section (G1·B2) and takes in CS·B2. It holds B2 §0, which P3, P4 and P7 take in by reference. Inputs: CH and SP at H, AR3 and DS3, DEC-194 items 108–140, DEC-201, DEC-203, and the round-3 forks F-R3-1 A, FK-B2-1 A, FK-B2-2 A and FK-B2-3 A.

## 1. State matrix
| State | Trigger | Expected | QA | Proof tier |
|---|---|---|---|---|
| idle, first run | mount, empty cold lane | field, plate and AI line in the first frame; Well `none` or `heart` | QA-126, DEC-032 | jest + P2-01 |
| restored after process death | `am kill` with beads | beads restore; CTA shown and pressable at mount; no Genesis | QA-017, QA-178p, RA-58 | E6 + P2-38 + cutover `am kill` |
| 1–3 beads; 4th replaces; remove | PlateTouch | 0 packets per place, replace, remove or undo | QA-090 | wire jest |
| list | PlateEntry; screen reader on at P2's first focus in an app session | auto-opens once; Close returns focus to PlateEntry; no auto-open on a later focus (AG4-B2-01 A, CH:253, SP:111) | QA-127, QA-033 | jest + P2-05 TalkBack log |
| Options | grant current / none / unknown | chips always; note field only with a current grant; Live row only while armed ∧ `ready` (SP:99-100) | OD-10 | jest |
| note | grant {current, none, unknown} × lane {open, closed{withdrawn, stale, noOptIn}, unknown} | current: held and sent; none: wiped at hydrate; unknown: held, never shown or sent. The lane verdict never decides the note (RA-153) | QA-019, RA-93, RA-112 | `shadow.noteNeedsGrant` + `shadow.noteHeldUnderGrant` |
| generating / building / in flight / assembling | commit; codes | CTA latched busy; VoiceText in the voice box after 400 ms (CH:259); building only on LIBRARY_BUILDING | QA-001, QA-009, RA-65, RA-67 | jest table + P2-42 |
| served / failed ×7 / abandoned at the settle / superseded | READY, codes, 30 s | one announcement; lines from codes only; a late READY plays nothing; latest reqId wins | QA-008, QA-146, QA-174p, RA-60, RA-64, RA-66 | `shadow.genesisEnds` + backend RA-66 test |
| owed withdrawal | {send ok, fails, times out at T_timeout} × {commit, heart, Live on, reconnect, P3 More, end-of-queue} | sent first. On failure: 0 start packets, the offline or generic line, CTA as the retry (CH:199-206). Any of the four confirmations, `superseded` included, lets the start go (RA-154) | QA-189p, item 119 | sessionAdapter table + P2-35 |
| provider × 6 | PlaybackPort | commit accepts {ready, disconnected}; heart, Live and the effective mode need `ready` (CH:278, SP:73); 0 authorize outside sign-in | QA-122..125, RA-53, RA-57, RA-109 | `shadow.p2WellTotality` + P2-43, P2-44 |
| effective Live | stored, foreground, availability, armed, grant, owed | `live_mode` is the effective mode on every (re)connect, and the same value is the lane's push demand (CH:193-198) | RA-96, item 124 | `shadow.liveModeEffective` + P2-45 |
| interim push demand, L1 to C-P2-3 (FK-B2-1 A) | v1 Live preference ∧ foreground | sends only for this uid's own Live choice; one writer of `setPushDemand` once C-P2-3 lands (RA-157) | item 124 | `shadow.pushDemandSingleWriter` + an interim row |
| heart press | {strap reading fresh, Health Connect only, nothing} × Live off | exactly 1 `request_heart_playlist` carrying `oneShot()`'s value; 0 `/watch/hr`; a Health Connect sample past the limit is no value (RA-156) | items 116, 124; RA-115 | `shadow.heartNeedsGrant`, `shadow.liveHrSendsOnlyWhenLive`, `shadow.heartOneShotAge`, P2-45 |
| heart mode with `session.heart.explain` | fonts 1.0, 1.3, 1.5, 2.0; RTL; 320 dp | never truncated; the Well has one height in every mode at each font scale; plate centre fixed (RA-155) | CA-B2-16, QA-013 | P2-14, P2-32, `shadow.wellHeightConstant` |
| lane | closed, unknown, armed without a reading, armed with an on-phone reading, Live on, withdrawn at foreground | per SP:129; `open` means armed (CH:217) | QA-020, RA-61 | jest + P2-41 |
| HR stale | strap out of range | heart entry gone within `LIVE_HR_MAX_AGE` (CH:226) | QA-005, RA-62 | `shadow.liveHrLiveness` + P2-40 + G11P |
| blurred or background | tab change, Home | 0 field frames and 0 clock callbacks; `live_mode` false; push demand false | QA-018, RA-59, RA-96 | jest + P2-39 + G11P Perfetto |
| reduced motion / battery saver / thermal | OS | stills / low tier within 1 s / fixed table | QA-010, QA-011, QA-012, QA-034..036, RA-102 | jest + G11e + G11P |
| 200% font; RTL; 320 dp; ≥ 600 dp | OS | as CH and SP; voice box below the plate at ≥ 1.5 | QA-013..016, QA-088 | G11e |
| account switch | logout, then B | none of A's taps, note, Live, request, push demand or stores; interim included | QA-019, RA-69, RA-95 | C-B2-T sweep |

## 2. Stress and boundary cases (write these RED first)
- **Carried from G1·B2 §2:** CTA storms; READY ordering; the settle and `begin()` re-arms; quiet-zone NaN and absent rects; the availability product.
- **Live off at t:**
  - 0 pushes start after t, judged on a monotonic clock;
  - `jest.setSystemTime(±1 h)` never re-enables a push;
  - a push already in flight may finish.
- **Demand storms:** `setPushDemand` toggled 100 times in 1 s → at most 1 `whr_` mint in flight, and 0 pushes after the last `false`.
- **Push failures:** 401 then 401 → refused. 403 `consent_*` → lane closed. A 429 or 5xx on `/watch/hr` → backoff with jitter and `Retry-After` honoured, never a tight loop.
- **Availability flapping** between ready and disconnected 10 times a second → `live_mode` packets are coalesced, and each one carries the effective mode.
- **`oneShot()` sample age:** limit − 1 s → returned; limit + 1 s → null and no number sent; a future-dated sample → null.
- **Heart mode at 2.0:** the explain line at its full budget (4/5 lines, SP:210), in RTL and at 320 dp.
- **The owed send** never answers → T_timeout ends Genesis and 0 start packets leave.

## 3. Findings

### New in round 3
**RA-153 · S2 · INTRODUCED · CH:188 against SP:99 · The note's wipe is keyed on the lane in the charter and on the grant in the spec.**
- What happens:
  - CH:188 wipes the stored note "when the verdict is `closed`".
  - SP:99 (r3, "the charter's rule") wipes it on grant `none` and holds it on `unknown`.
  - A person with a current grant whose lane is `closed{noOptIn}` (mood plus a note, no heart lane) loses the note at every hydrate under the charter, and keeps and sends it under the spec.
  - Invariant 11 (CH:290) ties the note to the grant.
- Fix: CH:188 reads "when the grant is `none`".
- Pin: `shadow.noteHeldUnderGrant.test.ts` (§5).
- TASKS: MB P2 · RA-153 · align C-P2-3's note wipe to the grant.

**RA-154 · S2 · INTRODUCED · SP:123 against CH:291 and B3 P5 CH:188 · The spec keeps "until the server confirms no consent".**
- What happens:
  - Under item 126, `superseded` leaves a newer grant standing, and `settleOwed()` resolves `clear`.
  - Read as written, SP:123 holds every session start for good on that phone.
  - CH:291 ("until the withdrawal is confirmed") and B3's port agree with each other.
- Fix: SP:123 reads "until `settleOwed()` resolves `clear` on any of the four confirmations".
- Pin: a `superseded` row in the sessionAdapter table (CH:206) → the start packets go.
- TASKS: UI P2 · RA-154 · the P2 owed row follows item 126.

**RA-155 · S2 · INTRODUCED · SP:32, :61-71, :79; fork F-R3-1 A (DS3 FORKS) · The fixed explain band is sized at font 1.0, and the spec does not carry the ruling yet.**
- What happens:
  - A reserves "8 + two `type.ui.meta` lines at font 1.0" [≈40] in every mode.
  - `session.heart.explain`'s budget is 4/5 lines at 2.0 (SP:210), and it is "never truncated".
  - At 1.3 and above, the pinned Well must grow in heart mode only. Its geometry then changes with the mode, and the plate, fixed in the scroll content (SP:63), sits partly under the pinned Well. That is B's clip, which A was chosen to avoid.
  - At H, SP:79 still says "geometry: fork F-R3-1", the zone table (SP:32) still shows `well.height` 56, and the D predictions (SP:67-71) are unchanged.
- Fix:
  - Apply A. The band is reserved at the current font scale in every mode: 8 + the heart line's line budget at that scale × the `ui.meta` line height.
  - Update SP:32, the H_free definition (SP:61) and the predictions.
  - P2-14 asserts that the Well has equal bounds across modes at each scale.
- Pin: `shadow.wellHeightConstant.test.ts` (§5), plus P2-14 and P2-32.
- TASKS: UI P2 · RA-155 · write F-R3-1 A into the P2 spec at every font scale.

**RA-156 · S2 · INTRODUCED · CH:222-223, :269, :276; SP:79 · The Health Connect branch of `oneShot()` is unreachable, and its sample has no age bound.**
- Unreachable:
  - The heart mode needs `reading: present` (CH:276).
  - With Live off, `restFallback.ts` never ticks (CH:222), so a Health Connect-only person never has a reading.
  - Heart also needs `¬live` (CH:276), so this person never sees the heart entry, and `oneShot()`'s Health Connect `readRecords` is dead code.
- No age bound: CH:223 bounds the strap's reading by DEC-087's limit, but "one Health Connect `readRecords`" has none. A sample hours old would be sent as the heart rate and choose the music.
- Fix:
  - the lane's `reading` fact gains "obtainable once": strap fresh, or Health Connect read granted and armed;
  - `oneShot()` returns a Health Connect sample only within `LIVE_HR_MAX_AGE` (or a named Health Connect limit), otherwise null, and no number is sent (`session.failure.noHeartRate`).
- Pin: `shadow.heartOneShotAge.test.ts` (§5), plus a `shadow.p2WellTotality` row: Health Connect only, armed, Live off → `heart`.
- TASKS: MB P2 · RA-156 · `oneShot()`'s Health Connect branch: reachability and an age bound.

**RA-157 · S2 · INTRODUCED · fork FK-B2-1 A (AR3 FORKS); CH:184, :195, :430 · The interim push demand has three gaps.**
- What happens:
  - v1's Live preference is not per account (RA-69 is fixed only in C-P2-3, CH:184). On a shared phone, B inherits A's Live on, and B's heart rate leaves the phone without B's choice (item 124).
  - It ignores availability. Pushes run with Spotify not `ready`, against DEC-201 RA-109 (owner, item 135).
  - Once C-P2-3 lands, two writers of `setPushDemand` race. The last write wins, so the interim's `true` can override the effective `false`.
  - The armed gate still covers grant and owed (CH:217).
- Fix:
  - the interim demand reads the Live preference only when its stored owner uid equals the session uid, and also requires availability `ready` when the playback adapter exposes it;
  - C-P2-3's PR deletes the interim wire in the same diff.
- Pin: `shadow.pushDemandSingleWriter.test.ts` (§5), plus an L1 row: A's Live on, logout, B signs in → demand false.
- TASKS: MB P2 · RA-157 · FK-B2-1 interim: per-uid Live, `ready`, one writer.

### Carried (status at H; FIXED only at G7/G9)
- **RA-93:** CLOSED in text (CH:186-190). Pin `shadow.noteNeedsGrant`, with the grant-fact binding (CS·B2).
- **RA-94:** CLOSED (item 116, then item 124).
- **RA-95:** CLOSED (CH:236-244).
- **RA-96:** CLOSED (CH:193-198).
- **RA-97:** CLOSED (P2-I A; CH:214; SP EDIT 11).
- **RA-109 and RA-111:** CLOSED (DEC-201, owner item 135). Residual of RA-111: RA-154.
- **RA-110:** overruled by AG4-B2-01 A.
- **RA-112:** superseded by RA-153.
- **RA-115:** CLOSED (CH:208-212, C-P2-1 abandon on `closed`).
- **RA-116 and RA-117:** CLOSED (P2-38..45; the SP G11P list).
- **RA-120:** CLOSED (CH:430-431, wiring order).
- **Open in code, charter-closed:** RA-51..69, RA-84, RA-85, RA-87, RA-100 (C-P2-6), RA-102, RA-103, RA-107 (ruling 120).
- **RA-66:** charter-closed (CH:180-182).
- **RA-91:** S0, PRE-EXISTING, carried by C-P4-0. Not re-read at H. It reaches the owner under /review-pr step 4 and /page G13.

## 4. Required captures
- **jest:**
  - §5 here, plus the round-1 and round-2 proposed tests;
  - the sessionAdapter table at CH:206, with a `superseded` row;
  - the lane rows at CH:218-225;
  - `shadow.healthReadGateCoverage`.
- **G11e, lab, fake ports, manifest naming the AVD, API level and GPU renderer (DEC-192):**
  - P2-01..45, with P2-05's auto-open log and P2-14 at 1.0, 1.3, 1.5 and 2.0;
  - P2-39 gfxinfo;
  - P2-45's send log.
- **Cutover G11e, staging:** the settle in airplane mode (RA-60); `am kill` (RA-58); `[live_mode]` after a reconnect in the background (RA-96); the note under `unknown` (RA-93).
- **Owed after 2026-12-18, emulator only:** the account switch with a grant; a withdrawal at foreground.
- **G11P:** frame timing; thermal; the 10-minute soak; the leak loop; BLE heart and Live on the owner's own heart rate, with no vibration across pushes; strap removal → heart gone; Live off for 10 minutes → 0 `/watch/hr`; the Spotify temporary path; a cold start.

## 5. Proposed tests
The round-1 sources (G1·B2 §5) and the round-2 source (CS·B2: `shadow.heartNeedsGrant`) stand. Add these five:

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.noteHeldUnderGrant.test.ts
// RA-153 (S2, INTRODUCED) · OD-10, invariant 11 (CH:290): the note follows the grant, never the lane verdict.
// CH:188 wipes the note on lane `closed`; SP:99 wipes it on grant `none`. A current grant with the lane closed{noOptIn}
// (or unknown) keeps the note, and it rides the commit. Only the bindings `setGrant` and `setLaneVerdict` (the
// C-P2-3/C-P2-4 adapters) and the module paths may adapt. RED until the adapters exist.
export {};
import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));
const MARKER = 'note-marker-153';

function load() {
  jest.resetModules();
  mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
  return {
    authSession: require('../auth/session').authSession,
    store: require('../state/store').store,
    setTextPrompt: require('../state/cold/emotionSlice').setTextPrompt,
    services: require('../experience/playback/playbackServices'),
    health: require('../app/adapters/healthStateAdapter') as {
      setGrant: (g: 'current' | 'none' | 'unknown') => void;
      setLaneVerdict: (v: 'open' | 'closed:withdrawn' | 'closed:noOptIn' | 'unknown') => void;
    },
  };
}
const notes = () => (mockServer.receivedOn('emotion_update') as Array<{ textPrompt?: string }>).map((p) => p.textPrompt ?? '');

describe('shadow · RA-153 · the note follows the grant, not the lane', () => {
  it.each(['closed:noOptIn', 'unknown'] as const)('grant current, lane %s: the note is kept and sent', async (lane) => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.health.setGrant('current');
    w.health.setLaneVerdict(lane);
    w.store.dispatch(w.setTextPrompt(MARKER));
    w.services.kokoSocket.connect(); mockServer.flush();
    w.services.playbackSocket.requestPlaylist();
    expect(notes()).toContain(MARKER);
    w.services.kokoSocket.disconnect();
  });

  it('control: grant none, lane open: nothing carries the note', async () => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.health.setGrant('none');
    w.health.setLaneVerdict('open');
    w.store.dispatch(w.setTextPrompt(MARKER));
    w.services.kokoSocket.connect(); mockServer.flush();
    w.services.playbackSocket.requestPlaylist();
    expect(notes().length).toBeGreaterThan(0);
    expect(notes().join('|')).not.toContain(MARKER);
    w.services.kokoSocket.disconnect();
  });
});
```

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.pushDemandSingleWriter.test.ts
// RA-157 (S2, INTRODUCED) · FK-B2-1 A, item 124, CH:195, :220: exactly one production module writes the lane's push demand,
// outside src/health. Before C-P2-3 it is the interim in prodBootstrap.ts; once effectiveLiveMode.ts exists, the one
// writer imports it (the interim is gone). Static over the production sources. RED until L1 lands.
export {};
import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, parseSource, readSource, moduleSpecifiers } from '../testing/guards/sourceFiles';

const prod = walkSources(SRC_ROOT).filter((f) => !isTestFile(f) && !f.split(path.sep).includes('lab'));
function callsSetPushDemand(file: string): boolean {
  let hit = false;
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'setPushDemand') hit = true;
    ts.forEachChild(n, visit);
  };
  visit(parseSource(readSource(file), file));
  return hit;
}

describe('shadow · RA-157 · one writer of the push demand', () => {
  it('vacuity: the lane exposes setPushDemand', () => {
    const lane = path.join(SRC_ROOT, 'health', 'healthLane.ts');
    expect(fs.existsSync(lane)).toBe(true);
    expect(readSource(lane)).toContain('setPushDemand');
  });

  it('exactly one production caller, never under src/health', () => {
    const callers = prod.filter(callsSetPushDemand);
    expect(callers).toHaveLength(1);
    expect(callers[0].split(path.sep)).not.toContain('health');
  });

  it('the writer is the interim before C-P2-3, and the effective mode after it', () => {
    const [writer] = prod.filter(callsSetPushDemand);
    const effective = path.join(SRC_ROOT, 'app', 'adapters', 'effectiveLiveMode.ts');
    if (fs.existsSync(effective)) {
      expect(moduleSpecifiers(readSource(writer), writer).some((m) => /effectiveLiveMode$/.test(m))).toBe(true);
    } else {
      expect(path.basename(writer)).toBe('prodBootstrap.ts');
    }
  });
});
```

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.heartOneShotAge.test.ts
// RA-156 (S2, INTRODUCED) · items 116 and 124, CH:223: a heart press sends a heart rate only if it is recent. oneShot()'s
// Health Connect branch has no age bound in the charter. Only `createLiveHrLane`, its `hc`/`now` injections and the
// limit's export name may adapt. RED until C-P2-4 (L1) lands.
export {};
import { createLiveHrLane } from '../health/liveHr';
import { LIVE_HR_MAX_AGE_MS } from '../health/liveHrLimits';

const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);
const lane = (bpm: number, at: number) =>
  createLiveHrLane({ now: () => NOW, hc: { latestHeartRate: async () => ({ bpm, at }) }, strap: null } as any);

describe('shadow · RA-156 · a one-shot Health Connect reading is recent or absent', () => {
  it('inside the limit: returned', async () => {
    await expect(lane(64, NOW - LIVE_HR_MAX_AGE_MS + 1_000).oneShot()).resolves.toBe(64);
  });
  it.each([
    ['older than the limit', NOW - LIVE_HR_MAX_AGE_MS - 1_000],
    ['in the future', NOW + 60_000],
    ['not a time', Number.NaN],
  ])('%s: null, so no number is sent', async (_l, at) => {
    await expect(lane(64, at).oneShot()).resolves.toBeNull();
  });
});
```

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.wellHeightConstant.test.ts
// RA-155 (S2, INTRODUCED) · F-R3-1 A, CA-B2-16, P2-32: the Well reserves its explain band in every mode at every font scale,
// so a mode change never resizes the pinned Well and the plate never sits under it. Only the pure helper's name and
// argument shape may adapt. RED until P2's layout exists.
export {};
import { wellHeight } from '../pages/P2/layout/useSessionLayout';

const MODES = ['none', 'commit', 'heart', 'liveSentence', 'providerNotice'] as const;

describe('shadow · RA-155 · one Well height per window, locale and font scale', () => {
  it.each([1.0, 1.3, 1.5, 2.0])('font %s', (fontScale) => {
    for (const locale of ['en', 'he'] as const) {
      for (const windowWidth of [320, 360, 600]) {
        const hs = MODES.map((mode) => wellHeight({ mode, fontScale, locale, windowWidth }));
        expect(new Set(hs).size).toBe(1);
        expect(hs[0]).toBeGreaterThan(0);
      }
    }
  });
  it('the band grows with the font scale, so the heart line fits without truncation', () => {
    expect(wellHeight({ mode: 'heart', fontScale: 2.0, locale: 'en', windowWidth: 360 }))
      .toBeGreaterThan(wellHeight({ mode: 'heart', fontScale: 1.0, locale: 'en', windowWidth: 360 }));
  });
});
```

## 6. False-green traps
- **Carried:** every trap in G1·B2 §6.
- A lane test that never toggles Live, or that toggles it only through the stored preference, misses item 124's demand.
- An effective-mode test run with the interim wire still present (RA-157).
- A Health Connect fake whose samples default to "now" (RA-156).
- A P2 layout test or capture at font 1.0 only (RA-155).
- A note test that varies only the grant, never the lane (RA-153).

## 7. NOT VERIFIED
- RA-93, RA-96, RA-58, RA-60: the cutover G11e rows.
- RA-61 and RA-51: owed after 2026-12-18, on the emulator only.
- RA-62, frame timing, Perfetto and BLE: G11P.
- RA-157 on a device: an L1 build, with Live off on B after A's Live on, → 0 `/watch/hr` in the release network log. Needs a G11P or cutover capture.

QA P2: CHANGES (RA-153, RA-154, RA-155; rows RA-156, RA-157). No S0 or S1 is INTRODUCED or EXPOSED.
=== END ===

=== BEGIN B2/P2 G4 cosign r3 ===
Delta: AR3 B2/P2 EDITs 1–37 and DS3 B2/P2 EDITs 1–24, against CS·B2's RA-109..121.
- **Round-2 findings:**
  - RA-109: CLOSED (CH:193, :276-278; SP:73, :79, :84). The owner ruled it (DEC-201, item 135).
  - RA-110: overruled (AG4-B2-01 A; CH:253; SP:111; P2-05).
  - RA-111: CLOSED (CH:202, :260; SP:123).
  - RA-112: superseded by RA-153.
  - RA-115: CLOSED (CH:208-212; C-P2-1's abandon).
  - RA-116: CLOSED (P2-38..44).
  - RA-117: CLOSED (SP G11P list).
  - RA-120: CLOSED (CH:430-431).
- **State coverage of the r3 changes:**
  - Covered: item 124's split (P2-45), the armed verdict (SP:129), the owed send bound (CH:201) and AG4-B2-01 A (P2-05).
  - Not covered: RA-153 (the note under grant current ∧ lane closed has two results), RA-154 (owed + `superseded` has two results) and RA-155 (heart mode at 1.3 and above has no defined geometry; F-R3-1 A is not applied in SP).
- **Rows that fail no line:** RA-156 and RA-157.

G4-cosign P2: REVISE @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (RA-153, RA-154, RA-155)
=== END ===

=== BEGIN B2/P3 G1 brief-resilience ===
# P3 · Playing, Up Next and the strip: G1 resilience brief, round 2 (B2) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
B2 §0 (P2 brief) applies.

## 1. State matrix
| State | Expected | QA | Proof tier |
|---|---|---|---|
| playing / paused | glyph from the command's result | QA-125, RA-89 | jest |
| connecting | placeholder; ProgressText after 400 ms | QA-001, QA-009 | jest + G11e |
| cover retrying / cover failed | bounded backoff with jitter; `playing.coverFailed.body`/`.retry`, `strip.coverFailed` (CH:95); pause only per `coverFailureCommand` | QA-129, CMP-010, RA-98 | `shadow.coverFailure` + P3-26 |
| foreign | no transport, no metadata, never paused | QA-104 | jest + G11P |
| disconnected / notInstalled / needsSignIn / noProvider | Reconnect is non-interactive; `PlaybackPort.openStoreListing()` with no item (CH:37-39); no-provider view `provider:'none'` | QA-122, CMP-035, CMP-008, RA-53, RA-72, RA-101 | `shadow.p3NoImplicitAuthorize`, `shadow.p3Availability`, `shadow.storeListingNoItem` |
| nothing playing | controls hidden with the reason | QA-133, QA-002 | jest |
| end of set → More | offered only while `moreLikeThis.available`; `request()` runs SessionPort's commit, so the item-119 gate applies (CH:37, :92); in flight / served / failed (offline, generic, owed send failed, timeout) each drawn on P3 (RA-158) | CMP-034, RA-78 | `shadow.p3MoreOutcome` + P3-09 |
| end of set, offline | `playing.more.offline`, no button | | P3-17 |
| end-of-queue in v2 | `requestMore` gated on `autoContinue` false: 0 `request_playlist` (CH:54) | CMP-034 | C-P2-3 table rows {More, end-of-queue} |
| pushed set refused | queue, cursor and setAims unchanged | QA-175p, RA-54 | `shadow.pushedSetHeld` |
| Live arrival in the foreground | atomic art; text within 150 ms | QA-128, RA-92 | jest + G11e |
| restricted controls | out of the a11y tree; `toggle` lab-only until C-P3-5 pins the SDK field (CH:31-32) | QA-021, RA-104 | render test + TalkBack |
| Up Next | the now-playing row pinned above the scrolling rows when it carries the attribution (CA-B2-19) | DEC-099, RA-77 | upNextModel + G8 |
| position | clamped; monotonic; stops on blur, under P4's modal and in the background (CH, RA-118) | QA-131, QA-018 | `shadow.positionClock` |
| strip on P3 | `showsNowPlaying: true` hides it (R-P3-1) | | composition-root strip test |
| listening events | none built; 0 `playback_event` and 0 `track_skipped` | H-B2-1, CA-B2-17 | `shadow.b2Closures` |
| account switch; reduced motion; battery saver; fonts; RTL; widths | as G1·B2 | QA-019, QA-010..016 | sweep + G11e |

## 2. Stress and boundary cases
- **Carried:** G1·B2 P3 §2.
- **More:**
  - a double press → 1 commit;
  - More while P2 is generating → one latch, with the outcome shown on P3;
  - the owed send times out at T_timeout → `failed` on P3, with the action offered again.

## 3. Findings
**RA-158 · S2 · INTRODUCED · CH:37, :92 (E-P3-3) against SP:75, :145 · More like this has no outcome state on P3.**
- What happens:
  - `request(): void` runs SessionPort's commit path, whose failures (offline, generic, an owed send that failed or timed out) render in P2's voice box.
  - The person is on P3 and sees a dead press.
  - SP:75 still describes the page reading the cold lane's intent, not `PlaybackPort.moreLikeThis`. DS3 made no P3 edit for E-P3-3.
- Fix:
  - `request()` resolves an outcome (`started | failed{kind}`);
  - P3's end-of-set row shows busy while in flight, the failure line plus the action again on `failed`, and the new set on served;
  - SP:75 names `PlaybackPort.moreLikeThis`;
  - P3-09 captures in flight and failed.
- Pin: `shadow.p3MoreOutcome.test.ts` (below).
- TASKS: UI P2 · RA-158 · P3 More: outcome states and the port shape.

**Carried:**
- RA-53, RA-54, RA-71, RA-72, RA-75, RA-77, RA-78, RA-79, RA-88, RA-89, RA-92, RA-98, RA-101, RA-104: charter-closed.
- RA-118 and RA-119: CLOSED.
- RA-70 and RA-86: moot under item 117.

## 4. Required captures
- **jest:** as G1·B2 P3 §4, plus `shadow.p3MoreOutcome` and the CA-B2-19 pinned-row test.
- **G11e:** P3-01..26, with P3-09 in flight and failed.
- **Cutover:** GET SPOTIFY FREE with no set (the ActivityManager START line).
- **G11P:** as G1·B2, plus a cover cap reached on a foreign track (no pause).

## 5. Proposed tests
The round-1 sources stand. New:

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.p3MoreOutcome.test.ts
// RA-158 (S2, INTRODUCED) · E-P3-3, CMP-034, item 119: P3's More like this always reaches a terminal outcome P3 can draw.
// request() delegates to SessionPort's commit; a failed commit (offline, an owed withdrawal that failed or timed out) must
// come back to P3, never only to P2's voice box. Only `createPlaybackAdapter`, its `session` injection and the outcome
// names may adapt. RED until C-P3-1/E-P3-3 land.
export {};
import { createPlaybackAdapter } from '../app/adapters/playbackAdapter';

const sessionThat = (result: unknown) => ({ commit: jest.fn(async () => result), taps: () => [], live: () => false } as any);
const view = { endOfSet: true, intentMatches: true };

describe('shadow · RA-158 · More like this never dead-ends on P3', () => {
  it.each([
    [{ kind: 'failed', reason: 'offline' }, 'failed'],
    [{ kind: 'failed', reason: 'withdrawalOwed' }, 'failed'],
    [{ kind: 'failed', reason: 'timeout' }, 'failed'],
    [{ kind: 'started', reqId: 7 }, 'started'],
  ])('a commit answering %j resolves %s, and the action is offered again after a failure', async (commit, want) => {
    const session = sessionThat(commit);
    const port = createPlaybackAdapter({ session, view } as any);
    await expect(port.moreLikeThis.request()).resolves.toMatchObject({ kind: want });
    expect(session.commit).toHaveBeenCalledTimes(1);
    if (want === 'failed') expect(port.moreLikeThis.available).toBe(true);
  });

  it('single-flight: a second press while the first runs sends nothing', async () => {
    let release!: (v: unknown) => void;
    const session = { commit: jest.fn(() => new Promise((r) => { release = r; })), taps: () => [], live: () => false } as any;
    const port = createPlaybackAdapter({ session, view } as any);
    const first = port.moreLikeThis.request();
    await port.moreLikeThis.request();
    release({ kind: 'started', reqId: 1 });
    await first;
    expect(session.commit).toHaveBeenCalledTimes(1);
  });
});
```

## 6. False-green traps
- **Carried:** G1·B2 P3 §6.
- A More test that checks only that `request_playlist` was emitted, never what P3 shows after a failure.

## 7. NOT VERIFIED
- RA-53, RA-70 and RA-79 on a device: G11P.
- CMP-010's terminal state: compliance.
- The PlayerRestrictions field names at the pinned SDK (C-P3-5).

QA P3: CHANGES (RA-158)
=== END ===

=== BEGIN B2/P3 G4 cosign r3 ===
Delta: AR3 B2/P3 EDITs 1–11 and DS3 B2/P3 EDITs 1–10.
- **Round-2 findings:** RA-118 CLOSED (CH positionClock; SP EDIT 4). RA-119 CLOSED (CH:95, :117; SP:126-127).
- **State coverage of the r3 changes:**
  - Covered: E-P3-4 (`toggle` lab-only), R-P3-1, R-P3-2, CA-B2-17 and CA-B2-19.
  - Not covered: E-P3-3. SP has no state for More's outcomes, and SP:75 describes a different mechanism (RA-158).

G4-cosign P3: REVISE @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (RA-158)
=== END ===

=== BEGIN B2/P4 G1 brief-resilience ===
# P4 · Receipt: G1 resilience brief, round 2 (B2) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
B2 §0 (P2 brief) applies.

## 1. State matrix
| State | Expected | QA | Proof tier |
|---|---|---|---|
| full, music-only | bars from validated aims | QA-135 | jest + G11e |
| readings-shaped | coarse words only; no scalar bar, no brightness | QA-177p, RA-56 | `shadow.aimsNoVital` |
| display rule | Why and confidence: grant current ∧ estimate-shaped (≡ `confidenceWord !== null`) ∧ `whyKey ∈ Map`; readings line: grant current ∧ `shapedByReadings`; fail closed on `unknown` (CH EDIT 8) | QA-020, RA-113 | receiptModel {current, none, unknown, mid-view flip} × {estimate, heart, music-only} |
| heart basis | readings line shown, no Why, no brightness | RA-121 | P4-18 |
| favorites / familiar | owner only while the codes arrive (FK-B2-2 A); absent once OPS-587's PR lands (item 137) | CMP-018, REG-082 | receiptModel + an OPS-587 backend test (RA-160) |
| partial; buffered payload written before C-P4-1 | each block it cannot prove is omitted | QA-004, QA-094, RA-121 | P4-19 + backend buffered test |
| stale (incl. after logout) | Item only | QA-005, QA-019 | jest |
| malformed, prototype keys, invalid aims | omitted; no NaN width | QA-146, QA-147, RA-80, RA-81 | seeded fuzz |
| manageHc | `openHcPermissions()` through HealthStatePort; no page imports `react-native-health-connect` | CMP-070 | b2Closures + G9/G11 target check |
| fonts; RTL; widths; modal ×50 | as G1·B2 | QA-013..016, QA-103, QA-136 | static + G11e + route fixture |

## 2. Stress and boundary cases
- Carried from G1·B2 P4 §2.
- `confidenceWord` present with no grant → no word and no Why.
- `basis: 'favorites'` on a set from a non-owner account → never drawn.

## 3. Findings
**RA-160 · S3 · INTRODUCED · SP:107 against CH:52-53 (FK-B2-2 A); DEC-194:327 (item 137) · The spec names a mechanism the ruled fork does not build, and the texts omit item 137.**
- What happens:
  - SP:107 shows `.familiar` "through the adapter's owner-only fact, the charter's mechanism". FK-B2-2 A builds no mechanism: only the owner's sets carry the code (item 34).
  - Item 137 then turns the taste model off by a code PR. The scribe reads it as both lines vanishing once that PR lands (DEC-194:336).
- Fix:
  - SP:107 reads "by construction (FK-B2-2 A)";
  - CH:52-53 and SP:81, :119 cite item 137: after OPS-587's PR, neither code is emitted.
- Pin: in OPS-587's PR, a backend ready-payload test: no `basis: 'favorites'` and no `kind: 'familiar'`.
- TASKS: UI P3 · RA-160 · P4 owner-only wording and item 137.

**Carried:**
- RA-56: charter-closed. NOT VERIFIED on `tempoBand`.
- RA-80 and RA-81: charter-closed.
- RA-113 and RA-121: CLOSED.
- RA-91: S0, PRE-EXISTING (C-P4-0).

## 4. Required captures
- jest and backend as G1·B2 P4 §4, plus P4-18 and P4-19.
- G11e: P4-01..19.
- G11P: a real receipt and its link-back.

## 5. Proposed tests
The round-1 source (`backend/tests/shadow.aimsNoVital.test.js`) stands.

## 6. False-green traps
- Carried.
- An owner-only test run only on the owner's own fixture.

## 7. NOT VERIFIED
- RA-56: `tempoBand` on a heart set. Needs the security-auditor and the regulatory-researcher.
- RA-91: the hosted log. Needs the security-auditor.
- CMP-070's exact target: needs G9/G11.

QA P4: OK (row RA-160)
=== END ===

=== BEGIN B2/P4 G4 cosign r3 ===
Delta: AR3 B2/P4 EDITs 1–10 and DS3 B2/P4 EDITs 1–10.
- **Round-2 findings:**
  - RA-113: CLOSED (CH EDIT 8; SP EDITs 1–2; DEC-201, owner).
  - RA-121: CLOSED (SP P4-18, P4-19; buffered row).
- **State coverage:** every r3 state is drawn. RA-160 is a text row and fails no line.

G4-cosign P4: SIGN @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (row RA-160)
=== END ===

=== BEGIN B2/P7 G1 brief-resilience ===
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
=== END ===

=== BEGIN B2/P7 G4 cosign r3 ===
Delta: AR3 B2/P7 EDITs 1–11 and DS3 B2/P7 EDITs 1–7.
- **Round-2 findings:** RA-114 CLOSED (CH:70; SP:72, :116 P7-26; DEC-201).
- **State coverage:**
  - Covered: E-P7-2's owed state (SP:63, P7-24) and CA-B2-21's listing (fixture with and without a model).
  - Rows that fail no line: RA-159 and RA-161.

G4-cosign P7: SIGN @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (rows RA-159, RA-161)
=== END ===

=== BEGIN B3/P5 G1 brief-resilience ===
# P5 · Consent: G1 resilience brief, round 2 (B3) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

This replaces my wave-1 section (G1·B3) and takes in CS·B3. It holds B3's section S for all five pages. Inputs: CH and SP at H, AR3 and DS3 B3 parts, DEC-194 items 112–140, DEC-203, and forks FK-B3-1 A and FK-B3-2 B. Bare ids are B3's.

## S. Shared base (status)
- RA-94 (epoch), RA-95 (port contract, CH:147-158), RA-96 (bounds), RA-97, RA-98, RA-99, RA-135 (open guard, now on the disclosure Dialogs too, RA-150), RA-140, RA-142: adopted. Pins owed (G1·B3 §S).
- B3X-3 (CH:176-192): rule 3 now gates the lane's push start and `lane.oneShot()`. Rule 4: `clear` on the four confirmations.

## 1. State matrix
| QA | State | Expected | Pin or capture |
|---|---|---|---|
| QA-P5-01 | checking | 400 ms, then ProgressText; the owed call first; `superseded` → `ready` → `proceed`, no modal (CH:431) | consentModel bound row; P5-03, P5-15 |
| QA-P5-02 | ready | renders nothing | consentPortContract |
| QA-P5-03 | long document | scrolls; the pair stays visible | P5-09 |
| QA-P5-04 | consent_stale | renew framing from the machine, whatever the route's intent (AG4-B3-02) | consentModel; P5-02, P5-05 |
| QA-P5-05 | submit_error | Decline + Try again, equal geometry; Try again re-reads with 0 grant POSTs; renew erase line only when entered from `consent_stale` (CH:438-443) | CH:357 row; P5-05 |
| QA-P5-06 | Agree's answer | 2xx recorded / the app's typed refusal / anything else ambiguous (RA-163) | `shadow.backAfterAmbiguous` RA-163 cases |
| QA-P5-07 | declining | the marker first, then one compensating call; four confirmations → `declined`, otherwise `decline_error` and the marker kept (CH:447-448) | `shadow.owedWithdraw` (CS·B3) |
| QA-P5-08 | Back or Close after an unanswered Agree | from submit_error or the question state: the same compensating path as Decline, never a bare `declined` (RA-162) | `shadow.backAfterAmbiguous` |
| QA-P5-09 | slow / hung | ProgressText at 400 ms; 30 s bound; a late 201 dropped by epoch; a late grant on the server recorded as nothing (tombstone) | consentModel + `shadow.consentCompensate` cases 1–2 |
| QA-P5-10 | server lock down (FK-B3-1 A) | grant and compensate answer 503 and write nothing; the marker stays; check_error / submit_error | `shadow.consentLockFailsClosed` |
| QA-P5-11 | two devices (item 126) | a newer grant answers `superseded`; the flag goes and the grant stands | `shadow.consentCompensate` cases 3 and 7; X-3 two emulators |
| QA-P5-12 | renewal compensation (item 127) | the taste kept; readings and baseline erased; the renew line true in every branch (RA-169) | case 4 + G12F truth check |
| QA-P5-13 | preview_only | Back and Close → `unavailable` | P5-08 |
| QA-P5-14 | account switch / process death | modal removed → `unknown`; the marker survives | consentPortContract; X-3 `am kill` |
| QA-P5-15 | reduced motion / battery saver | no loops | `-LM`, `-DB` |
| QA-P5-16 | 200% font; RTL; 320; ≥ 600; landscape | as G1·B3 | P5-01, P5-11..14 |

## 2. Stress and boundary cases
- **Carried:** G1·B3 P5 §3.
- **Interleaving:** `Promise.all([grant(new), compensate(old)])` 20 times → the newer grant always stands, and no tie reads as withdrawn.
- **Lock TTL:**
  - a lock held past its TTL is never released by the old holder (the release checks the token);
  - Redis down → 503 and 0 writes, in `NODE_ENV=test` too.
- **Tombstone timing:**
  - the TTL is at least 2 × the server's request timeout;
  - a grant arriving after a compensate with the same requestId → nothing recorded;
  - the same tombstone written twice → one row (a unique {userId, requestId}).
- **Back paths:** Back during submitting → `unknown` (the Agree stands). Back in submit_error → compensates. Back after Try again → compensates.

## 3. Findings
**RA-162 · S0 · INTRODUCED · CH:451-455 (Back), CH:448; SP:198 ("—" for back in submit_error), SP:195 · Back or Close after an unanswered Agree records a refusal while the grant stands on the server.**
- What happens:
  - CH maps Back "with the question shown" to `declined`, and SP leaves back undefined in `submit_error`.
  - RA-145's rule (CH:448) covers only Decline. So Agree on a flaky network, then `submit_error`, then system Back settles `declined` with no compensating call. A grant already recorded, or still in flight, stands.
  - The same happens after Try again re-reads no grant and returns to the question state.
  - The result is a consent the person refused, recorded in production, with no marker to retry. This is RA-145's outcome through the most common gesture.
- Fix:
  - After an Agree whose answer was not received in this presentation, Back and Close in `submit_error` or a question state take the `declining` path: the marker first, then one compensating call.
  - The modal leaves at once (CMP-111). The adapter finishes under the epoch and settles `declined` on a confirmation, or `unknown` with the marker kept.
  - SP:198 states it.
- Pin: `shadow.backAfterAmbiguous.test.ts` (below), plus consentModel rows.
- TASKS: MB P0 · RA-162 · Back and Close after an unanswered Agree compensate.

**RA-163 · S1 · INTRODUCED · CH:448 ("answer was not received"); fork FK-B3-1 A (fails closed with 503) · "Answer received" is undefined for a 5xx.**
- What happens:
  - FK-B3-1 A makes 503 a deliberate "nothing written" answer.
  - The edge (502, 503 or 504) can also answer after the app has written the grant.
  - A client that treats any 503 as received and not recorded then lets a plain Decline leave a recorded grant (RA-145's outcome).
- Fix: only a 2xx with the outcome, or a 4xx/5xx carrying the app's typed JSON code (e.g. the lock's), counts as received. Every other status or body (HTML, empty, an untyped 5xx, a network error, a timeout) is ambiguous.
- Pin: `shadow.backAfterAmbiguous.test.ts`, RA-163 cases.
- TASKS: MB P1 · RA-163 · classify grant answers; typed codes only.

**RA-164 · S2 · INTRODUCED · fork FK-B3-1 A; `backend/tests/helpers/realRedis.js:9-14,56-65`; CS·B3's `shadow.consentCompensate` (it mocks `getRedis` null) · The lock has no proof that runs in CI, and the harness pushes toward failing open.**
- What happens:
  - The real-Redis lane is skipped unless `REDIS_TEST_URL` is set ("developer machine only").
  - Every consent suite that mocks `getRedis` to null turns red once the lock fails closed. The easy fix is a test-env bypass, which leaves the lock untested.
  - My own round-2 source would answer 503 in every case.
  - No rule requires the release to check the holder's token.
- Fix:
  - a CI test that fails closed with a null Redis in `NODE_ENV=test`;
  - the compensate suite moves to the real-Redis lane, its output pasted with `REQUIRE_REAL_REDIS=1`;
  - suites that need a lock inject a stateful fake (SET NX PX, token-checked release);
  - the release compares the token (one atomic compare-and-delete).
- Pin: `shadow.consentLockFailsClosed.test.js` and the revised `shadow.consentCompensate.test.js` (below).
- TASKS: BE P2 · RA-164 · the consent lock's tests and token release.

**RA-165 · S2 · INTRODUCED · fork FK-B3-2 B; CH:388-390; `backend/tests/accountDeletionConsentMark.integration.test.js:289` (the cascade is parsed from erasure.js) · Three tombstone rules are missing.**
- The TTL is "from the longest request lifetime", but nothing bounds that lifetime unless the server sets its request timeout.
- No guard makes a new userId collection join the deletion cascade or a named retained list. A tombstone left after deletion is "a purge that leaves a document", bounded by its TTL.
- An idempotent write needs a unique {userId, requestId} index (T5, owner (b)).
- Fix: the PR that builds it sets `server.requestTimeout`, TTL ≥ 2 × it, the unique index, and the cascade or retained placement (RR317-9).
- Pin: `shadow.userDataCascade.test.js` (below).
- TASKS: BE P2 · RA-165 · tombstone TTL, index and cascade guard.

**RA-169 · S2 · INTRODUCED · SP renew-line row (DS3 B3/P5 EDIT 23: "true whether or not the grant was recorded"); CH:379-381 · The renew erase line is false in three of the four branches.**
- `consent.error.submit.renew` says that Don't agree now "also deletes the readings and baseline".
- `notRecorded`, `alreadyWithdrawn` and `superseded` write and purge nothing (CH:379-381). So the line is false whenever the renew grant did not land.
- Fix: the owner rules at M4 (OPS-588). Either the server erases the earlier-period readings on a renewal Decline in every branch, or the line is conditional.
- Pin: a `shadow.consentCompensate` renewal `notRecorded` case, written to the ruling; the G12F truth check names it.
- TASKS: REG P2 · RA-169 · the renew line in each branch (OPS-588).

**Carried:**
- RA-128: CLOSED in text (CH:185-189, :447; SP:98-100).
- RA-145: Decline path CLOSED (CH:388, :448; SP:99). Open through RA-162 and RA-163.
- RA-147, RA-148 and RA-149: CLOSED.
- RA-129, RA-130, RA-132, RA-133, RA-134, RA-137, RA-138: adopted, pins owed.
- RA-100..103: adopted.

## 4. Required captures
- **jest and backend:**
  - `shadow.consentPortContract`;
  - `shadow.owedWithdraw` (CS·B3 source);
  - `shadow.backAfterAmbiguous`;
  - `shadow.consentLockFailsClosed` (CI);
  - `shadow.consentCompensate` (real-Redis lane, output pasted);
  - `shadow.userDataCascade`;
  - `shadow.consentHashLockstep`;
  - `consentTextLockstep`;
  - the consentModel rows at CH:514-522 plus RA-162's.
- **G11e (lab, fake port):** P5-01..15, with P5-05's Try again log and a back in `submit_error`.
- **X-3 (held branch head, no Agree before M4):** a seeded flag and relaunch; two emulators (`superseded`).
- **X-3, M4 head:** a held grant POST on a throttled proxy, then Back (RA-162), then the late delivery → not granted.
- **G11P:** `ready` on the owner's grant only.

## 5. Proposed tests
CS·B3's `shadow.owedWithdraw` stands. Its `shadow.consentCompensate` source is superseded by the one below.

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.backAfterAmbiguous.test.ts
// RA-162 (S0, INTRODUCED), RA-163 (S1, INTRODUCED) · items 24, 112, 126, RA-145, CMP-111. Back or Close after an Agree
// whose answer was not received takes the compensating path (marker first, one call naming the request), never a bare
// `declined`. Only the app's typed answer counts as received. Real AuthSession and the consent adapter over FakeApi; the KV
// is a Map that outlives jest.resetModules. Only `configureConsentAdapter`, `grant`, `retryAfterAmbiguous`,
// `dismissAfterAmbiguous`, the result kinds, the typed code `consent_busy` and the module paths may adapt. RED until
// consentAdapter.ts exists.
export {};
import { FakeApi } from '../testing/api';

const A = { id: 'a'.repeat(24), displayName: 'A', email: 'a@example.invalid' };
const MARKER = `koko.consent.${A.id}.owedWithdraw`;
const device = new Map<string, string>();
const kv = {
  getString: (k: string) => device.get(k) ?? null,
  set: (k: string, v: string) => { device.set(k, v); },
  delete: (k: string) => { device.delete(k); },
};
const flush = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };
const grantPosts = (api: FakeApi) => api.log.filter((r) => r.method === 'POST' && r.path === '/api/consent');
const withdrawPosts = (api: FakeApi) => api.log.filter((r) => r.method === 'POST' && r.path === '/api/consent/withdraw');

async function launch(script: (api: FakeApi) => void) {
  jest.resetModules();
  const api = new FakeApi();
  script(api);
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  const { currentUserStore } = require('../auth/currentUser');
  await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
  currentUserStore.getState().setUser(A);
  const consent = require('../app/adapters/consentAdapter');
  consent.configureConsentAdapter({ kv });
  return { api, consent };
}
beforeEach(() => { device.clear(); });

describe('shadow · RA-162 · Back after an unanswered Agree compensates', () => {
  it('Back in submit_error: the marker is written, then one call naming the request', async () => {
    const w = await launch((api) => {
      api.on('POST', '/api/consent/withdraw').never();
      api.on('POST', '/api/consent').networkError();
    });
    await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'ambiguous' });
    const requestId = (grantPosts(w.api)[0]?.body as any)?.requestId;
    expect(typeof requestId).toBe('string');
    void w.consent.dismissAfterAmbiguous({ via: 'back' });
    await flush();
    expect(device.has(MARKER)).toBe(true);
    expect(withdrawPosts(w.api).map((r) => (r.body as any)?.compensates)).toEqual([requestId]);
  });

  it('Back from the question state after Try again read no grant: still one compensating call', async () => {
    const w = await launch((api) => {
      api.on('POST', '/api/consent/withdraw').reply(200, { outcome: 'notRecorded' });
      api.on('POST', '/api/consent').networkError();
      api.on('GET', '/api/consent/status').reply(200, { granted: false, staleVersion: false, currentVersion: 2 });
    });
    await w.consent.grant({ intent: 'connectHealth' });
    const requestId = (grantPosts(w.api)[0]?.body as any)?.requestId;
    await expect(w.consent.retryAfterAmbiguous()).resolves.toMatchObject({ kind: 'question' });
    await expect(w.consent.dismissAfterAmbiguous({ via: 'back' })).resolves.toMatchObject({ kind: 'declined' });
    expect(grantPosts(w.api)).toHaveLength(1);
    expect(withdrawPosts(w.api).map((r) => (r.body as any)?.compensates)).toEqual([requestId]);
    expect(device.has(MARKER)).toBe(false);
  });
});

describe("shadow · RA-163 · only the app's typed answer counts as received", () => {
  it.each<[string, (api: FakeApi) => void]>([
    ['an edge 502 with HTML', (api) => { api.on('POST', '/api/consent').reply(502, '<html>Bad gateway</html>' as any); }],
    ['a 503 with no typed code', (api) => { api.on('POST', '/api/consent').reply(503, {}); }],
    ['a 504 with an empty body', (api) => { api.on('POST', '/api/consent').reply(504, '' as any); }],
  ])('%s → ambiguous', async (_l, script) => {
    const w = await launch(script);
    await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'ambiguous' });
  });

  it("the server lock's typed 503 → not recorded; a later Back sends nothing", async () => {
    const w = await launch((api) => { api.on('POST', '/api/consent').reply(503, { error: 'consent_busy' }); });
    await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'notRecorded' });
    await w.consent.dismissAfterAmbiguous({ via: 'back' }).catch(() => undefined);
    expect(withdrawPosts(w.api)).toHaveLength(0);
    expect(device.has(MARKER)).toBe(false);
  });
});
```

```js
// backend/tests/shadow.consentLockFailsClosed.test.js
'use strict';
// RA-164 (S2, INTRODUCED) · FK-B3-1 A (fails closed), C-P5-6. With no Redis, in NODE_ENV=test as in production, the grant
// and the compensating call write nothing (no ConsentRecord row, no tombstone) and fail with the typed 503. Runs in CI.
// It also fails on a test-only bypass of the lock. Only `compensateWithdrawal`, the `requestId` option, the typed
// rejection shape (statusCode 503 or code `consent_busy`) and the tombstone collection name may adapt. RED until C-P5-6.
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;
jest.mock('../app/config/redis', () => ({ getRedis: () => null }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const consent = require('../app/services/privacy/consent');

const PURPOSE = consent.HEALTH_CONSENT_PURPOSE;
const typed503 = (e) => e && (e.statusCode === 503 || e.status === 503 || e.code === 'consent_busy');
jest.setTimeout(120000);
let mem;
beforeAll(async () => { mem = await MongoMemoryServer.create(); await mongoose.connect(mem.getUri(), { dbName: 'kokonada_consent_lock_shadow' }); });
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
let n = 0;
const seedUser = () => { n += 1; return User.create({ ssoProvider: 'google', ssoId: `sso-lock-${n}`, email: `lock${n}@example.invalid` }); };
const tombstones = () => mongoose.connection.db.collection('consenttombstones').countDocuments({});

describe('shadow · RA-164 · the consent lock fails closed', () => {
  it('grant with no Redis: a typed 503, 0 rows', async () => {
    const u = await seedUser();
    const err = await consent.recordConsent(u._id, { purpose: PURPOSE, dataCategories: ['heart_rate'],
      clientVersion: consent.CURRENT_CONSENT_VERSION, requestId: 'req-1' }).then(() => null, (e) => e);
    expect(typed503(err)).toBe(true);
    expect(await ConsentRecord.countDocuments({ userId: u._id })).toBe(0);
  });

  it('compensate with no Redis: a typed 503, 0 rows, 0 tombstones', async () => {
    const u = await seedUser();
    const err = await consent.compensateWithdrawal(u._id, { purpose: PURPOSE, compensates: 'req-1' }).then(() => null, (e) => e);
    expect(typed503(err)).toBe(true);
    expect(await ConsentRecord.countDocuments({ userId: u._id })).toBe(0);
    expect(await tombstones()).toBe(0);
  });
});
```

```js
// backend/tests/shadow.consentCompensate.test.js
'use strict';
// RA-145 (S0), RA-147, RA-164, items 118, 126, 127 · C-P5-6 under FK-B3-1 A and FK-B3-2 B. Supersedes the round-2
// source, which mocked Redis as null (the lock now fails closed there). Runs on the real-Redis lane (loopback, db 15);
// the evidence run sets REQUIRE_REAL_REDIS=1 and pastes the output into the PR. Cases 1-6 are the round-2 cases; case 7
// races a newer grant against a compensation under the lock. Only `compensateWithdrawal`, the `requestId` option, the
// outcome names and `ConsentRecord.latestFor`'s call shape may adapt.
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
let mockClient = null;
jest.mock('../app/config/redis', () => ({ getRedis: () => mockClient }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { describeRealRedis, openTestRedis, flushTestDb } = require('./helpers/realRedis');
const User = require('../app/models/User');
const BiometricLog = require('../app/models/BiometricLog');
const ConsentRecord = require('../app/models/ConsentRecord');
const { RewardEvent } = require('../app/models/RewardEvent');
const { PersonalWeights } = require('../app/models/PersonalWeights');
const consent = require('../app/services/privacy/consent');

const PURPOSE = consent.HEALTH_CONSENT_PURPOSE;
const grant = (userId, requestId) => consent.recordConsent(userId, {
  purpose: PURPOSE, dataCategories: ['heart_rate'], clientVersion: consent.CURRENT_CONSENT_VERSION, requestId,
});
const compensate = (userId, requestId) => consent.compensateWithdrawal(userId, { purpose: PURPOSE, compensates: requestId });
const isGranted = async (userId) => (await ConsentRecord.latestFor(userId, PURPOSE))?.status === 'granted';
const tick = () => new Promise((r) => setTimeout(r, 5));
const HOUR = 3600 * 1000;
jest.setTimeout(180000);

describeRealRedis('shadow · C-P5-6 · the compensating withdrawal under the lock', (url) => {
  let mem;
  beforeAll(async () => {
    mockClient = await openTestRedis(url);
    mem = await MongoMemoryServer.create();
    await mongoose.connect(mem.getUri(), { dbName: 'kokonada_consent_compensate_shadow' });
  });
  afterAll(async () => { await mongoose.disconnect(); await mem.stop(); await mockClient.quit(); mockClient = null; });
  beforeEach(async () => {
    await flushTestDb(mockClient);
    await Promise.all([User.deleteMany({}), BiometricLog.deleteMany({}), ConsentRecord.deleteMany({}),
      RewardEvent.deleteMany({}), PersonalWeights.deleteMany({})]);
    jest.spyOn(console, 'info').mockImplementation(() => {});
  });
  afterEach(() => { jest.restoreAllMocks(); });

  let n = 0;
  const seedUser = () => { n += 1; return User.create({ ssoProvider: 'google', ssoId: `sso-cc-${n}`, email: `cc${n}@example.invalid`,
    wearableProvider: 'garmin', garminUserId: `garmin-cc-${n}` }); };
  const reading = (userId, recordedAt) => BiometricLog.create({ userId, heartRate: 61, source: 'garmin', activity: 'resting', recordedAt });
  async function taste(userId) {
    await RewardEvent.create({ userId, bucket: { stateDomain: 'rest', targetBand: 'resting', hourBin: 1 }, rewardSum: 2.5, count: 4, updatedAt: new Date() });
    await PersonalWeights.create({ userId, deltas: { taste: 0.2, feature: -0.1, genre: 0, rotation: 0.05 }, updates: 12, updatedAt: new Date() });
  }
  const counts = async (userId) => ({
    readings: await BiometricLog.countDocuments({ userId }),
    rewardEvents: await RewardEvent.countDocuments({ userId }),
    personalWeights: await PersonalWeights.countDocuments({ userId }),
  });

  it('1 · RA-145: compensated before it lands → notRecorded, and the late grant is never recorded', async () => {
    const u = await seedUser();
    await expect(compensate(u._id, 'req-late')).resolves.toMatchObject({ outcome: 'notRecorded' });
    await grant(u._id, 'req-late').catch(() => undefined);
    expect(await isGranted(u._id)).toBe(false);
    expect(await ConsentRecord.countDocuments({ userId: u._id, status: 'granted' })).toBe(0);
  });

  it('2 · RA-145: a duplicate delivery after compensation changes nothing', async () => {
    const u = await seedUser();
    await grant(u._id, 'req-a');
    await expect(compensate(u._id, 'req-a')).resolves.toMatchObject({ outcome: 'compensated' });
    await grant(u._id, 'req-a').catch(() => undefined);
    expect(await isGranted(u._id)).toBe(false);
    expect(await ConsentRecord.countDocuments({ userId: u._id, status: 'granted' })).toBe(1);
  });

  it('3 · item 126: a newer grant from another request stands; nothing is written', async () => {
    const u = await seedUser();
    await grant(u._id, 'req-old'); await tick(); await grant(u._id, 'req-new');
    await reading(u._id, new Date()); await taste(u._id);
    const rowsBefore = await ConsentRecord.countDocuments({ userId: u._id });
    await expect(compensate(u._id, 'req-old')).resolves.toMatchObject({ outcome: 'superseded' });
    expect(await isGranted(u._id)).toBe(true);
    expect(await ConsentRecord.countDocuments({ userId: u._id })).toBe(rowsBefore);
    expect(await counts(u._id)).toEqual({ readings: 1, rewardEvents: 1, personalWeights: 1 });
  });

  it('4 · item 127: at renewal with no health data after it, the taste stays and the earlier readings go', async () => {
    const u = await seedUser();
    await grant(u._id, 'req-first'); await reading(u._id, new Date()); await taste(u._id); await tick();
    await grant(u._id, 'req-renew');
    await expect(compensate(u._id, 'req-renew')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await isGranted(u._id)).toBe(false);
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 1, personalWeights: 1 });
  });

  it('5 · RA-147: a reading inserted after the grant counts as after, whatever its device time', async () => {
    const u = await seedUser();
    await taste(u._id); await grant(u._id, 'req-x'); await tick();
    await reading(u._id, new Date(Date.now() - HOUR));
    await expect(compensate(u._id, 'req-x')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 0, personalWeights: 0 });
  });

  it('6 · RA-147: a reading inserted before the grant never counts as after, whatever its device time', async () => {
    const u = await seedUser();
    await taste(u._id); await reading(u._id, new Date(Date.now() + HOUR)); await tick();
    await grant(u._id, 'req-y');
    await expect(compensate(u._id, 'req-y')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 1, personalWeights: 1 });
  });

  it('7 · item 126 under the lock: a newer grant racing the compensation always stands (20 races)', async () => {
    for (let i = 0; i < 20; i += 1) {
      const u = await seedUser();
      await grant(u._id, `old-${i}`); await tick();
      const [, out] = await Promise.all([grant(u._id, `new-${i}`), compensate(u._id, `old-${i}`)]);
      expect(['compensated', 'superseded']).toContain(out.outcome);
      expect(await isGranted(u._id)).toBe(true);
    }
  });
});
```

```js
// backend/tests/shadow.userDataCascade.test.js
'use strict';
// RA-165 (S2, INTRODUCED) · FK-B3-2 B, RR317-9: every registered model with a `userId` path joins the account-deletion
// cascade (erasure.js `X.deleteMany({ userId })`, the form accountDeletionConsentMark.integration.test.js:289 parses) or
// sits on a named, reviewed retained list. ConsentTombstone must exist and be placed, and it must outlive the longest
// request the server accepts. Only the names `RETAINED_AFTER_DELETION`, `CONSENT_TOMBSTONE_TTL_SECONDS`,
// `SERVER_REQUEST_TIMEOUT_MS` and their module paths may adapt. RED until the tombstone PR lands.
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const MODELS = path.join(__dirname, '../app/models');
for (const f of fs.readdirSync(MODELS)) if (f.endsWith('.js')) require(path.join(MODELS, f));
const erasureSrc = fs.readFileSync(path.join(__dirname, '../app/services/privacy/erasure.js'), 'utf8');
const cascaded = new Set([...erasureSrc.matchAll(/(\w+)\.deleteMany\(\s*\{\s*userId\s*\}/g)].map((m) => m[1]));
const { RETAINED_AFTER_DELETION = [] } = require('../app/services/privacy/erasure');

describe('shadow · RA-165 · no userId collection escapes the deletion decision', () => {
  it('vacuity: models load and the cascade parses', () => {
    expect(mongoose.modelNames().length).toBeGreaterThan(5);
    expect(cascaded.size).toBeGreaterThan(3);
  });
  it('ConsentTombstone exists', () => { expect(mongoose.modelNames()).toContain('ConsentTombstone'); });
  it('every model with a userId path is cascaded or retained by name', () => {
    const undecided = mongoose.modelNames()
      .filter((name) => mongoose.model(name).schema.path('userId'))
      .filter((name) => !cascaded.has(name) && !RETAINED_AFTER_DELETION.includes(name));
    expect(undecided).toEqual([]);
  });
  it('the tombstone outlives the longest request the server accepts', () => {
    const { CONSENT_TOMBSTONE_TTL_SECONDS } = require('../app/config/retention');
    const { SERVER_REQUEST_TIMEOUT_MS } = require('../app/config/server');
    expect(Number.isFinite(SERVER_REQUEST_TIMEOUT_MS) && SERVER_REQUEST_TIMEOUT_MS > 0).toBe(true);
    expect(CONSENT_TOMBSTONE_TTL_SECONDS * 1000).toBeGreaterThanOrEqual(2 * SERVER_REQUEST_TIMEOUT_MS);
  });
});
```

## 6. False-green traps
- **Carried:** G1·B3 P5 §5.
- A compensate suite that mocks Redis away, or a test-env bypass of the lock (RA-164).
- The real-Redis lane skipped in CI and read as a pass.
- A Back test that presses Back only before any Agree.
- An answer-classification test with only `networkError()` (RA-163).

## 7. NOT VERIFIED
- RA-162 S0: needs `shadow.backAfterAmbiguous` green, then X-3 at the M4 head (a held grant on a throttled proxy, Back, the late delivery → not granted).
- RA-163 S1: needs the same file, plus an X-3 edge 502 after the write (a local proxy).
- RA-145 S0: `shadow.consentCompensate` cases 1, 2 and 7 on the real-Redis lane, with the output pasted.
- RA-131 S2: X-3 on API 34 and 36.
- RA-169: the owner at M4 (OPS-588).

QA P5: CHANGES (RA-162, RA-163; rows RA-164, RA-165, RA-169)
=== END ===

=== BEGIN B3/P5 G4 cosign r3 ===
Delta: AR3 B3/P5 EDITs 1–32 and DS3 B3/P5 EDITs 1–33, against CS·B3's RA-128, RA-145, RA-147..149.
- **Round-2 findings:**
  - RA-128: CLOSED (CH:185-189, :447; SP:98-100, :199-200).
  - RA-147: CLOSED (CH:392).
  - RA-148: CLOSED (CH:442; SP:198).
  - RA-149: CLOSED (SP renew row).
  - RA-145: PARTIAL. The Decline path and the tombstone are closed. Back and Close are not (RA-162), and the "answer received" rule is undefined for a 5xx under FK-B3-1 A (RA-163).
- **Fork coverage:**
  - FK-B3-1 A leaves the 503 classification uncovered (RA-163). Its proof is a row (RA-164).
  - FK-B3-2 B leaves the TTL and the cascade as rows (RA-165).

G4-cosign P5: REVISE @ 54010c1e93ea4e708765d84e9ce55c53c0524e25 (RA-162, RA-163)
=== END ===

=== BEGIN B3/P6 G1 brief-resilience ===
# P6 · Connect services: G1 resilience brief, round 2 (B3) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
Section S (P5 brief) applies.

## 1. State matrix
| QA | State | Expected | Pin or capture |
|---|---|---|---|
| QA-P6-01 | loading | per row after 400 ms; 30 s → `connect.status.error` | bound row; P6-22 |
| QA-P6-02 | empty | every lane offers its action | P6-02 |
| QA-P6-03 | partial | "Some data shared"; only the missing types requested | P6-06 |
| QA-P6-04 | stale | `health.stale` · Review (RA-152) | P6-09 |
| QA-P6-05 | offline | `connect.needsReach`; local strap status still shown | P6-22 |
| QA-P6-06 | error | readFailed ≠ noData; no raw code | P6-07, P6-09 |
| QA-P6-07 | strap, Live on | receiving: last on-phone reading within the limit, independent of pushes (AG4-B3-10) | P6-13 |
| QA-P6-08 | strap, Live off | "Connected · Last signal", never `strap.lost`; 0 `/watch`; `connect` mode resolves the gate after the hold | P6-29 ★; `shadow.liveHrSendsOnlyWhenLive` |
| QA-P6-09 | strap lost / refused | lost when there is no reading past the limit; refused only after an attempt, never drawn as "Not receiving" while readings arrive; precedence lost > refused > connected; refused clears when the demand turns off (RA-166) | `shadow.strapRow` |
| QA-P6-10 | foreground return | `connecting` until the first reading or the limit; never a stale "Last signal" or a lost flash (RA-167) | `shadow.strapRow` |
| QA-P6-11 | background (P6-H A) | BT link stops, CDM stays; 0 pushes after the edge; reconnect by address when armed | G11P (CH screen-off row) |
| QA-P6-12 | owed withdrawal | `connect.health.withdrawing`; 0 reads, 0 mints, 0 `ct` | P6-27 |
| QA-P6-13 | disclosure and Disconnect Dialogs | open guard; a double tap within 100 ms → 0 chooser calls, 0 sheets, 1 DELETE | `shadow.dialogOpenGuard`; P6-10, P6-28 |
| QA-P6-14 | Spotify disconnect | skips erased on every Spotify session of this user, trimmed ones included; others untouched (RA-168) | `shadow.spotifySkipErasure` |
| QA-P6-15 | account switch; deep link | as G1·B3 | linkIntake |
| QA-P6-16 | motion; power; fonts; RTL; widths; equal choice | as G1·B3 | P6-01 `-LM` `-DB` `-DR`, P6-24, P6-25; QA-144 |

## 2. Stress and boundary cases
- **Carried:** G1·B3 P6 §3.
- **Strap readings and pushes:**
  - Live toggled while a push 401s;
  - refused, then Live off for 10 minutes → no `strap.lost` while readings arrive;
  - a strap reading exactly at the limit.
- **Spotify disconnect:**
  - a session older than 29 days already stripped;
  - another user's Spotify session;
  - a YouTube session;
  - a disconnect called twice.

## 3. Findings
**RA-166 · S2 · INTRODUCED · SP:111, :185; CH:132 · A refused push is drawn as "Not receiving" while readings arrive.**
- What happens:
  - Round 3 made "receiving" local (AG4-B3-10, owner item 138), but SP:111 still renders "lost, or pushes refused" as `connect.strap.lost`, "Not receiving. The strap may be off or out of range."
  - With fresh readings and a refused push, the receiving row and the refused row disagree, and no precedence is stated.
  - With Live off there is no next push to clear it, so the false line sticks. This is RR-B3R2-10's class.
- Fix:
  - precedence lost > refused > connected;
  - refused shows the connected row plus its own notice (`health.off` for consent; a refused line, owner M4 / OPS-602, for 401 twice);
  - refused clears when the push demand turns false.
- Pin: `shadow.strapRow.test.ts` (below).
- TASKS: UI P2 · RA-166 · the strap's refused state and precedence.

**RA-167 · S3 · INTRODUCED · CH:143 (P6-H A) · No state covers the window between the foreground and the first reading after the reconnect.**
- "Last signal" shows the pre-background time, and once past the limit, `strap.lost` flashes.
- Fix: `connecting` until the first reading or the limit.
- Pin: `shadow.strapRow` foreground case.
- TASKS: UI P3 · RA-167.

**RA-168 · S1 · INTRODUCED · CH:183-188 (C-P6-5, item 129); `backend/app/services/privacy/providerContentErasure.js:52,57-59`; `backend/app/config/retention.js:17-23`; `backend/app/models/PlaylistSession.js:59` · The skip erasure's test plan cannot see the sessions it would miss.**
- What happens:
  - The disconnect strip filters `$and: [{userId, musicProvider}, HOLDS_PROVIDER_CONTENT]`.
  - The daily 29-day trim has already emptied the track fields of every older session, so those sessions no longer match. Their `skipCount` stays.
  - An erasure built on the strip leaves skips on every Spotify session older than 29 days, against item 129 and Spotify Developer Policy I.1.2.
  - The charter's test seeds one fresh session, so it passes.
- Fix:
  - erase `skipCount` with a filter of `{userId, musicProvider:'spotify'}` only, never through HOLDS_PROVIDER_CONTENT;
  - the test seeds a trimmed old session, another user's Spotify session and this user's YouTube session.
- Pin: `shadow.spotifySkipErasure.test.js` (below).
- TASKS: BE P1 · RA-168 · C-P6-5 erases skips on trimmed sessions too (T6, owner (b)).

**Carried:**
- RA-146: CLOSED in text (CH:132, :143-148; SP:108-111, P6-29).
- RA-150: CLOSED.
- RA-152: CLOSED.
- RA-104, RA-105, RA-106..109, RA-111, RA-127, RA-129, RA-131: adopted, pins owed.
- RA-124 and RA-125: PRE-EXISTING.

## 4. Required captures
- **jest and backend:**
  - as G1·B3 P6 §4;
  - `shadow.liveHrSendsOnlyWhenLive` (CS·B3);
  - `shadow.strapRow`;
  - `shadow.spotifySkipErasure`;
  - the connectModel and laneOutcomes rows (CH:146-150);
  - the lane-rule test with item 124's cases.
- **G11e:** P6-01..29.
- **X-3:** as G1·B3.
- **G11P:**
  - two straps, chosen one only;
  - Live off for 10 minutes → 0 `/watch/hr` while Body shows the number;
  - the screen off with Live on → 0 pushes after the edge, then resume;
  - Health Connect's access record after the switch.

## 5. Proposed tests
CS·B3's `shadow.liveHrSendsOnlyWhenLive` and G1·B3's `shadow.p6StrapChosenOnly` and `shadow.hcReadSwitch` stand. New:

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.strapRow.test.ts
// RA-166 (S2), RA-167 (S3) · AG4-B3-10 (owner item 138), RR-B3R2-10: the strap row never says "Not receiving" while readings
// arrive. Precedence lost > refused > connected; refused clears when nothing is being sent; after a foreground return the
// row is `connecting` until the first reading or the limit. Only `strapRow`, its input names and the module paths may
// adapt. RED until C-P6-2's connectModel exists.
export {};
import { strapRow } from '../pages/P6/model/connectModel';
import { LIVE_HR_MAX_AGE_MS } from '../health/liveHrLimits';

const fresh = { lastReadingAgeMs: 1_000, reconnecting: false };
const old = { lastReadingAgeMs: LIVE_HR_MAX_AGE_MS + 1, reconnecting: false };

describe('shadow · RA-166/167 · the strap row tells the truth', () => {
  it('refused with fresh readings is never strap.lost', () => {
    expect(strapRow({ ...fresh, live: true, pushRefused: true }).key).not.toBe('connect.strap.lost');
  });
  it('no reading past the limit is lost, refused or not', () => {
    expect(strapRow({ ...old, live: true, pushRefused: true }).key).toBe('connect.strap.lost');
    expect(strapRow({ ...old, live: false, pushRefused: false }).key).toBe('connect.strap.lost');
  });
  it('refused clears when Live is off', () => {
    expect(strapRow({ ...fresh, live: false, pushRefused: true })).toEqual(strapRow({ ...fresh, live: false, pushRefused: false }));
  });
  it('after a foreground return, connecting until the first reading', () => {
    expect(strapRow({ lastReadingAgeMs: LIVE_HR_MAX_AGE_MS + 60_000, reconnecting: true, live: false, pushRefused: false }).key)
      .toBe('connect.status.connecting');
  });
});
```

```js
// backend/tests/shadow.spotifySkipErasure.test.js
'use strict';
// RA-168 (S1, INTRODUCED) · item 129, CMP-139, C-P6-5. A Spotify disconnect erases skipCount on EVERY Spotify session of
// that user, including sessions the 29-day trim already stripped. Those no longer match HOLDS_PROVIDER_CONTENT
// (providerContentErasure.js:52, retention.js:17-23), so an erase built on the strip misses them. Another user's Spotify
// session and this user's YouTube sessions keep theirs. Real Mongo; Redis is a stateful fake like the orphan-sweep suite's.
// RED at H. Only the entry `purgeSpotifyData`, the fake's method set and the erased value (0 or absent) may adapt.
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
delete process.env.REDIS_URL;
jest.mock('../app/config/redis', () => {
  const store = new Map();
  const glob = (p) => new RegExp(`^${p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  const fake = {
    async scan(_c, _m, pattern) { const re = glob(pattern); return ['0', [...store.keys()].filter((k) => re.test(k))]; },
    async del(...keys) { return keys.flat().reduce((n, k) => n + (store.delete(k) ? 1 : 0), 0); },
    async unlink(...keys) { return fake.del(...keys); },
    async set(k, v) { store.set(k, v); return 'OK'; },
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async exists(k) { return store.has(k) ? 1 : 0; },
  };
  return { getRedis: () => fake, connectRedis: jest.fn(), createConnection: jest.fn() };
});

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const PlaylistSession = require('../app/models/PlaylistSession');
const { purgeSpotifyData } = require('../app/services/privacy/spotifyErasure');

jest.setTimeout(120000);
const DAY = 864e5;
let mem;
beforeAll(async () => { mem = await MongoMemoryServer.create(); await mongoose.connect(mem.getUri(), { dbName: 'kokonada_skip_erasure_shadow' }); });
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
let n = 0;
const account = () => { n += 1; return User.create({ ssoProvider: 'google', ssoId: `sso-skip-${n}`, email: `skip${n}@example.invalid` }); };
const raw = (doc) => PlaylistSession.collection.insertOne(doc);
const STRIPPED = { trackIds: [], trackKeys: [], trackSummary: [], targetGenres: [], externalPlaylistId: null };
const skips = async (q) => (await PlaylistSession.collection.find(q).toArray()).map((d) => d.skipCount ?? 0).sort((a, b) => a - b);

describe('shadow · RA-168 · a Spotify disconnect erases every Spotify skip of that user, and only those', () => {
  it('fresh and trimmed Spotify sessions lose their skips; YouTube and another user keep theirs', async () => {
    const a = await account();
    const b = await account();
    await raw({ userId: a._id, musicProvider: 'spotify', trackIds: ['t1'], skipCount: 3, createdAt: new Date() });
    await raw({ userId: a._id, musicProvider: 'spotify', ...STRIPPED, skipCount: 2, createdAt: new Date(Date.now() - 60 * DAY) });
    await raw({ userId: a._id, musicProvider: 'youtube', trackIds: ['y1'], skipCount: 4, createdAt: new Date() });
    await raw({ userId: b._id, musicProvider: 'spotify', trackIds: ['t2'], skipCount: 5, createdAt: new Date() });

    await purgeSpotifyData(a._id);

    expect(await skips({ userId: a._id, musicProvider: 'spotify' })).toEqual([0, 0]);
    expect(await skips({ userId: a._id, musicProvider: 'youtube' })).toEqual([4]);
    expect(await skips({ userId: b._id, musicProvider: 'spotify' })).toEqual([5]);
  });
});
```

## 6. False-green traps
- **Carried:** G1·B3 P6 §5.
- A strap test that never refuses a push while readings arrive (RA-166).
- A skip-erasure test with only fresh sessions (RA-168).

## 7. NOT VERIFIED
- RA-168 S1: needs `shadow.spotifySkipErasure` green on C-P6-5's PR, then the owner's own disconnect last (item 59).
- RA-104 and RA-105 S1: G11P.
- RA-131 S2: X-3.

QA P6: CHANGES (RA-166, RA-168; row RA-167)
=== END ===

=== BEGIN B3/P6 G4 cosign r3 ===
Delta: AR3 B3/P6 EDITs 1–23 and DS3 B3/P6 EDITs 1–24, against CS·B3's RA-146, RA-150, RA-152.
- **Round-2 findings:**
  - RA-146: CLOSED in text (CH:132, :143-150; SP:108-111, P6-13, P6-29).
  - RA-150: CLOSED (SP Dialog row; P6-10).
  - RA-152: CLOSED (P6-09).
- **State coverage:** "refused while readings arrive" has two renderings and no precedence (RA-166). RA-167 is a row. RA-168 is a contract test row; it fails no G4 state line but blocks G1.

G4-cosign P6: REVISE @ 54010c1e93ea4e708765d84e9ce55c53c0524e25 (RA-166)
=== END ===

=== BEGIN B3/P8 G1 brief-resilience ===
# P8 · Archive: G1 resilience brief, round 2 (B3) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
Section S applies. The round-3 delta is SHARED BASE only (VoiceText, P1's banner signal; AR3 B3/P8 EDITs 1–2, DS3 EDIT 1).

## 1. State matrix
G1·B3's QA-P8-01..16 stand unchanged. QA-P8-05 (offline, rows kept, the refresh line suppressed under P1's banner) now reads the banner through the SHARED BASE's banner signal.
- Pin: the ArchivePage row "banner shown → no refresh line".

## 2. Stress and boundary cases
As G1·B3 P8 §3.

## 3. Findings
None new.
- RA-144: adopted (allowlist).
- RA-112..115: adopted, pins owed.

## 4–6
- Captures as G1·B3 P8 §4.
- Proposed tests as G1·B3 (`shadow.archiveAllowlist`, `shadow.archiveFeedMerge`).
- False-green traps as G1·B3.

## 7. NOT VERIFIED
`maintainVisibleContentPosition` on Android at RN 0.88.1 (P8-07).

QA P8: OK
=== END ===

=== BEGIN B3/P8 G4 cosign r3 ===
Delta: the SHARED BASE additions only. No state changes. The banner suppression state is already QA-P8-05 / P8-04b.

G4-cosign P8: SIGN @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
=== END ===

=== BEGIN B3/P9 G1 brief-resilience ===
# P9 · You and Vault: G1 resilience brief, round 2 (B3) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
Section S applies.

## 1. State matrix
G1·B3's QA-P9-01..16 stand, with these changes:
- **QA-P9-04 (health row):** on, off, stale, unknown, and the owed flag (`you.withdrawing`, never On while it stands). After `settleOwed()` gives `superseded`, the flag is cleared and the re-read shows granted → On (SP:36; P9-24). If that re-read fails → the existing `unknown` + Try again state, never On.
  - Pins: youModel rows; P9-22, P9-24.
- **QA-P9-17 (Connections):** Garmin from `garmin:{linked}`; the strap from the local `koko.liveHr.<uid>.device` key and the last on-phone reading. Never from `/watch/status` or `biometricProvider`.
  - Pin: an integrationsAdapter row.
- **QA-P9-05 (logout with an owed flag):** the compensating call first. A typed 503 from the lock → `blocked`, and the flag stays (FK-B3-1 A).
  - Pin: `shadow.owedWithdraw` RA-130 case, plus a 503 row.

## 2. Stress and boundary cases
- As G1·B3 P9 §3.
- `superseded`, then a failed re-read.
- Logout during a Redis outage on the server.

## 3. Findings
None new in round 3.
- RA-135, RA-93, RA-116: S1, adopted, pins owed (G9/G10).
- RA-141, RA-130, RA-136, RA-117..120: adopted.

## 4–6
- Captures as G1·B3 P9 §4, plus P9-24.
- Proposed tests as G1·B3 (`shadow.exportCrossAccount`, `shadow.rightsBounded`, `shadow.dialogOpenGuard`, `shadow.fieldViewEnabled`, `be/tests/shadow.exportStreamed`).

## 7. NOT VERIFIED
- RA-93, RA-116 and RA-135: as G1·B3.

QA P9: OK
=== END ===

=== BEGIN B3/P9 G4 cosign r3 ===
Delta: AR3 B3/P9 EDITs 1–8 and DS3 B3/P9 EDITs 1–9.
- `superseded` → On is drawn (P9-24), and Connections from local sources is drawn.
- The re-read-failure case falls into the existing `unknown` state.
- Wording rows are the owner's (OPS-590, OPS-593, OPS-598, OPS-599).

G4-cosign P9: SIGN @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
=== END ===

=== BEGIN B3/P14 G1 brief-resilience ===
# P14 · About, legal, licences and support: G1 resilience brief, round 2 (B3) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
Section S applies.

## 1. State matrix
G1·B3's QA-P14-01..16 stand, with one addition:
- **QA-P14-17:** `about.garmin.tm` shows beyond the lab only with the official tile from the asset manifest, otherwise it is absent (CA-B3W2-04).
  - Pin: an about port row over {lab, app with tile, app without tile}.

## 2. Stress and boundary cases
As G1·B3 P14 §3.

## 3. Findings
None new.
- RA-139 and RA-151: CLOSED.
- RA-143: WITHDRAWN.
- RA-121..123: adopted.

## 4–6
- Captures as G1·B3 P14 §4, plus the QA-P14-17 row.
- Proposed tests as G1·B3 (`shadow.b3Closures` with its two changes).

## 7. NOT VERIFIED
None beyond G1·B3.

QA P14: OK
=== END ===

=== BEGIN B3/P14 G4 cosign r3 ===
Delta: AR3 B3/P14 EDITs 1–4 and DS3 B3/P14 EDITs 1–5.
- RA-151: CLOSED (SP EDIT 5).
- The Garmin line condition is drawn.
- `Sheet` joins the SHARED BASE, with no state change.

G4-cosign P14: SIGN @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
=== END ===

G1 B2: APPROVE @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
- It passes because no INTRODUCED or EXPOSED S0 or S1 is open in the texts. The round-1 blockers RA-93..96 and RA-98 are closed.
- This is a planning gate. Every pin is owed at G7–G10, and no hop is exercised.
- B2·RA-91 (S0, PRE-EXISTING) reaches the owner.

G4 cosign B2 r3: BLOCK @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
- P2 REVISE (RA-153, RA-154, RA-155). P3 REVISE (RA-158). P4 SIGN. P7 SIGN.

G1 B3: BLOCK @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
- RA-162 S0, RA-163 S1, RA-168 S1.

G4 cosign B3 r3: BLOCK @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
- P5 REVISE (RA-162, RA-163). P6 REVISE (RA-166). P8 SIGN. P9 SIGN. P14 SIGN.

BLOCKING IDS: RA-162 (S0, INTRODUCED, B3/P5), RA-163 (S1, INTRODUCED, B3/P5), RA-168 (S1, INTRODUCED, B3/P6).
- Co-sign withheld at S2, not S0 or S1: RA-153, RA-154, RA-155 (B2/P2), RA-158 (B2/P3), RA-166 (B3/P6).
- PRE-EXISTING, reaching the owner: B2·RA-91 (S0).

TASKS rows to file (next free IDs from the header). Each carries "src: resilience-auditor, PK r3 G1 round 2 + G4 co-sign r3 (<batch>·RA-n) · added: 2026-11-28".
- MB P0 · RA-162: Back and Close after an unanswered Agree compensate.
- MB P1 · RA-163: classify grant answers; typed codes only.
- BE P1 · RA-168: C-P6-5 erases skips on trimmed sessions too.
- BE P2 · RA-164: consent lock tests and token release.
- BE P2 · RA-165: tombstone TTL, index and cascade guard.
- REG P2 · RA-169: the renew line per branch (OPS-588).
- MB P2 · RA-153: note wipe follows the grant.
- UI P2 · RA-154: the P2 owed row follows item 126.
- UI P2 · RA-155: F-R3-1 A at every font scale.
- MB P2 · RA-156: `oneShot()`'s Health Connect branch.
- MB P2 · RA-157: the FK-B2-1 interim.
- UI P2 · RA-158: P3 More outcomes.
- MB P2 · RA-159: Retry-After bound.
- UI P2 · RA-166: strap refused state.
- UI P3 · RA-160: P4 owner-only wording and item 137.
- MB P3 · RA-161: Garmin model sanitising.
- UI P3 · RA-167: strap foreground window.
