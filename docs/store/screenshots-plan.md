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
| 3 | Weather Inside the Glass | The Tamsin Arcade | מזג האוויר שבתוך הזכוכית | ארקייד טמסין |
| 4 | Nine Small Rooms | Kalu Brennhaven | תשעה חדרים קטנים | קאלו ברנהייבן |
| 5 | Copper Morning | Isa Lindqvar Trio | בוקר נחושת | השלישייה של איסה לינדקוואר |
| 6 | Underneath the Long Light | Fennick Moor | מתחת לאור הארוך | פניק מור |
| 7 | Drift Index | Tovel Arranha | מדד סחיפה | טובל אראניה |
| 8 | A Room With the Window Open | Ortha Vennick | חדר עם חלון פתוח | אורתה וניק |

Hebrew artist names are transliterations of the invented Latin names, so neither column names a real Hebrew-language artist.

**Collision check (from general knowledge, no web search; round 2).** Three entries were changed because they sat close to real names:
- "Solveig Arranha" → "Tovel Arranha": "Solveig" evokes the real DJ Martin Solveig.
- "Glasshouse Weather" → "Weather Inside the Glass": "Glasshouse" is the title of a real album (Jessie Ware, 2017).
- "Noam Tzafrir-Elle" → "Ortha Vennick": a common Hebrew first name and surname pattern could match a real person.
Lower risk, kept, but check first: "Paper Lanterns" may be used by real acts as a band name (here it only begins a track title); "Kalu" is a real first name used by working musicians; "Copper Morning" is a generic phrase that real songs may use as a title. No other entry matches a real act or work that I know of. This is not a clearance: the web search above still runs before any capture.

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

**Round 2: DRAFT renders exist** (from P12's interim mark, `MARK_INTERIM = true` in `mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts`), made by `docs/store/tools/renderStoreGraphics.mjs` (pure Node, deterministic: two runs give byte-identical files; run from the repo root). Every file name carries `.DRAFT`, and each PNG has a `tEXt` Comment saying it is a draft. None may be uploaded before the trademark clearance (CMP-137) and P12's final mark.

| File | Size | Format | sha256 |
| :-- | :-- | :-- | :-- |
| `mobile/KokonadaHealth/assets/store/icon-512.DRAFT.png` | 512 × 512 | PNG, RGBA 8-bit, opaque | `f4a6706c6380d904a5875928b60a5d93724676cc5afec8b68ac83b40126660b8` |
| `mobile/KokonadaHealth/assets/store/feature-1024x500.dark.DRAFT.png` | 1024 × 500 | PNG, RGB 8-bit, no alpha | `ba5357d3feafd8bde76b77692eefa0cc248304e4da018343ca2d1071e8660fd8` |
| `mobile/KokonadaHealth/assets/store/feature-1024x500.light.DRAFT.png` | 1024 × 500 | PNG, RGB 8-bit, no alpha | `45790e0d1eb6e566056fc5c8a6427f95f2e6df1c8369ca3a8225a08ca17ddf35` |

The icon uses the launcher's proportions (a 60 lens on the 108 layer), in the dark treatment on the dark ground. Each feature graphic has the mark alone, with a 200 px lens centred on its face's ground. There is no text, so no font licence is involved.

| Asset | Play spec | Source | Rules |
| :-- | :-- | :-- | :-- |
| App icon | 512 × 512 PNG, 32-bit with alpha, ≤ 1 MB | P12 BrandMark (`docs/design-v2/pages/B1/P12/spec.md`) | The same mark as the launcher icon; no text, no badge, no emoji (CMP-095); no resemblance to Spotify (P12's plan row, `docs/plans/DESIGN_V2_PLAN.md:264`); not child-styled (CMP-094). |
| Feature graphic | 1024 × 500 JPEG or 24-bit PNG, no alpha | P12 BrandMark on the Abyss ground, both faces drafted, one filed | No tagline that makes a claim; no third-party mark; key content kept clear of the edges Play crops. |
| Phone screenshots | as above | the shot list | — |

**Blocked on:** P12's final mark; the trademark clearance of the name and mark (CMP-137, NEEDS OWNER) before the icon and feature graphic are fixed.
