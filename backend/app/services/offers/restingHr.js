'use strict';

// The personal resting heart rate the body word is measured against (OPEN-05). Only Health Connect's resting
// rate is read: Garmin Connect is display only and never feeds the body word or an offer (DEC-211, ADR-0018),
// so a Garmin value is excluded by the query, not filtered after it. Null when none is recent: the body word's
// default stands in. Never logs the value.

const VitalSample = require('../../models/VitalSample');

const RESTING_LOOKBACK_DAYS = 30;
const BODY_RESTING_SOURCES = Object.freeze(['health_connect']);

async function restingBpmFor(userId, { now = Date.now() } = {}) {
  if (!userId) return null;
  const doc = await VitalSample.findOne({
    userId,
    metric: 'restingHeartRate',
    source: { $in: BODY_RESTING_SOURCES },
    recordedAt: { $gte: new Date(now - RESTING_LOOKBACK_DAYS * 86400_000) },
  }).sort({ recordedAt: -1 }).exec();
  const v = doc ? doc.value : null;
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

module.exports = { restingBpmFor, RESTING_LOOKBACK_DAYS, BODY_RESTING_SOURCES };
