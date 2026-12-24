// The home clock of a moment (prototype tzAway, L576 and L642): when the person's home zone is set and the phone is on another, a moment's
// time is read on the home clock and says so. The home zone is not in the state yet (requests.md: `homeTz`, an IANA zone or null), so it
// is read through one typed adapter; with none, nothing changes.
import { useApp } from '../../../app/AppContext';
import { awayFromHome, phoneZone } from './archiveModel';

/** The zone to read times on, or undefined when the phone's own clock is the right one. */
export function useHomeClock(): { tz: string | undefined; away: boolean } {
  const home = useApp((s) => (s as unknown as { homeTz?: string | null }).homeTz ?? null);
  const away = awayFromHome(home, phoneZone());
  return { tz: away && home ? home : undefined, away };
}
