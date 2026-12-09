ONE JOB P5: Ask plainly whether Kokonada may use health data, with "no" exactly as easy as "yes", and count nothing as a yes except an Agree the server records against the exact text on screen.
ONE JOB P6: Let a person choose how Kokonada begins, with mood only or with a heart-rate source they pick. Each choice is equal and reversible, and the phone never asks for a permission before Kokonada has said why.
ONE JOB P8: Show a person their past moments as they began them (when, and whether from their own points or from heart rate), and let them begin again from one, without ever naming a guess as a fact.
ONE JOB P9: Put a person's control over their data first: health data on or off, a copy of their data, the age-check consent and the account itself. Each is as easy to undo as it was to give, and each says plainly what goes and what stays.
ONE JOB P14: Say, in one quiet place, what Kokonada is and is not, which version this is, who runs it, whose work it is built on, and how to reach a person.

=== BEGIN P5 spec ===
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
=== END P5 spec ===

=== BEGIN P6 spec ===
# P6 · Connect services (spec.md v2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Let a person choose how Kokonada begins, with mood only or with a heart-rate source they pick. Each choice is equal and reversible, and the phone never asks for a permission before Kokonada has said why.

Common rules: B1 charter §0, and B3's `docs/design-v2/pages/B3/P5/spec.md` §0 (captures, ListRow, Dialog, InlineNotice, bounds, chrome, budgets). "(v2)" marks a change since the 2026-11-24 draft.

## 1. Forks
- X-1 C. P6-A: one page, two modes. P6-C A. P6-D C. P6-E A.
- **P6-B:** B, the companion chooser, with the disclosure Dialog before it. Compliance requires B for any build beyond the owner.
- **P6-F:** the YouTube row stays, status only.
- **B3D-10:** Garmin is not offered in `connect` mode (DEC-047; compliance requires it). `integrations` shows it under "More readings".
- **(v2) P6-G, the lane rule (RA-110, architect).** Recommendation A: live heart rate comes only from a strap the person chose, and a Health Connect grant no longer starts the live feed; Health Connect gives readings, baseline and sleep. B is the alternative: Health Connect's live use is disclosed in its row. The strap and HC copy below is drafted for A.
- **(v2) Garmin consent first** (DEC-194 item 51). The Garmin tile is a lab placeholder until Garmin answers in writing (item 60).

## 2. Connect mode (boot route `connect`, 360 dp)
Ground only, no chrome. P1's cause-neutral down banner can show here (P1 §1). P6 draws no connectivity copy of its own (DEC-195 P1-N A).

| Zone | Content |
|---|---|
| Top row | empty, 56. System back exits the app and resolves nothing. |
| Content | 32 · `connect.title` (`ui.display`, start, header) · 16 · `connect.lead` (`ui.body`, `text.secondary`) · 32 · **Mood only** row · 24 · `connect.section.withHeartRate` (`ui.label`, `text.secondary`, header) · 8 · **Health Connect** row · **Heart-rate strap** row · 32 · Privacy policy (reader) · 16 + the inset |

**Rows:**
- Two-line ListRows, min 72. Each whole row is one button. Mood only and each source row are geometrically identical, and none is preselected (QA-144; REG-068).
- Leading: `nav.session` for Mood only; the HC MarkChip for Health Connect; `strap` for the strap.
- The supporting line is the R description.
- Trailing word: "Start", "Set up" (CMP-073) or "Pair".
- After a flow, the supporting line shows the outcome with a StatusMark.

**Flow:**
- Mood only → `CONNECT_RESOLVED` (moodOnly) → P1's fade to main. That is 1 tap.
- A source that ends connected shows "Connected" for the hold (P5 §0.7), then resolves. A hold whose epoch moved resolves nothing (RA-94).
- (v2, RA-111) What resolves after a partial grant, a sync failure, or a strap lost before its first reading: the page stays, the row shows that outcome with its way forward, and every choice stays available. Only Mood only, or a source that ends connected, resolves the gate.

## 3. Integrations mode (`P6.integrations`, pushed from P9; TopBar: back + `connect.integrations.title`)

| Zone | Content |
|---|---|
| Page notice | 16 · one InlineNotice at a time (P5 §0.6): a confirmed link outcome, or a load error. Dismissible. |
| Heart rate | section label · **Health Connect block:** the row (status + action); when connected, the Toggle row `connect.hc.read.label` with `.desc` under the label (CMP-072); when any permission is granted, the link row "Manage access" (link-out glyph; `ACTION_MANAGE_HEALTH_PERMISSIONS` with EXTRA_PACKAGE_NAME) · 16 · **Strap block:** the row (status; the device name as data, sanitised: control and bidi characters stripped, capped at 32, then isolated; RA-111) + action |
| More readings | 24 · label · **Garmin Connect block:** the tile slot (a lab placeholder until item 60's written answer; CMP-060), status + action, and `connect.garmin.desc` always visible (DEC-047) |
| Music | 24 · label · **Spotify** (text only; dormant in version 1, item 34): linked → "Connected" + Disconnect; otherwise `connect.spotify.unavailable` · **YouTube:** circle-dash + "Not yet available" + `connect.youtube.unavailable`, no action (DEC-043, DEC-122; never "YouTube Music", CMP-038) |
| End | 32 · Privacy policy (reader) · 24 + the inset; P1's strip below |

- Rows in this mode are not buttons; their text Buttons are, each 48.
- (v2, P1-N A) While P1 reports Kokonada unreachable, network actions are hidden and the row says `connect.needsReach`. Server rows show "Status unavailable", never empty (QA-003), and the local HC status still shows.
- (v2, RA-111) A backend without C-P6-1's `lanes` shows "Status unavailable", never "Not linked".

**MarkChip:**
- 40 dp, `radius.s`. Dark face: the official HC logo on the white chip, never on navy or on the field (CMP-074). Light face: the logo on the light ground, with a transparent chip.
- Marks are hidden from TalkBack and come only from the asset manifest.
- Spotify and YouTube show names only.

**≥ 600 dp:** the 560 column, single column.

## 4. The order of asks (binding; QA-099, CMP-079)
1. **Health Connect.**
   - Tap → P5 (fresh pre-check).
   - (v2, compliance) If P5 short-circuits on `ready`, the disclosure Dialog `connect.hc.disclosure.*` comes first (Continue in ink, Not now in text).
   - Then, after the modal is gone, `requestHealthPermissions()`. On a partial grant, only the missing types are requested.
2. **Strap.**
   - Tap → P5 → the CMP-078 Dialog `connect.strap.disclosure.*`, never auto-dismissed; back or scrim = Not now.
   - → the companion chooser (CDM, a 0x180D filter, `setSingleDevice(false)`) → BLUETOOTH_CONNECT on API 31+ only, right after the disclosure.
   - → connect by address, with no scan (RA-104) → receiving.
3. **Garmin.**
   - Tap → P5 (item 51) → `ct` → the system browser (never a WebView).
   - The row reads `waitingGarmin` until a re-pull. The action is single-flight: one `ct`, one browser (RA-111).
4. **Notifications:** never.

`proceed` is acted on exactly once. `unknown` never leads to an OS ask (RA-95, QA-182).

## 5. States (QA-143: every outcome has a designed state and a wired way forward)

**Health Connect**

| State | Row shows · action |
|---|---|
| install required | `hc.notInstalled` · "Get Health Connect" |
| update required (apart from install; compliance row 27) | `hc.needsUpdate` · "Update Health Connect" |
| available, not granted | "Not connected" · "Set up" |
| P5 settled declined, unknown, unavailable or needsUpdate | unchanged; P5 said why; no re-prompt (REG-041) |
| granted all | check-circle "Connected" · "Last read {time}" (v2, RA-109: a per-uid value only; with none, the line is absent) · read Toggle · Manage access |
| granted partly (the granted set is a strict subset of the requested set; CMP-071) | "Some data shared" · "Choose data to share" |
| (v2, RA-107) empty answer: denied, dismissed or throttled (cannot be told apart) | `hc.notGiven` · "Set up" + "Open Health Connect" (both offered) |
| read failed | `hc.readFailed` · "Try again" (never "no data", QA-003) |
| no data yet | `hc.noData` |
| read switch off (v2, RA-105: no `readRecords` call, the fallback stops) | "Not reading" |
| revoked at the OS (found on foreground) | `hc.revoked` · "Choose data to share" |
| consent stale | `health.stale` · "Review" (P5, renew) |

**Strap**

| State | Row shows · action |
|---|---|
| Bluetooth off | `strap.btOff` · "Open settings" |
| (v2, compliance) Location services off, where the chooser needs it | `strap.locationOff` · "Open settings" |
| no Bluetooth / not supported | `strap.btUnsupported` · no action |
| disclosure | the Dialog |
| chooser cancelled | unchanged |
| nothing found | `strap.noneFound` · "Try again" |
| permission denied | `strap.permissionDenied` · "Try again", or "Open settings" when permanently denied |
| connecting | ProgressText |
| receiving (v2, RA-108: the last accepted push is within DEC-087's limit) | "Connected" · device name · "Last signal {time}" · Disconnect |
| lost, or pushes refused (v2, RA-108) | `strap.lost` · "Try again" |
| consent not current (403 consent_*) | `health.off` · "Turn on" (P5) |
| disconnect | the Dialog `disconnect.strap.*` → `DELETE /watch/token` + CDM `disassociate()` |

**Garmin**

| State | Row shows · action |
|---|---|
| unconfigured | circle-dash · `garmin.unconfigured` · no action |
| not linked | "Not linked" · "Connect" |
| browser open | `waitingGarmin` |
| (v2, RA-106) returned, and the re-pull confirms linked, for an attempt this uid started in this session | "Linked" + the page notice `garmin.linkedNotice` |
| a link with no attempt, or after a uid change | a re-pull only; no notice |
| returned with an error | the page notice `garmin.error` |
| linked, consent not current | `garmin.consentOff` · "Turn on" |
| disconnect | the Dialog `disconnect.garmin.*`, which says what is erased |

**Spotify, YouTube, page and links**

| Area | States |
|---|---|
| Spotify | linked → Disconnect → the Dialog `disconnect.spotify.*` (reconnecting isn't available) → the unavailable line. Disconnect failed → re-read and follow it, with the notice `spotify.disconnectFailed`. |
| YouTube | status only |
| Page | first read: ProgressText per server row after 400 ms; at the bound → `connect.status.error` + Try again; unreachable: as §3 |
| Links (P1-F) | `biometric=garmin` → a re-pull (RA-106); `error=garmin_unconfigured` → the unconfigured line; other `garmin_*` → `garmin.error`; anything else allowed through → B1's `shell.link.notConnected`; a raw code never shows (CMP-133) |
| Account switch | P1 drops pending deliveries (QA-019); attempts, holds and per-uid keys are dropped by epoch (RA-94) |

## 6. Motion, haptics and RTL
- **Motion:**
  - row outcomes crossfade over `motion.respond` (150 ms reduced);
  - page notices reflow and fade;
  - Dialogs fade, with no scale (P5 §0.4);
  - the Toggle's thumb moves over `motion.press` (none reduced);
  - connect → main uses P1's route fade.
- **Haptics:** none.
- **RTL:**
  - rows mirror; marks, the tile and the strap glyph never mirror;
  - provider and device names are bidi-isolated (CMP-130), and times are LTR-isolated;
  - the Toggle mirrors (on = the thumb at the start).

## 7. Accessibility
- **Connect order:** title → lead → Mood only (button: name, description, "Start") → header → Health Connect → strap → privacy link (hint `legal.reader.hint`).
- **Integrations order:** back → title → notice → per block: header, the row text (name and status as one node), its buttons, the switch (label, state, description as hint), Manage access (link) → … → privacy link.
- **Focus:** after an OS sheet, the chooser, the browser or P5, focus goes to the row's outcome line, with one polite announcement. Dialogs focus their title.
- A status is always a glyph plus a word (QA-022).
- **Targets:** rows 72; text buttons ≥ 48 × 48; the switch row ≥ 56; links ≥ 48.

## 8. Copy
**N keys** (never translated: Health Connect, Garmin Connect, Spotify, YouTube; never "Connect to Health Connect").

| Key | EN | HE | Budget · @2.0 |
|---|---|---|---|
| connect.title | Choose how to begin | לבחור איך להתחיל | 28 · 3/3 |
| connect.integrations.title | Connections | חיבורים | 20 · 2/2 |
| connect.section.withHeartRate / .heartRate / .moreReadings / .music | With heart rate / Heart rate / More readings / Music | עם דופק / דופק / מדידות נוספות / מוזיקה | 24 · 2/2 |
| connect.moodOnly.name | Mood only | מצב רוח בלבד | 20 · 2/2 |
| connect.name.strap | Heart-rate strap | רצועת דופק | 24 · 2/2 |
| connect.action.start / .setUp / .pair / .connect / .disconnect / .review / .turnOn / .retry | Start / Set up / Pair / Connect / Disconnect / Review / Turn on / Try again | להתחיל / להגדיר / להתאים / לחבר / לנתק / לעיון / להפעיל / לנסות שוב | 12 · 1/1 |
| connect.action.chooseData / .getHealthConnect / .updateHealthConnect / .openHealthConnect / .openSettings | Choose data to share / Get Health Connect / Update Health Connect / Open Health Connect / Open settings | לבחור מידע לשיתוף / להתקין את Health Connect / לעדכן את Health Connect / לפתוח את Health Connect / לפתוח הגדרות | 24 · 2/2, below the text |
| connect.manageAccess | Manage access | ניהול גישה | 24 · 1/2 |
| connect.hc.read.label | Read from Health Connect | קריאה מ־Health Connect | 32 · 2/3 |
| connect.status.connected / .notConnected / .linked / .notLinked | Connected / Not connected / Linked / Not linked | חיבור פעיל / אין חיבור / קישור פעיל / אין קישור | 16 · 1/1 |
| connect.status.partial / .notYetAvailable / .unavailable / .notReading | Some data shared / Not yet available / Status unavailable / Not reading | חלק מהמידע משותף / עדיין לא זמין / הסטטוס לא זמין / אין קריאה | 24 · 2/2 |
| connect.status.connecting / .waitingGarmin | Connecting… / Waiting for Garmin Connect… | מתחברים… / ממתינים ל־Garmin Connect… | 36 · 3/3 |
| connect.status.lastRead / .lastSignal (ICU; own rules, P5 §0.8) | Last read {time} / Last signal {time} | קריאה אחרונה: {time} / אות אחרון: {time} | 28 · 2/2 |
| connect.hc.notInstalled / .needsUpdate | Health Connect isn't installed. / Health Connect needs an update. | Health Connect לא מותקן. / Health Connect צריך עדכון. | 48 · 3/3 |
| connect.hc.notGiven (v2, RA-107; N·G5) | Health Connect didn't share anything. You can try again, or choose what to share in Health Connect. | Health Connect לא שיתף מידע. אפשר לנסות שוב, או לבחור מה לשתף ב־Health Connect. | 110 · 8/8 |
| connect.hc.readFailed / .noData / .revoked | Couldn't read just now. / No readings yet. / Access was turned off in Health Connect. | הקריאה לא הצליחה כרגע. / עדיין אין מדידות. / הגישה כובתה ב־Health Connect. | 60 · 4/4 |
| connect.strap.btOff / .btUnsupported / .locationOff (v2) | Bluetooth is off. / This phone can't pair a strap. / Location is off. Android needs it to find the strap. | Bluetooth כבוי. / הטלפון הזה לא יכול להתאים רצועה. / המיקום כבוי. Android צריך אותו כדי למצוא את הרצועה. | 70 · 5/5 |
| connect.strap.noneFound | No strap was found nearby. Make sure it's on and close by, then try again. | לא נמצאה רצועה בקרבת מקום. כדאי לוודא שהיא פועלת וקרובה, ולנסות שוב. | 100 · 6/7 |
| connect.strap.permissionDenied (N·G5: names the permission as the OS names it on that API level) | Kokonada needs the Nearby devices permission to read the strap. | Kokonada צריכה את ההרשאה 'מכשירים בקרבת מקום' כדי לקרוא את הרצועה. | 90 · 6/6 |
| connect.strap.lost | Not receiving. The strap may be off or out of range. | אין קליטה. ייתכן שהרצועה כבויה או רחוקה מדי. | 70 · 5/5 |
| connect.garmin.error (v2, compliance wording) | Kokonada couldn't finish linking Garmin Connect. Try again. | Kokonada לא הצליחה להשלים את הקישור ל־Garmin Connect. אפשר לנסות שוב. | 80 · 6/6 |
| connect.garmin.linkedNotice | Garmin Connect is linked. | הקישור ל־Garmin Connect פעיל. | 40 · 3/3 |
| connect.spotify.disconnectFailed | Spotify is still connected. Try again. | החיבור ל־Spotify עדיין פעיל. אפשר לנסות שוב. | 60 · 5/5 |
| connect.needsReach (v2, P1-N A; replaces `connect.offline` and `.needsConnection`) | Available when Kokonada can be reached. | יהיה זמין כשתהיה גישה ל־Kokonada. | 48 · 3/3 |
| connect.status.error | Connections didn't load. | החיבורים לא נטענו. | 40 · 3/3 |
| connect.announce.connected (ICU) | {name} is connected. | החיבור ל־{name} פעיל. | 40 · 3/3 |
| common.cancel / .notNow / .continue | Cancel / Not now / Continue | ביטול / לא עכשיו / המשך | 12 · 1/1 |

**R keys** (EN PROPOSALS, drafted against P6-G A and the code at the cutover head).

| Key | Intent | PROPOSAL | Role | Budget · @2.0 |
|---|---|---|---|---|
| connect.lead | REG-036: mood only is a real equal; reversible; scoped to health data (regulatory §0.6) | With mood only, Kokonada uses no health data. A heart-rate source is optional: add or remove one any time in your profile. | body | 160 · 9/10 |
| connect.moodOnly.desc | what mood only does without health data; true at M4 | No health data. Music follows the points you place. | row legal | 60 · 4/4 |
| connect.hc.desc | all five types and history; the origin named (P6-M3) | Heart rate, resting heart rate, heart-rate variability and sleep from Health Connect on this phone, including about 6 months back. | row legal | 130 · 8/9 |
| connect.strap.desc | live use and storage | Live heart rate from the strap you choose, used while you listen and kept as readings. | row legal | 100 · 6/7 |
| connect.garmin.desc | DEC-047 truth; "shown on Body" only if P7 shows Garmin rows; no history promise | Readings shown on Body. They don't choose music. | row legal | 80 · 5/5 |
| connect.hc.read.desc | CMP-072: what Off does, true in code (RA-105) | When this is off, Kokonada stops reading from Health Connect. Your permissions stay until you change them there. | row legal | 140 · 9/9 |
| connect.hc.disclosure.title / .body (v2) | CMP-078 on P5's short-circuit: the data, the use, the sheet that follows | Before Health Connect asks / Kokonada reads only the types you allow, to shape your music and show your readings back. Health Connect then asks what to share. | dialog | 36 · 3/4; 200 · 14/15 |
| connect.strap.disclosure.title / .body | CMP-078: the data, its use and storage, whether streaming continues in the background, and the OS ask that follows on that API level (P6-M5) | Before you pair a strap / Kokonada reads live heart rate only from the strap you choose, while a session plays, and keeps the readings. Android then asks to let Kokonada connect to nearby devices. | dialog | 36 · 3/4; 260 · 18/19 |
| connect.disconnect.strap.title / .body | true of the code: unpairing erases nothing; the 90-day keep (regulatory §0.8) | Disconnect the strap? / Kokonada stops reading this strap and forgets it on this phone. Readings already saved are kept for up to 90 days, or until you withdraw consent or delete your account. | dialog | 36; 220 · 15/16 |
| connect.disconnect.garmin.title / .body | what is erased, true while BE-031 is open | Disconnect Garmin Connect? / This erases the Garmin readings Kokonada holds. You can link again later. | dialog | 40; 200 · 14/15 (the regulatory-researcher confirms against BE-031 at M4) |
| connect.disconnect.spotify.title / .body | reconnecting isn't available | Disconnect Spotify? / Kokonada stops playing music through Spotify and deletes the Spotify data it holds. Connecting Spotify again isn't available in Kokonada right now. | dialog | 36; 220 · 15/16 |
| connect.spotify.unavailable / connect.youtube.unavailable | carried once from `mobile/KokonadaHealth/src/experience/connect/providers.ts:33,42` | Connecting Spotify isn't available in Kokonada right now. / Connecting YouTube isn't available in Kokonada yet. | row legal | 70 · 5/5 |
| connect.garmin.unconfigured / .consentOff | no provider blame (CMP-133) | Linking Garmin Connect isn't available in Kokonada right now. / Linked. Readings don't arrive while health data is off. | row legal | 70 · 5/5 |
| connect.health.off / .stale | the consent state | Health data is off. Turn it on to use this source. / Health data needs your OK again. | row legal | 70 · 5/5 |

**Removed (v2):** `connect.hc.denied` and `.blocked`, both replaced by `connect.hc.notGiven` (RA-107); `connect.offline` and `.needsConnection` (P1-N A); `connect.status.permissionNeeded` and `.notReceiving` (unused).

## 9. Components
- ListRow, Toggle, Button (ink, text) and IconButton (D).
- Dialog/Confirm (B).
- StatusMark, InlineNotice and ProgressText (E).
- TopBar, pushed (A).
- Heading, Text, Link and Icon (C).
- ReservedSlot (F) and AttributionSlot + MarkChip (G).
- ScreenFrame and Announcer. The LegalReader through `openLegalDoc`.
- No page component. Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P6/`.

## 10. Evidence
- **G8:**
  - G8-3: ListRow (leading slot; two lines; the action moving below at 1.29 → 1.3), Toggle (on, off, pressed, RTL, reduced), and Dialog at 2.0 with a 260-character body on `-N320` and `-LS`: actions pinned, body scrolling, the tap-through guard.
  - G8-4: StatusMark.
  - G8-6: MarkChip on both faces; the Garmin placeholder.
- **G8d:** connect firstRun in `-D1`, `-L1` and `-D2`; integrations allLinked in Base; the strap Dialog `-D1`; integrations unreachable `-D1`.
- **G11e (lab):**
  - P6-01 connect.firstRun ★⊕, with QA-144's geometry and a step log
  - P6-02 integrations.allOff ★
  - P6-03 all linked ★
  - P6-04 hc.notInstalled and hc.needsUpdate
  - P6-05 hc → P5 handoff ★, plus the short-circuit disclosure
  - P6-06 hc.partial (only the missing types requested)
  - P6-07 hc.notGiven, with both actions
  - P6-09 hc.readFailed ★, plus revoked, noData and read off
  - P6-10 strap.disclosure ★ at 2.0, on `-N320` and `-LS`, with CMP-078's logs: back → 0 chooser calls; Continue → exactly 1
  - P6-11 strap.noneFound
  - P6-12 strap cancelled, btOff, locationOff, permissionDenied
  - P6-13 receiving and lost, including refused pushes
  - P6-14 strap.consentOff
  - P6-15 garmin.unconfigured
  - P6-16 garmin.error
  - P6-17 garmin linked (placeholder tile), waiting, consentOff
  - P6-18 garmin.disconnectConfirm ★
  - P6-18b strap.disconnectConfirm
  - P6-19 spotify.disconnectConfirm ★
  - P6-20 spotify.disconnectFailed
  - P6-21 youtube.statusOnly, with a TalkBack dump (CMP-038)
  - P6-22 integrations unreachable ★, plus connect with P1's banner
  - P6-23 link notices: a confirmed attempt → 1 notice; a spoofed link → 0
  - P6-24 `-N320`
  - P6-25 `-W600`
  - P6-26 the connected hold before main
  - The P6-08 ID is retired.
- **X-3 (`backend: local`):**
  - the HC sheet on API 34 and 36 (grant, two denials into the throttle, dismiss, partial);
  - a revocation in Settings;
  - `error=garmin_unconfigured`;
  - the spoofed `adb` link;
  - unreachable;
  - Spotify disconnect on a throwaway account with a seeded link.
- **G11P:**
  - two straps: only the chosen one streams and no LE scan starts;
  - out of range → lost within DEC-087's limit;
  - an HC read with the switch off (HC's access record shows no read after the switch);
  - the Garmin round trip if keys exist;
  - revocation found on foreground.
  - No disconnect on the owner's account, except the owner's own Spotify disconnect in production as the very last step after all tests (DEC-194 item 59; CMP-023).

## 11. HALTs
From `docs/design-v2/pages/B3/gates.json`: CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139, H-B3-1.
=== END P6 spec ===

=== BEGIN P8 spec ===
# P8 · Archive (spec.md v2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Show a person their past moments as they began them (when, and whether from their own points or from heart rate), and let them begin again from one, without ever naming a guess as a fact.

Common rules: B1 charter §0 and `docs/design-v2/pages/B3/P5/spec.md` §0. "(v2)" marks a change since the 2026-11-24 draft.

## 1. Forks
- **P8-A:** B. Begin again seeds only real points (B3D-01), and goes through P2, where the AI line and the estimate gate apply.
- **P8-B:** B (required by compliance).
- **P8-C:** not shown.
- **P8-D:** B, recommended, with no objection from regulatory. A row shows the person's own points (MomentMark), the time and the source, with no state word. P8 then carries no T11 string.
- **(v2) Erased heart rows keep "From heart rate"** (DEC-194 item 56): a fact about how the moment began, with no value. P8-O1 is closed.

## 2. Layout at 360 dp (P1's main frame: root TopBar with the avatar, the notice slot, the strip and the NavBar)
- **List:** 24 · `archive.heading` (`ui.display`, start, header) · 8 · `archive.hint` (`ui.body`, `text.secondary`; only while some row can begin again) · (v2, RA-113) the refresh line when present · 24 · day label (`ui.label`, `text.secondary`, header) · 8 · SessionRows · 24 · the next day label … · footer · 32.
- **P1's notice slot** is P1's arbiter's. Because P8 is a tab root, the policy notice can show there (P1 §3.1). P8 puts nothing of its own in it.

**SessionRow (new, F10 H; its G8 is at P8):**
- min 72, 12 vertical padding.
- Leading: MomentMark (40), then 16.
- Line 1: the time (`time.clock`; `ui.body`, `text.primary`, tabular, LTR-isolated).
- Line 2: the source, `archive.source.points` or `.heartRate` (`ui.legal` metrics, `text.secondary`).
- Trailing: a chevron (`icon.s`, `text.secondary`, mirrored), only when the row can begin again.
- Such a row is one single-flight button (RA-115). Any other row is plain text. No dividers.

**MomentMark (new):**
- A 40 dp lens: `plate.ring` fill with a flat 1.5 dp rim in `plate.rim.base`.
- 1–3 beads, 8 dp, filled with the hero group's own placement colour (DSN-017; imported, never reimplemented), with a 1.5 dp ring in `bead.setting`.
- Positions use wheelGeometry with R = 20 − 4 (DSN-025).
- Always LTR. No halo, depth, motion or field. With no real points, the lens is drawn alone, as decoration.

**Day labels:** "Today", "Yesterday", the weekday within 7 days, then the date, with the year when it is not this year. These use the COPY BASE's own rules (P5 §0.8; RA-97).

**Other content states:**
- **Empty:** heading · 32 · `archive.empty.title` (`voice.m`, Bellefair 24/32, start) · 8 · `.body` (`ui.body`, `text.secondary`) · 24 · Button secondary `.action` → the Session tab (QA-002).
- **First-load error (no rows):** heading · 32 · ErrorState inline: notice glyph (`icon.m`, `text.secondary`), 12, `archive.error.title` (`ui.body`, `text.primary`), 16, Button secondary "Try again". It is never shown as empty (QA-003).
- **(v2, RA-113) Refresh failed with rows:** the rows stay. Under the hint: `archive.refresh.error` (`ui.legal`, `text.secondary`) + a text Button "Try again" (48). There is no ErrorState. While P1's down banner is up, this line is suppressed and the banner speaks.
- **Loading:** nothing for 400 ms, then a static Skeleton: a `surface1` day bar (64 × 12, `radius.xs`) and 3 rows (a 40 `surface1` disc; bars 96 × 14 and 144 × 12). No shimmer (R5). At the bound: the first-load error.
- **Footer:** ProgressText `archive.more.loading` after 400 ms; on a load-more error, `archive.more.error` + a text "Try again", with the list intact; at the end, nothing.

**≥ 600 dp:** the 560 column; the nav and avatar align to it (B1).

## 3. States

| Area | States |
|---|---|
| List | first load (skeleton); populated; empty; first-load error; refresh failed with rows (v2); loading more; load-more error; end |
| Refresh on focus (QA-150; v2, RA-112) | page 1 is re-read under an epoch that cancels older loads; rows are deduped by id; if the new page shares no id with the head, the list is replaced; unchanged rows keep their objects; a new top row fades in only when the list is at the top, otherwise the visible position holds |
| Rows | from your points (1, 2 or 3, valid only: finite, in [−1, 1], 1–3 points; RA-114); from heart rate (empty lens, not actionable), erased or not (item 56); the placeholder {0,0} or a no-tap run = no points; a bad time → no time line; a future time → now |
| Elsewhere | unreachable = first-load error with no rows, or the refresh line with rows (no device cache; QA-097, CMP-022); a withdrawal shows on refocus; an account switch discards the list (QA-019, RA-94) |
| Rendering | virtualised; one row change re-renders 2 rows or fewer (QA-151) |

**Never shown:** a note, an activity, track metadata (CMP: stripped at the port), a state word, a tint drawn from a state, or a source shown by colour alone.

Every state is designed in both faces, at 2.0, in RTL, under reduced motion and battery saver, at 320 and on large screens.

## 4. Motion, haptics and RTL
- **Motion:**
  - skeleton → list crossfades over `motion.respond` (150 ms reduced);
  - a new top row fades in (instant + 150 ms reduced);
  - begin again is an instant tab switch. P2 places the seeded beads with no animation and no haptic, because a seed is not a tap. P2 holds or refuses a seed while generating (RA-115).
- **Haptics:** none.
- **RTL:** rows mirror; the MomentMark never mirrors (bead coordinates equal the LTR capture); times are LTR-isolated.

## 5. Accessibility
- **Order:** heading → hint → refresh line → day header → rows.
- **A row that can begin again** is a button, with label `archive.row.a11y` (for example, "14:32, from your points. Two points near ⟦region⟧ and ⟦region⟧") and hint `archive.row.begin.hint`.
- **Any other row** is text: "14:32, from heart rate. No points to begin from."
- Region words are P2's shared plate region keys (R); in the batch they are pseudo-text.
- Day labels are headers. Load-more and refresh announcements are polite, once each.
- **Targets:** 72 × the column.

## 6. Copy
**N keys** (`archive.source.*`, `archive.hint` and `.row.begin.hint` are N·G5).

| Key | EN | HE | Budget · @2.0 |
|---|---|---|---|
| archive.heading | Archive | ארכיון | 16 · 2/2 |
| archive.hint | Tap a moment to begin again from the points you placed. | אפשר לגעת ברגע כדי להתחיל מחדש מהנקודות ששמת. | 72 · 4/5 |
| archive.empty.title (voice.m; Bellefair cmap guard: no U+05F4) | Your moments will gather here. | הרגעים שלך יתאספו כאן. | 36 · 3/3 |
| archive.empty.body | Every session you begin shows up here, newest first. | כל סשן שמתחילים מופיע כאן, מהחדש לישן. | 72 · 4/5 |
| archive.empty.action | Start a session | להתחיל סשן | 20 · 2/2 |
| archive.loading.a11y | Loading the archive… | טוענים את הארכיון… | 32 · — |
| archive.error.title / .retry | The archive didn't load. / Try again | הארכיון לא נטען. / לנסות שוב | 40 · 3/3 |
| archive.refresh.error (v2) | Newer moments didn't load. | רגעים חדשים לא נטענו. | 32 · 2/2 |
| archive.more.loading / .error / .retry | Loading earlier moments… / Earlier moments didn't load. / Try again | טוענים רגעים קודמים… / רגעים קודמים לא נטענו. / לנסות שוב | 40 · 3/3 |
| archive.source.points / .heartRate | From your points / From heart rate | מהנקודות שלך / מהדופק | 20 · 2/2 |
| archive.row.begin.hint | Begins a new session from these points. | התחלת סשן חדש מהנקודות האלה. | 48 · — |
| archive.row.noStart | No points to begin from. | אין נקודות להתחיל מהן. | 32 · — |
| archive.row.points.a11y (own plural rules: en one/other; he one/two/other) | One point / {n} points | נקודה אחת / שתי נקודות / {n} נקודות | — |
| archive.row.a11y (frame) | {time}, {source}. {points} | {time}, {source}. {points} | — |
| time.today / .yesterday | Today / Yesterday | היום / אתמול | 12 · 1/1 |
| time.weekday / .date / .dateYear / .clock | COPY BASE forms (EEEE / d MMMM / d MMMM y / H:mm, device-probed) | the locale's forms | 20 · 1/1 |

**R keys:** only P2's shared plate region words in the a11y label.

## 7. Components
- SessionRow + MomentMark (new, H).
- Skeleton (static), EmptyState, ErrorState (inline) and ProgressText (E).
- Button (secondary, text) (D).
- Heading, VoiceText, Text and Icon (C).
- ScreenFrame and Announcer.
- The SHARED BASE gains Bellefair and the hero group's placement-colour and wheelGeometry modules (B3D-23).
- Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P8/`.

## 8. Evidence
- **G8 (SessionRow, MomentMark):**
  - 0–3 beads across the four anchors and neutral (r < 0.15), in both faces;
  - RTL equality;
  - sampled bead fills equal to the placement-law colours;
  - zero pixels in the check band;
  - 1.0 and 2.0.
- **G8d:** populated (all quadrants, plus a heart row) in Base; empty in Base; the skeleton `-D1`.
- **G11e (lab):**
  - P8-01 populated mixed ★⊕
  - P8-02 skeleton
  - P8-03 empty ★
  - P8-04 first-load error ★
  - P8-04b refresh failed with rows ★ (v2)
  - P8-05 load more and its error
  - P8-06 end
  - P8-07 refresh-on-focus filmstrip, including 25 rows prepended while scrolled to row 40 (the first visible id unchanged, from uiautomator dumps)
  - P8-08 the begin-again handoff to P2 (at the cutover; needs B2)
  - P8-09 `-N320`
  - P8-10 `-W600`
  - P8-11 MomentMark RTL coordinates ★
  - P8-12 bead colour samples against the law
  - P8-13 bounds dumps at 1.3 and 1.5
  - P8-14 TalkBack labels, Hebrew `two` included, on the release Hermes build
  - P8-15 the policy notice in P8's slot, from P1's fake (v2)
- **X-3:** the handoff to P2; a withdrawal through the API, then a refocus (the heart rows keep "From heart rate").
- **G11P:** Perfetto on the 200-row fling with MomentMarks.

## 9. HALTs
From `docs/design-v2/pages/B3/gates.json`: CMP-008, CMP-022, CMP-086, H-B3-1.
=== END P8 spec ===

=== BEGIN P9 spec ===
# P9 · You and Vault (spec.md v2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Put a person's control over their data first: health data on or off, a copy of their data, the age-check consent and the account itself. Each is as easy to undo as it was to give, and each says plainly what goes and what stays.

Common rules: B1 charter §0 and `docs/design-v2/pages/B3/P5/spec.md` §0. "(v2)" marks a change since the 2026-11-24 draft.

## 1. Forks
- P9-D A; P9-E A; P9-F a monogram, never a remote photo; P9-G device-local.
- **(v2) Living background:** ruled by DEC-194 item 54. It also responds to the state estimate, the explainer must say so, and that response works only for those who consented. One disclosure, so B3D-20's two variants are withdrawn and the draft's Q-04 is closed.
- **(v2) Age-consent withdrawal on P9** (DEC-194 items 84 and 106; DEC-196). P9-H, legal and the owner's: how it is offered. Recommendation A: a row in "Your data" opens one confirm Dialog that explains the app can't be used without the age check and runs the account deletion itself. That is 2 taps, like Delete, and uses one deletion machine. Option B: the Dialog only explains, and points to Delete account (3 taps).
- **(v2) P9-I (architect): Log out while a right runs** (RA-93). Recommendation: Log out cancels a running export (its bytes are dropped unread). It waits on a withdrawal or a deletion, showing `you.busy.reason`, up to the bound.
- **(v2) The "other rights" row** (REG-050; Art. 12(2); PPL s.14): a row that opens a mail to the privacy contact. It is R.

## 2. Layout at 360 dp (pushed: TopBar back + `you.title`; P1's strip at the bottom)

| Zone | Content |
|---|---|
| Identity | 24 · Avatar (P1's 36 disc, monogram) · 16 · name (`ui.body`, `text.primary`) / email (`ui.legal`, `text.secondary`, LTR-isolated); min 56. Pending: a blank disc and two static bars after 400 ms. Failed: `you.identity.error` + a text "Try again"; on a refocus that fails, the last good identity for this uid stays (RA-120). |
| Health data | 32 · section label · 8 · StatusMark + `you.health.status.*` (`ui.body`, `text.primary`) · 4 · `you.health.desc.*` (`ui.body`, `text.secondary`) · 16 · one Button secondary, the column's width: "Withdraw consent" (on), "Turn on" (off), "Review" (stale) or "Try again" (unknown) · when any HC permission is granted: 8 · the link row `you.manageAccess` (link-out; the per-app intent; CMP-072) · the section's notice |
| Your data (RightsActionGroup) | 32 · label · 8 · "Download your data" (`download` glyph, R label + R description) · (v2) "Other requests about your data" (`mail` glyph, R label + R description → mailto) · (v2) "Withdraw age-check consent" (`document` glyph, R label + R description) · "Delete account" (`erase` glyph, last; R4) · the group's notice |
| Settings | 32 · label · 8 · "Connections" (a summary from the lanes, never from `biometricProvider`, + chevron → `P6.integrations`) · the Toggle row "Living background", with its disclosure under the label (DSN-051: beside the switch) |
| About | 32 · label · 8 · "About Kokonada" (chevron → P14) · Privacy policy (reader, P5 §0.8) |
| End | 32 · Button secondary "Log out" · 24 + the inset |

- **QA-153:** every rights control comes before the first preference, in reading and focus order.
- **QA-152:** withdrawing takes 2 taps ("Withdraw consent", then "Withdraw"), the same as granting ("Turn on", then "Agree").
- **≥ 600 dp:** the 560 column.

## 3. States

**Identity and health data**

| Area | States |
|---|---|
| Identity | pending · loaded · failed (the rights stay usable; they need the session, not `/me`) · unreachable (last good identity) |
| Health data | on (a current grant only; MB-050) · off · stale ({granted, stale} reads stale, never On; DEC-089) · unknown (`you.health.unknown` + Try again) |
| Turn on | → P5 (`enableEstimate`). Before M4, P5 shows capture_unavailable and P9 stays Off. Nothing is recorded by P9 itself. |
| Review | → P5 (`renew`) |

**Withdraw (health consent)**
1. The confirm Dialog (P5 §0.4) says what is deleted (readings, baseline, nightly summaries, learned taste) and what stays (sessions and points without heart data, the music profile, and HC permissions). (v2, regulatory §0.1) `you.withdraw.confirm.noRegrant` is dropped: it never reaches a user (regulatory §0.15).
2. "Withdraw" closes the Dialog at once, behind the tap-through guard. The local feed stops at the confirm, before the POST (MB-049).
3. While withdrawing: `you.withdrawing` replaces the status line, the button is hidden, and the other rights rows show `you.busy.reason`.
4. Done: Off, plus the InlineNotice `you.withdraw.done` (Dismiss; held in memory for this uid, RA-120), plus Manage access. Focus goes to the notice.
5. Failed, lost or at the bound: re-read status. If withdrawn → done; otherwise `you.withdraw.failed` + Try again.
6. A partial server erasure still reads done (OD-8).

**Download**
1. The row's line becomes `you.export.preparing` after 400 ms. The adapter owns fetch-then-save under one session epoch (RA-93), the file is streamed (RA-116), and the payload never enters page state.
2. The SAF save dialog (C-P9-2).
3. Outcomes:
   - saved: `you.export.saved`;
   - cancelled, or an orphan result after process death: silent; any created file is deleted (RA-118);
   - failed (reach, write, too large, or at the bound): an InlineNotice with its reason + Try again, and any partial file deleted;
   - (v2) busy (the server's 429, one export at a time): `you.export.failed.busy`. The wait follows DEC-196 F-WAIT B: unclamped, with no number shown above 900 s;
   - abandoned (the epoch moved): nothing renders.

**Withdraw age-check consent (v2, items 84 and 106; P9-H A)**
1. The row opens the confirm Dialog `you.ageConsent.confirm.*` with the `erase` glyph on "Delete account".
2. Confirm → the deletion flow below, unchanged from step 2. Cancel or back → nothing.
3. Before M4, recording is off (item 69). The row and its copy stay true: the age-check consent exists in the session record, and withdrawing it still means deletion.

**Delete**
1. The confirm Dialog (`you.delete.confirm.*`; the `erase` glyph).
2. While deleting: the Dialog's content crossfades to `you.deleting`. It shows no buttons and back is ignored up to the bound.
3. Success: the session ends → P1 `ACCOUNT_DELETED` → the age route's notice. Every end clears the age pass (item 67).
4. (v2, RA-117) Answer lost or at the bound: re-read `/me` against `hasSession()`. A dead session is treated as deleted: the teardown runs (per-account keys, the attestation, the `koko-health-*` keys, Google sign-out with a time limit, CDM `disassociate()`) and the route goes to `ACCOUNT_DELETED`. Otherwise `you.delete.failed` + Try again (ink) + Cancel (text), and the session is kept.
5. Deletion is exclusive: no other right runs at the same time.

**Other areas**

| Area | States |
|---|---|
| Other requests | opens `mailto:` with exactly the bound privacy contact, nothing appended. `openURL` only, never `canOpenURL` (RA-121). A rejection shows `you.mail.none` + the address, selectable. |
| Log out | → P1 `LOGGED_OUT`, with no notice; clears the age pass (item 67); P9-I during a right |
| Living background | on (the stored default) or off; the Toggle renders from the synchronous per-uid read; a failed write (SecureStore false) stays in memory and retries at the next foreground; takes effect at once on P2 and P10 through X-2; unanswered = off at the field (RA-98) |
| Connections | a summary · none · unavailable |
| Unreachable | the network rights show `you.needsReach` (L9); Log out, Other requests and the reader still work |
| Focus and account | re-read on focus (QA-020); an account switch discards everything in flight (QA-019, RA-94) |

## 4. Motion, haptics and RTL
- **Motion:**
  - section state changes crossfade over `motion.respond` (150 ms reduced);
  - notices reflow and fade;
  - Dialogs fade;
  - the Toggle's thumb moves over `motion.press` (none reduced).
- **Haptics:** none. v1's commit haptic on withdraw (`mobile/KokonadaHealth/src/experience/profile/VaultConsentPanel.tsx:44`) and its warning haptic on delete (`mobile/KokonadaHealth/src/experience/profile/ProfileScreen.tsx:245`) are not carried over.
- **RTL:** rows, the back arrow, the chevrons and the Toggle mirror; the email is LTR-isolated; non-directional glyphs do not mirror.
- **Never:** a tint on any rights control (legal surface), a disabled look (R9), guilt or loss wording (REG-069), or notification settings (DEC-064).

## 5. Accessibility
- **Order:** back → title (header) → identity → "Health data" (header) → status and description → the action → Manage access (link) → "Your data" (header) → Download → Other requests → Withdraw age-check consent → Delete account → "Settings" (header) → Connections → Living background (switch; label, state, disclosure as hint) → "About" (header) → About Kokonada → Privacy policy (hint `legal.reader.hint`) → Log out.
- **Focus:** Dialogs focus their title. Done and failed notices take focus with one polite announcement. Deleting is announced politely, once.
- **Targets:** buttons 56; rows 72; the switch row 56; links 48.

## 6. Copy
**N keys.**

| Key | EN | HE | Budget · @2.0 |
|---|---|---|---|
| you.title | Your profile | הפרופיל שלך | 20 · 2/2 |
| you.identity.loading.a11y / .error | Loading your profile… / Your profile didn't load. | טוענים את הפרופיל שלך… / הפרופיל לא נטען. | 40 · 3/3 |
| you.retry | Try again | לנסות שוב | 12 · 1/1 |
| you.section.health / .yourData (N·G5: the group carries the other-rights row) / .settings / .about | Health data / Your data / Settings / About | מידע בריאותי / המידע שלך / הגדרות / אודות | 20 · 1/2 |
| you.health.turnOn (N·G5) / .review / .unknown | Turn on / Review / Couldn't check right now. | להפעיל / לעיון / הבדיקה לא הצליחה כרגע. | 12; 40 · 3/3 |
| you.manageAccess (N·G5; CMP-072) | Manage access in Health Connect | ניהול גישה ב־Health Connect | 36 · 2/3 |
| you.withdrawing (N·G5: never says "deleted" before the answer) | Turning off health data… | מפסיקים את השימוש במידע הבריאותי… | 40 · 3/3 |
| you.export.preparing / .saved | Preparing your file… / The file was saved. | מכינים את הקובץ… / הקובץ נשמר. | 32 · 2/2 |
| you.export.failed.network | The file couldn't be prepared. Try again when Kokonada can be reached. | לא ניתן היה להכין את הקובץ. אפשר לנסות שוב כשתהיה גישה ל־Kokonada. | 90 · 7/7 |
| you.export.failed.write / .tooLarge | The file couldn't be saved there. Try another place. / The file is too large to save on this phone. | לא ניתן היה לשמור את הקובץ שם. אפשר לנסות מקום אחר. / הקובץ גדול מדי לשמירה בטלפון הזה. | 70 · 5/6 |
| you.export.failed.busy (v2) | A file is already being prepared. Try again later. | כבר מכינים קובץ. אפשר לנסות שוב מאוחר יותר. | 60 · 4/5 |
| you.deleting | Deleting your account… | מוחקים את החשבון… | 32 · 2/2 |
| you.busy.reason / you.needsReach (v2, P1-N A) | Available when the current request finishes. / Available when Kokonada can be reached. | יהיה זמין כשהבקשה הנוכחית תסתיים. / יהיה זמין כשתהיה גישה ל־Kokonada. | 60 · 4/4 |
| you.mail.none (v2) | No mail app opened. The address is: | לא נפתחה אפליקציית דואר. הכתובת: | 48 · 3/3 |
| you.connections.label / .none / .unavailable | Connections / None connected / Status unavailable | חיבורים / אין חיבורים / הסטטוס לא זמין | 24 · 2/2 |
| you.connections.list (own list rule) | {names} | {names} | 60 · 4/4 |
| you.livingBackground.label | Living background | רקע חי | 24 · 2/2 |
| you.about.label / you.logout | About Kokonada / Log out | אודות Kokonada / התנתקות | 20 · 2/2 |

**R keys** (EN PROPOSALS; true of the code at the cutover head: BE-122, BE-123, DAN-050, DAN-133; the regulatory-researcher drafts EN and HE).

| Key | Intent | PROPOSAL | Role | Budget · @2.0 |
|---|---|---|---|---|
| you.health.status.on / .off / .stale | the consent state | On / Off / Needs your OK again | body | 28 · 2/2 |
| you.health.desc.on / .off / .stale | what each means, scoped to health data (regulatory §0.6) | Kokonada uses your heart-rate readings to choose music and show them back. / Kokonada uses no health data. Music follows the points you place. / The terms for health data changed, so Kokonada stopped using your readings until you agree again. | body | 120 · 7/8; 100; 140 · 8/9 |
| you.withdraw.label | one button (DEC-073) | Withdraw consent | cta | 24 · 2/2 |
| you.withdraw.confirm.title / .body / .action | REG-039: what goes and what stays, true of the code (regulatory §0.1) | Withdraw consent? / Kokonada stops using your health data and deletes your readings, your baseline and what it learned about your taste. Your sessions and points stay, without heart data. Health Connect permissions stay until you change them there. / Withdraw | dialog | 32 · 3/3; 280 · 19/20; 16 |
| you.withdraw.done | OD-8's sentence | Health data is off. Your readings are being deleted, and anything left is completed by a daily job. Health Connect permissions still stand. | notice | 200 · 15/16 |
| you.withdraw.failed | true if the answer was lost | Kokonada couldn't confirm the withdrawal. Try again when Kokonada can be reached. | notice | 110 · 8/9 |
| you.export.label / .desc | Arts 15 and 20; what the file holds, without overclaiming (regulatory §0.7) | Download your data / A file with your account, sessions, readings and what Kokonada inferred from them. Keep it somewhere private. | row | 28 · 2/2; 130 · 8/9 |
| you.rights.label / .desc (v2) | REG-050: correction, objection, complaint; privacy@kokonada.com (item 22) | Other requests about your data / To correct your data, object to a use of it, or complain, write to ⟦privacy contact⟧. | row | 36 · 3/3; 120 · 8/8 |
| you.ageConsent.label / .desc (v2, items 84, 106) | the age-check consent can be withdrawn; plain | Withdraw age-check consent / Kokonada can't be used without it. | row | 32 · 3/3; 60 · 4/4 |
| you.ageConsent.confirm.title / .body / .action (v2) | the app can't be used without it; withdrawing deletes the account; what is deleted; no threshold | Withdraw age-check consent? / Kokonada can't be used without the age check, so withdrawing it deletes your account, sessions, readings and connections, and signs you out. / Delete account | dialog | 40 · 3/4; 220 · 15/16; 20 · 2/2 |
| you.delete.label / .desc | the right, without overclaiming (regulatory §0.2) | Delete account / Deletes your account and the data Kokonada holds about you. | row | 24 · 2/2; 90 · 6/6 |
| you.delete.confirm.title / .body / .action | what is deleted; no three-year line; logs as the policy states | Delete your account? / Your account, sessions, readings and connections are deleted, and you're signed out. Server logs are kept for a short time, as the privacy policy says. / Delete account | dialog | 32; 240 · 16/18; 20 · 2/2 |
| you.delete.failed | true if the answer was lost | Kokonada couldn't confirm the deletion. Try again when Kokonada can be reached. | dialog | 110 · 8/9 |
| you.livingBackground.disclosure (v2, item 54; DSN-051) | what it does on screen; that it also follows the estimate, only with consent; Off changes nothing else | The moving background takes its colours from your points. If you allowed health data, it also responds to Kokonada's estimate of your state. Turning it off changes nothing else. | row legal | 180 · 11/12 |

**Removed (v2):** `you.withdraw.confirm.noRegrant`; `you.livingBackground.disclosure.placementOnly` and `.withReadings`; `you.offline.reason`.

**Bound:** `PRIVACY_POLICY_LABEL` (and its twin); `legal.privacyContact`.

## 7. Components
- RightsActionGroup (F).
- Toggle, ListRow, Button and IconButton (D).
- Dialog/Confirm (B).
- Avatar and TopBar (A).
- StatusMark, InlineNotice, ProgressText and Skeleton (E).
- Link, ReservedSlot, Heading, Text, Icon, ScreenFrame and Announcer. The LegalReader through `openLegalDoc`.
- No page component. Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P9/`.

## 8. Evidence
- **G8:**
  - G8-5: RightsActionGroup (idle, busy, reason shown, both faces, 2.0, four rows);
  - G8-3: Toggle, and the Dialog at 2.0 (P5 §0.4).
- **G8d:** consentOn in Base; the withdraw confirm `-D1`; withdrawn `-L1`; the tallest state `-D2`.
- **G11e (lab):**
  - P9-01 consentOn ★⊕
  - P9-02 consentOff ★
  - P9-03 stale and unknown
  - P9-04 withdraw.confirm ★, at 2.0 on `-N320` and `-LS`
  - P9-05 withdrawing
  - P9-06 withdrawn.whatStays ★
  - P9-07 withdraw.failed
  - P9-08 export.preparing
  - P9-09 export.saved
  - P9-10 export failed (reach, write, busy)
  - P9-11 delete.confirm ★ at 2.0 on `-N320`
  - P9-12 deleting
  - P9-13 delete.failed
  - P9-14 livingBackground off ★
  - P9-15 identity failed ★, plus pending and unreachable
  - P9-16 `-N320`
  - P9-17 `-W600`
  - P9-18 QA-153's TalkBack order and QA-152's tap log
  - P9-19 ageConsent.confirm ★ (v2)
  - P9-20 other requests: mail opens on an emulator with a mail client; the address shown on one without (v2)
  - P9-21 the reader opened from P9, with the strip (v2)
- **X-3 (`backend: local`, throwaway accounts with seeded grants; DEC-192 ruling 10):**
  - the real SAF save on API 34 and 36, including the orphan case under "Don't keep activities";
  - a withdrawal delayed past the bound;
  - a deletion whose answer is dropped after commit → `ACCOUNT_DELETED`;
  - the age-consent deletion;
  - the two-account export run.
- **G11P:**
  - the save on the phone, only after RA-116's measured run;
  - Off across P2 and P10;
  - snapshots of `/api/consent/status` and `/api/auth/me` before and after.
  - Never Withdraw, Withdraw age-check consent or Delete on the owner's account.

## 9. HALTs
From `docs/design-v2/pages/B3/gates.json`: CMP-023, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-1, H-B3-2.
=== END P9 spec ===

=== BEGIN P14 spec ===
# P14 · About, legal, licences and support (spec.md v2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Say, in one quiet place, what Kokonada is and is not, which version this is, who runs it, whose work it is built on, and how to reach a person.

Common rules: B1 charter §0 and `docs/design-v2/pages/B3/P5/spec.md` §0. "(v2)" marks a change since the 2026-11-24 draft.

## 1. Forks
- P14-A A; P14-B A.
- **(v2) P14-C is answered:** privacy@kokonada.com (DEC-194 item 22). The contact slot never collapses.
- **P14-D:** the licence list is a pushed route, `P14.licences` (architect; it needs a ROUTE_FIXTURE, RA-123).
- **(v2) The AI line is not placed:** no inferred state shows here (regulatory P14-N2).

## 2. Layout at 360 dp (pushed: TopBar back + `about.title`; P1's strip at the bottom)

| Zone | Content |
|---|---|
| Header | 32 · BrandMark (`brand.mark.page` 80, centred, decorative; P12's mark) · 16 · `about.version` (`ui.body`, `text.secondary`, centred, tabular, selectable) · 4 · `about.buildId` (the same; collapses before P14-B lands) |
| What Kokonada is | 32 · label · 8 · `about.whatItIs` (R; `ui.body`, `text.primary`) · 12 · MedicalDisclaimer, content variant (`ui.body`, `text.primary`): `MEDICAL_DISCLAIMER`, 8, `MEDICAL_CONSULT_REMINDER` |
| Contact | 32 · label · 8 · `about.contact.line` (R) with the address as a mailto Link: exactly the bound `legal.privacyContact`, nothing appended |
| Accessibility | 32 · label · 8 · `about.accessibility.statement` (R; DEC-069; reg. 35ה contents; item 55's coordinator role) |
| Legal | 32 · label · 8 · Privacy policy (reader) · Terms of use (reader, `openLegalDoc('terms')`; v2, items 30 and 89) · Delete your account on the web (R link; `openURL` to the hosted page, shown only while hosted; CMP-082) · `about.controller` (R; `ui.legal`, `text.secondary`) |
| Credits | 32 · label · 8 · "Open-source licences" (chevron → `P14.licences`) · 12 · `about.garmin.tm` (R; `ui.legal`, `text.secondary`; only while a Garmin surface ships) · 24 + the inset |

**`P14.licences`** (pushed: back + `about.licences.title`):
- A virtualised SectionList with three sections:
  - Fonts: Heebo and Bellefair, per-family OFL texts (CMP-117). No General Sans (CMP-120).
  - Packages: generated from the release bundle's sources, byte-identical on every run (RA-122; QA-163).
  - Android libraries: curated and never empty at the cutover. It lists at least the Spotify App Remote SDK 0.8.0 (Apache-2.0), the AndroidX/Kotlin NOTICE, rxandroidble, Play services and Skia.
- The notices module loads only when the route opens (RA-123).
- Row: name and version (`ui.body`, `text.primary`, LTR-isolated) / the licence id (`ui.legal`, `text.secondary`) + chevron.
- Tap → a Sheet (P5 §0.5):
  - the name in `ui.title` weight 500, with close;
  - the copyright lines;
  - the full licence text (`ui.legal`, `text.primary`, selectable), an LTR block, left-aligned in both directions.

**≥ 600 dp:** the 560 column; the Sheet takes the column's width.

## 3. States
- The page is static and always loaded.
- **Privacy policy and terms** open the LegalReader and cannot fail.
- **The web-deletion link** opens the browser, or fails: `about.link.openFailed` + the address, selectable.
- **Mail** opens, or `openURL` rejects: `about.mail.none` + the address, selectable. `canOpenURL` is never called (RA-121).
- **Licences:** a long, virtualised list; one licence opens in the Sheet.
- **R slots:** hatched at their budgets in the lab. In a release, the approved text. Before approval the page does not enter navigation (DEC-192 ruling 12); Contact never collapses.
- **Unreachable:** affects only the web link; the browser reports it.

## 4. Motion, haptics and RTL
- **Motion:** the Sheet's scrim and body fade over `motion.respond` (150 ms reduced), with no slide; failed-open lines fade in.
- **Haptics:** none.
- **RTL:**
  - text is right-aligned and the back arrow mirrors; the mark never mirrors;
  - the version and build ID are LTR-isolated;
  - licence texts are LTR blocks;
  - the Garmin™ forms are bidi-isolated and never translated.

## 5. Accessibility
- **Order:** back → title (header) → [mark hidden] → version (`about.version.a11y`) → "What Kokonada is" (header) → statement → disclaimer and reminder → "Contact" (header) → line and mail link → "Accessibility" (header) → statement → "Legal" (header) → Privacy policy, Terms of use (hint `legal.reader.hint`) → web deletion (hint "Opens in your browser") → controller → "Credits" (header) → licences (button) → Garmin™ line.
- **Licence rows** are buttons (`about.licences.row.a11y`). The Sheet focuses its heading, and close returns focus to the row.
- **Font 2.0:** legal text is never truncated, and never uses `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier` (DSN-037).
- **Targets:** rows 56/72; links 48.

## 6. Copy
**N keys.**

| Key | EN | HE | Budget · @2.0 |
|---|---|---|---|
| about.title | About Kokonada | אודות Kokonada | 20 · 2/2 |
| about.version (ICU) | Version {name} ({code}) | גרסה {name} ({code}) | 18 · 1/2 |
| about.buildId (ICU) | Build ID {commit} | מזהה בנייה {commit} | 18 · 1/2 |
| about.version.a11y | Version {name}, build {code}, build ID {commit} | גרסה {name}, בנייה {code}, מזהה בנייה {commit} | — |
| about.section.what / .contact / .accessibility / .legal / .credits | What Kokonada is / Contact / Accessibility / Legal / Credits | מה זה Kokonada / יצירת קשר / נגישות / מידע משפטי / קרדיטים | 24 · 2/2 |
| about.licences.label / .title | Open-source licences | רישיונות קוד פתוח | 24 · 2/2 |
| about.licences.section.fonts / .packages / .native | Fonts / Packages / Android libraries | גופנים / חבילות / ספריות Android | 20 · 1/2 |
| about.licences.row.a11y | {name}, {licence} licence | {name}, רישיון {licence} | — |
| about.link.openFailed / about.mail.none | The link didn't open. The address is: / No mail app opened. The address is: | הקישור לא נפתח. הכתובת: / לא נפתחה אפליקציית דואר. הכתובת: | 48 · 3/3 |
| about.link.browserHint | Opens in your browser | נפתח בדפדפן | — |

**R keys.**

| Key | Intent | PROPOSAL | Role | Budget · @2.0 |
|---|---|---|---|---|
| about.whatItIs | a capability statement; no health, therapy, effect, work or study claim; true after BE-264 | Kokonada chooses music from the points you place and, if you allow it, your heart-rate readings. | body | 140 · 8/9 |
| about.contact.line (v2, item 22; also misuse reports) | how to reach a person | Questions about your data or this app, or to report misuse: ⟦privacy contact⟧ | body | 120 · 7/8 |
| about.accessibility.statement (v2, item 55; reg. 35ה) | the adjustments made, true of the G11e/G12 evidence; "Kokonada's accessibility coordinator" (a role, no name) with the address; a way to report gaps; the reference standard as the regulatory-researcher sets it | Kokonada works with TalkBack, large text up to twice the size, and reduced motion. To report a barrier, write to Kokonada's accessibility coordinator at ⟦privacy contact⟧. | body | 320 · 18/19 |
| about.controller (v2, item 28) | Latin and Hebrew; no postal address | Kokonada, operated by ⟦controller⟧. | legal | 80 · 4/5 |
| about.garmin.tm | Garmin's own notice form (CMP-052, CMP-060) | Garmin and Garmin Connect are trademarks of Garmin Ltd. or its subsidiaries. | legal | 140 · 7/8 |
| about.terms.label / .webDeletion.label | CMP-048, CMP-082 | Terms of use / Delete your account on the web | link | 24; 40 · 3/3 |

**Bound:** `MEDICAL_DISCLAIMER` and `MEDICAL_CONSULT_REMINDER` (their Hebrew is R, OD-3; they render only after the `legalSingleSource.test.ts` importer amendment, J18 (c)); `PRIVACY_POLICY_LABEL`; `legal.privacyContact`.

## 7. Components
- BrandMark (P12).
- MedicalDisclaimer, content variant (B3D-24).
- LegalNotice, Link and ReservedSlot.
- ListRow, Sheet and TopBar.
- Heading, Text, Icon, ScreenFrame and Announcer.
- The LegalReader through `openLegalDoc`.
- No new component. Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P14/`.

## 8. Evidence
- **G8:**
  - G8-5: MedicalDisclaimer (content variant), LegalNotice;
  - G8-3: the Sheet with an 11k-character text at 2.0.
- **G8d:** about in Base; the licence list `-D1`; one licence `-L2`.
- **G11e (lab):**
  - P14-01 about ★⊕
  - P14-02 the licence list
  - P14-03 one licence (Heebo OFL) ★
  - P14-04 the web link failing to open
  - P14-05 mail: opens on an emulator with a mail client; the address shown on one without
  - P14-06 `-N320`
  - P14-07 `-W600`
  - P14-08 RTL with LTR licence blocks ★
  - P14-09 the R slots at budget
  - P14-10 the privacy and terms readers opened from P14, with the strip (v2)
- **At the cutover:**
  - the version line against `aapt dump badging` (QA-164);
  - the built bundle is not the stub;
  - the bundle-subset licence check.
- **G11P:** none.

## 9. HALTs
From `docs/design-v2/pages/B3/gates.json`: CMP-026, CMP-081, CMP-120, H-B3-1.
=== END P14 spec ===

## Covering note

**What changed since my 2026-11-24 draft**
- **B1 grammar and rules.**
  - The capture grammar is B1's (`docs/design-v2/pages/B1/P1/spec.md` §0).
  - B3's shared design rules now sit in P5 spec §0, which the other four specs cite.
  - Document headings use the LegalReader grammar, so `ui.heading` is withdrawn and B3D-04 is moot.
  - The Dialog gets a maximum height, a scrolling body, pinned actions and a tap-through guard (RA-99).
- **Shared chrome (DEC-195 to DEC-198).**
  - The strip sits under every pushed or modal B3 screen (P1-L B).
  - B3 has no "offline" copy: it uses cause-neutral `needsReach` lines (P1-N A).
  - Page notices stay in the page, and P1's slot arbiter keeps its slot (DEC-198 F).
  - The policy notice can show in P8's slot.
  - Every privacy and terms link opens the in-app LegalReader (items 88 and 89), so `_OPEN_FAILED` and `_HINT` are unused and B3D-12 is moot on v2.
  - Lab scenes live under `src/design/lab/pages/<P>/` (X1-B), which closes H-B3-1's design side.
  - Export 429s follow F-WAIT B.
- **P5.**
  - Before M4, only the proposed text shows, with no buttons (item 58).
  - Decline after an ambiguous submit re-reads and revokes (item 24), with new `declining` and `decline_error` states.
  - The category list follows item 23 (no Garmin items) and is one consent (item 21).
  - The AI line is the shared held slot `legal.aiDisclosure.short` (P10-E A; items 38 and 77). `consent.aiNotice` and RA-100's pin conflict are gone.
  - ready beats needs_update (RA-101); the four holes in RA-102 are closed; equal height holds by construction (RA-103); bounds follow RA-96.
- **P6.**
  - Mood-only lines are scoped to health data, `hc.desc` lists all five types, and the strap disclosure and disconnect confirms are true of the code.
  - Strap connects by address (RA-104); the read switch is real (RA-105); a link only triggers a re-pull (RA-106); denied and blocked are merged (RA-107); refused pushes are not "receiving" (RA-108); "Last read" is per uid (RA-109).
  - Compliance additions: an HC disclosure on P5's short-circuit, a Location-off state, per-app Manage access, Garmin error wording, and the Garmin tile as a placeholder (item 60).
- **P8.**
  - Item 56 keeps "From heart rate" on erased rows.
  - The refresh epoch and dedupe (RA-112), a failed refresh that keeps rows (RA-113), and per-row parsing (RA-114, RA-115) are in.
  - P8 uses no Intl (RA-97).
- **P9.**
  - The withdraw confirm now names learned taste, and the delete confirm loses the three-year line. Both are false today (regulatory §0.1 and §0.2).
  - The export description no longer overclaims.
  - New rows: "Other requests about your data" (REG-050) and "Withdraw age-check consent" (items 84 and 106).
  - The Living background has one disclosure (item 54). `noRegrant` is dropped.
  - Export epoch, streaming and orphan files (RA-93, RA-116, RA-118), and the delete re-read (RA-117), are in.
- **P14.**
  - The contact (item 22), controller (item 28) and accessibility coordinator (item 55) are filled.
  - Terms open in the reader.
  - Mail never uses `canOpenURL` (RA-121).
  - The licence list contents follow compliance, and the generator is bundle-based (RA-122).
- **Evidence.**
  - X-3 may tap Agree on test accounts (item 57; ruling 10).
  - G11P stops at any consent prompt (ruling 16; item 61).
  - The owner disconnects his own production Spotify account last (item 59). This replaces B3D-02's Spotify clause. Withdrawal, age-consent withdrawal and deletion stay off his account.

**My forks**
- P5-E: the AI line in the hash. Legal, so the owner's.
- P5-F: a durable owed revoke. Architect.
- P6-G: live heart rate only from a chosen strap. Architect, recommended A.
- P9-H: the age-consent withdrawal as one Dialog that deletes. Legal, so the owner's; recommended A.
- P9-I: Log out cancels an export and waits on a withdrawal or deletion. Architect.

**What I could not verify**
- The B3 charters as the architect revises them now. My port, contract and route names follow the 2026-11-24 drafts.
- `docs/design-v2/pages/B3/gates.json` does not exist yet, so the HALT lists come from the compliance G1 draft.
- Whether the F10 LegalReader exposes its block renderer for ConsentDocument. If it does not, the same `reader.*` tokens are used.
- Glob could not list files under the worktree's `.claude` path. I read files directly instead.
- `wip/v2-hero-lab` at 8bf78e9 and main at 97549f6 were not read. No claim here rests on them.

**Owner questions (for the orchestrator to put, in Hebrew)**

ש1 · ביטול הסכמת הגיל במסך הפרופיל: קבעת שמי שמבטל את הסכמת הגיל מקבל הסבר שאי אפשר להשתמש באפליקציה בלעדיה, והצעה למחוק את החשבון. איך זה נראה?
- אפשרות א (מומלץ): שורה אחת שפותחת חלון אישור אחד. החלון מסביר ומוחק את החשבון בלחיצה על "מחיקת חשבון". שתי לחיצות, כמו מחיקת חשבון רגילה.
- אפשרות ב: החלון רק מסביר ומפנה לשורת "מחיקת חשבון". שלוש לחיצות.

ש2 · טביעת האצבע של ההסכמה הבריאותית: שורת הבינה המלאכותית מופיעה מעל נוסח ההסכמה. האם טביעת האצבע שנשמרת עם ההסכמה כוללת גם אותה?
- אפשרות א (מומלץ): כן. זה מה שהאדם קרא לפני שהסכים.
- אפשרות ב: רק נוסח המסמך.

ש3 · "סירוב" שלא אושר: אדם לחץ "לא מסכים" אחרי שליחה שנכשלה, והשרת לא ענה. אם הוא יוצא מהמסך, האם האפליקציה מנסה לבטל שוב בפתיחה הבאה, עד שהשרת מאשר שאין הסכמה?
- אפשרות א (מומלץ): כן, ניסיון חוזר עד אישור.
- אפשרות ב: לא. הוא יראה את המצב בפרופיל ויבטל בעצמו.

AUTHORED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3