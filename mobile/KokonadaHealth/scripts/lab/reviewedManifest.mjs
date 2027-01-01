// The reviewed list of a release build's merged manifest (compliance: "a test that reads the merged release manifest and
// fails on any permission, exported component or provider that is not on a reviewed list, with a reason per entry").
// assertManifests.mjs runs it in CI's Android job on every variant that can be uploaded.
//
// Permissions: uploadPermissions.mjs holds the allow-list (RELEASE_PERMISSIONS); PERMISSION_REASONS below gives each
// entry its reason, and the test fails for an entry with none.
//
// Components (activity, activity-alias, service, receiver, provider): every one the merged release manifest declares is
// listed here with its kind, whether it is exported, the permission that guards it, how many intent filters it has and why
// it is there. A library that adds a component, flips one to exported, drops its guard permission or gives a private one
// an intent filter fails the check until a person reads it and changes this file on purpose. `exported: 'false'` is never
// reachable from another app; an exported one is listed with the reason it must be, and its guard where the platform
// provides one.

import { allowListName } from './uploadPermissions.mjs';

export const PERMISSION_REASONS = {
  'android.permission.INTERNET': 'the server, the music provider and sign-in: every request the app makes',
  'android.permission.health.READ_HEART_RATE': 'Health Connect heart rate (DEC-212, R-14): the only health data the app reads',
  'android.permission.health.READ_RESTING_HEART_RATE': 'Health Connect resting heart rate for the body screen (DEC-212, R-14)',
  'android.permission.BLUETOOTH_SCAN': 'finding the person\'s chest strap, flagged neverForLocation (Android 12 and up)',
  'android.permission.BLUETOOTH_CONNECT': 'connecting to the chosen strap (Android 12 and up)',
  'android.permission.BLUETOOTH': 'the legacy strap scan on Android 11 and below, capped at API 30',
  'android.permission.BLUETOOTH_ADMIN': 'the legacy strap scan on Android 11 and below, capped at API 30',
  'android.permission.ACCESS_FINE_LOCATION': 'Android 11 and below demand it for a Bluetooth scan; capped at API 30, never used for location',
  'android.permission.POST_NOTIFICATIONS': 'the set\'s ongoing notification, the reminder and the finished-request notice (asked in context)',
  'android.permission.FOREGROUND_SERVICE': 'the set\'s foreground service (N-01, ADR-0022)',
  'android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE': 'the set\'s foreground service holds the strap link: type connectedDevice (N-06)',
  'android.permission.USE_BIOMETRIC': 'the Kokonada lock (BiometricPrompt, N-04)',
  'android.permission.USE_FINGERPRINT': 'androidx.biometric on the oldest supported Android versions',
  'android.permission.VIBRATE': 'the button haptics',
  'android.permission.ACCESS_NETWORK_STATE': 'whether the phone has a validated network: the connectivity module, and the outbox\'s WorkManager constraint',
  'android.permission.WAKE_LOCK': 'androidx.work holds it while a queued job runs (the outbox, N-02)',
  'android.permission.RECEIVE_BOOT_COMPLETED': 'androidx.work reschedules its jobs after a reboot (the outbox, the reminder)',
  '${package}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION': 'androidx.core: a signature permission that guards the app\'s own non-exported receivers',
};

const C = (kind, name, exported, filters, reason, permission = null) => ({ kind, name, exported, filters, permission, reason });

export const REVIEWED_COMPONENTS = [
  // The app's own.
  C('activity', 'com.kokonadahealth.MainActivity', 'true', 2, 'the launcher, and the kokonada:// return of the browser sign-in'),
  C('activity', 'com.kokonadahealth.PermissionsRationaleActivity', 'true', 1, 'Health Connect opens the privacy policy here (Android 13 and below)'),
  C('activity-alias', 'com.kokonadahealth.ViewPermissionUsageActivity', 'true', 1, 'Health Connect\'s permission-usage entry on Android 14, guarded by the system\'s own permission', 'android.permission.START_VIEW_PERMISSION_USAGE'),
  C('service', 'com.kokonadahealth.background.SetService', 'false', 0, 'the set\'s foreground service (connectedDevice): only the app starts it'),
  C('receiver', 'com.kokonadahealth.background.OfferActionReceiver', 'false', 0, 'the notification buttons: only the app\'s own explicit, immutable PendingIntents reach it'),
  C('provider', 'com.kokonadahealth.share.ShareFileProvider', 'false', 0, 'hands one picture or one export file to the app the person picked, by a read grant; serves cache/share and cache/export alone'),
  // Health Connect (androidx.health.connect:connect-client).
  C('service', 'androidx.health.platform.client.impl.sdkservice.HealthDataSdkService', 'true', 1, 'the Health Connect client library\'s service: Health Connect binds to it to reach the app'),
  // Google sign-in (play-services-auth).
  C('activity', 'com.google.android.gms.auth.api.signin.internal.SignInHubActivity', 'false', 0, 'Google sign-in\'s hub activity'),
  C('service', 'com.google.android.gms.auth.api.signin.RevocationBoundService', 'true', 0, 'Google sign-in: Play services binds to it to tell the app a grant was revoked, guarded by Google\'s own permission', 'com.google.android.gms.auth.api.signin.permission.REVOCATION_NOTIFICATION'),
  C('activity', 'com.google.android.gms.common.api.GoogleApiActivity', 'false', 0, 'Play services\' error and consent screens for the sign-in'),
  // The Spotify auth library: the browser return of the Spotify login (kokonadahealth://).
  C('activity', 'com.spotify.sdk.android.auth.LoginActivity', 'true', 1, 'the Spotify auth library\'s login return (kokonadahealth://spotify-callback)'),
  // androidx.startup, WorkManager (the outbox, the reminder), Room, the profile installer.
  C('provider', 'androidx.startup.InitializationProvider', 'false', 0, 'androidx.startup: starts the libraries that need it at launch'),
  C('service', 'androidx.work.impl.background.systemalarm.SystemAlarmService', 'false', 0, 'WorkManager\'s alarm scheduler'),
  C('service', 'androidx.work.impl.background.systemjob.SystemJobService', 'true', 0, 'WorkManager\'s job service: the system job scheduler binds to it, guarded by BIND_JOB_SERVICE', 'android.permission.BIND_JOB_SERVICE'),
  C('service', 'androidx.work.impl.foreground.SystemForegroundService', 'false', 0, 'WorkManager\'s foreground work service'),
  C('receiver', 'androidx.work.impl.utils.ForceStopRunnable$BroadcastReceiver', 'false', 0, 'WorkManager\'s recovery after a force stop'),
  C('receiver', 'androidx.work.impl.background.systemalarm.ConstraintProxy$BatteryChargingProxy', 'false', 1, 'WorkManager\'s constraint proxy'),
  C('receiver', 'androidx.work.impl.background.systemalarm.ConstraintProxy$BatteryNotLowProxy', 'false', 1, 'WorkManager\'s constraint proxy'),
  C('receiver', 'androidx.work.impl.background.systemalarm.ConstraintProxy$StorageNotLowProxy', 'false', 1, 'WorkManager\'s constraint proxy'),
  C('receiver', 'androidx.work.impl.background.systemalarm.ConstraintProxy$NetworkStateProxy', 'false', 1, 'WorkManager\'s constraint proxy'),
  C('receiver', 'androidx.work.impl.background.systemalarm.RescheduleReceiver', 'false', 1, 'WorkManager reschedules its jobs after a reboot or a time change'),
  C('receiver', 'androidx.work.impl.background.systemalarm.ConstraintProxyUpdateReceiver', 'false', 1, 'WorkManager\'s constraint update'),
  C('receiver', 'androidx.work.impl.diagnostics.DiagnosticsReceiver', 'true', 1, 'WorkManager\'s diagnostics broadcast, guarded by the DUMP permission only the system and adb hold', 'android.permission.DUMP'),
  C('service', 'androidx.room.MultiInstanceInvalidationService', 'false', 0, 'Room\'s multi-instance invalidation (WorkManager\'s database)'),
  C('receiver', 'androidx.profileinstaller.ProfileInstallReceiver', 'true', 4, 'androidx.profileinstaller: adb and the Play installer trigger the baseline profile, guarded by DUMP', 'android.permission.DUMP'),
];

/**
 * What only a debug build type (debug, debugOptimized) may also declare, never release or any other variant. Same fields and
 * the same checks as the list above. SECURITY-REVIEWED: an entry here widens what a debug APK declares, so it needs the
 * security-auditor's approval like the rest of this file (jurisdiction J2 and J20).
 */
export const DEBUG_ONLY_COMPONENTS = [
  C('activity', 'com.facebook.react.devsupport.DevSettingsActivity', 'false', 0,
    'React Native\'s own debug-only manifest (react-native/ReactAndroid/src/debug/AndroidManifest.xml, merged into the debug build types only): the developer settings screen of the dev menu. Not exported, no intent filter, so no other app can open it; it is not in the release manifest and the release check refuses it.'),
];

const KEY = (kind, name) => `${kind}|${name}`;
const BY_KEY = new Map(REVIEWED_COMPONENTS.map((c) => [KEY(c.kind, c.name), c]));
const DEBUG_BY_KEY = new Map(DEBUG_ONLY_COMPONENTS.map((c) => [KEY(c.kind, c.name), c]));
export const isReviewedComponent = (kind, name) => BY_KEY.has(KEY(kind, name));

/**
 * Problems with the components of an uploadable variant's merged manifest, against the reviewed list. `components` is
 * [{ kind, name, exported, permission, filters }] as manifestFacts reads them. [] when every one is listed as it is. A debug
 * build type may also hold DEBUG_ONLY_COMPONENTS; any other variant is held to the release list.
 */
export function reviewedComponentProblems(components, variant = 'release') {
  const debug = allowListName(variant) === 'debug';
  const problems = [];
  for (const c of components) {
    const reviewed = BY_KEY.get(KEY(c.kind, c.name)) ?? (debug ? DEBUG_BY_KEY.get(KEY(c.kind, c.name)) : undefined);
    if (!reviewed) {
      problems.push(`${c.kind} ${c.name} (exported=${c.exported ?? 'unset'}, ${c.filters} intent filters) is not on the reviewed list for a "${variant}" build (scripts/lab/reviewedManifest.mjs): read it, then add it there with its reason`);
      continue;
    }
    if (c.exported === null && c.filters > 0) problems.push(`${c.kind} ${c.name} has intent filters and no android:exported: it is implicitly exported`);
    else if ((c.exported ?? 'false') !== reviewed.exported) problems.push(`${c.kind} ${c.name} is exported="${c.exported ?? 'unset'}", reviewed as exported="${reviewed.exported}"`);
    if ((c.permission ?? null) !== reviewed.permission) problems.push(`${c.kind} ${c.name} is guarded by ${c.permission ?? 'no permission'}, reviewed as ${reviewed.permission ?? 'none'}`);
    if (c.filters !== reviewed.filters) problems.push(`${c.kind} ${c.name} has ${c.filters} intent filters, reviewed with ${reviewed.filters}`);
  }
  return problems;
}
