'use strict';

const mongoose = require('mongoose');
const { VOCAB } = require('../contracts/wire');

// D-06 · "הסט הבא": the account's draft, carried across phones (OPEN-24). planVersion moves on every write and
// is the If-Match of H-02. The one-shot fields are cleared only by set_playing, by compare-and-clear against
// the snapshot that started playing (DEC-209).

const styles = { type: [{ type: String, enum: VOCAB.styleKey }], default: [], validate: (v) => v.length <= 3 };

const nextPlanSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  planVersion: { type: Number, default: 0, min: 0 },
  persistent: {
    setLenMin: { type: Number, enum: VOCAB.setLenMin, default: 40 },
    dir: { type: String, enum: VOCAB.planDir, default: 'auto' },
    variety: { type: String, enum: VOCAB.variety, default: 'middle' }, // "כמה גיוון": a closed music preference, plain like dir
    styles,
    excludeStyles: styles,
  },
  oneShot: {
    styles: { type: [{ type: String, enum: VOCAB.styleKey }], default: null, validate: (v) => v == null || v.length <= 3 },
    noLearn: { type: Boolean, default: false },
  },
}, { strict: 'throw', timestamps: { createdAt: false, updatedAt: true } });

// T5 · owner (b) at deploy.
nextPlanSchema.index({ userId: 1 }, { unique: true });

module.exports = mongoose.model('NextPlan', nextPlanSchema);
