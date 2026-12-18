'use strict';

// The personal resting heart rate the body word is measured against (OPEN-05). Only Health Connect's resting
// rate is read: Garmin Connect is display only and never feeds the body word or an offer (DEC-211, ADR-0018),
// so a Garmin value is excluded by the query, not filtered after it. Null when none is recent: the body word's
// default stands in. Never logs the value.

const VitalSample = require('../../models/VitalSample');
const biometricAudit = require('../../utils/biometricAudit');
const { generationVitalQuery } = require('../wearable/garminMusicFence');

const RESTING_LOOKBACK_DAYS = 30;
const BODY_RESTING_SOURCES = Object.freeze(['health_connect']);

async function restingBpmFor(userId, { now = Date.now() } = {}) {
  if (!userId) return null;
  // The body word steers offers, so this is a generation reader: the Garmin music fence applies on top of the
  // Health Connect source filter (garminMusicFence.structural R1).
  const doc = await VitalSample.findOne({
    $and: [generationVitalQuery(), {
      userId,
      metric: 'restingHeartRate',
      source: { $in: BODY_RESTING_SOURCES },
      recordedAt: { $gte: new Date(now - RESTING_LOOKBACK_DAYS * 86400_000) },
    }],
  }).sort({ recordedAt: -1 }).exec();
  // SEC-380-5: an audited biometric access, one record per read; never the value.
  biometricAudit.logBiometricAccess(userId, 'offers.restingBpm', { count: doc ? 1 : 0 });
  const v = doc ? doc.value : null;
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

module.exports = { restingBpmFor, RESTING_LOOKBACK_DAYS, BODY_RESTING_SOURCES };
