// The deep-link hold (B1 P1 charter §4 LINK, invariant 11; §16: time to live 15 min, debounce 2 s; T2).
// A link is held for the session's uid, delivered once, only on connect or main. A link carrying a
// token-like parameter is dropped (no credential in a URL). Pure: the clock is passed in.

export const LINK_TTL_MS = 15 * 60_000;
export const LINK_DEBOUNCE_MS = 2000;

const TOKEN_LIKE = /(^|[?&#])(token|access_token|refresh_token|id_token|code|ct|jwt|auth|session)=/i;

/** Our own scheme only, with no token-like parameter. */
export function acceptLink(url: string): boolean {
  if (typeof url !== 'string' || !/^kokonada:\/\//i.test(url)) return false;
  return !TOKEN_LIKE.test(url);
}

/** An `error=` link: told on main as shell.link.notConnected until its page handles it. */
export function isErrorLink(url: string): boolean {
  return /[?&]error=/.test(url);
}

export interface LinkClock {
  readonly at: number;
}

export function createLinkGate(now: () => number) {
  let last: { url: string; at: number } | null = null;
  return {
    /** True when this url is new (not a repeat within the debounce). */
    admit(url: string): boolean {
      const t = now();
      if (last && last.url === url && t - last.at < LINK_DEBOUNCE_MS) return false;
      last = { url, at: t };
      return true;
    },
    /** True while a link received at `at` is still deliverable. */
    fresh(at: number): boolean {
      const age = now() - at;
      return age >= 0 && age <= LINK_TTL_MS;
    },
  };
}
