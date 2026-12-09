## B2 G4 co-sign, resilience-auditor, round 2 wave 2 (P2, P3, P4, P7)

RUN: effort max · H 4bc06ef61f4541815983d8ce86d555785bf6bfb3 · 2026-11-28 UTC (no shell, so no time of day; per the dispatch, no model is named)

EVIDENCE: backend not handed (this is a planning gate and no B2 code exists) · mobile not handed (same reason) · CI on H: none applies · NOT EXERCISED: every B2 hop. "CLOSED" below means charter-closed or spec-closed. A finding is FIXED only at G7/G9, on the file:line of the landed code with its red test green.

Sources, and the short names I cite them by:
- CH2 = `Kokonada-private/design-v2/B2_round2/architect_G0_R2_at_4bc06ef.txt`
- SP2 = `Kokonada-private/design-v2/B2_round2/designer_G4_R2_at_4bc06ef.txt`
- G1 = `Kokonada-private/design-v2/B2_round1/resilience_G1_at_4bc06ef.txt`
- rulings = `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`, items 108–123

I re-read these lines in the batch tree:
- `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:65-69,79`
- `mobile/KokonadaHealth/src/net/socketClient.ts:187-205,240,285`
- `backend/app/controllers/consentController.js:60-67`
- `docs/design-v2/decisions/DEC-195.md:31` (FY-6)
- `docs/design-v2/pages/B1/P1/spec.md:9-17` (capture grammar: ★ includes `-LM` and `-DB`)

### Which findings fail a line
A line fails when, for a state in my G1 matrix, the spec has no state or the charter and spec give that state two different expected results. Either way the state cannot be built or judged correctly, and its pin cannot be written. A missing capture ID for a defined state is recorded as a row and does not fail a line; it must be added before G11e.

**Lines failed:**
- P2: RA-109, RA-111
- P4: RA-113
- P7: RA-114

**Rows only (do not fail a line):** RA-110, RA-112, RA-115 to RA-121.

## Status of the round-1 blocking IDs
The G1 brief's own blocking list was RA-93, 94, 95, 96 and 98. RA-97 was S2; it is marked here as the dispatch asks.

- **RA-93: CLOSED.**
  - Where: CH2:131, CH2:272-279 (C-P2-3 now lists `playbackServices.ts` for `getEmotionIntent`, fail-closed on `unknown`) and CH2:363 (invariant 11); SP2:102 and SP2:287 (P2-33); cutover G11e at CH2:450.
  - Pin: `shadow.noteNeedsGrant.test.ts`. Its binding `setHealthVerdict` now has to become the grant fact (`grant: current|none|unknown`, CH2:344). Lane `open` no longer means a current grant. The assertions do not change.
  - Residual: RA-112.
- **RA-94: CLOSED by ruling 116** (option א of my round-1 question).
  - Where: CH2:153-158 and SP2:17, with the copy at SP2:214. The `/watch/hr` ingest is already consent-gated, both on the client (`mobile/KokonadaHealth/src/health/__tests__/healthLaneServices.test.ts` E5 block, :345-395) and on the server (CH2:25-26).
  - Residual: RA-115.
- **RA-95: CLOSED.**
  - C-B2-T (CH2:309-317) covers `profileServices.ts` and `sessionTeardown.ts`: `orchestrator.clear()`, `setCover(null)`, pulse, generation status and setAims reset by epoch, and every store registered.
  - It deploys before C-P7-1 (CH2:866). Its pins are `shadow.pulseCrossAccount`, a QA-019 sweep and a test that the marker survives logout.
- **RA-96: CLOSED (the mechanism).**
  - Where: `effectiveLiveMode.ts` (CH2:234 and CH2:282-285), invariant 13 (CH2:365), SP2:87 and P2-33 (SP2:287), and the cutover `[live_mode]` row (CH2:449).
  - Pin: `shadow.liveModeEffective.test.ts`.
  - The availability term inside the effective mode is still contradictory: see RA-109.
- **RA-97: CLOSED**, as long as fork P2-I is recorded as A.
  - Charter §0.4 (CH2:151) and the fork table (CH2:478-486) agree with SP2 §5 (SP2:153-155): one commit haptic on the press, and no `ready` haptic.
  - Pins: P2-37 (SP2:291) and `shadow.noHapticOnPush`. If B or C is ruled, SP2 §5 and P2-37 change.
  - Residual: RA-120.
- **RA-98: CLOSED.**
  - The pure `coverFailureCommand` is in CH2:528, CH2:542 and CH2:566-572, with fork P3-G A at CH2:680-688. The spec matches at SP2:244 (strip) and SP2:375 (P3).
  - Captures: P3-26 (SP2:468) and the G11P foreign-track case (SP2:480; CH2:654).
  - Pin: `shadow.coverFailure.test.ts`.

## Findings

### P2

**RA-109 · S2 · INTRODUCED (raised from S3) · fails the P2 line.** Round 2 crossed the two texts on availability.
- The charter now says heart, Live and the effective Live mode all accept availability ∈ {ready, disconnected} (CH2:282, 330, 331, 351, 357).
- The spec says heart, Live and the effective mode need `ready`, and claims that is "the charter's rule" (SP2:76, 82, 83, 87, 131; P2-13 at SP2:272; covering note SP2:802).
- What breaks: under `disconnected`, the two texts expect opposite things:
  - the heart entry shown or hidden;
  - the Live row shown or hidden;
  - `live_mode` true or false on the wire.
- So P2-13 cannot be judged, and `shadow.p2WellTotality` and `shadow.liveModeEffective` cannot both be written.
- fix: one rule, written in CH2 §3/§4 and C-P2-3 and in SP2 §2/§3 at the same time. My recommendation:
  - commit and the heart entry accept {ready, disconnected}. Both are the person's own request, and the reconnect is non-interactive.
  - Live's effective mode needs `ready`. Under `disconnected`, every pushed set is held unplayed (RA-54), so Live would only burn server generations and heart-rate uploads for music that cannot play.
- pin: `shadow.p2WellTotality` (the product now includes grant and owedWithdrawal) and `shadow.liveModeEffective`, with an added case: stored on, foreground, `disconnected`, then the last `live_mode` packet equals the chosen rule.

**RA-111 · S2 · INTRODUCED · fails the P2 line.** The owed-withdrawal state renders two different ways.
- The charter shows `session.withdrawalOwed.*` (R, held, consent wording, T11) in an InlineNotice with Try again, plus a failure kind `withdrawalOwed` (CH2:288, 333, 344, 369).
- The spec shows the existing `session.failure.offline` or `.generic` line and never names consent (SP2:126, 289).
- The resilience outcome is the same either way: zero start packets, and a retry that re-sends the withdrawal. But the state's copy, its failure-kind table and P2-35 differ, and the choice touches REG-041.
- I checked one hop and it holds: the server's withdraw is idempotent with no prior grant. It writes a withdrawn row and answers with the status (`backend/app/controllers/consentController.js:60-67`). So a marker for a grant that was never recorded still clears.
- fix: the architect and the designer pick one rendering, and the regulatory-researcher confirms it at G5. Then CH2 §3/§4 and SP2 §3/P2-35 change together.
- pin: the C-P2-3 table (CH2:292) asserts the rendered key.

**RA-110 · S3 · INTRODUCED.** CH2:326 still says the list "auto-opens under TalkBack (FY-6)". DEC-195 FY-6 (`docs/design-v2/decisions/DEC-195.md:31`) makes PlateEntry the only path, and SP2:114 follows it. The ruling settles this, so the builder has no real ambiguity.
- fix: strike "Auto-opens under TalkBack" from CH2 §3.
- pin: the P2-05 TalkBack log (activate opens the list; no auto-open).

**RA-112 · S3 · INTRODUCED.** Under `unknown`, the charter holds the note but never sends or shows it (CH2:277-278, 363). The spec wipes the stored note at hydrate whenever there is no current grant (SP2:102). Both are wire-safe. They disagree on whether a cold boot with the backend down deletes the person's note.
- fix: one line in SP2 to match the charter, or the reverse.
- pin: a `shadow.noteNeedsGrant` case that asserts the stored note after an `unknown` boot.

**RA-115 · S2 · INTRODUCED.** Ruling 116's client rule has no landing file and no pin.
- C-P2-4 (CH2:298-300) says `request_heart_playlist` carries a number only with a current grant and an open lane, and that a `closed` verdict abandons a pending heart request.
- But C-P2-4's files (`healthLane.ts`, `warmStore.ts`, `biometricsWiring.ts`) contain neither the emit nor the re-send. Those are `socketClient.ts:204,285` and the session wiring.
- The server drops the value unread (CH2:25), so the effect is bounded. But a heart rate leaving the phone without a grant is still "collected" in the sense of ruling 116.
- fix:
  - move the send rule to C-P2-3 (the sessionAdapter plus the `playbackServices.ts` wiring);
  - move the abandon-on-closed into C-P2-1's `abandon`;
  - name the pin.
- pin: `shadow.heartNeedsGrant.test.ts` (below).

**RA-116 · S2 · INTRODUCED.** SP2 §10 has no capture ID for these defined states:
- the restored mount with the CTA pressable. This is in the charter's minimum set as P2-23 ★ (CH2:438); SP2 reused P2-23 for the heart reveal.
- blurred / QA-018: `dumpsys gfxinfo reset`, then 10 s on another tab gives 0 field frames;
- the heart entry gone on a stale reading (fake port);
- withdrawn at foreground through the fake port (allowed before 2026-12-18; only "Agree" is barred);
- assembling;
- cannotPlayHere;
- the `session.failure.noProvider` line.

fix: add the IDs. pin: the G11e manifest rows.

**RA-117 · S2 · INTRODUCED.** SP2's G11P list (SP2:299-307) is missing four items the charter's G11P states (CH2:444):
- the strap removed, then the heart entry gone within DEC-087's limit (RA-62);
- the 10-minute soak;
- Perfetto;
- no vibration across Live pushes (RA-55).

fix: add them to SP2's G11P. pin: the G11P checklist in `gates.json`.

**RA-120 · S2 · INTRODUCED.** The removal of `fireHaptic('success')` at `playbackServices.ts:69` is assigned to C-P3-2 (CH2:561). But C-P3-2's file list (CH2:557) is `playbackOrchestrator.ts` only. That is the same landing-gap pattern as RA-95.
- `playbackServices.ts` is also edited by C-P2-1, C-P2-3, C-P3-3 and C-P4-2.
- fix: add `playbackServices.ts` (wiring) to C-P3-2's files, and order the five wiring PRs in the DAG (CH2:501-506).
- pin: `shadow.noHapticOnPush`. It, `shadow.noteNeedsGrant`, `shadow.liveModeEffective` and `shadow.genesisEnds` all drive the real `playbackServices`, so a wiring change lost in a merge turns one of them red again.

### P3

**RA-118 · S2 · INTRODUCED.** My G1 matrix requires `positionClock` to stop on blur, under P4's modal and in the background (QA-018, QA-131). Neither SP2 §2 item 11 (SP2:345-350) nor C-P3-3 (CH2:563) says so. A 1 Hz timer would keep running behind every tab. No drawn state is undefined, so this does not fail the line.
- fix: one line in SP2 §2 and one in C-P3-3.
- pin: `shadow.positionClock`. Count the clock callbacks while blurred, under the modal and with AppState in the background: 0.

**RA-119 · S3 · INTRODUCED.** The copy key is `playing.coverFailed.body` / `.retry` in SP2:435 but `playing.cover.failed` in CH2:598 and 620.
- fix: one key name.
- pin: the P3 `copy/keys.ts` key test.

RA-70 and RA-86 are moot under ruling 117: no listening event is built or emitted (CH2:574-580). They move to the future provider's TASKS row.

### P4

**RA-113 · S2 · INTRODUCED · fails the P4 line.** The readings line has two display rules.
- CH2:764: the why line, the confidence word and the readings line need a current grant AND an estimate-shaped set.
- SP2:532: the readings line needs only the grant and `shapedByReadings`. The designer flags this at SP2:803.
- So a heart-shaped, non-estimate set under a grant shows the line in one text and hides it in the other, and the receiptModel table cannot pin both.
- fix: one rule. I recommend the spec's: the line is grant-gated and honest about a heart-shaped basis, with no privacy difference. CH2:764 changes by one line.
- pin: the receiptModel table over {grant current, none, unknown, a mid-view flip} × {estimate-shaped, heart-shaped, music-only}.

**RA-121 · S3 · INTRODUCED.** Two of my P4 matrix states are covered only loosely:
- the heart basis (no brightness) has no capture;
- the buffered payload written before C-P4-1, which falls to partial, is in CH2:770 but only implied by SP2's "malformed or unknown codes".

fix: add both to SP2 §3/§7. pin: receiptModel plus a backend buffered-payload test.

### P7

**RA-114 · S2 · INTRODUCED · fails the P7 line.** SP2 §3 (SP2:696-712) has no state for these outcomes:
- a non-consent 403 (HTML, proxy, WAF; RA-73);
- a 5xx, including the consent store being down on the server;
- a 429 with Retry-After;
- a read that ended at T_timeout (RA-74).

CH2:908-909 and my matrix require them, and the spec has only `body.error.network` and `.malformed`. A fake BodyPort that returns `server` gives the page nothing to render.
- fix: one row. A server error, or a timeout, shows an InlineNotice with a non-consent key plus retry. The last data is kept with its age. Retry honours Retry-After, and a consent 403 is never shown for it.
- pin: the store table (200, consent_required, consent_stale, a 403 with HTML, a 429 with Retry-After, 500, a network error, a non-JSON body), plus a P7-xx capture.

## BLOCKING IDS
None. No S0 or S1 that is INTRODUCED or EXPOSED is open. RA-91 (S0 PRE-EXISTING) is still live at `backend/app/sockets/biometricHandler.js:1448` and carried by C-P4-0, first in the DAG (CH2:502, CH2:725-728). It reaches the owner under /review-pr step 4 and /page G13.

## NOT VERIFIED
- RA-56 S1: whether `tempoBand` on a heart set is allowed. Needs the security-auditor and the regulatory-researcher at G5.
- RA-91 S0 PRE-EXISTING: whether the hosted log keeps the `[gen.targets]` lines. Needs the security-auditor.
- RA-95 / C-B2-T: whether `wipeColdPersistence` keeps B3's `owedWithdraw` marker. Needs C-B2-T's marker-survives test.
- `session.live.explain`'s estimate clause (A7). Needs G5's code read at the build head.
- Device hops:
  - RA-93, RA-96, RA-60 and RA-58: the cutover G11e rows.
  - RA-51 and RA-61: owed after 2026-12-18, on the emulator only.
  - RA-62, RA-53, RA-98 on a foreign track, frame timing and leak: G11P.
- B1 RA-13 (the route manifest and v2 routes), for RA-84's fixtures.
- The field names of PlayerRestrictions (C-P3-5).
- CMP-010: a resume from Spotify's notification while the cover is failed plays with no art. Needs compliance.

## PRIOR FINDINGS
- RA-93, 94, 95, 96, 97 and 98: CLOSED, as above.
- RA-58 (incl. 58b), 59, 60, 66 (in C-P2-2), 99, 100 (C-P2-6), 101, 102, 103, 104, 105 (struck), 106 and 107 (ruling 120): CLOSED, charter-closed or spec-closed.
- RA-70 and RA-86: moot under ruling 117.
- RA-109: OPEN (S2, fails P2).
- RA-50 and RA-63: FIXED, as in G1.
- RA-51 to 57, 61, 62, 64, 65, 67 to 69, 71 to 85, 87 to 89 and 92: OPEN in code, charter-closed.
- RA-90: OPEN (PRE-EXISTING).
- RA-91: OPEN (S0 PRE-EXISTING; C-P4-0).

## PROPOSED TESTS
The round-1 tests stand. Only the `shadow.noteNeedsGrant` binding adapts (to the grant fact, per RA-93 above). New:

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.heartNeedsGrant.test.ts
// RA-115 (S2, INTRODUCED) · ruling 116, CH2 C-P2-4: a heart rate leaves the phone only to choose music, and only under a
// current grant. request_heart_playlist carries `heartRate` and is re-sent on every reconnect (socketClient.ts:204) and
// on each building retry (:285). Only the bindings `startHeart`, `setGrant` and `setLaneVerdict` may adapt to the
// planned C-P2-3 adapters. RED at 4bc06ef (no adapters).
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

function load() {
  jest.resetModules();
  mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
  return {
    authSession: require('../auth/session').authSession,
    warmStore: require('../state/store').warmStore,
    services: require('../experience/playback/playbackServices'),
    session: require('../app/adapters/sessionAdapter') as { startHeart: () => unknown },
    health: require('../app/adapters/healthStateAdapter') as {
      setGrant: (g: 'current' | 'none' | 'unknown') => void;
      setLaneVerdict: (v: 'open' | 'closed' | 'unknown') => void;
    },
  };
}
const numericHeart = () =>
  (mockServer.receivedOn('request_heart_playlist') as Array<{ heartRate?: unknown }>)
    .map((p) => p.heartRate)
    .filter((v) => typeof v === 'number');

describe('shadow · RA-115 · no heart-rate number leaves the phone without a current grant', () => {
  it.each(['none', 'unknown'] as const)('grant %s, lane open with a reading: start and reconnect send no number', async (grant) => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.health.setGrant(grant);
    w.health.setLaneVerdict('open');
    w.warmStore.getState().setLiveHr(88);
    w.services.kokoSocket.connect(); mockServer.flush();
    await w.session.startHeart();
    mockServer.drop(); mockServer.flush();
    expect(numericHeart()).toEqual([]);
    w.services.kokoSocket.disconnect();
  });

  it('grant current, then the lane closes with the request pending: the reconnect re-send carries no number', async () => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.health.setGrant('current');
    w.health.setLaneVerdict('open');
    w.warmStore.getState().setLiveHr(88);
    w.services.kokoSocket.connect(); mockServer.flush();
    await w.session.startHeart();
    expect(numericHeart()).toEqual([88]); // control: the fakes are live
    w.health.setLaneVerdict('closed');
    mockServer.drop(); mockServer.flush();
    expect(numericHeart()).toEqual([88]); // no second numeric send
    w.services.kokoSocket.disconnect();
  });
});
```

## STABILITY
The five round-1 blockers each now have a C-path with its files and a named shadow pin. Rulings 116, 117 and 120 settle RA-94, RA-70/86 and RA-107. Ruling 114's dated evidence rows are in both texts. What does not hold yet: three charter/spec contradictions (RA-109, RA-111, RA-113) and one missing P7 error state (RA-114). Each is a one-line edit in CH2 and/or SP2.

G4-cosign P2: REVISE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (RA-109, RA-111)
G4-cosign P3: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (rows RA-118, RA-119)
G4-cosign P4: REVISE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (RA-113)
G4-cosign P7: REVISE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (RA-114)

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3. The block is the co-sign withheld on P2, P4 and P7 for the four line-failing findings above; no S0 or S1 blocker is open.
