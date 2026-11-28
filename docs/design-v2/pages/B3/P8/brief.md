## compliance-auditor
# P8 Archive: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- `GET /api/sessions` through the archive adapter, plus C-P8-1's `taps`.
- No provider is drawn, and there is no mark, permission, link or export.

## Must
1. **The adapter strip:**
   - it maps only `{id, createdAt, source, taps, erased}`;
   - it drops `tracks`, `trackCount`, `provider`, `contextPrompt`, `activity`, `activityLabel` and `skipCount`;
   - a static test pins the strip.

   This keeps Spotify metadata, the free-text note (item 108) and skip data (item 110) off the page.
2. No device cache (CMP-022, QA-097).
3. "From your points" shows only when real taps exist. Placeholder `{x:0,y:0}` rows get `taps:[]` (C-P8-1).
4. Beginning again goes through P2 (P8-A B). P8 emits nothing, so P2's AI line and estimate gate apply.

## Findings
- **CA-B3W1-08 (S3, NEEDS CHANGE to the HALT list).** CMP-008 is not a P8 surface. Under P8-B, with the strip test, P8 draws no Spotify content, no link and no attribution slot.
  - Fix: take CMP-008 off P8's list. It still closes through OPS-501 for P3.
  - Condition: if any track metadata ever returns to P8, CMP-008 returns with it.
- **Note.** The DTO still sends the decrypted note (`backend/app/controllers/sessionsController.js:45-57`). Item 108 makes server-side use without consent a P1 blocker (BE-266). The DTO minimisation row stays for G14. The adapter strip is the page-side guard.

## Rulings applied
- 108 (the note never reaches the page);
- 110 (no skip data shown);
- 111 (no links on P8).

## Store and provider status
- CMP-022 stays HALT. It closes on BE-021, BE-051, DAN-050's arming and a production count.
- CMP-086 closes at the cutover.
- H-B3-1: CLOSED by X1-B.

## HALTs for gates.json
CMP-022 · CMP-086

## Verdict
COMPLIANT for lab-only design under Must 1–4. The list is changed per CA-B3W1-08.
## regulatory-researcher
# P8 · Archive · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied
- Item 56: erased heart rows keep "From heart rate", a fact with no value. P8-O1 is closed.
- P8-D B is adopted. P8 carries no state word and no T11 string.

## MUST
- **P8-M1.** A row shows the time, the source and the person's own points only (REG-082).
- **P8-M2.** Only real points are seeded. Placeholder and live rows get `taps: []` (C-P8-1; B3D-01).
- **P8-M3.** Beginning again goes through P2, where the AI line and the estimate gate apply (DEC-055; item 108).
- **P8-M4.** "From heart rate" appears only on `bio:` rows. "From your points" claims only how the moment began.
- **P8-M5.** No device cache (QA-097; CMP-022).
- **P8-M6.** No note, activity or track metadata. The adapter strips them, with a static test.

## MUST NOT
- No title or tint from a state.
- No source shown by colour alone.
- P8 emits nothing.

## Findings
None new. The DTO's minimisation (`backend/app/controllers/sessionsController.js:45-57` sends the decrypted note) stays a P2 row for G14, under Art. 5(1)(c) at EU grade.

## OPEN
None.

## Regulated slots
- **R:** only P2's shared plate region words in `archive.row.a11y`.
- **N·G5:** `archive.source.points` and `.heartRate`; `archive.hint` and `archive.row.begin.hint`.
- **N:** the rest.

## T9
None under P8-D B.

## Build now
All of it. C-P8-1 goes to main through J3 and is not (c).

## Waits for (c)
Only the shared region words, with P2.

## By market
- **Israel:** REG-253, moot under P8-D B.
- **EU grade:** REG-082.

## HALTs
CMP-008 (moot under P8-B), CMP-022, CMP-086.
## resilience-auditor
# P8 · Archive · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Path roots, citation marks, origin labels and ids are as in the P5 resilience brief's opening section. Its section S binds here. P8's ranking:
- S1: RA-94 (A's moments on B's archive), RA-96 (a skeleton that never ends).
- S2: RA-144, RA-112, RA-113, RA-114, RA-97.
- S3: RA-115.

## 1. P8 findings
- **RA-144 S2 INTRODUCED · CH:821-822 ("drops `tracks`, `trackCount`, `provider`, `contextPrompt`, `activity`, `activityLabel` and `skipCount`, with a static test") · The strip is a denylist, so new DTO fields pass through.**
  - A field the DTO gains later passes straight into P8's port. Examples: a renamed note field, a heart value, a track list from a provider window change.
  - The DTO already sends the decrypted note today (CH:822, `be/app/controllers/sessionsController.js:45-57`, b4416eb), so the class has bitten once.
  - A static test of today's names cannot see a new one.
  - **Fix:** the adapter builds each row from an allowlist, `{id, createdAt, source, taps, erased}`, and nothing else.
  - **Pin:** `m/src/__tests__/shadow.archiveAllowlist.test.ts` (below). Amend QA-097.
- **Carried from DRAFT, adopted, pins owed:**
  - RA-112 S2 EXPOSED: CH:847-851 and SP:596.
  - RA-113 S2: CH:845 and SP:585.
  - RA-114 S2: CH:852-854 and SP:597.
  - RA-115 S3: CH:817-819, :855 and SP:609.
  - The fact block in `shadow.archiveFeedMerge` stays GREEN against v1's `m/src/experience/history/sessionsFeed.ts` (b4416eb) until v1 is retired at G14.
- **No P8 surface depends on rulings 108-115.** Item 56 (erased heart rows keep "From heart rate") is covered by SP:597 and X-3.

## 2. P8 state matrix
| QA id | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P8-01 | loading | nothing for 400 ms, then a static skeleton; at 30 s, the first-load error | bound row; P8-02 |
| QA-P8-02 (QA-002) | empty | wired action to the Session tab | ArchivePage test; P8-03 |
| QA-P8-03 | partial | load more; a load-more error keeps the list; end reached | archiveFeed; P8-05, P8-06 |
| QA-P8-04 (QA-150) | stale | refresh on focus under an epoch; dedupe; replace when there is no shared id; object identity kept | archiveFeedMerge; P8-07 |
| QA-P8-05 (QA-005) | offline | rows kept, plus the refresh line; ErrorState only with no rows; suppressed under P1's banner | ArchivePage; P8-04b |
| QA-P8-06 (QA-003) | error | a first-load error is never shown as empty | ArchivePage; P8-04 |
| QA-P8-07 | slow | a loadMore storm → 1 request; a refresh overtaking a loadMore loses nothing | archiveFeedMerge |
| QA-P8-08 | reduced motion | instant + 150 ms fades; MomentMark static | P8-01-LM |
| QA-P8-09 | battery saver | low tier | P8-01-DB |
| QA-P8-10 | 200% font | rows grow; labels not truncated | P8-13 |
| QA-P8-11 | RTL | rows mirror; MomentMark never mirrors (bead coordinates equal LTR); digits isolated | MomentMark test; P8-11 |
| QA-P8-12 | width 320 | nothing clipped | P8-09 |
| QA-P8-13 | large screen | 560 column | P8-10 |
| QA-P8-14 (QA-019) | account switch | the list is discarded; A's late page never lands in B | b3AdapterEpoch archive case |
| QA-P8-15 (QA-151) | rendering | virtualised; a one-row change re-renders ≤ 2 rows, on fresh fixtures | render-count test; G11P Perfetto |
| QA-P8-16 | data | 0, 1 and 200 rows; >20 new rows between focuses; bad times and taps; erased rows | parse fuzz; archiveFeedMerge |

## 3. P8 stress and boundary cases
- **createdAt** ∈ {null, '', 'x', 1e20, a future ISO date}: no throw; the documented fallbacks.
- **taps** ∈ {NaN, 2, 4 entries, missing x, {0,0} placeholder, a real centre tap}.
- **Clock:** the system time moved ±1 day and across DST, on the fake clock only.
- **Position:** 25 rows prepended while scrolled to row 40 → the first visible id is unchanged (Android `maintainVisibleContentPosition` on RN 0.88.1, NOT VERIFIED until P8-07).
- **Begin again:** a double press → one P2 open; P2 holds or refuses a seed while generating (a B2 condition).

## 4. Required captures for P8
- **Jest and backend:**
  - `shadow.archiveFeedMerge`;
  - `shadow.b3AdapterEpoch` (archive);
  - `shadow.archiveAllowlist`;
  - the parse fuzz;
  - ArchivePage (failed refresh with rows → 0 ErrorState; empty with a wired action);
  - QA-151 render counts;
  - MomentMark RTL;
  - begin-again (P2 gets exactly the row's taps; nothing is emitted before P2's commit);
  - `be/tests/sessionsDtoTaps.test.js`;
  - day labels on the fake clock.
- **G11e:** P8-01..15 (SP:663-678), including P8-14's Hebrew `two` on the 0.88.1 release Hermes build.
- **X-3:** the handoff to P2 at the cutover; a withdrawal through the API, then a refocus (heart rows keep "From heart rate").
- **G11P:** Perfetto on a 200-row fling.

## 5. False-green traps for P8
- Answering requests in issue order.
- Fewer new rows than a page.
- Render counts on fixtures that reuse row objects.
- Day labels on the real clock.
- Intl tested under Node.
- An allowlist test that feeds only today's fields.

## 6. PROPOSED TESTS (P8)
- **`m/src/__tests__/shadow.archiveFeedMerge.test.ts`:** full source as DRAFT lines 1389-1501, unchanged. The second block requires `../pages/P8/archiveFeed` (CH:732).
- **`m/src/__tests__/shadow.b3AdapterEpoch.test.ts`:** full source as DRAFT lines 1015-1077, with two module strings changed: `'../app/adapters/account'` becomes `'../app/adapters/accountAdapter'`, and `'../app/adapters/archive'` becomes `'../app/adapters/archiveAdapter'` (CH:798, :1003).
- **`m/src/__tests__/shadow.archiveAllowlist.test.ts` (new):**
```ts
// RA-144 (S2, INTRODUCED) · the P8 adapter strip (CH P8 §2), P8-B, P8-C, QA-097. The archive adapter hands the page an
// allowlist of row fields, so a field the DTO gains later (a note, a heart value, a track list) never reaches P8; a
// denylist of today's names would pass it through. Real archive adapter and AuthSession over FakeApi. RED until
// mobile/KokonadaHealth/src/app/adapters/archiveAdapter.ts exists. Only the module path, `archiveAdapter.page` and the
// name of the rows array may adapt.
export {};
import { FakeApi } from '../testing/api';

const ALLOWED = ['createdAt', 'erased', 'id', 'source', 'taps'];
const A = { id: 'a'.repeat(24), displayName: 'A', email: 'a@example.invalid' };

describe('shadow · RA-144 · the archive row is an allowlist', () => {
  it('a row reaches the page with exactly the allowed keys, whatever the DTO adds', async () => {
    jest.resetModules();
    const api = new FakeApi();
    (global as any).fetch = api.fetch;
    const { authSession } = require('../auth/session');
    const { currentUserStore } = require('../auth/currentUser');
    await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
    currentUserStore.getState().setUser(A);
    api.on('GET', '/api/sessions').reply(200, {
      items: [{
        id: 's1', createdAt: '2026-11-24T10:00:00.000Z', source: 'manual', taps: [{ x: 0.2, y: 0.4 }], erased: false,
        contextPrompt: 'planted-note-7d1', heartRate: 71, tracks: [{ name: 'planted-track' }], plantedFutureField: 'x',
      }],
      nextCursor: null,
    });
    const { archiveAdapter } = require('../app/adapters/archiveAdapter');
    const page = await archiveAdapter.page(null);
    const rows = page.items ?? page.rows;
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual(ALLOWED);
    expect(JSON.stringify(page)).not.toMatch(/planted-note-7d1|planted-track|plantedFutureField|"heartRate"/);
  });
});
```
