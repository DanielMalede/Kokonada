# Kokonada — Google Play screenshots and graphics plan

> **DRAFT — test build only; not for submission; regulated copy needs the owner's (c) approval at M4.**
> Lane P13 of the design-v2 TEST build (`own:v2-test-build`). A plan, not captures: no image is
> produced here. Not reviewed by `designer` or `compliance-auditor`; both review the captures
> themselves (CMP-037 and CMP-096 are verified at store submission on the actual images).

## Rules every image follows

- **Made-up music only** (CMP-037): every track title, artist name and cover in a screenshot is invented, from the list below. No real artist, track, album art or playlist; no Spotify content. Covers are the synthetic art the Design Lab already uses (lab data is synthetic only, `docs/design-v2/pages/B2/P3/spec.md:9`), never a fetched image.
- **The real interface, nothing added** (CMP-096): the app's own screens, no device frame, no "Download now", no ranking, no time-limited claim. A caption band, if any, covers at most 20% of the image and states no health claim (REG-070, REG-208).
- **No third-party marks without permission** (CMP-096, CMP-001, CMP-038, CMP-039): no Spotify, YouTube or Garmin name, logo or tile in any image. This is why P3 (Playing, which credits Spotify on screen, `docs/design-v2/pages/B2/P3/spec.md:3`) is out of the set, and why P6 is captured in the state where the Garmin section is absent (`docs/design-v2/pages/B3/P6/spec.md:46`; CMP-052).
- **No health or clinical claims, no state labels** (REG-070, REG-075, CMP-086): no screen with a clinical or predictive state word; the body screen only in its plain-reading state, if at all.
- **Not aimed at children** (CMP-094): no characters or child-styled art.
- **Two languages, two faces.** Each shot is taken in English (LTR) and Hebrew (RTL), in the dark face (the default when the OS reports nothing, DEC-034). A light-face set is optional and, if made, is a separate full set, never mixed.
- **Capture size: 1080 × 1920 (9:16).** Play rejects a screenshot whose long side is more than twice its short side, so a 1080 × 2400 capture is not usable as is. Use an AVD at 1080 × 1920, or crop without cutting app chrome. Re-check Play's current limits (2–8 phone screenshots, 320–3840 px per side, PNG or JPEG) on its help page when filing.
- **Evidence.** Each capture carries the manifest the build standard asks for: commit SHA, AVD, API level, GPU renderer and the image hash (`/device-qa`).

## Invented music for screenshots

Run a quick search for each name before capture, and replace any that turns out to belong to a real act.

| # | Title (EN) | Artist (EN) | Title (HE) | Artist (HE) |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Paper Lanterns at Low Tide | Orrel & the Quiet Static | פנסי נייר בשפל | אורל והשקט הסטטי |
| 2 | Slow Orbit, Warm Hands | Maren Velsk | מסלול איטי, ידיים חמות | מרן ולסק |
| 3 | Glasshouse Weather | The Tamsin Arcade | מזג אוויר של חממה | ארקייד טמסין |
| 4 | Nine Small Rooms | Kalu Brennhaven | תשעה חדרים קטנים | קאלו ברנהייבן |
| 5 | Copper Morning | Isa Lindqvar Trio | בוקר נחושת | השלישייה של איסה לינדקוואר |
| 6 | Underneath the Long Light | Fennick Moor | מתחת לאור הארוך | פניק מור |
| 7 | Drift Index | Solveig Arranha | מדד סחיפה | סולוויג אראניה |
| 8 | A Room With the Window Open | Noam Tzafrir-Elle | חדר עם חלון פתוח | נעם צפריר-אל |

Hebrew artist names are transliterations of the invented Latin names, so neither column names a real Hebrew-language artist.

## The shot list

Order is the listing order. Each shot is one state from the page's spec, in both languages.

| # | Page · state (spec) | What the frame shows | Music on screen | Conditions |
| :-- | :-- | :-- | :-- | :-- |
| 1 | **P2 Session · 1–3 beads** (`docs/design-v2/pages/B2/P2/spec.md:108`) | the plate with three points, the voice line, the AI line, the CTA | none | The AI line is a held R slot (`P2/spec.md:30`); captured only with its approved copy. |
| 2 | **P2 Session · generating** (`P2/spec.md:115`) | the Genesis moment, CTA latched | none | A still frame from the gather motion; no progress claim. |
| 3 | **P4 Receipt · full, music-only ★** (`docs/design-v2/pages/B2/P4/spec.md:76`) | "Why this music": what the person chose, the set's aims in music terms, "can be wrong", the not-medical line | one track from the list, synthetic cover | The music-only state, so no reading and no confidence word. The not-medical line is regulated copy (c). |
| 4 | **P8 Archive · populated** (`docs/design-v2/pages/B3/P8/spec.md:48`) | past moments, each with when and its points | none (the archive never shows tracks, `P8/spec.md:54`) | Rows "from your points" only, or one heart-rate row labelled as such; no note, no state word. |
| 5 | **P6 Connect · the three choices** (`docs/design-v2/pages/B3/P6/spec.md:26`) | Mood only, Health Connect, Heart-rate strap, none preselected | none | The build has no Garmin section (`P6/spec.md:46`). The Health Connect chip follows Google's Health Connect brand guidance; drop the shot if the mark is not cleared. |
| 6 | **P9 You and Vault · health data off** (`docs/design-v2/pages/B3/P9/spec.md:36`) | health data on/off, the rights rows, delete account | none | Show only rows whose action is live in the build: if the Download row has no working caller (data-safety.md M8), capture a state without it, or drop the shot. |
| 7 | **P10 Onboarding · step 1, 1 point** (`docs/design-v2/pages/B1/P10/spec.md:73`) | the first step on the real plate | none | The age-step slot stays empty in this frame. |
| 8 (optional) | **P5 Consent · the ask** (`docs/design-v2/pages/B3/P5/spec.md:189`) | the consent question with "no" as easy as "yes" | none | Only with the counsel-approved text (owner (c)); otherwise omit. |

**Not in the set, and why**
- **P3 Playing** — credits Spotify and links to the track there (`P3/spec.md:3`); with an invented track that credit would misrepresent Spotify, and it would promise playback the public build cannot give (CMP-001).
- **P7 Body** — shows body readings with source and age; a body screen in a listing reads as a health feature claim and carries the clinical-label risk (CMP-086). Revisit only with `regulatory-researcher` and `compliance-auditor`.
- **P1, P11, P12, P14** — shell, sign-in (Google's button), splash and About carry nothing a listing needs.

## Graphics owed (from P12's BrandMark)

P12's mark is being built in a parallel lane; none of these exists yet. Each lands under `mobile/KokonadaHealth/assets/store/` once P12's mark is final.

| Asset | Play spec | Source | Rules |
| :-- | :-- | :-- | :-- |
| App icon | 512 × 512 PNG, 32-bit with alpha, ≤ 1 MB | P12 BrandMark (`docs/design-v2/pages/B1/P12/spec.md`) | The same mark as the launcher icon; no text, no badge, no emoji (CMP-095); no resemblance to Spotify (P12's plan row, `docs/plans/DESIGN_V2_PLAN.md:264`); not child-styled (CMP-094). |
| Feature graphic | 1024 × 500 JPEG or 24-bit PNG, no alpha | P12 BrandMark on the Abyss ground, both faces drafted, one filed | No tagline that makes a claim; no third-party mark; key content kept clear of the edges Play crops. |
| Phone screenshots | as above | the shot list | — |

**Blocked on:** P12's final mark; the trademark clearance of the name and mark (CMP-137, NEEDS OWNER) before the icon and feature graphic are fixed.
