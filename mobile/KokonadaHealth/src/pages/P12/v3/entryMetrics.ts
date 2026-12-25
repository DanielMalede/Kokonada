// The prototype's own numbers for the entry screens, named once, so a screen reads `M.signinY` and a reader can find the line in
// prototype.html it came from. A position of the prototype (a y in its 390 by 844 frame, a padding of one of its cards) is a
// measure of that picture, not a step of the app's spacing scale; the design-system lint flags a bare number in a style, and this
// table is the one place those measures are written. Positions are top-anchored y values: `protoY(M.x, windowHeight)` scales them.
export const M = {
  // V.splash L454, V.onb L455-457, V.age L460, V.blocked L465, V.signin L466, V.hcentry L890: where each block starts.
  splashY: 548,
  onbLineY: 470,
  ageTitleY: 372,
  /** With an end note above the title the block starts higher (L460: top 300 instead of 372) and the title sits 14 under the note. */
  ageTitleNoteY: 300,
  ageNoteGap: 14,
  ageTitleEndY: 438,
  agePicksY: 540,
  blockedY: 430,
  signinY: 356,
  hcentryY: 300,
  // L455: the onboarding dots (.dot width 6, the current one 20, 6 high, 8 apart) and the notice under the button.
  dot: { current: 20, other: 6, height: 6, between: 8 },
  // The dots' width and colour change over .3 s (L457 transition:all .3s), not the app's 200 ms state change.
  dotMs: 300,
  noticeTop: 40,
  // L460: the age sub line (14 px, line 21) and the consent line (14 px, 1.4).
  ageSubLine: 21,
  // L465: the dead end's block is 30 from each edge, its body 10 under the title.
  blockInset: 30,
  blockBodyTop: 10,
  // L466, L472, L473: two equal glass buttons 10 apart (the `1fr 1fr` grids of the prototype).
  pair: 10,
  // .gs.sel, .note, .fld: the glass tile's inner padding and the card paddings of a tile (.tile 13px 15px).
  tilePadY: 13,
  tilePadX: 15,
  fieldPadX: 14,
  // .lbl (12.5, tracking .04em, 6 in), .grp .row (padding 0 17px, min-height 52), the why text.
  labelTracking: 0.4,
  labelInset: 6,
  rowPadX: 17,
  rowMin: 52,
  whyPadBottom: 14,
  connectFootTop: 14,
  // The lead that sits 6 closer to its title than the column's gap (V.connect L506, V.consent L516).
  leadPull: 6,
  // V.consent L516: .sec (border-top, padding-top 9), the short tile's inner gap.
  sectionTop: 9,
  // The wordmark: .serif 40 with a line box of 58, tracking .01em (L454).
  wordmarkLine: 58,
  // The code field (.code, L102): 28 px digits, 14 apart.
  codeSize: 28,
  codeTracking: 14,
  codeScaleCap: 1.2,
  // A note that holds its own two buttons (L518): 12 above and below, 10 between the words and the buttons and between them.
  noteChoicePadY: 12,
  noteChoiceGap: 10,
  // Its six dashes (.code input background): 28 long on a 40 step, 2 high, 6 under the digits.
  dashLen: 28,
  dashStep: 40,
  dashH: 2,
  codePadBottom: 6,
  codeDashes: 6,
  // The two edges of a field: the error edge (2) and the gap of its label row.
  errorEdge: 2,
  labelGap: 6,
  // A 40 high pill (.pill) and a 50 high call to action (.cta).
  pill: 40,
  cta: 50,
  // The row tile's measure and the two lines of a tile.
  hairGap: 2,
  none: 0,
  fieldMin: 64,
} as const;
