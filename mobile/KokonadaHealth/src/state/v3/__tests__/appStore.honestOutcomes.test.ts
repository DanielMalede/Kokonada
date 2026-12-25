// No false success (#378 reviews: SEC-378-6, designer must-fix 4, the pause/resume row): every answer the person
// gives is reported as saved only when the server said so, and a refused erasure request or a player that did not
// answer is shown, never swallowed. Against the stateful fake server and player.
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { createAppStore, type AppServices } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';

const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function setup() {
  const srv = new FakeServer();
  const player = new FakePlayer();
  const svc: AppServices = {
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player, now: () => new Date('2026-12-17T10:00:00.000Z'),
  };
  const store = createAppStore(svc);
  await store.getState().boot();
  const s = () => store.getState();
  const toEnded = async () => {
    s().tapPlate({ x: 0.35, y: -0.6 });
    await s().makeSet();
    await flush();
    await s().endSet('user_stopped');
  };
  return { srv, player, s, toEnded };
}

describe('the end-of-set answers are "saved" only when the server kept them (designer 4)', () => {
  it('fit "yes" refused: no "saved" toast, a "not saved" line instead', async () => {
    const env = await setup();
    await env.toEnded();
    env.srv.failAnswers = true;
    await env.s().answerFit('yes');
    expect(env.s().toast?.key).toBe('end.notSaved');
  });

  it('reasons refused: no "saved" toast, a "not saved" line instead', async () => {
    const env = await setup();
    await env.toEnded();
    await env.s().answerFit('partial');
    env.s().toggleReason('too_soft');
    env.srv.failAnswers = true;
    await env.s().saveReasons();
    expect(env.s().toast?.key).toBe('end.notSaved');
  });

  it('"how is it now" refused: no "saved with this moment" toast', async () => {
    const env = await setup();
    await env.toEnded();
    await env.s().answerFit('partial');
    await env.s().skipReasons();
    env.s().startAfter();
    env.s().tapPlate({ x: 0.1, y: 0.2 });
    env.srv.failAnswers = true;
    await env.s().saveAfter();
    expect(env.s().toast?.key).toBe('end.notSaved');
  });

  it('skipping the reasons refused: the person is told it was not saved', async () => {
    const env = await setup();
    await env.toEnded();
    await env.s().answerFit('partial');
    env.srv.failAnswers = true;
    await env.s().skipReasons();
    expect(env.s().toast?.key).toBe('end.notSaved');
  });

  it('accepted: the "saved" toasts as before', async () => {
    const env = await setup();
    await env.toEnded();
    await env.s().answerFit('yes');
    expect(env.s().toast?.key).toBe('end.savedLearn');
  });
});

describe('the learned reset (H-11, an erasure request) never fails silently (SEC-378-6)', () => {
  it('refused by the server: an error toast, the rows kept on the screen', async () => {
    const env = await setup();
    env.srv.learned = { facets: [{ facetKey: 'style:jazz', copyKey: 'learned.row.unknown', fromMoments: 3, fromAnswers: 1, fromHeart: false }], resetAt: null };
    await env.s().loadLearned();
    env.s().openSheet({ kind: 'why' });
    env.srv.failLearnedReset = true;
    await env.s().resetLearned();
    expect(env.s().toast?.key).toBe('lrnreset.failed');
    expect(env.s().learned.facets).toHaveLength(1);
  });

  it('a client-side refusal (the old CLIENT_UNSUPPORTED) is an error toast too', async () => {
    const srv = new FakeServer();
    const refusing = { request: async () => ({ ok: false as const, code: 'CLIENT_UNSUPPORTED', error: 'CLIENT_UNSUPPORTED' }) };
    const store = createAppStore({
      set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
      moments: new MomentsApi(srv.http), learned: new LearnedApi(refusing as never), consent: new ConsentClient(srv.http, () => 'd'),
      player: new FakePlayer(),
    });
    await store.getState().boot();
    await store.getState().resetLearned();
    expect(store.getState().toast?.key).toBe('lrnreset.failed');
  });
});

describe('pause and resume: a player that did not answer is shown, never an unhandled rejection (designer row)', () => {
  it('pause rejected: resolves, the set stays playing on the phone, nothing sent as paused, a toast says so', async () => {
    const env = await setup();
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    await env.s().makeSet();
    await flush();
    expect(env.s().set.phase).toBe('playing');
    env.player.controlsFail = true;
    await expect(env.s().pause()).resolves.toBeUndefined();
    expect(env.s().player.playing).toBe(true);
    expect(env.srv.log.filter((l) => l.event === 'set_playback')).toEqual([]);
    expect(env.s().toast?.key).toBe('play.noControl');
  });

  it('resume rejected: resolves and a toast says so', async () => {
    const env = await setup();
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    await env.s().makeSet();
    await flush();
    await env.s().pause();
    env.player.controlsFail = true;
    await expect(env.s().resume()).resolves.toBeUndefined();
    expect(env.s().player.playing).toBe(false);
    expect(env.s().toast?.key).toBe('play.noControl');
  });
});
