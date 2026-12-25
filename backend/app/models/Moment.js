'use strict';

const mongoose = require('mongoose');
const { encryptedString, bindEncryptedAadOnUpdate } = require('./encryptedField');
const { VOCAB } = require('../contracts/wire');
const { zoneOf } = require('../utils/timeZone');

// D-01 · the durable record of one set (or one note saved without music); ADR-0020. For a set, _id is the
// setId. Lives until the user deletes it or the account is deleted: NO TTL. No field for a heart-rate value,
// a skip, a track (that is MomentTracks) or the journal words (they never reach the server, DEC-215).
// Taps, howNow and the time zone are encrypted at rest, AAD-bound to the owner (ADR-0005; OPEN-29).

const isAxis = (v) => typeof v === 'number' && Number.isFinite(v) && v >= -1 && v <= 1;

function castError(msg) {
  const err = new Error(msg);
  err.name = 'CastError';
  return err;
}

function serializeTaps(v) {
  if (!Array.isArray(v) || v.length < 1 || v.length > 3) throw castError('taps: 1 to 3 points');
  return JSON.stringify(v.map((t) => {
    if (!t || !isAxis(t.x) || !isAxis(t.y)) throw castError('taps: each point in [-1,1]');
    return { x: t.x, y: t.y };
  }));
}

function serializePoint(v) {
  if (!v || !isAxis(v.x) || !isAxis(v.y)) throw castError('howNow: a point in [-1,1]');
  return JSON.stringify({ x: v.x, y: v.y });
}

// The zone name is checked before it is encrypted (a validator would only ever see the ciphertext).
function encryptedZone() {
  const field = encryptedString({ default: null });
  const encSet = field.set;
  field.set = function set(v) {
    if (v == null) return null;
    if (zoneOf(v) === null) throw castError('tz: a known IANA zone');
    return encSet.call(this, v);
  };
  return field;
}

// An encrypted JSON field: the value is validated and serialised, then the shared encrypted setter binds it to
// the owner. A plain string is a stored ciphertext coming back (hydration) and passes to the setter as is.
function encryptedJson(serialize, opts) {
  const field = encryptedString(opts);
  const encSet = field.set;
  field.set = function set(v) {
    if (v == null || typeof v === 'string') return encSet.call(this, v);
    return encSet.call(this, serialize(v));
  };
  return field;
}

const planSchema = new mongoose.Schema({
  v: { type: Number, enum: [1], required: true },
  setLenMin: { type: Number, enum: VOCAB.setLenMin, required: true },
  dir: { type: String, enum: VOCAB.planDir, required: true },
  // Absent on a moment built before the field existed (it reads middle); never null.
  variety: { type: String, enum: VOCAB.variety, validate: { validator: (v) => v !== null, message: 'variety is one of the five steps or absent' } },
  line: {
    start: { type: Number, min: 0, max: 1, required: true },
    end: { type: Number, min: 0, max: 1, required: true },
    shape: { type: String, enum: ['flat', 'ease_down', 'ease_up', 'auto'], required: true },
  },
  styles: { type: [{ type: String, enum: VOCAB.styleKey }], validate: (v) => v.length <= 3 },
  excludeStyles: { type: [{ type: String, enum: VOCAB.styleKey }], validate: (v) => v.length <= 3 },
  noLearn: { type: Boolean, default: false },
  fitAskDrawn: { type: Boolean, default: false },
  consentGrantId: { type: mongoose.Schema.Types.ObjectId, default: null },
  lang: { type: String, enum: ['he', 'en'], required: true },
  source: {
    kind: { type: String, enum: ['next', 'repeat'], required: true },
    fromMomentId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  builtAt: { type: Date, required: true },
}, { _id: false, strict: 'throw' });

const momentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['set', 'note'], required: true },
  clientId: { type: String, default: undefined },
  createdAt: { type: Date, default: Date.now },
  endedAt: { type: Date, default: null },
  status: { type: String, enum: ['playing', 'ended'], required: true },
  taps: encryptedJson(serializeTaps, { required: true }),
  contextKey: { type: String, enum: [...VOCAB.contextKey, null], default: null },
  plan: { type: planSchema, default: null },
  answers: {
    fit: { type: String, enum: [...VOCAB.fit, null], default: null },
    reasons: {
      type: [{ type: String, enum: VOCAB.reason }],
      default: [],
      validate: (v) => v.length <= 3,
    },
    howNow: encryptedJson(serializePoint, { default: null }),
    mode: { type: String, enum: ['asked', 'volunteered', null], default: null },
    answeredAt: { type: Date, default: null },
  },
  offers: {
    shownCount: { type: Number, min: 0, max: 2, default: 0 },
    declinedDirs: {
      type: [{ type: String, enum: VOCAB.offerDir }],
      default: [],
      validate: (v) => v.length <= 2,
    },
    lastShownAtTrack: { type: Number, default: null },
  },
  provider: { type: String, enum: ['spotify', null], default: null },
  tz: encryptedZone(),
}, {
  strict: 'throw',
  toJSON: { getters: true },
  toObject: { getters: true },
});

const parseJson = (s) => {
  if (s == null) return null;
  try { return JSON.parse(s); } catch { return null; }
};

/** The decrypted taps, as the user wrote them. */
momentSchema.methods.tapsList = function tapsList() {
  return parseJson(this.taps) ?? [];
};
/** The decrypted "ואיך עכשיו?" point, or null. */
momentSchema.methods.howNowValue = function howNowValue() {
  return parseJson(this.answers?.howNow);
};

// T5 · owner (b) at deploy.
momentSchema.index({ userId: 1, createdAt: -1 });
momentSchema.index({ userId: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } });

momentSchema.plugin(bindEncryptedAadOnUpdate);

module.exports = mongoose.model('Moment', momentSchema);
