// The board's Spotify strip (prototype WELL :337, :520, :530): the states the store really knows, and what the main button does
// meanwhile. "No Premium" and "playing on another device" are in the prototype's WELL but the store has no such state yet
// (request filed in design-r3/requests.md), so they are not drawn here.
import type { StrKey } from '../../../i18n/v3/t';
import type { DeviceView } from '../../../state/v3/appStore';

export type WellKind = 'expired' | 'none' | 'missing';
export type WellAction = 'connect' | 'getApp';
export type Well = { kind: WellKind; text: StrKey; button: StrKey; action: WellAction };

const WELLS: Record<WellKind, Well> = {
  expired: { kind: 'expired', text: 'well.expired', button: 'well.expired.btn', action: 'connect' },
  none: { kind: 'none', text: 'well.none', button: 'well.none.btn', action: 'connect' },
  missing: { kind: 'missing', text: 'well.missing', button: 'well.missing.btn', action: 'getApp' },
};

type SpotifyDevice = Pick<DeviceView, 'spotify' | 'spotifyInstalled'>;

/** The strip's state; null while Spotify is fine or not yet known ('unknown' and a null install flag before the device is read, so
 *  nothing flickers on a cold start). */
export function wellOf(d: SpotifyDevice): Well | null {
  if (d.spotify === 'expired') return WELLS.expired;
  if (d.spotify === 'not_connected' || d.spotify === 'revoked') return WELLS.none;
  if (d.spotify === 'connected' && d.spotifyInstalled === false) return WELLS.missing;
  return null;
}

/** The main button builds only while Spotify can play (prototype :530 ok); until the device is read it is taken as fine. */
export const spotifyReady = (d: SpotifyDevice): boolean => wellOf(d) === null;

/** The strip's measures (prototype :530): radius 16, padding 4/12, 12 px text at 1.3, a 40 dp button, 48 dp at least. */
export const WELL = { radius: 16, padY: 4, padX: 12, minHeight: 48, buttonHeight: 40, gap: 8, basis: 220, textSize: 12, textLine: 1.3 } as const;
