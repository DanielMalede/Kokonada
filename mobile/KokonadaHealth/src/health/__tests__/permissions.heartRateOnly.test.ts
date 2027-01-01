/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import { HEALTH_PERMISSIONS, READ_RECORD_TYPES } from '../permissions';

// R-15 (DEC-212, OPEN-11): Health Connect is asked for heart rate only. RestingHeartRate stays (the body
// screen's resting tile, OPEN-11). Sleep, HRV and the >30-day history permission leave, in the live tree
// and in the legacy tree alike, and nothing ever asks for the background read.
const recordTypes = HEALTH_PERMISSIONS.map((p: any) => p.recordType);

describe('the live permission set is heart rate only', () => {
  it('asks exactly HeartRate and RestingHeartRate', () => {
    expect([...READ_RECORD_TYPES].sort()).toEqual(['HeartRate', 'RestingHeartRate']);
    expect([...recordTypes].sort()).toEqual(['HeartRate', 'RestingHeartRate']);
  });

  it.each(['SleepSession', 'HeartRateVariabilityRmssd', 'ReadHealthDataHistory', 'BackgroundAccessPermission'])(
    'never asks %s', (t) => { expect(recordTypes).not.toContain(t); },
  );

  it('every entry is a read', () => {
    expect(HEALTH_PERMISSIONS.every((p: any) => p.accessType === 'read')).toBe(true);
  });
});

describe('the legacy tree (mobile/src/health/permissions.ts) asks the same, read as text', () => {
  const legacy = fs.readFileSync(path.resolve(__dirname, '../../../../src/health/permissions.ts'), 'utf8')
    .replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  it.each(['SleepSession', 'HeartRateVariabilityRmssd', 'ReadHealthDataHistory', 'BackgroundAccessPermission', 'OxygenSaturation', 'RespiratoryRate'])(
    'names no %s outside a comment', (t) => { expect(legacy).not.toContain(`'${t}'`); },
  );
  it('still asks HeartRate', () => { expect(legacy).toContain("'HeartRate'"); });
});
