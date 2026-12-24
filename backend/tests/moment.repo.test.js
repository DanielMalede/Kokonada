'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// The interface track 3 ships for track 4 (docs/contracts/README.md): momentRepo.appendRow, eraseHrRows and
// mirrorOffers, against a real Mongo and the real consent service. An HR row needs a current grant, re-read at
// write; a withdrawal erases the HR rows in EVERY moment and keeps every user row, answer and learning row
// (DEC-213, ADR-0020).

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const momentRepo = require('../app/repositories/momentRepo');
const Moment = require('../app/models/Moment');
const MomentRow = require('../app/models/MomentRow');
const LearningRow = require('../app/models/LearningRow');
const MomentTracks = require('../app/models/MomentTracks');
const ConsentRecord = require('../app/models/ConsentRecord');
const ledger = require('../app/services/learning/ledger');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

let stop;
beforeAll(async () => { stop = await startMongo('kokonada_moment_repo'); });
afterAll(async () => stop());

const plan = {
  v: 1, setLenMin: 40, dir: 'down', line: { start: 0.5, end: 0.2, shape: 'ease_down' }, styles: [], excludeStyles: [],
  noLearn: false, fitAskDrawn: true, consentGrantId: null, lang: 'he', source: { kind: 'next', fromMomentId: null },
  builtAt: new Date().toISOString(),
};

const grant = (userId) => ConsentRecord.create({
  userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'],
});
const withdraw = (userId) => ConsentRecord.create({
  userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date(),
});

async function setMoment(userId) {
  const setId = new (require('mongoose').Types.ObjectId)().toString();
  const { moment } = await momentRepo.createSetMoment({ setId, userId, plan, taps: [{ x: 0.1, y: 0.2 }], contextKey: 'walking', provider: 'spotify' });
  return moment;
}

describe('momentRepo for track 4', () => {
  test('an HR row needs a current grant, re-read at write; a user row does not', async () => {
    const { userId } = await makeUser();
    const m = await setMoment(userId);
    expect(await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'offer_accepted', d: -1, atTrack: 2 }))
      .toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
    await grant(userId);
    expect((await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'offer_accepted', d: -1, atTrack: 2 })).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 5));
    await withdraw(userId);
    expect(await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'offer_declined', d: 1, atTrack: 3 }))
      .toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
    expect((await momentRepo.appendRow({ userId, momentId: m._id, src: 'user', kind: 'steer', d: 1, atTrack: 3 })).ok).toBe(true);
    const other = await makeUser();
    expect(await momentRepo.appendRow({ userId: other.userId, momentId: m._id, src: 'user', kind: 'steer', d: 1, atTrack: 3 }))
      .toEqual({ ok: false, code: 'NOT_FOUND' });
  });

  test('a withdrawal erases HR rows in every moment and keeps steer rows, answers and learning', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const a = await setMoment(userId);
    const b = await setMoment(userId);
    for (const m of [a, b]) {
      await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'body_state', bodyState: 'quiet', atTrack: 0 });
      await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'offer_accepted', d: -1, atTrack: 1 });
      await momentRepo.appendRow({ userId, momentId: m._id, src: 'user', kind: 'steer', d: -1, atTrack: 2 });
    }
    await momentRepo.setAnswers(userId, a._id, { fit: 'yes', reasons: [], howNow: { x: 0.1, y: 0.1 }, mode: 'asked' });
    await ledger.writeSetEnd({ moment: a, rows: await momentRepo.rowsOf(userId, a._id) });
    const learningBefore = await LearningRow.countDocuments({ userId });
    expect(learningBefore).toBeGreaterThan(0);

    const other = await makeUser();
    await grant(other.userId);
    const o = await setMoment(other.userId);
    await momentRepo.appendRow({ userId: other.userId, momentId: o._id, src: 'hr', kind: 'source_lost', atTrack: 1 });

    expect(await momentRepo.eraseHrRows({ userId })).toEqual({ deleted: 4 });
    expect(await MomentRow.countDocuments({ userId, src: 'hr' })).toBe(0);
    expect(await MomentRow.countDocuments({ userId, src: 'user' })).toBe(2);
    expect(await MomentRow.countDocuments({ userId: other.userId, src: 'hr' })).toBe(1);
    expect(await LearningRow.countDocuments({ userId })).toBe(learningBefore);
    expect((await Moment.findById(a._id)).answers.fit).toBe('yes');
  });

  test('eraseHrRows bounded by `before` keeps rows recorded after it', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const m = await setMoment(userId);
    await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'offer_unanswered', d: 1, atTrack: 1, at: new Date('2026-12-01T00:00:00Z') });
    await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'offer_unanswered', d: 1, atTrack: 2, at: new Date('2026-12-10T00:00:00Z') });
    expect(await momentRepo.eraseHrRows({ userId, before: new Date('2026-12-05T00:00:00Z') })).toEqual({ deleted: 1 });
    expect(await MomentRow.countDocuments({ userId, src: 'hr' })).toBe(1);
  });

  test('mirrorOffers writes the counters durably and refuses values outside the contract', async () => {
    const { userId } = await makeUser();
    const m = await setMoment(userId);
    expect(await momentRepo.mirrorOffers({ userId, momentId: m._id }, { shownCount: 1, declinedDirs: ['softer'], lastShownAtTrack: 3 })).toEqual({ matched: 1 });
    const back = await Moment.findById(m._id).lean();
    expect(back.offers).toEqual({ shownCount: 1, declinedDirs: ['softer'], lastShownAtTrack: 3 });
    await expect(momentRepo.mirrorOffers({ userId, momentId: m._id }, { shownCount: 3 })).rejects.toThrow();
    await expect(momentRepo.mirrorOffers({ userId, momentId: m._id }, { declinedDirs: ['sideways'] })).rejects.toThrow();
  });

  // SEC-379-6: what the body said (bodyState) and which way a row moved the line (d) are encrypted at rest, bound to
  // the owner; the rows read back hydrated and decrypted.
  test('a MomentRow stores bodyState and d as ciphertext bound to the owner; rowsOf reads them back', async () => {
    const { decrypt } = require('../app/utils/encryption');
    const { userId } = await makeUser();
    const other = await makeUser();
    const m = await setMoment(userId);
    await grant(userId);
    expect((await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'body_state', bodyState: 'brisk', atTrack: 1 })).ok).toBe(true);
    expect((await momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'offer_accepted', d: -1, atTrack: 2 })).ok).toBe(true);
    expect((await momentRepo.appendRow({ userId, momentId: m._id, src: 'user', kind: 'steer', d: 1, atTrack: 3 })).ok).toBe(true);

    const raw = await MomentRow.collection.find({ momentId: m._id }).sort({ atTrack: 1 }).toArray();
    expect(raw).toHaveLength(3);
    expect(JSON.stringify(raw)).not.toMatch(/brisk/);
    for (const r of raw.filter((x) => x.d != null)) {
      expect(typeof r.d).toBe('string');
      expect(['-1', '1']).not.toContain(r.d);
      expect(decrypt(r.d, false, userId)).toMatch(/^-?1$/);
      expect(() => decrypt(r.d, false, other.userId)).toThrow();
    }
    expect(decrypt(raw[0].bodyState, false, userId)).toBe('brisk');
    expect(() => decrypt(raw[0].bodyState, false, other.userId)).toThrow();

    const rows = await momentRepo.rowsOf(userId, m._id);
    expect(rows.map((r) => [r.src, r.kind, r.d, r.bodyState, r.atTrack])).toEqual([
      ['hr', 'body_state', null, 'brisk', 1],
      ['hr', 'offer_accepted', -1, null, 2],
      ['user', 'steer', 1, null, 3],
    ]);
    await expect(momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'body_state', bodyState: 'elated', atTrack: 4 })).rejects.toThrow();
    await expect(momentRepo.appendRow({ userId, momentId: m._id, src: 'user', kind: 'steer', d: 2, atTrack: 4 })).rejects.toThrow();
    await expect(momentRepo.appendRow({ userId, momentId: m._id, src: 'hr', kind: 'offer_accepted', d: -1, bodyState: 'quiet', atTrack: 4 })).rejects.toThrow();
  });

  // SEC-379-11: taps and "how now" are bound to their owner. The owner's id decrypts them; no AAD and another
  // user's id do not, and a ciphertext lifted into another user's moment reads as nothing there.
  test('Moment taps and answers.howNow decrypt only under the owner\'s id', async () => {
    const { decrypt } = require('../app/utils/encryption');
    const a = await makeUser();
    const b = await makeUser();
    const m = await setMoment(a.userId);
    await momentRepo.setAnswers(a.userId, m._id, { fit: 'yes', reasons: [], howNow: { x: 0.25, y: -0.5 }, mode: 'volunteered' });
    const raw = await Moment.collection.findOne({ _id: m._id });
    expect(JSON.stringify(raw)).not.toMatch(/0\.25|-0\.5/);
    for (const blob of [raw.taps, raw.answers.howNow]) {
      expect(typeof blob).toBe('string');
      expect(() => decrypt(blob, false, a.userId)).not.toThrow();
      expect(() => decrypt(blob, false, b.userId)).toThrow();
      expect(() => decrypt(blob)).toThrow();
    }
    expect(JSON.parse(decrypt(raw.answers.howNow, false, a.userId))).toEqual({ x: 0.25, y: -0.5 });

    // A row swap: A's ciphertexts written into B's moment decrypt to nothing there.
    const mb = await setMoment(b.userId);
    await Moment.collection.updateOne({ _id: mb._id }, { $set: { taps: raw.taps, 'answers.howNow': raw.answers.howNow } });
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const swapped = await Moment.findById(mb._id);
      expect(swapped.tapsList()).toEqual([]);
      expect(swapped.howNowValue()).toBeNull();
    } finally {
      errors.mockRestore();
    }
  });

  // SEC-379-10: a setId alone never reaches another user's moment or its tracks.
  test('createSetMoment and saveTracks are scoped to the owner: another user\'s setId yields nothing of theirs and writes nothing', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const m = await setMoment(a.userId);
    const got = await momentRepo.createSetMoment({ setId: String(m._id), userId: b.userId, plan, taps: [{ x: 0.9, y: 0.9 }], contextKey: null, provider: 'spotify' });
    expect(got.moment).toBeNull();
    expect(got.created).toBe(false);
    expect(await Moment.countDocuments({ _id: m._id })).toBe(1);
    expect(String((await Moment.findById(m._id)).userId)).toBe(a.userId);

    const tracks = [{ id: 'spotify:track:1', title: 'One', artist: 'A', durMs: 1000, art: 'https://i.scdn.co/image/cover300' }];
    expect(await momentRepo.saveTracks({ userId: b.userId, momentId: m._id, provider: 'spotify', tracks })).toBeNull();
    expect(await MomentTracks.countDocuments({ momentId: m._id })).toBe(0);
    const mine = await momentRepo.saveTracks({ userId: a.userId, momentId: m._id, provider: 'spotify', tracks });
    expect(String(mine.userId)).toBe(a.userId);
    // IDs only (owner ruling 2026-12-22, round 2): the title, artist and length the set engine holds are not stored.
    expect((await MomentTracks.collection.findOne({ momentId: m._id })).tracks).toEqual([{ id: 'spotify:track:1' }]);
    // BE-717: the cover URL the set engine holds for the wire is never stored in a moment.
    expect(JSON.stringify(await MomentTracks.collection.findOne({ momentId: m._id }))).not.toContain('scdn');
    // A repeat by the other user never hands back the owner's tracks.
    expect(await momentRepo.saveTracks({ userId: b.userId, momentId: m._id, provider: 'spotify', tracks })).toBeNull();
  });

  // RA-8 (resilience-auditor on #379 at 69b5039): an id that is not a string was stored as "[object Object]". Only
  // non-empty string ids are kept; a list left with none stores nothing.
  test('saveTracks keeps only string ids', async () => {
    const { userId } = await makeUser();
    const m = await setMoment(userId);
    const kept = await momentRepo.saveTracks({ userId, momentId: m._id, provider: 'spotify', tracks: [{ id: {} }, { id: 7 }, { id: 'spotify:track:2' }, { id: '' }, null] });
    expect(kept).not.toBeNull();
    expect((await MomentTracks.collection.findOne({ momentId: m._id })).tracks).toEqual([{ id: 'spotify:track:2' }]);
    const n = await setMoment(userId);
    expect(await momentRepo.saveTracks({ userId, momentId: n._id, provider: 'spotify', tracks: [{ id: {} }] })).toBeNull();
    expect(await MomentTracks.countDocuments({ momentId: n._id })).toBe(0);
  });

  // SEC-379-3: the filter carries the owner, so a momentId alone never reaches another user's moment.
  test('mirrorOffers on another user\'s moment matches nothing and leaves its counters as they were', async () => {
    const { userId } = await makeUser();
    const other = await makeUser();
    const m = await setMoment(userId);
    await momentRepo.mirrorOffers({ userId, momentId: m._id }, { shownCount: 1, declinedDirs: ['softer'], lastShownAtTrack: 3 });
    expect(await momentRepo.mirrorOffers({ userId: other.userId, momentId: m._id }, { shownCount: 2, declinedDirs: ['softer', 'livelier'], lastShownAtTrack: 9 }))
      .toEqual({ matched: 0 });
    expect((await Moment.findById(m._id).lean()).offers).toEqual({ shownCount: 1, declinedDirs: ['softer'], lastShownAtTrack: 3 });
    // The old positional form (a bare momentId) is refused, so a caller not yet adapted fails loudly, never silently.
    await expect(momentRepo.mirrorOffers(m._id, { shownCount: 2 })).rejects.toThrow();
    expect((await Moment.findById(m._id).lean()).offers.shownCount).toBe(1);
  });
});
