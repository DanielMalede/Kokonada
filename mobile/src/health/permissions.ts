// ⚠️ DEPRECATED / UNUSED — do NOT copy from this file.
// This is an early standalone prototype under `mobile/src/**`; nothing imports it. The LIVE
// app is `mobile/KokonadaHealth/` and the authoritative Health Connect scope set lives in
// `mobile/KokonadaHealth/src/health/permissions.ts` (heart rate only since DEC-212). The list below
// mirrors it. Follow the live file, never this one, when configuring permissions.
import type { Permission } from 'react-native-health-connect';

// Health Connect record types we read: heart rate only (DEC-212, R-15), as in the live tree.
export const READ_RECORD_TYPES = [
  'HeartRate',
  'RestingHeartRate',
] as const;

// The single one-tap permission set. No history permission (30 days needs none) and no background read.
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
