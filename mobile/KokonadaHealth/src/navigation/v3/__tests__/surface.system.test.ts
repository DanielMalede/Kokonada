// The system lane's screens (prototype SCN.crash / update / down = [195, 300, 84, 1], :900) stand on the contract's appLock
// placement, which has the same numbers, and are neutral like every entry screen (ENTRY_SCR :901).
import { isNeutralScreen, placementFor } from '../../../design/pg/surface/screens';
import { surfaceScreenOf } from '../surface';

describe('the system screens on the surface', () => {
  it.each(['down', 'update', 'crash'] as const)('%s is appLock: [195, 300, 84, 1], neutral', (s) => {
    expect(surfaceScreenOf(s)).toBe('appLock');
    expect(placementFor(surfaceScreenOf(s), 390, 844)).toEqual({ cx: 195, cy: 300, r: 84, opacity: 1 });
    expect(isNeutralScreen(surfaceScreenOf(s))).toBe(true);
  });
});
