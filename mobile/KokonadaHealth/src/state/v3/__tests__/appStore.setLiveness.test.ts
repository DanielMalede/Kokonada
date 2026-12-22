// The set stays honest about what is really playing (#378 resilience review RA-1, RA-2, RA-4, RA-9, RA-11, RA-12,
// RA-13 and the related rows): every way a set can stop or fail is reflected on the phone, and nothing is lost or
// duplicated on the wire. Over the stateful fake server and player.
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { createAppStore, type AppServices } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';

const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function setup(opts: ConstructorParameters<typeof FakeServer>[0] = {}, over: Partial<AppServices> = {}) {
  const srv = new FakeServer(opts);
  const player = new FakePlayer();
  const svc: AppServices = {
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player, now: () => new Date('2026-12-17T10:00:00.000Z'), ...over,
  };
  const store = createAppStore(svc);
  await store.getState().boot();
  const s = () => store.getState();
  const build = async () => { s().tapPlate({ x: 0.35, y: -0.6 }); await s().makeSet(); await flush(); };
  return { srv, player, store, s, build, svc };
}

describe('RA-1: Spotify could not start the music', () => {
  it('the set is "failed" with no_provider (never "the music is starting" forever); "back to the board" leaves it', async () => {
    const env = await setup();
    env.player.refuse = true;
    await env.build();
    expect(env.s().set.phase).toBe('failed');
    expect(env.s().set.failure).toBe('no_provider');
    env.s().backToBoard();
    expect(env.s().set.phase).toBe('idle');
    expect(env.s().screen).toBe('session');
  });

  it('a retry after Spotify was opened builds again and plays', async () => {
    const env = await setup();
    env.player.refuse = true;
    await env.build();
    env.player.refuse = false;
    await env.s().retryBuild();
    await flush();
    expect(env.s().set.phase).toBe('playing');
  });

  it('"back to the board" from a set that is ready but not yet playing leaves it too', async () => {
    const env = await setup();
    const play = env.player.play.bind(env.player);
    let release!: () => void;
    env.player.play = (u: string[]) => new Promise<boolean>((res) => { release = () => { void play(u).then(res); }; });
    await env.build();
    expect(env.s().set.phase).toBe('ready');
    env.s().backToBoard();
    expect(env.s().set.phase).toBe('idle');
    release();
    await flush();
    expect(env.s().set.phase).toBe('idle');
    expect(env.player.playing).toBe(false); // the late start is stopped: nothing plays for a set the phone left
  });
});
