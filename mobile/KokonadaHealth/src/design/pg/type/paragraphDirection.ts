// UI-1174: the direction of each paragraph of a Text on Android. React Native's Android text layer builds a StaticLayout with no
// text direction of its own (TextLayoutManager sets none; StaticLayout.Builder's default is TextDirectionHeuristics.FIRSTSTRONG_LTR,
// applied to each paragraph between line breaks) and drops the `writingDirection` style (TextAttributeProps:
// TA_KEY_BEST_WRITING_DIRECTION -> {}). So a Hebrew paragraph that starts with a Latin word ("Kokonada בוחרת", "Spotify מחוברת", a
// strap's name) is drawn left to right. A right-to-left mark (U+200F), a strong right-to-left character with no glyph, at the start
// of such a paragraph makes its first strong character right to left. It is added to what is drawn, never to what is stored.
//
// Isolates (RA-A30): AOSP's TextDirectionHeuristics.FirstStrong.checkRtl counts the opening isolates (U+2066-U+2068) and their PDI
// (U+2069) and reads only the characters outside them, so "⁨דניאל⁩ Spotify מחוברת" is a Latin-first paragraph to Android. The rule
// reads it so too; and because a version that read into isolates would call "⁨Polar H10⁩ · לפני 4 דק׳" Latin-first, a paragraph is
// marked when either reading finds a Latin letter first. With the isolates skipped, a paragraph whose only right-to-left letters
// stand inside one ("⁨דניאל⁩ · 12") has no strong letter at all, and Android then falls back to left to right: it is marked too
// (RA-A36). A mark where none was needed changes nothing that is drawn.
//
// Only a paragraph that holds right-to-left letters is marked: one with none (a time, a code, an e-mail address, a track title on
// its own) keeps the direction of its own letters. A text with no right-to-left letter at all is not read further (RA-A31).
import React from 'react';

export const RLM = '\u200F';

const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
const PARAGRAPH = /\n|\u2029/;
const isRtlStrong = (c: number) => (c >= 0x0590 && c <= 0x08ff) || (c >= 0xfb1d && c <= 0xfdff) || (c >= 0xfe70 && c <= 0xfefc) || c === 0x200f || c === 0x061c;
const isLtrStrong = (c: number) => (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || c === 0xaa || c === 0xb5 || c === 0xba
  || (c >= 0xc0 && c <= 0x2b8 && c !== 0xd7 && c !== 0xf7) || (c >= 0x370 && c <= 0x52f) || (c >= 0x1e00 && c <= 0x1fff) || c === 0x200e;
const OPENS_ISOLATE = (c: number) => c >= 0x2066 && c <= 0x2068;
const PDI = 0x2069;

function textOf(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement(node)) return textOf((node.props as { children?: React.ReactNode }).children);
  return '';
}

/** The first strong direction Android finds in a paragraph, or null when it finds none. */
function firstStrong(p: string, skipIsolates: boolean): 'ltr' | 'rtl' | null {
  let open = 0;
  for (let i = 0; i < p.length; i += 1) {
    const c = p.codePointAt(i) as number;
    if (c > 0xffff) i += 1;
    if (skipIsolates && OPENS_ISOLATE(c)) { open += 1; continue; }
    if (skipIsolates && c === PDI) { if (open > 0) open -= 1; continue; }
    if (open > 0) continue;
    if (isRtlStrong(c)) return 'rtl';
    if (isLtrStrong(c)) return 'ltr';
  }
  return null;
}

const paragraphNeeds = (p: string) => RTL_LETTER.test(p) && (firstStrong(p, true) !== 'rtl' || firstStrong(p, false) === 'ltr');

/** The first paragraph of a line (a Text's children, nested text included) holds right-to-left letters and starts Latin. */
export function needsRtlLead(children: React.ReactNode): boolean {
  const text = textOf(children);
  if (!RTL_LETTER.test(text)) return false;
  return paragraphNeeds(text.split(PARAGRAPH)[0]);
}

/**
 * The children as they are to be drawn in a right-to-left app: a right-to-left mark at the start of each paragraph that needs one.
 * The same children, by reference, when none does.
 */
export function withRtlLeads(children: React.ReactNode): React.ReactNode {
  const text = textOf(children);
  if (!RTL_LETTER.test(text)) return children;
  const needs = text.split(PARAGRAPH).map(paragraphNeeds);
  if (!needs.some(Boolean)) return children;
  let para = 0;
  let atStart = true;
  const mark = (s: string): string => {
    let out = '';
    for (const ch of s) {
      if (atStart) { if (needs[para]) out += RLM; atStart = false; }
      out += ch;
      if (ch === '\n' || ch === '\u2029') { para += 1; atStart = true; }
    }
    return out;
  };
  const rebuild = (node: React.ReactNode): React.ReactNode => {
    if (node === null || node === undefined || typeof node === 'boolean') return node;
    if (typeof node === 'string' || typeof node === 'number') return mark(String(node));
    if (Array.isArray(node)) return React.Children.toArray(node).map(rebuild);
    if (React.isValidElement(node)) {
      const own = (node.props as { children?: React.ReactNode }).children;
      return own === undefined ? node : React.cloneElement(node, undefined, rebuild(own));
    }
    return node;
  };
  return rebuild(children);
}
