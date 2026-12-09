// The policy-changed notice's rule (B1 P1 charter §2 C10, items 92, 96 and 97; RA-168): pure and total.
// S is the server's version (from /me or the exchange, memory only), B the bundled privacy document's
// version, L the per-account key (the last version whose notice the person dismissed).
//   show when S and B are positive integers, S > B, and L is absent or S > L;
//   otherwise nothing: S equal to B, S below B (a rollback), S absent, null or malformed, B null, S <= L.
// A malformed L reads as absent, which fails toward showing.

const positiveInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

export interface PolicyInputs {
  readonly server: unknown;
  readonly bundled: number | null;
  readonly dismissed: unknown;
}

export function shouldShowPolicyNotice({ server, bundled, dismissed }: PolicyInputs): boolean {
  if (!positiveInt(server) || !positiveInt(bundled) || server <= bundled) return false;
  return !positiveInt(dismissed) || server > dismissed;
}

/** A stored key value as an integer, or null when absent or malformed. */
export function readDismissed(raw: string | null | undefined): number | null {
  if (typeof raw !== 'string' || !/^\d{1,9}$/.test(raw)) return null;
  const n = Number(raw);
  return positiveInt(n) ? n : null;
}
