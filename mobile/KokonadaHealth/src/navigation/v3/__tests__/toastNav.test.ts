// The toast on a three-button phone (prototype :192, checklist 17): the board's and genesis's toast is placed from the bottom
// (inline bottom 236), so it rises 48 like every such element (body.nav3 .ab[style*="bottom:"]). Elsewhere its 166 comes from its
// class (:85), which that rule does not match, so it stays (UI-1158; the first version raised it 40 with the tab bar, which the
// prototype does not do). The Toast part itself adds nothing: the root says where it stands.
import { toastPlace } from '../PebbleRoot';

describe('the toast and the navigation bar', () => {
  it('board and genesis: 236 + 48 with three buttons, 236 with a gesture bar', () => {
    expect(toastPlace('session', false, false, 48)).toEqual({ bottom: 236 + 48 });
    expect(toastPlace('genesis', false, false, 48)).toEqual({ bottom: 236 + 48 });
    expect(toastPlace('session', false, false, 24)).toEqual({ bottom: 236 });
  });
  it('elsewhere it stands at 166 on every phone', () => {
    expect(toastPlace('archive', false, false, 48)).toEqual({ bottom: 166 });
    expect(toastPlace('archive', false, false, 24)).toEqual({ bottom: 166 });
  });
  it('a toast under the top edge does not move', () => {
    expect(toastPlace('playing', false, false, 48)).toEqual({ top: 104 });
    expect(toastPlace('session', true, false, 48)).toEqual({ top: 64 });
  });
});
