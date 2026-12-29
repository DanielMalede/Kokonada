// MB-755, MB-771: what a set turns off in Spotify (shuffle, repeat) comes back as it was. Spotify here holds its own values and
// link; the disk outlives a killed app (a new playOrder over the same disk).
import { ORDER_KEY, playOrder } from '../playOrder';

class World {
  shuffle = true;
  repeat = 2;
  linked = true;
  canLink = true;
  refuses = false;
  mute = false;
  wanted = true;
  connects = 0;
  sets = 0;
  disk = new Map<string, string>();
  private need() { if (!this.linked) throw new Error('not connected'); }
  order = () => playOrder({
    connected: async () => this.linked,
    connect: async () => { this.connects += 1; if (!this.canLink) throw new Error('no answer'); this.linked = true; },
    read: async () => { this.need(); if (this.mute) throw new Error('no answer'); return { shuffle: this.shuffle, repeat: this.repeat }; },
    setShuffle: async (on) => { this.need(); if (this.refuses) throw new Error('refused'); this.sets += 1; this.shuffle = on; },
    setRepeat: async (m) => { this.need(); if (this.refuses) throw new Error('refused'); this.sets += 1; this.repeat = m; },
    store: () => ({ getItem: (k) => this.disk.get(k) ?? null, setItem: (k, v) => { this.disk.set(k, v); return true; }, removeItem: (k) => { this.disk.delete(k); } }),
    wanted: async () => this.wanted,
  });
  now = () => [this.shuffle, this.repeat];
}
const turn = async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };
async function set(w = new World()) { const o = w.order(); await o.off(); await turn(); return { w, o }; }

it('off for the set, and back as they were after it; the second song of the set does not change what is kept', async () => {
  const { w, o } = await set();
  expect(w.now()).toEqual([false, 0]);
  await o.off(); await turn();
  await o.back();
  expect([w.now(), w.disk.size]).toEqual([[true, 2], 0]);
});

it('nothing was on: nothing is written, and nothing is sent at the end', async () => {
  const w = new World();
  w.shuffle = false; w.repeat = 0;
  const { o } = await set(w);
  const sent = w.sets;
  await o.back();
  expect([w.sets, w.disk.size]).toEqual([sent, 0]);
});

it('no set was asked of Spotify: its end, or the app\'s return, touches nothing', async () => {
  const w = new World();
  const o = w.order();
  await o.back(); await o.owed();
  expect([w.now(), w.sets, w.connects]).toEqual([[true, 2], 0, 0]);
});

it('what the person changed in Spotify during the set is theirs and stays', async () => {
  const { w, o } = await set();
  w.repeat = 1;
  await o.back();
  expect(w.now()).toEqual([true, 1]);
});

it('Android stopped the app in the middle of a set: they come back when it opens', async () => {
  const { w } = await set();
  w.linked = false;
  await w.order().owed();
  expect([w.now(), w.connects, w.disk.size]).toEqual([[true, 2], 1, 0]);
});

it('no link at the set\'s end: still owed, given back at the next return, and only once', async () => {
  const { w, o } = await set();
  w.linked = false;
  await o.back();
  expect([w.now(), w.connects]).toEqual([[false, 0], 0]); // Spotify is not opened for it at the end of a set
  w.canLink = false;
  await o.owed();
  expect(w.disk.get(ORDER_KEY)).toBeDefined();
  w.canLink = true;
  await o.owed();
  expect(w.now()).toEqual([true, 2]);
  w.shuffle = false;
  await o.owed();
  expect(w.now()).toEqual([false, 2]);
});

it('the return during a set gives nothing back', async () => {
  const { w, o } = await set();
  await o.owed();
  expect(w.now()).toEqual([false, 0]);
});

it('a new set begins while the old one\'s values are on their way: off for the new one, and the first values return at its end', async () => {
  const { w, o } = await set();
  const back = o.back();
  await o.off();
  await back; await turn();
  expect(w.now()).toEqual([false, 0]);
  await o.back();
  expect([w.now(), w.disk.size]).toEqual([[true, 2], 0]);
});

it('Spotify did not say what they were: the set still gets its order, and nothing is invented at its end', async () => {
  const w = new World();
  w.mute = true;
  const { o } = await set(w);
  expect(w.now()).toEqual([false, 0]);
  w.mute = false;
  await o.off(); await turn();
  await o.back();
  expect(w.now()).toEqual([false, 0]);
});

it('a refusal at the end stays owed; one after the app\'s return is the last try', async () => {
  const { w, o } = await set();
  w.refuses = true;
  await o.back();
  expect(w.disk.size).toBe(1);
  await o.owed();
  expect(w.disk.size).toBe(0);
});

it('MB-771: "keep the set\'s order" is off: Spotify\'s shuffle and repeat are left as they are', async () => {
  const w = new World();
  w.wanted = false;
  const { o } = await set(w);
  await o.back();
  expect([w.now(), w.sets, w.disk.size]).toEqual([[true, 2], 0, 0]);
});

it('a broken value on the disk is dropped', async () => {
  const w = new World();
  w.disk.set(ORDER_KEY, '{"shuffle":"yes"}');
  await w.order().owed();
  expect([w.sets, w.connects]).toEqual([0, 0]);
});

it('owed() says whether it opened the link for no set, so that it can be closed again (MB-896)', async () => {
  const { w, o } = await set();
  expect(await o.owed()).toBe(false); // a set is on
  w.linked = false;
  await o.back();
  expect(await o.owed()).toBe(true);
  expect(w.now()).toEqual([true, 2]);
  expect(await o.owed()).toBe(false); // nothing is owed
  const again = await set();
  again.w.linked = false; await again.o.back(); again.w.linked = true;
  expect(await again.o.owed()).toBe(false); // the link was up already
  const none = await set();
  none.w.linked = false; await none.o.back(); none.w.canLink = false;
  expect(await none.o.owed()).toBe(false); // it did not open
  const begun = await set();
  begun.w.linked = false; await begun.o.back();
  const giving = begun.o.owed();
  void begun.o.off();
  expect(await giving).toBe(false); // a set began: its end closes the link
});
