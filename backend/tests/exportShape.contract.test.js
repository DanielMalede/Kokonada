'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
delete process.env.REDIS_URL;

// H-49, the export as the phone gets it: the phone writes a page that explains every field (mobile src/app/exportHtml.ts),
// so the shape is pinned here from the real code. One row of every exported collection, with EVERY path of its schema
// filled, goes through a real MongoDB and exportUserData; the answer must equal tests/fixtures/export-shape.json, which the
// phone's own test reads. A new field, collection or enum value fails here first, and then in the phone's dictionary.
// After a wanted change: UPDATE_EXPORT_SHAPE=1 npx jest tests/exportShape.contract.test.js, then explain the field there.

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.mock('../app/utils/biometricAudit', () => ({ logBiometricAccess: jest.fn(), auditedDecrypt: jest.fn() }));

const User = require('../app/models/User');
const { keyedPseudonym } = require('../app/utils/encryption');
const { emailHash } = require('../app/services/auth/codes');
const { exportUserData, COLLECTIONS } = require('../app/services/privacy/userDataExport');

jest.setTimeout(120000);

const FILE = path.join(__dirname, 'fixtures', 'export-shape.json');
const ME = '507f1f77bcf86cd799439011';
const NOBODY = '507f1f77bcf86cd799439012';
const AT = '2026-12-20T18:30:00.000Z';
let made = 0;
const nextId = () => `65a0000000000000000000${(0x10 + made++).toString(16)}`;

/** What the filler cannot know: encrypted JSON, closed encrypted words, the stored pseudonym, a free-form track. */
const GIVEN = {
  biometriclogs: { source: 'ble_strap', heartRate: 72 },
  healthsamples: { source: 'health_connect' },
  vitalsamples: { source: 'garmin' },
  medicalprofiles: { 'stateVector.status': 'resting', 'stateVector.stateId': 'rest' },
  playlistsessions: { contextPrompt: 'after work', moodKey: 'calm' },
  unclassifiedtracks: { track: { id: 't1', name: 'Song', artist: 'Artist' } },
  moments: { taps: [{ x: 0.25, y: -0.5 }, { x: 0.5, y: 0.1 }], 'answers.howNow': { x: 0.4, y: -0.2 }, tz: 'Asia/Jerusalem' },
  momentrows: { src: 'hr', kind: 'body_state', bodyState: 'brisk', d: 1, source: 'ble_strap' },
  learningrows: { facetKey: keyedPseudonym('kokonada:learning-facet:v1', `${ME}:tap.neg_low.energy`), value: 0.5 },
  authcodes: { emailHash: emailHash('me@example.test') },
};

const enumOf = (type) => {
  const own = type.enumValues?.length ? type.enumValues : type.caster?.enumValues?.length ? type.caster.enumValues : null;
  const said = own ?? type.options.enum ?? type.options.type?.[0]?.enum ?? null;
  const values = said && !Array.isArray(said) ? said.values ?? Object.values(said) : said;
  return values ? values.filter((v) => v !== null) : null;
};
const inner = (type) => type.schema ?? type.caster?.schema ?? null;

function valueOf(type, name) {
  const values = enumOf(type);
  if (type.instance === 'Array') return inner(type) ? [docOf(inner(type), `${name}.`, {})] : [values?.[0] ?? `${name.split('.').pop()} 1`];
  if (values?.length) return values[0];
  if (type.instance === 'Date') return new Date(AT);
  if (type.instance === 'ObjectId') return nextId();
  if (type.instance === 'Boolean') return true;
  if (type.instance === 'Number') return 0.5;
  if (type.options.get) return 42; // an encrypted number
  return `${name.split('.').pop()} 1`;
}

function docOf(schema, prefix, given) {
  const out = {};
  schema.eachPath((p, type) => {
    if (p === '__v' || p.includes('.$*')) return;
    const value = p === 'userId' && !prefix ? ME
      : `${prefix}${p}` in given ? given[`${prefix}${p}`]
        : type.instance === 'Embedded' ? docOf(type.schema, `${prefix}${p}.`, given) : valueOf(type, p);
    p.split('.').reduce((at, key, i, all) => {
      if (i === all.length - 1) at[key] = value;
      else at[key] ??= {};
      return at[key];
    }, out);
  });
  return out;
}

/** Every path of a value, list positions left out: `library.name`. */
function pathsOf(value, prefix = '', out = new Set()) {
  if (Array.isArray(value)) {
    if (value.some((v) => v && typeof v === 'object')) value.forEach((v) => pathsOf(v, prefix, out));
    else out.add(prefix);
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) pathsOf(v, prefix ? `${prefix}.${k}` : k, out);
  } else out.add(prefix);
  return out;
}

function schemaFacts(schema, prefix = '', facts = { paths: [], enums: {} }) {
  schema.eachPath((p, type) => {
    const name = `${prefix}${p}`;
    const kids = type.instance === 'Embedded' ? type.schema : inner(type);
    if (kids) { schemaFacts(kids, `${name}.`, facts); return; }
    if (type.instance === 'Mixed') return;
    facts.paths.push(name);
    const values = enumOf(type);
    if (values?.length) facts.enums[name] = values;
  });
  return facts;
}

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_export_shape' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const answer = async (id) => JSON.parse(JSON.stringify({ ...(await exportUserData(id)), exportedAt: AT }));

describe('H-49 · the shape of the export', () => {
  it('every field of every exported collection, as the phone receives it, is the committed shape', async () => {
    await User.collection.insertOne({
      _id: new mongoose.Types.ObjectId(NOBODY), ssoProvider: 'google', ssoId: 'g-2', email: 'new@example.test', displayName: '', createdAt: new Date(AT),
    });
    const me = new User({
      _id: ME, ssoProvider: 'google', ssoId: 'g-1', email: 'me@example.test', displayName: 'Dana <b>"Test"</b>', avatarUrl: 'https://example.test/a.png',
      musicProvider: 'spotify', wearableProvider: 'garmin', entitlements: { tier: 'free' }, createdAt: new Date(AT),
    });
    me.garminUserId = 'garmin-1'; // encrypted under the owner's id, so only once the document has it
    // BE-890: when the person linked Spotify is theirs (BE-865), so the export carries it: a value here, null for the account with no link.
    me.spotifyLinkedAt = new Date('2026-12-19T09:15:00.000Z');
    // BE-891: the facts about the account the export had left out. Every one has a value here so the wiring is pinned (a real account is
    // never both verified and signup-pending; the shape only needs each key to travel). A legacy account has none: null, below.
    me.emailVerified = true;
    me.emailVerifiedAt = new Date('2026-12-18T08:00:00.000Z');
    me.signupPendingAt = new Date('2026-12-18T07:55:00.000Z');
    me.activeDeviceId = 'installation-1';
    // BE-895: the six paths the completeness pin had left undecided, five now exported (the watch token's hash never is).
    me.spotifyScopes = 'user-read-private playlist-modify-private';
    me.spotifyRevocationErasedAt = new Date('2026-12-21T06:00:00.000Z');
    me.watchToken = { hash: 'not-for-the-export', createdAt: new Date('2026-12-17T10:00:00.000Z'), lastSeenAt: new Date('2026-12-22T11:30:00.000Z') };
    await me.save({ validateBeforeSave: false, timestamps: false });
    const facts = {};
    for (const { model, redact = [] } of COLLECTIONS) {
      const name = model.collection.name;
      const doc = new model(docOf(model.schema, '', GIVEN[name] ?? {})); // eslint-disable-line new-cap
      await doc.save({ validateBeforeSave: false, timestamps: false });
      const { paths, enums } = schemaFacts(model.schema);
      facts[name] = { paths: paths.filter((p) => !redact.includes(p)), enums };
    }

    const full = await answer(ME);
    const shape = {
      enums: Object.fromEntries(Object.entries(facts).map(([name, f]) => [name, f.enums])),
      full,
      empty: await answer(NOBODY),
    };
    // Nothing of the schema is missing from the answer, so the committed shape is the whole of it.
    const missing = Object.entries(facts).flatMap(([name, f]) => {
      const has = pathsOf(full.collections[name]);
      return f.paths.filter((p) => !has.has(p)).map((p) => `${name}.${p}`);
    });
    expect(missing).toEqual([]);

    if (process.env.UPDATE_EXPORT_SHAPE) fs.writeFileSync(FILE, `${JSON.stringify(shape, null, 1)}\n`);
    expect(shape).toEqual(JSON.parse(fs.readFileSync(FILE, 'utf8')));
  });
});
