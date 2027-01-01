// UI-1001: the store keeps the mean of the points as they leave the board (the last one undone, cleared, saved), and forgets it
// with everything else of the person's when they sign out or another account comes in (wipeLocal).
import { harness } from '../../../app/ui/__tests__/__fixtures__/harness';
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';

describe('lastMood', () => {
  it('starts empty, and a tap alone does not set it', async () => {
    const h = await harness();
    expect(h.s().lastMood).toBeNull();
    h.s().tapPlate({ x: 0.4, y: -0.2 });
    expect(h.s().lastMood).toBeNull();
  });
  it('undoing the last point keeps its mood', async () => {
    const h = await harness();
    h.s().tapPlate({ x: 0.4, y: -0.2 });
    h.s().undo();
    expect(h.s().taps).toHaveLength(0);
    expect(h.s().lastMood).toEqual({ x: 0.4, y: -0.2 });
  });
  it('clearing keeps the mean of the points', async () => {
    const h = await harness();
    h.s().tapPlate({ x: 0.4, y: 0.2 });
    h.s().tapPlate({ x: 0.0, y: -0.6 });
    h.s().clear();
    const m = h.s().lastMood!;
    expect(m.x).toBeCloseTo(0.2);
    expect(m.y).toBeCloseTo(-0.2);
  });
  it('saving the moment keeps it', async () => {
    const h = await harness();
    h.s().tapPlate({ x: -0.3, y: 0.3 });
    await h.s().saveMoment();
    expect(h.s().lastMood).toEqual({ x: -0.3, y: 0.3 });
  });
  it('signing out forgets it', async () => {
    const h = await accountHarness({ signedIn: 'uA', local: new FakeLocal() });
    h.s().tapPlate({ x: -0.3, y: 0.3 });
    h.s().clear();
    expect(h.s().lastMood).not.toBeNull();
    await h.s().signOut();
    expect(h.s().session).toBeNull();
    expect(h.s().lastMood).toBeNull();
  });
});
