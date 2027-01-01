// S-04: after PAUSE_END_MIN (P-11) paused, the phone ends the set with reason pause_timeout; resuming in time
// cancels it, and set_playback reports each change.
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { createAppStore } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';
import { PAUSE_END_MIN } from '../../../app/params';

async function playing() {
  const srv = new FakeServer();
  const store = createAppStore({
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'd'),
    player: new FakePlayer(),
  });
  await store.getState().boot();
  store.getState().tapPlate({ x: 0.2, y: 0.2 });
  await store.getState().makeSet();
  for (let i = 0; i < 5; i++) await jest.advanceTimersByTimeAsync(0);
  return { srv, s: () => store.getState() };
}

describe('app store — pause timeout (S-04)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('paused for PAUSE_END_MIN ends the set as pause_timeout', async () => {
    const { srv, s } = await playing();
    expect(s().set.phase).toBe('playing');
    await s().pause();
    expect(srv.log.filter((l) => l.event === 'set_playback').map((l) => l.payload.state)).toEqual(['paused']);
    await jest.advanceTimersByTimeAsync(PAUSE_END_MIN * 60_000 - 1);
    expect(s().set.phase).toBe('playing');
    await jest.advanceTimersByTimeAsync(1);
    expect(srv.log.filter((l) => l.event === 'set_end').map((l) => l.payload.reason)).toEqual(['pause_timeout']);
    expect(s().set.phase).toBe('ended');
  });

  it('resuming in time cancels it', async () => {
    const { srv, s } = await playing();
    await s().pause();
    await jest.advanceTimersByTimeAsync(PAUSE_END_MIN * 60_000 - 1000);
    await s().resume();
    await jest.advanceTimersByTimeAsync(PAUSE_END_MIN * 60_000);
    expect(srv.log.filter((l) => l.event === 'set_end')).toHaveLength(0);
    expect(s().set.phase).toBe('playing');
  });
});
