import fs from 'fs';
import path from 'path';
import { HEALTH_PERMISSIONS } from '../permissions';

// Wave 6 T3 — Health Connect scope minimization. Compliance rule: request ONLY the
// permissions a shipped feature actually reads. Since DEC-212 (R-15) that is heart rate only:
// HeartRate and RestingHeartRate (fetchHistory + live restFallback), over 30 days, which needs no
// ReadHealthDataHistory. Sleep and HRV are no longer read. OxygenSaturation, RespiratoryRate and
// the READ_HEALTH_DATA_IN_BACKGROUND scope have ZERO readers anywhere in the app — they
// must not be requested.
const recordTypes = HEALTH_PERMISSIONS.map((p: any) => p.recordType);

const manifest = fs.readFileSync(
  path.join(__dirname, '../../../android/app/src/main/AndroidManifest.xml'),
  'utf8',
);

describe('HEALTH_PERMISSIONS — scope minimization', () => {
  it('requests every record type that has a real reader', () => {
    expect(recordTypes).toEqual(expect.arrayContaining([
      'HeartRate', 'RestingHeartRate',
    ]));
  });

  it('does NOT request scopes with zero readers (SpO2 / respiratory / background)', () => {
    expect(recordTypes).not.toContain('OxygenSaturation');
    expect(recordTypes).not.toContain('RespiratoryRate');
    expect(recordTypes).not.toContain('BackgroundAccessPermission');
  });
});

describe('AndroidManifest health permissions mirror the minimized set', () => {
  // Assert on the qualified `permission.health.*` declaration (not bare prose) so an
  // explanatory comment mentioning a dropped scope can't mask a real declaration.
  const declares = (perm: string) =>
    manifest.includes(`android.permission.health.${perm}`);

  it('declares no permission without a reader', () => {
    expect(declares('READ_OXYGEN_SATURATION')).toBe(false);
    expect(declares('READ_RESPIRATORY_RATE')).toBe(false);
    expect(declares('READ_HEALTH_DATA_IN_BACKGROUND')).toBe(false);
  });

  it('still declares the consumed scopes', () => {
    expect(declares('READ_HEART_RATE')).toBe(true);
    expect(declares('READ_RESTING_HEART_RATE')).toBe(true);
  });

  it('declares none of the scopes DEC-212 removed (R-14): sleep, HRV, >30-day history', () => {
    expect(declares('READ_SLEEP')).toBe(false);
    expect(declares('READ_HEART_RATE_VARIABILITY')).toBe(false);
    expect(declares('READ_HEALTH_DATA_HISTORY')).toBe(false);
  });
});
