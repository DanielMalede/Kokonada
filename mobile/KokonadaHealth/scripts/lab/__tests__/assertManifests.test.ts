/// <reference types="node" />
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkBackgroundRuntime, checkLabManifest, checkReviewedComponents, checkSharePaths, checkShareProvider, checkUploadManifest, findMergedManifests, manifestFacts, parseXml } from '../assertManifests.mjs';
import { DEBUG_ONLY_COMPONENTS, PERMISSION_REASONS, REVIEWED_COMPONENTS } from '../reviewedManifest.mjs';
import { RELEASE_PERMISSIONS } from '../uploadPermissions.mjs';

// The merged-manifest half of the Design Lab exclusion (MB-084). The merged manifest is what an
// APK or an AAB of a variant actually declares, after every library manifest is folded in, so it
// is checked as AGP writes it rather than as the source manifests read.
//   · every variant that can be uploaded (release, any other non-lab variant) declares no lab
//     activity and is not the lab package;
//   · the lab declares its own launcher and nothing of the real app: no MainActivity, no network,
//     no health or Bluetooth permission, no Health Connect rationale, and no scheme of the real app
//     (kokonada:// is its OAuth return, kokonadahealth:// its Spotify redirect).

const RELEASE = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.kokonadahealth" android:versionCode="1" android:versionName="1.0">
    <!-- a comment the parser must skip -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.health.READ_HEART_RATE" />
    <application android:name="com.kokonadahealth.MainApplication" android:usesCleartextTraffic="false">
        <activity android:name="com.kokonadahealth.MainActivity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="kokonada" android:host="integrations" />
            </intent-filter>
        </activity>
        <activity android:name="com.spotify.sdk.android.auth.LoginActivity" android:exported="true">
            <intent-filter>
                <data android:scheme="kokonadahealth" android:host="spotify-callback" />
            </intent-filter>
        </activity>
        <service android:name="com.kokonadahealth.background.SetService" android:exported="false" android:foregroundServiceType="connectedDevice" />
        <receiver android:name="com.kokonadahealth.background.OfferActionReceiver" android:exported="false" />
        <provider android:name="com.kokonadahealth.share.ShareFileProvider" android:authorities="com.kokonadahealth.share" android:exported="false" android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/share_paths" />
        </provider>
    </application>
</manifest>`;

const LAB = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.kokonadahealth.lab">
    <application android:name="com.kokonadahealth.MainApplication" android:usesCleartextTraffic="false">
        <activity android:name="com.kokonadahealth.lab.DesignLabActivity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
        <activity android:name="com.spotify.sdk.android.auth.LoginActivity" android:exported="true">
            <intent-filter>
                <data android:scheme="kokonadalab-unused" android:host="never" />
            </intent-filter>
        </activity>
    </application>
</manifest>`;

// Each defect is planted into an otherwise-clean lab manifest, one at a time.
const plantInLab = (find: string, replace: string) => {
  if (!LAB.includes(find)) throw new Error(`fixture anchor missing: ${find}`);
  return LAB.replace(find, replace);
};
const APP_OPEN = '<application android:name="com.kokonadahealth.MainApplication" android:usesCleartextTraffic="false">';

describe('parseXml / manifestFacts', () => {
  it('reads the package, activities, launchers, permissions, schemes and cleartext flag', () => {
    const facts = manifestFacts(RELEASE);
    expect(facts.package).toBe('com.kokonadahealth');
    expect(facts.components.map((c: { name: string }) => c.name)).toEqual([
      'com.kokonadahealth.MainActivity', 'com.spotify.sdk.android.auth.LoginActivity',
      'com.kokonadahealth.background.SetService', 'com.kokonadahealth.background.OfferActionReceiver',
      'com.kokonadahealth.share.ShareFileProvider',
    ]);
    expect(facts.launchers).toEqual(['com.kokonadahealth.MainActivity']);
    expect(facts.permissions).toEqual(['android.permission.INTERNET', 'android.permission.health.READ_HEART_RATE']);
    expect(facts.schemes.sort()).toEqual(['kokonada', 'kokonadahealth']);
    expect(facts.cleartext).toBe('false');
  });

  it('refuses a document that is not a manifest rather than finding nothing in it', () => {
    expect(() => manifestFacts('<resources/>')).toThrow(/manifest/);
    expect(() => parseXml('<manifest><application></manifest>')).toThrow(/xml/i);
    expect(() => parseXml('<a><b></a></b>')).toThrow(/does not close/);
  });
});

describe('a variant that can be uploaded', () => {
  it('passes the real app', () => {
    expect(checkUploadManifest(RELEASE)).toEqual([]);
  });

  it('fails when the lab activity is merged in, under any name it may take', () => {
    const planted = RELEASE.replace('</application>', '<activity android:name="com.kokonadahealth.lab.DesignLabActivity" /></application>');
    expect(checkUploadManifest(planted).join('\n')).toMatch(/DesignLabActivity/);
  });

  it('fails on any component in the lab package, and on an alias that targets the lab activity', () => {
    const service = RELEASE.replace('</application>', '<service android:name="com.kokonadahealth.lab.LabProbeService" /></application>');
    expect(checkUploadManifest(service).join('\n')).toMatch(/LabProbeService/);
    const alias = RELEASE.replace('</application>', '<activity-alias android:name="com.kokonadahealth.Door" android:targetActivity="com.kokonadahealth.lab.DesignLabActivity" /></application>');
    expect(checkUploadManifest(alias).join('\n')).toMatch(/Door/);
  });

  it('fails when it is the lab package', () => {
    expect(checkUploadManifest(RELEASE.replace('package="com.kokonadahealth"', 'package="com.kokonadahealth.lab"')).join('\n')).toMatch(/lab package/);
  });
});

describe('the lab variant', () => {
  it('passes the lab as designed', () => {
    expect(checkLabManifest(LAB)).toEqual([]);
  });

  it('passes the permissions on its allow-list: biometric and fingerprint, vibration, and its own receiver permission', () => {
    const allowed = ['android.permission.USE_BIOMETRIC', 'android.permission.USE_FINGERPRINT', 'android.permission.VIBRATE',
      'com.kokonadahealth.lab.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION']
      .map((p) => `<uses-permission android:name="${p}" />`).join('');
    expect(checkLabManifest(plantInLab(APP_OPEN, `${allowed}${APP_OPEN}`))).toEqual([]);
  });

  it('reads BROWSABLE in any filter of any component', () => {
    expect(manifestFacts(RELEASE).browsable).toBe(true);
    expect(manifestFacts(LAB).browsable).toBe(false);
  });

  it.each([
    ['the real app package', 'package="com.kokonadahealth.lab"', 'package="com.kokonadahealth"', /lab package/],
    ['MainActivity', '</application>', '<activity android:name="com.kokonadahealth.MainActivity" /></application>', /MainActivity/],
    ['the Health Connect rationale', '</application>', '<activity android:name="com.kokonadahealth.PermissionsRationaleActivity" /></application>', /PermissionsRationaleActivity/],
    ['the rationale alias', '</application>', '<activity-alias android:name="com.kokonadahealth.ViewPermissionUsageActivity" android:targetActivity="x" /></application>', /ViewPermissionUsageActivity/],
    ['INTERNET', APP_OPEN, `<uses-permission android:name="android.permission.INTERNET" />${APP_OPEN}`, /INTERNET/],
    ['a health permission', APP_OPEN, `<uses-permission android:name="android.permission.health.READ_SLEEP" />${APP_OPEN}`, /health/],
    ['a Bluetooth permission', APP_OPEN, `<uses-permission android:name="android.permission.BLUETOOTH_SCAN" />${APP_OPEN}`, /BLUETOOTH_SCAN/],
    ['the real Spotify redirect scheme', 'android:scheme="kokonadalab-unused"', 'android:scheme="kokonadahealth"', /kokonadahealth/],
    ['the real OAuth return scheme', 'android:scheme="kokonadalab-unused"', 'android:scheme="kokonada"', /kokonada\b/],
    ['cleartext traffic', 'android:usesCleartextTraffic="false"', 'android:usesCleartextTraffic="true"', /cleartext/],
    ['no launcher', '<category android:name="android.intent.category.LAUNCHER" />', '', /launcher/],
    ['location for API 23+ (uses-permission-sdk-23)', APP_OPEN, `<uses-permission-sdk-23 android:name="android.permission.ACCESS_FINE_LOCATION" />${APP_OPEN}`, /ACCESS_FINE_LOCATION/],
    ['a permission outside the allow-list (BODY_SENSORS)', APP_OPEN, `<uses-permission android:name="android.permission.BODY_SENSORS" />${APP_OPEN}`, /BODY_SENSORS, which is not on the lab's permission allow-list/],
    ['a BROWSABLE intent filter (a deep link into the lab)', '<data android:scheme="kokonadalab-unused" android:host="never" />', '<category android:name="android.intent.category.BROWSABLE" /><data android:scheme="kokonadalab-unused" android:host="never" />', /BROWSABLE intent filter: the lab has no deep link/],
  ])('fails with %s', (_label, find, replace, why) => {
    expect(checkLabManifest(plantInLab(find, replace)).join('\n')).toMatch(why);
  });

  it('fails with a second launcher (the lab activity must be the only way in)', () => {
    const second = '<activity android:name="x.Other"><intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter></activity></application>';
    expect(checkLabManifest(plantInLab('</application>', second)).join('\n')).toMatch(/launcher/);
  });
});

describe('findMergedManifests and the CLI', () => {
  let build: string;
  beforeAll(() => { build = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-manifests-')); });
  afterAll(() => { fs.rmSync(build, { recursive: true, force: true }); });
  const place = (variant: string, xml: string, kind = 'merged_manifest') => {
    const task = `process${variant[0].toUpperCase()}${variant.slice(1)}MainManifest`;
    const dir = path.join(build, 'intermediates', kind, variant, task);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), xml);
  };
  const SCRIPT = path.resolve(__dirname, '../assertManifests.mjs');
  const cli = () => spawnSync(process.execPath, [SCRIPT, '--build-dir', build], { encoding: 'utf8' });

  it('exits 2 when release or lab has not been merged: nothing checked is never a pass', () => {
    place('release', RELEASE);
    expect(cli().status).toBe(2);
  });

  it('finds every merged manifest by variant, and exits 0 on a clean release and lab', () => {
    place('lab', LAB);
    place('debug', RELEASE);
    expect(findMergedManifests(build).map((m: { variant: string }) => m.variant).sort()).toEqual(['debug', 'lab', 'release']);
    const r = cli();
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });

  it('exits 1 when any uploadable variant (here a bundle manifest of release) carries the lab activity', () => {
    place('release', RELEASE.replace('</application>', '<activity android:name="com.kokonadahealth.lab.DesignLabActivity" /></application>'), 'bundle_manifest');
    const r = cli();
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/release/);
  });
});

// N-06 / R-27 (ADR-0022): every uploadable variant carries the set's foreground service, of type
// connectedDevice, and the notification-action receiver, both unreachable from other apps; the receiver has
// no intent filter, so only the app's own explicit, immutable PendingIntents reach it.
describe('the background runtime in an uploadable manifest (N-06, R-27)', () => {
  const T5 = fs.readFileSync(path.join(__dirname, '../__fixtures__/merged-release-manifest-t5.xml'), 'utf8');
  const SERVICE = '<service android:name="com.kokonadahealth.background.SetService" android:exported="false" android:foregroundServiceType="connectedDevice" />';
  const RECEIVER = '<receiver android:name="com.kokonadahealth.background.OfferActionReceiver" android:exported="false" />';
  const swap = (find: string, replace: string) => {
    if (!RELEASE.includes(find)) throw new Error(`fixture anchor missing: ${find}`);
    return RELEASE.replace(find, replace);
  };

  it('the real merged release manifest of track 5 passes, and so does the synthetic one', () => {
    expect(checkBackgroundRuntime(T5)).toEqual([]);
    expect(checkBackgroundRuntime(RELEASE)).toEqual([]);
  });

  it.each([
    ['no service', swap(SERVICE, ''), /SetService is not declared/],
    ['an exported service', swap(SERVICE, SERVICE.replace('exported="false"', 'exported="true"')), /SetService must be exported="false"/],
    ['a service with no exported attribute', swap(SERVICE, SERVICE.replace(' android:exported="false"', '')), /SetService must be exported="false"/],
    ['another service type', swap(SERVICE, SERVICE.replace('connectedDevice', 'dataSync')), /SetService must have foregroundServiceType="connectedDevice"/],
    ['no receiver', swap(RECEIVER, ''), /OfferActionReceiver is not declared/],
    ['an exported receiver', swap(RECEIVER, RECEIVER.replace('exported="false"', 'exported="true"')), /OfferActionReceiver must be exported="false"/],
    ['a receiver with an intent filter', swap(RECEIVER, '<receiver android:name="com.kokonadahealth.background.OfferActionReceiver" android:exported="false"><intent-filter><action android:name="com.kokonadahealth.action.OFFER_ACCEPT" /></intent-filter></receiver>'), /OfferActionReceiver has an intent filter/],
  ])('fails with %s', (_label, xml, why) => {
    const problems = checkBackgroundRuntime(xml);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(why);
  });

  it('the track 5 merged manifest declares the permissions the service needs, and no READ_SLEEP', () => {
    const perms = manifestFacts(T5).permissions;
    expect(perms).toEqual(expect.arrayContaining([
      'android.permission.POST_NOTIFICATIONS', 'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE',
    ]));
    expect(perms).not.toContain('android.permission.health.READ_SLEEP');
  });

  it('the lab refuses the background permissions (they are not on its allow-list)', () => {
    const lab = plantInLab(APP_OPEN, `<uses-permission android:name="android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE" />${APP_OPEN}`);
    expect(checkLabManifest(lab).join('\n')).toMatch(/FOREGROUND_SERVICE_CONNECTED_DEVICE/);
  });

  it('the CLI exits 1 when a release manifest lacks the service', () => {
    const build = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-runtime-'));
    try {
      for (const [variant, xml] of [['release', swap(SERVICE, '')], ['lab', LAB]] as const) {
        const dir = path.join(build, 'intermediates', 'merged_manifest', variant, 'x');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), xml);
      }
      const r = spawnSync(process.execPath, [path.resolve(__dirname, '../assertManifests.mjs'), '--build-dir', build], { encoding: 'utf8' });
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/SetService is not declared/);
    } finally {
      fs.rmSync(build, { recursive: true, force: true });
    }
  });
});

// Sharing a moment (row MB-560): the picture leaves the app only through this provider, one file at a time, by a read
// grant on the intent. No other app can open the provider, and it can serve nothing outside cache/share and cache/export
// (the copy of the person's data, row MB-585; its waiting copy in no-backup storage is not served).
describe('the share provider in an uploadable manifest', () => {
  const ATTRS = 'android:exported="false" android:grantUriPermissions="true"';
  const META = '<meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/share_paths" />';
  const swap = (find: string, replace: string) => {
    if (!RELEASE.includes(find)) throw new Error(`fixture anchor missing: ${find}`);
    return RELEASE.replace(find, replace);
  };
  const PATHS = '<?xml version="1.0" encoding="utf-8"?>\n<paths><cache-path name="share" path="share/" /><cache-path name="export" path="export/" /></paths>';

  it('the share provider is not exported and exposes only cache/share and cache/export', () => {
    expect(checkShareProvider(RELEASE)).toEqual([]);
    expect(checkSharePaths(PATHS)).toEqual([]);
    const shipped = path.resolve(__dirname, '../../../android/app/src/main/res/xml/share_paths.xml');
    expect(checkSharePaths(fs.readFileSync(shipped, 'utf8'))).toEqual([]);
  });

  it('the source manifest declares it as the merged one must', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '../../../android/app/src/main/AndroidManifest.xml'), 'utf8');
    const merged = source
      .replace('android:name=".share.ShareFileProvider"', 'android:name="com.kokonadahealth.share.ShareFileProvider"')
      .replace('${applicationId}.share', 'com.kokonadahealth.share')
      .replace('<manifest ', '<manifest package="com.kokonadahealth" ');
    expect(checkShareProvider(merged)).toEqual([]);
  });

  it.each([
    ['no provider', swap('com.kokonadahealth.share.ShareFileProvider', 'x.Other'), /ShareFileProvider is not declared/],
    ['an exported provider', swap(ATTRS, ATTRS.replace('exported="false"', 'exported="true"')), /ShareFileProvider must be exported="false"/],
    ['no exported attribute', swap(ATTRS, 'android:grantUriPermissions="true"'), /ShareFileProvider must be exported="false"/],
    ['no grants', swap(ATTRS, 'android:exported="false"'), /ShareFileProvider must have grantUriPermissions="true"/],
    ['another authority', swap('authorities="com.kokonadahealth.share"', 'authorities="com.kokonadahealth.share;other"'), /ShareFileProvider must have the one authority com\.kokonadahealth\.share/],
    ['another paths file', swap(META, META.replace('share_paths', 'file_paths')), /ShareFileProvider must read its paths from @xml\/share_paths/],
    ['no paths file', swap(META, ''), /ShareFileProvider must read its paths from @xml\/share_paths/],
    ['a second provider of the class', swap('</application>', '<provider android:name="com.kokonadahealth.share.ShareFileProvider" android:authorities="y" android:exported="true" /></application>'), /ShareFileProvider is declared 2 times/],
  ])('fails with %s', (_label, xml, why) => {
    const problems = checkShareProvider(xml);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(why);
  });

  it.each([
    ['the whole cache', '<paths><cache-path name="share" path="." /></paths>'],
    ['a way up', '<paths><cache-path name="share" path="share/../" /></paths>'],
    ['the files folder', '<paths><files-path name="share" path="share/" /></paths>'],
    ['the root', '<paths><root-path name="share" path="" /></paths>'],
    ['a second path', '<paths><cache-path name="share" path="share/" /><external-path name="x" path="." /></paths>'],
    ['only one of the two', '<paths><cache-path name="share" path="share/" /></paths>'],
    ['the same path twice', '<paths><cache-path name="share" path="share/" /><cache-path name="share" path="share/" /></paths>'],
    ['the waiting export', PATHS.replace('path="export/"', 'path="export-kept/"')],
    ['a third path', PATHS.replace('</paths>', '<cache-path name="x" path="x/" /></paths>')],
    ['no path', '<paths />'],
    ['another document', '<resources><cache-path name="share" path="share/" /></resources>'],
  ])('refuses paths that expose %s', (_label, xml) => {
    expect(checkSharePaths(xml)).toEqual([expect.stringMatching(/must expose only cache\/share and cache\/export/)]);
  });

  it('the CLI exits 1 when a release manifest exports the provider', () => {
    const build = fs.mkdtempSync(path.join(os.tmpdir(), 'share-provider-'));
    try {
      for (const [variant, xml] of [['release', swap(ATTRS, ATTRS.replace('exported="false"', 'exported="true"'))], ['lab', LAB]] as const) {
        const dir = path.join(build, 'intermediates', 'merged_manifest', variant, 'x');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), xml);
      }
      const r = spawnSync(process.execPath, [path.resolve(__dirname, '../assertManifests.mjs'), '--build-dir', build], { encoding: 'utf8' });
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/ShareFileProvider must be exported="false"/);
    } finally {
      fs.rmSync(build, { recursive: true, force: true });
    }
  });
});

// The reviewed list (compliance): a release manifest may hold only the permissions and the components a person read, each
// with its reason, as exported and guarded as they were read. A library that adds one, opens one or drops a guard fails.
describe('the reviewed list of the merged release manifest', () => {
  const T5 = fs.readFileSync(path.join(__dirname, '../__fixtures__/merged-release-manifest-t5.xml'), 'utf8');
  const OLD = fs.readFileSync(path.join(__dirname, '../__fixtures__/merged-release-manifest-55d68cc.xml'), 'utf8');
  const swap = (xml: string, find: string, replace: string) => {
    if (!xml.includes(find)) throw new Error(`fixture anchor missing: ${find}`);
    return xml.replace(find, replace);
  };

  it('the real merged release manifests and the synthetic one pass', () => {
    expect(checkReviewedComponents(T5)).toEqual([]);
    expect(checkReviewedComponents(OLD)).toEqual([]);
    expect(checkReviewedComponents(RELEASE)).toEqual([]);
  });

  it('every entry has a reason, and every allowed permission has one too (and nothing else does)', () => {
    for (const c of REVIEWED_COMPONENTS) expect(`${c.name}: ${c.reason}`.length).toBeGreaterThan(c.name.length + 12);
    expect(new Set(REVIEWED_COMPONENTS.map((c: { kind: string; name: string }) => `${c.kind}|${c.name}`)).size).toBe(REVIEWED_COMPONENTS.length);
    expect(Object.keys(PERMISSION_REASONS).sort()).toEqual([...RELEASE_PERMISSIONS].sort());
    for (const [name, reason] of Object.entries(PERMISSION_REASONS)) expect((reason as string).length).toBeGreaterThan(15);
  });

  it('every component the app\'s own manifest declares is on the list, as written there', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '../../../android/app/src/main/AndroidManifest.xml'), 'utf8')
      .replace(/android:name="\./g, 'android:name="com.kokonadahealth.')
      .replace(/(<activity-alias[^>]*android:name=")([A-Za-z]+)"/, '$1com.kokonadahealth.$2"')
      .replace('<manifest ', '<manifest package="com.kokonadahealth" ');
    expect(checkReviewedComponents(source)).toEqual([]);
  });

  it.each([
    ['an unlisted activity', swap(RELEASE, '</application>', '<activity android:name="com.example.sdk.TrackerActivity" android:exported="true" /></application>'), /activity com\.example\.sdk\.TrackerActivity .* is not on the reviewed list/],
    ['an unlisted provider', swap(RELEASE, '</application>', '<provider android:name="com.example.sdk.Provider" android:authorities="x" android:exported="false" /></application>'), /provider com\.example\.sdk\.Provider .* is not on the reviewed list/],
    ['the private service opened', swap(RELEASE, 'SetService" android:exported="false"', 'SetService" android:exported="true"'), /SetService is exported="true", reviewed as exported="false"/],
    ['the private receiver given a filter', swap(RELEASE, '<receiver android:name="com.kokonadahealth.background.OfferActionReceiver" android:exported="false" />', '<receiver android:name="com.kokonadahealth.background.OfferActionReceiver" android:exported="false"><intent-filter><action android:name="x" /></intent-filter></receiver>'), /OfferActionReceiver has 1 intent filters, reviewed with 0/],
    ['a provider exported', swap(RELEASE, 'ShareFileProvider" android:authorities="com.kokonadahealth.share" android:exported="false"', 'ShareFileProvider" android:authorities="com.kokonadahealth.share" android:exported="true"'), /ShareFileProvider is exported="true", reviewed as exported="false"/],
    ['an implicit export', swap(RELEASE, '<receiver android:name="com.kokonadahealth.background.OfferActionReceiver" android:exported="false" />', '<receiver android:name="com.kokonadahealth.background.OfferActionReceiver"><intent-filter><action android:name="x" /></intent-filter></receiver>'), /OfferActionReceiver has intent filters and no android:exported/],
  ])('fails with %s', (_label, xml, why) => {
    expect(checkReviewedComponents(xml).join('\n')).toMatch(why);
  });

  // CI r18: React Native's debug manifest (node_modules/react-native/ReactAndroid/src/debug/AndroidManifest.xml) adds this
  // activity to the debug build types only.
  describe('what only a debug build may declare (security-reviewed list)', () => {
    const DEV = 'com.facebook.react.devsupport.DevSettingsActivity';
    const withDev = (exported: string, extra = '') => swap(RELEASE, '</application>', `<activity android:name="${DEV}" android:exported="${exported}">${extra}</activity></application>`);

    it('a debug build type may hold it, as reviewed', () => {
      for (const variant of ['debug', 'debugOptimized']) expect(checkReviewedComponents(withDev('false'), variant)).toEqual([]);
    });

    it('release, and any variant that is not a debug build type, refuses it', () => {
      for (const variant of ['release', 'staging', 'lab']) expect(checkReviewedComponents(withDev('false'), variant).join('\n')).toMatch(/DevSettingsActivity \(exported=false, 0 intent filters\) is not on the reviewed list/);
      expect(checkReviewedComponents(withDev('false')).length).toBeGreaterThan(0);
    });

    it('even a debug build refuses it when it is exported or has an intent filter', () => {
      expect(checkReviewedComponents(withDev('true'), 'debug').join('\n')).toMatch(/exported="true", reviewed as exported="false"/);
      expect(checkReviewedComponents(withDev('false', '<intent-filter><action android:name="android.intent.action.VIEW"/></intent-filter>'), 'debug').join('\n')).toMatch(/has 1 intent filters, reviewed with 0/);
    });

    it('every debug-only entry has a reason, is not also on the release list, and the release list does not grow', () => {
      for (const c of DEBUG_ONLY_COMPONENTS) {
        expect(c.reason.length).toBeGreaterThan(40);
        expect(REVIEWED_COMPONENTS.some((r: { kind: string; name: string }) => r.kind === c.kind && r.name === c.name)).toBe(false);
      }
    });

    it('the CLI passes a debug variant that holds it and fails a release that does', () => {
      const run = (files: Record<string, string>) => {
        const build = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-settings-'));
        try {
          for (const [variant, xml] of Object.entries(files)) {
            const dir = path.join(build, 'intermediates', 'merged_manifest', variant, 'x');
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), xml);
          }
          return spawnSync(process.execPath, [path.resolve(__dirname, '../assertManifests.mjs'), '--build-dir', build], { encoding: 'utf8' });
        } finally {
          fs.rmSync(build, { recursive: true, force: true });
        }
      };
      const ok = run({ release: RELEASE, lab: LAB, debug: withDev('false'), debugOptimized: withDev('false') });
      expect(ok.stderr).toBe('');
      expect(ok.status).toBe(0);
      const bad = run({ release: withDev('false'), lab: LAB, debug: withDev('false') });
      expect(bad.status).toBe(1);
      expect(bad.stderr).toMatch(/release[^\n]*\n?[^\n]*DevSettingsActivity[^\n]*is not on the reviewed list for a "release" build/);
    });
  });

  it('fails when an exported component loses the permission that guards it', () => {
    const noGuard = swap(T5, ' android:permission="android.permission.START_VIEW_PERMISSION_USAGE"', '');
    expect(checkReviewedComponents(noGuard).join('\n')).toMatch(/ViewPermissionUsageActivity is guarded by no permission, reviewed as android\.permission\.START_VIEW_PERMISSION_USAGE/);
  });

  it('the CLI exits 1 for a release manifest with an unlisted component', () => {
    const build = fs.mkdtempSync(path.join(os.tmpdir(), 'reviewed-'));
    try {
      const bad = swap(RELEASE, '</application>', '<service android:name="com.example.sdk.Upload" android:exported="true" /></application>');
      for (const [variant, xml] of [['release', bad], ['lab', LAB]] as const) {
        const dir = path.join(build, 'intermediates', 'merged_manifest', variant, 'x');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), xml);
      }
      const r = spawnSync(process.execPath, [path.resolve(__dirname, '../assertManifests.mjs'), '--build-dir', build], { encoding: 'utf8' });
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/com\.example\.sdk\.Upload .* is not on the reviewed list/);
    } finally {
      fs.rmSync(build, { recursive: true, force: true });
    }
  });
});

// MB-560: the Design Lab shares nothing, so it has no provider that hands a file to another app.
describe('the share provider in the lab', () => {
  it('the lab\'s source manifest removes it, and the merged lab refuses it back', () => {
    const labSource = fs.readFileSync(path.resolve(__dirname, '../../../android/app/src/lab/AndroidManifest.xml'), 'utf8');
    expect(labSource).toMatch(/<provider android:name="\.share\.ShareFileProvider" tools:node="remove" \/>/);
    const withProvider = plantInLab('</application>', '<provider android:name="com.kokonadahealth.share.ShareFileProvider" android:authorities="com.kokonadahealth.lab.share" android:exported="false" android:grantUriPermissions="true" /></application>');
    expect(checkLabManifest(withProvider).join('\n')).toMatch(/declares com\.kokonadahealth\.share\.ShareFileProvider: the lab shares nothing/);
    expect(checkLabManifest(LAB)).toEqual([]);
  });
});
