// BE-805, through the real store and socket client against the stateful fake server, whose line has the real limit (P-08): an
// accepted offer the line cannot take is not told as "from the next track, as you confirmed".
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { createAppStore } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';
import { STRINGS } from '../../../i18n/v3/strings';

const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function playingSet() {
  const srv = new FakeServer({ hrOffers: true });
  srv.consent.grantId = 'g0';
  const player = new FakePlayer();
  const store = createAppStore({
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'), player,
  });
  const s = () => store.getState();
  await s().boot();
  s().tapPlate({ x: 0.3, y: -0.4 });
  await s().makeSet();
  await flush();
  expect(s().set.phase).toBe('playing');
  const setId = s().set.setId!;
  return { srv, player, s, setId };
}
/** Three presses, a track apart: the line is at its limit on that side. */
async function toLimit(env: Awaited<ReturnType<typeof playingSet>>, dir: -1 | 1) {
  for (let i = 0; i < 3; i++) { await env.s().steer(dir); env.player.finishTrack(); await flush(); }
}

it('accepted at the limit: the card closes, nothing is drawn, and the toast says the set stays as it is', async () => {
  const env = await playingSet();
  await toLimit(env, -1);
  const { shifts, trail } = env.s().set;
  expect(shifts).toHaveLength(3);
  env.srv.issueOffer(env.setId, 'softer');
  await env.s().offerShown();
  await env.s().answerOffer(true);
  expect(env.s().set.offer).toBeNull();
  expect(env.s().set.shifts).toEqual(shifts);
  expect(env.s().set.trail).toEqual(trail);
  expect(env.s().toast?.key).toBe('offer.toast.notApplied');
});

it('offer_answered with applied:false: another surface\'s accept draws nothing, and a late one takes the drawn change back', async () => {
  const env = await playingSet();
  const first = env.srv.issueOffer(env.setId, 'livelier')!;
  await env.s().offerShown();
  await env.s().answerOffer(true);
  expect(env.s().set.shifts).toHaveLength(1);
  const late = { v: 3, setId: env.setId, offerId: first, accept: true, appliesFrom: 'next', applied: false };
  env.srv.push('offer_answered', late);
  expect(env.s().set.shifts).toEqual([]);
  expect(env.s().set.trail).toEqual([]);
  expect(env.s().toast?.key).toBe('offer.toast.notApplied');
  const told = env.s().toast?.id;
  env.srv.push('offer_answered', late); // a repeat says nothing again
  expect(env.s().toast?.id).toBe(told);

  const second = env.srv.issueOffer(env.setId, 'slower_rise', 'start')!;
  await env.s().offerShown();
  env.srv.push('offer_answered', { ...late, offerId: second });
  expect(env.s().set.offer).toBeNull();
  expect(env.s().set.trail.map((r) => r.kind)).toEqual(['offer_cap']);
  expect(env.s().toast?.key).toBe('offer.toast.startNo');
});

it('an ordinary accept from another surface still says nothing and draws its change', async () => {
  const env = await playingSet();
  const offerId = env.srv.issueOffer(env.setId, 'softer')!;
  const told = env.s().toast?.id;
  env.srv.push('offer_answered', { v: 3, setId: env.setId, offerId, accept: true, appliesFrom: 'next', changed: true });
  expect(env.s().set.shifts).toHaveLength(1);
  expect(env.s().toast?.id).toBe(told);
});

it('MB-762: accepted in a song\'s last seconds, the toast names the song after the next one, and the start\'s offer names none', async () => {
  const env = await playingSet();
  env.player.clock = { positionMs: 195_000, durationMs: 200_000 };
  await env.player.resume();
  env.srv.issueOffer(env.setId, 'slower_rise', 'start');
  await env.s().offerShown();
  await env.s().answerOffer(true);
  expect(env.s().toast?.key).toBe('offer.toast.startOk');
  env.srv.issueOffer(env.setId, 'softer');
  await env.s().offerShown();
  await env.s().answerOffer(true);
  expect(env.s().toast?.key).toBe('offer.toast.later');
  expect(env.srv.log.filter((l) => l.event === 'offer_answer').pop()!.payload.msToTrackEnd).toBeLessThanOrEqual(5_000); // MB-795
});

describe('a press the server does not take says so (MB-795, MB-796)', () => {
  const offered = async () => {
    const env = await playingSet();
    env.srv.issueOffer(env.setId, 'softer');
    await env.s().offerShown();
    return env;
  };
  it.each(['OFFER_EXPIRED', 'CONSENT_WITHDRAWN', 'RATE_LIMITED'])('an offer\'s answer refused with %s: the card goes, and the set continues as it was built', async (code) => {
    const env = await offered();
    env.srv.pressRefuse = code;
    await env.s().answerOffer(true);
    expect([env.s().set.offer, env.s().set.shifts, env.s().toast?.key]).toEqual([null, [], 'lock.continues']);
  });
  it('an answer nobody answered claims nothing of the set', async () => {
    const env = await offered();
    env.srv.online = false;
    await env.s().answerOffer(true);
    expect([env.s().set.offer, env.s().toast?.key]).toEqual([null, 'steer.server']);
  });
  it.each([['RATE_LIMITED', 'offer.toast.notApplied'], ['SET_NOT_PLAYING', 'offer.toast.notApplied'], ['SERVER_ERROR', 'steer.server']] as const)('a steer press refused with %s: %s, and nothing is drawn', async (code, words) => {
    const env = await playingSet();
    env.srv.pressRefuse = code;
    await env.s().steer(1);
    expect([env.s().toast?.key, env.s().set.shifts, env.s().set.steer]).toEqual([words, [], { waiting: null, now: 0 }]);
    env.srv.pressRefuse = null;
    await env.s().steer(1);
    expect(env.s().toast?.key).toBe('steer.toast.livelier');
  });
  it('a set that is over by the time of the refusal says nothing', async () => {
    const env = await playingSet();
    let release!: () => void;
    env.srv.holdAck.set('steer_set', new Promise<void>((r) => { release = r; }));
    env.srv.pressRefuse = 'SET_NOT_PLAYING';
    const press = env.s().steer(1);
    await env.s().endSet('user_stopped');
    const before = env.s().toast?.id;
    release();
    await press;
    expect(env.s().toast?.id).toBe(before);
  });
});

it('the sentence is the prototype\'s own (A.offerno), without the promise about later offers', () => {
  for (const lang of ['he', 'en'] as const) {
    expect(STRINGS['offer.toast.no'][lang].startsWith(`${STRINGS['offer.toast.notApplied'][lang]} `)).toBe(true);
  }
});
