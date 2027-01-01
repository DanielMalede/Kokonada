// The merged-manifest check of the Design Lab exclusion (MB-084).
//
//   node scripts/lab/assertManifests.mjs [--build-dir android/app/build]
//
// Run it after Gradle has merged the manifests, at least:
//   ./gradlew :app:processReleaseMainManifest :app:processLabMainManifest
// It reads every merged manifest AGP wrote (merged_manifest, merged_manifests, bundle_manifest,
// packaged_manifests), per variant, and checks:
//   · every variant that can be uploaded (release, and any other variant that is not the lab):
//     no Design Lab component, and not the lab package; and its permissions pass the upload
//     permission gate (uploadPermissions.mjs, MB-093): location only as FINE capped at API 30, no
//     <uses-permission-sdk-23> location, a neverForLocation scan, nothing off the allow-list, and none
//     of the Health Connect permissions DEC-212 removed (no READ_SLEEP, R-14); and the set's foreground
//     service and its action receiver are declared, unexported (N-06, R-27); and the provider that hands a
//     shared moment's picture to the app the person picked is declared, unexported, and serves cache/share alone;
//     and every component (activity, service, receiver, provider) is on the reviewed list with the exported flag,
//     guard permission and intent filters it was reviewed with (reviewedManifest.mjs), so a library cannot add or open
//     one silently;
//   · the lab variant: the lab package; exactly one launcher, the lab activity; none of the real
//     app's activities (MainActivity, the Health Connect rationale and its alias) and not the share provider (the lab
//     shares nothing); no INTERNET, no
//     health and no Bluetooth or location permission; none of the real app's URL schemes
//     (kokonada:// is its OAuth return, kokonadahealth:// its Spotify redirect); no cleartext.
//
// Exit codes: 0 clean · 1 a check failed · 2 nothing to check (release or lab not merged). 2 is
// never a pass.

import fs from 'node:fs';
import path from 'node:path';
import { allowListName, permissionProblems } from './uploadPermissions.mjs';
import { reviewedComponentProblems } from './reviewedManifest.mjs';

// ---- a small, strict XML reader: enough for a merged manifest, and it throws on anything else ----

const ENTITIES = { quot: '"', apos: "'", lt: '<', gt: '>', amp: '&' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENTITIES[e] ?? whole;
});

/** The element tree of an XML document: { name, attrs, children }; the document node holds the root. */
export function parseXml(text) {
  const fail = (at, why) => { throw new Error(`not well-formed xml at ${at}: ${why}`); };
  const doc = { name: '#document', attrs: {}, children: [] };
  const stack = [doc];
  const NAME = /[A-Za-z_][\w:.-]*/y;
  const ATTRIBUTE_OR_END = /\s*(?:([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')|(\/?)>)/y;
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt < 0) break;
    i = lt;
    const skipTo = (close, what) => {
      const end = text.indexOf(close, i);
      if (end < 0) fail(i, `unterminated ${what}`);
      i = end + close.length;
    };
    if (text.startsWith('<?', i)) { skipTo('?>', 'declaration'); continue; }
    if (text.startsWith('<!--', i)) { skipTo('-->', 'comment'); continue; }
    if (text.startsWith('<![CDATA[', i)) { skipTo(']]>', 'CDATA section'); continue; }
    if (text.startsWith('<!', i)) { skipTo('>', 'declaration'); continue; }
    if (text.startsWith('</', i)) {
      const end = text.indexOf('>', i);
      if (end < 0) fail(i, 'unterminated end tag');
      const name = text.slice(i + 2, end).trim();
      const open = stack.pop();
      if (stack.length === 0 || open.name !== name) fail(i, `</${name}> does not close <${open.name}>`);
      i = end + 1;
      continue;
    }
    NAME.lastIndex = i + 1;
    const name = NAME.exec(text);
    if (!name) fail(i, 'bad tag name');
    const el = { name: name[0], attrs: {}, children: [] };
    let j = NAME.lastIndex;
    for (;;) {
      ATTRIBUTE_OR_END.lastIndex = j;
      const m = ATTRIBUTE_OR_END.exec(text);
      if (!m) fail(j, `bad attribute in <${el.name}>`);
      j = ATTRIBUTE_OR_END.lastIndex;
      if (m[1] !== undefined) { el.attrs[m[1]] = decode(m[2] ?? m[3]); continue; }
      stack[stack.length - 1].children.push(el);
      if (m[4] !== '/') stack.push(el);
      break;
    }
    i = j;
  }
  if (stack.length !== 1) fail(text.length, `<${stack[stack.length - 1].name}> is never closed`);
  return doc;
}

const descendants = (el) => el.children.flatMap((c) => [c, ...descendants(c)]);
// The platform parses <uses-permission-sdk-m> exactly as <uses-permission-sdk-23>: both request the
// permission on API 23 and up only.
const PERMISSION_ELEMENTS = new Set(['uses-permission', 'uses-permission-sdk-23', 'uses-permission-sdk-m']);
const COMPONENTS = new Set(['activity', 'activity-alias', 'service', 'receiver', 'provider']);
const isLauncherFilter = (filter) =>
  filter.children.some((c) => c.name === 'action' && c.attrs['android:name'] === 'android.intent.action.MAIN')
  && filter.children.some((c) => c.name === 'category' && c.attrs['android:name'] === 'android.intent.category.LAUNCHER');

/** What a merged manifest declares, as the checks need it. */
export function manifestFacts(xml) {
  const manifest = parseXml(xml).children.find((c) => c.name === 'manifest');
  if (!manifest) throw new Error('not an Android manifest: no <manifest> root');
  const app = manifest.children.find((c) => c.name === 'application');
  const permissionEntries = manifest.children
    .filter((c) => PERMISSION_ELEMENTS.has(c.name))
    .map((c) => ({
      element: c.name,
      name: c.attrs['android:name'] ?? null,
      maxSdkVersion: c.attrs['android:maxSdkVersion'] ?? null,
      flags: c.attrs['android:usesPermissionFlags'] ?? null,
    }));
  const components = (app ? app.children : [])
    .filter((c) => COMPONENTS.has(c.name))
    .map((c) => ({ kind: c.name, name: c.attrs['android:name'], target: c.attrs['android:targetActivity'] ?? null, el: c }));
  return {
    package: manifest.attrs.package ?? null,
    components: components.map(({ kind, name, target }) => ({ kind, name, target })),
    // What the reviewed list (reviewedManifest.mjs) compares: exported as written (null when absent), the guard permission, the filters.
    reviewable: components.map((c) => ({
      kind: c.kind, name: c.name, exported: c.el.attrs['android:exported'] ?? null, permission: c.el.attrs['android:permission'] ?? null,
      filters: c.el.children.filter((x) => x.name === 'intent-filter').length,
    })),
    launchers: components
      .filter((c) => (c.kind === 'activity' || c.kind === 'activity-alias'))
      .filter((c) => c.el.children.some((f) => f.name === 'intent-filter' && isLauncherFilter(f)))
      .map((c) => c.name),
    permissions: permissionEntries.map((e) => e.name),
    permissionEntries,
    schemes: descendants(manifest).filter((c) => c.name === 'data' && c.attrs['android:scheme']).map((c) => c.attrs['android:scheme']),
    cleartext: app ? app.attrs['android:usesCleartextTraffic'] ?? null : null,
    browsable: descendants(manifest).some((c) => c.name === 'category' && c.attrs['android:name'] === 'android.intent.category.BROWSABLE'),
  };
}

// ---- the checks ---------------------------------------------------------------------------

const LAB_PACKAGE_SUFFIX = '.lab';
const LAB_ACTIVITY = 'com.kokonadahealth.lab.DesignLabActivity';
const REAL_APP_COMPONENTS = [
  'com.kokonadahealth.MainActivity',
  'com.kokonadahealth.PermissionsRationaleActivity',
  'com.kokonadahealth.ViewPermissionUsageActivity',
];
const REAL_APP_SCHEMES = new Set(['kokonada', 'kokonadahealth']);
const RADIO_AND_LOCATION = new Set([
  'BLUETOOTH', 'BLUETOOTH_ADMIN', 'BLUETOOTH_SCAN', 'BLUETOOTH_CONNECT', 'BLUETOOTH_ADVERTISE',
  'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_BACKGROUND_LOCATION',
].map((p) => `android.permission.${p}`));

// The only permissions the lab may hold (the round-1 review's MF-5): what React Native and its
// libraries bring that touches no user data, plus the lab's own receiver permission.
const LAB_ALLOWED_PERMISSIONS = ['android.permission.USE_BIOMETRIC', 'android.permission.USE_FINGERPRINT', 'android.permission.VIBRATE'];

const isLabComponent = (name) => /DesignLabActivity/.test(name) || name.startsWith('com.kokonadahealth.lab.');

/**
 * Problems in the merged manifest of a variant that can be uploaded. [] when clean. The variant picks
 * the permission allow-list (uploadPermissions.mjs); one the gate does not know gets release's.
 */
export function checkUploadManifest(xml, variant = 'release') {
  const f = manifestFacts(xml);
  const problems = [];
  if (f.package && f.package.endsWith(LAB_PACKAGE_SUFFIX)) problems.push(`declares the lab package ${f.package}`);
  for (const c of f.components) {
    if (isLabComponent(c.name) || (c.target && isLabComponent(c.target))) problems.push(`declares the Design Lab component ${c.name}`);
  }
  if (problems.length === 0 && /DesignLabActivity/.test(xml)) problems.push('names DesignLabActivity');
  return [...problems, ...permissionProblems(f.permissionEntries, { variant, pkg: f.package })];
}

/** Problems with the components of an uploadable variant against the reviewed list (reviewedManifest.mjs). [] when each is as reviewed. */
export function checkReviewedComponents(xml, variant = 'release') {
  return reviewedComponentProblems(manifestFacts(xml).reviewable, variant);
}

const SET_SERVICE = 'com.kokonadahealth.background.SetService';
const OFFER_RECEIVER = 'com.kokonadahealth.background.OfferActionReceiver';

/**
 * N-06 / R-27 (ADR-0022): problems with the background runtime of an uploadable variant. [] when the set's
 * foreground service is declared with type connectedDevice and exported="false", and the notification-action
 * receiver is declared exported="false" with no intent filter (only the app's own explicit, immutable
 * PendingIntents may reach it).
 */
export function checkBackgroundRuntime(xml) {
  const manifest = parseXml(xml).children.find((c) => c.name === 'manifest');
  const app = manifest ? manifest.children.find((c) => c.name === 'application') : null;
  const find = (kind, name) => (app ? app.children.find((c) => c.name === kind && c.attrs['android:name'] === name) : undefined);
  const problems = [];
  const service = find('service', SET_SERVICE);
  if (!service) problems.push(`${SET_SERVICE} is not declared: the set's foreground service (N-01)`);
  else {
    if (service.attrs['android:exported'] !== 'false') problems.push(`${SET_SERVICE} must be exported="false"`);
    if (service.attrs['android:foregroundServiceType'] !== 'connectedDevice') {
      problems.push(`${SET_SERVICE} must have foregroundServiceType="connectedDevice" (has ${service.attrs['android:foregroundServiceType'] ?? 'none'})`);
    }
  }
  const receiver = find('receiver', OFFER_RECEIVER);
  if (!receiver) problems.push(`${OFFER_RECEIVER} is not declared: the notification actions (N-01)`);
  else if (receiver.attrs['android:exported'] !== 'false') problems.push(`${OFFER_RECEIVER} must be exported="false"`);
  else if (receiver.children.some((c) => c.name === 'intent-filter')) {
    problems.push(`${OFFER_RECEIVER} has an intent filter: only the app's own explicit PendingIntents may reach it`);
  }
  return problems;
}

const SHARE_PROVIDER = 'com.kokonadahealth.share.ShareFileProvider';
const SHARE_PATHS = '@xml/share_paths';

/**
 * Sharing a moment: problems with the provider of an uploadable variant. [] when it is declared once, exported="false"
 * (another app reads one picture, by the read grant on the share intent, and never opens the provider), under the
 * app's own authority alone, with its paths in res/xml/share_paths.xml (checkSharePaths).
 */
export function checkShareProvider(xml) {
  const manifest = parseXml(xml).children.find((c) => c.name === 'manifest');
  const app = manifest ? manifest.children.find((c) => c.name === 'application') : null;
  const found = (app ? app.children : []).filter((c) => c.name === 'provider' && c.attrs['android:name'] === SHARE_PROVIDER);
  if (found.length === 0) return [`${SHARE_PROVIDER} is not declared: sharing the picture of a moment`];
  if (found.length > 1) return [`${SHARE_PROVIDER} is declared ${found.length} times`];
  const { attrs, children } = found[0];
  const problems = [];
  if (attrs['android:exported'] !== 'false') problems.push(`${SHARE_PROVIDER} must be exported="false"`);
  if (attrs['android:grantUriPermissions'] !== 'true') problems.push(`${SHARE_PROVIDER} must have grantUriPermissions="true": the receiving app reads by a grant`);
  const authority = `${manifest.attrs.package}.share`;
  if (attrs['android:authorities'] !== authority) problems.push(`${SHARE_PROVIDER} must have the one authority ${authority} (has ${attrs['android:authorities'] ?? 'none'})`);
  const paths = children.filter((c) => c.name === 'meta-data' && c.attrs['android:name'] === 'android.support.FILE_PROVIDER_PATHS');
  if (paths.length !== 1 || paths[0].attrs['android:resource'] !== SHARE_PATHS) problems.push(`${SHARE_PROVIDER} must read its paths from ${SHARE_PATHS}`);
  return problems;
}

/** The folders the provider may serve: the picture of a moment, and the shared copy of the person's data. */
const SERVED = ['share', 'export'];

/** Problems in res/xml/share_paths.xml. [] when the provider can serve cache/share and cache/export and nothing else. */
export function checkSharePaths(xml) {
  const root = parseXml(xml).children[0];
  const paths = root && root.name === 'paths' ? root.children : [];
  const serves = (dir) => (c) => c.name === 'cache-path' && c.children.length === 0
    && c.attrs.name === dir && c.attrs.path === `${dir}/` && Object.keys(c.attrs).length === 2;
  const clean = paths.length === SERVED.length && SERVED.every((dir) => paths.some(serves(dir)));
  return clean ? [] : ['share_paths.xml must expose only cache/share and cache/export, each as <cache-path name="x" path="x/">'];
}

/** Every share_paths.xml of the app's own source sets (a build type can override main's): [{ file, problems }]. */
function sharePathsProblems(appRoot) {
  const src = path.join(appRoot, 'android/app/src');
  const files = fs.readdirSync(src).flatMap((set) => {
    const res = path.join(src, set, 'res');
    if (!fs.existsSync(res)) return [];
    return fs.readdirSync(res).filter((d) => /^xml(-|$)/.test(d)).map((d) => path.join(res, d, 'share_paths.xml')).filter((f) => fs.existsSync(f));
  });
  if (files.length === 0) return [{ file: src, problems: ['no share_paths.xml: the share provider has no paths'] }];
  return files.map((file) => ({ file, problems: checkSharePaths(fs.readFileSync(file, 'utf8')) }));
}

/** Problems in the lab's merged manifest. [] when it is the lab as designed. */
export function checkLabManifest(xml) {
  const f = manifestFacts(xml);
  const problems = [];
  if (!f.package || !f.package.endsWith(LAB_PACKAGE_SUFFIX)) problems.push(`is not the lab package (package=${f.package})`);
  if (f.launchers.length !== 1 || f.launchers[0] !== LAB_ACTIVITY) {
    problems.push(`must have exactly one launcher, ${LAB_ACTIVITY}; has [${f.launchers.join(', ')}]`);
  }
  for (const c of f.components) {
    if (REAL_APP_COMPONENTS.includes(c.name) || REAL_APP_COMPONENTS.includes(c.target)) {
      problems.push(`declares the real app's ${c.name.split('.').pop()}`);
    }
  }
  if (f.components.some((c) => c.kind === 'provider' && c.name === SHARE_PROVIDER)) {
    problems.push(`declares ${SHARE_PROVIDER}: the lab shares nothing, so it has no provider that hands a file to another app`);
  }
  if (f.browsable) problems.push('has a BROWSABLE intent filter: the lab has no deep link');
  const allowed = new Set([...LAB_ALLOWED_PERMISSIONS, `${f.package}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`]);
  for (const p of f.permissions) {
    if (p === 'android.permission.INTERNET') problems.push('requests INTERNET');
    else if (p.startsWith('android.permission.health.')) problems.push(`requests the health permission ${p}`);
    else if (RADIO_AND_LOCATION.has(p)) problems.push(`requests ${p}`);
    else if (!allowed.has(p)) problems.push(`requests ${p}, which is not on the lab's permission allow-list`);
  }
  for (const s of f.schemes) {
    if (REAL_APP_SCHEMES.has(s.toLowerCase())) problems.push(`handles the real app's scheme ${s}://`);
  }
  if (f.cleartext !== 'false') problems.push(`allows cleartext traffic (usesCleartextTraffic=${f.cleartext})`);
  return problems;
}

// ---- finding AGP's outputs, and the CLI ---------------------------------------------------

const MANIFEST_KINDS = ['merged_manifest', 'merged_manifests', 'bundle_manifest', 'packaged_manifests'];

/** Every merged manifest under an app module's build dir: [{ variant, kind, file }]. */
export function findMergedManifests(buildDir) {
  const out = [];
  const walk = (dir, visit) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full, visit); else visit(full, e.name);
    }
  };
  for (const kind of MANIFEST_KINDS) {
    const root = path.join(buildDir, 'intermediates', kind);
    if (!fs.existsSync(root)) continue;
    for (const variant of fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
      walk(path.join(root, variant), (file, name) => { if (name === 'AndroidManifest.xml') out.push({ variant, kind, file }); });
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

const isLabVariant = (variant) => variant === 'lab' || /Lab$/.test(variant);

function main(argv) {
  const appRoot = path.resolve(path.dirname(process.argv[1]), '../..');
  let buildDir = path.join(appRoot, 'android/app/build');
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--build-dir') buildDir = path.resolve(argv[++i]);
    else { console.error(`unknown argument: ${argv[i]}`); return 2; }
  }

  let manifests;
  try { manifests = findMergedManifests(buildDir); } catch (e) { console.error(`cannot read ${buildDir}: ${e.message}`); return 2; }
  const variants = new Set(manifests.map((m) => m.variant));
  const missing = ['release', 'lab'].filter((v) => !variants.has(v));
  if (missing.length) {
    console.error(`no merged manifest for: ${missing.join(', ')} under ${buildDir}`);
    console.error('run ./gradlew :app:processReleaseMainManifest :app:processLabMainManifest first; nothing checked is never a pass');
    return 2;
  }

  let failed = false;
  try {
    for (const { file, problems } of sharePathsProblems(appRoot)) {
      if (problems.length === 0) continue;
      failed = true;
      console.error(`${path.relative(appRoot, file)}:`);
      for (const p of problems) console.error(`  ${p}`);
    }
  } catch (e) { console.error(`cannot read the share provider's paths: ${e.message}`); return 2; }
  for (const m of manifests) {
    const where = `${m.variant} (${m.kind})`;
    let problems;
    let permissionCount;
    try {
      const xml = fs.readFileSync(m.file, 'utf8');
      problems = isLabVariant(m.variant) ? checkLabManifest(xml) : [...checkUploadManifest(xml, m.variant), ...checkBackgroundRuntime(xml), ...checkShareProvider(xml), ...checkReviewedComponents(xml, m.variant)];
      permissionCount = manifestFacts(xml).permissionEntries.length;
    } catch (e) {
      console.error(`${where}: unreadable: ${e.message}`);
      return 2;
    }
    if (problems.length) {
      failed = true;
      console.error(`${where}: ${path.relative(appRoot, m.file)}`);
      for (const p of problems) console.error(`  ${p}`);
    } else {
      const verdict = isLabVariant(m.variant)
        ? 'the lab as designed'
        : `no Design Lab; ${permissionCount} permissions, all on the ${allowListName(m.variant)} allow-list`;
      console.log(`${where}: ${verdict}`);
    }
  }
  return failed ? 1 : 0;
}

if (process.argv[1] && /assertManifests\.mjs$/.test(process.argv[1])) {
  process.exitCode = main(process.argv.slice(2));
}
