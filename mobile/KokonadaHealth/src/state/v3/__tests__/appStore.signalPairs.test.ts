// Two signals that come together, through the store: the order of playNote.ts, and no cause that did not stop this music.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { EXT_NOTE_MS } from '../../../app/params';
import { setKey } from '../accountKeys';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const settle = async () => { for (let i = 0; i < 6; i += 1) await pass(0); };

async function playing(o: Parameters<typeof accountHarness>[0] = {}) {
  const h = await accountHarness({ signedIn: 'uA', ...o });
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await settle();
  expect(h.s().set.phase).toBe('playing');
  return { ...h, note: () => [h.s().playIssue, h.s().extKind] };
}

describe('a call while another device plays', () => {
  it('the music goes on there: the other device stays the note', async () => {
    const h = await playing();
    h.player.cause = 'call';
    h.player.hear('elsewhere');
    await pass(EXT_NOTE_MS * 2);
    expect(h.note()).toEqual(['device', null]);
  });

  it('music paused over there was not stopped by a call here: no cause is asked for, only "outside Kokonada"', async () => {
    const h = await playing();
    h.player.cause = 'call';
    h.player.hear('elsewhere');
    await h.player.pause(); // the player tells the pause first, then that nothing sounds elsewhere
    h.player.hear('ok');
    await pass(EXT_NOTE_MS);
    expect([h.note(), h.player.causeAsked]).toEqual([['ext', 'out'], []]);
  });
});

describe('headphones out while a song is on its way', () => {
  it('loading, then the headphones when that is what is left to say; a song that never started stays "stopped"', async () => {
    const h = await playing();
    h.player.cause = 'ear';
    h.player.hear('loading');
    await h.player.pause(); await pass(EXT_NOTE_MS);
    expect(h.note()).toEqual(['buffer', null]);
    h.player.hear('ok');
    expect(h.note()).toEqual(['ext', 'ear']);
    h.player.hear('stopped');
    expect(h.note()).toEqual(['fail', null]);
  });
});

describe('MB-840, prototype :761: music that goes on after something stopped it says where', () => {
  it.each([['closed', 'spclosed'], ['elsewhere', 'device']] as const)('%s', async (sound, issue) => {
    const h = await playing();
    h.player.hear(sound);
    expect(h.note()[0]).toBe(issue);
    await h.s().resume();
    expect([h.player.playing, h.s().toast?.key]).toEqual([true, 'play.resumedHere']);
  });

  it('a pause from outside; not the person\'s own pause, and not a press Spotify did not take', async () => {
    const h = await playing();
    await h.player.pause(); await pass(EXT_NOTE_MS);
    h.player.controlsFail = true;
    await h.s().resume();
    expect(h.s().toast?.key).toBe('play.noControl');
    h.player.controlsFail = false;
    await h.s().resume();
    expect(h.s().toast?.key).toBe('play.resumedHere');
    h.s().clearToast(h.s().toast!.id);
    await h.s().pause();
    await h.s().resume();
    expect([h.player.playing, h.s().toast]).toEqual([true, null]);
  });
});

it('Spotify closed over a call: the closed app is told while it is closed, and one "continue" ends both', async () => {
  const h = await playing();
  h.player.cause = 'call';
  await h.player.pause(); await pass(EXT_NOTE_MS);
  expect(h.note()).toEqual(['ext', 'call']);
  h.player.hear('closed');
  expect(h.note()).toEqual(['spclosed', null]);
  await h.s().resume();
  expect([h.note(), h.player.playing]).toEqual([[null, null], true]);
});

describe('back from a crash with a set that was never ended', () => {
  async function crashed() {
    const local = new FakeLocal();
    const srv = new FakeServer();
    const a = await playing({ srv, local });
    const setId = a.s().set.setId!;
    a.store.getState().dispose();
    return { local, srv, setId };
  }

  it('both are kept: the board says it was cut, a new set clears that line, and the old set can still be ended', async () => {
    const { local, srv, setId } = await crashed();
    const b = await accountHarness({ srv, local, signedIn: 'uA', lastExit: 'crash' });
    await settle();
    expect([b.s().bgKilled, b.s().orphanSet, b.s().playIssue]).toEqual(['crash', setId, null]);
    b.s().tapPlate({ x: 0.2, y: 0.3 });
    await b.s().makeSet(); await settle();
    expect(b.s().bgKilled).toBeNull();
    await b.s().endOrphan();
    expect([b.s().orphanSet, local.getItem(setKey('uA'))]).toEqual([null, null]);
  });

  it('ending the old set alone takes the line away: nothing is left to tell', async () => {
    const { local, srv } = await crashed();
    const b = await accountHarness({ srv, local, signedIn: 'uA', lastExit: 'system' });
    await settle();
    expect(b.s().bgKilled).toBe('system');
    await b.s().endOrphan();
    expect([b.s().orphanSet, b.s().bgKilled]).toEqual([null, null]);
  });

  it('a set the server ended meanwhile was cut all the same', async () => {
    const { local, srv, setId } = await crashed();
    srv.sets.get(setId)!.status = 'ended';
    const b = await accountHarness({ srv, local, signedIn: 'uA', lastExit: 'crash' });
    await settle();
    expect([b.s().bgKilled, b.s().orphanSet]).toEqual(['crash', null]);
  });
});
