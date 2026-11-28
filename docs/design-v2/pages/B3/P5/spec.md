# P5 · Consent (spec.md v2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Ask plainly whether Kokonada may use health data, with "no" exactly as easy as "yes", and count nothing as a yes except an Agree the server records against the exact text on screen.

Direction: Abyss (DEC-130; ADR-0017 Proposed). Both faces are equal and follow the OS, dark when the OS reports nothing (DEC-034). Every value is a token read through `useTokens()`. A number given here is that token's value, for the reader only. B1's charter §0 rules (`docs/design-v2/pages/B1/P1/charter.md` §0.1–§0.8) bind by reference. "(v2)" marks a change since the 2026-11-24 draft, beside the ruling or finding it answers.

## 0. B3 common design rules (P6, P8, P9 and P14 cite this section)

### 0.1 Capture IDs
- The grammar is B1's (`docs/design-v2/pages/B1/P1/spec.md` §0): `-D1`, `-L1`, `-D2`, `-L2`, `-DR`, `-LM` and `-DB`. Base = `-D1` + `-L1`. ★ = Base + `-D2`, `-L2`, `-DR`, `-LM`, `-DB`. ⊕ = `@28`, `@30` and `@36` on `-D1` and `-L1`.
- Every capture carries bounds in dp, contrast and the G11e manifest fields. Every `-D1` also carries a TalkBack dump.
- LTR captures exist only after X-LTR A lands (DEC-195).
- The manifest records `lifecycle: fake`, `policy: fake`, `consent: fake` or `backend: local` whenever a fake or X-3's local backend drives the scene.
- (v2) `-N320` = 320 dp width, `-W600` = a ≥ 600 dp width in both orientations, `-LS` = a landscape phone. Each is Base unless marked. These need lane LE's AVDs (B3D-22).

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
- Confirmation hold: 1600 ms, or 3000 ms with a screen reader on. These are named constants (DEC-087 style); the architect co-signs.
- (v2, RA-94) Every hold, timer and late answer is dropped when the session epoch or the uid moves. The page renders nothing from an answer whose epoch has moved.

### 0.8 Shared chrome
- (v2, DEC-195 P1-L B) Every main-group screen (pushed and modal included) keeps P1's strip slot at the bottom, below the page and never over it. The bottom blocks of P5, P9 and P14 sit above it.
- (v2, DEC-194 items 88 and 89) Every "Privacy policy" and "Terms of use" link in B3 calls `ShellPorts.links.openLegalDoc('privacy' | 'terms')` and never `openURL`. They use the bound `PRIVACY_POLICY_LABEL` (Hebrew twin, item 73), the hint `legal.reader.hint`, `ui.body`, `text.primary`, underlined, in a row of at least 48. They cannot fail, so B3 has no open-failed line for them, and `PRIVACY_POLICY_OPEN_FAILED` and `_HINT` are unused here (P1 §7). B3D-12 is moot on v2.
- Copy formatting (v2, RA-97): plurals, relative times, lists and dates go through the COPY BASE's own closed en/he rules. B3 never calls `Intl.PluralRules`, `RelativeTimeFormat`, `ListFormat` or `Segmenter`. `DateTimeFormat` is used only with the options the device probe confirms.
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
- `dialog.*` and `sheet.*`: the scrim alpha, the padding, the maximum-height inset.
- `toggle.*` already exists (`design-tokens/base.tokens.json:273-278`: 52 × 32, thumb 24).
- `reader.*`, from B1.
- DT-10 glyphs: link-out, download, strap, chevron, check, erase, mail, document, check-circle, circle and circle-dash. They go through G5 re-clearance together with B1's set.

## 1. Forks
- **X-1:** C. P5 never opens and closes for nothing (B3D-09). The pre-check is one fresh GET per request, never a cache (RA-95).
- **P5-A:** A.
- **P5-B:** settled. `CONSENT_CAPTURE_APPROVED` stays false until M4 (DEC-192 ruling 8).
- **P5-C:** A, ruled by DEC-194 item 21: one consent now, split before any EU country.
- **P5-D:** B, with `check_error` split from `submit_error` (B3D-08).
- **(v2) Before M4:** only the proposed text, marked "not in force", with no choice buttons (DEC-194 item 58). The draft's Q-01 is closed, and the v1 text is never rendered.
- **(v2) P5-E (legal, owner):** does the consent text hash (item 53) also cover the AI line shown above the document? I recommend yes: it is what the person read before agreeing (compare item 83 for the age consent).
- **(v2) P5-F (architect):** Decline after an ambiguous submit (item 24). If the revoke cannot be confirmed before the person leaves, the caller never proceeds, and a pending revoke is retried at the next foreground. Recommendation: A, a durable owed revoke in the adapter.

## 2. Frame
A modal on the ground only: no field, no tint (QA-023), legal surface, ink only. It has a fixed top row, scrolling content, and a fixed bottom block that never overlays the content. Over `main`, P1's strip slot sits below the bottom block (§0.8). Over `connect`, there is no strip.

### 2.1 Layout at 360 dp (column 312)

| Zone | Content |
|---|---|
| Top row | TopBar (modal): no title text and a close IconButton at the end (`shell.modal.close`), min 56 |
| Content, in order | 24 · title (`ui.display`, start, header) · 12 · **the AI line** (v2, DEC-195 P10-E A; items 38 and 77): the held R slot `legal.aiDisclosure.short`, the same heldCopy slot as P10 and P11, never collapsed and never importing `legalCopy.ts`; `ui.legal`, `text.secondary`, a 16 info glyph; on the first frame at 2.0 (QA-126) · 12 · subtitle by intent (`ui.body`, `text.secondary`) · 24 · state notice (InlineNotice, only in the states that have one) · 24 · ConsentDocument · 32 · version line (`ui.legal`, `text.secondary`) · 16 · the privacy link (§0.8: `openLegalDoc('privacy')`, outside the document, DEC-117) · 24 |
| ConsentDocument | The preview marker (preview mode only): `ui.label`, `text.primary` + an info glyph, 8, a 1 dp `line.control` hairline across the column, then 16.<br>Sections: the reader's grammar (§0.2). Paragraphs in `ui.body`, `text.primary`, `reader.paragraphGap`.<br>The category list: the reader's list grammar (`reader.listIndent` 24, a "•" marker in `text.secondary`, 8 between items). A source qualifier sits on its own line in `ui.legal`, `text.secondary`.<br>The text is selectable and never an image. It is never scroll-gated (QA-139), and the rendered blocks are byte-equal to the text the hash covers (no truncation props, no transform). |
| Bottom block | Top edge: the ScrollCue, a 1 dp hairline shown only while more content is below; the Android scrollbar is always on.<br>Then 16 · status slot (ProgressText or InlineNotice; absent otherwise) · 8 · ConsentChoicePair · 16 + the bottom inset (or the strip). |

### 2.2 ConsentChoicePair
- Order: Decline, then Agree. Both use the `secondary` look (a 1.5 keyline in `line.control`, no fill, a `ui.cta` label in `text.primary`).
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

## 4. States (QA-137's set plus the new ones, each in both faces)

| State | What shows | Settles |
|---|---|---|
| checking | the ground only for 400 ms; then the top row and `consent.checking` (ProgressText) | (v2, RA-102a) back → `unknown`, never `declined`. At the bound → check_error. |
| check_error | a notice glyph (`icon.m`, `text.secondary`), `consent.check.error` (`ui.body`) and "Try again" (Button secondary); the bottom block holds "Close" | Close or back → `unknown` |
| consent_required | title.first, the AI line, the subtitle by intent, the document (inForce), the version, the link and the pair | Decline → `declined`; Agree → submitting |
| consent_stale | title.renew, the AI line, subtitle.renew, the what-changed block as the state notice, the document and the pair | as above |
| submitting_grant | the pair stays unchanged and inert (latched; a11y busy); `consent.submitting` in the status slot after 400 ms; the link stays live (the reader opens over P5, and P5 keeps its state). (v2, RA-102c) No foreground re-check runs while submitting. | back or close → `unknown`. At the bound → re-read status → submit_error or granted_ack |
| submit_error | the InlineNotice `consent.error.submit` in the status slot, with the pair. Agree is the retry. (v2, item 24) Decline → `declining`. | — |
| declining (v2, item 24) | the pair latched; `consent.submitting` after 400 ms. The adapter re-reads status; if a grant was recorded, it records a withdrawal at once. | confirmed → `declined`. Not confirmed → decline_error |
| decline_error (v2) | the InlineNotice `consent.error.decline`, with the pair (Decline retries) | close or back → `unknown` (P5-F) |
| granted_ack | the pair crossfades to the ack line (check glyph, `ui.body`, `text.primary`, `consent.ack.<intent>`) at the same block height, held for the confirmation hold. (v2, RA-102d) `proceed` is delivered only while the app is active; a hold that ends in the background delivers at the next active. | `proceed` |
| needs_update | `needsUpdate.clientOld.*` or `.serverOld.*` by direction; no document and no Retry; the bottom block holds "Close". (v2, RA-101) It applies only when no current grant exists: a current server grant is `ready` whatever the client's version. `currentVersion` must be a positive safe integer, otherwise check_error. A bare 409 is submit_error after a re-read. | `needsUpdate` |
| capture_unavailable (every build before M4) | title.first, the AI line, the subtitle by intent, `consent.notice.unavailable`, then the proposed document under the marker; "Close" (secondary) replaces the pair (L9; item 58) | Close or back → `unavailable` |
| ready / declined | nothing renders (X-1 C: no open-and-close) | `proceed` / `declined` |
| withdrawn elsewhere while open | re-read on foreground (QA-020), except while submitting; the surface crossfades to the new state | — |
| reader open (v2) | the LegalReader over P5; back and Close return to a pixel-equal P5 with focus on the link | — |
| account switch | P1 removes the modal (QA-019); a late settle or a late 201 is dropped by epoch | `unknown` |
| batch (lab) | every R string is a ReservedSlot at budget; scenes switch capture approval on and off | — |

**Never:** a re-prompt (REG-041; P5 never opens itself, and an `auto` request after a decline in the session settles `declined` without presenting, RA-95), a default choice, a tint, a haptic, the field, a scroll gate, or bundling with sign-in or the terms (REG-035).

## 5. Motion

| Moment | Full and low tier | Reduced motion |
|---|---|---|
| Open and close | P1's modal fade (`motion.respond`) | `motion.fadeReduced` 150 ms |
| A state change in place | crossfade over `motion.respond` | 150 ms |
| Status slot in and out | height reflow + opacity over `motion.respond` | instant reflow + 150 ms fade |
| ScrollCue | opacity over `motion.respond` | instant |

## 6. Haptics
None. v1's commit haptic on Agree (`mobile/KokonadaHealth/src/experience/profile/ConsentSheet.tsx:143`) is not carried over.

## 7. RTL
- The close is on the left, text is right-aligned and the list markers sit on the right.
- The stacked pair is unchanged. Side by side, Decline is on the right (the start).
- Provider names are bidi-isolated (CMP-130). Version digits are LTR-isolated.

## 8. Accessibility
- **Order:** Close → title (header) → AI line (never a live region) → subtitle → state notice → preview marker → section headings (headers) and text → the category list (a list of n items) → version → privacy link (link; hint `legal.reader.hint`) → status slot → Decline → Agree.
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

**R keys** (EN PROPOSALS; the regulatory-researcher drafts EN and HE; ReservedSlots in the batch; approved at M4 under (c)):

| Key | Intent | PROPOSAL | Role | Budget · @2.0 |
|---|---|---|---|---|
| consent.title.first | the single yes/no question | Let Kokonada use your health data? | display | 40 · 4/4 |
| consent.title.renew | renew after a version switch | Agree again to keep using health data? | display | 44 · 4/5 |
| legal.aiDisclosure.short (shared held slot, P10/P11; items 38, 77) | one sentence true for everyone: the AI chooses music from the points marked, also infers the state when health data is allowed, and can be wrong | (held; not redrafted here) | legal | 140 / 150 · as P10 |
| consent.subtitle.connectHealth / .pairStrap / .linkGarmin / .enableEstimate | why now, per intent | You chose to set up Health Connect. Kokonada needs your permission first. | body | 100 · 6/6 |
| consent.subtitle.renew | what happened, with no blame | The terms for health data changed, so Kokonada stopped using your readings until you choose again. | body | 120 · 7/8 |
| consent.version (ICU) | the version, as data | Version {version} | legal | 24 · 2/2 |
| consent.decline / .agree | equal and plain | Don't agree / Agree | cta | 12 · 1/1 each |
| consent.error.submit | true whether or not the grant was recorded | Kokonada couldn't confirm your choice. Check your connection, then choose again. | notice | 110 · 8/9 |
| consent.error.decline (v2, item 24) | true whether or not a grant stands; no blame | Kokonada couldn't confirm that you didn't agree. Try again when you're connected. | notice | 110 · 8/9 |
| consent.ack.connectHealth / .pairStrap / .linkGarmin / .enableEstimate / .renew | saved, and what happens next; "Saved" only after the acknowledgement | Saved. Next, Health Connect asks what to share. | body | 80 · 5/5 |
| consent.needsUpdate.clientOld.title / .body | the app is older than the terms | Update Kokonada to continue / This version of Kokonada can't record a choice on the current terms. Update Kokonada, then try again. | display / body | 36 · 4/4; 140 · 8/9 |
| consent.needsUpdate.serverOld.title / .body | the server is older; no update advice | Not available right now / Kokonada can't record a choice right now. Try again later. | display / body | 36 · 4/4; 100 · 6/6 |
| the document sections and the what-changed block (C-P5-4, held) | must cover the regulatory brief's P5-M1: the controller ("Kokonada, operated by ⟦controller⟧", item 28) and privacy@kokonada.com (item 22); each purpose (reading, baseline, the estimate from taps and readings, choosing music, showing readings back); voluntary, and that mood only stays whole; recipients and transfers; access and correction; withdrawal any time on P9, in one button and one confirm; what withdrawal erases (learned taste included) and what stays, true of the code at the cutover head | — | title 500 / body | 7 sections or fewer; heading 40 · 3/3; body 320 · 18/19; what-changed 240 · 14/15; the whole text ≤ 2,000 EN characters |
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

**Bound:** `PRIVACY_POLICY_LABEL` with its Hebrew twin. `PRIVACY_POLICY_HOSTED` no longer gates the v2 link (§0.8).

## 10. Components
- ConsentChoicePair and ConsentDocument (Section, ScrollCue, PreviewMarker; the reader's block grammar) from F.
- Link, ReservedSlot (heldCopy) and the LegalReader through `openLegalDoc`.
- InlineNotice and ProgressText from E.
- TopBar (modal), IconButton and Button (secondary).
- Heading, Text, Icon, ScreenFrame and Announcer.
- No AiDisclosure import and no page component.
- Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P5/` (X1-B).

## 11. Evidence
- **G8-5:**
  - ConsentChoicePair, stacked and side by side × both faces × 1.0, 1.3, 1.5 and 2.0 × LTR and RTL × pressed and latched, with QA-138's measurements and one label forced to wrap (equal heights);
  - ConsentDocument with the marker and the ScrollCue on and off.
- **G8d:** consent_required in `-D1` and `-L1`; capture_unavailable `-D1`; submit_error `-D2`; `-W600`. I judge the hierarchy (question, AI line, document, pair), the rhythm, the pair's equality and the bottom block's weight.
- **G11e (lab, `consent: fake`):**
  - P5-01 consent_required ★⊕
  - P5-02 consent_stale ★
  - P5-03 checking Base
  - P5-03b check_error ★
  - P5-04 submitting ★
  - P5-05 submit_error ★
  - P5-05b declining → declined, and decline_error ★ (v2)
  - P5-06 granted_ack per intent, with the announcement log
  - P5-07 needs_update in both directions ★
  - P5-08 capture_unavailable ★ (the state every pre-M4 build shows)
  - P5-09 the document scrolled at 2.0 `@30`, `@34` and `@36` (3-button, gesture, edge-to-edge): the pair is never under navigation (MB-038)
  - P5-10 the reader opened from P5 and closed: pixel-equal, focus on the link
  - P5-11 `-N320`
  - P5-12 `-W600` and `-LS`, with a display cutout
  - P5-13 at the cutover: the inForce document in EN and HE at 2.0, filed with the version, language and text hash (EDPB 05/2020 ¶108)
  - P5-14 bounds dumps at 1.3 and 1.5
  - Filmstrips, `-D1` and `-LM`: open; decline; agree → ack.
- **X-3 (`backend: local`, test accounts; DEC-192 ruling 10, DEC-194 item 57):**
  - a real Agree;
  - a 409 from moving the local version;
  - a withdrawal through the API while P5 is open, then a foreground;
  - airplane mode during submitting, then Decline (item 24's revoke);
  - `am kill` during the ack hold.
- **G11P:** only `ready` on the owner's existing grant, inside item 5. Any consent prompt stops item 5 as NOT VERIFIED, until the cutover merges (DEC-192 ruling 16; DEC-194 item 61). No grant is made in production before M4 (ruling 8).

## 12. HALTs
From the batch record `docs/design-v2/pages/B3/gates.json` (compliance G1): CMP-066, CMP-067, CMP-081, and H-B3-1, which is closed by X1-B.
