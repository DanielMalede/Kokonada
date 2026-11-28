## compliance-auditor
# P9 You and Vault: G1 compliance brief, round 3 @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- **Account:** `/me`, the export (C-P9-1, C-P9-2 through SAF, with no storage permission) and deletion.
- **Withdrawals:** the health-consent withdrawal, including the owed and `superseded` states, and the age-consent withdrawal.
- **Google:** `signOut` and `revokeAccess`.
- **Health Connect:** Manage access.
- **Mail:** `mailto:` to the privacy contact.
- **The policy and terms** through P1's reader.
- **The Connections summary,** through IntegrationsPort: `garmin:{linked}` and the local strap key.

## MUST
1. **Export:**
   - Garmin attribution travels with Garmin rows;
   - CMP-052's 30-day notice applies before any Garmin data appears;
   - Spotify personal data is exported as stored, with no derived metric, cover art or audio;
   - `you.export.desc` says "everything" only if Redis is covered (BE-041).
2. **H-B3-2 stands:** BLE rows export as `garmin` (`backend/app/services/privacy/userDataExport.js:59`) until BE-030 and BE-031 land.
3. **Age-consent withdrawal:** one row, one Dialog, two taps, the same server-first deletion (items 84, 106, 113).
4. **Deletion:**
   - `revokeAccess` and CDM `disassociate()`;
   - the cascade includes the ConsentTombstone (CA-B3R3-03);
   - the copy is true only once DAN-050, BE-122 and BE-123 land.
5. **The withdraw confirm says what goes and what stays, true of the code** (REG-039). The learned-taste clause is the owner's at M4 (OPS-590, item 133), and the notes clause is OPS-598.
6. **The living-background disclosure** is true only once BE-264 and BE-266 land (CA-B3W1-09, item 108).

## MUST NOT
- The connections summary from `biometricProvider`.
- Notification settings.
- "On" while an owed flag stands.

## Open questions
- OPS-590, OPS-593, OPS-598 and OPS-599.
- Item 137's effect on the export and on the confirm (CA-B3R3-01).

## Locked strings
`legal.privacyContact` (bound).

## Reserved slots
- `you.withdraw.confirm.*`, `you.rights.desc`, `you.delete.desc` and `you.health.status.stale` (owner, M4).

## HALTs on this page's surfaces
- CMP-023.
- CMP-026.
- CMP-038.
- CMP-043.
- CMP-081.
- CMP-139.
- H-B3-2.

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. CA-B3W1-09 stays a truth gate. CA-B3W1-11 is closed. CA-B3W1-12 stays open.
## regulatory-researcher
# P9 · You and Vault · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

B3 common part: the P5 brief §0, by reference.

## MUST
- **P9-M1. Rights come first** (REG-050; Art. 12(2); ss.13–14).
- **P9-M2. Withdrawal takes 2 taps,** as many as granting (Art. 7(3); QA-152).
- **P9-M3. The withdraw confirm and the done notice are true at the cutover head.**
  - Learned taste: `OPS-590`.
  - The notes: `OPS-598`.
  - "The music profile stays" is checked against item 137 (RR-B3R3-6).
  - "A daily job completes it" holds only if C-P9-3 lands.
- **P9-M4. The export** is JSON, saved where the person chooses, with what it holds described (Arts 15(3) and 20(1)).
- **P9-M5. Deletion runs on the server first.**
  - The confirm names what goes, and that logs and privacy-address messages are kept as the policy says (item 123).
  - The policy must state the period (`OPS-604`).
- **P9-M6. The consent state is true.**
  - On only for a current grant, never while the flag stands.
  - On `superseded`, after a re-read, the newer grant shows On (item 126; AG4-B3-19).
- **P9-M7. The Living background disclosure sits beside the switch** (item 54).
- **P9-M8. Neutral framing of the stale state** (`OPS-593`; s.2; s.3 "מדעת"; Art. 4(11)).
- **P9-M9. The Connections summary** reads Garmin from `garmin:{linked}` and the strap from local state. CMP-052's notice comes before any Garmin data in the export.

## MUST NOT
- No guilt or loss wording (REG-069).
- No notification settings.
- No Withdraw, age-consent withdrawal or Delete on the owner's account at G11P.

## Open questions (owner, M4)
- `OPS-590`, `OPS-593` (with RR-B3R3-5), `OPS-598`, `OPS-599`, `OPS-604`.
- **EU-grade note only:** P9-O2 (REG-055; Art. 21(4)).

## Strings
- **Bound:** `PRIVACY_POLICY_LABEL`; `legal.privacyContact`.
- **R (owner, M4):** `you.health.status.*` and `.desc.*`; `you.withdraw.*`; `you.export.*`; `you.rights.*`; `you.ageConsent.*`; `you.delete.*`; `you.livingBackground.disclosure`.
- **N·G5:** `you.withdrawing`, `you.section.yourData`, `you.health.turnOn`, `you.manageAccess`.

## Device storage (REG-206)
- `koko.prefs.<uid>.livingBackground`.

## NOT VERIFIED
- Whether item 137's PR deletes the stored Spotify-derived profile.
- Railway's log retention (U12).

## By market
- **Israel:** ss.13 and 14.
- **EU grade:** Arts 7(3), 12, 15, 17, 20 and 21(4).

## HALTs
CMP-023, CMP-026, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2.
## resilience-auditor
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
