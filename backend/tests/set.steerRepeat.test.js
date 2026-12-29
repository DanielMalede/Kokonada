'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-925 (RA-332): a press whose answer was lost comes again with the same reqId (S-06). Whichever store command ran and then
// timed out, the press acts once and has one row. Real Mongo, the real engine and in-process live store; only the answer of one
// named command is lost, after the command ran.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/services/set/tailReserve', () => ({ install: () => {}, _drain: async () => {} })); // the tests land their own reserve

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const S = require('./helpers/tailSet');
const engine = require('../app/services/set/setEngine');
const setBus = require('../app/services/set/setBus');
const live = require('../app/services/set/liveStore');
const momentRepo = require('../app/repositories/momentRepo');

jest.setTimeout(120000);
let stop;
let phones;
let shifts;
const onShift = (e) => { if (e.src === 'user') shifts.push(e.d); };
beforeAll(async () => { stop = await startMongo('kokonada_steer_repeat'); setBus.on(setBus.EVENTS.LINE_SHIFT, onShift); });
afterAll(async () => { setBus.off(setBus.EVENTS.LINE_SHIFT, onShift); await stop(); });
beforeEach(() => { live._resetMemory(); phones = S.phones(); shifts = []; });
afterEach(async () => { await S.drain(); jest.restoreAllMocks(); });

async function ready() {
  const { userId } = await makeUser();
  const setId = await S.playing(userId);
  await S.reserve(userId, setId, { softer: 20, livelier: 20 });
  return { userId, setId, press: (dir, reqId) => S.press(userId, setId, dir, { reqId }) };
}
/** The answer of the first `name` command on a key that `on` accepts is lost: the command itself ran. */
function loseAnswer(name, on) {
  const real = live[name];
  let lost = false;
  jest.spyOn(live, name).mockImplementation(async (key, ...rest) => {
    const out = await real(key, ...rest);
    if (!lost && on(key)) { lost = true; throw new Error('Command timed out'); }
    return out;
  });
}
const rows = async ({ userId, setId }) => (await momentRepo.rowsOf(userId, setId)).map((r) => r.d);
const waiting = async ({ userId, setId }) => (await S.state(userId, setId)).pendingShifts.map((p) => Math.sign(p.delta));

describe('the same press again', () => {
  test('the stored answer timed out: one step, one row, one event, and the first answer', async () => {
    const t = await ready();
    loseAnswer('set', (key) => key.includes(':steer_set:'));
    await expect(t.press('softer', 'lost')).rejects.toThrow('timed out');
    const before = await S.state(t.userId, t.setId);
    expect(await t.press('softer', 'lost')).toEqual({ ok: true, appliesFrom: 'next', shift: -1, rev: 1, fromIndex: 1, changed: true, duplicate: true });
    const { order, rev, pendingShifts } = await S.state(t.userId, t.setId);
    expect({ order, rev, pendingShifts }).toEqual({ order: before.order, rev: before.rev, pendingShifts: before.pendingShifts });
    expect([await rows(t), shifts]).toEqual([[-1], [-1]]);
  });

  test('the change of the line timed out before its row: one step, and the repeat writes the row and tells the phones', async () => {
    const t = await ready();
    loseAnswer('update', (key) => key === engine.keyOf.live(t.userId, t.setId));
    await expect(t.press('softer', 'lost')).rejects.toThrow('timed out');
    await S.drain();
    expect([await waiting(t), await rows(t), phones.tails()]).toEqual([[-1], [], []]);
    expect(await t.press('softer', 'lost')).toMatchObject({ ok: true, shift: -1, rev: 1, changed: true });
    await S.drain();
    expect([await waiting(t), await rows(t), shifts]).toEqual([[-1], [-1], [-1]]);
    expect(phones.tails().map((x) => x.rev)).toEqual([1]);
  });

  test('a song started between the two: the first answer, and still one step', async () => {
    const t = await ready();
    loseAnswer('set', (key) => key.includes(':steer_set:'));
    await expect(t.press('softer', 'lost')).rejects.toThrow('timed out');
    await S.boundary(t.userId, t.setId, 1);
    const { lineShift } = await S.state(t.userId, t.setId);
    expect(await t.press('softer', 'lost')).toMatchObject({ ok: true, fromIndex: 1 });
    expect(await S.state(t.userId, t.setId)).toMatchObject({ lineShift, pendingShifts: [] });
    expect(await rows(t)).toEqual([-1]);
  });

  test('it had replaced a waiting press and stopped there: the replaced press\'s row still goes', async () => {
    const t = await ready();
    await t.press('softer', 'one');
    loseAnswer('update', (key) => key === engine.keyOf.live(t.userId, t.setId));
    await expect(t.press('livelier', 'two')).rejects.toThrow('timed out');
    expect(await rows(t)).toEqual([-1]);
    await t.press('livelier', 'two');
    expect([await rows(t), await waiting(t)]).toEqual([[1], [1]]);
  });

  test('a later press replaced it meanwhile: its row does not come back, and the later one stands', async () => {
    const t = await ready();
    loseAnswer('set', (key) => key.includes(':steer_set:'));
    await expect(t.press('softer', 'lost')).rejects.toThrow('timed out');
    await t.press('livelier', 'later');
    await t.press('softer', 'lost');
    expect([await rows(t), await waiting(t)]).toEqual([[1], [1]]);
  });

  test('its row could not be written and it was taken back: the repeat acts, once', async () => {
    const t = await ready();
    jest.spyOn(momentRepo, 'appendRow').mockRejectedValueOnce(new Error('mongo'));
    await expect(t.press('softer', 'lost')).rejects.toThrow('mongo');
    expect(await waiting(t)).toEqual([]);
    const again = await t.press('softer', 'lost');
    expect(again).toMatchObject({ ok: true, changed: true });
    expect(again).not.toHaveProperty('duplicate');
    expect([await rows(t), await waiting(t)]).toEqual([[-1], [-1]]);
  });

  test('the held songs expired and the repeat\'s row fails too: the set keeps an order of songs', async () => {
    const t = await ready();
    loseAnswer('update', (key) => key === engine.keyOf.live(t.userId, t.setId));
    await expect(t.press('softer', 'lost')).rejects.toThrow('timed out');
    await live.del(engine.keyOf.livePool(t.userId, t.setId));
    jest.spyOn(momentRepo, 'appendRow').mockRejectedValueOnce(new Error('mongo'));
    await expect(t.press('softer', 'lost')).rejects.toThrow('mongo');
    expect((await S.state(t.userId, t.setId)).order).toHaveLength(12);
    expect(await waiting(t)).toEqual([]);
  });

  test('a press that changed no song has one row too', async () => {
    const t = await ready();
    await t.press('softer', 'a');
    await t.press('softer', 'b');
    loseAnswer('set', (key) => key.includes(':steer_set:'));
    await expect(t.press('softer', 'lost')).rejects.toThrow('timed out');
    expect(await t.press('softer', 'lost')).toMatchObject({ ok: true, changed: false });
    expect(await rows(t)).toEqual([-1, -1, -1]);
  });
});

test('two different presses the same way still count twice', async () => {
  const t = await ready();
  expect(await t.press('softer', 'one')).toMatchObject({ changed: true });
  expect(await t.press('softer', 'two')).toMatchObject({ changed: true });
  expect([await rows(t), await waiting(t), shifts]).toEqual([[-1, -1], [-1, -1], [-1, -1]]);
});

test('the state remembers the last 20 presses, not every one', async () => {
  const t = await ready();
  for (let i = 0; i < 23; i += 1) await t.press(i % 2 ? 'softer' : 'livelier', `p-${i}`);
  const { steers } = await S.state(t.userId, t.setId);
  expect(steers.map((p) => p.id)).toEqual(Array.from({ length: 20 }, (_, i) => `p-${i + 3}`));
});
