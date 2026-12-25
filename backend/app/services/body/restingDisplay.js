'use strict';

// H-26 restingHr: the resting tile on /api/pulse/state. DISPLAY ONLY: it never feeds the body word, an offer or
// a generation, which is why Garmin Connect may appear here (DEC-211) and why this file is on the music fence's
// allow-list of non-generation readers (garminMusicFence.structural R1). Never logs the value.

const VitalSample = require('../../models/VitalSample');
const biometricAudit = require('../../utils/biometricAudit');
const { RESTING_LOOKBACK_DAYS } = require('../offers/restingHr');
const { healthWriteFence } = require('../privacy/healthWriteFence');

// The newest recent value of the two sources, or null; Garmin is named `garmin_connect` on the wire.
const DISPLAY_SOURCE_WIRE = Object.freeze({ health_connect: 'health_connect', garmin: 'garmin_connect' });

// SEC-BP-1: read only under a current grant, and served only if the same grant is still current after the read (a
// version-1 grant after the bump to version 2, a withdrawn one or none at all read nothing; a withdrawal that lands
// while the read is held serves nothing).
async function restingHrDisplay(userId, { now = Date.now() } = {}) {
  if (!userId) return null;
  const before = await healthWriteFence(userId);
  if (!before.admitted) return null;
  const doc = await VitalSample.findOne({
    userId,
    metric: 'restingHeartRate',
    source: { $in: Object.keys(DISPLAY_SOURCE_WIRE) },
    recordedAt: { $gte: new Date(now - RESTING_LOOKBACK_DAYS * 86400_000) },
  }).sort({ recordedAt: -1 }).exec();
  // SEC-380-5: an audited biometric access, one record per read; never the value.
  biometricAudit.logBiometricAccess(userId, 'pulse.restingDisplay', { count: doc ? 1 : 0 });
  const after = await healthWriteFence(userId);
  if (!after.admitted || after.fence !== before.fence) return null;
  const v = doc ? doc.value : null;
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return { bpm: Math.round(v), source: DISPLAY_SOURCE_WIRE[doc.source], at: doc.recordedAt.toISOString() };
}

module.exports = { restingHrDisplay, DISPLAY_SOURCE_WIRE };
