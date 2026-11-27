B1 PK round 3 (targeted), wave 2 — G5 compliance pre-clearance of the P1 and P11 specs (delta review) @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460

Both pages are COMPLIANT for the lab-only batch. No finding below fails a line, and no new HALT is opened. Two of my wave-1 findings (R3-1, R3-2) are still not absorbed anywhere and have no TASKS row; they bind at the first policy version bump, not at this batch.

## Input

Read in the worktree `.claude/worktrees/v2-b1`:
- `docs/design-v2/pages/B1/P1/spec.md` and `docs/design-v2/pages/B1/P11/spec.md` (both v6, R3)
- `docs/design-v2/pages/B1/P1/charter.md` and `docs/design-v2/pages/B1/P11/charter.md` (the lines named below)
- `docs/design-v2/decisions/DEC-194.md` items 91–101, and `docs/design-v2/decisions/DEC-197.md`
- my verdicts 0021 and 0026, and the covering note of 0029
- the `halts` block of `docs/design-v2/pages/B1/gates.json`
- `TASKS.md:1235-1238` (MB-059), and `mobile/KokonadaHealth/src/legal/legalLinks.ts`

Limits:
- I have no shell, so I could not confirm that the worktree's HEAD is the dispatch SHA. I read the files as they stand in the worktree. Both spec headers name `2ff1630469c46164d2d3ba22dbbce5e03f7fbb13` as their own input.
- No web research. No spec change needed a clause my record does not hold. Every quote below is from my fetches of 2026-11-26 and 2026-11-27, recorded in 0021 and 0026.

## 1. Findings per page

### P1 · Shell, age step, legal reader and the policy notice

**The designer's three choices (spec §3.1; verdict 0029 items 1 to 3)**

- **The address as a tappable link on its own row: COMPLIANT.**
  - It meets my M19 d: with a session only, `openURL` receives exactly `PRIVACY_POLICY_URL` with nothing appended, and it never opens the reader.
  - It serves Google API Services User Data Policy: "Your Privacy Policy and all in-product privacy notifications should be accurate, comprehensive, and easily accessible."
  - The address also stays printed and selectable, so a failed open is not a dead end.
  - The link is on `main` with a session, so it cannot reset an age pass.
- **The hint `PRIVACY_POLICY_HINT` on that link: COMPLIANT.** "Opens in your browser" (`mobile/KokonadaHealth/src/legal/legalLinks.ts:21`) is true for this one link (CMP-098). See P1-E4 for the charter line.
- **Tab roots only: COMPLIANT.** It is inside item 100 ("the main screen only"). No clause in my record sets a time by which the notice must show, and it waits rather than drops.
- **The two-action InlineNotice: COMPLIANT.**
  - Ink only, no provider colour, no alert role.
  - "Dismiss" does not read as acceptance (N8), the link comes first, and nothing is pre-selected.
  - It sits above the strip slot and never over it (M1).

**Does the notice have to say what changed?** The spec asks G5 ("never what changed unless G5 finds the duty"). No store or provider clause in my record requires a summary of changes in the notice. Where a version changes the use of Google user data, R3-2 governs, and the consent prompt, not this notice, describes the new use.

**P1-E1 · CMP-037, CMP-098, CMP-081 (address equality); extends R3-3 · P2 · new**
- Problem: in the lab, §3.1 prints the reserved example address, but the link "calls `openURL` with exactly `PRIVACY_POLICY_URL`". Nothing says what the lab's link opens. As written, a sample-marked notice could open the real address while showing another.
- Fix:
  - The notice takes one address value, as the reader does. It prints that value and passes the same value to `openURL`.
  - The app binds `PRIVACY_POLICY_URL`. The lab binds the reserved example address, or logs the call on a fake links port.
  - A jest pin: the link's target equals the printed address.
- Lab-only build: not blocked.

**P1-E2 · R3-1 · P1 at the first policy version bump · STILL OPEN**
- Rule: CMP-098, and the Google sentence quoted above.
- Problem, in three places:
  - `docs/design-v2/pages/B1/P11/charter.md:177` still raises `PRIVACY_POLICY_VERSION` "in the PR that carries the bundled document of that version", with no order against the hosted publication.
  - P1 spec §10's third cutover check covers disclosure-changing server behaviour, not this constant.
  - `TASKS.md` has no row that names the constant.
- Fix: the PR that raises `PRIVACY_POLICY_VERSION` merges only after the hosted page of that version is live at the DEC-186 address. State it in LG-B1-1 and in P1 §10 "Owed at the cutover", and file the row.
- Lab-only build: not blocked. The constant is null until M4.

**P1-E3 · R3-2 · P1 at the first policy version bump · STILL OPEN**
- Rule: Google API Services User Data Policy, as the fetch returned it in segments: "If you change the way your application uses Google user data, you must notify users" … "prompt them to consent to an updated privacy policy before you make use of Google user data" … "in a new way or for a different purpose than originally disclosed."
- Problem: `docs/design-v2/pages/B1/P1/charter.md:605` (Scope) and spec §3.1 say the notice is never an acceptance, which is right. Neither says that a version changing the use of the Google name, email address or account ID needs a consent prompt first. No TASKS row exists.
- Fix: one line in charter §7 Scope and a carried row, joined to the open owner (c) question on the first version bump.
- Lab-only build: not blocked. Policy v1 is the first version.

**P1-E4 · CMP-098 · P2 · the charter's Bound line**
- Problem: `docs/design-v2/pages/B1/P1/charter.md:679` still says `PRIVACY_POLICY_HINT` is not used on v2. Spec §3.1 uses it on the notice's link.
- Position: either the link with its hint or the spec's fallback (no link row) is compliant. The line is the architect's to amend.
- Condition: the Hebrew twin of the hint exists on the held branch (item 73), so the Hebrew notice does not carry an English hint.

**P1-E5 · CMP-098; Play User Data · P2 · `legal.reader.online` says "always"**
- Rule: the policy is "available on an active, publicly accessible and non-geofenced URL (no PDFs)".
- Problem: "The current version is always at {url}" is the owner's wording (item 97). It is true only while the address printed in every shipped build stays live.
- Fix: a carried row. Once any build prints the DEC-186 address, that address is never retired without a permanent redirect. Add it to CMP-026's closure note.
- The existing HALT covers the rest: `legalLinks.ts:15` still spells the superseded DEC-116 address.

**P1-E6 · M1, M4 (CMP-110), N8 · P2 · the tall notice at font 2.0 on 320 dp**
- Problem: the designer flags P1-30 `-D2` at 320 dp as tall, with the notice's own scroll as the fix.
- Fix, checked at G12 on P1-30:
  - the strip slot stays fully visible;
  - no element sits under a system bar;
  - if the notice scrolls, the link and Dismiss stay reachable;
  - the content beneath stays usable, so the notice does not block use.
- Add one `-D2@36` frame to P1-30.

**P1-E7 · P2 · stale sentence.** Both spec headers still say items 99 and 100 are taken "as the dispatch brief states them". They are now in `docs/design-v2/decisions/DEC-194.md` (items 99 to 101), and DEC-197 records F-96K, F-ABANDON and F-93. My T9 note in 0026 is CLOSED.

**Wording confirmed at G5**
- `shell.ending`, "One moment…" / "רגע אחד…": cause-neutral, true after a logout and after an involuntary end.
- `shell.notice.signInIncomplete`: no "account", no provider, no cause, no hint at age. One wording for a cancel and an error. Class N is acceptable (M20). The Hebrew is the owner's own example in item 95.
- `shell.notice.policyChanged` (proposal): claims only the change and the address. True on condition of P1-E2.
- `age.notice` (proposal): "only" is scoped to the answer (P1-D8).
- Whether the line shows when the settle arrives before the resume (RA-173) engages no store or provider rule. It is the architect's.

### P11 · Sign-in

No new finding on P11's own surfaces.

Confirmed in the spec:
- Only exchange-stage outcomes are drawn here. The page has no wording for a cancel, and `signIn.error.playServices` is retired (M22, N7).
- The Google image is absent, never dimmed, during a wait and on return (CMP-099).
- `termsLanguage` is sent with `termsVersion`, the echo is strict, and `who` covers the language (item 93, M15).
- `policy.version` is handed to P1's port, and nothing is drawn or stored (M23).
- P11's closure makes 0 `openURL` calls (N6).
- `signIn.wait.hint` and `signIn.wait.over` no longer claim that sign-in will work (M21).
- "Google" stays in locked Latin in `signIn.error.noEmail` (CMP-130).

**P11-D3 · MB-059 and the pin · P1 for any release build · CHANGED**
- Closed in the spec: "Obligations carried" now cites MB-059 and files no duplicate.
- Still open in the tree:
  - `TASKS.md:1235` is P2, and the lines I could read do not carry the amendment's text (two long lines of the row were not shown to me);
  - no Gradle file under `mobile/KokonadaHealth/android/` names `play-services-auth` or `play-services-base`.
- Lab-only build: not blocked.

## 2. Status of my round-2 wave-2 findings (verdict 0021)

| Finding | Status | Where |
|---|---|---|
| P1-D1 (item 91) | CLOSED | spec §1 session-facts rows, §A, §10 jest settle cases, P1-X4 flipped, P1-X7 to X10 |
| P1-D2 (item 92) | CLOSED | spec §3, §3.1, P1-30 to P1-30c, P1-X11, the jest table |
| P1-D3 (`shell.ending`) | CLOSED | spec §7 |
| P1-D4 (reader on API 36) | CLOSED in plan | P1-R1 and P1-R3 `-D2@36`; captures owed before the reader's G8d |
| P1-D5 (typeface pin) | CLOSED in plan | spec §B.2, §10 jest |
| P1-D6 (one text) | CLOSED; R3-1 open beside it | spec §10, the three cutover checks |
| P1-D7 (labelling) | CLOSED in plan | spec §B.2, §10 jest (held branch) |
| P1-D8 (`age.notice`) | CLOSED | spec §7 |
| P1-D9 (stale O-7 sentence) | CLOSED | per 0026; not re-read this round |
| P1-D10 (sample address) | CLOSED | spec §B.1, P1-R11 |
| P11-D1 (item 91) | CLOSED | spec "Reached", S.1 item 4, S.2, P11-17, G11P |
| P11-D2 (item 93) | CLOSED | spec S.1 item 6, S.2 echoMismatch, P11-08f, the carried Data safety line |
| P11-D3 (MB-059, pin) | CHANGED | closed in the spec; open in the tree |
| P11-D4 (`signIn.wait.over`) | CLOSED | spec §C |
| O-9 | CLOSED | P1 §A.1 item 5, P11 S.1 |

My wave-1 items (verdict 0026):

| Item | Status |
|---|---|
| R3-1 | STILL OPEN (P1-E2) |
| R3-2 | STILL OPEN (P1-E3) |
| R3-3 | CHANGED: closed for the printed address, with the link target open (P1-E1) |
| T9 note on items 99 and 100 and the forks | CLOSED (DEC-194 items 99 to 101, DEC-197) |
| R2-5 | still carried; item 101 accepts the 15 s residual |
| R2b-4 | UNVERIFIED and dormant, unchanged |

## 3. Verdict lines

G5 P1: COMPLIANT @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460
G5 P11: COMPLIANT @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460

## 4. What fails a line

Nothing. No finding stops a lab-only build, so each is recorded as a row.

- **P1-E2 and P1-E3** are the two that matter. Each binds at the first policy version bump, after M4. They need a charter line and a TASKS row before then, and neither exists in the tree I read.
- **P1-E1** is fixed before the policy notice's lab scenes are built.
- **P11-D3** binds any release build.
- **Open HALTs,** unchanged and matching `gates.json`. They bind at the cutover's G1 refresh and G12F, before anyone but the owner receives a build:
  - P1: CMP-008, CMP-026, CMP-081.
  - P11: CMP-026, CMP-081, CMP-099.
- **Also still binding:** no Play upload while CMP-093 is open. The Data safety answers at the first upload cover `ageConsent`, `ageAttestation` and `termsAcceptance` with its language.

Rows for the scribe, after checking for an existing row:
- R3-1 (P1-E2) and R3-2 (P1-E3), both unfiled;
- P1-E1, P1-E4, P1-E5 and P1-E6;
- the MB-059 amendment, which is not a new row.

VERDICT: APPROVE @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460
