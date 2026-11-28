## compliance-auditor
# P6 Connect services: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- **Health Connect:** the logo on a MarkChip, the permission sheet, and Manage access.
- **The BLE strap:** `BLUETOOTH_CONNECT`, the companion chooser, and the live-HR token.
- **Garmin:** OAuth 2.0 with PKCE in the system browser, the `ct` on the URL, and the tile placeholder.
- **Spotify:** status and disconnect only.
- **YouTube:** status only.
- **Deep link:** `kokonada://integrations`.
- **Exported activity:** the Health Connect onboarding alias (C-P6-3, J6).

## Must (carried, re-checked against the wave-1 charter)
1. **The strap chooser is P6-B option B for any build beyond the owner:**
   - CDM with a 0x180D filter and `setSingleDevice(false)`;
   - a connection by address, with no scan;
   - `BLUETOOTH_CONNECT` on API 31+ right after the disclosure;
   - SCAN and FINE_LOCATION removed once nothing scans;
   - `disassociate()` on Disconnect, logout and deletion;
   - a Location-off state and a "not supported" state;
   - `rationaleManifest` and `uploadPermissions.mjs` amended.

   C-P6-2 and C-P6-3 meet this. The charter's option C (owner-only interim) is accepted only under that label.
2. **Health Connect:**
   - a disclosure Dialog when P5 short-circuits (B3D-11);
   - only the missing types requested on a partial grant;
   - "needs update" kept distinct from "not installed";
   - the onboarding alias (CMP-068);
   - `ACTION_MANAGE_HEALTH_PERMISSIONS` with `EXTRA_PACKAGE_NAME`, else the settings intent;
   - with the read switch off, no `readRecords` call (C-P6-4).
3. **Garmin:**
   - consent first (item 51);
   - the system browser, never a WebView (CMP-102);
   - absent from `connect` mode (B3D-10);
   - no history promised;
   - the tile stays a placeholder until Garmin's written word (item 60; this closes my OQ-3);
   - `connect.garmin.error` uses my wording (the spec has it).
4. **Marks:** only from LD's asset manifest. The Health Connect logo sits on a white chip on the dark face, hidden from TalkBack. Spotify and YouTube are names only. Never "YouTube Music" (CMP-038).
5. **Notifications:** never (DEC-064 as ruled).
6. **Lab and test data:** lab content is synthetic. X-3 uses test accounts and seeded fake grants only.

## Findings
- **CA-B3W1-01 (S1, NEEDS CHANGE plus an owner question; item 109).**
  - **The conflict:** the ruling reads "the live heart rate the phone reads is shown on Body and not sent to the server". The charter still streams the strap to the server (§5 step 2, the live-HR token) and recommends P6-G B (both lanes feed live heart rate). The spec says "kept as readings" (`connect.strap.desc`) and "keeps the readings" (`connect.strap.disclosure.body`).
  - **Two readings:**
    - (a) only the Body screen's displayed value stops round-tripping;
    - (b) phone-read live heart rate never leaves the phone.
  - **Rule:** Play Data safety, § "Data collection" (fetched today): "Collect" means "transmitting data from your app off a user's device". On-device processing is out of scope. The strap disclosure, `connect.hc.desc`, the P6-G line and the Data safety form must describe whichever reading the owner holds.
  - **Fix:** the owner names the reading (covering note, Q1). The charter's §5, P6-G and C-P6-2, and the spec's strap keys, then follow it.
- **CA-B3W1-02 (S2, NEEDS CHANGE).**
  - **Problem 1:** `connect.strap.disclosure.body` still says "only from the strap you choose", which P6-G B drops because Health Connect also feeds near-live heart rate.
  - **Problem 2:** "while a session plays" does not say whether streaming continues with the screen off or the app in the background, which CMP-078 requires.
  - **Fix:** drop or rescope the phrase, and add the background sentence that is true of the code at M4.
- **CA-B3W1-10 (S2, condition across batches).** Under item 109 Garmin values appear among the person's own numbers on B2's P7, so "Readings shown on Body" (`connect.garmin.desc`) is true only if P7 ships them.
  - Wherever Garmin data appears, P7 carries Garmin attribution and the "Body Battery™" form.
  - Garmin's API Brand Guidelines (per the search abstract; the PDF is unreadable, so the clause text is UNVERIFIED) require attribution in every expanded view or subscreen.
  - No Garmin surface passes G5 until those PDFs are read.
- **CA-B3W1-12 (S2).** J11 does not cover `src/pages/P6/**`, `src/design/lab/pages/P6/**` or `src/app/{ports,adapters}/**`. gates.json names compliance at G1, G5, G9 and G12 until the class (a) widening.

## Rulings applied
- 59 (CMP-023: the owner's production Spotify disconnect is the very last act; this closes my OQ-1 as option B).
- 60 (the tile).
- 109 (CA-B3W1-01).
- 110 (P6 sends no Spotify player event; nothing to change).
- 111 (not on P6).

## Store and provider status
- **Stay HALT:**
  - CMP-021 and CMP-046, through OPS-501's re-issue, which I owe in a PR of my own;
  - CMP-023, closed by item 59 at the end of G11P;
  - CMP-038, at captures P6-21 and P9's summary with TalkBack dumps;
  - CMP-066, CMP-067, CMP-081: at the cutover;
  - CMP-139, when BE-053 (P0) lands or DAN-135 drops Spotify. The `connect.disconnect.spotify.body` claim "deletes the Spotify data it holds" covers Kokonada-side disconnects only and never a revocation made on Spotify's side.
- **H-B3-1:** CLOSED by X1-B.

## HALTs for gates.json
CMP-021 · CMP-023 · CMP-038 · CMP-046 · CMP-066 · CMP-067 · CMP-139

## Verdict
NEEDS CHANGE (CA-B3W1-01, -02, -10). Lab-only design may start. HALT for any build beyond the owner until CMP-139 and P6-B option B land.
## regulatory-researcher
# P6 · Connect services · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied
- Item 51: consent first for Garmin.
- Item 60: the Garmin tile stays a placeholder.
- Item 59: CMP-023 closes with the owner's final production disconnect.
- Item 108: the server's state estimate and use of the note stop without consent.
- Item 109: the pivot (ש13).
- Item 111: no B3 surface. Spotify is status and disconnect only.

## MUST
- **P6-M1. The order of asks:** P5, then the disclosure, then the OS ask. Never at boot, and notifications never (REG-026; QA-099; CMP-079).
- **P6-M2. Mood only and every source are equal,** with no default selected (REG-068; QA-144).
- **P6-M3. Every description is true at the cutover head.**
  - **Mood-only lines:** with item 108 in, a mood-only run still uses the activity, the clock and learning from skips (items 46 and 110). So "uses no health data" is not a description of the operations; it is a legal classification. Whether taps are data concerning health is the open question REG-031. See RR-B3W1-7.
  - **`connect.hc.desc`:** lists the five Health Connect permissions, about 6 months of history included (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:13-19`), with the origin given as "Health Connect on this phone".
- **P6-M4. The disconnect confirms are true** (REG-054).
  - Strap: unpairing erases nothing, and readings keep the 90-day TTL.
  - Garmin: while BE-031 is open, a Garmin disconnect also erases the strap's readings, which are stored as `'garmin'`.
- **P6-M5. The strap disclosure names the purposes, the storage and the OS ask** that follows on that API level (CMP-078). It must be true under ש13's answer.
- **P6-M6. Only the person's own strap,** connected by address (REG-033; CMP-114).
- **P6-M7. The read switch stops reading in code** (CMP-072; C-P6-4). The owed-withdraw flag is checked at the same points (item 112; RR-B3W1-5).

## MUST NOT
- No Garmin wording implying that Garmin data chooses music (DEC-047).
- No Spotify or YouTube connect, and never "YouTube Music".
- No banners or re-prompts (REG-041).
- No values or counts (ADR-0005).

## Findings
- **RR-B3W1-7 · A1 and REG-031 · P1.** `connect.lead` ("With mood only, Kokonada uses no health data"), `connect.moodOnly.desc` ("No health data. Music follows the points you place.") and the matching P9 line state a classification, not the operations.
  - Fix: list the operations, true at the cutover head. For example: mood only uses the points you place, the activity you pick, and what Kokonada learns from your skips; no readings and no estimate of your state. M4 drafts the final text.
- **RR-B3W1-8 · s.11(2) and REG-028 · P1.** `connect.hc.disclosure.body` ("to shape your music and show your readings back") leaves out the baseline and the state estimate.
  - Fix: name every purpose that P5-M1 names, or point to them in one clause.
- **RR-B3W1-9 · ש13 and P6-G · P0, pending the owner.** The charter recommends P6-G B (Health Connect also feeds the near-live feed, disclosed). The spec drafts the copy for A.
  - Item 109 says live heart rate "is shown on the phone and not sent to the server". Read literally, that contradicts the strap's pipeline: the `/watch/hr` push and BiometricLog persistence (`backend/app/controllers/integrationsController.js:818-856`, as recorded in the draft). It also contradicts `connect.strap.desc` and the disclosure ("kept as readings").
  - Fix: owner question ש13 first. Then the copy follows the owner's reading and the orchestrator's P6-G.
- **RR-B3W1-10 · A2 · P3.** `connect.disconnect.spotify.body` does not say what stays.
  - Fix: add that Kokonada's own record of each moment (mood, taps, activity, skips) stays (`backend/app/services/privacy/spotifyErasure.js:10`). Compliance owns the provider-side wording.
- **RR-B3W1-11 · conditional, item 42 · P2.** If Garmin's keys open before 12-19, `connect.garmin.desc`, P5's category list and the consent version all change together.
  - Fix: add a TASKS row for the dependency. No copy change now.

## OPEN
- **P6-O1:** ש13.
- **P6-O2:** REG-065, REG-085 and REG-086, as EU-grade notes only.

## Regulated slots
- **Bound:** `PRIVACY_POLICY_LABEL` and its twin.
- **Locked (compliance):** Health Connect, Garmin Connect, Spotify, YouTube; the Health Connect logo; the Garmin tile.
- **R:**
  - `connect.lead` and `connect.moodOnly.desc`;
  - `connect.hc.desc`, `.hc.read.desc` and `.hc.disclosure.*`;
  - `connect.strap.desc` and `.strap.disclosure.*`;
  - `connect.garmin.desc`, `.unconfigured` and `.consentOff`;
  - `connect.disconnect.strap.*`, `.garmin.*` and `.spotify.*`;
  - `connect.spotify.unavailable` and `connect.youtube.unavailable`;
  - `connect.health.off` and `.stale`.
- **N·G5:**
  - `connect.hc.notGiven`: states Health Connect's own result, stays in its row, and never prompts;
  - `connect.strap.permissionDenied`: the permission is named as the OS names it, and the line is shown only on API 31+ under P6-B.
- **N:** the rest of the spec's N table.

## T9
- DEC-064 `:97`.
- DEC-080 `:113`. Item 109 is the owner's answer to it and is unrecorded.
- DEC-089 `:122`.
- DEC-045 and DEC-046, per the charter.
- Items 108–115.

## Build now
- Both modes, every lane state, the order of asks, the equal rows, and the N strings.
- The R strings as ReservedSlots.
- C-P6-1, C-P6-2 and C-P6-4 as separate PRs, none of them (c).

## Waits for (c)
- Every R string.
- ש13's answer.
- The REG-206 entries for `koko.liveHr.<uid>.device`, `koko.prefs.<uid>.hcRead` and the per-uid sync keys.

## By market
- **Israel:** s.11 at each collection point; Consumer Protection Law s.2 (REPRODUCTION).
- **EU grade:** Art. 13; REG-065; the Data Act (REG-085, REG-086; UNRETRIEVED, U8).

## HALTs
CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139.
## resilience-auditor
# P6 · Connect services · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Path roots, citation marks, origin labels and ids are as in the P5 resilience brief's opening section. Its section S (the shared base) binds here. P6's ranking:
- S1: RA-126, RA-104, RA-105, RA-95, RA-94, RA-96, RA-135 (Disconnect Dialogs).
- S2: RA-127, RA-106..RA-109, RA-129, RA-99, RA-140.
- S3: RA-111.

## 1. P6 findings
- **RA-126 S1 INTRODUCED · RUL:254 (ruling 109: "the live heart rate the phone reads is shown on the Body screen and not sent to the server"); CH:533-545 (C-P6-2 keeps `liveHrClient.ts` and MB-048's "last accepted push"), CH:622 (strap: "→ the live-HR token … → stream"), CH:705-713 (P6-G A and B both push); SP:383, :471, :475, :476 · Every drafted lane sends live heart rate to the server.**
  - Every drafted live lane pushes live heart rate to the server: the strap stream and the Health Connect 3-minute fallback through `/watch/hr` (pinned "unchanged" at CH:573).
  - The copy says the readings are kept: "kept as readings", "and keeps the readings", "Readings already saved are kept for up to 90 days".
  - "Receiving" is defined by server acceptance.
  - Read literally, ruling 109 forbids all of it. Built as drafted, the app sends Art. 9 data against the owner's ruling, and no test would notice.
  - Read narrowly (Body's display only), nothing changes. The charter names neither reading.
  - **Fix:**
    - The owner rules the scope (owner question 1).
    - Under the literal reading:
      - C-P6-2 deletes the push and the `whr_` mint from the strap and the fallback;
      - "receiving" means the last reading received on the phone within DEC-087's limit;
      - RA-108's refused-push states go;
      - the strap copy drops "keeps the readings";
      - `/watch/hr` and `/watch/token` are declared not consumed (CH §0.11).
    - Under the narrow reading, CH and SP state that live heart rate keeps flowing to the server for music, and P7's charter carries the display-only rule.
  - **Pin:** under the literal reading, `m/src/__tests__/shadow.liveHrStaysOnPhone.test.ts` (below). QA-192 (new, conditional).
- **RA-127 S2 INTRODUCED · CH:705-713 (P6-G: recommends B, "the strap disclosure's v1 line … is dropped") vs SP:292 (drafted for A), SP:475 ("reads live heart rate only from the strap you choose") · The charter and the spec disagree on the lane rule.**
  - The lane-rule test (CH:670) cannot be written while the two disagree, and the drafted disclosure is false under B.
  - **Fix:** a DEC-142 record for P6-G, taken after owner question 1, because ruling 109 decides whether either option survives. The copy is then aligned.
  - **Pin:** the lane-rule test: a Health Connect grant with no strap → the feed starts or does not, per the record; a strap Disconnect leaves the Health Connect lane unchanged.
- **RA-129 (see the P5 brief) applies here.** C-P6-4's `hcRead` switch and ruling 112's marker must be one gate at the same read points (CH:558-565). Otherwise "Not reading" and "no health read starts until then" are two half-gates.
- **RA-131 S2 (NOT VERIFIED; DRAFT item, now with an id) · SP:368, CH:600 ("revoked at the OS (found on foreground)") · A revocation may kill the process.**
  - Revoking a Health Connect permission in Settings may kill the process on API 34 and 36. "Found on foreground" would then be a cold relaunch.
  - **Fix:** if X-3 shows a kill, the revoked state is derived at boot (`getGranted` compared with the stored requested set) rather than on foreground.
  - **Pin:** X-3 on API 34 and 36: revoke in Settings, return, and log whether the PID changed (QA-017).
- **Carried from DRAFT, adopted, pin owed:**
  - RA-104 S1: CH:533-540 and SP:343-344. Still S1 until `shadow.p6StrapChosenOnly` is green.
  - RA-105 S1: CH:558-562.
  - RA-106 S2: CH:588 and SP:395-396.
  - RA-107 S2: CH:598 and SP:364.
  - RA-108 S2: CH:539 and SP:383-384. Superseded under the literal reading of RA-126.
  - RA-109 S2: CH:562 and SP:362.
  - RA-111 S3: CH:439, :530, :550, :582, :592, :616 and SP:313, :320, :327, :347.
- **Disconnect Dialogs** (strap, Garmin, Spotify) take RA-135's open guard. A Garmin Disconnect erases readings (SP:477).
- **PRE-EXISTING** (reach the owner; do not hold /ship):
  - RA-124 S3: `be/app/controllers/integrationsController.js:776-783`, b4416eb.
  - RA-125 S3: `m/src/health/fetchHistory.ts:21-34`, b4416eb.

## 2. P6 state matrix
| QA id | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P6-01 | loading | ProgressText per server row after 400 ms; at 30 s, `connect.status.error` + Try again | bound row; P6-22 |
| QA-P6-02 (QA-002) | empty | integrations allOff: every lane offers its action | P6-02 |
| QA-P6-03 (CMP-071) | partial | a strict subset → "Some data shared"; only the missing types are requested | HC lane table; P6-06; X-3 partial |
| QA-P6-04 | stale | consent stale → `health.stale` + Review (renew) | caller table; P6-09 |
| QA-P6-05 (QA-005) | offline | `connect.needsReach`; server rows "Status unavailable"; the local HC status shown; network actions hidden | P6-22 |
| QA-P6-06 (QA-003, QA-143) | error | readFailed ≠ noData; notGiven offers both actions; no raw code | HC lane table; P6-07, P6-09 |
| QA-P6-07 | slow | per-row 400 ms; the 30 s bound; a late answer is dropped by epoch | b3AdapterEpoch-style rows |
| QA-P6-08 | reduced motion | crossfades 150 ms; the Toggle thumb moves instantly | P6-01-LM |
| QA-P6-09 | battery saver | low tier, no loops | P6-01-DB |
| QA-P6-10 | 200% font | actions move below the text from 1.3 (tested at 1.29 and 1.3); Dialogs scroll with pinned actions | ListRow test; P6-10 at 2.0 |
| QA-P6-11 | RTL | rows mirror; marks and the tile never mirror; names and times isolated | P6-01-DR |
| QA-P6-12 | width 320 | nothing clipped; a 260-character disclosure keeps both actions in the tree | P6-24, P6-10 `-N320` |
| QA-P6-13 | large screen | 560 column | P6-25 |
| QA-P6-14 (QA-019) | account switch | holds, attempts and per-uid keys dropped; a Garmin link after the switch → 0 notices | linkIntake table |
| QA-P6-15 (QA-120) | deep link | a link only re-pulls; a notice shows only for this uid's own attempt, once confirmed | linkIntake; X-3 spoof |
| QA-P6-16 (QA-144) | equal choice | mood only takes ≤ the wearable path's steps; equal geometry; nothing preselected | QA-144 test; P6-01 |

## 3. P6 stress and boundary cases
- **Rapid input:** a double Set up → 1 P5 request; a double Connect → 1 `ct` and 1 browser; a double Disconnect → 1 DELETE.
- **Process death** during the HC sheet, the chooser or the browser: the next tap pre-checks fresh; an orphan CDM association is possible (RA-111); a Garmin link after death only re-pulls.
- **Fuzzed links:** empty, 10 KB, markup, `biometric=garmin` with no attempt.
- **Device names:** U+0000-001F, U+202A-202E, U+2066-2069, 33+ characters, a name containing "Garmin" (CMP-059).
- **Permissions:** the HC throttle after two denials; a permanent BLUETOOTH_CONNECT denial → Open settings.

## 4. Required captures for P6
- **Jest and backend:**
  - `shadow.p6StrapChosenOnly`;
  - `shadow.hcReadSwitch` (with RA-129's gate);
  - the three caller tables;
  - the linkIntake table;
  - the HC lane table (never reading the fake's `sheetsShown()`);
  - the refused-push tests (or, under RA-126's literal reading, `shadow.liveHrStaysOnPhone`);
  - the per-uid sync keys;
  - the lane-rule test;
  - connectModel rows;
  - QA-144;
  - backend `integrationsStatusLanes` (a Bluetooth mint's `'garmin'` stamp → `garmin.linked` false).
- **G11e:** P6-01..26 (SP:502-528), plus the open-guard double tap on each Disconnect row.
- **X-3, with seeded grants (ruling 10; no Agree before M4, ruling 114):**
  - the HC sheet on API 34 and 36 (grant, two denials into the throttle, dismiss, partial);
  - RA-131's revocation and PID log;
  - `garmin_unconfigured`;
  - the spoofed link;
  - unreachable;
  - Spotify disconnect on a throwaway account.
- **G11P (the owner's phone only):**
  - two straps: only the chosen one streams, and `dumpsys bluetooth_manager` shows no LE scan by the app;
  - out of range → lost within DEC-087's limit;
  - the switch off → Health Connect's access record shows no Kokonada read after the switch time;
  - under the literal reading of RA-126: no `/watch/hr` request in the release build's network log during a strap session;
  - Garmin only if keys exist;
  - the owner's own Spotify disconnect only as the last act (item 59).

## 5. False-green traps for P6
- Mocking `liveHr` or `blePermissions` in a strap test.
- Checking the stored switch key instead of counting `readRecords`.
- Feeding links only after an attempt.
- Driving "receiving" from `onHr` while pushes are refused.
- Treating an emulator as proof of BLE.
- A lane-rule test written against the spec while the charter says otherwise (RA-127).

## 6. PROPOSED TESTS (P6)
- **`m/src/__tests__/shadow.p6StrapChosenOnly.test.ts`:** full source as DRAFT lines 1241-1324, unchanged. It is still RED at 4bc06ef: `m/src/health/liveHr.ts:24` takes no `deviceId`.
- **`m/src/__tests__/shadow.hcReadSwitch.test.ts`:** full source as DRAFT lines 1327-1386, unchanged. RA-129's marker case lives in `shadow.owedWithdraw` (the P5 brief).
- **`m/src/__tests__/shadow.liveHrStaysOnPhone.test.ts`** (new; file it only if the owner answers question 1 with option א):
```ts
// RA-126 (S1, INTRODUCED) · ruling 109 (Round 25) read as "live heart rate never leaves the phone", QA-192 (proposed).
// A chosen strap's readings reach the phone's callback, and no request carries them: no /watch/hr push and no whr_ mint.
// Real liveHr, bleHeartRate, liveHrClient and AuthSession over FakeApi, the QA-049 permission fake and a BLE manager fake
// that delivers Heart Rate Measurement notifications (flags 0x00, uint8 bpm, base64). RED at 4bc06ef: the lane mints a
// whr_ token and pushes every reading. Only the binding `startWithChosenDevice` and the callback name `onHr` may adapt.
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
let fakes: PermissionFakes;
beforeEach(() => { mockManager = new FakeManager(); mockListener = null; fakes = installPermissionFakes(); });
afterEach(() => { fakes.restore(); });

describe('shadow · RA-126 · live heart rate stays on the phone', () => {
  it("a chosen strap's readings reach the phone, and no request carries them", async () => {
    fakes.platform('android', 34);
    fakes.ble.nextRequest('granted');
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
    jest.resetModules();
    const api = new FakeApi();
    (global as any).fetch = api.fetch;
    const { authSession } = require('../auth/session');
    await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
    const { startLiveHr } = require('../health/liveHr');
    const seen: number[] = [];
    const s = await startLiveHr({ onHr: (bpm: number) => { seen.push(bpm); } }, { deviceId: CHOSEN });
    await settle();
    for (const value of ['AEg=', 'AEk=', 'AEo=']) mockListener?.(null, { value }); // 72, 73, 74 bpm
    await settle();
    expect(seen).toEqual([72, 73, 74]); // control: the phone has every reading
    expect(api.log.filter((r) => /\/watch\/(hr|token)/.test(r.path)).map((r) => `${r.method} ${r.path}`)).toEqual([]);
    s.stop();
  });
});
```
