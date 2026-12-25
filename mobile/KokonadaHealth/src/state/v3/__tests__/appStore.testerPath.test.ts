// The tester path end to end through the app store, against the stateful fake server and player:
// onboarding → taps → set → playing → steer → end of set → archive moment. Plus the build failure and the
// next-set rules (DEC-209) the prototype click tests pin (docs/build-plan/tests/fixB_t1.js dev1, dev7).
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { createAppStore, type AppServices } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';

const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

function setup(opts: ConstructorParameters<typeof FakeServer>[0] = {}) {
  const srv = new FakeServer(opts);
  const player = new FakePlayer();
  const services: AppServices = {
    set: new SetClient(srv.socket),
    plan: new PlanApi(srv.http),
    offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http),
    learned: new LearnedApi(srv.http),
    consent: new ConsentClient(srv.http, () => 'device-1'),
    player,
    now: () => new Date('2026-12-17T10:00:00.000Z'),
  };
  const store = createAppStore(services);
  return { srv, player, store, s: () => store.getState() };
}

async function toPlaying(env: ReturnType<typeof setup>) {
  const { store } = env;
  store.getState().tapPlate({ x: 0.35, y: -0.6 });
  await store.getState().makeSet();
  await flush();
}

describe('app store — the tester path', () => {
  it('boot loads the next-set draft and the feature flags, then the splash may leave', async () => {
    const env = setup({ hrOffers: true });
    expect(env.s().ready).toBe(false);
    await env.s().boot();
    expect(env.s().ready).toBe(true);
    expect(env.s().nextPlan?.planVersion).toBe(1);
    expect(env.s().features.hrOffers).toBe(true);
  });

  it('onboarding: three steps, then the board', async () => {
    const env = setup();
    await env.s().boot();
    env.s().go('onb');
    env.s().onbNext(); env.s().onbNext();
    expect(env.s().onbStep).toBe(2);
    env.s().onbNext();
    expect(env.s().screen).toBe('session');
    expect(env.s().firstRun).toBe(true);
  });

  it('tap → make a set → genesis → ready → first track plays → set_playing → playing screen', async () => {
    const env = setup();
    await env.s().boot();
    env.s().go('session');
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    const p = env.s().makeSet();
    expect(env.s().screen).toBe('genesis');
    await p;
    await flush();
    expect(env.player.uris).toHaveLength(5);
    expect(env.s().set.phase).toBe('playing');
    expect(env.s().screen).toBe('playing');
    expect(env.s().set.momentId).toEqual(expect.any(String));
    expect(env.srv.log.filter((l) => l.event === 'set_playing')).toHaveLength(1);
    expect(env.s().firstRun).toBe(false);
  });

  it('one-shot choices survive a failed build, a retry and the board; they are consumed only when the set plays', async () => {
    const env = setup({ failBuild: 'GENERIC' });
    await env.s().boot();
    await env.s().editPlan((p) => ({ ...p, oneShot: { styles: ['jazz'], noLearn: true } }));
    env.s().tapPlate({ x: 0.2, y: 0.2 });
    await env.s().makeSet();
    await flush();
    expect(env.s().set.phase).toBe('failed');
    expect(env.s().screen).toBe('genesis');
    env.s().backToBoard();
    expect(env.s().screen).toBe('session');
    expect(env.s().nextPlan?.oneShot).toEqual({ styles: ['jazz'], noLearn: true });
    await env.s().makeSet();
    await flush();
    expect(env.s().set.phase).toBe('failed');
    await env.s().saveWithoutMusic();
    expect(env.s().screen).toBe('session');
    expect(env.s().taps).toEqual([]);
    expect(env.s().toast?.key).toBe('toast.savedOnline');
    expect(env.s().nextPlan?.oneShot).toEqual({ styles: ['jazz'], noLearn: true });
    env.s().tapPlate({ x: 0.3, y: -0.5 });
    await env.s().makeSet();
    await flush();
    expect(env.s().set.phase).toBe('failed');
    env.srv.opts.failBuild = null;
    await env.s().retryBuild();
    await flush();
    expect(env.s().set.phase).toBe('playing');
    expect(env.s().set.plan).toMatchObject({ styles: ['jazz'], noLearn: true });
    expect(env.s().nextPlan?.oneShot).toEqual({ styles: null, noLearn: false });
    expect(env.srv.nextPlan.oneShot).toEqual({ styles: null, noLearn: false });
  });

  it('editing the next set while playing never touches the playing set (frozen snapshot)', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    const frozen = env.s().set.plan;
    await env.s().editPlan((p) => ({ ...p, persistent: { ...p.persistent, setLenMin: 20, dir: 'up' } }));
    expect(env.s().nextPlan?.persistent).toMatchObject({ setLenMin: 20, dir: 'up' });
    expect(env.s().set.plan).toBe(frozen);
    expect(env.s().set.plan).toMatchObject({ setLenMin: 40, dir: 'auto' });
  });

  it('a stale draft version is refused (409) and the store re-reads the draft on the server', async () => {
    const env = setup();
    await env.s().boot();
    env.srv.nextPlan = { ...env.srv.nextPlan, planVersion: 9 };
    const r = await env.s().editPlan((p) => ({ ...p, persistent: { ...p.persistent, setLenMin: 60 } }));
    expect(r).toBe('conflict');
    expect(env.s().nextPlan?.planVersion).toBe(9);
  });

  it('steer: "softer" waits for the next track; the same press again only toasts; the boundary makes it "now"', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    await env.s().steer(-1);
    expect(env.s().set.steer).toEqual({ waiting: -1, now: 0 });
    expect(env.s().toast?.key).toBe('steer.toast.softer');
    await env.s().steer(-1);
    expect(env.s().toast?.key).toBe('steer.already');
    expect(env.srv.log.filter((l) => l.event === 'steer_set')).toHaveLength(1);
    env.player.finishTrack();
    await flush();
    expect(env.s().set.steer).toEqual({ waiting: null, now: -1 });
    expect(env.srv.log.filter((l) => l.event === 'set_boundary').map((l) => l.payload.cause)).toEqual(['natural']);
  });

  it('steering is not available offline: nothing is sent, nothing is queued', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    env.s().setOnline(false);
    await env.s().steer(1);
    expect(env.s().toast?.key).toBe('steer.offline');
    expect(env.srv.log.filter((l) => l.event === 'steer_set')).toHaveLength(0);
    expect(env.s().set.shifts).toEqual([]);
  });

  it('a skip toasts that it changes only this set, and reports the boundary with cause skip', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    await env.s().next();
    await flush();
    expect(env.s().toast?.key).toBe('play.skipToast');
    expect(env.srv.log.filter((l) => l.event === 'set_boundary').map((l) => l.payload)).toEqual([{ v: 3, setId: env.s().set.setId, toIndex: 1, cause: 'skip', trackId: 't2' }]);
  });

  it('after the last planned track the set ends as completed, with the fit question when drawn', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    for (let i = 0; i < 5; i++) env.player.finishTrack();
    await flush(6);
    expect(env.s().set.phase).toBe('ended');
    expect(env.srv.log.filter((l) => l.event === 'set_end').map((l) => l.payload.reason)).toEqual(['completed']);
    expect(env.s().set.end?.fitAsk).toBe(true);
  });

  it('end of set: a partial fit with reasons is saved over H-07 as "asked"; "how is it now" goes as howNow', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    await env.s().endSet('user_stopped');
    await env.s().answerFit('partial');
    env.s().toggleReason('too_soft');
    await env.s().saveReasons();
    expect(env.s().toast?.key).toBe('end.savedLearn');
    env.s().startAfter();
    expect(env.s().screen).toBe('session');
    expect(env.s().afterMode).toBe(true);
    expect(env.s().taps).toEqual([]);
    env.s().tapPlate({ x: 0.1, y: 0.2 });
    await env.s().saveAfter();
    expect(env.s().screen).toBe('playing');
    expect(env.s().taps).toEqual([{ x: 0.35, y: -0.6 }]);
    const m = env.srv.moments.find((x) => x.momentId === env.s().set.momentId)!;
    expect(m.answers).toEqual({ fit: 'partial', reasons: ['too_soft'], howNow: { x: 0.1, y: 0.2 } });
    const modes = env.srv.log.filter((l) => l.event.endsWith('/answers')).map((l) => l.payload.body.mode);
    expect(new Set(modes)).toEqual(new Set(['asked']));
  });

  it('leaving "how is it now" for another screen cancels it and restores the board taps', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    await env.s().endSet('user_stopped');
    env.s().startAfter();
    env.s().tapPlate({ x: 0.5, y: 0.5 });
    env.s().go('archive');
    expect(env.s().afterMode).toBe(false);
    expect(env.s().taps).toEqual([{ x: 0.35, y: -0.6 }]);
  });

  it('the archive shows the finished set as a moment, with its answer', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    await env.s().endSet('user_stopped');
    await env.s().answerFit('yes');
    env.s().go('archive');
    await env.s().loadMoments();
    expect(env.s().moments.state).toBe('list');
    expect(env.s().moments.items[0]).toMatchObject({ momentId: env.s().set.momentId, answers: { fit: 'yes' } });
    await env.s().openMoment(env.s().moments.items[0].momentId);
    expect(env.s().sheet).toEqual({ kind: 'moment', momentId: env.s().moments.items[0].momentId });
    expect(env.s().momentDetail?.momentId).toBe(env.s().moments.items[0].momentId);
  });

  it('"עוד N דק׳ כאלה" replays the moment (repeat, consuming nothing); a changed draft builds from the next plan', async () => {
    const env = setup();
    await env.s().boot();
    await toPlaying(env);
    await env.s().endSet('user_stopped');
    const first = env.s().set.momentId;
    await env.s().again();
    await flush();
    const starts = env.srv.log.filter((l) => l.event === 'set_start').map((l) => l.payload.from);
    expect(starts[1]).toEqual({ kind: 'repeat', momentId: first });
    expect(env.s().set.phase).toBe('playing');
    await env.s().endSet('user_stopped');
    await env.s().editPlan((p) => ({ ...p, persistent: { ...p.persistent, setLenMin: 20 } }));
    await env.s().again();
    await flush();
    expect(env.srv.log.filter((l) => l.event === 'set_start').map((l) => l.payload.from.kind)[2]).toBe('next');
  });

  it('server down: the build button is off; the moment is kept on the phone and uploads when the server is back', async () => {
    const env = setup();
    await env.s().boot();
    env.s().tapPlate({ x: 0.3, y: 0.3 });
    expect(env.s().canBuild()).toBe(true);
    env.s().setServerDown(true);
    expect(env.s().canBuild()).toBe(false);
    await env.s().saveMoment();
    expect(env.s().toast?.key).toBe('toast.savedOffline');
    expect(env.s().taps).toEqual([]);
    expect(env.s().pendingMoments).toHaveLength(1);
    expect(env.srv.moments).toHaveLength(0);
    env.s().setServerDown(false);
    await flush();
    expect(env.s().pendingMoments).toHaveLength(0);
    expect(env.srv.moments.map((m) => m.kind)).toEqual(['note']);
    expect(env.srv.moments[0].taps).toEqual([{ x: 0.3, y: 0.3 }]);
  });

  it('a pending moment that fails to upload stays pending and keeps its client id for the retry', async () => {
    const env = setup();
    await env.s().boot();
    env.s().tapPlate({ x: 0.3, y: 0.3 });
    env.srv.online = false;
    await env.s().saveMoment();
    expect(env.s().pendingMoments).toHaveLength(1);
    const clientId = env.s().pendingMoments[0].clientId;
    await env.s().flushPending();
    expect(env.s().pendingMoments.map((m) => m.clientId)).toEqual([clientId]);
    env.srv.online = true;
    await env.s().flushPending();
    expect(env.s().pendingMoments).toEqual([]);
    const posts = env.srv.log.filter((l) => l.event === 'POST /api/moments').map((l) => l.payload.body.clientId);
    expect(new Set(posts)).toEqual(new Set([clientId]));
  });

  it('"play the last set" from a failure replays that moment and leaves the next plan untouched', async () => {
    const env = setup();
    await env.s().boot();
    await env.s().editPlan((p) => ({ ...p, oneShot: { styles: ['jazz'], noLearn: true } }));
    await toPlaying(env);
    const last = env.s().set.momentId;
    await env.s().endSet('user_stopped');
    await env.s().editPlan((p) => ({ ...p, oneShot: { styles: ['rock'], noLearn: false } }));
    env.srv.opts.failBuild = 'GENERIC';
    env.s().backToBoard();
    env.s().tapPlate({ x: 0.1, y: 0.1 });
    await env.s().makeSet();
    await flush();
    expect(env.s().set.phase).toBe('failed');
    expect(env.s().lastSetMomentId).toBe(last);
    env.srv.opts.failBuild = null;
    await env.s().playLastSet();
    await flush();
    const from = env.srv.log.filter((l) => l.event === 'set_start').map((l) => l.payload.from);
    expect(from[from.length - 1]).toEqual({ kind: 'repeat', momentId: last });
    expect(env.s().set.phase).toBe('playing');
    expect(env.s().set.plan).toMatchObject({ styles: ['jazz'], noLearn: true });
    expect(env.s().nextPlan?.oneShot).toEqual({ styles: ['rock'], noLearn: false });
    expect(env.s().toast?.key).toBe('toast.playingLast');
  });

  it('back from genesis while building cancels the build; a late ready is ignored', async () => {
    const env = setup();
    await env.s().boot();
    env.s().tapPlate({ x: 0.3, y: 0.3 });
    const p = env.s().makeSet();
    env.s().back();
    expect(env.s().screen).toBe('session');
    expect(env.s().toast?.key).toBe('gen.cancelled');
    await p;
    await flush();
    expect(env.s().set.phase).toBe('idle');
    expect(env.player.uris).toEqual([]);
  });
});
