'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-843 · H-13 POST /api/moments/:momentId/report: "לדווח על המשפט הזה" (prototype :963). Over real HTTP, the real
// moments router and requireToken, a real Mongo and two accounts. The report names WHICH sentence by its key (the
// receipt head of that moment, a closed list) and the reason (a closed list); it carries no words of the person and
// no free text, so a body with any other field is refused. It is idempotent per (moment, sentence), rate-limited per
// account, deleted with its moment (H-08) and with the account, in the export (H-49), and it expires on its own clock.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/utils/biometricAudit', () => ({ logBiometricAccess: jest.fn(), auditedDecrypt: jest.fn() }));

const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const momentRepo = require('../app/repositories/momentRepo');
const SentenceReport = require('../app/models/SentenceReport');
const { eraseUserChildData } = require('../app/services/privacy/erasure');
const { exportUserData } = require('../app/services/privacy/userDataExport');
const { recordConsent, withdrawConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_sentence_report_http');
  app = buildApp();
  // The unique (account, moment, sentence) index is built in the background after the model is compiled; a repeat that arrives before it
  // exists is stored twice (a 201, not a 200). Wait for it, as the models' own init() does.
  await SentenceReport.init();
});
afterAll(async () => stop());

const plan = {
  v: 1, setLenMin: 40, dir: 'down', line: { start: 0.5, end: 0.2, shape: 'ease_down' }, styles: [], excludeStyles: [],
  noLearn: false, fitAskDrawn: true, consentGrantId: null, lang: 'he', source: { kind: 'next', fromMomentId: null },
  builtAt: new Date().toISOString(),
};
let seq = 0;
const setIdOf = () => `64c0000000000000000${String(1000 + (seq += 1)).padStart(5, '0')}`;
async function setMoment(u) {
  const { moment } = await momentRepo.createSetMoment({ setId: setIdOf(), userId: u.userId, plan, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, provider: 'spotify' });
  return String(moment._id);
}
// BE-903: a report of the strap's settling sentence is kept only under a current health-data grant, so the tests that report every key give one.
const granted = async (u) => { await recordConsent(u.userId, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] }); return u; };
const report = (u, momentId, body) => request(app).post(`/api/moments/${momentId}/report`).set('Authorization', u.auth).send(body);

test('a report is kept once per sentence: 201 first, 200 for a repeat; nothing but the key, the reason and the language is stored', async () => {
  const a = await granted(await makeUser());
  const m = await setMoment(a);
  const r1 = await report(a, m, { sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' });
  expect([r1.status, r1.body]).toEqual([201, {}]);
  const r2 = await report(a, m, { sentenceKey: 'rcpt.head.down', reason: 'offensive', lang: 'he' });
  expect([r2.status, r2.body]).toEqual([200, {}]);
  const rows = await SentenceReport.find({ userId: a.userId }).lean();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' });
  expect(String(rows[0].momentId)).toBe(m);
  const kept = Object.keys(rows[0]).sort();
  expect(kept).toEqual(['__v', '_id', 'createdAt', 'expiresAt', 'lang', 'momentId', 'reason', 'sentenceKey', 'userId']);
  // Its own clock: 90 days from the report.
  expect(rows[0].expiresAt.getTime() - rows[0].createdAt.getTime()).toBe(90 * 86400000);
  // Another sentence of the same moment is its own report.
  expect((await report(a, m, { sentenceKey: 'rcpt.head.bleWarm', reason: 'other' })).status).toBe(201);
});

test('another account\'s moment, a note and an unknown id read as not found; nothing is written', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const m = await setMoment(a);
  const r = await report(b, m, { sentenceKey: 'rcpt.head.down', reason: 'untrue' });
  expect([r.status, r.body]).toEqual([404, { code: 'NOT_FOUND' }]);
  const note = await momentRepo.createNote({ userId: a.userId, clientId: '3f2b8f1e-6a1c-4b0e-9f43-0c9a5d3e7a12', clientAt: new Date().toISOString(), taps: [{ x: 0, y: 0 }], contextKey: null });
  expect((await report(a, String(note.moment._id), { sentenceKey: 'rcpt.head.auto', reason: 'other' })).status).toBe(404);
  expect((await report(a, 'not-an-id', { sentenceKey: 'rcpt.head.auto', reason: 'other' })).status).toBe(404);
  expect(await SentenceReport.countDocuments({ userId: b.userId })).toBe(0);
  expect(await SentenceReport.countDocuments({ momentId: m })).toBe(0);
});

test('a key or a reason off the closed list, a missing one, words of the person or any other field: 400', async () => {
  const a = await makeUser();
  const m = await setMoment(a);
  for (const body of [
    { sentenceKey: 'rcpt.head.sideways', reason: 'untrue' },
    { sentenceKey: 'למה המוזיקה הזו', reason: 'untrue' },
    { sentenceKey: 'rcpt.head.down', reason: 'boring' },
    { sentenceKey: 'rcpt.head.down' },
    { reason: 'untrue' },
    { sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'fr' },
    { sentenceKey: 'rcpt.head.down', reason: 'untrue', note: 'my own words' },
    { sentenceKey: 'rcpt.head.down', reason: 'untrue', sentence: 'the text I saw' },
  ]) {
    const r = await report(a, m, body);
    expect([r.status, r.body]).toEqual([400, { code: 'BAD_REQUEST' }]);
  }
  expect(await SentenceReport.countDocuments({ userId: a.userId })).toBe(0);
});

test('no access token: 401', async () => {
  const a = await makeUser();
  const m = await setMoment(a);
  const r = await request(app).post(`/api/moments/${m}/report`).send({ sentenceKey: 'rcpt.head.down', reason: 'untrue' });
  expect(r.status).toBe(401);
});

test('per account, at most 10 reports an hour: then 429 RATE_LIMITED with retryAfterSec; another account is not held', async () => {
  const a = await granted(await makeUser());
  const b = await makeUser();
  const keys = ['rcpt.head.auto', 'rcpt.head.autoNone', 'rcpt.head.bleWarm', 'rcpt.head.stay', 'rcpt.head.down', 'rcpt.head.up'];
  const ms = [await setMoment(a), await setMoment(a)];
  let n = 0;
  for (const m of ms) {
    for (const k of keys) {
      if (n < 10) expect((await report(a, m, { sentenceKey: k, reason: 'other' })).status).toBe(201);
      n += 1;
    }
  }
  const over = await report(a, ms[1], { sentenceKey: 'rcpt.head.up', reason: 'other' });
  expect(over.status).toBe(429);
  expect(over.body.code).toBe('RATE_LIMITED');
  expect(Number.isInteger(over.body.retryAfterSec) && over.body.retryAfterSec >= 1).toBe(true);
  expect((await report(b, await setMoment(b), { sentenceKey: 'rcpt.head.up', reason: 'other' })).status).toBe(201);
});

test('deleting the moment (H-08) deletes its reports, and no other moment\'s', async () => {
  const a = await makeUser();
  const m1 = await setMoment(a);
  const m2 = await setMoment(a);
  await report(a, m1, { sentenceKey: 'rcpt.head.down', reason: 'untrue' });
  await report(a, m2, { sentenceKey: 'rcpt.head.down', reason: 'untrue' });
  const del = await request(app).delete(`/api/moments/${m1}`).set('Authorization', a.auth);
  expect(del.status).toBeLessThan(300);
  expect(await SentenceReport.countDocuments({ momentId: m1 })).toBe(0);
  expect(await SentenceReport.countDocuments({ momentId: m2 })).toBe(1);
});

test('the account\'s erasure deletes its reports, and only its own; the export holds them', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const ma = await setMoment(a);
  const mb = await setMoment(b);
  await report(a, ma, { sentenceKey: 'rcpt.head.stay', reason: 'offensive', lang: 'en' });
  await report(b, mb, { sentenceKey: 'rcpt.head.stay', reason: 'offensive' });

  const out = JSON.parse(JSON.stringify(await exportUserData(a.userId)));
  expect(out.collections.sentencereports).toHaveLength(1);
  expect(out.collections.sentencereports[0]).toMatchObject({ momentId: ma, sentenceKey: 'rcpt.head.stay', reason: 'offensive', lang: 'en' });

  await eraseUserChildData(a.userId);
  expect(await SentenceReport.countDocuments({ userId: a.userId })).toBe(0);
  expect(await SentenceReport.countDocuments({ userId: b.userId })).toBe(1);
});

// BE-886: a report made while its moment is being deleted (H-08) must not outlive it: the moment is read again after the
// insert, as saveTracks does, and a report left without its moment goes. Here the deletion lands between the read and the write.
test('a report whose moment is deleted while it is written does not stay: 404, nothing kept', async () => {
  const a = await makeUser();
  const m = await setMoment(a);
  const realCreate = SentenceReport.create.bind(SentenceReport);
  const spy = jest.spyOn(SentenceReport, 'create').mockImplementation(async (doc) => {
    await momentRepo.deleteMoment(a.userId, m); // the deletion runs now, before the report lands
    return realCreate(doc);
  });
  try {
    const r = await report(a, m, { sentenceKey: 'rcpt.head.down', reason: 'untrue' });
    expect([r.status, r.body]).toEqual([404, { code: 'NOT_FOUND' }]);
  } finally {
    spy.mockRestore();
  }
  expect(await SentenceReport.countDocuments({ userId: a.userId, momentId: m })).toBe(0);
});

// BE-903 (SEC-BP-26): a report whose key tells of the heart rate or the strap (the list the erasure uses) is a heart-rate trace. When
// it waited on another phone and the withdrawal came first, it must not be stored after the erasure that was meant to remove it.
describe('BE-903 · a health-telling report and a withdrawal', () => {
  const KEY = SentenceReport.HEALTH_TELLING_KEYS[0]; // 'rcpt.head.bleWarm'
  beforeEach(() => { jest.spyOn(console, 'info').mockImplementation(() => {}); });
  afterEach(() => { jest.restoreAllMocks(); });
  const grant = (u) => recordConsent(u.userId, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  const rowsOf = (u) => SentenceReport.find({ userId: u.userId }).lean();

  test('with a current grant it is stored (201), like any other', async () => {
    const a = await makeUser();
    await grant(a);
    const m = await setMoment(a);
    const r = await report(a, m, { sentenceKey: KEY, reason: 'untrue' });
    expect([r.status, r.body]).toEqual([201, {}]);
    expect(await rowsOf(a)).toHaveLength(1);
  });

  test('after a withdrawal it is answered 200 {} and not stored', async () => {
    const a = await makeUser();
    await grant(a);
    const m = await setMoment(a);
    await withdrawConsent(a.userId, HEALTH_CONSENT_PURPOSE);
    const r = await report(a, m, { sentenceKey: KEY, reason: 'untrue' });
    expect([r.status, r.body]).toEqual([200, {}]);
    expect(await rowsOf(a)).toHaveLength(0);
  });

  test('with no grant ever, the same: 200 {} and not stored', async () => {
    const a = await makeUser();
    const m = await setMoment(a);
    expect((await report(a, m, { sentenceKey: KEY, reason: 'other' })).status).toBe(200);
    expect(await rowsOf(a)).toHaveLength(0);
  });

  test('a withdrawal between the read of the consent and the write: the row is taken back, and the answer is the usual one', async () => {
    const a = await makeUser();
    await grant(a);
    const m = await setMoment(a);
    const real = SentenceReport.create.bind(SentenceReport);
    jest.spyOn(SentenceReport, 'create').mockImplementationOnce(async (...args) => {
      await withdrawConsent(a.userId, HEALTH_CONSENT_PURPOSE); // the other phone's withdrawal lands here (the erasure finds no row yet)
      return real(...args);
    });
    const r = await report(a, m, { sentenceKey: KEY, reason: 'untrue' });
    expect([r.status, r.body]).toEqual([201, {}]);
    expect(await rowsOf(a)).toHaveLength(0);
  });

  test('an ordinary key after a withdrawal is still stored', async () => {
    const a = await makeUser();
    await grant(a);
    const m = await setMoment(a);
    await withdrawConsent(a.userId, HEALTH_CONSENT_PURPOSE);
    const r = await report(a, m, { sentenceKey: 'rcpt.head.down', reason: 'untrue' });
    expect([r.status, r.body]).toEqual([201, {}]);
    expect((await rowsOf(a)).map((x) => x.sentenceKey)).toEqual(['rcpt.head.down']);
  });

  test('the controller reads the erasure\'s own list, not a copy', () => {
    const erasure = require('../app/services/privacy/sentenceReportErasure');
    expect(erasure.HEALTH_TELLING_KEYS).toBe(SentenceReport.HEALTH_TELLING_KEYS);
    expect(require('fs').readFileSync(require('path').join(__dirname, '../app/controllers/sentenceReportController.js'), 'utf8')).toContain("require('../services/privacy/sentenceReportErasure')");
  });
});
