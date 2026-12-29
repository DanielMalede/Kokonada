// UI-1174: the direction of a line of text on Android. React Native's Android text layer lays a paragraph out by its first strong
// character (TextLayoutManager: TextDirectionHeuristics.FIRSTSTRONG_LTR, no setTextDirection on the StaticLayout) and drops the
// `writingDirection` style (TextAttributeProps: TA_KEY_BEST_WRITING_DIRECTION -> {}), so a Hebrew line that starts with a Latin
// word ("Kokonada בוחרת", "Spotify מחוברת", a strap's name) is drawn left to right. A right-to-left mark (U+200F), a strong
// right-to-left character with no glyph, put in front of such a line, makes that first strong character right to left.
//
// Only a line that holds right-to-left letters gets it: a line with none (a time, a code, an e-mail address, a track title on its
// own) keeps the direction of its own letters. The scan reads characters as Android's heuristic does: isolates (FSI…PDI) are not
// skipped, so a line that starts with an isolated Latin name gets the mark too, and the name inside keeps its own direction.
import React from 'react';

export const RLM = '\u200F';

const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
const RTL_MARK = /[\u200F\u061C]/;
const LTR_STRONG = /[A-Za-z\u00AA\u00B5\u00BA\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02B8\u0370-\u052F\u1E00-\u1FFF\u200E]/;

type Scan = { first: 'rtl' | 'ltr' | null; rtl: boolean };

function scan(node: React.ReactNode, s: Scan): void {
  if (node === null || node === undefined || typeof node === 'boolean') return;
  if (typeof node === 'string' || typeof node === 'number') {
    for (const ch of String(node)) {
      const r = RTL_LETTER.test(ch);
      if (r) s.rtl = true;
      if (s.first === null) {
        if (r || RTL_MARK.test(ch)) s.first = 'rtl';
        else if (LTR_STRONG.test(ch)) s.first = 'ltr';
      }
      if (s.first !== null && s.rtl) return;
    }
    return;
  }
  if (Array.isArray(node)) { for (const c of node) scan(c, s); return; }
  if (React.isValidElement(node)) scan((node.props as { children?: React.ReactNode }).children, s);
}

/** A line (a Text's children, nested text included) that holds right-to-left letters and starts with a Latin one. */
export function needsRtlLead(children: React.ReactNode): boolean {
  const s: Scan = { first: null, rtl: false };
  scan(children, s);
  return s.first === 'ltr' && s.rtl;
}
