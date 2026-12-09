RUN: effort max · H 4bc06ef61f4541815983d8ce86d555785bf6bfb3 · 2026-11-28 UTC
EVIDENCE: backend not handed (planning gate, no B3 code exists) · mobile not handed (same) · CI on H: none applies (no diff under review) · NOT EXERCISED: every B3 hop. The ports, adapters, B3X-1/2/3, C-P5-1..7, C-P6-1..4, C-P8-1, C-P9-1..5 and C-P14-1..2 do not exist. Everything below comes from reading the round-2 artefacts at the cited lines. Code I re-read at H: `mobile/KokonadaHealth/src/testing/api.ts:10-133` (the log carries the parsed `body`), `backend/tests/consent.test.js:1-100` and `backend/tests/consentWithdrawalErasure.integration.test.js:1-135` (to copy their harness).

Path roots:
- CH2 = `Kokonada-private/design-v2/B3_round2/architect_G0_R2_at_4bc06ef.txt`
- SP2 = `Kokonada-private/design-v2/B3_round2/designer_G4_R2_at_4bc06ef.txt`
- G1 = `Kokonada-private/design-v2/B3_round1/resilience_G1_at_4bc06ef.txt`
- RUL = `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`

Both R2 artefacts were written before items 124-127 (RUL:281, :286, :287). They still carry P5-G and P5-H as open forks (CH2:367, :372, :525-540; SP2:127, :1142).

## Blocking IDs from my G1 brief (G1:1225-1227)

G1 blockers:
- **RA-126: CLOSED.** Item 116 (RUL:267) rules the narrow reading of item 109, and the artefacts adopt it at CH2:684, :201 and SP2:343. Item 124 reopens the lane in a new shape; that is RA-146 below, not RA-126.
- **RA-128: STILL OPEN.**
  - What is closed:
    - On one phone, by design: B3X-1 rule 6 (CH2:146), and `decline_error` offers no Agree (SP2:114, :200).
    - Across phones, item 126 rules the charter's P5-G option A (CH2:529): the call writes nothing, answers `superseded`, and the marker is removed.
  - What is left is the text that states the mechanism, which still contradicts itself and the ruling (see the RA-128 remainder under P5).
- **RA-132: CLOSED at G4.**
  - The fix is at CH2:334-343 and SP2:168-187: an archive per tuple holds the AI line, the server hashes, and the lockstep test locks the line to the version.
  - The pins (`backend/tests/shadow.consentHashLockstep.test.js`, extended to the title and the reason sentence, and `consentTextLockstep.test.ts`) are carried to G9 on the held branch.
- **RA-135: CLOSED at G4.**
  - The fix is at SP2:43 and :95, CH2:100 and :762, with captures P6-28 (SP2:587) and P9-23 (SP2:936).
  - The pin `shadow.dialogOpenGuard` is carried to G9. RA-150 amends it.

Carried to G9 and G10 (the plan text is adopted and the RED test is still owed, so each stays STILL OPEN and blocks the build gate, not G4):

| ID | Plan text | Spec text |
|---|---|---|
| RA-93 | CH2:1224-1225 | SP2:799 |
| RA-94 | CH2:66-72 | SP2:62 |
| RA-95 | CH2:139-151 | — |
| RA-96 | CH2:74-82 | SP2:59-60 |
| RA-104 | CH2:673-676 | — |
| RA-105 | CH2:698-706 | — |
| RA-116 | CH2:1210-1217 | — |

## State coverage (my G1 matrix against SP2's states and capture IDs)

**P5.** QA-P5-01..16 all map:
- 01 → P5-03
- 02 → consentPortContract
- 03 → P5-09
- 04 → P5-02
- 05 → P5-03b, plus X-3 at the M4 head
- 06 → P5-03b, P5-05, P5-05b
- 07 → bound rows
- 08 and 09 → ★ `-LM` and `-DB`
- 10 → P5-01, P5-14
- 11 → `-DR`
- 12 → P5-11
- 13 → P5-12
- 14 → consentPortContract case 3
- 15 → X-3 `am kill`
- 16 → P5-08

The owed flag has P5-15. The gaps are the findings below.

**P6.** Every row maps except two:
- QA-P6-04: the Health Connect `health.stale` row (SP2:422) has no capture ID. P6-09 (SP2:567) lists readFailed, revoked, noData and read off only. This is RA-152.
- The strap "connected, Live off" state does not exist (RA-146).

**P8.** QA-P8-01..16 all map: P8-01..15, `shadow.archiveAllowlist` (SP2:664, :742), and the archiveFeedMerge and b3AdapterEpoch rows.

**P9.** QA-P9-01..16 all map: P9-01..23, `rightsBounded`, `exportCrossAccount`, `dialogOpenGuard`, and X-3's logout with a seeded flag (SP2:943).

**P14.** QA-P14-01..16 all map: P14-01..10, G8-3's 11k-character Sheet, and the cutover checks. RA-139 is closed at SP2:995 and :1043.

## FINDINGS

### P5

- **RA-128 S1 INTRODUCED (the remainder) · SP2:101-103, :127, :199, :1142; CH2:367, :374-378 · The owed-withdrawal text contradicts item 126 and the charter.**
  - SP2:103 removes the flag only when the server "confirms there is no consent … and never otherwise".
  - Under item 126 the server answers `superseded` and keeps the newer grant, so "no consent" never comes. Built as SP2 says, the flag stands for ever: no health read, and no session start (item 119), on that phone.
  - Built with a plain withdraw instead, it withdraws the newer grant. That is exactly what item 126 forbids.
  - SP2:101 sets the flag only after the send fails. CH2:178 (rule 1) writes it before the first send. With SP2's order, an `am kill` during `declining` leaves no flag and no retry.
  - SP2:127 and :1142 keep the `grantedAt` mechanism, which CH2:1642 replaced with `compensates`.
  - SP2:199 keeps the two-step "re-read, then withdraw", which CH2:373 made one atomic call.
  - CH2:367 still says "fork P5-G". The test list at CH2:374-378 has no `superseded` branch.
  - **Fix:**
    - SP2 §0.11 sets the flag before the first compensating send.
    - It is removed on any of the server's four confirmations (`compensated`, `notRecorded`, `alreadyWithdrawn`, `superseded`) or on deletion, and never on a network error or a 401.
    - SP2:127 and :1142 become "ruled by item 126", with the mechanism from CH2:529.
    - SP2:199 becomes the one compensating call.
    - CH2:367 becomes the `superseded` branch, and CH2:378 gains its test case.
  - **Pin:** the revised `mobile/KokonadaHealth/src/__tests__/shadow.owedWithdraw.test.ts` below, plus `backend/tests/shadow.consentCompensate.test.js` case 3.

- **RA-145 S0 INTRODUCED · CH2:362-368 (C-P5-6), CH2:75 ("bounded … by a timer race, never by abort"), CH2:415 · A grant request still in flight lands after its compensation and records a consent the person refused.**
  - Because the bound never aborts, the ambiguous grant POST may still be in flight (a hung connection, a proxy buffer) when Decline sends `compensates: reqX`.
  - The server finds no reqX and answers `notRecorded`. The client removes the marker. Then the late grant lands and is recorded as a current grant.
  - The same happens after `alreadyWithdrawn`, and after a plain Decline from the question state that CH2:415's Retry path returns to.
  - The result is Art. 9 processing under a refused consent, with no device marker left to retry. That is a wrong production write.
  - **Fix:**
    - `compensates` writes a per-user tombstone for reqX whichever branch it takes. A grant POST carrying a tombstoned requestId writes nothing and answers not granted.
    - On the client, once an Agree's answer was not received in this presentation, every later Decline uses the compensating call with that requestId, including after a re-read that showed no grant.
  - **Pin:** `backend/tests/shadow.consentCompensate.test.js` cases 1 and 2, plus a consentModel row: an ambiguous Agree, then Retry, then the question state, then Decline → 1 POST carrying `compensates`.

- **RA-148 S2 INTRODUCED · SP2:198 ("with the pair. Agree is the retry"), SP2:172 (notice variants inside the hash tuple) vs CH2:343 and :415 · The spec and the charter disagree on whether a grant can be sent from `submit_error`.**
  - The charter says Retry never re-sends a grant and that no notice is ever above an Agree, so the archive holds no notice-variant entries.
  - Built as SP2 says, every Agree from `submit_error` declares a tuple the archive lacks: 409 `unknown_text`, and a submit_error loop.
  - **Fix:** one state definition. `submit_error` offers Retry, which re-reads and then returns to the question state, and Decline. Drop the notice keys from the hashed tuple in SP2:172. Alternatively the charter adopts SP2 and the archive gains the notice variants.
  - **Pin:** the CH2:484 row "Retry from submit_error sends 0 grant POSTs".

- **RA-147 S2 INTRODUCED · CH2:370 ("timed at or after the grant") · Item 118 and item 127 decide on an unspecified clock.**
  - If "after" reads the device-reported `recordedAt` (`BiometricLog`, as seeded in `backend/tests/consentWithdrawalErasure.integration.test.js:72-74`):
    - a phone clock running behind keeps the learned taste after health data arrived under the grant;
    - a phone clock running ahead purges it with no such data.
  - **Fix:** compare the server's insertion time (the ObjectId time or a server-set `createdAt`) with the grant row's server time.
  - **Pin:** `shadow.consentCompensate` cases 5 and 6.

- **RA-149 S2 INTRODUCED · SP2:260 (`consent.error.submit.renew`: "…readings, baseline and learned taste…"), SP2:199, SP2:265 (document clause) · Item 127 makes the renew line false.**
  - At renewal the learned taste is now kept, and only the readings and the baseline go.
  - The accepted residual (CH2:537: another phone sent health data after the grant, so the full purge runs) stays as a row.
  - **Fix:** redraft the R line and the SP2:199 row to "the readings and the baseline". G12F's truth check names the pin.
  - **Pin:** `shadow.consentCompensate` case 4.

### P6

- **RA-146 S1 INTRODUCED · CH2:677 ("Receiving" = the last accepted push), CH2:684, :767-768; SP2:437-438, :366, :528-529, :533; CH2:845 · Item 124 breaks the strap's states and copy.**
  - Under item 124 the phone sends heart rate only while Live is on, or once on a heart press. With Live off there is no push, so:
    - every paired strap reads `strap.lost` ("Not receiving…"), which is false;
    - in `connect` mode at first run (no session, Live off) the strap never reaches "receiving", so it never resolves the gate (SP2:365-366). Only mood only can leave the page.
  - The pairing flow also mints `whr_` and streams on pairing (CH2:767).
  - The copy says "while you listen / while a session plays it … sends", which item 124 makes false: `connect.strap.desc`, `connect.strap.disclosure.body`, `connect.hc.desc` (P6-G B's near-live Health Connect feed through `/watch/hr`), and P5's document clause.
  - **Fix:**
    - "Receiving" becomes the last notification on the phone from the chosen device within DEC-087's limit, independent of any push.
    - The `whr_` mint and the push (strap, and the Health Connect fallback) start only on Live on or on a press, through `healthReadAllowed`.
    - `health.off` and refused-push states apply only while sending.
    - A new strap state: "Connected · Last signal" with Live off, with a capture ID.
    - The copy and §0.13 item 116's line gain "only while Live is on, or when you ask".
    - CH2:845's G11P line runs with Live on, and adds a Live-off case: 0 `/watch/hr` requests during a playing session.
    - The P6-G lane-rule test includes Live.
  - **Pin:** `mobile/KokonadaHealth/src/__tests__/shadow.liveHrSendsOnlyWhenLive.test.ts` below, plus connectModel rows:
    - Live off with phone readings inside the limit → Connected, never `strap.lost`;
    - connect mode, first phone reading → resolves after the hold with 0 `/watch` requests;
    - Live on with a 403 consent push → `health.off`;
    - no phone reading past the limit → `strap.lost`.

- **RA-150 S2 INTRODUCED · CH2:100 ("destructive or consent action"), SP2:43 (G11e only on destructive rows), SP2:568 · The disclosure Dialogs are not named for the open guard.**
  - A double tap on Set up or Pair, when P5 short-circuits on `ready`, can land the second tap on Continue and launch the Health Connect sheet or `BLUETOOTH_CONNECT` before the disclosure was read (CMP-078).
  - **Fix:** name `connect.hc.disclosure` and `connect.strap.disclosure` under the open guard. P6-10 adds a double tap within 100 ms → 0 chooser calls and 0 sheets.
  - **Pin:** a `shadow.dialogOpenGuard` case with a non-destructive confirm.

- **RA-152 S3 INTRODUCED · SP2:422 vs SP2:567 · The Health Connect consent-stale row has no capture ID.**
  - **Fix:** add it to P6-09 (`health.stale` · Review).
  - **Pin:** the P6-09 manifest.

### P14

- **RA-151 S3 INTRODUCED · SP2:1053 vs CH2:1412, :1641 · The spec contradicts the charter on where the notices file lives.**
  - The spec says the notices file lives outside the slice "at the path the charter names". The charter keeps it in the PAGE SLICE and declines RA-143.
  - I accept the charter's reason: `package-lock.json` is COMMON, so every dependency PR already makes every page stale. RA-143 is WITHDRAWN.
  - **Fix:** SP2:1053 states the charter's path.
  - **Pin:** none (text).

## Findings that fail a line
- P5 fails on RA-128, RA-145 and RA-148.
- P6 fails on RA-146.
- RA-147, RA-149, RA-150, RA-151 and RA-152 are TASKS rows and fail no line.
- P6 and P9 cite P5 §0.11. Their own owed states (P6-27, P9-22) stay correct once RA-128's text fix lands in P5's spec.

## BLOCKING IDS
RA-145 (S0), RA-128 (S1), RA-146 (S1).

## NOT VERIFIED
- RA-145 S0: needs `backend/tests/shadow.consentCompensate.test.js` green on the held branch, then X-3 at the M4 head (a grant POST held on a throttled proxy, Decline, then the late delivery → not granted).
- RA-146 S1: needs `shadow.liveHrSendsOnlyWhenLive` green, then G11P's release-build network log with Live off during a strap session (0 `/watch/hr`).
- RA-128 S1: needs the revised `shadow.owedWithdraw` green, then X-3 with two emulators (a grant on B while A holds a flag → `superseded`, A's flag removed, B's grant stands).
- RA-147 S2: needs `shadow.consentCompensate` cases 5 and 6.
- RA-131 S2: still needs X-3 on API 34 and 36.

## PRIOR FINDINGS (G1, status in the R2 artefacts; "adopted" means the text landed and the pin is still owed)

| ID | Status | Where |
|---|---|---|
| RA-93..96, RA-104, RA-105, RA-116 | carried (above) | — |
| RA-127 | aligned; DEC-142 record owed; amended by RA-146 | SP2:342-345, CH2:873 |
| RA-129 | adopted | CH2:169-185, SP2:104-108 |
| RA-130 | adopted | CH2:181, SP2:761, :825 |
| RA-131 | adopted; NOT VERIFIED | SP2:421, CH2:742 |
| RA-133 | adopted | CH2:336, SP2:179-182 |
| RA-134 | adopted | CH2:144, :408; SP2:203 |
| RA-136 | adopted | CH2:159, :167 |
| RA-137 | adopted | CH2:64, SP2:18, :316-323 |
| RA-138 | adopted; amended by RA-149 | SP2:198, :260 |
| RA-139 | FIXED | SP2:995, :1043 |
| RA-140 | adopted | CH2:210-217, SP2:248, :522, :870-876 |
| RA-141 | adopted | CH2:82, SP2:60, :804 |
| RA-142 | adopted; the grep handling is the orchestrator's | SP2:19, CH2:34 |
| RA-143 | WITHDRAWN (accepted) | CH2:1641 |
| RA-144 | adopted | SP2:664 |
| RA-97..103, RA-106..115, RA-117..125 | unchanged from G1:1247-1280 | — |

## PROPOSED TESTS

The first file supersedes the round-1 source of `shadow.owedWithdraw` (G1:231-340). Each file goes in its package; the developer reads it as untrusted.

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.owedWithdraw.test.ts
// RA-128 (S1), RA-129 (S2), RA-130 (S2), RA-145 (S0, client half) · items 112, 119, 126 (Round 30), B3X-3 rules 1-5,
// C-P5-6, QA-189 (proposed). The marker is written before the first compensating send, survives the process, blocks
// health reads, and is removed on any of the server's four confirmations (compensated, notRecorded, alreadyWithdrawn,
// superseded), never on a network error or a 401. The compensating call names the ambiguous grant's requestId. Real
// AuthSession and adapters over FakeApi; the KV is a Map that outlives jest.resetModules, as device storage outlives the
// process. RED until src/app/adapters/consentAdapter.ts and src/health/healthReadGate.ts exist. Only
// `configureConsentAdapter`, `configureHealthReadGate`, `grant`, `declineAfterAmbiguous`, `settleOwed`,
// `healthReadAllowed`, `accountAdapter.logout`, the body fields `requestId`, `compensates` and `outcome`, the module
// paths and the outcome kinds may adapt. Routes are scripted withdraw-first in case FakeApi matches by prefix.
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
const withdrawPosts = (api: FakeApi) => api.log.filter((r) => r.method === 'POST' && r.path === '/api/consent/withdraw');
const grantPosts = (api: FakeApi) => api.log.filter((r) => r.method === 'POST' && r.path === '/api/consent');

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
  const gate = require('../health/healthReadGate');
  gate.configureHealthReadGate?.({ kv });
  return { api, consent, gate };
}

async function leaveOwed(): Promise<string> {
  const w = await launch((api) => {
    api.on('POST', '/api/consent/withdraw').networkError();
    api.on('POST', '/api/consent').networkError();
  });
  await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'ambiguous' });
  await expect(w.consent.declineAfterAmbiguous()).resolves.toMatchObject({ kind: 'unconfirmed' });
  const requestId = (grantPosts(w.api)[0]?.body as any)?.requestId;
  expect(typeof requestId).toBe('string');
  expect(device.has(MARKER)).toBe(true);
  return requestId;
}

beforeEach(() => { device.clear(); });

describe('shadow · items 112, 119, 126 · the owed withdrawal', () => {
  it('rule 1: the marker exists while the first compensating send is still in flight', async () => {
    const w = await launch((api) => {
      api.on('POST', '/api/consent/withdraw').never();
      api.on('POST', '/api/consent').networkError();
    });
    await expect(w.consent.grant({ intent: 'connectHealth' })).resolves.toMatchObject({ kind: 'ambiguous' });
    void w.consent.declineAfterAmbiguous();
    await flush();
    expect(withdrawPosts(w.api)).toHaveLength(1);
    expect(device.has(MARKER)).toBe(true);
  });

  it('RA-129: in the next process the marker stands and no health read may start', async () => {
    await leaveOwed();
    const w = await launch(() => {});
    expect(device.has(MARKER)).toBe(true);
    expect(w.gate.healthReadAllowed(A.id)).toBe(false);
  });

  it('RA-145: the compensating call names the ambiguous grant; no plain withdrawal is sent', async () => {
    const requestId = await leaveOwed();
    const w = await launch((api) => { api.on('POST', '/api/consent/withdraw').reply(200, { outcome: 'compensated' }); });
    await expect(w.consent.settleOwed()).resolves.toBe('clear');
    expect(withdrawPosts(w.api).map((r) => (r.body as any)?.compensates)).toEqual([requestId]);
    expect(device.has(MARKER)).toBe(false);
  });

  it.each(['notRecorded', 'alreadyWithdrawn', 'superseded'])('%s is a confirmation: clear, marker removed, nothing resent (item 126 for superseded)', async (outcome) => {
    await leaveOwed();
    const w = await launch((api) => { api.on('POST', '/api/consent/withdraw').reply(200, { outcome }); });
    await expect(w.consent.settleOwed()).resolves.toBe('clear');
    expect(device.has(MARKER)).toBe(false);
    await w.consent.settleOwed();
    expect(withdrawPosts(w.api)).toHaveLength(1);
  });

  it.each([
    ['a network error', (api: FakeApi) => { api.on('POST', '/api/consent/withdraw').networkError(); }],
    ['a 401 with a refused refresh', (api: FakeApi) => {
      api.on('POST', '/api/consent/withdraw').reply(401, { error: 'unauthorized' });
      api.on('POST', '/api/auth/refresh').reply(401, { error: 'refused' });
    }],
  ])('%s keeps the marker: blocked', async (_label, script) => {
    await leaveOwed();
    const w = await launch(script);
    await expect(w.consent.settleOwed()).resolves.toBe('blocked');
    expect(device.has(MARKER)).toBe(true);
  });

  it('RA-130: logout sends the owed withdrawal before the session is revoked', async () => {
    await leaveOwed();
    const w = await launch((api) => {
      api.on('POST', '/api/consent/withdraw').reply(200, { outcome: 'compensated' });
      api.on('POST', '/api/auth/logout').reply(200, {});
    });
    const { accountAdapter } = require('../app/adapters/accountAdapter');
    await accountAdapter.logout();
    const order = w.api.log.map((r) => `${r.method} ${r.path}`);
    const withdrawAt = order.indexOf('POST /api/consent/withdraw');
    expect(withdrawAt).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('POST /api/auth/logout')).toBeGreaterThan(withdrawAt);
  });
});
```

```js
// backend/tests/shadow.consentCompensate.test.js
'use strict';
// RA-145 (S0, INTRODUCED), RA-128 / item 126, item 127 (RA-149), RA-147 (S2) · C-P5-6, items 118, 126, 127.
// The compensating withdrawal on real Mongo. (1, 2) A grant whose request was compensated is never recorded later:
// `compensates` leaves a tombstone for that requestId whatever branch it took. (3) Item 126: when the latest grant came
// from another request, nothing is written and that grant stands. (4) Item 127: at renewal, with no health data after
// the compensated grant, the learned taste stays and the earlier readings go. (5, 6) "Health data after the grant" is
// judged on the server's clock, never on the reading's device time. RED until C-P5-6 lands. Only
// `compensateWithdrawal`, the `requestId` option of `recordConsent`, the outcome names and `ConsentRecord.latestFor`'s
// call shape may adapt. The 5 ms waits only separate two grant timestamps (latestFor fails closed on ties).
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;
jest.mock('../app/config/redis', () => ({ getRedis: () => null }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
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

jest.setTimeout(120000);
let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_consent_compensate_shadow' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), BiometricLog.deleteMany({}), ConsentRecord.deleteMany({}),
    RewardEvent.deleteMany({}), PersonalWeights.deleteMany({})]);
});
let infoSpy;
beforeEach(() => { infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {}); });
afterEach(() => { infoSpy.mockRestore(); });

let n = 0;
async function seedUser() {
  n += 1;
  return User.create({ ssoProvider: 'google', ssoId: `sso-shadow-${n}`, email: `shadow${n}@example.invalid`,
    wearableProvider: 'garmin', garminUserId: `garmin-shadow-${n}` });
}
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

describe('shadow · C-P5-6 · the compensating withdrawal', () => {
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
    await grant(u._id, 'req-old');
    await tick();
    await grant(u._id, 'req-new');
    await reading(u._id, new Date());
    await taste(u._id);
    const rowsBefore = await ConsentRecord.countDocuments({ userId: u._id });
    await expect(compensate(u._id, 'req-old')).resolves.toMatchObject({ outcome: 'superseded' });
    expect(await isGranted(u._id)).toBe(true);
    expect(await ConsentRecord.countDocuments({ userId: u._id })).toBe(rowsBefore);
    expect(await counts(u._id)).toEqual({ readings: 1, rewardEvents: 1, personalWeights: 1 });
  });

  it('4 · item 127: at renewal with no health data after it, the taste stays and the earlier readings go', async () => {
    const u = await seedUser();
    await grant(u._id, 'req-first');
    await reading(u._id, new Date());
    await taste(u._id);
    await tick();
    await grant(u._id, 'req-renew');
    await expect(compensate(u._id, 'req-renew')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await isGranted(u._id)).toBe(false);
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 1, personalWeights: 1 });
  });

  it("5 · RA-147: a reading inserted after the grant counts as after, even with a device time an hour earlier", async () => {
    const u = await seedUser();
    await taste(u._id);
    await grant(u._id, 'req-x');
    await tick();
    await reading(u._id, new Date(Date.now() - HOUR));
    await expect(compensate(u._id, 'req-x')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 0, personalWeights: 0 });
  });

  it('6 · RA-147: a reading inserted before the grant never counts as after, even with a device time an hour later', async () => {
    const u = await seedUser();
    await taste(u._id);
    await reading(u._id, new Date(Date.now() + HOUR));
    await tick();
    await grant(u._id, 'req-y');
    await expect(compensate(u._id, 'req-y')).resolves.toMatchObject({ outcome: 'compensated' });
    expect(await counts(u._id)).toEqual({ readings: 0, rewardEvents: 1, personalWeights: 1 });
  });
});
```

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.liveHrSendsOnlyWhenLive.test.ts
// RA-146 (S1, INTRODUCED) · item 124 (Round 29): the phone sends heart rate only while Live is on, or once on a
// "from your heart rate" press. A chosen strap's readings reach the phone whatever Live says; with Live off no request
// carries them (no /watch/hr push and no whr_ mint); Live on sends; Live off again stops at once. Real liveHr,
// bleHeartRate, liveHrClient and AuthSession over FakeApi, the QA-049 permission fake, and a BLE manager fake that
// delivers Heart Rate Measurement notifications (flags 0x00, uint8 bpm, base64). RED at 4bc06ef: the lane mints and
// pushes every reading, and takes no deviceId. Only `startLiveHr`'s option names, the session bindings `setLive` and
// `sendOnce`, the callback `onHr`, and the two scripted route paths and the token body may adapt.
export {};
import { PermissionsAndroid } from 'react-native';
import { FakeApi } from '../testing/api';
import { installPermissionFakes, type PermissionFakes } from '../testing/permissions';

let mockListener: ((error: unknown, characteristic: { value: string } | null) => void) | null = null;
class FakeManager {
  startDeviceScan = jest.fn();
  stopDeviceScan = jest.fn();
  destroy = jest.fn();
  connectToDevice = jest.fn(async (id: string) => {
    const device: any = {
      id,
      cancelConnection: jest.fn(async () => undefined),
      monitorCharacteristicForService: jest.fn((_s: string, _c: string, listener: any) => { mockListener = listener; return { remove: jest.fn() }; }),
    };
    device.discoverAllServicesAndCharacteristics = jest.fn(async () => device);
    return device;
  });
}
let mockManager: FakeManager;
jest.mock('react-native-ble-plx', () => ({ BleManager: jest.fn().mockImplementation(() => mockManager) }));

const CHOSEN = 'C0:FF:EE:00:00:01';
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };
const outbound = (api: FakeApi) => api.log.filter((r) => /\/watch\/(hr|token)/.test(r.path)).length;
const pushes = (api: FakeApi) => api.log.filter((r) => /\/watch\/hr/.test(r.path)).length;
const beat = (v: string) => mockListener?.(null, { value: v });
let fakes: PermissionFakes;

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
  mockManager = new FakeManager(); mockListener = null; fakes = installPermissionFakes();
});
afterEach(() => { fakes.restore(); jest.useRealTimers(); });

async function start() {
  fakes.platform('android', 34);
  fakes.ble.nextRequest('granted');
  await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
  jest.resetModules();
  const api = new FakeApi();
  api.on('POST', '/api/integrations/watch/token').reply(200, { token: 'whr_test', expiresIn: 3600 });
  api.on('POST', '/api/integrations/watch/hr').reply(200, {});
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
  const { startLiveHr } = require('../health/liveHr');
  const seen: number[] = [];
  const s = await startLiveHr({ onHr: (bpm: number) => { seen.push(bpm); } }, { deviceId: CHOSEN });
  await settle();
  return { api, s, seen };
}
const drain = async () => { await settle(); await jest.advanceTimersByTimeAsync(30_000); await settle(); };

describe('shadow · item 124 · heart rate leaves the phone only while Live is on', () => {
  it('Live off: nothing leaves; Live on: it is sent; Live off again: sending stops at once', async () => {
    const { api, s, seen } = await start();
    ['AEg=', 'AEk=', 'AEo='].forEach(beat); // 72, 73, 74
    await drain();
    expect(seen).toEqual([72, 73, 74]);       // control: the phone has every reading
    expect(outbound(api)).toBe(0);
    s.setLive(true);
    beat('AEs=');                              // 75
    await drain();
    expect(pushes(api)).toBeGreaterThan(0);    // control: the lane does send when allowed
    s.setLive(false);
    const before = outbound(api);
    ['AEw=', 'AE0='].forEach(beat);            // 76, 77
    await drain();
    expect(outbound(api)).toBe(before);
    expect(seen).toEqual([72, 73, 74, 75, 76, 77]);
    s.stop();
  });

  it('a heart press with Live off sends once, then nothing more', async () => {
    const { api, s } = await start();
    beat('AEg=');
    await drain();
    expect(outbound(api)).toBe(0);
    await s.sendOnce();
    await drain();
    const afterPress = pushes(api);
    expect(afterPress).toBe(1);
    ['AEk=', 'AEo='].forEach(beat);
    await drain();
    expect(pushes(api)).toBe(afterPress);
    s.stop();
  });
});
```

STABILITY: Nothing B3-specific is pinned, because no B3 code exists. In the R2 plan text these hold: the session epoch (CH2:66-72), the bounded calls with the export exception (CH2:74-82), the consent port's six rules (CH2:139-151), the one health-read gate (CH2:169-185), the server-side hash (CH2:334-343), the open guard (SP2:43) and the P8 allowlist (SP2:664). Accepted, and documented at CH2:537, :548 and :549: a reinstall loses the marker; item 127's under-statement when another phone sent data; the first-grant two-phone purge. RA-143 is withdrawn at CH2:1641.

G4-cosign P5: REVISE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (RA-128, RA-145, RA-148)
G4-cosign P6: REVISE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (RA-146)
G4-cosign P8: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
G4-cosign P9: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
G4-cosign P14: SIGN @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Owner questions: none. Items 124, 126 and 127 answer every legal fork these findings touch, and the fixes for RA-145, RA-147 and RA-148 are technical, inside C-P5-6 and P5's machine.

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
