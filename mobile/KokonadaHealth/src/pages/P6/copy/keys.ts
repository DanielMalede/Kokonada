// P6's copy keys (B3 P6 spec §8). The text lives in src/i18n/catalog.{en,he}.ts; this file only names each key and its
// class. N keys carry their spec words there; R keys are held (no text in this tree) and render as a ReservedSlot at
// their budget. route.ts derives its regulatedKeys from P6_REGULATED_KEYS, never by hand (RA-158).

import type { CopySpec, NeutralKeySpec, RegulatedKeySpec } from '../../../design/v2/copy/CopyPort.ts';

const N: NeutralKeySpec = { class: 'N' };
const R = (chars: number, lines: number): RegulatedKeySpec => ({ class: 'R', budget: { chars, lines } });

/** The N keys P6 reads, including the shared ones it borrows (common.*, shell.link.notConnected, legal.*). */
export const P6_NEUTRAL_KEYS = [
  'connect.title',
  'connect.integrations.title',
  'connect.section.withHeartRate',
  'connect.section.heartRate',
  'connect.section.moreReadings',
  'connect.section.music',
  'connect.moodOnly.name',
  'connect.name.strap',
  'connect.action.start',
  'connect.action.setUp',
  'connect.action.pair',
  'connect.action.connect',
  'connect.action.disconnect',
  'connect.action.review',
  'connect.action.turnOn',
  'connect.action.retry',
  'connect.action.chooseData',
  'connect.action.getHealthConnect',
  'connect.action.updateHealthConnect',
  'connect.action.openHealthConnect',
  'connect.action.openSettings',
  'connect.manageAccess',
  'connect.hc.read.label',
  'connect.status.connected',
  'connect.status.notConnected',
  'connect.status.linked',
  'connect.status.notLinked',
  'connect.status.partial',
  'connect.status.notYetAvailable',
  'connect.status.unavailable',
  'connect.status.notReading',
  'connect.status.connecting',
  'connect.status.waitingGarmin',
  'connect.status.lastRead',
  'connect.status.lastSignal',
  'connect.hc.notInstalled',
  'connect.hc.needsUpdate',
  'connect.hc.notGiven',
  'connect.hc.readFailed',
  'connect.hc.noData',
  'connect.hc.revoked',
  'connect.strap.btOff',
  'connect.strap.btUnsupported',
  'connect.strap.locationOff',
  'connect.strap.noneFound',
  'connect.strap.permissionDenied',
  'connect.strap.lost',
  'connect.garmin.error',
  'connect.garmin.linkedNotice',
  'connect.spotify.disconnectFailed',
  'connect.needsReach',
  'connect.status.error',
  'connect.announce.connected',
  'connect.health.withdrawing',
  'common.cancel',
  'common.notNow',
  'common.continue',
  'shell.link.notConnected',
  'shell.notice.dismiss',
  'shell.back',
] as const;

/** The R keys, each with its spec budget (chars at 1.0, lines at 1.0); the 2.0 line count is in P6_HELD_LINES_2X. */
export const P6_REGULATED_SPEC = {
  'connect.lead': R(230, 13),
  'connect.moodOnly.desc': R(90, 6),
  'connect.hc.desc': R(190, 12),
  'connect.strap.desc': R(130, 8),
  'connect.garmin.desc': R(80, 5),
  'connect.hc.read.desc': R(140, 9),
  'connect.hc.disclosure.title': R(36, 3),
  'connect.hc.disclosure.body': R(230, 16),
  'connect.strap.disclosure.title': R(36, 3),
  'connect.strap.disclosure.body': R(330, 22),
  'connect.disconnect.strap.title': R(36, 3),
  'connect.disconnect.strap.body': R(220, 15),
  'connect.disconnect.garmin.title': R(40, 3),
  'connect.disconnect.garmin.body': R(200, 14),
  'connect.disconnect.spotify.title': R(36, 3),
  'connect.disconnect.spotify.body': R(280, 19),
  'connect.spotify.unavailable': R(70, 5),
  'connect.youtube.unavailable': R(70, 5),
  'connect.garmin.unconfigured': R(70, 5),
  'connect.garmin.consentOff': R(70, 5),
  'connect.health.off': R(70, 5),
  'connect.health.stale': R(70, 5),
} as const satisfies CopySpec;

/** The budget's line count at 2.0 (spec §8, the "@2.0" column's second figure). */
export const P6_HELD_LINES_2X: Readonly<Record<P6RegulatedKey, number>> = {
  'connect.lead': 14,
  'connect.moodOnly.desc': 6,
  'connect.hc.desc': 13,
  'connect.strap.desc': 9,
  'connect.garmin.desc': 5,
  'connect.hc.read.desc': 9,
  'connect.hc.disclosure.title': 4,
  'connect.hc.disclosure.body': 17,
  'connect.strap.disclosure.title': 4,
  'connect.strap.disclosure.body': 24,
  'connect.disconnect.strap.title': 3,
  'connect.disconnect.strap.body': 16,
  'connect.disconnect.garmin.title': 3,
  'connect.disconnect.garmin.body': 15,
  'connect.disconnect.spotify.title': 3,
  'connect.disconnect.spotify.body': 20,
  'connect.spotify.unavailable': 5,
  'connect.youtube.unavailable': 5,
  'connect.garmin.unconfigured': 5,
  'connect.garmin.consentOff': 5,
  'connect.health.off': 5,
  'connect.health.stale': 5,
};

export type P6NeutralKey = (typeof P6_NEUTRAL_KEYS)[number];
export type P6RegulatedKey = Extract<keyof typeof P6_REGULATED_SPEC, string>;
export type P6Key = P6NeutralKey | P6RegulatedKey;

/** P6's whole copy spec: every key it may ask for, with its class. */
export const P6_COPY_SPEC: CopySpec = {
  ...Object.fromEntries(P6_NEUTRAL_KEYS.map((key) => [key, N])),
  ...P6_REGULATED_SPEC,
};

/** The R keys, derived from the spec (route.ts's regulatedKeys). */
export const P6_REGULATED_KEYS: readonly P6RegulatedKey[] = Object.keys(P6_REGULATED_SPEC) as P6RegulatedKey[];
