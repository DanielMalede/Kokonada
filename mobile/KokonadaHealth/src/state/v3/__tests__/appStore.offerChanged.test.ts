// BE-869 (MB-844): what the phone says right after an accepted offer follows the server's `changed` on the answer: the songs are said to change only on true;
// on false it says what is true (the request is kept, the songs stay for now), and with nothing said it claims nothing of the songs.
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

const answered = async (env: Awaited<ReturnType<typeof playingSet>>, dir: 'softer' | 'livelier' | 'slower_rise', changed: boolean | undefined) => {
  env.srv.offerChanged = changed;
  env.srv.issueOffer(env.setId, dir, dir === 'slower_rise' ? 'start' : undefined);
  await env.s().offerShown();
  await env.s().answerOffer(true);
  return env.s().toast?.key;
};

it('changed: true says what the prototype says, for a change and for the start\'s offer', async () => {
  const env = await playingSet();
  expect(await answered(env, 'softer', true)).toBe('offer.toast.ok');
  expect(await answered(env, 'slower_rise', true)).toBe('offer.toast.startOk');
});

it('changed: false says what is true: the request is kept and the songs stay as they are for now', async () => {
  const env = await playingSet();
  expect(await answered(env, 'softer', false)).toBe('steer.toast.kept');
  expect(await answered(env, 'slower_rise', false)).toBe('steer.toast.kept');
});

it('nothing said (an older server, or one that does not know): the toast says only that the offer was accepted', async () => {
  const env = await playingSet();
  expect(await answered(env, 'livelier', undefined)).toBe('offer.toast.accepted');
  expect(await answered(env, 'slower_rise', undefined)).toBe('offer.toast.accepted');
  expect(STRINGS['offer.toast.accepted'].he).not.toMatch(/מהשיר|רך יותר|חי יותר|לאט יותר/);
});

it('a declined offer says what it said before, whatever the answer carries', async () => {
  const env = await playingSet();
  env.srv.offerChanged = true;
  env.srv.issueOffer(env.setId, 'softer');
  await env.s().offerShown();
  await env.s().answerOffer(false);
  expect(env.s().toast?.key).toBe('offer.toast.no');
});

// The line the set draws for an accepted offer (the answer's side of the same rule): a shift only when the songs changed.
it.each([[true, 1], [false, 0], [undefined, 0]] as const)('S-11 ack with changed %s: %s line shifts are drawn, the row of the answer always', async (changed, shifts) => {
  const env = await playingSet();
  await answered(env, 'softer', changed);
  expect(env.s().set.shifts).toHaveLength(shifts);
  expect(env.s().set.trail.map((r) => r.kind)).toEqual(['offer_accepted']);
});

it.each([[true, 1], [false, 0], [undefined, 0]] as const)('S-13 (another surface answered) with changed %s: %s line shifts are drawn, and no toast is spoken', async (changed, shifts) => {
  const env = await playingSet();
  const offerId = env.srv.issueOffer(env.setId, 'livelier')!;
  const told = env.s().toast?.id;
  env.srv.push('offer_answered', { v: 3, setId: env.setId, offerId, accept: true, appliesFrom: 'next', ...(changed === undefined ? {} : { changed }) });
  expect(env.s().set.shifts).toHaveLength(shifts);
  expect(env.s().set.trail.map((r) => r.kind)).toEqual(['offer_accepted']);
  expect(env.s().toast?.id).toBe(told);
});
