## compliance-auditor
# P9 You and Vault: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- **Account:** `/me`, export (C-P9-1, C-P9-2 through SAF, no storage permission), and deletion (`DELETE /api/auth/account`).
- **Withdrawals:** the health-consent withdrawal and the age-consent withdrawal.
- **Google:** `signOut` and `revokeAccess`.
- **Health Connect:** the Manage access intent.
- **Mail:** the privacy contact through `mailto:`.
- **The policy and terms:** through P1's reader.
- **The connections summary row.**

## Must
1. **Export (C-P9-1):**
   - Garmin attribution travels with Garmin rows;
   - Spotify personal data is exported as stored, with no derived metric, cover art or audio;
   - compliance is named on the PR;
   - `you.export.desc` says "everything" only if Redis is covered (BE-041).

   Garmin's guidelines, per the search abstract (clause text UNVERIFIED), require that printouts and reports keep visible Garmin attribution. This supports H-B3-2.
2. **H-B3-2 stays (P0).** BLE rows and `wearableProvider` export as `garmin` (`backend/app/services/privacy/userDataExport.js:59`). BE-030 and BE-031 land before the export reaches anyone but the owner.
3. **The age-consent withdrawal (items 84, 106, 113):** one row opens one Dialog that explains and deletes in two taps, the same server-first deletion as Delete. The spec's `you.ageConsent.*` meets this. Play's account-deletion requirement is met by both paths. I re-read it on 2026-11-25 and did not re-fetch it today, because item 113 does not change the deletion surface.
4. **Deletion:**
   - Google `revokeAccess`;
   - CDM `disassociate()`;
   - the delete and withdraw copy is true only once DAN-050, BE-122 and BE-123 land.
5. The connections summary comes from C-P6-1's lanes, never `biometricProvider`.
6. Manage access is the per-app intent. There are no notification settings.

## Findings
- **CA-B3W1-09 (S2, truth gate; item 108).** `you.livingBackground.disclosure` ("If you allowed health data, it also responds to Kokonada's estimate") is true, and true only for a person who consented, once BE-264 and BE-266 stop server processing without consent. No build with this string reaches anyone but the owner before then.
- **CA-B3W1-11 (S3, HALT list).** This answers the charter's round-2 question: P9 shows the privacy-policy row (`openLegalDoc('privacy')`), so CMP-026 is added to P9's list. It closes with P14's.
- **CA-B3W1-12 (S2).** The J11 coverage gap also covers `src/pages/P9/**`.

## Store and provider status
- CMP-023 closes by item 59.
- CMP-043 closes on the owner's Pause & Guide (item 63; this closes my OQ-4 as a route). It stays open until it is done.
- CMP-038, CMP-081, CMP-139 and H-B3-2 stay HALT.
- H-B3-1: CLOSED.

## HALTs for gates.json
CMP-023 · CMP-026 · CMP-038 · CMP-043 · CMP-081 · CMP-139 · H-B3-2

## Verdict
NEEDS CHANGE (CA-B3W1-09 as a truth gate, CA-B3W1-11). Lab-only design may start.
## regulatory-researcher
# P9 · You and Vault · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied
- Items 84, 106 and 113: the age-consent withdrawal is one row and one Dialog, which explains and deletes the account in 2 taps (P9-H A).
- Item 54: the Living background disclosure.
- Item 52: deviation flags sit in the raw file and appear in the summary only as a category name.
- Item 22: the contact.
- Items 108, 110 and 112 bear on the consent lines.

## MUST
- **P9-M1. Rights come first:** withdraw, download, other requests, the age-consent withdrawal, then delete (REG-050; Art. 12(2); PPL ss.13–14).
- **P9-M2. Withdrawal is 2 taps,** equal to granting (Art. 7(3); QA-152).
- **P9-M3. The withdraw confirm and the done notice are true at the cutover head.**
  - Learned taste goes, all of it, including what was learned from skips under the contract basis (items 46 and 110; ADR-0015).
  - Sessions and points stay, without heart data. The music profile stays.
  - Notes follow DAN-133 and BE-266.
  - Health Connect permissions stay.
  - "A daily job completes it" holds only if C-P9-3 lands.
- **P9-M4. The export** (Arts 15(3) and 20(1)):
  - it is JSON, saved where the person chooses;
  - deviation flags are in the raw file (item 52);
  - its description says what the file holds, and the Redis scope is stated as C-P9-1 lands it.
- **P9-M5. Deletion runs on the server first, and its confirm does not overclaim.**
- **P9-M6. The consent state is true.**
  - On only for a current grant.
  - Never "On" while `owedWithdraw` is set for this uid (RR-B3W1-13).
- **P9-M7. The Living background disclosure sits beside the switch.** It says the field also responds to the estimate, only with consent (item 54).

## MUST NOT
- No guilt or loss wording (REG-069).
- No notification settings.
- No remote photo.
- No Withdraw, age-consent withdrawal or Delete on the owner's account at G11P.

## Findings
- **RR-B3W1-7 (shared with P6) · P1.** `you.health.desc.off` ("Kokonada uses no health data…") makes the same classification claim.
  - Fix: list the operations, as on P6.
- **RR-B3W1-12 · s.11(2) and A1 · P1.** `you.health.desc.on` ("uses your heart-rate readings to choose music and show them back") leaves out the state estimate, the baseline and sleep.
  - Fix: name the purposes that P5-M1 names.
- **RR-B3W1-13 · item 112 · P1.** While the owed-withdraw flag is set, the server may still answer "granted", so P9 would show "On" to a person who refused.
  - Fix: while the flag is set, P9 shows `you.withdrawing` and runs the retry, and never shows On. Add a rightsMachine row for it.
- **RR-B3W1-14 · A1, carried from draft §0.2 · P0.** `you.delete.desc` ("…and the data Kokonada holds about you") overclaims in the same way "everything" did.
  - Server logs, Sentry events and the privacy mailbox (a personal Gmail account, item 41) sit outside the cascade.
  - Fix: name what is deleted, and say that logs and messages sent to the privacy address are kept as the policy says.
- **RR-B3W1-15 · A1 · P1.** `you.delete.confirm.body` says "Server logs are kept for a short time". Railway's retention is UNVERIFIED.
  - Fix: owner question ש18.
- **RR-B3W1-16 · A1 and A2 · P1.** `you.ageConsent.confirm.body` lists what is deleted but omits the log line that the delete confirm carries. Two confirms for one deletion say different things.
  - Fix: the age-consent Dialog carries the same what-goes and what-stays text as `you.delete.confirm.body`, at budget. This is the failure mode the charter's P9-H names.
- **RR-B3W1-17 · truth freeze · P1.** These lines hold only if their code lands at the cutover head:
  - `you.withdraw.done` needs BE-122 / C-P9-3;
  - `you.health.desc.stale` needs BE-123 (item 45);
  - the notes clause needs DAN-133 / BE-266.
  - Fix: G12F re-checks each line against the head.

## OPEN
- **P9-O1:** ש18 (the period logs are kept).
- **P9-O2:** an objection item beyond the contact row (REG-055; OPS-449; Art. 21(4)), as an EU-grade note.

## Regulated slots
- **Bound:** `PRIVACY_POLICY_LABEL` and its twin; `legal.privacyContact`.
- **R:**
  - `you.health.status.*` and `.desc.*`;
  - `you.withdraw.label`, `.confirm.*`, `.done` and `.failed`;
  - `you.export.label` and `.desc`;
  - `you.rights.label` and `.desc`;
  - `you.ageConsent.label`, `.desc` and `.confirm.*`;
  - `you.delete.label`, `.desc`, `.confirm.*` and `.failed`;
  - `you.livingBackground.disclosure`.
- **N·G5:**
  - `you.section.yourData`: the group carries the other-rights row;
  - `you.withdrawing`: never says "deleted" before the answer;
  - `you.health.turnOn`: neutral, and records nothing itself;
  - `you.manageAccess` (CMP-072).
- **Dropped:** `you.withdraw.confirm.noRegrant`.

## T9
- DEC-073 `:106`, DEC-067 `:100`, DEC-064 `:97` and DEC-089 `:122`.
- Item 106 (on main only).
- Items 108–115.

## Build now
- The layout, the rights machine (including the flag state), the dialogs, the Toggle, and the N strings.
- The R strings as ReservedSlots.
- C-P9-4, which must keep `owedWithdraw` through logout (RR-B3W1-5).

## Waits for (c)
- Every R string.
- C-P9-3 (held).
- C-P9-1 after L0 records DEC-067.
- The REG-206 entry for `koko.prefs.<uid>.livingBackground`.

## By market
- **Israel:** s.13 (the export serves access) and s.14 (the contact row). There is no statutory erasure right beyond s.14 (REPRODUCTION).
- **EU grade:** Arts 7(3), 12, 15, 17, 20 and 21(4).

## HALTs
CMP-023, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2.
## resilience-auditor
# P9 · You and Vault · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Path roots, citation marks, origin labels and ids are as in the P5 resilience brief's opening section. Its section S binds here. P9's ranking:
- S1: RA-135, RA-93, RA-116, RA-96, RA-94 (identity), RA-95 (Turn on).
- S2: RA-141, RA-130, RA-136, RA-117, RA-118, RA-119, RA-98, RA-99, RA-109, RA-140.
- S3: RA-120.

## 1. P9 findings
- **RA-135 S1 INTRODUCED (section S) · CH:1086, :1184-1192 (P9-H A, ruled by item 113, RUL:261); SP:744-747, :749-754 · The age row deletes the account in two taps.**
  - The age-consent row and Delete account both reach deletion in two taps.
  - Without an open guard, one double tap on either row deletes the account.
  - **Pin:** `shadow.dialogOpenGuard` (below). The age-consent confirm runs the same deletion machine (one DELETE; RA-117's re-read) and is exclusive with every other right.
- **RA-93 S1 INTRODUCED (S0 in DRAFT; lowered because P9-E A′, CH:1171-1180, keeps the export bytes out of JS and the person picks the destination) · CH:1042-1048 (C-P9-2), CH:1102, :1194 (P9-I) · A's export can keep writing after A's session ends.**
  - The native module streams `GET /api/auth/account/export` with the Bearer header.
  - If A's session ends while the stream runs (Log out or a dead refresh family), the stream must stop. Otherwise A's decrypted record keeps writing to a file after A has left the phone, and B's P9 can report "saved".
  - The charter says it in words ("an answer after the session moved opens no dialog and leaves nothing behind"). No mechanism (a cancel on the session-ended event) and no test exist.
  - **Fix:**
    - The adapter subscribes to the session-ended event, calls the native cancel once, and settles `abandoned`.
    - The native side deletes the file it created (RA-118).
    - A late `saved` changes nothing.
  - **Pin:** `shadow.exportCrossAccount` (below; rewritten for A′). QA-181, QA-154.
- **RA-141 S2 INTRODUCED · CH:64-71 (every port call is bounded at 30 s by a timer race), CH:1035 (the export is streamed with backpressure), CH:1045 (native streams the download) · The 30 s bound cuts heavy exports and leaves the native download running.**
  - A heavy user's streamed export legitimately runs longer than 30 s. BiometricLog allows 100k rows a user (`be/app/models/BiometricLog.js:35,48-49`, b4416eb).
  - A whole-call bound at 30 s fails every heavy export: Art. 15 and 20 are refused to exactly the people with the most data.
  - A JS timer race also leaves the native download running after the adapter has said `failed`, which leaves a file or a second download.
  - **Fix:**
    - The export is bounded by inactivity: no byte for T_timeout → cancel natively → failed.network.
    - A generous total ceiling, sized from the measured 100k-row run, sits on top.
    - The native cancel runs on every bound.
  - **Pin:** `shadow.rightsBounded`, export cases (below).
- **RA-116 S1 EXPOSED · CH:1035 · The export lock may be per process.**
  - Status: the fix is adopted (streamed, one at a time, 429 with Retry-After).
  - Addition: the one-export-per-user lock must be shared across instances and must expire (Redis with a TTL, released in `finally`). An in-process map is per container and survives a crashed stream forever.
  - **Pin:** `be/tests/shadow.exportStreamed.test.js` (DRAFT lines 1578-1683, unchanged), plus a case where an export that throws midway releases the lock, using `be/tests/helpers/realRedis.js` if the lock lives in Redis.
- **RA-130 (see the P5 brief):** P9-I must send an owed withdrawal before logout.
- **RA-136 S2 INTRODUCED · CH:136 (B′: `FieldView.tsx` gains `enabled`, "default true") · The field draws by default.**
  - A field page that forgets the preferences port draws the field for a person who turned it off. That breaks DSN-051 ("Off means no field anywhere") and fails open, the opposite of RA-98's polarity.
  - The charter's own named failure mode ("a field page that forgets the port") is exactly this.
  - **Fix:** `enabled` is a required prop, with no default. Every call site passes it from the preferences port.
  - **Pin:** `m/src/__tests__/shadow.fieldViewEnabled.test.ts` (below).
- **Carried from DRAFT, adopted, pins owed:**
  - RA-117 S2: CH:1099 and SP:753.
  - RA-118 S2: CH:1046 and SP:739-740.
  - RA-119 S2: CH:1053.
  - RA-120 S3: CH:1079, :1064 and SP:704, :730, :762.
  - RA-98 S2: CH:138-143 and SP:762.
  - RA-109: C-P9-4's key list, CH:1058-1062.
- **Rulings:**
  - Item 113 is consistent with CH:1086 and SP:744-747. Only RA-135 is owed.
  - Ruling 112's marker joins C-P9-4's deletion list (CH:1062). RA-130 covers logout.

## 2. P9 state matrix
| QA id | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P9-01 | loading | identity pending: a blank disc and static bars after 400 ms; the rights stay usable | P9-15 |
| QA-P9-02 | empty | no consent ever: Off + Turn on; Connections "None connected" | P9-02 |
| QA-P9-03 | partial | a partial server erasure still reads done (OD-8) | rightsMachine row |
| QA-P9-04 (MB-050) | stale | {granted, stale} reads stale, never On | youModel row; P9-03 |
| QA-P9-05 (QA-005) | offline | network rights show `you.needsReach`; Log out, Other requests and the reader work; the last good identity stays | P9-15 |
| QA-P9-06 (QA-003) | error | withdraw, delete and export failures each re-read first, then failed + Try again | rightsBounded; P9-07, P9-10, P9-13 |
| QA-P9-07 (QA-009, QA-185) | slow | withdraw and delete bounded at 30 s and re-read; the export bounded by inactivity (RA-141) | rightsBounded |
| QA-P9-08 | reduced motion | crossfades 150 ms; Toggle instant | P9-01-LM |
| QA-P9-09 | battery saver | low tier | P9-01-DB |
| QA-P9-10 (QA-152) | 200% font | Dialog bodies (260-280 characters) scroll; actions pinned and in the tree | Dialog test; P9-04, P9-11, P9-19 at 2.0 |
| QA-P9-11 | RTL | email isolated; Toggle mirrors; rights order unchanged | P9-01-DR |
| QA-P9-12 | width 320 | every confirm reachable | P9-16 |
| QA-P9-13 | large screen and landscape | 560 column; the Dialog on `-LS` keeps both actions | P9-17, P9-04-LS |
| QA-P9-14 (QA-019, QA-181) | account switch | identity, export and holds dropped by epoch; the export is cancelled natively | exportCrossAccount, b3AdapterEpoch |
| QA-P9-15 (QA-153, QA-152) | order and taps | rights before preferences; 2 taps for withdraw, grant and age withdrawal | rightsMachine; P9-18 |
| QA-P9-16 (QA-191) | destructive Dialogs | the opening press never confirms; a confirm runs once | dialogOpenGuard; G11e double tap |

## 3. P9 stress and boundary cases
- **Rapid input:**
  - a double tap on Withdraw, Delete or the age row (RA-135);
  - a double Download → one export, and the server answers the second with 429 + Retry-After;
  - Delete during an export → refused as exclusive.
- **Process death** during the SAF picker (orphan → cancelled, the file deleted) and during a withdrawal or deletion (re-read on relaunch).
- **Log out** while an export streams (cancelled), while a withdrawal runs (awaited ≤ 30 s), and with an owed withdrawal pending (sent first, RA-130).
- **A session that dies** (refresh refused) during deletion → RA-117's re-read → ACCOUNT_DELETED.
- **Export scale:** a 100k-row fixture measured before G11P (memory and event-loop delay); a crash midway releases the lock.
- **Living background:** SecureStore returns false → kept in memory, retried at the next foreground; a uid change → re-read; subscribe and unsubscribe ×50 → back at baseline (QA-103).

## 4. Required captures for P9
- **Jest and backend:**
  - `shadow.exportCrossAccount`;
  - `shadow.rightsBounded`;
  - `shadow.dialogOpenGuard`;
  - `shadow.fieldViewEnabled`;
  - `shadow.b3AdapterEpoch` (identity);
  - `be/tests/shadow.exportStreamed.test.js` plus the lock-release case;
  - the exportFile orphan test;
  - the owed-erasure test (RA-119);
  - rightsMachine (one right at a time; P9-I with the RA-130 rule; QA-152; QA-153);
  - C-P9-4's key families including `koko.consent.<uid>.owedWithdraw`;
  - QA-154;
  - MB-049 (the feed stops before the POST).
- **G11e:** P9-01..21 (SP:844-864), plus the open-guard double taps.
- **X-3, with seeded grants (ruling 10):**
  - the SAF save on API 34 and 36, including the orphan case under "Don't keep activities";
  - a withdrawal past the bound;
  - a deletion whose answer is dropped after commit → ACCOUNT_DELETED;
  - the age-consent deletion;
  - the two-account export run (A starts Download on a throttled network, logs out, B signs in → no DocumentsUI line after the switch, no file left);
  - logout with an owed withdrawal (marker seeded).
- **G11P:**
  - the save, only after RA-116's measured run, with snapshots of `/api/consent/status` and `/api/auth/me` before and after;
  - Off across P2 and P10;
  - never Withdraw, the age-consent withdrawal or Delete on the owner's account.

## 5. False-green traps for P9
- `be/tests/gdprExportController.test.js` mocks the service (b4416eb).
- Rights tests that add latency but never use `.never()`.
- An export that finishes before the account switch.
- A deletion test where the DELETE answers.
- A Dialog test that presses only after the fade.
- A key-removal check that looks only at keys the test wrote.
- An in-process export lock tested in one process.

## 6. PROPOSED TESTS (P9)
- **`m/src/__tests__/shadow.exportCrossAccount.test.ts` (rewritten for P9-E A′):**
```ts
// RA-93 (S1, INTRODUCED) · QA-019, QA-154, QA-181 (proposed), C-P9-2, P9-I. The account adapter owns the whole export
// under one session epoch. When the session that started it ends, the native stream is cancelled once, the outcome is
// `abandoned`, a late `saved` changes nothing, and the access token never travels in a URL. Real AuthSession over
// FakeApi; the C-P9-2 native wrapper is a stateful fake (start → handle with progress, finish and cancel). RED until
// mobile/KokonadaHealth/src/app/adapters/accountAdapter.ts and mobile/KokonadaHealth/src/platform/exportFile.ts exist.
// Only `accountAdapter`, `export`, `streamExportToDocument`, its option names and the outcome kinds may adapt.
export {};
import { FakeApi } from '../testing/api';

type MockJob = { url: string; headers: Record<string, string>; cancelled: number; finish: (o: { kind: string }) => void };
const mockJobs: MockJob[] = [];
jest.mock('../platform/exportFile', () => ({
  streamExportToDocument: (opts: { url: string; headers: Record<string, string> }) => {
    let finish!: (o: { kind: string }) => void;
    const promise = new Promise<{ kind: string }>((r) => { finish = r; });
    const job = { url: opts.url, headers: opts.headers, cancelled: 0, finish };
    mockJobs.push(job);
    return { promise, cancel: () => { job.cancelled += 1; finish({ kind: 'cancelled' }); } };
  },
}), { virtual: true });

const A = { id: 'a'.repeat(24), displayName: 'A', email: 'a@example.invalid' };
const B = { id: 'b'.repeat(24), displayName: 'B', email: 'b@example.invalid' };
const flush = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

function load() {
  jest.resetModules();
  mockJobs.length = 0;
  const api = new FakeApi();
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  const { currentUserStore } = require('../auth/currentUser');
  const { accountAdapter } = require('../app/adapters/accountAdapter');
  return { api, authSession, currentUserStore, accountAdapter };
}
async function signIn(w: ReturnType<typeof load>, who: typeof A, tag: string) {
  await w.authSession.setSession({ access: `access-${tag}`, refresh: `krt-${tag}` });
  w.currentUserStore.getState().setUser(who);
}
const auth = (h: Record<string, string>) => h.Authorization ?? h.authorization;

describe("shadow · RA-93 · A's export stops when A's session ends", () => {
  it('control: one session, one stream, the Bearer header, no token in the URL, saved', async () => {
    const w = load();
    await signIn(w, A, 'A');
    const p = w.accountAdapter.export();
    await flush();
    expect(mockJobs).toHaveLength(1);
    expect(mockJobs[0].url).not.toMatch(/access-A|krt-A/);
    expect(auth(mockJobs[0].headers)).toBe('Bearer access-A');
    mockJobs[0].finish({ kind: 'saved' });
    await expect(p).resolves.toMatchObject({ kind: 'saved' });
  });

  it("A's session ends while the stream runs: cancelled once, abandoned, and a late 'saved' changes nothing", async () => {
    const w = load();
    await signIn(w, A, 'A');
    const p = w.accountAdapter.export();
    await flush();
    expect(mockJobs).toHaveLength(1);
    await w.authSession.clear();
    w.currentUserStore.getState().clear();
    await signIn(w, B, 'B');
    await flush();
    expect(mockJobs[0].cancelled).toBe(1);
    mockJobs[0].finish({ kind: 'saved' });
    await expect(p).resolves.toMatchObject({ kind: 'abandoned' });
    expect(mockJobs).toHaveLength(1);
  });
});
```

- **`m/src/__tests__/shadow.rightsBounded.test.ts` (rewritten):**
```ts
// RA-96 (S1, EXPOSED), RA-117 (S2), RA-141 (S2, INTRODUCED) · QA-009, QA-185 (proposed), CH §0.5, CH P9 §4, C-P9-2.
// Every right ends. A withdrawal or deletion the network never answers is bounded inside the adapter and decided by a
// re-read. The export, streamed natively (P9-E A′), is bounded by inactivity, never by its total length, and is
// cancelled natively when the bound fires. The fakes ignore every abort signal, as FakeApi.never() does, so only a timer
// race inside the adapter can end a call. RED until accountAdapter.ts and platform/exportFile.ts exist. Only the bindings
// (`accountAdapter`, `withdraw`, `deleteAccount`, `export`, `streamExportToDocument`), the OUTCOME names and
// REFRESH_DEADLINE_MS (re-read from auth/session.ts at the build head) may adapt.
export {};
import { FakeApi } from '../testing/api';

const BOUND_MS = 30_000;
const REFRESH_DEADLINE_MS = 15_000;
const OUTCOME = { withdrawn: 'withdrawn', deleted: 'deleted', failed: 'failed', saved: 'saved' } as const;
const STATUS = (granted: boolean) => ({ granted, staleVersion: false, currentVersion: 1 });
type MockJob = { cancelled: number; finish: (o: { kind: string }) => void; progress: (bytes: number) => void };
const mockJobs: MockJob[] = [];
jest.mock('../platform/exportFile', () => ({
  streamExportToDocument: (opts: { onProgress?: (bytes: number) => void }) => {
    let finish!: (o: { kind: string }) => void;
    const promise = new Promise<{ kind: string }>((r) => { finish = r; });
    const job = { cancelled: 0, finish, progress: (b: number) => { opts.onProgress?.(b); } };
    mockJobs.push(job);
    return { promise, cancel: () => { job.cancelled += 1; finish({ kind: 'cancelled' }); } };
  },
}), { virtual: true });

async function load() {
  jest.resetModules();
  mockJobs.length = 0;
  const api = new FakeApi();
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
  const { accountAdapter } = require('../app/adapters/accountAdapter');
  return { api, accountAdapter };
}

beforeEach(() => { jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] }); });
afterEach(() => { jest.useRealTimers(); });

describe('shadow · RA-96 · every right ends, and a lost answer is decided by a re-read', () => {
  it('a withdrawal the network never answers ends within the bound; a status read that says withdrawn reads as done', async () => {
    const w = await load();
    w.api.on('POST', '/api/consent/withdraw').never();
    w.api.on('GET', '/api/consent/status').reply(200, STATUS(false));
    const p = w.accountAdapter.withdraw();
    await jest.advanceTimersByTimeAsync(BOUND_MS);
    await expect(p).resolves.toMatchObject({ kind: OUTCOME.withdrawn });
  });

  it('RA-117: a deletion whose answer is lost, then a 401 for the account and a refused refresh, reads as deleted', async () => {
    const w = await load();
    w.api.on('DELETE', '/api/auth/account').never();
    w.api.on('GET', '/api/auth/me').reply(401, { error: 'gone' });
    w.api.on('POST', '/api/auth/refresh').reply(401, { error: 'refused' });
    const p = w.accountAdapter.deleteAccount();
    await jest.advanceTimersByTimeAsync(BOUND_MS + REFRESH_DEADLINE_MS);
    await expect(p).resolves.toMatchObject({ kind: OUTCOME.deleted });
  });

  it('an export with no byte for the bound ends failed, is cancelled natively once, and frees the next right', async () => {
    const w = await load();
    w.api.on('POST', '/api/consent/withdraw').reply(200, STATUS(false));
    const p = w.accountAdapter.export();
    await jest.advanceTimersByTimeAsync(0);
    expect(mockJobs).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(BOUND_MS);
    await expect(p).resolves.toMatchObject({ kind: OUTCOME.failed });
    expect(mockJobs[0].cancelled).toBe(1);
    const next = w.accountAdapter.withdraw();
    await jest.advanceTimersByTimeAsync(0);
    await expect(next).resolves.toMatchObject({ kind: OUTCOME.withdrawn });
  });

  it('RA-141: an export that keeps sending bytes for 60 s is never cut, and saves', async () => {
    const w = await load();
    const p = w.accountAdapter.export();
    await jest.advanceTimersByTimeAsync(0);
    for (let i = 1; i <= 12; i += 1) {
      mockJobs[0].progress(i * 65_536);
      await jest.advanceTimersByTimeAsync(5_000);
    }
    expect(mockJobs[0].cancelled).toBe(0);
    mockJobs[0].finish({ kind: 'saved' });
    await expect(p).resolves.toMatchObject({ kind: OUTCOME.saved });
  });
});
```

- **`m/src/__tests__/shadow.dialogOpenGuard.test.ts` (new):**
```ts
// RA-135 (S1, INTRODUCED) · RA-99, QA-152, QA-191 (proposed), P9-H A (ruling 113), P9 Delete account and Withdraw consent,
// P6 Disconnects, the F10 Dialog (SP P5 §0.4). The press that opens a destructive Dialog never confirms it: the actions
// ignore presses until the open fade has ended plus the guard, and a confirm runs once. Real Dialog under
// react-test-renderer with fake timers. RED until mobile/KokonadaHealth/src/design/v2/components/Dialog/Dialog.tsx exists,
// and RED against a Dialog that guards only its close. Only the import path, the prop names, the testIDs and
// OPEN_SETTLE_MS (the open fade read from the motion token, plus 300; never below 300) may adapt.
export {};
import React from 'react';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

const OPEN_SETTLE_MS = 200 + 300; // the open fade (re-read the motion token at G9) plus the guard
const pressables = (r: ReactTestRenderer, id: string) =>
  r.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function');
const press = (r: ReactTestRenderer, id: string): boolean => {
  const [n] = pressables(r, id);
  if (!n) return false;
  act(() => { n.props.onPress({ nativeEvent: {} }); });
  return true;
};

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

function open(onConfirm: jest.Mock, onCancel: jest.Mock): ReactTestRenderer {
  const { Dialog } = require('../design/v2/components/Dialog/Dialog');
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(React.createElement(Dialog, {
      visible: true, title: 'Delete your account?', body: 'x'.repeat(260), confirmLabel: 'Delete account',
      cancelLabel: 'Cancel', destructive: true, onConfirm, onCancel, testID: 'dialog',
    }));
  });
  return r;
}

describe('shadow · RA-135 · the press that opens a destructive Dialog never confirms it', () => {
  it('a confirm press 80 ms after open does nothing', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const r = open(onConfirm, onCancel);
    act(() => { jest.advanceTimersByTime(80); });
    expect(press(r, 'dialog.confirm')).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('control: after the open settles, a double press confirms exactly once', () => {
    const onConfirm = jest.fn();
    const r = open(onConfirm, jest.fn());
    act(() => { jest.advanceTimersByTime(OPEN_SETTLE_MS); });
    expect(press(r, 'dialog.confirm')).toBe(true);
    press(r, 'dialog.confirm');
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
```

- **`m/src/__tests__/shadow.fieldViewEnabled.test.ts` (new):**
```ts
// RA-136 (S2, INTRODUCED) · B3X-2 B′, RA-98, DSN-051 ("Off means no field anywhere"). FieldView's `enabled` must never
// default to on: every production call site passes it explicitly and spreads no props into FieldView (a spread can hide
// it). Walks the TypeScript AST of every non-test file under src. The vacuity guard needs at least one call site.
export {};
import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, parseSource, readSource } from '../testing/guards/sourceFiles';

const rel = (f: string) => path.relative(SRC_ROOT, f).split(path.sep).join('/');
function sites(): Array<{ file: string; hasEnabled: boolean; spreads: boolean }> {
  const out: Array<{ file: string; hasEnabled: boolean; spreads: boolean }> = [];
  for (const f of walkSources(SRC_ROOT).filter((x) => !isTestFile(x))) {
    const visit = (n: ts.Node): void => {
      if ((ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && ts.isIdentifier(n.tagName) && n.tagName.text === 'FieldView') {
        const props = n.attributes.properties;
        out.push({
          file: rel(f),
          hasEnabled: props.some((p) => ts.isJsxAttribute(p) && ts.isIdentifier(p.name) && p.name.text === 'enabled'),
          spreads: props.some((p) => ts.isJsxSpreadAttribute(p)),
        });
      }
      ts.forEachChild(n, visit);
    };
    visit(parseSource(readSource(f), f));
  }
  return out;
}

describe('shadow · RA-136 · no FieldView draws by default', () => {
  const found = sites();
  it('there is at least one call site (vacuity guard)', () => { expect(found.length).toBeGreaterThan(0); });
  it('every call site passes `enabled` and spreads nothing', () => {
    expect(found.filter((s) => !s.hasEnabled || s.spreads).map((s) => s.file)).toEqual([]);
  });
});
```

- **`be/tests/shadow.exportStreamed.test.js`:** full source as DRAFT lines 1578-1683, unchanged. Add a fourth case once the lock's home is chosen: an export whose second collection read throws midway → the response ends with an error, and the next export for the same account runs (200), never 429.
