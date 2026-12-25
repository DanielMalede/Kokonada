// The toast on a three-button phone (prototype :192, checklist 17): the board's and genesis's toast is placed from the bottom
// (inline bottom 236), so it rises 48 like every such element; the Toast primitive itself rises 40 with the tab bar, which the
// root's place adds 8 to. Elsewhere the toast rises 40 with the tab bar and stays over the lifted mini player (94 + 40 + 58 = 192).
import { navLift } from '../../../design/pg/components/metrics';
import { toastPlace } from '../PebbleRoot';

const drawn = (p: { top: number } | { bottom: number }, nav: number) => ('bottom' in p ? { bottom: p.bottom + navLift(nav) } : p);

describe('the toast and the navigation bar', () => {
  it('board and genesis: 236 + 48 with three buttons, 236 with a gesture bar', () => {
    expect(drawn(toastPlace('session', false, false, 48), 48)).toEqual({ bottom: 236 + 48 });
    expect(drawn(toastPlace('genesis', false, false, 48), 48)).toEqual({ bottom: 236 + 48 });
    expect(drawn(toastPlace('session', false, false, 24), 24)).toEqual({ bottom: 236 });
  });
  it('elsewhere it rises with the tab bar and stays over the lifted mini player', () => {
    const d = drawn(toastPlace('archive', false, false, 48), 48) as { bottom: number };
    expect(d.bottom).toBe(166 + 40);
    expect(d.bottom).toBeGreaterThanOrEqual(94 + 40 + 58);
  });
  it('a toast under the top edge does not move', () => {
    expect(toastPlace('playing', false, false, 48)).toEqual({ top: 104 });
    expect(toastPlace('session', true, false, 48)).toEqual({ top: 64 });
  });
});
