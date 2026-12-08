// RA-111: the strap's advertised name is data from any radio nearby. Before it is shown it is sanitised: control,
// format and bidi characters stripped, whitespace collapsed, capped at 32 characters (code points, so a surrogate pair is
// never split), and shown isolated (CMP-130), so it can never reorder the row around it. Explicit ranges, no \p{...},
// so Hermes and jest read it alike; written as escapes, so no invisible character sits in this source.

export const DEVICE_NAME_MAX = 32;

// C0 and C1 controls; the soft hyphen; the Arabic letter mark; the Mongolian vowel separator; zero-width and the
// directional marks (200B-200F); the line and paragraph separators, embeddings and overrides (2028-202E); word joiner
// to the isolates and the deprecated format controls (2060-206F); the BOM; the interlinear annotation controls.
const STRIP = new RegExp(
  '[\\u0000-\\u001F\\u007F-\\u009F\\u00AD\\u061C\\u180E\\u200B-\\u200F\\u2028-\\u202E\\u2060-\\u206F\\uFEFF\\uFFF9-\\uFFFB]',
  'g',
);

/** The name to show, or null when nothing printable is left. */
export function sanitizeDeviceName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(STRIP, '').replace(/\s+/g, ' ').trim();
  if (cleaned === '') return null;
  return Array.from(cleaned).slice(0, DEVICE_NAME_MAX).join('').trim();
}

const FSI = String.fromCharCode(0x2068);
const PDI = String.fromCharCode(0x2069);

/** A name in its own bidi run (first-strong isolate, then pop). */
export function isolateName(name: string): string {
  return `${FSI}${name}${PDI}`;
}
