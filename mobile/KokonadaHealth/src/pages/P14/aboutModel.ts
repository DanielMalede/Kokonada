// P14's pure logic (B3 P14 spec §2–§4; charter §3–§4). No React and no notices import: the licence data is passed in,
// so the notices module loads only when P14.licences opens (RA-123).

import type { AboutPort, OpenResult } from '../../app/ports/about.ts';
import type { LegalDocName } from '../../app/ports/shell.ts';
import type { TextScript } from '../../design/v2/components/Text/Text.tsx';
import type { NativeNotice } from './licences/nativeNotices.ts';

/** The copy locale's script: Hebrew for he, Latin for every other locale (en, the pseudo-locale). */
export function scriptOf(locale: string): TextScript {
  return locale === 'he' ? 'hebrew' : 'latin';
}

export type LegalRowId = LegalDocName | 'webDeletion';
export interface LegalRow {
  readonly id: LegalRowId;
  /** link: shown and pressable; held: a ReservedSlot at the row's height (M4, CMP-082). */
  readonly state: 'link' | 'held';
}

/** The legal rows in order: each document once bundled (regulatory P14-M5), web deletion once hosted (CMP-082). */
export function legalRows(port: AboutPort): readonly LegalRow[] {
  return [
    { id: 'privacy', state: port.legalDocBundled('privacy') ? 'link' : 'held' },
    { id: 'terms', state: port.legalDocBundled('terms') ? 'link' : 'held' },
    { id: 'webDeletion', state: port.webDeletionUrl === null ? 'held' : 'link' },
  ];
}

/** The Garmin trademark line: only while a Garmin surface ships with the official tile (CA-B3W2-04), or in the lab. */
export function showsGarmin(port: AboutPort, lab: boolean): boolean {
  return lab || port.garminSurface();
}

/** Which failed-open line shows: the mail's (about.mail.none) and the web link's (about.link.openFailed). */
export interface OpenState {
  readonly mail: boolean;
  readonly webDeletion: boolean;
}
export const initialOpenState: OpenState = { mail: false, webDeletion: false };
export interface OpenEvent {
  readonly target: keyof OpenState;
  readonly result: OpenResult;
}

export function openReducer(state: OpenState, event: OpenEvent): OpenState {
  const failed = !event.result.ok;
  return state[event.target] === failed ? state : { ...state, [event.target]: failed };
}

const COPYRIGHT_LINE = /^(?:copyright\b|\(c\)|©)/i;
/** A statement, not licence prose: it carries a year or a copyright sign ("copyright statement(s)." does not). */
const STATEMENT = /\b(?:19|20)\d{2}\b|\(c\)|©/i;

/** Every line of a licence text that states a copyright, trimmed, in order (the Sheet's lines above the text). */
export function copyrightLines(text: string): readonly string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => COPYRIGHT_LINE.test(l) && STATEMENT.test(l));
}

const RULE_LINE = /^[\s\-=_*~.]{3,}$/;
/** A short heading in capitals ("PREAMBLE"): letters, digits and a little punctuation, no lowercase. */
const CAPS_HEADING = /^(?=.*[A-Z])[A-Z0-9][A-Z0-9 .,:;'&()/-]{0,38}$/;

/**
 * The Sheet's licence text as flowing paragraphs (B3 P14 review: the texts are hard-wrapped at ~70 columns, which reflows
 * raggedly at phone width). A blank line ends a paragraph; a single newline joins into a space; a rule line (----) and a
 * short capitals heading stand alone. The copyright lines the Sheet already shows above are dropped from the text, once each,
 * so a statement is not said twice. Words are never changed.
 */
export function licenceParagraphs(text: string, shownCopyright: readonly string[] = []): readonly string[] {
  const pending = [...shownCopyright];
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => {
      const at = pending.indexOf(line.trim());
      if (at < 0) return true;
      pending.splice(at, 1);
      return false;
    });
  const out: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length > 0) out.push(current.join(' '));
    current = [];
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    const standsAlone = line !== '' && (RULE_LINE.test(line) || (CAPS_HEADING.test(line) && current.length === 0 && /[a-z]/.test((lines[i + 1] ?? '').trim()) && (i === 0 || lines[i - 1].trim() === '' || RULE_LINE.test(lines[i - 1].trim()))));
    if (line === '') {
      flush();
    } else if (standsAlone) {
      flush();
      out.push(line);
    } else {
      current.push(line);
    }
  });
  flush();
  return out;
}

const OPERATED_BY = /^(.+?),\s*(?:operated by|בהפעלת)\s+(.+?)\.?$/i;

/**
 * The operator line, or null when it only says the product runs itself ("Kokonada, operated by Kokonada."): the line is shown
 * only when a distinct operator name exists.
 */
export function operatorLine(text: string): string | null {
  const m = OPERATED_BY.exec(text.trim());
  if (m !== null && m[1].trim().toLowerCase() === m[2].trim().toLowerCase()) return null;
  return text;
}

/** One generated notice (notices.generated.ts's PackageNotice), as this module reads it. */
export interface GeneratedNotice {
  readonly name: string;
  readonly version: string;
  readonly licence: string;
  readonly text: number;
}

/** A native entry's full text: its own, or its copyright lines over the canonical text it cites. */
export function nativeText(notice: NativeNotice, templates: Readonly<Record<string, string>>): string {
  if (notice.template === null) return [...notice.copyright, '', notice.text ?? ''].join('\n').trim();
  const template = templates[notice.template];
  if (template === undefined) throw new Error(`nativeText: no canonical text for ${notice.template}`);
  const lines = notice.copyright.join('\n');
  return template.includes('Copyright (c) {holder}') ? template.replace('Copyright (c) {holder}', lines) : `${lines}\n\n${template}`;
}

export interface LicenceRow {
  readonly key: string;
  readonly name: string;
  readonly version: string | null;
  readonly licence: string;
  readonly copyright: readonly string[];
  readonly text: string;
}
export type LicenceSectionId = 'fonts' | 'packages' | 'native';
export interface LicenceSection {
  readonly id: LicenceSectionId;
  readonly data: readonly LicenceRow[];
}

export interface LicenceInputs {
  readonly fonts: readonly GeneratedNotice[];
  readonly packages: readonly GeneratedNotice[];
  readonly texts: readonly string[];
  readonly native: readonly NativeNotice[];
  readonly templates: Readonly<Record<string, string>>;
}

/** The three sections of P14.licences (spec §2): fonts, packages, Android libraries, each in its source's order. */
export function buildLicenceSections(inputs: LicenceInputs): readonly LicenceSection[] {
  const generated = (prefix: string, list: readonly GeneratedNotice[]): LicenceRow[] =>
    list.map((n) => {
      const text = inputs.texts[n.text];
      if (text === undefined) throw new Error(`buildLicenceSections: ${n.name}@${n.version} indexes no text`);
      return { key: `${prefix}:${n.name}@${n.version}`, name: n.name, version: n.version, licence: n.licence, copyright: copyrightLines(text), text };
    });
  const native = inputs.native.map((n): LicenceRow => {
    const text = nativeText(n, inputs.templates);
    return { key: `native:${n.name}`, name: n.name, version: n.version, licence: n.licence, copyright: n.copyright, text };
  });
  return [
    { id: 'fonts', data: generated('font', inputs.fonts) },
    { id: 'packages', data: generated('npm', inputs.packages) },
    { id: 'native', data: native },
  ];
}
