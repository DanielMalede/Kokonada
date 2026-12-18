'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
delete process.env.REDIS_URL;

// RA-1 (#382): the portability export carries the three track-6 collections, with no secret of theirs.
jest.mock('../app/utils/biometricAudit', () => ({ logBiometricAccess: jest.fn(), auditedDecrypt: jest.fn() }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const Device = require('../app/models/Device');
const EmailChange = require('../app/models/EmailChange');
const AuthCode = require('../app/models/AuthCode');
const codes = require('../app/services/auth/codes');
const { exportUserData } = require('../app/services/privacy/userDataExport');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_t6_export' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([User, Device, EmailChange, AuthCode].map((m) => m.deleteMany({})));
});

const NOW = new Date('2026-12-17T10:00:00Z');
const ME = 'me@example.test';

describe('RA-1 · the export carries the account\'s phones, email changes and codes', () => {
  it('serializes each of the three for the subject only, and never a secret of theirs', async () => {
    const me = await User.create({ email: ME, ssoProvider: 'password', ssoId: ME });
    const other = new mongoose.Types.ObjectId();
    await Device.create([
      { userId: me._id, installationId: 'i-1', publicKey: 'pk', model: 'Pixel 8', firstSeenAt: NOW, eraseJti: 'secret-jti' },
      { userId: other, installationId: 'i-2', publicKey: 'pk', firstSeenAt: NOW },
    ]);
    await EmailChange.create([
      { userId: me._id, oldEmail: ME, newEmail: 'new@example.test', createdAt: NOW, undoUntil: NOW, undoTokenHash: 'secret-undo' },
      { userId: other, oldEmail: 'o@example.test', newEmail: 'p@example.test', createdAt: NOW, undoUntil: NOW },
    ]);
    const rows = [
      { emailHash: codes.emailHash(ME), purpose: 'reset', userId: null },         // a reset code: no userId yet
      { emailHash: codes.emailHash(ME), purpose: 'email_change', userId: me._id },
      { emailHash: codes.emailHash('someone@else.test'), purpose: 'reset', userId: null },
      // SEC-382-11: a row tied to the subject's address that belongs to ANOTHER account (the previous holder's code,
      // or another user's change request to this address) is not the subject's data.
      { emailHash: codes.emailHash(ME), purpose: 'email_change', userId: other },
    ];
    await AuthCode.create(rows.map((r) => ({ ...r, codeHash: 'secret-code', createdAt: NOW, expiresAt: NOW })));

    const out = await exportUserData(me._id);

    expect(out.collections.devices).toHaveLength(1);
    expect(out.collections.devices[0].installationId).toBe('i-1');
    expect(out.collections.emailchanges).toHaveLength(1);
    expect(out.collections.emailchanges[0].newEmail).toBe('new@example.test');
    expect(out.collections.authcodes).toHaveLength(2);
    expect(out.collections.authcodes.some((r) => String(r.userId) === String(other))).toBe(false);
    expect(JSON.stringify(out)).not.toMatch(/secret-jti|secret-undo|secret-code/);
  });
});
