'use strict';

// own:ops587-plan-c7, #346 RA-3: the OPS-587 plan's C-7 rests on connectDB running assertDbName
// BEFORE it logs `MongoDB connected [db=<name>]`. Pin the order on a real mongod, not the function alone.
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const connectDB = require('../app/config/db');

let mem;
const saved = { NODE_ENV: process.env.NODE_ENV, MONGO_DB_NAME: process.env.MONGO_DB_NAME, MONGO_URI: process.env.MONGO_URI };

beforeAll(async () => { mem = await MongoMemoryServer.create(); });
afterEach(async () => {
  jest.restoreAllMocks();
  await mongoose.disconnect();
  for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});
afterAll(async () => { await mem.stop(); });

describe('connectDB boot guard order (the OPS-587 plan C-7 premise)', () => {
  it('rejects and never logs "MongoDB connected" when the connection name differs from MONGO_DB_NAME', async () => {
    process.env.NODE_ENV = 'production';
    process.env.MONGO_DB_NAME = 'test';
    process.env.MONGO_URI = `${mem.getUri()}kokonada_other`;
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await expect(connectDB()).rejects.toThrow(/does not match expected MONGO_DB_NAME "test"/);
    expect(log.mock.calls.flat().join('\n')).not.toMatch(/MongoDB connected/);
  });

  it('logs exactly `MongoDB connected [db=test]` when MONGO_DB_NAME=test and the URI names test', async () => {
    process.env.NODE_ENV = 'production';
    process.env.MONGO_DB_NAME = 'test';
    process.env.MONGO_URI = `${mem.getUri()}test`;
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await expect(connectDB()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith('MongoDB connected [db=test]');
  });
});
