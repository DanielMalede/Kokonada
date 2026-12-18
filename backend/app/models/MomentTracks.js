'use strict';

const mongoose = require('mongoose');
const { PROVIDER_CONTENT_MAX_DAYS } = require('../config/retention');

// D-04 · the tracks that played in a moment, in order ("מה התנגן"). Spotify Content: never sent to the LLM,
// never learned from (ADR-0011 §3, ADR-0012). Expires PROVIDER_CONTENT_MAX_DAYS after it was written (DEC-041).

const DAY_MS = 86400000;

const trackSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, default: '' },
  artist: { type: String, default: '' },
  durMs: { type: Number, default: null },
}, { _id: false });

const momentTracksSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  momentId: { type: mongoose.Schema.Types.ObjectId, required: true },
  provider: { type: String, enum: ['spotify'], required: true },
  tracks: { type: [trackSchema], default: [], validate: (v) => v.length <= 50 },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date },
}, { strict: 'throw' });

momentTracksSchema.pre('validate', function setExpiry() {
  this.expiresAt = new Date(new Date(this.createdAt).getTime() + PROVIDER_CONTENT_MAX_DAYS * DAY_MS);
});

// T5 · owner (b) at deploy.
momentTracksSchema.index({ momentId: 1 }, { unique: true });
momentTracksSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('MomentTracks', momentTracksSchema);
