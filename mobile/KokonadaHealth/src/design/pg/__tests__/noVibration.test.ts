// T-07 no vibration, no sound: a static scan of the shipped code, the package list and the Android manifests.
import fs from 'node:fs';
import path from 'node:path';

const APP = path.resolve(__dirname, '../../../..');
const SRC = path.join(APP, 'src');

function files(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '__tests__' || e.name === '__fixtures__' || e.name === 'node_modules') continue;
      files(p, out);
    } else if (/\.(ts|tsx|js|jsx)$/.test(e.name) && !/\.test\./.test(e.name)) {
      out.push(p);
    }
  }
  return out;
}
const code = (f: string) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const rel = (f: string) => path.relative(APP, f).split(path.sep).join('/');

describe('T-07 shipped source', () => {
  const shipped = files(SRC);

  it('scans a real tree', () => {
    expect(shipped.length).toBeGreaterThan(200);
  });

  it('no shipped file uses the Vibration API', () => {
    const hits = shipped.filter((f) => /\bVibration\b/.test(code(f))).map(rel);
    expect(hits).toEqual([]);
  });

  it('no shipped file imports or requires a haptic library', () => {
    const hits = shipped.filter((f) => /react-native-haptic-feedback|expo-haptics|react-native-vibrate|ReactNativeHapticFeedback/.test(code(f))).map(rel);
    expect(hits).toEqual([]);
  });

  it('no shipped file asks Android for the VIBRATE permission', () => {
    const hits = shipped.filter((f) => /PermissionsAndroid[^;]*VIBRATE|android\.permission\.VIBRATE/.test(code(f))).map(rel);
    expect(hits).toEqual([]);
  });
});

describe('T-07 the Android app manifests', () => {
  it('declare no VIBRATE permission', () => {
    const manifests = ['android/app/src/main/AndroidManifest.xml', 'android/app/src/debug/AndroidManifest.xml'].map((m) => path.join(APP, m)).filter(fs.existsSync);
    expect(manifests.length).toBeGreaterThan(0);
    for (const m of manifests) expect(fs.readFileSync(m, 'utf8')).not.toMatch(/android\.permission\.VIBRATE/);
  });
});

describe('T-07 package.json', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  const haptic = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((n) => /haptic|vibrat/i.test(n));

  // The dependency is gone (B14): react-native-haptic-feedback is out of package.json, the lockfile and jest.setup.js, and with it
  // the VIBRATE permission its own manifest brought into the merged one. Nothing in the app declares VIBRATE.
  it('lists no haptic or vibration library', () => {
    expect(haptic).toEqual([]);
  });

  it('the lockfile, the jest setup and the app manifest do not carry it either', () => {
    expect(fs.readFileSync(path.join(APP, 'package-lock.json'), 'utf8')).not.toMatch(/react-native-haptic-feedback/);
    expect(fs.readFileSync(path.join(APP, 'jest.setup.js'), 'utf8').replace(/\/\/.*$/gm, '')).not.toMatch(/haptic-feedback/);
    expect(fs.readFileSync(path.join(APP, 'jest.config.js'), 'utf8')).not.toMatch(/haptic-feedback/);
    expect(fs.readFileSync(path.join(APP, 'android/app/src/main/AndroidManifest.xml'), 'utf8')).not.toMatch(/android\.permission\.VIBRATE/);
  });

  it('and no shipped file imports one (the shim loads nothing)', () => {
    const hits = files(SRC).filter((f) => /react-native-haptic-feedback/.test(code(f))).map(rel);
    expect(hits).toEqual([]);
  });
});
