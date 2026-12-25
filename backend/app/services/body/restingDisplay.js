'use strict';

// H-26 restingHr: the resting tile on /api/pulse/state. DISPLAY ONLY: it never feeds the body word, an offer or
// a generation, which is why Garmin Connect may appear here (DEC-211) and why this file is on the music fence's
// allow-list of non-generation readers (garminMusicFence.structural R1). Never logs the value.

const VitalSample = require('../../models/VitalSample');
const biometricAudit = require('../../utils/biometricAudit');
const { RESTING_LOOKBACK_DAYS } = require('../offers/restingHr');

// The newest recent value of the two sources, or null; Garmin is named `garmin_connect` on the wire.
const DISPLAY_SOURCE_WIRE = Object.freeze({ health_connect: 'health_connect', garmin: 'garmin_connect' });

async function restingHrDisplay(userId, { now = Date.now() } = {}) {
  if (!userId) return null;
  const doc = await VitalSample.findOne({
    userId,
    metric: 'restingHeartRate',
    source: { $in: Object.keys(DISPLAY_SOURCE_WIRE) },
    recordedAt: { $gte: new Date(now - RESTING_LOOKBACK_DAYS * 86400_000) },
  }).sort({ recordedAt: -1 }).exec();
  // SEC-380-5: an audited biometric access, one record per read; never the value.
  biometricAudit.logBiometricAccess(userId, 'pulse.restingDisplay', { count: doc ? 1 : 0 });
  const v = doc ? doc.value : null;
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return { bpm: Math.round(v), source: DISPLAY_SOURCE_WIRE[doc.source], at: doc.recordedAt.toISOString() };
}

module.exports = { restingHrDisplay, DISPLAY_SOURCE_WIRE };
