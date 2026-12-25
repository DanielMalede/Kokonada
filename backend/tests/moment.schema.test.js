'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// ADR-0020 / D-01, D-03, D-04 against a REAL Mongo (mongodb-memory-server): the moment is split into three
// collections with three lifetimes. The Moment has no slot for a skip, a heart-rate value, a track or the
// journal words (R-06, R-24); taps and howNow are encrypted at rest (OPEN-29); a MomentRow is `steer` when the
// user wrote it and an HR kind when the heart rate did, and only HR rows expire (30 days, P-16).

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const Moment = require('../app/models/Moment');
const MomentRow = require('../app/models/MomentRow');
const MomentTracks = require('../app/models/MomentTracks');
const P = require('../app/services/set/params');
const { PROVIDER_CONTENT_MAX_DAYS } = require('../app/config/retention');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_moment_schema' });
  await Promise.all([Moment.init(), MomentRow.init(), MomentTracks.init()]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([Moment.deleteMany({}), MomentRow.deleteMany({}), MomentTracks.deleteMany({})]);
});

const uid = () => new mongoose.Types.ObjectId();
const plan = {
  v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.5, end: 0.5, shape: 'auto' }, styles: ['jazz'],
  excludeStyles: [], noLearn: false, fitAskDrawn: true, consentGrantId: null, lang: 'he',
  source: { kind: 'next', fromMomentId: null }, builtAt: new Date().toISOString(),
};

describe('Moment (D-01)', () => {
  test('no field for a skip, a heart rate, a track, a note or a recalibration (R-06, R-24)', () => {
    // `offers.lastShownAtTrack` and `atTrack` are positions in the set, not track identities (D-01, D-03).
    const forbidden = /skip|heart|bpm|^hr|note|prompt|journal|recalibrat|biometric|^tracks?$|trackids|tracksummary/i;
    const leaves = (m) => Object.keys(m.schema.paths).flatMap((p) => p.split('.'));
    expect(leaves(Moment).filter((p) => forbidden.test(p))).toEqual([]);
    expect(leaves(MomentRow).filter((p) => forbidden.test(p))).toEqual([]);
  });

  test('taps and howNow are ciphertext at rest and read back as the user wrote them', async () => {
    const userId = uid();
    const m = await Moment.create({
      userId, kind: 'set', status: 'playing', taps: [{ x: 0.4, y: -0.3 }], contextKey: 'walking', plan,
      answers: { howNow: { x: 0.2, y: 0.1 } },
    });
    const raw = await mongoose.connection.collection('moments').findOne({ _id: m._id });
    expect(typeof raw.taps).toBe('string');
    expect(raw.taps).not.toContain('0.4');
    expect(typeof raw.answers.howNow).toBe('string');
    const back = await Moment.findById(m._id);
    expect(back.tapsList()).toEqual([{ x: 0.4, y: -0.3 }]);
    expect(back.howNowValue()).toEqual({ x: 0.2, y: 0.1 });
  });

  test('a plan with and without variety is stored', async () => {
    const userId = uid();
    const withVariety = await Moment.create({ userId, kind: 'set', status: 'playing', taps: [{ x: 0, y: 0 }], plan: { ...plan, variety: 'very_varied' } });
    expect((await Moment.findById(withVariety._id).lean()).plan.variety).toBe('very_varied');
    // A moment built before the field existed: no variety is stored and none is invented.
    const without = await Moment.create({ userId, kind: 'set', status: 'ended', taps: [{ x: 0, y: 0 }], plan });
    expect((await Moment.findById(without._id).lean()).plan).not.toHaveProperty('variety');
    await expect(Moment.create({ userId, kind: 'set', status: 'playing', taps: [{ x: 0, y: 0 }], plan: { ...plan, variety: 'wild' } })).rejects.toThrow();
    await expect(Moment.create({ userId, kind: 'set', status: 'playing', taps: [{ x: 0, y: 0 }], plan: { ...plan, variety: null } })).rejects.toThrow();
  });

  test('closed vocabularies are refused, never coerced', async () => {
    const userId = uid();
    await expect(Moment.create({ userId, kind: 'set', status: 'playing', taps: [{ x: 0, y: 0 }], contextKey: 'winding down', plan }))
      .rejects.toThrow();
    await expect(Moment.create({ userId, kind: 'song', status: 'playing', taps: [{ x: 0, y: 0 }], plan })).rejects.toThrow();
    await expect(Moment.create({ userId, kind: 'set', status: 'playing', taps: [{ x: 3, y: 0 }], plan })).rejects.toThrow();
    await expect(Moment.create({ userId, kind: 'set', status: 'playing', taps: [], plan })).rejects.toThrow();
    await expect(Moment.create({ userId, kind: 'set', status: 'ended', taps: [{ x: 0, y: 0 }], plan, answers: { reasons: ['bored'] } }))
      .rejects.toThrow();
  });

  test('clientId is unique per user (H-04 idempotency) and the indexes are the contract ones', async () => {
    const userId = uid();
    await Moment.create({ userId, kind: 'note', status: 'ended', taps: [{ x: 0, y: 0 }], clientId: 'c-1' });
    await expect(Moment.create({ userId, kind: 'note', status: 'ended', taps: [{ x: 0, y: 0 }], clientId: 'c-1' })).rejects.toThrow(/duplicate/i);
    await Moment.create({ userId: uid(), kind: 'note', status: 'ended', taps: [{ x: 0, y: 0 }], clientId: 'c-1' });
    // two sets without a clientId do not collide
    await Moment.create({ userId, kind: 'set', status: 'playing', taps: [{ x: 0, y: 0 }], plan });
    await Moment.create({ userId, kind: 'set', status: 'playing', taps: [{ x: 0, y: 0 }], plan });
    const idx = Moment.schema.indexes().map(([k]) => JSON.stringify(k));
    expect(idx).toEqual(expect.arrayContaining(['{"userId":1,"createdAt":-1}', '{"userId":1,"clientId":1}']));
    expect(Moment.schema.indexes().some(([, o]) => o && 'expireAfterSeconds' in o)).toBe(false); // no TTL
  });
});

describe('MomentRow (D-03)', () => {
  test('a user row is a steer only; an HR row is one of the HR kinds only', async () => {
    const base = { userId: uid(), momentId: uid(), at: new Date(), atTrack: 2 };
    await expect(MomentRow.create({ ...base, src: 'user', kind: 'steer', d: -1 })).resolves.toBeTruthy();
    await expect(MomentRow.create({ ...base, src: 'user', kind: 'offer_accepted', d: -1 })).rejects.toThrow();
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'steer', d: -1 })).rejects.toThrow();
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'offer_declined', d: 1 })).resolves.toBeTruthy();
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'body_state', bodyState: 'brisk' })).resolves.toBeTruthy();
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'body_state', bodyState: 'stressed' })).rejects.toThrow();
    await expect(MomentRow.create({ ...base, src: 'user', kind: 'steer', d: 3 })).rejects.toThrow();
  });

  test('source is a closed device kind, on hr_live only, and hr_live needs one (MB-603)', async () => {
    const base = { userId: uid(), momentId: uid(), at: new Date(), atTrack: 0 };
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'hr_live', source: 'ble_strap' })).resolves.toBeTruthy();
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'strap_settled' })).resolves.toBeTruthy();
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'hr_live' })).rejects.toThrow();
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'hr_live', source: 'garmin_connect' })).rejects.toThrow();
    await expect(MomentRow.create({ ...base, src: 'hr', kind: 'strap_settled', source: 'ble_strap' })).rejects.toThrow();
    await expect(MomentRow.create({ ...base, src: 'user', kind: 'hr_live', source: 'ble_strap' })).rejects.toThrow();
    await expect(MomentRow.create({ ...base, src: 'user', kind: 'steer', d: 1, source: 'ble_strap' })).rejects.toThrow();
  });

  test('only HR rows carry an expiry, HR_ROW_RETENTION_DAYS after the row', async () => {
    const at = new Date(Date.now() - 3600e3); // RA-3: from the clock, never a calendar day
    const base = { userId: uid(), momentId: uid(), at, atTrack: 1 };
    const u = await MomentRow.create({ ...base, src: 'user', kind: 'steer', d: 1 });
    const h = await MomentRow.create({ ...base, src: 'hr', kind: 'offer_unanswered', d: -1 });
    expect(u.expiresAt).toBeUndefined();
    expect(h.expiresAt.getTime()).toBe(at.getTime() + P.HR_ROW_RETENTION_DAYS * 86400000);
    const ttl = MomentRow.schema.indexes().find(([k]) => k.expiresAt === 1);
    expect(ttl[1]).toMatchObject({ expireAfterSeconds: 0, partialFilterExpression: { src: 'hr' } });
  });
});

describe('MomentTracks (D-04)', () => {
  test('expires PROVIDER_CONTENT_MAX_DAYS after it was written, one per moment', async () => {
    const createdAt = new Date(Date.now() - 3600e3); // RA-3: from the clock, never a calendar day
    const momentId = uid();
    const t = await MomentTracks.create({ userId: uid(), momentId, provider: 'spotify', tracks: [{ id: 'a' }], createdAt });
    expect(t.expiresAt.getTime()).toBe(createdAt.getTime() + PROVIDER_CONTENT_MAX_DAYS * 86400000);
    await expect(MomentTracks.create({ userId: uid(), momentId, provider: 'spotify', tracks: [] })).rejects.toThrow(/duplicate/i);
    const many = Array.from({ length: 51 }, (_, i) => ({ id: String(i) }));
    await expect(MomentTracks.create({ userId: uid(), momentId: uid(), provider: 'spotify', tracks: many })).rejects.toThrow();
  });

  // Owner ruling 2026-12-22 (round 2), Spotify Developer Terms IV.3.1.1: a moment keeps the track IDs only. The title,
  // the artist and the length are Spotify Content; the app fetches them from Spotify by ID when History shows them.
  test('holds track IDs only: a title, an artist or a length is refused, and a stored track has no other field', async () => {
    for (const extra of [{ title: 'T' }, { artist: 'A' }, { durMs: 1000 }]) {
      await expect(MomentTracks.create({ userId: uid(), momentId: uid(), provider: 'spotify', tracks: [{ id: 'a', ...extra }] }))
        .rejects.toThrow(/strict ?mode|not in schema/i); // RA-6: refused by the schema, not by anything else
    }
    const t = await MomentTracks.create({ userId: uid(), momentId: uid(), provider: 'spotify', tracks: [{ id: 'a' }, { id: 'b' }] });
    const raw = await MomentTracks.collection.findOne({ _id: t._id });
    expect(raw.tracks).toEqual([{ id: 'a' }, { id: 'b' }]);
  });
});
