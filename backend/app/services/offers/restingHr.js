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
// Readings on fewer different days than this are not a baseline (MB-601).
const BASELINE_MIN_DAYS = 5;
const DAY_MS = 86400_000;

const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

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

/**
 * MB-601 (H-26 `baseline`): the person's own resting baseline, `{ bpm, days }`: the median of the daily medians of the
 * same Health Connect readings, over the same window; null with readings on fewer than BASELINE_MIN_DAYS (UTC) days. The
 * caller holds the current-grant check. Nothing computed here is stored.
 */
async function restingBaselineFor(userId, { now = Date.now() } = {}) {
  if (!userId) return null;
  const docs = await VitalSample.find({
    $and: [generationVitalQuery(), {
      userId,
      metric: 'restingHeartRate',
      source: { $in: BODY_RESTING_SOURCES },
      recordedAt: { $gte: new Date(now - RESTING_LOOKBACK_DAYS * DAY_MS), $lte: new Date(now) },
    }],
  }).exec();
  biometricAudit.logBiometricAccess(userId, 'pulse.restingBaseline', { count: docs.length });
  const byDay = new Map();
  for (const doc of docs) {
    const v = doc.value;
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const day = Math.floor(doc.recordedAt.getTime() / DAY_MS);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(v);
  }
  if (byDay.size < BASELINE_MIN_DAYS) return null;
  return { bpm: Math.round(median([...byDay.values()].map(median))), days: byDay.size };
}

module.exports = { restingBpmFor, restingBaselineFor, RESTING_LOOKBACK_DAYS, BASELINE_MIN_DAYS, BODY_RESTING_SOURCES };
