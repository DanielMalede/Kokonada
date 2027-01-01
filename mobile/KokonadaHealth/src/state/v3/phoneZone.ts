/** The IANA name of the zone the phone is in now (data-model.md D-01 `tz`, MB-666); null when the phone gives none. */
export function phoneZone(): string | null {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; }
}
