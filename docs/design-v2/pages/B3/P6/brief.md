## compliance-auditor
# P6 Connect services: G1 compliance brief, round 3 @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- **Health Connect:** the logo on a MarkChip, the permission sheet, Manage access and the onboarding alias (C-P6-3, J6).
- **The BLE strap:**
  - `BLUETOOTH_CONNECT` and the CDM chooser;
  - the lazy `whr_` mint and `/watch/hr`, sent only while Live is on or on a heart press;
  - local status only, with no `/watch/status` (AG4-B3-13).
- **Garmin:** OAuth 2.0 with PKCE in the system browser, and the tile placeholder.
- **Spotify:** status, and a disconnect that also erases the skip fields of Spotify sessions (C-P6-5, item 129).
- **YouTube:** status only.
- **Deep link:** `kokonada://integrations`.

## MUST
1. **The strap chooser:**
   - CDM with a 0x180D filter, connecting by address with no scan;
   - `BLUETOOTH_CONNECT` right after the disclosure;
   - SCAN and FINE_LOCATION removed;
   - `disassociate()` on Disconnect, logout and deletion;
   - on background the Bluetooth link stops; no foreground service and no notification (AG4-B3-12; DEC-064).
2. **Sending is gated by item 124.**
   - Disclosures name the real trigger: Play's "[in what scenario]" and "Must describe the data being accessed or collected".
   - `connect.strap.desc`, `connect.strap.disclosure.body` and `connect.hc.desc` say Live on or a heart press, the 90-day storage, and, separately, the Health Connect history sync (item 130).
   - Wording is the owner's at M4 (OPS-595).
3. **Health Connect:**
   - a disclosure Dialog when P5 short-circuits, with the open guard against double taps (RA-150);
   - only missing types requested;
   - "needs update" kept distinct from "not installed";
   - `ACTION_MANAGE_HEALTH_PERMISSIONS` with `EXTRA_PACKAGE_NAME`;
   - no `readRecords` with the read switch off.
4. **Garmin:**
   - consent first (item 51), in the system browser, never a WebView (CMP-102);
   - absent from `connect` mode;
   - no history promised.
   - Beyond the lab, with no official tile from the asset manifest, the "More readings" section and the Garmin block are absent, with no `unconfigured` row. CMP-060's "use the full app name and tile to display the connection" is the registry's quote; the PDF is UNVERIFIED today.
5. **Strap states are truthful** (AG4-B3-10, item 138): "Connected · Last signal" with Live off claims no sending; "refused" shows only after a push attempt.
6. **Marks** come only from the asset manifest. Spotify and YouTube are names only, never "YouTube Music" (CMP-038).
7. **Spotify disconnect** erases Spotify personal data, skips included (Policy I.1.2, fetched today: "you agree to delete and no longer request or process any of that user's personal data"; item 129).

## MUST NOT
- Notifications (DEC-064).
- A foreground service.
- A `whr_` mint at pairing.
- Any send with Live off other than one heart press.
- A Garmin surface without the tile beyond the lab.
- A disconnect claim covering a revocation made on Spotify's side (CMP-139).

## Open questions (owner, M4)
- OPS-593, OPS-595, OPS-596, OPS-597 and OPS-602.
- CA-B3R3-02.

## Locked strings
"Health Connect", "Garmin Connect", "Spotify", "YouTube".

## Reserved slots
- The strap and Health Connect descriptions and disclosure bodies (owner, M4).
- The Garmin tile placeholder.
- The `connect.disconnect.*` bodies.

## HALTs on this page's surfaces
- CMP-021.
- CMP-023.
- CMP-038.
- CMP-046.
- CMP-066.
- CMP-067.
- CMP-139 (C-P6-5 joins it; T6, owner (b)).

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. CA-B3W1-01 and -02 are closed (items 116, 124 and 134; P6-H A). CA-B3W1-10 is closed by B2 P7 r3 (CA-B2-21). CA-B3W1-12 (J11 widening, owner (a)) stays open. HALT for any build beyond the owner.
## regulatory-researcher
# P6 · Connect services · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

B3 common part: the P5 brief §0, by reference.

## 1. Facts
- **The strap's status is local** (AG4-B3-13).
  - Pairing mints no token. The `whr_` mint happens at the first allowed push.
  - Pushes run only while Live is on, or once on a press (item 124).
- **In the background, the strap's Bluetooth link stops.** It reconnects on return. No foreground service (AG4-B3-12).
- **A push already in flight may finish** after Live turns off or after the background edge (B2 charter C-P2-4).
- **The Health Connect history sync is outside item 124** (item 130). It starts at launch (`prodBootstrap.ts:122`).
- **A Spotify disconnect erases the skips on Spotify sessions** (item 129; C-P6-5, T6, owner (b)).

## 2. MUST
- **P6-M1. The order of asks:** P5, then the disclosure, then the OS ask. Never at boot, and notifications never (REG-026; QA-099; CMP-079).
- **P6-M2. Mood only and every source are equal,** with none preselected (REG-068; QA-144).
- **P6-M3. Every description is true at the cutover head** (A7; s.2).
  - The mood-only lines list operations, not a classification (REG-031).
  - `connect.hc.desc` names the history sync (item 130) and the Live-only near-live feed (item 124).
- **P6-M4. Disconnect confirms are true** (REG-054).
  - Strap: erases nothing; the 90-day keep.
  - Garmin: while BE-031 is open, it also erases the strap's readings stored as `garmin` (`OPS-596`).
  - Spotify: the skips go too (item 129).
- **P6-M5. The strap disclosure** names the data, its use and storage, the trigger (item 124) and the OS ask (CMP-078).
  - Its background sentence is true of the code. It is scoped to the strap's live channel, and allows for an in-flight push (RR-B3R3-4).
- **P6-M6. The strap states say only what is true** (AG4-B3-10, owner, item 138).
  - "Connected · Last signal" with Live off claims no sending.
  - A refused push is never described as an absent or out-of-range strap (RR-B3R3-3).
- **P6-M7. The read switch and the owed flag stop reads in code,** at every start, push and `oneShot()` included (C-P6-4; `healthReadGate`).
- **P6-M8. Only the person's own strap,** connected by address (REG-033).
- **P6-M9. Beyond the lab, no Garmin block without the official tile.** CMP-052's 30-day notice comes before any Garmin data (CA-B3W2-04).

## 3. MUST NOT
- No Garmin wording implying that Garmin data chooses music (DEC-047).
- No re-prompts (REG-041).
- No values or counts.
- No disclosure saying sending continues in the background.

## 4. Open questions (owner, M4)
- `OPS-593`: `connect.health.stale`.
- `OPS-595`: `connect.hc.desc`, `connect.strap.desc` and `.disclosure.*`, with RR-B3R3-4.
- `OPS-596`: the Garmin disconnect.
- `OPS-597`: `.locationOff` and `.moodOnly.desc`.
- `OPS-602`: the strap state strings, with RR-B3R3-3.
- `OPS-606`: the Data safety form for the history sync.
- The REG-206 entries.

## 5. Strings
- **Bound:** the privacy-link constants.
- **Locked (compliance):** Health Connect, Garmin Connect, Spotify, YouTube; the logos.
- **R (owner, M4):** `connect.lead`, `.moodOnly.desc`, `.hc.desc`, `.hc.read.desc`, `.hc.disclosure.*`, `.strap.desc`, `.strap.disclosure.*`, `.garmin.*`, `.disconnect.*`, `.spotify.unavailable`, `.youtube.unavailable`, `.health.off`, `.health.stale`.
- **Held for OPS-602 (not N while item 138 stands):** `connect.strap.lost`, `connect.status.lastSignal`, and the refused-state line.
- **N·G5:** `connect.hc.notGiven`; `connect.strap.permissionDenied` (the OS label on API 31+, UNVERIFIED until G11e).
- **N:** the rest.

## 6. Device storage (REG-206, owner (c))
- `koko.liveHr.<uid>.device`, `koko.liveHr.<uid>.link`, `koko.prefs.<uid>.hcRead`, and the per-uid sync keys.

## 7. NOT VERIFIED
- The background edge on a real device (G11P).
- Whether the history sync can run while backgrounded mid-upload.
- The OS label for nearby devices.

## 8. By market
- **Israel:** s.11 at each collection point; s.2.
- **EU grade:** Art. 13; REG-065; Data Act (U8).

## 9. HALTs
CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139 (C-P6-5 joins it).

## 10. What I am not saying
- That the near-live channel or the history sync is lawful, or unlawful.
- That any wording is approved.
## resilience-auditor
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
