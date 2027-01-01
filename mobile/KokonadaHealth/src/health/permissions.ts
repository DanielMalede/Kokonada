import type { Permission } from 'react-native-health-connect';

// Health Connect record types we read. Heart rate only (DEC-212, R-15): HeartRate for the history and the
// live fallback, RestingHeartRate for the body screen's resting tile (OPEN-11). Sleep and HRV are no longer
// read, and nothing reads older than 30 days, so ReadHealthDataHistory is not requested either.
export const READ_RECORD_TYPES = [
  'HeartRate',
  'RestingHeartRate',
] as const;

// The single one-tap permission set. Requesting these together produces ONE Health Connect permission sheet.
//
// Not requested, on purpose:
//   · ReadHealthDataHistory (PERMISSION_READ_HEALTH_DATA_HISTORY): Health Connect grants 30 days without it,
//     and HISTORY_DAYS is 30 (config.ts).
//   · the background read (READ_HEALTH_DATA_IN_BACKGROUND): every Health Connect read happens in the
//     foreground; with Health Connect as the source, offers wait until the app is back (ADR-0022 §1).
export const HEALTH_PERMISSIONS: Permission[] = READ_RECORD_TYPES.map(
  (recordType) => ({ accessType: 'read', recordType }) as Permission,
);

export function hasGrantedRecord(
  granted: Permission[],
  recordType: string,
): boolean {
  return granted.some(
    (p: any) => p.accessType === 'read' && p.recordType === recordType,
  );
}
