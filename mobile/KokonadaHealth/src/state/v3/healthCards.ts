// The two body-data cards of the vault and of the connections (prototype SC-vault): what each source is now, what it may
// see, and when a reading of it was last taken. Words and buttons are the screens'; nothing here is sent or logged.
import type { AppState } from './appStore';

/** A paired strap that gave readings in this run of the app and has been silent this long has lost its link (it sends about once a second). */
export const STRAP_LOST_MS = 60_000;

/** DEC-212: the only two things the app reads from Health Connect. */
export type HcSeen = 'heartRate' | 'restingHeartRate';
export type HcCardState = 'unsupported' | 'notInstalled' | 'needsUpdate' | 'notConnected' | 'partial' | 'connected' | 'lost' | 'withdrawing';
export type StrapCardState = 'unsupported' | 'notConnected' | 'searching' | 'notFound' | 'connected' | 'lost' | 'needsPermission' | 'withdrawing';
export type HealthCards = {
  /** `canSee` is empty for `partial`: which of the two was allowed is not known. */
  hc: { state: HcCardState; canSee: HcSeen[]; lastReadAt: number | null };
  strap: { state: StrapCardState; name: string | null; lastReadAt: number | null };
};

/**
 * MB-799: what may be said of the consent to the body readings, for the export sheet and the vault. `owed`: withdrawn here, not
 * on the server yet. `unknown` claims nothing: the server was not reached, or it holds a consent to an older wording.
 */
export type BodyConsent = 'granted' | 'owed' | 'withdrawn' | 'none' | 'unknown';
export function bodyConsent(s: Pick<AppState, 'grantId' | 'withdrawPending' | 'consentRecord' | 'wdHeld' | 'bgNote'>): BodyConsent {
  if (s.grantId) return 'granted';
  if (s.withdrawPending !== null) return 'owed';
  if (s.wdHeld !== null || s.bgNote !== null) return 'withdrawn';
  return s.consentRecord === 'granted' ? 'unknown' : s.consentRecord;
}

type Of = Pick<AppState, 'device' | 'grantId' | 'withdrawPending' | 'liveHr' | 'pulse'>;

export function healthCards(s: Of, nowMs: number): HealthCards {
  const d = s.device;
  const strapState = (): StrapCardState => {
    if (s.withdrawPending) return 'withdrawing';
    if (d.strap.state === 'searching') return 'searching';
    if (d.strap.name !== null) {
      if (d.strapBlocked) return 'needsPermission';
      return d.strapSeenAt !== null && nowMs - d.strapSeenAt > STRAP_LOST_MS ? 'lost' : 'connected';
    }
    return d.strap.state === 'idle' ? 'notConnected' : d.strap.state;
  };
  const hcState = (): HcCardState => {
    if (d.hcAvailability === 'unsupported' || d.hcAvailability === 'notInstalled' || d.hcAvailability === 'needsUpdate') return d.hcAvailability;
    if (s.withdrawPending) return 'withdrawing';
    if (d.hcGrant === 'all') return 'connected';
    if (d.hcGrant === 'partial') return 'partial';
    return d.hcLost ? 'lost' : 'notConnected';
  };
  /** The newest reading of one source: this phone's own, or the one the server holds (H-26). Only with the consent. */
  const last = (source: 'health_connect' | 'ble_strap'): number | null => {
    if (!s.grantId || s.withdrawPending) return null;
    const own = source === 'ble_strap' ? d.strapSeenAt : s.liveHr?.source === source ? s.liveHr.at : null;
    const b = s.pulse.data?.body;
    const held = b?.source === source && b.sampleAt ? Date.parse(b.sampleAt) : NaN;
    const all = [own, held].filter((t): t is number => t !== null && Number.isFinite(t) && t <= nowMs);
    return all.length ? Math.max(...all) : null;
  };
  const hc = hcState();
  return {
    hc: { state: hc, canSee: hc === 'connected' ? ['heartRate', 'restingHeartRate'] : [], lastReadAt: last('health_connect') },
    strap: { state: strapState(), name: d.strap.name, lastReadAt: last('ble_strap') },
  };
}
