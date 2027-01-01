'use strict';

// R-12 / D-09 (BE-031): any Bluetooth heart-rate device is `ble_strap`, stored as itself (never as 'garmin'), and
// a withdrawal or a per-source erasure reaches those rows like every other source's. Real Mongo.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

jest.mock('../app/config/redis', () => ({ getRedis: () => null }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const BiometricLog = require('../app/models/BiometricLog');
const { WEARABLE_PROVIDERS, purgeWearableData } = require('../app/services/privacy/wearableErasure');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_ble_strap_source' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });

test('a strap reading is stored with source ble_strap, encrypted like any other', async () => {
  const u = new mongoose.Types.ObjectId();
  await BiometricLog.create({ userId: u, heartRate: 71, source: 'ble_strap', recordedAt: new Date() });
  const raw = await mongoose.connection.collection('biometriclogs').findOne({ userId: u });
  expect(raw.source).toBe('ble_strap');
  expect(typeof raw.heartRate).not.toBe('number'); // ciphertext at rest
  const doc = await BiometricLog.findOne({ userId: u });
  expect(doc.heartRate).toBe(71);
});

test('an unknown source is still refused, never coerced', async () => {
  await expect(BiometricLog.create({ userId: new mongoose.Types.ObjectId(), heartRate: 70, source: 'polar', recordedAt: new Date() }))
    .rejects.toThrow(/source/);
});

test('ble_strap is one of the sources a withdrawal erases, and its per-source purge removes only its rows', async () => {
  expect(WEARABLE_PROVIDERS).toContain('ble_strap');
  const u = new mongoose.Types.ObjectId();
  await BiometricLog.create({ userId: u, heartRate: 70, source: 'ble_strap', recordedAt: new Date() });
  await BiometricLog.create({ userId: u, heartRate: 70, source: 'health_connect', recordedAt: new Date() });
  const out = await purgeWearableData(u, 'ble_strap');
  expect(out.biometricLogs).toBe(1);
  expect(await BiometricLog.countDocuments({ userId: u })).toBe(1);
});
