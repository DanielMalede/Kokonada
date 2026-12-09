# P5 · Consent (spec.md v2, round 2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Ask plainly whether Kokonada may use health data, with "no" exactly as easy as "yes", and count nothing as a yes except an Agree the server records against the exact text on screen.

Direction: Abyss (DEC-130; ADR-0017 Proposed). Both faces are equal and follow the OS, dark when the OS reports nothing (DEC-034). Every value is a token read through `useTokens()`. A number given here is that token's value, for the reader only. B1's charter §0 rules (`docs/design-v2/pages/B1/P1/charter.md` §0.1–§0.8) bind by reference. "(v2)" marks a change since the 2026-11-24 draft, beside the ruling or finding it answers. (R2) "(R2)" marks a round-2 change, beside the finding or ruling it answers. Round 2 also applies the owner's items 108–123 (`Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`, Rounds 25–28). Those items are not yet in DEC-194. A batch PR or gate verdict that presumes them waits for their record (CA-B3W1-07).

## 0. B3 common design rules (P6, P8, P9 and P14 cite this section)

### 0.1 Capture IDs
- The grammar is B1's (`docs/design-v2/pages/B1/P1/spec.md` §0): `-D1`, `-L1`, `-D2`, `-L2`, `-DR`, `-LM` and `-DB`. Base = `-D1` + `-L1`. ★ = Base + `-D2`, `-L2`, `-DR`, `-LM`, `-DB`. ⊕ = `@28`, `@30` and `@36` on `-D1` and `-L1`.
- Every capture carries bounds in dp, contrast and the G11e manifest fields. Every `-D1` also carries a TalkBack dump.
- LTR captures exist only after X-LTR A lands (DEC-195).
- The manifest records `lifecycle: fake`, `policy: fake`, `consent: fake` or `backend: local` whenever a fake or X-3's local backend drives the scene.
- (v2) `-N320` = 320 dp width, `-W600` = a ≥ 600 dp width in both orientations, `-LS` = a landscape phone. Each is Base unless marked. These need lane LE's AVDs (B3D-22).
- (R2, item 114; B3·RA-137) Every X-3 manifest also records `consentText: proposed` or `consentText: approved@<version>`. A run that taps Agree under `proposed` is invalid evidence.
- (R2, B3·RA-142) In a B3 spec, a bare `RA-` id is B3's own. An id from another batch always carries its prefix (`B1·RA-121`). Outside this folder, B3's ids are written `B3·RA-n`.

### 0.2 Type roles (v2: replaces the draft's `ui.heading`)
- Section headings inside a document follow the LegalReader grammar (`docs/design-v2/pages/B1/P1/spec.md` §B.1): `ui.title`, weight 500, `text.primary`, header role, with `reader.headingGapAbove` / `reader.headingGapBelow`. Two pages share this: P5's ConsentDocument and P14's licence Sheet. So no new type token is needed and B3D-04 is withdrawn.
- List pages label their groups with `ui.label` in `text.secondary`, header role.
- L6, as amended: at most one voice line and one display or title per page. Document headings and list labels do not count toward that limit.
- `ui.legal` is for a legal line that accompanies another job: the AI line, a row's supporting line, a trademark line or a version line.
- Where legal text is the page's content, it is `ui.body`: P5's document, P9's dialog bodies and what-stays lines, and P14's statements. Both roles meet DSN-037's 14/20 floor.

### 0.3 ListRow
- Height: min `row.min` 56 for one line, `row.twoLine` 72 for two; `spacing.4` 12 vertical padding.
- Leading: a 40 dp slot (`spacing.9`; the LB alias `row.leadingSlot`) holding a mark, a glyph (`icon.m`, centred) or a MomentMark, then `spacing.5` 16.
- Text: the title in `ui.body`, `text.primary`; the supporting line at `ui.legal` metrics in `text.secondary`.
- Trailing: a chevron (`icon.s`, mirrored), a Toggle, a text Button, or an action word (`ui.label`, `text.primary`).
- An action longer than 12 characters, or any action at font ≥ 1.3, moves below the text, start-aligned. Test at 1.29 and 1.3.
- No dividers. Groups are separated by `spacing.7` 24 and a section label.

### 0.4 Dialog / Confirm (v2, RA-99)
- Scrim: the ground at α0.72. Surface: `surface1`, a 1 dp `line.control` hairline, `radius.l`, padding 24, width = the column (≤ `content.maxWidth` 560).
- **Maximum height:** the viewport minus the insets minus 48. The title (`ui.title`, start-aligned) and the actions are pinned. The body (`ui.body`, `text.primary`) scrolls between them, with a 1 dp hairline under the title while scrolled and the Android scrollbar shown. At font 2.0, on 320 dp and on a landscape phone, both actions stay visible and in the accessibility tree.
- **Actions** are stacked and full width: the confirming action on top (Button ink, 56), then 8, then the way out (Button text, ≥ 48).
  - A destructive confirm puts the `erase` glyph on its confirming action. It is never red (R4).
  - Back and a scrim tap equal the way out. They never confirm and never count as consent (CMP-078).
- **Tap-through guard:** for the close fade plus 300 ms, the scrim and the screen beneath ignore taps.
- (R2, RA-135) **Open guard:** until the open fade ends, plus the same 300 ms, both actions ignore presses. A confirm runs at most once per open. So the press that opened a destructive Dialog can never confirm it. Pin: `shadow.dialogOpenGuard`. G11e: two `adb shell input tap` presses within 100 ms on every row that opens a destructive Dialog, at 2.0 on `-N320` and `-LS`, must reach no busy state (QA-191, proposed).
- **Focus:** on open, focus goes to the title; order is title → body → actions; on close, focus returns to the control that opened the dialog.
- **Busy:** the content crossfades in place to a ProgressText. It shows no buttons, back is ignored, and the bound is §0.7's.

### 0.5 Sheet
- `surface1`, `radius.xl` on the top corners, the scrim.
- Header row: the name in `ui.title` weight 500, plus a close IconButton (48).
- It fades in and never slides. Maximum height: the viewport minus the top inset minus 24. The body scrolls.

### 0.6 InlineNotice
- This is the F10 InlineNotice with DEC-198 E's two-action row, ink only.
- Anatomy: the notice glyph (`icon.s`, `text.secondary`) at the start, `spacing.4` 12, then the text (`ui.body`, `text.primary`), then 8 and the action row. The primary action is a text Button at the start; Dismiss (`shell.notice.dismiss`) is at the end. At font 2.0, or when the two do not fit, they stack, each a 48 row.
- **Page notices sit inside the page's content.** They never use P1's notice slot. That slot (connection banner, link notice, policy notice, readings notice) belongs to P1's arbiter (DEC-198 F). A page never draws a connectivity notice of its own: P1's cause-neutral down banner covers that (DEC-195 P1-N A).

### 0.7 Waiting, bounds and holds
- ProgressText appears after `feedback.progressDelay` (400 ms). Nothing shows before then. There is no spinner (R5).
- (v2, RA-96) Every port call is bounded inside its adapter at a charter constant of 30 s or less, until DEC-087 sets T_timeout. Each page names its outcome at the bound.
- (R2, RA-141) A streamed export is the one exception. It is bounded by inactivity, never by its length. If no byte arrives within the bound, the adapter cancels natively, then fails. A generous total ceiling sits on top, sized from the measured 100k-row run.
- Confirmation hold: 1600 ms, or 3000 ms with a screen reader on. These are named constants (DEC-087 style); the architect co-signs.
- (v2, RA-94) Every hold, timer and late answer is dropped when the session epoch or the uid moves. The page renders nothing from an answer whose epoch has moved.

### 0.8 Shared chrome
- (v2, DEC-195 P1-L B) Every main-group screen (pushed and modal included) keeps P1's strip slot at the bottom, below the page and never over it. The bottom blocks of P5, P9 and P14 sit above it.
- (v2, DEC-194 items 88 and 89) Every "Privacy policy" and "Terms of use" link in B3 calls `ShellPorts.links.openLegalDoc('privacy' | 'terms')` and never `openURL`. They use the bound `PRIVACY_POLICY_LABEL` (Hebrew twin, item 73), the hint `legal.reader.hint`, `ui.body`, `text.primary`, underlined, in a row of at least 48. They cannot fail, so B3 has no open-failed line for them, and `PRIVACY_POLICY_OPEN_FAILED` and `_HINT` are unused here (P1 §7). B3D-12 is moot on v2.
- (R2, compliance P5 Must 4; regulatory P14-M5) A legal-document link renders only once the reader has its document bundled, which happens at M4. Before M4 the lab shows a ReservedSlot at the row's height. In the cutover build, CMP-066 and CMP-081 stay HALTs on navigation, so the link reaches no one before the policy is hosted and `PRIVACY_POLICY_HOSTED` is on.
- (R2, item 111) B3 draws no Spotify link, so nothing here can carry a tracking parameter.
- Copy formatting (v2, RA-97): plurals, relative times, lists and dates go through the COPY BASE's own closed en/he rules. B3 never calls `Intl.PluralRules`, `RelativeTimeFormat`, `ListFormat` or `Segmenter`. `DateTimeFormat` is used only with the options the device probe confirms. (R2, RA-97) That probe runs on the RN 0.88.1 release build.
- No haptics anywhere in B3 (`haptics.*` are empty in Abyss).

### 0.9 Budget method
- Units: characters, where Hebrew gets the English cap, and lines at font 2.0 on the 312 dp column of a 360 dp phone.
- Characters per line at 2.0, EN/HE:

| Role or region | EN | HE |
|---|---|---|
| display | 11 | 10 |
| title | 14 | 13 |
| body | 18 | 17 |
| legal | 21 | 19 |
| label | 20 | 18 |
| full-width CTA | 13 | 12 |
| row body (256 dp) | 15 | 14 |
| row legal (256 dp) | 17 | 16 |
| dialog body (264 dp) | 15 | 14 |
| notice body (248 dp) | 14 | 13 |

- These are drafting estimates. G11e measures the real lines, and over-budget text comes back to the designer.

### 0.10 Tokens owed by lane LB before B3's G8
- The alias `row.leadingSlot` = `spacing.9`.
- `markChip.size` = `spacing.9` with `radius.s`, and `provider.healthConnect.chip` (#FFFFFF on the dark face; transparent on light).
- `archive.mark.diameter` 40, `.bead` 8 and `.beadRing` 1.5.
- `dialog.*` and `sheet.*`: the scrim alpha, the padding, the maximum-height inset. (R2, RA-135) Also `dialog.openGuard`: 300 ms, the same value as the close guard.
- `toggle.*` already exists (`design-tokens/base.tokens.json:273-278`: 52 × 32, thumb 24).
- `reader.*`, from B1.
- DT-10 glyphs: link-out, download, strap, chevron, check, erase, mail, document, check-circle, circle and circle-dash. They go through G5 re-clearance together with B1's set.

### 0.11 Owed withdrawal (R2, items 112 and 119; RA-128, RA-129, RA-130; CA-B3W1-04; RR-B3W1-2, -5, -13)
- **The flag.** A per-account device flag, `koko.consent.<uid>.owedWithdraw`. (R3, DEC-203 AG4-B3-04; RA-128, CA-B3W2-02) It is written before the first compensating send of a Decline after an ambiguous submit, so a kill during `declining` still leaves it. P5's `decline_error` is the state when that send cannot be confirmed.
- **Retry.** (R3, AG4-B3-04, item 126) The withdrawal is one compensating call carrying `compensates: <requestId>`, the ambiguous grant's own request id; it is never a plain withdrawal. It is retried at every launch, after the session restores and before any lane evaluates, and at each foreground. Each retry is single-flight, with backoff and jitter, and the retries go on until the server answers one of its four confirmations. (R3, RA-145) Once an Agree's answer was not received in a presentation, every later Decline in it uses the compensating call with that request id, including after a re-read that showed no grant. On the server, `compensates` leaves a per-user tombstone for that request id, so a late grant POST carrying it records nothing.
- **Removal.** (R3, AG4-B3-04, item 126) The flag is removed on any of the server's four confirmations, or on account deletion (C-P9-4's list). The confirmations are `compensated`, `notRecorded`, `alreadyWithdrawn` and `superseded` (a newer grant from another request stands, and nothing is written). The flag is never removed on a network error or a 401, and never at logout: it survives logout.
- **While it stands, no health read starts.** One gate, `healthReadAllowed(uid)`. (R3, AG4-B3-05, the charter's B3X-3 rule 2) It is synchronous and checks presence only: no owed flag, plus the Health Connect read switch on, for Health Connect reads only. It makes no network call; the current grant is checked by the lane's fresh GET, which arms the lane. It is checked at every read site:
  - C-P6-4's four points (`healthSync.ts`, `fetchHistory.ts`, `restFallback.ts`, the lane start in `liveHr.ts`);
  - the boot `evaluate`;
  - the strap token mint;
  - (R3, build note 7) the push start and the heart press's `oneShot()`;
  - the Garmin Connect action.
- **While it stands, no session starts either.** The withdrawal is sent first, and a failed send blocks the session. P2's copy for that state is B2's.
- **What each page shows while it stands:**
  - P5 never presents the pair. Its `checking` state sends the compensating call first. A failure is `check_error`, and any of the four confirmations clears the flag before the check continues (`superseded` settles `proceed`, build note 19).
  - P6: every health row shows `connect.health.withdrawing`, with no action.
  - P9: Health data shows `you.withdrawing` and never "On", whatever the server answers.
- **On this device, no Agree can be tapped while the flag stands.** `decline_error` offers no Agree, and every presentation clears the flag first. So a retry can only withdraw the grant the person refused, which closes RA-128 for a single device. (R3) Another device is ruled by item 126: the compensating call cancels only the grant it came to correct, and a newer grant answers `superseded`.
- **Records owed:** a REG-206 entry (J12, (c)), and the pins `shadow.owedWithdraw` and (R3, RA-145, RA-147) `backend/tests/shadow.consentCompensate.test.js`. RA-145's tombstone is new persisted personal data: its retention and its place in the account-deletion cascade are set in the code PR that builds it.

## 1. Forks
- **X-1:** C. P5 never opens and closes for nothing (B3D-09). The pre-check is one fresh GET per request, never a cache (RA-95).
- **P5-A:** A.
- **P5-B:** settled. `CONSENT_CAPTURE_APPROVED` stays false until M4 (DEC-192 ruling 8).
- **P5-C:** A, ruled by DEC-194 item 21: one consent now, split before any EU country.
- **P5-D:** B, with `check_error` split from `submit_error` (B3D-08).
- **(v2) Before M4:** only the proposed text, marked "not in force", with no choice buttons (DEC-194 item 58). The draft's Q-01 is closed, and the v1 text is never rendered.
- **(R2, items 115 and 120; RR-B3W1-4; RA-132) P5-E, closed: yes.** The hash covers the whole screen above the pair, the AI line included (§3).
- **(R2, items 112 and 119; RR-B3W1-2; RA-129) P5-F, ruled:** §0.11's per-account device flag. Round 1 labelled this "option A", which was wrong; this replaces that line.
- **(R2, item 114; RR-B3W1-1; RA-137) Agree in testing:** only from the M4-approved head, after 2026-12-18, on the emulator, with a test account (§11).
- **(R2) P5-G (legal, owner): a grant made on another device while this device holds a flag.** (R3) Ruled by DEC-194 item 126, through C-P5-6's `compensates: <requestId>` (DEC-203 AG4-B3-04). When a newer grant exists, the server writes nothing and answers `superseded`, and the flag is removed. The `grantedAt` proposal is struck, and the status DTO does not change.
- **(R2, orchestrator) `decline_error` offers no Agree.** Recommended. The person has already declined, so offering Agree there makes neither choice harder. Without it, P5-G's problem would also arise on one device.
- **(R3) `submit_error`: ruled A (DEC-203 AG4-B3-01, confirmed by the owner).** The pair is Decline + Try again, with equal geometry. Try again re-reads with 0 grant POSTs, and a grant is sent only from a question state (§4).
- **(R3) P5-H: ruled by DEC-194 item 127.** Item 118 applies at renewal too. The learned taste is kept; the readings and the personal baseline from the earlier period are erased, and the copy before the refusal says only that. "After the grant" is judged on the server's insertion time, never the reading's device time (DEC-203 RA-147).

## 2. Frame
A modal on the ground only: no field, no tint (QA-023), legal surface, ink only. It has a fixed top row, scrolling content, and a fixed bottom block that never overlays the content. Over `main`, P1's strip slot sits below the bottom block (§0.8). Over `connect`, there is no strip.

### 2.1 Layout at 360 dp (column 312)

| Zone | Content |
|---|---|
| Top row | TopBar (modal): no title text and a close IconButton at the end (`shell.modal.close`), min 56 |
| Content, in order | 24 · title (`ui.display`, start, header) · 12 · **the AI line** (v2, DEC-195 P10-E A; items 38 and 77): the held R slot `legal.aiDisclosure.short`, the same heldCopy slot as P10 and P11, never collapsed and never importing `legalCopy.ts`; `ui.legal`, `text.secondary`, a 16 info glyph; on the first frame at 2.0 (QA-126) · 12 · subtitle by intent (`ui.body`, `text.secondary`) · 24 · state notice (InlineNotice, only in the states that have one; (R2, RA-138) this is also where the error notices of `submit_error` and `decline_error` appear) · 24 · ConsentDocument · 32 · version line (`ui.legal`, `text.secondary`) · 16 · the privacy link (§0.8: `openLegalDoc('privacy')`, outside the document, DEC-117) · 24 |
| ConsentDocument | The preview marker (preview mode only): `ui.label`, `text.primary` + an info glyph, 8, a 1 dp `line.control` hairline across the column, then 16.<br>Sections: the reader's grammar (§0.2). Paragraphs in `ui.body`, `text.primary`, `reader.paragraphGap`.<br>The category list: the reader's list grammar (`reader.listIndent` 24, a "•" marker in `text.secondary`, 8 between items). A source qualifier sits on its own line in `ui.legal`, `text.secondary`.<br>The text is selectable and never an image. It is never scroll-gated (QA-139). (R2, RA-133) The rendered blocks equal the archived text once the canonical form is applied (§3), with no truncation props and no transform. |
| Bottom block | Top edge: the ScrollCue, a 1 dp hairline shown only while more content is below; the Android scrollbar is always on.<br>Then 16 · status slot (R2: ProgressText only; absent otherwise) · 8 · ConsentChoicePair · 16 + the bottom inset (or the strip). |

- (R2, RA-138; ruling 115) **Entering an error state.** The content scrolls to the state notice, and focus moves to it, so the notice is on screen above the pair before any further press. This is why error notices moved out of the fixed bottom block: at 2.0, a 10-line notice there would leave no document visible.

### 2.2 ConsentChoicePair
- Order: Decline, then Agree. (R3, AG4-B3-01 A) In `submit_error`, the order is Decline, then Try again (`consent.retry`), with the same geometry. Both use the `secondary` look (a 1.5 keyline in `line.control`, no fill, a `ui.cta` label in `text.primary`).
- Geometry is identical: height, width, radius, stroke, type and target (DEC-074 as ruled; QA-138). There is no primary.
- (v2, RA-103) **Equal height by construction.** Both buttons take one height: the taller label's, measured before first paint, never below 56. A catalog test keeps each label at 12 characters or fewer in EN and HE.
- Orientation follows width only, never a measurement, so it never jumps:
  - stacked (Decline above, 8, Agree) whenever the column is narrower than `content.maxWidth`;
  - side by side (Decline at the start, 8, Agree) at the 560 column.
- (v2, RA-102) **Single-flight.** The first press latches the pair. After a settle the machine is terminal, and the modal ignores taps during its exit fade.

### 2.3 Layout at ≥ 600 dp and on a landscape phone
- The 560 column, centred, with the close aligned to the column's end.
- The pair sits side by side, 276 dp each, and the title takes 2 lines or fewer.
- On a landscape phone the document keeps about 170 dp of viewport at 2.0 and scrolls. The bottom block never covers it.

## 3. Document modes (from C-P5-4's text module)

| Mode | When | What renders |
|---|---|---|
| `inForce` | M4 onward (the held branch, with the cutover) | the approved text for `status.currentVersion`, with the pair |
| `preview` | every build before M4: lab, X-3 and G11P | (v2, item 58) the proposed text, the marker and `consent.version.proposed`; no choice buttons; "Close" (Button secondary) in the bottom block |
| batch | the lab | every section is a ReservedSlot (heldCopy) at its budget |

- (v2, item 23) The category list is exactly what is read and sent: the Health Connect types. No Garmin-only category appears and there is no Garmin section, until item 42's path adds them with a re-consent. "Training Readiness" never appears (CMP-058; B3D-13).
- Item 53: the record stores the shown text's language (the catalog P5 rendered, never the device setting) and its hash.
- (R2, items 53, 115 and 120; RA-132, RA-133; CA-B3W1-03 fix 2; RR-B3W1-4) **The hashed screen** is everything above the pair at the moment Agree is pressed:
  - the title;
  - the AI line;
  - the subtitle for the intent;
  - (R3, AG4-B3-01 A) no error notice: `consent.error.submit` and `.renew` sit above Decline + Try again, never above Agree, so they are never hashed;
  - the what-changed block;
  - the document, with its category list;
  - the version line;
  - the privacy link's label. (R3, AG4-B3-07, build note 20) The archive scope is the union of this list and the charter's; the charter's controller and contact lines sit inside the document here. `consentTextLockstep` asserts `PRIVACY_POLICY_LABEL` per locale. The owner checks the lists at M4 (OPS-591).
- **Nothing above the pair is computed at runtime** except the version digits, which are fixed per version. No time, name or device value appears there. ProgressText sits in the bottom block and is never part of the hash.
- **How the hash is recorded:**
  - The client declares `{clientVersion, locale, intent, textRevision}` and never sends a hash of its own. (R3, AG4-B3-01 A) There is no notice key, and a wording-only change adds a `textRevision` (item 120).
  - The server records the archive's hash for that tuple and ignores any hash a client sends.
  - The archive stores the AI line beside the document.
  - The canonical form is NFC, with bidi isolates stripped and `\n` line endings.
- **The AI line is locked to the consent version** (item 120):
  - A CI lockstep test proves that the shipped catalog equals the archive for `CONSENT_SCREEN_VERSION`, the AI line included.
  - A change to `legal.aiDisclosure.short` that widens its meaning raises the version, and re-consent follows. A wording-only change is kept as an additional hash in the same version.
  - Every change needs the owner's approval. P10 and P11 share the key, so their edits pass the same gate.
- Pins: `be/tests/shadow.consentHashLockstep.test.js` and the AI-line assertion in the planned `be/tests/consentVersionLockstep.test.js` (held branch, J12, (c)).

## 4. States (QA-137's set plus the new ones, each in both faces)

| State | What shows | Settles |
|---|---|---|
| checking | the ground only for 400 ms; then the top row and `consent.checking` (ProgressText). (R2, §0.11) If this uid's owed flag stands, the adapter sends the withdrawal first: a failure gives check_error, and any of the four confirmations clears the flag before the check continues. (R3, build note 19) With `superseded`, the check reads `ready` and settles `proceed`, and the modal is never presented. | (v2, RA-102a) back → `unknown`, never `declined`. At the bound → check_error. |
| check_error | a notice glyph (`icon.m`, `text.secondary`), `consent.check.error` (`ui.body`) and "Try again" (Button secondary); the bottom block holds "Close" | Close or back → `unknown` |
| consent_required | title.first, the AI line, the subtitle by intent, the document (inForce), the version, the link and the pair | Decline → `declined`; Agree → submitting |
| consent_stale | title.renew, the AI line, subtitle.renew, the what-changed block as the state notice, the document and the pair | as above |
| submitting_grant | the pair stays unchanged and inert (latched; a11y busy); `consent.submitting` in the status slot after 400 ms; the link stays live (the reader opens over P5, and P5 keeps its state). (v2, RA-102c) No foreground re-check runs while submitting. | back or close → `unknown`. At the bound → re-read status → submit_error or granted_ack |
| submit_error | the InlineNotice in the state-notice position (R2, §2.1), with the pair Decline + Try again (R3, AG4-B3-01 A, DEC-203; equal geometry, §2.2). Try again re-reads status with 0 grant POSTs, then settles `proceed` or returns to the question state with the notice gone. A grant is sent only from a question state. (v2, item 24) Decline → `declining`. (R2, ruling 115; RR-B3W1-3; RA-138; CA-B3W1-03) (R3, AG4-B3-02) The notice is `consent.error.submit.renew` whenever submit_error was entered from `consent_stale`, whatever the route's intent, and `consent.error.submit` otherwise. The declared `intent` is the framing on screen. Ruling 118 makes a first-time compensating withdrawal keep the learned taste (a server change, owner (c) on its PR), so the first-time notice carries no erasure line. | — |
| declining (v2, item 24) | the pair latched; `consent.submitting` after 400 ms. (R3, AG4-B3-04, RA-128) The flag is written first (§0.11). Then the adapter sends the one compensating call, `compensates: <requestId>`, and the server decides atomically. (R2) At first consent, the server's same-request rule keeps the learned taste (item 118). (R3, item 127; CA-B3W2-01, RA-149) At renewal the learned taste is kept too; the readings and the personal baseline from the earlier period are erased, as the notice said beforehand. | confirmed → `declined`. Not confirmed → decline_error |
| decline_error (v2) | the InlineNotice `consent.error.decline` in the state-notice position. (R2, §0.11) The flag stands (R3: it was written before the first compensating send). The bottom block holds "Try again" (Button secondary; it retries the withdrawal), 8, then "Close" (Button text). There is no Agree. | close or back → `unknown` (the flag keeps retrying) |
| granted_ack | the pair crossfades to the ack line (check glyph, `ui.body`, `text.primary`, `consent.ack.<intent>`) at the same block height, held for the confirmation hold. (v2, RA-102d) `proceed` is delivered only while the app is active; a hold that ends in the background delivers at the next active. | `proceed` |
| needs_update | `needsUpdate.clientOld.*` or `.serverOld.*` by direction; no document and no Retry; the bottom block holds "Close". (v2, RA-101) It applies only when no current grant exists: a current server grant is `ready` whatever the client's version. `currentVersion` must be a positive safe integer, otherwise check_error. A bare 409 is submit_error after a re-read. | `needsUpdate` |
| preview_only (R2, the charter's name, which replaces `capture_unavailable`; CA-B3W1-05; RR-B3W1-6; RA-134) (every build before M4) | title.first, the AI line, the subtitle by intent, `consent.notice.unavailable`, then the proposed document under the marker; "Close" (secondary) replaces the pair (L9; item 58) | Close or back → `unavailable`, never `declined` (no refusal was offered, and no REG-041 suppression follows) |
| ready / declined | nothing renders (X-1 C: no open-and-close) | `proceed` / `declined` |
| withdrawn elsewhere while open | re-read on foreground (QA-020), except while submitting; the surface crossfades to the new state | — |
| reader open (v2) | the LegalReader over P5; back and Close return to a pixel-equal P5 with focus on the link | — |
| account switch | P1 removes the modal (QA-019); a late settle or a late 201 is dropped by epoch | `unknown` |
| batch (lab) | every R string is a ReservedSlot at budget; scenes switch capture approval on and off | — |

**Never:** a re-prompt (REG-041; P5 never opens itself, and an `auto` request after a decline in the session settles `declined` without presenting, RA-95), a default choice, a tint, a haptic, the field, a scroll gate, or bundling with sign-in or the terms (REG-035). (R2) Also never: an Agree while an owed withdrawal stands (§0.11), and no runtime value above the pair (§3).

## 5. Motion

| Moment | Full and low tier | Reduced motion |
|---|---|---|
| Open and close | P1's modal fade (`motion.respond`) | `motion.fadeReduced` 150 ms |
| A state change in place | crossfade over `motion.respond` | 150 ms |
| Status slot in and out | height reflow + opacity over `motion.respond` | instant reflow + 150 ms fade |
| ScrollCue | opacity over `motion.respond` | instant |
| (R2) Scroll to the state notice on an error | `motion.respond` scroll | instant |

## 6. Haptics
None. v1's commit haptic on Agree (`mobile/KokonadaHealth/src/experience/profile/ConsentSheet.tsx:143`) is not carried over.

## 7. RTL
- The close is on the left, text is right-aligned and the list markers sit on the right.
- The stacked pair is unchanged. Side by side, Decline is on the right (the start).
- Provider names are bidi-isolated (CMP-130). Version digits are LTR-isolated. (R2, RA-133) These isolates are rendering only; the canonical form strips them before hashing.

## 8. Accessibility
- **Order:** Close → title (header) → AI line (never a live region) → subtitle → state notice → preview marker → section headings (headers) and text → the category list (a list of n items) → version → privacy link (link; hint `legal.reader.hint`) → status slot → Decline → Agree. (R2) In `decline_error`, the order ends with Try again → Close. (R3, AG4-B3-01 A) In `submit_error`, it ends with Decline → Try again.
- **Focus:** on open, the title (never Close). On submit_error and decline_error, the notice (polite). On granted_ack, one polite announcement. Never the alert role.
- **Targets:** Close 48; each choice ≥ 56 across its width; the link row ≥ 48.
- **QA-138** is measured on every capture that shows the pair: the order index, equal bounds within ±0.5 dp, both labels' contrast, and both keylines at 3:1 or more, in both faces.
- **Font 2.0:** the title takes 4 lines or fewer, nothing is truncated, and each label keeps one line.

## 9. Copy
**N keys.** The close uses P1's `shell.modal.close`.

| Key | EN | HE | Budget · lines@2.0 EN/HE |
|---|---|---|---|
| consent.checking | Checking… | בודקים… | 16 · 1/1 |
| consent.check.error | Kokonada couldn't check this right now. | Kokonada לא הצליחה לבדוק את זה כרגע. | 60 · 3/4 |
| consent.retry | Try again | לנסות שוב | 16 · 1/1 |
| consent.submitting (N·G5: shown only after a press; never says "recorded") | Recording your choice… | רושמים את הבחירה שלך… | 32 · 2/2 |
| consent.close.action | Close | סגירה | 12 · 1/1 |

**R keys** (EN PROPOSALS; the regulatory-researcher drafts EN and HE; ReservedSlots in the batch; approved at M4 under (c)). (R2, item 108; RA-140) Every R key that describes the estimate or the note is true only once BE-264 and BE-266 are green. No build carrying them reaches anyone but the owner before then.

| Key | Intent | PROPOSAL | Role | Budget · @2.0 |
|---|---|---|---|---|
| consent.title.first | the single yes/no question | Let Kokonada use your health data? | display | 40 · 4/4 |
| consent.title.renew | renew after a version switch. (R3) Its framing: owner, M4 (OPS-593) | Agree again to keep using health data? | display | 44 · 4/5 |
| legal.aiDisclosure.short (shared held slot, P10/P11; items 38, 77) | one sentence true for everyone: the AI chooses music from the points marked, also infers the state when health data is allowed, and can be wrong. (R2, items 115 and 120; P5-M2) It is inside P5's hash and locked to the consent version by the lockstep test (§3). | (held; not redrafted here) | legal | 140 / 150 · as P10 |
| consent.subtitle.connectHealth / .pairStrap / .linkGarmin / .enableEstimate | why now, per intent. (R2, ruling 120) Each intent has its own hash. | You chose to set up Health Connect. Kokonada needs your permission first. | body | 100 · 6/6 |
| consent.subtitle.renew | what happened, with no blame | The terms for health data changed, so Kokonada stopped using your readings until you choose again. | body | 120 · 7/8 |
| consent.version (ICU) | the version, as data | Version {version} | legal | 24 · 2/2 |
| consent.decline / .agree | equal and plain | Don't agree / Agree | cta | 12 · 1/1 each |
| consent.error.submit | true whether or not the grant was recorded. (R3, AG4-B3-02) Used unless submit_error was entered from `consent_stale`. (R3, AG4-B3-01 A) It sits above Decline + Try again. | Kokonada couldn't confirm your choice. Check your connection, then choose again. | notice | 110 · 8/9 |
| consent.error.submit.renew (R2, ruling 115; RR-B3W1-3; RA-138; CA-B3W1-03; R3, item 127, AG4-B3-02, AG4-B3-03, CA-B3W2-01, RA-149) | shown whenever submit_error was entered from `consent_stale`. True whether or not the grant was recorded. Before the refusal, it says that Don't agree now also erases the readings and the personal baseline from the earlier period, and says only that: the learned taste is kept. Wording: owner, M4 (OPS-588) | Kokonada couldn't confirm your choice. If you choose Don't agree now, Kokonada also deletes the readings and baseline it kept from before. | notice | 150 · 11/12 |
| consent.error.decline (v2, item 24; R2, items 112 and 119; R3: wording owner, M4, OPS-594) | true whether or not a grant stands; no blame; says that Kokonada keeps trying and that, until then, it reads no health data and starts no session | Kokonada couldn't confirm that you didn't agree. It will keep trying. Until then, it reads no health data and starts no session. | notice | 140 · 10/11 |
| consent.ack.connectHealth / .pairStrap / .linkGarmin / .enableEstimate / .renew | saved, and what happens next; "Saved" only after the acknowledgement | Saved. Next, Health Connect asks what to share. | body | 80 · 5/5 |
| consent.needsUpdate.clientOld.title / .body | the app is older than the terms | Update Kokonada to continue / This version of Kokonada can't record a choice on the current terms. Update Kokonada, then try again. | display / body | 36 · 4/4; 140 · 8/9 |
| consent.needsUpdate.serverOld.title / .body | the server is older; no update advice | Not available right now / Kokonada can't record a choice right now. Try again later. | display / body | 36 · 4/4; 100 · 6/6 |
| the document sections and the what-changed block (C-P5-4, held) | must cover the regulatory brief's P5-M1: the controller ("Kokonada, operated by ⟦controller⟧", item 28) and privacy@kokonada.com (item 22); each purpose (reading, baseline, the estimate from taps and readings, choosing music, showing readings back); voluntary, and that mood only stays whole; recipients and transfers; access and correction; withdrawal any time on P9, in one button and one confirm; what withdrawal erases and what stays, true of the code at the cutover head (R3: the learned-taste clause is the owner's at M4, OPS-590). (R2) Also: the number shown on Body comes from the phone (item 116). (R3, items 124 and 130) The phone sends heart rate to Kokonada's server only while Live is on, or once on a "from your heart rate" press. What is sent is stored and feeds the estimate, and the Health Connect history sync continues under this consent. The purpose wording, "only" included, is the owner's at M4 (OPS-589); without this consent, the server computes no estimate and does not use the note (item 108); only what runs in v1 is described, so there is no listening-event learning (items 117 and 122); a Decline at renewal after an unclear send erases the readings and the personal baseline from the earlier period, and keeps the learned taste (items 115 and 127; CA-B3W2-01; wording: owner, M4, OPS-588). | — | title 500 / body | 7 sections or fewer; heading 40 · 3/3; body 320 · 18/19; what-changed 240 · 14/15; the whole text ≤ 2,000 EN characters |
| category labels (bound to what is sent; CMP-075, QA-142) | one-to-one with the Health Connect sheet, history included; no Garmin items (item 23) | Heart rate · Resting heart rate · Heart-rate variability · Sleep · Readings from up to 6 months back | body + legal qualifier | 48 · 3/3 each |

**Lab, X-3 and G11P only. They never enter navigation, and need no (c) unless they ship (regulatory §0.15):**

| Key | PROPOSAL | Role | Budget |
|---|---|---|---|
| consent.notice.unavailable | You can't give this permission in this version of Kokonada. The text below is a proposal and isn't in force. | notice | 140 · 10/11 |
| consent.preview.marker | Proposed text · not in force | label | 36 · 2/2 |
| consent.version.proposed (ICU) | Proposed version {version}, not in force | legal | 48 · 3/3 |

**Removed (v2):**
- `consent.aiNotice`: the shared held slot replaces it. RA-100's pin conflict is gone, because no second spelling is written.
- `consent.preview.show` / `.hide`: Q-01 was closed by item 58.

**Bound:** `PRIVACY_POLICY_LABEL` with its Hebrew twin. `PRIVACY_POLICY_HOSTED` no longer gates the v2 link (§0.8). (R2) The link renders once its document is bundled (§0.8), and CMP-066 and CMP-081 hold it out of navigation until the policy is hosted.

## 10. Components
- ConsentChoicePair and ConsentDocument (Section, ScrollCue, PreviewMarker; the reader's block grammar) from F.
- Link, ReservedSlot (heldCopy) and the LegalReader through `openLegalDoc`, on B1's shell port `mobile/KokonadaHealth/src/app/ports/shell.ts`. (R3, AG4-B3-06, build note 21) The shell port is in the SHARED BASE; `AiDisclosure` and `LegalLinks` leave it.
- InlineNotice and ProgressText from E.
- TopBar (modal), IconButton and Button (secondary, (R2) and text for `decline_error`'s Close).
- Heading, Text, Icon, ScreenFrame and Announcer.
- No AiDisclosure import and no page component.
- Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P5/` (X1-B).

## 11. Evidence
- **G8-5:**
  - ConsentChoicePair, stacked and side by side × both faces × 1.0, 1.3, 1.5 and 2.0 × LTR and RTL × pressed and latched, with QA-138's measurements and one label forced to wrap (equal heights);
  - ConsentDocument with the marker and the ScrollCue on and off.
- **G8d:** consent_required in `-D1` and `-L1`; preview_only `-D1` (R2: renamed); submit_error `-D2`; `-W600`. I judge the hierarchy (question, AI line, document, pair), the rhythm, the pair's equality and the bottom block's weight.
- **G11e (lab, `consent: fake`):**
  - P5-01 consent_required ★⊕
  - P5-02 consent_stale ★
  - P5-03 checking Base
  - P5-03b check_error ★
  - P5-04 submitting ★
  - P5-05 submit_error ★, with Decline + Try again (R3, AG4-B3-01 A) and the Try again log: 0 grant POSTs, then `proceed` or the question state. (R2) Captured for the first intent and for `renew`. (R3, AG4-B3-02) Also a route intent `connectHealth` over a stale status, which shows the renew framing and `consent.error.submit.renew`. The renew capture shows `consent.error.submit.renew` on screen above the pair on entry, at 2.0, on `-N320` and `-LS`, with the focus log.
  - P5-05b declining → declined, and decline_error ★ (v2). (R2) decline_error shows Try again and Close, with no Agree.
  - P5-06 granted_ack per intent, with the announcement log
  - P5-07 needs_update in both directions ★
  - P5-08 preview_only ★ (the state every pre-M4 build shows; R2: renamed), with the log of back and Close → `unavailable`
  - P5-09 the document scrolled at 2.0 `@30`, `@34` and `@36` (3-button, gesture, edge-to-edge): the pair is never under navigation (MB-038)
  - P5-10 the reader opened from P5 and closed: pixel-equal, focus on the link
  - P5-11 `-N320`
  - P5-12 `-W600` and `-LS`, with a display cutout
  - P5-13 at the cutover: the inForce document in EN and HE at 2.0, filed with the version, language and text hash (EDPB 05/2020 ¶108). (R2) One capture per intent and notice variant, each filed with its declared tuple.
  - P5-14 bounds dumps at 1.3 and 1.5
  - (R2, §0.11) P5-15 checking with an owed flag on the fake: the withdrawal is sent first; a failure gives check_error and no pair. (R3, build note 19) The fake models all four confirmations: `compensated`, `notRecorded` and `alreadyWithdrawn` lead to consent_required, and `superseded` settles `proceed` with no modal. (R3, RA-145) Also: an ambiguous Agree, then Try again, then the question state, then Decline → 1 POST carrying `compensates`
  - Filmstrips, `-D1` and `-LM`: open; decline; agree → ack.
- **Pins named by the charter (R2):** `shadow.owedWithdraw`, (R3, RA-145, RA-147, RA-149) `shadow.consentCompensate`, `shadow.consentHashLockstep`, and the consentModel rows for RA-134 (pre-M4 back → unavailable) and RA-138 (renew × submit_error shows the erasure notice before the pair).
- **X-3 (`backend: local`, test accounts; DEC-192 ruling 10, DEC-194 item 57). (R2, item 114; RR-B3W1-1; RA-137) Split at the M4 head:**
  - **Before M4 (`consentText: proposed`):** preview_only and the back → `unavailable` log; seeded grants only, each written through the archive's hash for version N, for P6's and P9's runs; a seeded owed flag, then a relaunch, giving one compensating call and the flag removed. (R3, AG4-B3-08) This run uses a build and a local backend made from the held branch's head, records that SHA in the manifest, and taps no Agree.
  - **From the M4-approved head only, after 2026-12-18, on the emulator (`consentText: approved@<version>`):**
    - a real Agree;
    - a 409 from moving the local version;
    - a withdrawal through the API while P5 is open, then a foreground;
    - airplane mode during submitting, then Decline (item 24's revoke): the flag is set before the first compensating send, and a relaunch sends one compensating call; P5 then reopened, which clears the flag before the pair;
    - (R3, item 126; RA-128) two emulators: a grant on B while A holds a flag → `superseded`, A's flag removed, B's grant stands;
    - (R3, RA-145) a grant POST held on a throttled proxy, Decline, then the late delivery → not granted;
    - `am kill` during the ack hold.
- **G11P:** only `ready` on the owner's existing grant, inside item 5. Any consent prompt stops item 5 as NOT VERIFIED, until the cutover merges (DEC-192 ruling 16; DEC-194 item 61). No grant is made in production before M4 (ruling 8).

## 12. HALTs
From the batch record `docs/design-v2/pages/B3/gates.json` (compliance G1): CMP-066, CMP-067, CMP-081. (R2) H-B3-1 is closed by X1-B (compliance G1, round 1) and leaves the list.
