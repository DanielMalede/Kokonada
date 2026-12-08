/// <reference types="node" />
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { capture, checkBuild, insetChecked, movingReason, Refused, renderFacts, SETTLE_GRABS_MAX, stageProblem, surfaceProblem, surfaceRule, tierProblem, validatePlan, witnessInsetsFromReady, witnessProblems, witnessSampleProblems } from '../capture.mjs';
import { STORM_SCENE_SPECS } from '../../../src/design/lab/storm/stormScenes';
import { witnessLayout } from '../../../src/design/lab/witness/witnessLayout';
import { witnessProbeProblems } from '../../../src/design/lab/witness/witnessProbes';
import { decodePng } from '../lib/png.mjs';
import { validateManifest, validateRow } from '../lib/manifest.mjs';
import { makeStamp } from '../lib/stamp.mjs';
import { FakeDevice, rawFrame, SCREEN, STATUS_BAR } from '../__fixtures__/fakeDevice';
import { zip } from '../__fixtures__/zipWriter';

// B8-5b: the phone also answers what the harness now reads, with real state: dumpsys SurfaceFlinger (the GPU and the
// display's colour mode, F5) and screenrecord's raw frames (the `record` proof, F6). Kept here, so the shared fixture
// stays as it is.
const SURFACE_FLINGER = [
  'Device has wide color built-in display: 1',
  'Display 4619827259835644672 color modes:',
  '    ColorMode::NATIVE (0)',
  '    ColorMode::SRGB (7)',
  '    Current color mode: ColorMode::SRGB (7)',
  'GLES: Qualcomm, Adreno (TM) 730, OpenGL ES 3.2 V@0615.65',
].join('\n');
class LabDevice extends FakeDevice {
  surfaceFlinger = SURFACE_FLINGER;
  // What screenrecord writes: an mp4 (its box `ftyp` at offset 4). The phone's own files, by path, with real state:
  // screenrecord writes one, pull reads it, rm removes it.
  recording: Buffer = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(52, 7)]);
  recorded: string[][] = [];
  files = new Map<string, Buffer>();
  // What `wm density` prints, physical and the override a user set (the harness reads the override when there is one);
  // null: the fixture's physical 450.
  wmDensity: string | null = null;
  // A phone of another size, with its own bars (the witness row check needs room for its layout); null: the fixture's.
  screen: { width: number; height: number; statusBar: number; navBar: number } | null = null;
  // `log -t ReactNativeJS <words>` writes a line into the buffer logcat reads; logcat delivers lines in the order they
  // were logged, a little later (FakeDevice.logLater).
  marksLost = false;
  async shell(args: string[]): Promise<string> {
    if (args.join(' ') === 'dumpsys SurfaceFlinger') { this.commands.push('dumpsys SurfaceFlinger'); return this.surfaceFlinger; }
    if (args[0] === 'screenrecord') {
      this.commands.push(args.join(' '));
      this.recorded.push(args);
      this.files.set(args[args.length - 1], this.recording);
      return '';
    }
    if (this.wmDensity !== null && args.join(' ') === 'wm density') { this.commands.push('wm density'); return this.wmDensity; }
    if (this.screen && args.join(' ') === 'wm size') { this.commands.push('wm size'); return `Physical size: ${this.screen.width}x${this.screen.height}\n`; }
    if (this.screen && args.join(' ') === 'dumpsys window') {
      this.commands.push('dumpsys window');
      const { width, height, statusBar, navBar } = this.screen;
      return [
        `      InsetsSource id=1 type=statusBars frame=[0,0][${width},${statusBar}] visible=true mFlags=[]`,
        `      InsetsSource id=2 type=navigationBars frame=[0,${height - navBar}][${width},${height}] visible=true mFlags=[]`,
        this.focusLines(),
      ].join('\n');
    }
    if (args[0] === 'rm' && args[1] === '-f') { this.commands.push(args.join(' ')); this.files.delete(args[2]); return ''; }
    if (args[0] === 'log' && args[1] === '-t' && args[2] === 'ReactNativeJS') {
      this.commands.push(args.join(' '));
      if (!this.marksLost) this.logLater(args.slice(3).join(' '));
      return '';
    }
    return super.shell(args);
  }
  async pull(remote: string, local: string): Promise<string> {
    const file = this.files.get(remote);
    if (file === undefined && remote.startsWith('/data/local/tmp/')) throw new Error(`adb pull ${remote} failed (exit 1): adb: error: remote object '${remote}' does not exist`);
    if (file === undefined) return super.pull(remote, local);
    this.commands.push(`pull ${remote}`);
    fs.writeFileSync(local, file);
    return '';
  }
}
const TOKENS = fs.readFileSync(path.resolve(__dirname, '../../../../../design-tokens/base.tokens.json'), 'utf8');
const TIERS = JSON.parse(TOKENS).field.tiers;
const SKIA_LOCK = JSON.stringify({ name: 'app', lockfileVersion: 3, packages: { '': {}, 'node_modules/@shopify/react-native-skia': { version: '2.6.9' } } });
const NO_SCENE = { direction: null, face: null, hero: null, tier: null };
// PixelRatio.get() on the fake phone: Android's density for its 450 dpi, 450 × (1f / 160) in float (UI-240).
const K450 = 2.8125;
// UI-276: READY's Skia backend as the lab reads it on a Ganesh GL build (src/design/lab/skiaBackend.ts).
const LAB_SKIA_BACKEND = { backend: 'ganesh-gl', readBy: 'Skia.hasDevice() is false (Ganesh), and a 1x1 Skia.Surface.MakeOffscreen surface\'s native texture is a GL texture on target 0xde1', reason: null };

// OPS-100. The capture harness end to end, on a stateful fake phone (__fixtures__/fakeDevice.ts):
//   · it refuses BEFORE touching the phone when the stamp chain, the installed APK, the plan, the
//     output folder or the OS force-dark setting is wrong;
//   · it writes the phone's original state to disk before its first change;
//   · a READY timeout, an ERROR, a grab that is not sRGB, a frame that does not settle, a launch
//     that differs from its twin (QA-078) or a still scene that draws frames fails the run;
//   · and on EVERY exit path, success, failure or Ctrl-C, the phone is restored exactly.

const SHA = 'c'.repeat(40);
const SENTINEL = 'kokonada-design-lab-sentinel-testfixture1';
const HBC = Buffer.concat([Buffer.from([0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f]), Buffer.from(`...${SENTINEL}...`)]);
const sha = (b: Buffer) => crypto.createHash('sha256').update(b).digest('hex');

const PLAN = {
  id: 'smoke',
  app: { package: 'com.kokonadahealth.lab', activity: 'com.kokonadahealth.lab.DesignLabActivity' },
  readyTimeoutMs: 200,
  settleMs: 0,
  session: { stayOn: true },
  shots: [
    { id: 'smoke-fixed', repeat: 2, scene: 'smoke', args: { clock: 'fixed', t: '1500', frames: '3' },
      device: { fontScale: 1, night: 'yes', animatorScale: 1, powerSave: false }, probes: ['stage', 'mark'], expect: NO_SCENE },
    { id: 'smoke-still', repeat: 1, scene: 'smoke', args: { clock: 'realtime' },
      device: { fontScale: 1, night: 'yes', animatorScale: 0, powerSave: false }, probes: ['stage', 'mark'], expect: NO_SCENE,
      proof: { kind: 'zero-frames', seconds: 10 } },
  ],
};

// The app paints a gradient; the status bar shows a clock that changes on every grab.
const appPixel = (x: number, y: number) => [x * 5, y * 3, 77, 255];
const frameNo = { n: 0 };
const screen = (colorSpace = 1, app = appPixel) => () => {
  frameNo.n += 1;
  const tick = frameNo.n;
  return rawFrame((x, y) => (y < STATUS_BAR ? [tick % 256, 0, 0, 255] : app(x, y)), colorSpace);
};

function readyLine(run: string, extras: Record<string, string>, device: FakeDevice, override: Record<string, unknown> = {}) {
  return `I ReactNativeJS: KOKONADA_LAB READY ${JSON.stringify({
    run, seq: 0, scene: extras.scene, clock: extras.clock, t: extras.clock === 'fixed' ? Number(extras.t) : null,
    powerSave: device.settings.get('global/low_power') === '1', pixelRatio: K450,
    probes: {
      stage: { dp: { x: 0, y: 0, width: 40, height: 80 }, px: { x: 0, y: 0, width: 40, height: 80 } },
      mark: { dp: { x: 10, y: 30, width: 20, height: 20 }, px: { x: 10, y: 30, width: 20, height: 20 } },
      planted: { dp: { x: 35, y: 10, width: 10, height: 10 }, px: { x: 35, y: 10, width: 10, height: 10 } },
    },
    // The lab activity forces RTL, and the app reads the font scale the device was set to.
    isRTL: true, fontScale: Number(device.settings.get('system/font_scale')),
    sentinel: SENTINEL, skiaBackend: LAB_SKIA_BACKEND, ...override,
  })}`;
}

function world({ head = SHA, porcelain = '', installed = 'same' as 'same' | 'other' | 'none' } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'capture-'));
  const repoRoot = path.join(tmp, 'repo');
  const appRoot = path.join(repoRoot, 'mobile', 'app');
  fs.mkdirSync(path.join(appRoot, 'src/design/lab'), { recursive: true });
  fs.mkdirSync(path.join(repoRoot, 'design-tokens'), { recursive: true });
  fs.writeFileSync(path.join(repoRoot, 'design-tokens/base.tokens.json'), TOKENS);
  fs.writeFileSync(path.join(appRoot, 'package-lock.json'), SKIA_LOCK);
  fs.writeFileSync(path.join(appRoot, 'src/design/lab/sentinel.ts'), `export const LAB_SENTINEL = '${SENTINEL}';\n`);
  const assets = path.join(appRoot, 'android/app/src/lab/assets');
  fs.mkdirSync(assets, { recursive: true });
  const tokens = { 'design-tokens/base.tokens.json': sha(Buffer.from(TOKENS)) }; // UI-278: the stamp names the token files
  const stamp = makeStamp({ commit: SHA, porcelain: '', bundleSha256: sha(HBC), tokens, entry: 'index.lab.js', createdAt: '2026-10-04T10:00:00.000Z' });
  fs.writeFileSync(path.join(assets, 'index.android.bundle'), HBC);
  fs.writeFileSync(path.join(assets, 'lab-stamp.json'), JSON.stringify(stamp, null, 2));
  const apkOf = (s: object) => zip([
    { name: 'AndroidManifest.xml', data: Buffer.from('binary xml') },
    { name: 'assets/index.android.bundle', data: HBC, deflate: true },
    { name: 'assets/lab-stamp.json', data: Buffer.from(JSON.stringify(s, null, 2)) },
  ]);
  const apk = apkOf(stamp);
  const apkPath = path.join(tmp, 'app-lab.apk');
  fs.writeFileSync(apkPath, apk);

  const device = new LabDevice();
  device.installedApk = installed === 'same' ? apk : installed === 'other' ? Buffer.from('another apk') : null;
  device.frames = [screen()];
  device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d));
  const outDir = path.join(tmp, 'evidence');
  const before = device.state();
  const run = (overrides: Record<string, unknown> = {}) => capture({
    plan: PLAN, appRoot, repoRoot, outDir, apkPath, adb: device,
    git: { head: () => head, porcelain: () => porcelain },
    // The lab's real witness modules (src/design/lab/witness/), as the CLI loads them through tsResolve.
    sleep: async () => {}, log: () => {}, witness: { witnessLayout, witnessProbeProblems }, ...overrides,
  });
  const mutations = () => device.commands.filter((c) => /^(settings put|settings delete|cmd uimode night \w|svc |dumpsys battery|am start)/.test(c));
  return { tmp, repoRoot, appRoot, apkPath, device, outDir, before, run, mutations, stamp, apkOf };
}

beforeEach(() => { frameNo.n = 0; });

describe('a successful run', () => {
  it('captures every shot, keeps lossless app-region crops, and writes valid manifest rows', async () => {
    const w = world();
    const { manifest } = await w.run();
    expect(manifest.outcome).toBe('passed');
    expect(manifest.rows.map((r: { shot: string; repeat: number }) => `${r.shot}.${r.repeat}`)).toEqual(['smoke-fixed.1', 'smoke-fixed.2', 'smoke-still.1']);
    for (const row of manifest.rows) {
      expect(validateRow(row)).toEqual([]);
      const png = fs.readFileSync(path.join(w.outDir, row.file));
      expect(sha(png)).toBe(row.sha256);
      const decoded = await decodePng(png);
      expect([decoded.width, decoded.height]).toEqual([row.region.width, row.region.height]);
    }
    expect(manifest.rows[0].region).toEqual({ x: 0, y: STATUS_BAR, width: SCREEN.width, height: 70 });
    // The OS setting (adb) and the scale the app itself reported at READY, side by side.
    expect(manifest.rows[0].fontScale).toEqual({ requested: 1, observed: 1, app: 1 });
    expect(manifest.rows[0].isRTL).toBe(true);
    expect(JSON.parse(fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8')).outcome).toBe('passed');
  });

  it('records the font scale the app reported, not the one requested, when the two agree within 0.01', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { fontScale: 1.005 }));
    const { manifest } = await w.run();
    expect(manifest.rows.map((r: { fontScale: unknown }) => r.fontScale)).toEqual([
      { requested: 1, observed: 1, app: 1.005 }, { requested: 1, observed: 1, app: 1.005 }, { requested: 1, observed: 1, app: 1.005 },
    ]);
  });

  it('QA-078: the same shot from two separate launches has the same app-region hash, though the status-bar clock moved', async () => {
    const w = world();
    const { manifest } = await w.run();
    expect(manifest.determinism).toEqual([{ shot: 'smoke-fixed', equal: true, hashes: [manifest.rows[0].appRegionHash, manifest.rows[1].appRegionHash] }]);
    expect(manifest.rows[0].appRegionHash).toBe(manifest.rows[1].appRegionHash);
  });

  it('QA-038: excludes and reports the planted probe partly outside the screen, and the stage under the bars', async () => {
    const w = world();
    const { manifest } = await w.run();
    const row = manifest.rows[0];
    expect(Object.keys(row.probes.inside)).toEqual(['mark']);
    expect(row.probes.excluded.map((e: { id: string; reason: string }) => [e.id, e.reason])).toEqual([
      ['stage', 'partly under the system bars'],
      ['planted', 'partly outside the screen'],
    ]);
  });

  it('records a positive control that drew frames beside the still shot that drew none', async () => {
    const w = world();
    const shell = w.device.shell.bind(w.device);
    let movingShot = false;
    w.device.shell = async (args: string[]) => {
      const line = args.join(' ');
      if (line.startsWith('am start')) movingShot = line.includes('smoke-moving');
      const out = await shell(args);
      if (line.endsWith('gfxinfo com.kokonadahealth.lab reset') && movingShot) w.device.gfxFrames = 600;
      return out;
    };
    const moving = { ...PLAN.shots[1], id: 'smoke-moving', device: { ...PLAN.shots[1].device, animatorScale: 1 }, proof: { kind: 'draws-frames', seconds: 10 } };
    const { manifest } = await w.run({ plan: { ...PLAN, shots: [moving, PLAN.shots[1]] } });
    expect(manifest.proofs).toEqual([
      { shot: 'smoke-moving', kind: 'draws-frames', seconds: 10, frames: 600, passed: true },
      { shot: 'smoke-still', kind: 'zero-frames', seconds: 10, frames: 0, passed: true },
    ]);
  });

  it('records the zero-frames proof of the still shot', async () => {
    const w = world();
    const { manifest } = await w.run();
    expect(manifest.proofs).toEqual([{ shot: 'smoke-still', kind: 'zero-frames', seconds: 10, frames: 0, passed: true }]);
  });

  it('writes the phone\'s original state to disk before its first change, and restores it exactly', async () => {
    const w = world();
    let savedBeforeFirstChange: boolean | null = null;
    w.device.onCommand = (line) => {
      if (savedBeforeFirstChange === null && /^(settings put|cmd uimode night \w|svc |dumpsys battery)/.test(line)) {
        savedBeforeFirstChange = fs.existsSync(path.join(w.outDir, 'device-original-state.json'));
      }
    };
    await w.run();
    expect(savedBeforeFirstChange).toBe(true);
    expect(w.device.state()).toEqual(w.before);
    const saved = JSON.parse(fs.readFileSync(path.join(w.outDir, 'device-original-state.json'), 'utf8'));
    expect(saved.snapshot.settings['system/font_scale']).toBe('0.8');
  });
});

describe('restore runs on every exit path', () => {
  const fails = async (w: ReturnType<typeof world>, why: RegExp, overrides: Record<string, unknown> = {}) => {
    await expect(w.run(overrides)).rejects.toThrow(why);
    expect(w.device.state()).toEqual(w.before);
  };

  it('a READY timeout', async () => {
    const w = world();
    w.device.scenario = () => {};
    await fails(w, /no READY/);
  });

  it('an ERROR line from the lab', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(`KOKONADA_LAB ERROR ${JSON.stringify({ run: extras.run, errors: ['scene "smoke" is not a lab scene'] })}`);
    await fails(w, /refused/);
  });

  it('a READY from another build (sentinel)', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { sentinel: 'kokonada-design-lab-sentinel-0ld0ld0ld0ld' }));
    await fails(w, /sentinel/);
  });

  it('a READY that is not right to left (F-13)', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { isRTL: false }));
    await fails(w, /right to left/);
  });

  // RA-48 (X-LTR A): a shot may ask for its direction (args.dir), which the activity applies before React starts.
  it('a READY that is right to left for a shot that asked for dir ltr (the lab did not take the direction)', async () => {
    const w = world();
    const plan = { ...PLAN, shots: [{ ...PLAN.shots[0], args: { ...PLAN.shots[0].args, dir: 'ltr' } }] };
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d));
    await expect(w.run({ plan })).rejects.toThrow(/isRTL true, but the shot asked for dir ltr/);
  });

  it('a READY whose font scale is not the one the harness set (the setting did not take effect)', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { fontScale: 0.8 }));
    await fails(w, /font scale 0\.8 /);
  });

  it('a grab that is not sRGB', async () => {
    const w = world();
    w.device.frames = [screen(2)];
    await fails(w, /not sRGB/);
  });

  it('a READY whose power-save state the device contradicts (a change the lab never heard)', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { powerSave: true }));
    await fails(w, /power save/);
  });

  it('a battery-saver change between READY and the grabs', async () => {
    const w = world();
    const execOut = w.device.execOut.bind(w.device);
    w.device.execOut = async (args: string[]) => {
      const out = await execOut(args);
      w.device.settings.set('global/low_power', '1'); // switched on while the screen was being read
      return out;
    };
    await fails(w, /power save changed/);
  });

  it('a first grab that is not sRGB, even when the settle grab is: and no PNG is kept in the wrong colour space', async () => {
    const w = world();
    let n = 0;
    w.device.frames = [() => { n += 1; return screen(n === 1 ? 2 : 1)(); }];
    await fails(w, /not sRGB/);
    expect(fs.readdirSync(w.outDir).filter((f) => f.endsWith('.png'))).toEqual([]);
  });

  it('a frame that does not settle between two grabs', async () => {
    const w = world();
    w.device.frames = [() => { frameNo.n += 1; const n = frameNo.n; return rawFrame((x, y) => [x, y, n % 256, 255]); }];
    await fails(w, /did not settle/);
  });

  it('two launches of the same shot that differ (QA-078), with the manifest still written as failed', async () => {
    const w = world();
    let launch = 0;
    const base = w.device.scenario;
    w.device.scenario = (extras, d) => { launch += 1; const n = launch; d.frames = [screen(1, (x, y) => [x, y, n, 255])]; base(extras, d); };
    await fails(w, /QA-078/);
    expect(JSON.parse(fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8')).outcome).toBe('failed');
  });

  it('a still shot that draws frames', async () => {
    const w = world();
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      const out = await shell(args);
      if (args.join(' ').endsWith('gfxinfo com.kokonadahealth.lab reset')) w.device.gfxFrames = 37;
      return out;
    };
    await fails(w, /37 frames/);
  });

  it('a positive control that draws no frame: the zero-frames proof beside it would prove nothing', async () => {
    const w = world();
    const moving = { ...PLAN.shots[1], id: 'smoke-moving', device: { ...PLAN.shots[1].device, animatorScale: 1 }, proof: { kind: 'draws-frames', seconds: 10 } };
    await fails(w, /positive control.*drew no frame/, { plan: { ...PLAN, shots: [moving, PLAN.shots[1]] } });
  });

  it('an interruption (Ctrl-C) while waiting for READY', async () => {
    const w = world();
    const controller = new AbortController();
    w.device.scenario = () => { controller.abort(); };
    await fails(w, /interrupted/, { signal: controller.signal });
  });

  it('a restore step that fails is reported, and the other steps still run', async () => {
    const w = world();
    w.device.onCommand = (line) => { if (line === 'settings put system font_scale 0.8') w.device.failOn = /settings put system font_scale 0\.8/; };
    w.device.failOn = null;
    await expect(w.run()).rejects.toThrow(/not fully restored.*font_scale/s);
    expect(w.device.night).toBe('yes');
    expect(w.device.settings.get('global/transition_animation_scale')).toBe('1.0');
  });
});

describe('it refuses before touching the phone', () => {
  it.each([
    ['HEAD moved since the bundle was stamped', { head: 'd'.repeat(40) }, /HEAD is d{40}/],
    ['the tree has uncommitted changes', { porcelain: ' M src/x.ts' }, /uncommitted/],
    ['the installed lab is another APK', { installed: 'other' as const }, /installed lab is not this APK/],
    ['the lab is not installed', { installed: 'none' as const }, /not installed/],
  ])('%s', async (_label, setup, why) => {
    const w = world(setup);
    await expect(w.run()).rejects.toThrow(why);
    await expect(w.run()).rejects.toBeInstanceOf(Refused);
    expect(w.mutations()).toEqual([]);
  });

  it('the OS forces dark mode onto apps (debug.hwui.force_dark)', async () => {
    const w = world();
    w.device.props['debug.hwui.force_dark'] = 'true';
    await expect(w.run()).rejects.toThrow(/force-dark/);
    expect(w.mutations()).toEqual([]);
  });

  // RA-3 of PR348_resilience_ship_70785ed (UI-550): a plan for one device class is refused on another (exit 2), before
  // any shot and any change to the phone; on its own class it runs.
  it('the plan names a device class the phone is not (an API 30 plan on an API 36 phone)', async () => {
    const w = world();
    w.device.props['ro.build.version.sdk'] = '36';
    await expect(w.run({ plan: { ...PLAN, id: 'f10-b3-a30' } })).rejects.toThrow(/API 30/);
    await expect(w.run({ plan: { ...PLAN, id: 'f10-b3-a30' } })).rejects.toBeInstanceOf(Refused);
    expect(w.mutations()).toEqual([]);
    expect(fs.existsSync(w.outDir)).toBe(false);
    const { manifest } = await w.run({ plan: { ...PLAN, id: 'f10-b3-a36' } });
    expect(manifest.outcome).toBe('passed');
  });

  it('the output folder is inside the repository (evidence never goes into git)', async () => {
    const w = world();
    await expect(w.run({ outDir: path.join(w.repoRoot, 'evidence') })).rejects.toThrow(/inside the repository/);
    expect(w.mutations()).toEqual([]);
  });

  it('the plan is not valid', async () => {
    const w = world();
    await expect(w.run({ plan: { ...PLAN, shots: [] } })).rejects.toThrow(/plan/);
    expect(w.mutations()).toEqual([]);
  });
});

describe('checkBuild (the stamp chain on disk and in the APK, no phone needed)', () => {
  it('passes the stamped build, and reports what it verified', () => {
    const w = world();
    const build = checkBuild({ appRoot: w.appRoot, apkPath: w.apkPath, git: { head: () => SHA, porcelain: () => '' } });
    expect(build).toMatchObject({ head: SHA, sentinel: SENTINEL, hermes: true });
    expect(build.apkSha256).toBe(sha(fs.readFileSync(w.apkPath)));
  });

  it('refuses an APK whose bundle is not Hermes bytecode, or does not carry this tree\'s sentinel', () => {
    const w = world();
    fs.writeFileSync(path.join(w.appRoot, 'src/design/lab/sentinel.ts'), "export const LAB_SENTINEL = 'kokonada-design-lab-sentinel-someoneelse1';\n");
    expect(() => checkBuild({ appRoot: w.appRoot, apkPath: w.apkPath, git: { head: () => SHA, porcelain: () => '' } })).toThrow(/sentinel/);
  });
});

describe('the shipped smoke plan', () => {
  it('is a valid plan with the OPS-100 smoke shots: a fixed shot twice (QA-078) and a still real-time shot under reduced motion', () => {
    const plan = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../capture-plans/smoke.json'), 'utf8'));
    expect(validatePlan(plan)).toEqual([]);
    expect(plan.shots.some((s: { repeat: number; args: { clock: string } }) => s.repeat >= 2 && s.args.clock === 'fixed')).toBe(true);
    expect(plan.shots.some((s: { args: { clock: string }; device: { animatorScale: number }; proof?: { kind: string; seconds: number } }) =>
      s.args.clock === 'realtime' && s.device.animatorScale === 0 && s.proof?.kind === 'zero-frames' && s.proof.seconds === 10)).toBe(true);
  });

  it('has the positive control beside the still shot: the same scene in real time with motion on, which must draw frames', () => {
    const plan = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../capture-plans/smoke.json'), 'utf8'));
    const still = plan.shots.find((s: { proof?: { kind: string } }) => s.proof?.kind === 'zero-frames');
    const control = plan.shots.find((s: { proof?: { kind: string } }) => s.proof?.kind === 'draws-frames');
    expect(control).toBeDefined();
    expect(control.scene).toBe(still.scene);
    expect(control.args.clock).toBe('realtime');
    expect(control.device.animatorScale).toBeGreaterThan(0);
    expect(control.proof.seconds).toBe(still.proof.seconds);
  });

  // RA-48: a shot's direction is rtl or ltr, passed to the lab as the dir extra; a run of a left-to-right shot whose lab
  // laid it out left to right and echoed the dir writes a row that says isRTL false.
  it('validatePlan takes args.dir rtl or ltr only', () => {
    const withDir = (dir: string) => validatePlan({ ...PLAN, shots: [{ ...PLAN.shots[0], args: { ...PLAN.shots[0].args, dir } }] });
    expect(withDir('ltr')).toEqual([]);
    expect(withDir('rtl')).toEqual([]);
    expect(withDir('auto').join()).toMatch(/args\.dir must be rtl or ltr/);
  });

  it('captures a left-to-right shot whose READY is left to right and echoes the dir: the row says isRTL false', async () => {
    const w = world();
    const plan = { ...PLAN, shots: [{ ...PLAN.shots[0], args: { ...PLAN.shots[0].args, dir: 'ltr' } }] };
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { isRTL: extras.dir !== 'ltr', dir: extras.dir ?? null }));
    const { manifest } = await w.run({ plan });
    expect(manifest.outcome).toBe('passed');
    expect(manifest.rows.map((r: { isRTL: boolean }) => r.isRTL)).toEqual([false, false]);
    expect(w.device.commands.filter((c) => c.startsWith('am start')).every((c) => /--es dir ltr/.test(c))).toBe(true);
  });

  it('validatePlan names what is wrong', () => {
    expect(validatePlan({ ...PLAN, readyTimeoutMs: 5 }).join()).toMatch(/readyTimeoutMs/);
    expect(validatePlan({ ...PLAN, shots: [{ ...PLAN.shots[0], args: { clock: 'fixed; reboot' } }] }).join()).toMatch(/args\.clock/);
    expect(validatePlan({ ...PLAN, shots: [PLAN.shots[0], PLAN.shots[0]] }).join()).toMatch(/twice/);
    expect(validatePlan({ ...PLAN, shots: [{ ...PLAN.shots[0], device: { ...PLAN.shots[0].device, night: 'auto' } }] }).join()).toMatch(/night/);
  });
});

// UI-223 (RA-36): a field shot says which surface drew it. The lab's READY carries the field effect's status, and the
// harness refuses, loudly and with the phone restored, a field.* shot that was not drawn by the field shader (a shader
// that did not compile, a builder throw, or a READY that names no status), and a fallback.* shot that is not the fallback
// scene by design. The status is kept in the manifest row.
describe('UI-223: the surface that drew a field shot', () => {
  const shotOf = (id: string, scene: string) => ({
    id, repeat: 1, scene, args: { clock: 'fixed', t: '11000', frames: '3' },
    device: { fontScale: 1, night: 'yes', animatorScale: 1, powerSave: false }, probes: ['stage'],
    expect: scene.startsWith('field.') ? { direction: 'abyss', face: 'dark', hero: 'three', tier: 'full' } : { direction: 'abyss', face: 'dark', hero: null, tier: null },
  });
  const FIELD = { ...PLAN, id: 'field', shots: [shotOf('field-dark-three', 'field.abyss.dark.three.full')] };
  const FALLBACK = { ...PLAN, id: 'fallback', shots: [shotOf('fallback-dark-three', 'fallback.abyss.dark.three')] };
  const saying = (w: ReturnType<typeof world>, status: Record<string, unknown>) => {
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, status));
  };
  const refused = async (w: ReturnType<typeof world>, plan: unknown, why: RegExp) => {
    await expect(w.run({ plan })).rejects.toThrow(why);
    expect(w.device.state()).toEqual(w.before);
    const manifest = JSON.parse(fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8'));
    expect(manifest.outcome).toBe('failed');
    expect(manifest.failure).toMatch(why);
    expect(manifest.rows).toEqual([]);
    expect(fs.readdirSync(w.outDir).filter((f) => f.endsWith('.png'))).toEqual([]);
  };

  it('a field shot drawn by the field shader passes, and its row says ready', async () => {
    const w = world();
    saying(w, { shaderStatus: 'ready', shaderReason: null });
    const { manifest } = await w.run({ plan: FIELD });
    expect(manifest.outcome).toBe('passed');
    expect(manifest.rows.map((r: { shaderStatus: unknown }) => r.shaderStatus)).toEqual(['ready']);
  });

  it.each([
    ['the effect fell back (the shader did not compile)', { shaderStatus: 'fallback', shaderReason: 'the field shader did not compile' }, /field-dark-three: READY says shaderStatus "fallback" \(the field shader did not compile\)/],
    ['the builder threw on the UI thread', { shaderStatus: 'fallback', shaderReason: 'RangeError: over-demand' }, /field-dark-three: READY says shaderStatus "fallback" \(RangeError: over-demand\)/],
    ['READY names no status', {}, /field-dark-three: READY says shaderStatus null/],
    ['READY names the fallback scene', { shaderStatus: 'fallback-scene', shaderReason: 'x' }, /field-dark-three: READY says shaderStatus "fallback-scene"/],
  ])('a field shot whose READY says the field did not draw it is refused: %s', async (_label, status, why) => {
    const w = world();
    saying(w, status);
    await refused(w, FIELD, why);
  });

  it('a fallback shot is the fallback scene by design: it passes saying so, and is refused saying anything else', async () => {
    const ok = world();
    saying(ok, { shaderStatus: 'fallback-scene', shaderReason: 'the lab fallback scene' });
    const { manifest } = await ok.run({ plan: FALLBACK });
    expect(manifest.rows.map((r: { shaderStatus: unknown }) => r.shaderStatus)).toEqual(['fallback-scene']);
    for (const status of [{ shaderStatus: 'ready' }, { shaderStatus: 'fallback' }, {}]) {
      const w = world();
      saying(w, status);
      await refused(w, FALLBACK, /fallback-dark-three: READY says shaderStatus/);
    }
  });

  it('a scene that draws no field (smoke) is held to nothing, and its row says null', async () => {
    const w = world();
    const { manifest } = await w.run();
    expect(manifest.rows.map((r: { shaderStatus: unknown }) => r.shaderStatus)).toEqual([null, null, null]);
  });
});

// ---- B8-5b ------------------------------------------------------------------------------------------------------
// The architect's B8 plan, B8-5b: every row states its scene facts (the shot's expect, F4) and the facts adb read (F5);
// the plan format is strict (UI-215) and can ask for a pixel check (notFlat) and four new proofs (rate for UI-171,
// framestats, result, record); an ERROR after READY refuses the shot (UI-225); READY's stage must be the app window
// (UI-216); and every scene prefix of the plan has a surface rule.

// A shot as a plan file holds it: the harness takes plain JSON, and validatePlan is what types it.
type Shot = Record<string, unknown>;
const FIELD_EXPECT = { direction: 'abyss', face: 'dark', hero: 'three', tier: 'full' };
const fieldShot = (id: string, scene: string, extra: Record<string, unknown> = {}): Shot => ({
  id, repeat: 1, scene, args: { clock: 'fixed', t: '11000', frames: '3' },
  device: { fontScale: 1, night: 'yes', animatorScale: 1, powerSave: false }, probes: ['stage'], expect: FIELD_EXPECT, ...extra,
}) as Shot;
const planOf = (...shots: Shot[]) => ({ ...PLAN, id: 'b8', shots });
const readyAs = (w: ReturnType<typeof world>, override: Record<string, unknown>) => {
  w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, override));
};
const refusedRun = async (w: ReturnType<typeof world>, plan: unknown, why: RegExp) => {
  await expect(w.run({ plan })).rejects.toThrow(why);
  expect(w.device.state()).toEqual(w.before);
  const manifest = JSON.parse(fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8'));
  expect(manifest.outcome).toBe('failed');
  expect(manifest.failure).toMatch(why);
  return manifest;
};

describe('B8-5a/5b: the facts each row states', () => {
  it('a smoke row: no scene and no render facts, the GPU and display from adb, Skia from the lockfile, READY\'s stage and reason', async () => {
    const w = world();
    const { manifest } = await w.run();
    const row = manifest.rows[0];
    expect(validateRow(row)).toEqual([]);
    expect(row.expect).toEqual(NO_SCENE);
    expect([row.direction, row.face, row.renderScale, row.sampling]).toEqual([null, null, null, null]);
    expect(row.gl).toEqual({ renderer: 'Qualcomm, Adreno (TM) 730', gles: 'OpenGL ES 3.2 V@0615.65', reason: null });
    expect(row.display).toEqual({ colorMode: 'ColorMode::SRGB (7)', wideColor: true, refreshMode: 'renderFrameRate 120 Hz, vsyncRate 120 Hz', reason: null });
    expect(row.skiaVersion).toBe('2.6.9');
    expect(row.stage).toEqual({ x: 0, y: 0, width: SCREEN.width, height: SCREEN.height });
    expect(row.shaderReason).toBeNull();
  });

  it.each([
    ['full', TIERS.full.renderScale.$value],
    ['low', TIERS.low.renderScale.$value],
    ['still', TIERS.full.renderScale.$value], // the still is the full tier's law drawn once (designer 2.8)
  ])('a field row at the %s tier: its expect, and the render scale and sampling the tier implies', async (tier, scale) => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    const expectation = { ...FIELD_EXPECT, tier };
    const { manifest } = await w.run({ plan: planOf(fieldShot('f', `field.abyss.dark.three.${tier}`, { expect: expectation })) });
    const row = manifest.rows[0];
    expect(validateRow(row)).toEqual([]);
    expect(row.expect).toEqual(expectation);
    expect([row.direction, row.face]).toEqual(['abyss', 'dark']);
    expect(row.renderScale).toBe(scale);
    expect(row.sampling).toEqual({ filter: 'linear', mipmap: 'none' });
  });

  it('records READY\'s shader reason (UI-226)', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'fallback-scene', shaderReason: 'the lab fallback scene: FieldFallback mounted directly' });
    const shot = fieldShot('fb', 'fallback.abyss.dark.three', { expect: { direction: 'abyss', face: 'dark', hero: null, tier: null } });
    const { manifest } = await w.run({ plan: planOf(shot) });
    expect(manifest.rows[0].shaderReason).toBe('the lab fallback scene: FieldFallback mounted directly');
  });

  it('a GPU the device does not name is null with its reason in the row, never a guess, and the run still passes', async () => {
    const w = world();
    w.device.surfaceFlinger = 'RenderEngine: skiavk';
    const { manifest } = await w.run();
    expect(manifest.rows[0].gl).toMatchObject({ renderer: null, gles: null, reason: expect.stringMatching(/no GLES line/) });
    expect(validateRow(manifest.rows[0])).toEqual([]);
  });

  it('carries no tap coordinate and no emotion value: a row has exactly the schema\'s fields, whatever READY adds', async () => {
    const w = world();
    readyAs(w, { taps: [[0.1, 0.2]], emotion: 'joy' });
    const { manifest } = await w.run();
    expect(JSON.stringify(manifest.rows)).not.toMatch(/taps|emotion|joy/);
  });

  it.each([
    ['a lockfile without Skia', (w: ReturnType<typeof world>) => fs.writeFileSync(path.join(w.appRoot, 'package-lock.json'), '{"lockfileVersion":3,"packages":{}}'), /Skia.*@shopify\/react-native-skia is not in the lockfile/],
    ['no lockfile', (w: ReturnType<typeof world>) => fs.rmSync(path.join(w.appRoot, 'package-lock.json')), /package-lock\.json/],
    ['no token file', (w: ReturnType<typeof world>) => fs.rmSync(path.join(w.repoRoot, 'design-tokens/base.tokens.json')), /base\.tokens\.json/],
    ['tokens without the tier render scales', (w: ReturnType<typeof world>) => fs.writeFileSync(path.join(w.repoRoot, 'design-tokens/base.tokens.json'), '{"field":{"tiers":{}}}'), /renderScale/],
  ])('refuses before touching the phone: %s', async (_label, setup, why) => {
    const w = world();
    setup(w);
    await expect(w.run()).rejects.toThrow(why);
    await expect(w.run()).rejects.toBeInstanceOf(Refused);
    expect(w.mutations()).toEqual([]);
  });
});

describe('UI-216: READY\'s stage is the app window', () => {
  it.each([
    ['offset below the top of the window', { x: 0, y: 4, width: SCREEN.width, height: SCREEN.height - 4 }],
    ['shorter than the window', { x: 0, y: 0, width: SCREEN.width, height: SCREEN.height - 6 }],
    ['narrower than the window', { x: 0, y: 0, width: SCREEN.width - 2, height: SCREEN.height }],
    ['shifted sideways', { x: 2, y: 0, width: SCREEN.width, height: SCREEN.height }],
  ])('a stage %s is refused, and no row is written', async (_label, px) => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null, probes: { stage: { dp: px, px } } });
    const manifest = await refusedRun(w, planOf(fieldShot('f', 'field.abyss.dark.three.full')), /f: READY's stage .* is not the app window .*UI-216/);
    expect(manifest.rows).toEqual([]);
  });

  it('a READY without a stage rect is refused', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null, probes: { mark: { dp: { x: 10, y: 30, width: 20, height: 20 }, px: { x: 10, y: 30, width: 20, height: 20 } } } });
    await refusedRun(w, planOf(fieldShot('f', 'field.abyss.dark.three.full', { probes: ['mark'] })), /f: READY has no stage rect/);
  });

  it('a stage within a pixel of the window (layout rounding) passes', async () => {
    const w = world();
    const px = { x: 0.4, y: -0.4, width: SCREEN.width + 0.9, height: SCREEN.height - 0.9 };
    readyAs(w, { shaderStatus: 'ready', shaderReason: null, probes: { stage: { dp: px, px } } });
    const { manifest } = await w.run({ plan: planOf(fieldShot('f', 'field.abyss.dark.three.full')) });
    expect(manifest.rows[0].stage).toEqual(px);
  });
});

describe('UI-225: an ERROR the lab sends after READY refuses the shot', () => {
  const lateError = (w: ReturnType<typeof world>, when: 'grab' | 'proof') => {
    let run = '';
    w.device.scenario = (extras, d) => { run = extras.run; d.emit(readyLine(extras.run, extras, d, { shaderStatus: 'ready', shaderReason: null })); };
    const late = () => w.device.emit(`I ReactNativeJS: KOKONADA_LAB ERROR ${JSON.stringify({ run, errors: ['the surface changed after READY: READY said ready, now fallback (RangeError: over-demand)'] })}`);
    if (when === 'grab') {
      const execOut = w.device.execOut.bind(w.device);
      let grabs = 0;
      w.device.execOut = async (args: string[]) => { grabs += 1; if (grabs === 1) late(); return execOut(args); };
    }
    return late;
  };

  it('an ERROR while the screen is read', async () => {
    const w = world();
    lateError(w, 'grab');
    const manifest = await refusedRun(w, planOf(fieldShot('f', 'field.abyss.dark.three.full')), /f: the lab sent an ERROR for run .*the surface changed after READY/);
    expect(manifest.rows).toEqual([]);
    expect(fs.readdirSync(w.outDir).filter((f) => f.endsWith('.png'))).toEqual([]);
  });

  it('an ERROR during a proof, after the shot was grabbed', async () => {
    const w = world();
    const late = lateError(w, 'proof');
    const shot = fieldShot('f', 'field.abyss.dark.three.full', { args: { clock: 'realtime', frames: '3' }, proof: { kind: 'draws-frames', seconds: 10 } });
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      const out = await shell(args);
      if (args.join(' ').endsWith('gfxinfo com.kokonadahealth.lab reset')) { w.device.gfxFrames = 600; late(); }
      return out;
    };
    await refusedRun(w, planOf(shot), /f: the lab sent an ERROR for run .*the surface changed after READY/);
  });

  it('a lab line it cannot read after READY (it could be an ERROR)', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { shaderStatus: 'ready', shaderReason: null }));
    const execOut = w.device.execOut.bind(w.device);
    w.device.execOut = async (args: string[]) => { w.device.emit('KOKONADA_LAB ERROR {"run":"'); return execOut(args); };
    await refusedRun(w, planOf(fieldShot('f', 'field.abyss.dark.three.full')), /f: cannot read a lab line/);
  });

  // logcat delivers a line some time after the lab logs it: an ERROR logged during the grabs can arrive after them. The
  // harness logs its own marker into the same buffer after the grabs, and judges the run's lines only once the marker is
  // back, so every line logged before it has been read.
  it('an ERROR logged during the grabs that logcat delivers after them', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { shaderStatus: 'ready', shaderReason: null }));
    const execOut = w.device.execOut.bind(w.device);
    let grabs = 0;
    w.device.execOut = async (args: string[]) => {
      grabs += 1;
      if (grabs === 2) {
        const launched = w.device.commands.filter((c) => c.startsWith('am start')).pop() ?? '';
        const id = /--es run (\S+)/.exec(launched)?.[1];
        w.device.logLater(`I ReactNativeJS: KOKONADA_LAB ERROR ${JSON.stringify({ run: id, errors: ['the surface changed after READY: READY said ready, now fallback'] })}`);
      }
      return execOut(args);
    };
    await refusedRun(w, planOf(fieldShot('f', 'field.abyss.dark.three.full')), /f: the lab sent an ERROR for run .*the surface changed after READY/);
    expect(w.device.commands.some((c) => /^log -t ReactNativeJS KOKONADA_HARNESS MARK f-1-/.test(c))).toBe(true);
  });

  it('a marker that never comes back: the lines after READY cannot be proved read, so the shot is refused', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    w.device.marksLost = true;
    await refusedRun(w, planOf(fieldShot('f', 'field.abyss.dark.three.full')), /f: the harness's logcat marker did not come back within 200 ms/);
  });

  it('another run\'s ERROR is not this shot\'s', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { shaderStatus: 'ready', shaderReason: null }));
    const execOut = w.device.execOut.bind(w.device);
    w.device.execOut = async (args: string[]) => { w.device.emit(`KOKONADA_LAB ERROR ${JSON.stringify({ run: 'old-run', errors: ['x'] })}`); return execOut(args); };
    const { manifest } = await w.run({ plan: planOf(fieldShot('f', 'field.abyss.dark.three.full')) });
    expect(manifest.outcome).toBe('passed');
  });
});

describe('the surface rules of the B8 scene prefixes (UI-223)', () => {
  // F10 G8: a hero scene draws the field under the plate (FieldView), so it is held to the field shader as the others are.
  it.each([
    'witness.abyss.dark', 'grain.abyss.light.low', 'cost.abyss.dark.three.full.storm', 'storm.abyss.dark.burst', 'field.abyss.dark.three.policy',
    'hero.abyss.dark.three.latin',
  ])('%s must be drawn by the field shader: ready passes, a fallback is refused', async (scene) => {
    const ok = world();
    readyAs(ok, { shaderStatus: 'ready', shaderReason: null });
    const shot = fieldShot('s', scene, { expect: NO_SCENE });
    // A witness READY must also show its layout (the witness row check, below), which this READY does not carry.
    if (scene.startsWith('witness.')) expect(surfaceProblem(scene, { shaderStatus: 'ready' })).toBeNull();
    else expect((await ok.run({ plan: planOf(shot) })).manifest.outcome).toBe('passed');
    const bad = world();
    readyAs(bad, { shaderStatus: 'fallback', shaderReason: 'the field shader did not compile' });
    await refusedRun(bad, planOf(shot), /s: READY says shaderStatus "fallback" \(the field shader did not compile\)/);
  });

  it('a scene with no surface rule is refused: the harness cannot tell what must have drawn it', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    await refusedRun(w, planOf(fieldShot('n', 'near.abyss.dark.ne', { expect: NO_SCENE })), /n: scene near\.abyss\.dark\.ne has no surface rule/);
  });

  it('a prefix is a whole segment: smoke is held to nothing, smokey and witnessx have no rule', () => {
    expect(surfaceRule('smoke')).toMatchObject({ status: undefined });
    expect(surfaceRule('smokey')).toBeNull();
    expect(surfaceRule('witnessx.abyss.dark')).toBeNull();
    expect(surfaceRule('field.abyss.dark.three.policy')).toMatchObject({ status: 'ready' });
  });

  it('F10 G8: a fonts scene draws no field and is held to nothing, as smoke is; a hero scene is held to the field shader', () => {
    expect(surfaceRule('fonts.abyss.dark')).toMatchObject({ prefix: 'fonts.', status: undefined });
    expect(surfaceProblem('fonts.abyss.light', { shaderStatus: null })).toBeNull();
    expect(surfaceRule('fontsx.abyss.dark')).toBeNull();
    expect(surfaceRule('hero.abyss.light.empty.hebrew')).toMatchObject({ prefix: 'hero.', status: 'ready' });
    expect(surfaceRule('heroes.abyss.dark')).toBeNull();
  });

  it('G8: an F10 component scene draws no field and is held to nothing, but its READY tier is held to the shot\'s expect', () => {
    expect(surfaceRule('f10.abyss.dark.c02.latin')).toMatchObject({ prefix: 'f10.', status: undefined });
    expect(surfaceProblem('f10.abyss.light.h05.hebrew', { shaderStatus: null })).toBeNull();
    expect(surfaceRule('f100.abyss.dark')).toBeNull();
    expect(tierProblem('f10.abyss.dark.c02.latin', { tier: 'low' }, 'low')).toBeNull();
    expect(tierProblem('f10.abyss.dark.c02.latin', { tier: 'full' }, 'still')).toMatch(/READY says tier "full" but the shot's expect.tier is "still"/);
  });
});

describe('the new proofs', () => {
  const moving = (proof: Record<string, unknown>, extra: Record<string, unknown> = {}) => fieldShot('m', 'field.abyss.dark.three.low', {
    args: { clock: 'realtime', frames: '3' }, expect: { ...FIELD_EXPECT, tier: 'low' }, proof, ...extra,
  });
  const drawing = (w: ReturnType<typeof world>, frames: number) => {
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      const out = await shell(args);
      if (args.join(' ').endsWith('gfxinfo com.kokonadahealth.lab reset')) w.device.gfxFrames = frames;
      return out;
    };
  };

  describe('rate (UI-171): frames per second inside a band', () => {
    const RATE = { kind: 'rate', seconds: 10, band: { min: 55, max: 62 } };

    it('passes inside the band, and records the rate', async () => {
      const w = world();
      drawing(w, 600);
      const { manifest } = await w.run({ plan: planOf(moving(RATE)) });
      expect(manifest.proofs).toEqual([{ shot: 'm', kind: 'rate', seconds: 10, frames: 600, fps: 60, band: { min: 55, max: 62 }, passed: true, display: { refreshHz: 120, mode: 'renderFrameRate 120 Hz, vsyncRate 120 Hz', key: 'renderFrameRate', reason: null } }]);
    });

    it.each([
      ['above the band (the cap did not hold)', 1200, /m: 120 frames\/s in 10 s is outside the band 55 to 62/],
      ['below the band', 300, /m: 30 frames\/s in 10 s is outside the band 55 to 62/],
      ['no frame at all', 0, /m: 0 frames\/s/],
    ])('refuses a rate %s', async (_label, frames, why) => {
      const w = world();
      drawing(w, frames);
      await refusedRun(w, planOf(moving(RATE)), why);
    });

    it('the band\'s edges are inside it', async () => {
      for (const frames of [550, 620]) {
        const w = world();
        drawing(w, frames);
        expect((await w.run({ plan: planOf(moving(RATE)) })).manifest.proofs[0].passed).toBe(true);
      }
    });
  });

  describe('framestats: the jank summary, informational', () => {
    it('records the frames and the jank, and asserts nothing', async () => {
      const w = world();
      drawing(w, 1200);
      const { manifest } = await w.run({ plan: planOf(moving({ kind: 'framestats', seconds: 10 })) });
      expect(manifest.outcome).toBe('passed');
      expect(manifest.proofs).toEqual([{ shot: 'm', kind: 'framestats', seconds: 10, frames: 1200, janky: 0, jankPercent: 0, reason: null, passed: null }]);
    });

    it('output it cannot read is null with a reason, and the run still passes', async () => {
      const w = world();
      readyAs(w, { shaderStatus: 'ready', shaderReason: null });
      const shell = w.device.shell.bind(w.device);
      w.device.shell = async (args: string[]) => (args.join(' ') === 'dumpsys gfxinfo com.kokonadahealth.lab' ? 'No process found' : shell(args));
      const { manifest } = await w.run({ plan: planOf(moving({ kind: 'framestats', seconds: 10 })) });
      expect(manifest.proofs[0]).toMatchObject({ frames: null, janky: null, jankPercent: null, reason: expect.stringMatching(/Total frames rendered/), passed: null });
    });
  });

  describe('result: the bench\'s RESULT line', () => {
    const STATS = { p50: 400, p95: 900, max: 2000 };
    const result = (run: string, scene: string, extra: Record<string, unknown> = {}) => ({
      run, seq: 0, kind: 'cost', scene, frames: 1200, displayHz: 120, stepUs: STATS, renderUs: STATS, gpuProxyUs: STATS, clock: 'performance.now', ...extra,
    });
    const COST = 'cost.abyss.dark.three.full';
    const costShot = () => fieldShot('c', COST, { proof: { kind: 'result', seconds: 1 } });
    const benching = (w: ReturnType<typeof world>, extra: Record<string, unknown> = {}, before = false) => {
      w.device.scenario = (extras, d) => {
        const res = `I ReactNativeJS: KOKONADA_LAB RESULT ${JSON.stringify(result(extras.run, extras.scene, extra))}`;
        if (before) d.emit(res);
        d.emit(readyLine(extras.run, extras, d, { shaderStatus: 'ready', shaderReason: null }));
        if (!before) setTimeout(() => d.emit(res), 5);
      };
    };

    it('records a valid RESULT after READY', async () => {
      const w = world();
      benching(w);
      const { manifest } = await w.run({ plan: planOf(costShot()) });
      expect(manifest.results).toEqual([{ shot: 'c', repeat: 1, result: expect.objectContaining({ kind: 'cost', scene: COST, frames: 1200 }) }]);
      expect(manifest.proofs).toEqual([{ shot: 'c', kind: 'result', seconds: 1, passed: true }]);
    });

    it('records a RESULT that came before READY', async () => {
      const w = world();
      benching(w, {}, true);
      const { manifest } = await w.run({ plan: planOf(costShot()) });
      expect(manifest.results).toHaveLength(1);
    });

    it.each([
      ['a key the contract does not name', { taps: [[0.1, 0.2]] }, /c: the RESULT is not valid: taps is not a RESULT field/],
      ['a Date clock', { clock: 'Date.now' }, /c: the RESULT is not valid: clock must be "performance\.now"/],
    ])('refuses a RESULT with %s, and keeps none', async (_label, extra, why) => {
      const w = world();
      benching(w, extra);
      const manifest = await refusedRun(w, planOf(costShot()), why);
      expect(manifest.results).toEqual([]);
    });

    it('refuses a shot whose RESULT never comes', async () => {
      const w = world();
      readyAs(w, { shaderStatus: 'ready', shaderReason: null });
      await refusedRun(w, planOf(costShot()), /c: no RESULT for run .* within 1000 ms/);
    });
  });

  // The S22+ dry run: this build's screenrecord (v1.4) has no --output-format, so it writes only an mp4, and an mp4 is
  // written to a seekable file, never to stdout. So the harness records to the phone's /data/local/tmp, pulls the file,
  // and removes it; the storm report decodes the frames (a PNG directory, or the mp4 through an ffmpeg path it is given).
  describe('record: the phone\'s mp4 (F6)', () => {
    const RECORD = { kind: 'record', seconds: 5, size: { width: 360, height: 780 } };

    it('records an mp4 at the plan\'s reduced size on the phone, pulls it beside the PNGs, hashes it and removes it from the phone', async () => {
      const w = world();
      readyAs(w, { shaderStatus: 'ready', shaderReason: null });
      const { manifest } = await w.run({ plan: planOf(moving(RECORD)) });
      expect(w.device.recorded).toHaveLength(1);
      const [args] = w.device.recorded;
      expect(args.slice(0, 5)).toEqual(['screenrecord', '--size', '360x780', '--time-limit', '5']);
      expect(args[5]).toMatch(/^\/data\/local\/tmp\/kokonada-lab-m-1-[a-z0-9]+\.mp4$/);
      expect(args).not.toContain('--output-format=frames');
      const bytes = fs.readFileSync(path.join(w.outDir, 'm.mp4'));
      expect(bytes.equals(w.device.recording)).toBe(true);
      expect(manifest.records).toEqual([{ shot: 'm', file: 'm.mp4', format: 'mp4', bytes: w.device.recording.length, sha256: sha(bytes), seconds: 5, size: { width: 360, height: 780 }, leftover: null }]);
      expect(manifest.proofs).toEqual([{ shot: 'm', kind: 'record', seconds: 5, passed: true }]);
      expect(w.device.files.size).toBe(0);
      expect(w.device.commands).toContain(`rm -f ${args[5]}`);
    });

    it.each([
      ['an empty recording', Buffer.alloc(0), /m: screenrecord wrote no video/],
      ['a file that is not an mp4', Buffer.from('not a video at all, just text'), /m: the recording is not an mp4/],
    ])('refuses %s, and still removes the phone\'s file', async (_label, recording, why) => {
      const w = world();
      readyAs(w, { shaderStatus: 'ready', shaderReason: null });
      w.device.recording = recording;
      await refusedRun(w, planOf(moving(RECORD)), why);
      expect(w.device.files.size).toBe(0);
    });

    it('refuses a recording the phone never wrote: there is nothing to pull', async () => {
      const w = world();
      readyAs(w, { shaderStatus: 'ready', shaderReason: null });
      const shell = w.device.shell.bind(w.device);
      w.device.shell = async (args: string[]) => (args[0] === 'screenrecord' ? '' : shell(args));
      await refusedRun(w, planOf(moving(RECORD)), /m: .*does not exist/);
    });
  });
});

describe('notFlat (UI-215): a plan can assert the ground is not flat', () => {
  const NOT_FLAT = { notFlat: { probe: 'mark', minRange: 8 } };
  const smokeShot = { ...PLAN.shots[0], repeat: 1, checks: NOT_FLAT } as Shot;

  it('the gradient under the probe is not flat: it passes, and the check is recorded', async () => {
    const w = world();
    const { manifest } = await w.run({ plan: { ...PLAN, shots: [smokeShot] } });
    expect(manifest.checks).toEqual([{ shot: 'smoke-fixed', repeat: 1, kind: 'notFlat', probe: 'mark', minRange: 8, range: expect.any(Number), passed: true }]);
    expect(manifest.checks[0].range).toBeGreaterThanOrEqual(8);
  });

  it('a flat ground under the probe is refused, though the rest of the app region varies', async () => {
    const w = world();
    // flat inside the mark probe (10..30 x 30..50), a gradient elsewhere
    w.device.frames = [screen(1, (x, y) => (x >= 10 && x < 30 && y >= 30 && y < 50 ? [20, 20, 20, 255] : [x * 5, y * 3, 77, 255]))];
    const manifest = await refusedRun(w, { ...PLAN, shots: [smokeShot] }, /smoke-fixed\.1: the probe mark is flat ground: range 0, under the plan's 8 \(UI-215\)/);
    expect(manifest.rows).toEqual([]);
  });

  it('a range one under the minimum is refused, the minimum itself passes', async () => {
    for (const [spread, ok] of [[7, false], [8, true]] as const) {
      const w = world();
      w.device.frames = [screen(1, (x, y) => (x >= 10 && x < 30 && y >= 30 && y < 50 ? [20 + (x === 10 ? spread : 0), 20, 20, 255] : [x * 5, y * 3, 77, 255]))];
      if (ok) expect((await w.run({ plan: { ...PLAN, shots: [smokeShot] } })).manifest.checks[0]).toMatchObject({ range: 8, passed: true });
      else await refusedRun(w, { ...PLAN, shots: [smokeShot] }, /range 7, under the plan's 8/);
    }
  });

  it('a probe with no pixel in the app region cannot be judged, and is refused', async () => {
    const w = world();
    readyAs(w, { probes: { stage: { dp: { x: 0, y: 0, width: 40, height: 80 }, px: { x: 0, y: 0, width: 40, height: 80 } }, mark: { dp: { x: 0, y: 0, width: 40, height: 4 }, px: { x: 0, y: 0, width: 40, height: 4 } } } });
    await refusedRun(w, { ...PLAN, shots: [smokeShot] }, /smoke-fixed\.1: the probe mark has no pixel in the app region/);
  });
});

describe('validatePlan is strict (UI-215)', () => {
  const shot = PLAN.shots[0];
  const errs = (plan: unknown) => validatePlan(plan).join('\n');

  it.each([
    ['the plan', { ...PLAN, pixelCheck: true }, /pixelCheck is not a plan key/],
    ['the app', { ...PLAN, app: { ...PLAN.app, flavour: 'x' } }, /app\.flavour is not a plan key/],
    ['the session', { ...PLAN, session: { stayOn: true, brightness: 1 } }, /session\.brightness is not a plan key/],
    ['a shot', { ...PLAN, shots: [{ ...shot, notFlat: true }] }, /shots\[0\]\.notFlat is not a plan key/],
    ['a device', { ...PLAN, shots: [{ ...shot, device: { ...shot.device, brightness: 0.5 } }] }, /shots\[0\]\.device\.brightness is not a plan key/],
    ['an expect', { ...PLAN, shots: [{ ...shot, expect: { ...NO_SCENE, taps: 'x' } }] }, /shots\[0\]\.expect\.taps is not a plan key/],
    ['a proof', { ...PLAN, shots: [{ ...shot, proof: { kind: 'zero-frames', seconds: 10, band: { min: 1, max: 2 } } }] }, /shots\[0\]\.proof\.band is not a plan key/],
    ['the checks', { ...PLAN, shots: [{ ...shot, checks: { notFlat: { probe: 'mark', minRange: 8 }, contrast: 4.5 } }] }, /shots\[0\]\.checks\.contrast is not a plan key/],
    ['a notFlat check', { ...PLAN, shots: [{ ...shot, checks: { notFlat: { probe: 'mark', minRange: 8, region: 'x' } } }] }, /shots\[0\]\.checks\.notFlat\.region is not a plan key/],
    ['a rate band', { ...PLAN, shots: [{ ...shot, proof: { kind: 'rate', seconds: 10, band: { min: 1, max: 2, target: 1 } } }] }, /shots\[0\]\.proof\.band\.target is not a plan key/],
    ['a record size', { ...PLAN, shots: [{ ...shot, proof: { kind: 'record', seconds: 5, size: { width: 360, height: 780, bitRate: 1 } } }] }, /shots\[0\]\.proof\.size\.bitRate is not a plan key/],
  ])('refuses a key it does not read in %s', (_label, plan, why) => {
    expect(errs(plan)).toMatch(why);
  });

  it.each([
    ['a shot without expect', { ...PLAN, shots: [(() => { const s: Record<string, unknown> = { ...shot }; delete s.expect; return s; })()] }, /shots\[0\]\.expect must be/],
    ['an expect without its tier', { ...PLAN, shots: [{ ...shot, expect: { direction: null, face: null, hero: null } }] }, /shots\[0\]\.expect\.tier must be/],
    ['an expect tier that is not a tier', { ...PLAN, shots: [{ ...shot, expect: { ...NO_SCENE, tier: 'medium' } }] }, /shots\[0\]\.expect\.tier must be/],
    ['an expect face that is not a face', { ...PLAN, shots: [{ ...shot, expect: { ...NO_SCENE, face: 'dusk' } }] }, /shots\[0\]\.expect\.face must be/],
    ['an expect hero that is not a token', { ...PLAN, shots: [{ ...shot, expect: { ...NO_SCENE, hero: 'one joy' } }] }, /shots\[0\]\.expect\.hero must be/],
    ['an expect direction that is not a token', { ...PLAN, shots: [{ ...shot, expect: { ...NO_SCENE, direction: 3 } }] }, /shots\[0\]\.expect\.direction must be/],
    ['a notFlat on a probe the shot does not declare', { ...PLAN, shots: [{ ...shot, checks: { notFlat: { probe: 'plate', minRange: 8 } } }] }, /notFlat\.probe must be one of the shot's probes/],
    ['a notFlat minimum out of range', { ...PLAN, shots: [{ ...shot, checks: { notFlat: { probe: 'mark', minRange: 0 } } }] }, /notFlat\.minRange must be an integer from 1 to 255/],
    ['a rate band upside down', { ...PLAN, shots: [{ ...shot, proof: { kind: 'rate', seconds: 10, band: { min: 70, max: 50 } } }] }, /proof\.band must be { min, max } with 0 <= min <= max <= 1000/],
    ['a rate without its band', { ...PLAN, shots: [{ ...shot, proof: { kind: 'rate', seconds: 10 } }] }, /proof\.band must be/],
    ['a record over screenrecord\'s 180 s', { ...PLAN, shots: [{ ...shot, proof: { kind: 'record', seconds: 181, size: { width: 360, height: 780 } } }] }, /proof\.seconds must be an integer from 1 to 180/],
    ['a record without its size', { ...PLAN, shots: [{ ...shot, proof: { kind: 'record', seconds: 5 } }] }, /proof\.size must be/],
    ['a record size that is odd', { ...PLAN, shots: [{ ...shot, proof: { kind: 'record', seconds: 5, size: { width: 361, height: 780 } } }] }, /proof\.size must be/],
    ['a proof kind it does not know', { ...PLAN, shots: [{ ...shot, proof: { kind: 'contrast', seconds: 5 } }] }, /proof\.kind must be one of zero-frames, draws-frames, rate, framestats, result, record/],
  ])('refuses %s', (_label, plan, why) => {
    expect(errs(plan)).toMatch(why);
  });

  it('takes each new proof and the notFlat check in their documented shape', () => {
    for (const proof of [
      { kind: 'rate', seconds: 10, band: { min: 55, max: 62 } }, { kind: 'framestats', seconds: 10 }, { kind: 'result', seconds: 30 },
      { kind: 'record', seconds: 5, size: { width: 360, height: 780 } },
    ]) expect(validatePlan({ ...PLAN, shots: [{ ...shot, repeat: 1, proof }] })).toEqual([]); // a recorded shot launches once (RA-46)
    expect(validatePlan({ ...PLAN, shots: [{ ...shot, checks: { notFlat: { probe: 'mark', minRange: 8 } } }] })).toEqual([]);
  });
});

describe('renderFacts: the render scale and sampling an expect tier implies', () => {
  it('reads the tiers from the tokens, the still at the full tier\'s scale, and nothing for a scene with no tier', () => {
    expect(renderFacts('full', TIERS)).toEqual({ renderScale: TIERS.full.renderScale.$value, sampling: { filter: 'linear', mipmap: 'none' } });
    expect(renderFacts('low', TIERS)).toEqual({ renderScale: TIERS.low.renderScale.$value, sampling: { filter: 'linear', mipmap: 'none' } });
    expect(renderFacts('still', TIERS)).toEqual({ renderScale: TIERS.full.renderScale.$value, sampling: { filter: 'linear', mipmap: 'none' } });
    expect(renderFacts(null, TIERS)).toEqual({ renderScale: null, sampling: null });
  });
});

// The session's emulator dry run of v1-field (the B8 plan's "done" for B8-5b) runs this same path on a real phone. Here
// the shipped plan runs end to end on the stateful fake: every shot launched, waited for, grabbed twice, judged after its
// marker, its row valid with its catalogue facts, both proofs held, and the phone restored.
describe('the shipped v1-field plan, end to end on the fake phone', () => {
  it('passes every shot with a valid row, and restores the phone', async () => {
    const plan = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../capture-plans/v1-field.json'), 'utf8'));
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, {
      shaderStatus: extras.scene.startsWith('fallback.') ? 'fallback-scene' : 'ready', shaderReason: null,
    }));
    const shell = w.device.shell.bind(w.device);
    let moving = false;
    w.device.shell = async (args: string[]) => {
      const line = args.join(' ');
      if (line.startsWith('am start')) moving = line.includes('--es run dark-three-full-moving-control-');
      const out = await shell(args);
      if (line.endsWith('gfxinfo com.kokonadahealth.lab reset') && moving) w.device.gfxFrames = 1200;
      return out;
    };
    const { manifest } = await w.run({ plan: { ...plan, readyTimeoutMs: 200, settleMs: 0 } });
    expect(manifest.outcome).toBe('passed');
    const launches = plan.shots.reduce((n: number, s: { repeat: number }) => n + s.repeat, 0);
    expect(manifest.rows).toHaveLength(launches);
    for (const row of manifest.rows) {
      expect(validateRow(row)).toEqual([]);
      const shot = plan.shots.find((s: { id: string }) => s.id === row.shot);
      expect(row.expect).toEqual(shot.expect);
    }
    expect(manifest.proofs.map((p: { kind: string; passed: boolean }) => [p.kind, p.passed])).toEqual([['draws-frames', true], ['zero-frames', true]]);
    expect(manifest.determinism.every((d: { equal: boolean }) => d.equal)).toBe(true);
    expect(w.device.state()).toEqual(w.before);
  });
});

// B8-6: a policy scene's tier comes from the device's motion policy, and READY says the tier it observed; a shot's
// expect.tier is the tier its device state implies. A READY whose tier differs means the policy did not give that tier:
// the shot is refused. A scene whose id names its tier is held the same way when READY names a tier; a READY with no
// tier (a scene that draws no policy field) is held only on a policy scene.
describe('B8-6: READY\'s observed tier against the shot\'s expect.tier', () => {
  const policyShot = (tier: string, device: Record<string, unknown>) => fieldShot('p', 'field.abyss.dark.three.policy', {
    expect: { ...FIELD_EXPECT, tier }, device: { fontScale: 1, night: 'yes', animatorScale: 1, powerSave: false, ...device },
  });

  it('a policy shot whose READY tier is the one its device state implies passes, and its row records the tier', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null, tier: 'still' });
    const { manifest } = await w.run({ plan: planOf(policyShot('still', { animatorScale: 0 })) });
    expect(manifest.outcome).toBe('passed');
    expect(manifest.rows[0].motion).toMatchObject({ tier: 'still', reduceMotionObserved: true });
    expect(manifest.rows[0].expect.tier).toBe('still');
  });

  it.each([
    ['another tier', 'low', /p: READY says tier "low" but the shot's expect\.tier is "still" \(the motion policy did not give the tier the device state implies\)/],
    ['no tier at all', undefined, /p: READY says tier null but the shot's expect\.tier is "still"/],
  ])('a policy shot whose READY names %s is refused, and no row is written', async (_label, tier, why) => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null, ...(tier === undefined ? {} : { tier }) });
    const manifest = await refusedRun(w, planOf(policyShot('still', { animatorScale: 0 })), why);
    expect(manifest.rows).toEqual([]);
  });

  it('an id-tier field shot whose READY tier equals its expect passes; one READY contradicts is refused', async () => {
    const ok = world();
    readyAs(ok, { shaderStatus: 'ready', shaderReason: null, tier: 'full' });
    expect((await ok.run({ plan: planOf(fieldShot('f', 'field.abyss.dark.three.full')) })).manifest.outcome).toBe('passed');
    const bad = world();
    readyAs(bad, { shaderStatus: 'ready', shaderReason: null, tier: 'low' });
    await refusedRun(bad, planOf(fieldShot('f', 'field.abyss.dark.three.full')), /f: READY says tier "low" but the shot's expect\.tier is "full"/);
  });

  it('a READY with no tier is held only on a policy scene', () => {
    expect(tierProblem('field.abyss.dark.three.full', {}, 'full')).toBeNull();
    expect(tierProblem('smoke', {}, null)).toBeNull();
    expect(tierProblem('smoke', { tier: null }, null)).toBeNull();
    expect(tierProblem('field.abyss.dark.three.policy', {}, 'full')).toMatch(/READY says tier null/);
    expect(tierProblem('field.abyss.dark.three.policy', { tier: 'full' }, 'full')).toBeNull();
    expect(tierProblem('smoke', { tier: 'full' }, null)).toMatch(/READY says tier "full" but the shot's expect\.tier is null/);
  });

  it('a storm scene says its case\'s tier (UI-241): held to the plan\'s expect.tier like any scene that names one', () => {
    expect(tierProblem('storm.abyss.dark.first-still', { tier: 'still' }, 'still')).toBeNull();
    expect(tierProblem('storm.abyss.dark.first-full', { tier: 'full' }, 'full')).toBeNull();
    // A storm plan still saying expect.tier null is refused once READY names the tier.
    expect(tierProblem('storm.abyss.dark.first-still', { tier: 'still' }, null)).toMatch(/READY says tier "still" but the shot's expect\.tier is null/);
    expect(tierProblem('storm.abyss.dark.first-full', { tier: 'still' }, 'full')).toMatch(/READY says tier "still" but the shot's expect\.tier is "full"/);
  });

  it('reduced motion reaches React Native through transition_animation_scale: animatorScale 0 sets it, and battery saver through low_power', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null, tier: 'still', powerSave: true });
    await w.run({ plan: planOf(policyShot('still', { animatorScale: 0, powerSave: true })) });
    expect(w.device.commands).toContain('settings put global transition_animation_scale 0');
    expect(w.device.commands).toContain('settings put global low_power 1');
  });
});

// The S22+ dry run: a shot that is allowed to move (a real-time clock with motion on, at a tier that is not still)
// differs between its two grabs by design, so it can never pass the settle check; and when a still shot fails it, the
// harness kept nothing to look at. Rule: the settle check is skipped only for a shot that is allowed to move, and every
// still shot keeps it: a fixed or stepped clock, reduced motion (animatorScale 0), or an expect.tier of still.
describe('the settle check: still shots keep it, moving shots are listed instead', () => {
  const moving = (extra: Record<string, unknown> = {}) => fieldShot('mv', 'field.abyss.dark.three.full', {
    args: { clock: 'realtime', frames: '3' }, ...extra,
  });
  // every grab differs inside x 10..14, y 20..22 (a 5 × 3 patch of the app region)
  const flicker = (w: ReturnType<typeof world>) => {
    let n = 0;
    w.device.frames = [() => { n += 1; const k = n; return rawFrame((x, y) => (x >= 10 && x < 15 && y >= 20 && y < 23 ? [k % 256, 0, 0, 255] : [x * 5, y * 3, 77, 255])); }];
  };

  it('a shot allowed to move passes though its grabs differ, and the manifest lists it as moving', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    flicker(w);
    const { manifest } = await w.run({ plan: planOf(moving()) });
    expect(manifest.outcome).toBe('passed');
    expect(manifest.moving).toEqual([{ shot: 'mv', repeat: 1, reason: 'a real-time clock with motion on at the full tier: not settle-checked' }]);
    expect(manifest.settleFailures).toEqual([]);
  });

  it.each([
    ['a fixed clock', { args: { clock: 'fixed', t: '11000', frames: '3' } }],
    ['reduced motion (animatorScale 0)', { device: { fontScale: 1, night: 'yes', animatorScale: 0, powerSave: false } }],
    ['a still tier', { scene: 'field.abyss.dark.three.still', expect: { ...FIELD_EXPECT, tier: 'still' } }],
  ])('a still shot on %s whose grabs differ is refused, and keeps both grabs and where they differ', async (_label, extra) => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    flicker(w);
    const manifest = await refusedRun(w, planOf(moving(extra)), /mv: the frame did not settle: two grabs 0 ms apart differ in 15 pixels inside x 10, y 20, 5 × 3/);
    expect(manifest.rows).toEqual([]);
    expect(manifest.moving).toEqual([]);
    expect(manifest.settleFailures).toEqual([{
      shot: 'mv', repeat: 1, files: ['mv.1.settle-1.png', 'mv.1.settle-2.png'], region: { x: 0, y: STATUS_BAR, width: SCREEN.width, height: 70 },
      box: { x: 10, y: 20, width: 5, height: 3 }, pixels: 15,
    }]);
    for (const file of manifest.settleFailures[0].files) {
      const png = await decodePng(fs.readFileSync(path.join(w.outDir, file)));
      expect([png.width, png.height]).toEqual([SCREEN.width, 70]);
    }
  });

  it('a moving shot must launch once: its frames differ by design, so a repeat could never match', () => {
    expect(validatePlan(planOf(moving({ repeat: 2 }))).join()).toMatch(/shots\[0\]\.repeat must be 1 for a shot allowed to move/);
    expect(validatePlan(planOf(moving()))).toEqual([]);
  });
});

// The witness row check (the designer's witness BLOCK, 2026-11-15; the witness developer's spec). For every witness.*
// shot, after checkReady and the stage check and before anything is kept, the harness rebuilds the witness layout from
// READY (the stage in dp, its px per dp and font scale, and the insets the region probe leaves, each a whole px) and
// refuses the row when: a probe did not land where the layout put it (witnessProbeProblems: a mirrored View), the region
// probe or a W1a or W3 probe is not inside the app region within 1 px, or a sample square (every patch and W1b) is
// outside the app region. Here on a 412 × 916 px phone at 1 px per dp, its status bar 24 px and navigation bar 48 px.
describe('the witness row check', () => {
  const W = { width: 412, height: 916 };
  const INSETS = { top: 24, right: 0, bottom: 48, left: 0 };
  const WITNESS = { witnessLayout, witnessProbeProblems };
  const rectPx = (r: { x: number; y: number; width: number; height: number }) => ({ dp: { ...r }, px: { ...r } });
  /** READY's probes as the scene would measure them at k 1: stage, region, and each W1a and W3 patch where the layout put it. */
  const probesOf = (insets = INSETS, regionDp = { x: insets.left, y: insets.top, width: W.width - insets.left - insets.right, height: W.height - insets.top - insets.bottom }) => {
    const layout = witnessLayout('dark', W.width, W.height, 1, 1, insets);
    const probes: Record<string, unknown> = { stage: rectPx({ x: 0, y: 0, ...W }), region: rectPx(regionDp) };
    for (const p of layout.patches) if (p.kind === 'W1a' || p.kind === 'W3') probes[`${p.kind}.${p.colour}`] = rectPx(p.rect);
    return { layout, probes };
  };
  const witnessWorld = (probes: Record<string, unknown>, statusBar = 24) => {
    const w = world();
    w.device.screen = { ...W, statusBar, navBar: 48 };
    w.device.wmDensity = 'Physical density: 160\n';
    w.device.frames = [() => rawFrame(() => [20, 30, 40, 255], 1, W.width, W.height)];
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { shaderStatus: 'ready', shaderReason: null, pixelRatio: 1, probes }));
    return w;
  };
  const shot = fieldShot('wd', 'witness.abyss.dark', { probes: ['stage', 'region'], expect: { direction: 'abyss', face: 'dark', hero: 'three', tier: 'full' } });

  it('a READY whose probes show the layout passes, and its row is kept', async () => {
    const { probes } = probesOf();
    const w = witnessWorld(probes);
    const { manifest } = await w.run({ plan: planOf(shot), witness: WITNESS });
    expect(manifest.outcome).toBe('passed');
    expect(manifest.rows).toHaveLength(1);
  });

  it('a READY whose W1a probe sits mirrored (RTL moved the View) is refused, and no row is kept', async () => {
    const { layout, probes } = probesOf();
    const w1a = layout.patches.find((p) => p.kind === 'W1a' && p.rect.x + p.rect.width / 2 !== W.width / 2)!;
    probes[`W1a.${w1a.colour}`] = rectPx({ ...w1a.rect, x: W.width - w1a.rect.x - w1a.rect.width });
    const manifest = await refusedRun(witnessWorld(probes), planOf(shot), new RegExp(`wd: the witness row does not show its layout: .*probe W1a\\.${w1a.colour} landed`));
    expect(manifest.rows).toEqual([]);
  });

  it('an inset off by a float rounding (StatusBar.currentHeight in float32) passes', async () => {
    const { probes } = probesOf(INSETS, { x: 0, y: 23.999998, width: W.width, height: W.height - 24 - 48 + 0.000002 });
    const w = witnessWorld(probes);
    const { manifest } = await w.run({ plan: planOf(shot), witness: WITNESS });
    expect(manifest.outcome).toBe('passed');
  });

  it('a sample square under the status bar is refused, naming it', async () => {
    const { probes } = probesOf();
    await refusedRun(witnessWorld(probes, 300), planOf(shot), /wd: the witness row does not show its layout: .*sample square is outside the app region/);
  });

  it('the region probe or a probed patch outside the app region by more than 1 px is refused; within 1 px passes', () => {
    const { probes } = probesOf();
    const ready = { pixelRatio: 1, fontScale: 1, probes };
    const app = { x: 0, y: 24, width: W.width, height: W.height - 72 };
    expect(witnessProblems({ face: 'dark', ready, region: app, witness: WITNESS })).toEqual([]);
    expect(witnessProblems({ face: 'dark', ready, region: { ...app, y: 25, height: app.height - 1 }, witness: WITNESS })).toEqual([]);
    expect(witnessProblems({ face: 'dark', ready, region: { ...app, y: 26, height: app.height - 2 }, witness: WITNESS }).join('\n'))
      .toMatch(/probe region is not inside the app region within 1 px/);
  });

  it('a sample square outside the app region is refused on its own, though every probe is inside', () => {
    const { layout, probes } = probesOf();
    const lowest = Math.max(...layout.patches.map((p) => p.sample.y + p.sample.height), layout.w1b.sample.y + layout.w1b.sample.height);
    // an app region that ends 2 px above the lowest sample square, with every probe and the region inside it within 1 px:
    // only reachable when the probes are clipped, so the check is called on its own here
    expect(witnessSampleProblems(layout, probes.stage as { px: { x: number; y: number } }, { x: 0, y: 24, width: W.width, height: lowest - 2 - 24 }).join('\n'))
      .toMatch(/sample square is outside the app region/);
    expect(witnessSampleProblems(layout, probes.stage as { px: { x: number; y: number } }, { x: 0, y: 24, width: W.width, height: W.height - 72 })).toEqual([]);
  });

  it('a sample square even 1 px past the app region is outside it: samples have no tolerance', () => {
    const { layout, probes } = probesOf();
    const lowest = Math.max(...layout.patches.map((p) => p.sample.y + p.sample.height), layout.w1b.sample.y + layout.w1b.sample.height);
    const stage = probes.stage as { px: { x: number; y: number } };
    expect(witnessSampleProblems(layout, stage, { x: 0, y: 24, width: W.width, height: Math.ceil(lowest) - 1 - 24 }).join('\n')).toMatch(/sample square is outside/);
    expect(witnessSampleProblems(layout, stage, { x: 0, y: 24, width: W.width, height: Math.ceil(lowest) - 24 })).toEqual([]);
  });

  it('the insets are READY\'s region against its stage, each rounded to whole px (the S22+: a 74 px status bar read as 73.99999 at 2.8125 px per dp)', () => {
    const k = 2.8125;
    const stage = { dp: { x: 0, y: 0, width: 1080 / k, height: 2340 / k }, px: { x: 0, y: 0, width: 1080, height: 2340 } };
    const top = 73.99999 / k;
    const region = { dp: { x: 0, y: top, width: 1080 / k, height: 2340 / k - top - 48 }, px: { x: 0, y: 73.99999, width: 1080, height: 2340 - 73.99999 - 48 * k } };
    expect(witnessInsetsFromReady({ pixelRatio: k, probes: { stage, region } })).toEqual({ top: 74 / k, right: 0, bottom: 48, left: 0 });
    const sideways = { dp: { x: 2.4 / k, y: 0, width: 1080 / k - 5.6 / k, height: 2340 / k }, px: {} };
    expect(witnessInsetsFromReady({ pixelRatio: k, probes: { stage, region: sideways } })).toEqual({ top: 0, right: 3 / k, bottom: 0, left: 2 / k });
  });

  it('a READY with no region probe, or no pixel ratio, cannot be checked and is refused', () => {
    const { probes } = probesOf();
    const app = { x: 0, y: 24, width: W.width, height: W.height - 72 };
    const noRegion = { ...probes };
    delete noRegion.region;
    expect(witnessProblems({ face: 'dark', ready: { pixelRatio: 1, fontScale: 1, probes: noRegion }, region: app, witness: WITNESS }).join()).toMatch(/region/);
    expect(witnessProblems({ face: 'dark', ready: { fontScale: 1, probes }, region: app, witness: WITNESS }).join()).toMatch(/pixelRatio/);
  });

  it('the CLI loads the real witness modules through tsResolve (no injection)', () => {
    const script = "import('./scripts/lab/capture.mjs').then(async (m) => { const w = await m.loadWitness(process.cwd()); const l = w.witnessLayout('dark', 412, 916, 1, 1, { top: 24, right: 0, bottom: 48, left: 0 }); console.log(JSON.stringify({ patches: l.patches.length, problems: w.witnessProbeProblems(l, {}).length })); })";
    const r = spawnSync(process.execPath, ['-e', script], { cwd: path.resolve(__dirname, '../../..'), encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout.trim())).toEqual({ patches: 30, problems: 1 });
  });
});

// RA-46 (the resilience audit of B8 at 16665fb): a storm scene changes its taps and marker on its own JS timer whatever
// the motion setting, so even its still-tier shots (animatorScale 0) differ between two grabs; and a recorded shot's
// evidence is its recording. Neither is settle-checked: each is listed as moving, and its record proof is what it shows.
describe('RA-46: a scene that changes on its own script, and a recorded shot, are not settle-checked', () => {
  const STORM_PLAN = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../capture-plans/v1-storm.json'), 'utf8')) as { shots: Array<{ id: string; scene: string } & Record<string, unknown>> };

  it('the auditor\'s pin: every v1-storm shot has a scene whose script changes, and movingReason names it', () => {
    expect(STORM_PLAN.shots.length).toBeGreaterThan(0);
    for (const shot of STORM_PLAN.shots) {
      expect([shot.id, STORM_SCENE_SPECS[shot.scene].script.changes.length > 0]).toEqual([shot.id, true]);
      expect([shot.id, movingReason(shot)]).toEqual([shot.id, expect.any(String)]);
    }
    expect(validatePlan(STORM_PLAN)).toEqual([]);
  });

  const flicker = (w: ReturnType<typeof world>) => {
    let n = 0;
    w.device.frames = [() => { n += 1; const k = n; return rawFrame((x, y) => (x < 5 && y > 10 && y < 14 ? [k % 256, 0, 0, 255] : [x * 5, y * 3, 77, 255])); }];
  };

  it('a still-tier storm shot (reduced motion) whose grabs differ passes, listed as moving for its script', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    flicker(w);
    const shot = fieldShot('st', 'storm.abyss.dark.idle-still', {
      args: { clock: 'realtime', frames: '3' }, device: { fontScale: 1, night: 'yes', animatorScale: 0, powerSave: false }, expect: { ...NO_SCENE, direction: 'abyss', face: 'dark' },
    });
    const { manifest } = await w.run({ plan: planOf(shot) });
    expect(manifest.outcome).toBe('passed');
    expect(manifest.moving).toEqual([{ shot: 'st', repeat: 1, reason: 'a scene that changes on its own script (storm.*): not settle-checked' }]);
  });

  it('a recorded shot whose grabs differ passes, listed as moving for its recording', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    flicker(w);
    const shot = fieldShot('rc', 'field.abyss.dark.three.still', {
      args: { clock: 'realtime', frames: '3' }, device: { fontScale: 1, night: 'yes', animatorScale: 0, powerSave: false },
      expect: { ...FIELD_EXPECT, tier: 'still' }, proof: { kind: 'record', seconds: 5, size: { width: 360, height: 780 } },
    });
    const { manifest } = await w.run({ plan: planOf(shot) });
    expect(manifest.outcome).toBe('passed');
    expect(manifest.moving).toEqual([{ shot: 'rc', repeat: 1, reason: 'a recorded shot (its recording is the evidence): not settle-checked' }]);
  });

  it('a storm shot or a recorded shot must launch once', () => {
    const storm = { ...STORM_PLAN.shots[0], repeat: 2 };
    expect(validatePlan({ ...STORM_PLAN, shots: [storm] }).join()).toMatch(/shots\[0\]\.repeat must be 1 for a shot allowed to move/);
  });
});

// RA-51: removing the phone's copy of a recording can fail after a good pull; that must not refuse a valid recording,
// nor hide the real error of a recording that failed. The manifest keeps the record and names the file left behind.
describe('RA-51: a failed rm after the recording', () => {
  const RECORD = { kind: 'record', seconds: 5, size: { width: 360, height: 780 } };
  const recorded = () => fieldShot('m', 'field.abyss.dark.three.low', { args: { clock: 'realtime', frames: '3' }, expect: { ...FIELD_EXPECT, tier: 'low' }, proof: RECORD });
  const rmFails = (w: ReturnType<typeof world>) => {
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      if (args[0] === 'rm') throw new Error(`adb shell ${args.join(' ')} failed (exit 1): rm: Permission denied`);
      return shell(args);
    };
  };

  it('a good recording is kept, and the record names the file left on the phone and why', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    rmFails(w);
    const { manifest } = await w.run({ plan: planOf(recorded()) });
    expect(manifest.outcome).toBe('passed');
    expect(manifest.records).toHaveLength(1);
    expect(manifest.records[0].leftover).toEqual({ remote: expect.stringMatching(/^\/data\/local\/tmp\/kokonada-lab-m-1-[a-z0-9]+\.mp4$/), reason: expect.stringMatching(/rm: Permission denied/) });
    expect(manifest.proofs).toEqual([{ shot: 'm', kind: 'record', seconds: 5, passed: true }]);
  });

  it('a recording the phone wrote but could not be pulled is still removed from the phone', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    const pull = w.device.pull.bind(w.device);
    w.device.pull = async (remote: string, local: string) => {
      if (remote.endsWith('.mp4')) throw new Error(`adb pull ${remote} failed (exit 1): device offline`);
      return pull(remote, local);
    };
    await refusedRun(w, planOf(recorded()), /m: the recording could not be taken: .*device offline/);
    expect(w.device.files.size).toBe(0);
  });

  it('a recording that failed keeps its own error, though rm fails too', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      if (args[0] === 'rm') throw new Error('rm: Permission denied');
      if (args[0] === 'screenrecord') return '';
      return shell(args);
    };
    await refusedRun(w, planOf(recorded()), /m: the recording could not be taken: .*does not exist/);
  });
});

// UI-240: the row and the manifest are built by lib/manifest.mjs (buildRow, buildManifest), no longer inline. The bytes
// capture writes on the fake phone are pinned to the inline assembly's at e2c5f52 (the goldens below were taken there,
// with the clock fixed): a passed smoke run, the shipped v1-field plan and a failed run. Since rows carry READY's pixel
// ratio, the bytes are the inline assembly's once each row's pixelRatio, the one field added, is taken out (and it is
// READY's, 2.8125 on this 450 dpi phone). UI-278: the stamp names the token files' hashes now, where the goldens' stamp
// named none; so the stamp's and each row's tokens, the world's, are put back to the {} the goldens were taken with, and
// the APK's hash, at the top and in each row, to that of the same APK packing the stamp with {}. UI-276: each row names
// its schema version first and READY's Skia backend after skiaVersion now; each is held to what it must be and taken out
// too. RA-2, RA-3 (row schema 3): window and stageTopPx come last, after pixelRatio; each is held to what it must be on
// this phone (edge to edge, and no stage top inset for a smoke or field scene) and taken out too.
describe('UI-240: the manifest bytes are the inline assembly\'s', () => {
  const FIXED = new Date('2026-11-15T10:00:00.000Z');
  const bytesOf = (w: ReturnType<typeof world>) => {
    const text = fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8');
    const m = JSON.parse(text);
    // The writer's own format, so re-serialising changes nothing but what is taken out.
    expect(`${JSON.stringify(m, null, 2)}\n`).toBe(text);
    const apkThen = sha(w.apkOf({ ...w.stamp, tokens: {} }));
    expect(m.stamp).toEqual(w.stamp);
    expect(m.apkSha256).toBe(sha(fs.readFileSync(w.apkPath)));
    m.stamp.tokens = {};
    m.apkSha256 = apkThen;
    for (const row of m.rows) {
      expect(Object.keys(row).slice(-2)).toEqual(['window', 'stageTopPx']);
      expect([row.window, row.stageTopPx]).toEqual(['edgeToEdge', null]);
      delete row.window;
      delete row.stageTopPx;
      expect(Object.keys(row).pop()).toBe('pixelRatio');
      expect(row.pixelRatio).toBe(K450);
      delete row.pixelRatio;
      const keys = Object.keys(row);
      expect(keys[0]).toBe('schemaVersion');
      expect(row.schemaVersion).toBe(3);
      delete row.schemaVersion;
      expect(keys[keys.indexOf('skiaVersion') + 1]).toBe('skiaBackend');
      expect(row.skiaBackend).toEqual(LAB_SKIA_BACKEND);
      delete row.skiaBackend;
      expect(row.stamp.tokens).toEqual(w.stamp.tokens);
      expect(row.app.apkSha256).toBe(sha(fs.readFileSync(w.apkPath)));
      row.stamp.tokens = {};
      row.app.apkSha256 = apkThen;
    }
    return Buffer.from(`${JSON.stringify(m, null, 2)}\n`, 'utf8');
  };
  const GOLDEN = {
    smoke: '7781070617b8d5e9cc5dbec1d778374234e3bed27f1d87262b6d02eb29f2c694',
    field: '0df867f8501d00ce4fb52c515cd096adcd00c2164a91c8760571c1df91b19df1',
    failed: 'f110acf5dde9e87c8b62388b0ee35f8c2a2c21503c17ebb6212f331973560721',
  };

  it('a passed smoke run', async () => {
    const w = world();
    await w.run({ now: () => FIXED });
    expect(sha(bytesOf(w))).toBe(GOLDEN.smoke);
  });

  it('the shipped v1-field plan', async () => {
    const plan = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../capture-plans/v1-field.json'), 'utf8'));
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, {
      shaderStatus: extras.scene.startsWith('fallback.') ? 'fallback-scene' : 'ready', shaderReason: null,
    }));
    const shell = w.device.shell.bind(w.device);
    let moving = false;
    w.device.shell = async (args: string[]) => {
      const line = args.join(' ');
      if (line.startsWith('am start')) moving = line.includes('--es run dark-three-full-moving-control-');
      const out = await shell(args);
      if (line.endsWith('gfxinfo com.kokonadahealth.lab reset') && moving) w.device.gfxFrames = 1200;
      return out;
    };
    await w.run({ plan: { ...plan, readyTimeoutMs: 200, settleMs: 0 }, now: () => FIXED });
    expect(sha(bytesOf(w))).toBe(GOLDEN.field);
  });

  it('a failed run (the second launch of a shot differs, QA-078)', async () => {
    const w = world();
    let launch = 0;
    const base = w.device.scenario;
    w.device.scenario = (extras, d) => { launch += 1; const n = launch; d.frames = [screen(1, (x, y) => [x, y, n, 255])]; base(extras, d); };
    await expect(w.run({ now: () => FIXED })).rejects.toThrow(/QA-078/);
    expect(sha(bytesOf(w))).toBe(GOLDEN.failed);
  });
});

describe('UI-240: each row carries READY\'s pixel ratio', () => {
  it('as READY sent it, on every row: never derived from the density (450 dpi on this phone, float noise within 1e-6)', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { pixelRatio: K450 + 4e-7 }));
    const { manifest } = await w.run();
    expect(manifest.rows.map((r: { pixelRatio: number; device: { density: number } }) => [r.pixelRatio, r.device.density])).toEqual([[K450 + 4e-7, 450], [K450 + 4e-7, 450], [K450 + 4e-7, 450]]);
  });

  // UI-240: a ratio the device's density contradicts fails at capture, before a screen is read, never later in a report.
  it.each([
    ['the density over 160 ratio of another phone', 1],
    ['a ratio 2e-6 off', K450 + 2e-6],
  ])('a READY with %s is refused at capture, naming both, and no row is kept', async (_label, k) => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { pixelRatio: k }));
    const manifest = await refusedRun(w, PLAN, new RegExp(`^smoke-fixed: READY's pixelRatio ${String(k).replace('.', '\\.')} is not Android's density 2\\.8125 for wm density 450 dpi: they must agree within 1e-6`));
    expect(manifest.rows).toEqual([]);
    expect(w.device.commands.some((c) => c.startsWith('screencap') || c.includes('screencap'))).toBe(false);
  });

  it('the density is the override a user set when there is one (the owner\'s phone: 420 over 450 is 2.625)', async () => {
    const phone = (k: number) => {
      const w = world();
      w.device.wmDensity = 'Physical density: 450\nOverride density: 420\n';
      w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { pixelRatio: k }));
      return w;
    };
    const { manifest } = await phone(2.625).run();
    expect(manifest.rows.map((r: { pixelRatio: number; device: { density: number } }) => [r.pixelRatio, r.device.density])).toEqual([[2.625, 420], [2.625, 420], [2.625, 420]]);
    await refusedRun(phone(K450), PLAN, /^smoke-fixed: READY's pixelRatio 2\.8125 is not Android's density 2\.625 for wm density 420 dpi/);
  });

  it('a READY without a pixel ratio is refused, and no row is kept', async () => {
    const w = world();
    w.device.scenario = (extras, d) => d.emit(readyLine(extras.run, extras, d, { pixelRatio: undefined }));
    await expect(w.run()).rejects.toThrow(/^smoke-fixed: READY has no pixelRatio \(PixelRatio\.get\(\)\), so its px per dp cannot be checked against wm density 450 dpi/);
    const written = JSON.parse(fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8'));
    expect([written.outcome, written.rows]).toEqual(['failed', []]);
    expect(w.device.state()).toEqual(w.before);
  });
});

// UI-276: every row names the Skia backend READY says drew it, which the lab reads on the device (adb has no read of
// it). One the lab could not read is null with its reason, and so is a READY that names none: a capture is never refused
// for it, a report decides (lib/manifest.mjs skiaBackendProblem). A backend out of form is no row the harness writes.
describe('UI-276: each row names READY\'s Skia backend', () => {
  it('as READY sent it, on every row, and every row is one validateRow accepts', async () => {
    const w = world();
    const { manifest } = await w.run();
    expect(manifest.rows.map((r: { skiaBackend: unknown }) => r.skiaBackend)).toEqual([LAB_SKIA_BACKEND, LAB_SKIA_BACKEND, LAB_SKIA_BACKEND]);
    for (const row of manifest.rows) expect(validateRow(row)).toEqual([]);
  });

  it('a backend the lab could not read: null with its reason on the row, and the run still passes', async () => {
    const w = world();
    const unread = { backend: null, readBy: null, reason: 'Skia.hasDevice() is false (Ganesh), and Skia.Surface.MakeOffscreen(1, 1) made no GPU surface' };
    readyAs(w, { skiaBackend: unread });
    const { manifest } = await w.run();
    expect(manifest.outcome).toBe('passed');
    expect(manifest.rows.map((r: { skiaBackend: unknown }) => r.skiaBackend)).toEqual([unread, unread, unread]);
  });

  it('a READY that names no backend: null, "READY names no Skia backend", and the run still passes', async () => {
    const w = world();
    readyAs(w, { skiaBackend: undefined });
    const { manifest } = await w.run();
    expect(manifest.outcome).toBe('passed');
    for (const row of manifest.rows) expect(row.skiaBackend).toEqual({ backend: null, readBy: null, reason: 'READY names no Skia backend' });
  });

  it('a READY backend out of form is refused at the shot, naming the field, and no row is kept', async () => {
    const w = world();
    readyAs(w, { skiaBackend: { backend: 'ganesh-vulkan', readBy: 'x', reason: null } });
    const manifest = await refusedRun(w, PLAN, /^smoke-fixed\.1: the manifest row is not valid: skiaBackend\.backend must be one of ganesh-gl, graphite or null$/);
    expect(manifest.rows).toEqual([]);
  });
});

describe('UI-240: the harness validates the manifest\'s top level before it writes it', () => {
  it('a top level that is not valid is never written: the run throws naming the field and keeps its own failure, the phone restored', async () => {
    const w = world();
    const shell = w.device.shell.bind(w.device);
    // A phone whose model getprop reads empty: the first row is refused, and the run's device facts are no manifest's.
    w.device.shell = async (args: string[]) => (args.join(' ') === 'getprop ro.product.model' ? '\n' : shell(args));
    const error = await w.run().then(() => null, (e: Error) => e);
    expect(error?.message).toMatch(/^the manifest is not valid, so it was not written: device\.model must be a non-empty string/);
    expect(error?.message).toMatch(/smoke-fixed\.1: the manifest row is not valid: device\.model must be a non-empty string/);
    expect(fs.existsSync(path.join(w.outDir, 'manifest.json'))).toBe(false);
    expect(w.device.state()).toEqual(w.before);
  });

  it('every manifest it writes is one validateManifest accepts, passed or failed', async () => {
    const passed = world();
    const { manifest } = await passed.run();
    expect(validateManifest(manifest)).toEqual([]);
    const failed = world();
    failed.device.scenario = () => {};
    await expect(failed.run()).rejects.toThrow(/READY/);
    const written = JSON.parse(fs.readFileSync(path.join(failed.outDir, 'manifest.json'), 'utf8'));
    expect(written.outcome).toBe('failed');
    expect(validateManifest(written)).toEqual([]);
  });
});

// RA-52: Android holds the display at 60 Hz in battery saver, so a rate band can only see the tier's cap when the display
// runs faster than the cap. The rate proof records the display mode it ran under, read during the proof; and a plan with
// a full-tier rate band is refused before the phone is touched when the display runs below the band's minimum.
describe('RA-52: the display a rate proof ran under', () => {
  const rateShot = (tier: string, band: { min: number; max: number }) => fieldShot('r', `field.abyss.dark.three.${tier}`, {
    args: { clock: 'realtime', frames: '3' }, expect: { ...FIELD_EXPECT, tier }, proof: { kind: 'rate', seconds: 10, band },
  });
  const display = (w: ReturnType<typeof world>, before: string, during: string) => {
    let reset = false;
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      const line = args.join(' ');
      if (line === 'dumpsys display') return reset ? during : before;
      const out = await shell(args);
      if (line.endsWith('gfxinfo com.kokonadahealth.lab reset')) { reset = true; w.device.gfxFrames = 600; }
      return out;
    };
  };
  const mode = (hz: number) => `mActiveSfDisplayMode=DisplayMode{id=1, width=1080, height=2340, renderFrameRate=${hz}.0, vsyncRate=${hz}.0}`;

  it('records the display mode read during the proof, not before it', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    display(w, mode(120), mode(120));
    // The display drops to 60 Hz while the proof runs (its 10 s sleep): only a reading during the proof sees it.
    let proofRunning = false;
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => (args.join(' ') === 'dumpsys display' && proofRunning ? mode(60) : shell(args));
    const sleep = async (ms: number) => { if (ms === 10000) proofRunning = true; };
    const { manifest } = await w.run({ plan: planOf(rateShot('low', { min: 55, max: 62 })), sleep });
    expect(manifest.proofs[0].display).toEqual({ refreshHz: 60, mode: 'renderFrameRate 60 Hz, vsyncRate 60 Hz', key: 'renderFrameRate', reason: null });
  });

  it('a display mode it cannot read is recorded null with its reason', async () => {
    const w = world();
    readyAs(w, { shaderStatus: 'ready', shaderReason: null });
    display(w, mode(120), 'nothing here');
    const { manifest } = await w.run({ plan: planOf(rateShot('low', { min: 55, max: 62 })) });
    expect(manifest.proofs[0].display).toMatchObject({ refreshHz: null, mode: null, key: null, reason: expect.stringMatching(/no mActiveSfDisplayMode/) });
  });

  it.each([
    ['the display at Standard 60 Hz', mode(60), /r: a full-tier rate band from 102 frames\/s needs the display at 102 Hz or more, but it runs at 60 Hz/],
    ['a display rate it cannot read', 'nothing here', /r: a full-tier rate band from 102 frames\/s needs the display at 102 Hz or more, but its rate cannot be read/],
  ])('a full-tier rate band is refused before the phone is touched: %s', async (_label, text, why) => {
    const w = world();
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => (args.join(' ') === 'dumpsys display' ? text : shell(args));
    await expect(w.run({ plan: planOf(rateShot('full', { min: 102, max: 132 })) })).rejects.toThrow(why);
    await expect(w.run({ plan: planOf(rateShot('full', { min: 102, max: 132 })) })).rejects.toBeInstanceOf(Refused);
    expect(w.mutations()).toEqual([]);
  });

  it('a full-tier band the display can reach, and a low-tier band at 60 Hz, are not refused', async () => {
    const ok = world();
    readyAs(ok, { shaderStatus: 'ready', shaderReason: null });
    const shell = ok.device.shell.bind(ok.device);
    ok.device.shell = async (args: string[]) => {
      const out = await shell(args);
      if (args.join(' ').endsWith('gfxinfo com.kokonadahealth.lab reset')) ok.device.gfxFrames = 1200;
      return out;
    };
    expect((await ok.run({ plan: planOf(rateShot('full', { min: 102, max: 132 })) })).manifest.outcome).toBe('passed');
    const low = world();
    readyAs(low, { shaderStatus: 'ready', shaderReason: null });
    display(low, mode(60), mode(60));
    expect((await low.run({ plan: planOf(rateShot('low', { min: 55, max: 62 })) })).manifest.outcome).toBe('passed');
  });
});

// UI-263: the fake phone answers a launch (the lab's lines) and a logged line (logcat delivering it) a little later: on a
// later turn of the event loop, after the command has returned, in the order the lines were logged, and never on a
// timer. A timer shorter than the OS tick waits for the tick (15.5 ms measured on Windows), and the v1-field plan chains
// 190 of them (94 launches, a marker after each one's grabs and one after each proof): 2.5 s of its 3 s alone was spent
// waiting, and under a full run's load it crossed jest's 5 s.
describe('UI-263: the fake phone answers on a later turn of the event loop, never on a timer', () => {
  afterEach(() => { jest.useRealTimers(); });

  it('a launch\'s READY, the harness\'s marker and a line the lab logs arrive after their commands, in the order logged, with every timer frozen', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate'] });
    const d = new LabDevice();
    const seen: string[] = [];
    d.logcat().on((line) => seen.push(line));
    d.scenario = (extras, phone) => phone.emit(`READY ${extras.run}`);
    await d.shell(['am', 'start', '-W', '-S', '-n', `${PLAN.app.package}/${PLAN.app.activity}`, '--es', 'run', 'r1']);
    await d.shell(['log', '-t', 'ReactNativeJS', 'KOKONADA_HARNESS', 'MARK', 'r1-grabs']);
    d.logLater('a line the lab logs now');
    expect(seen).toEqual([]);
    await new Promise((r) => setImmediate(r));
    expect(seen).toEqual(['READY r1', 'KOKONADA_HARNESS MARK r1-grabs', 'a line the lab logs now']);
  });
});

// UI-523 (#345's G8 run at bbfca0f, system animations on): the first grab after READY often caught the window transition,
// the previous shot's scene or the starting window, and one refused pair ended the item's whole run. The shot now grabs
// again, each grab against the one before, until a pair agrees or SETTLE_GRABS_MAX grabs were taken; the row is cut from
// the pair that agreed, and the retry is recorded in the manifest's checks. A frame that never settles is still refused.
describe('UI-523: a first grab caught in the window transition settles within the shot', () => {
  const stale = () => rawFrame((x, y) => (y < STATUS_BAR ? [0, 0, 0, 255] : [200, 10, 10, 255]));
  const grabsIn = (w: ReturnType<typeof world>) => w.device.commands.filter((c) => c === 'exec-out screencap').length;

  it('passes on the first agreeing pair, cuts the row from it, and records the retry', async () => {
    const w = world();
    w.device.frames = [stale, screen()];
    const { manifest } = await w.run();
    expect(manifest.outcome).toBe('passed');
    const first = manifest.rows[0];
    const png = await decodePng(fs.readFileSync(path.join(w.outDir, first.file)));
    expect(Array.from(png.rgba.slice(0, 4))).toEqual(appPixel(0, STATUS_BAR).map((v, i) => (i < 3 ? v % 256 : v)));
    // RA-4: after a retry settles, one more grab settleMs later must agree too, so the row is never cut from a rest.
    expect(manifest.checks).toEqual([{ shot: 'smoke-fixed', repeat: 1, kind: 'settle', grabs: 4, passed: true }]);
    expect(manifest.settleFailures).toEqual([]);
    expect(w.device.state()).toEqual(w.before);
  });

  // RA-4 (#345's /ship audit at beb3b51): a scene that moves, rests one interval and moves again was cut from the rest.
  it('a frame that moves, rests one interval and moves again is refused, never cut from the rest', async () => {
    const w = world();
    const tint = (n: number) => () => rawFrame((x, y) => (y < STATUS_BAR ? [0, 0, 0, 255] : [n, 10, 10, 255]));
    w.device.frames = [tint(1), tint(2), tint(3), tint(3), tint(4), tint(5), tint(6), tint(7)];
    await expect(w.run()).rejects.toThrow(/did not settle/);
    expect(w.device.state()).toEqual(w.before);
  });

  it('a frame that never settles is still refused, after SETTLE_GRABS_MAX grabs and not one pair', async () => {
    const w = world();
    w.device.frames = [() => { frameNo.n += 1; const n = frameNo.n; return rawFrame((x, y) => [x, y, n % 256, 255]); }];
    await expect(w.run()).rejects.toThrow(/did not settle/);
    expect(SETTLE_GRABS_MAX).toBeGreaterThan(2);
    expect(SETTLE_GRABS_MAX).toBeLessThanOrEqual(10);
    expect(grabsIn(w)).toBe(SETTLE_GRABS_MAX);
    expect(w.device.state()).toEqual(w.before);
  });
});

// UI-527 (#345's G8 run at bbfca0f): on a hung device the launch outlasted READY's timeout, READY's wait rejected while
// nothing listened yet, and Node ended the process on the unhandled rejection: no manifest.json, nothing restored. A launch
// that outlasts READY's wait must fail the run through its own path.
describe('UI-527: a launch that outlasts READY\'s wait fails the run, never the process', () => {
  it('leaves no unhandled rejection, writes the manifest as failed and restores the phone', async () => {
    const w = world();
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      if (args[0] === 'am' && args[1] === 'start') {
        await new Promise((r) => setTimeout(r, 400)); // READY's wait is 200 ms
        throw new Error('adb shell am start timed out after 60000 ms');
      }
      return shell(args);
    };
    const unhandled: unknown[] = [];
    const listener = (e: unknown) => unhandled.push(e);
    process.on('unhandledRejection', listener);
    try {
      await expect(w.run()).rejects.toThrow(/am start timed out/);
      await new Promise((r) => setTimeout(r, 50));
    } finally {
      process.off('unhandledRejection', listener);
    }
    expect(unhandled).toEqual([]);
    const manifest = JSON.parse(fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8'));
    expect(manifest.outcome).toBe('failed');
    expect(manifest.failure).toMatch(/am start timed out/);
    expect(w.device.state()).toEqual(w.before);
  });

  // RA-6 (#345's /ship audit at beb3b51): when the launch throws, the READY wait it orphaned is aborted, and a lab ERROR that
  // came in during the launch reaches the failure instead of being discarded.
  it('a lab ERROR that came during a failed launch is named in the failure, and the orphaned wait is aborted', async () => {
    const w = world();
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      if (args[0] === 'am' && args[1] === 'start') {
        const run = args[args.indexOf('run') + 1];
        w.device.emit(`I ReactNativeJS: KOKONADA_LAB ERROR ${JSON.stringify({ run, errors: ['the scene threw on mount'] })}`);
        await new Promise((r) => setTimeout(r, 20));
        throw new Error('adb shell am start failed (exit 1): fake');
      }
      return shell(args);
    };
    await expect(w.run()).rejects.toThrow(/am start failed.*the lab refused run .*the scene threw on mount/s);
    const manifest = JSON.parse(fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8'));
    expect(manifest.failure).toMatch(/the scene threw on mount/);
    expect(w.device.state()).toEqual(w.before);
  });
});

// RA-8 (#345's delta audit at f3b3705): the READY wait listens to its own signal; an outer signal already aborted before
// the wait began (a Ctrl-C during the shot's setup) must end it at once, and the wait is aborted when the shot ends.
describe('RA-8: the READY wait and the run\'s signal', () => {
  it('a Ctrl-C during the shot\'s setup ends the READY wait at once, never after readyTimeoutMs', async () => {
    const w = world();
    const controller = new AbortController();
    w.device.onCommand = (line) => { if (line.startsWith('logcat -c')) controller.abort(); };
    w.device.scenario = () => {}; // the lab never answers
    const t0 = Date.now();
    await expect(w.run({ signal: controller.signal, plan: { ...PLAN, readyTimeoutMs: 5000 } })).rejects.toThrow(/interrupted/);
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(w.device.state()).toEqual(w.before);
  });

  it('a launch that throws leaves no READY timer running after the run (the wait is aborted when the shot ends)', async () => {
    const w = world();
    const shell = w.device.shell.bind(w.device);
    w.device.shell = async (args: string[]) => {
      if (args[0] === 'am' && args[1] === 'start') throw new Error('adb shell am start failed (exit 1): fake');
      return shell(args);
    };
    const timers = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
    const before = timers();
    await expect(w.run({ plan: { ...PLAN, readyTimeoutMs: 60000 } })).rejects.toThrow(/am start failed/);
    expect(timers()).toBeLessThanOrEqual(before);
  });
});

// RA-3 and RA-2 (#345's /ship audit at beb3b51): a row says which window the stage filled and, for a scene that reports one
// (the F10 stage), its top inset in px, under row schema version 3; rows of versions 1 and 2 stay valid as written.
describe('the row\'s window and stage top inset (RA-2, RA-3)', () => {
  it('a smoke row: version 3, an edge-to-edge window, no stage top inset', async () => {
    const w = world();
    const { manifest } = await w.run();
    expect(manifest.rows[0]).toMatchObject({ schemaVersion: 3, window: 'edgeToEdge', stageTopPx: null });
    expect(validateRow(manifest.rows[0])).toEqual([]);
  });
  it('a version-2 row without them is still valid, and a version-3 row without them is not', async () => {
    const w = world();
    const { manifest } = await w.run();
    const older = Object.fromEntries(Object.entries(manifest.rows[0]).filter(([k]) => k !== 'window' && k !== 'stageTopPx'));
    expect(validateRow({ ...older, schemaVersion: 2 })).toEqual([]);
    expect(validateRow(older).join()).toMatch(/window/);
  });
});

// UI-483 (#345, API 30 and 34): the lab's window is edge to edge only where Android enforces it (API 35 and up for target
// SDK 35+; android/gradle.properties sets edgeToEdgeEnabled=false). Below that the window is fitted between the status
// and navigation bars, so READY's stage (measured from the React root) is the app region, not the screen: 1080 × 2211 on
// API 30 (bars 63 and 126 px), 1080 × 2209 on API 34 (128 and 63). The stage must fill one of the two, at the origin.
describe('UI-483: the stage fills the screen (edge to edge) or the app region between the bars (a fitted window)', () => {
  const ready = (width: number, height: number, x = 0, y = 0) => ({ probes: { stage: { px: { x, y, width, height } } } });
  const screenRect = { width: 1080, height: 2400 };
  const api30 = { x: 0, y: 63, width: 1080, height: 2211 };
  const api34 = { x: 0, y: 128, width: 1080, height: 2209 };

  it.each([
    ['edge to edge (API 35, 36)', ready(1079.9999656677246, 2400), api34],
    ['fitted between a 3-button bar and the status bar (API 30)', ready(1079.9999656677246, 2210.9999771118164), api30],
    ['fitted between a gesture bar and the status bar (API 34)', ready(1079.9999656677246, 2208.999984741211), api34],
  ])('%s: no problem', (_label, r, region) => {
    expect(stageProblem(r, screenRect, region)).toBeNull();
  });

  it.each([
    ['offset by the status bar', ready(1080, 2211, 0, 63), api30],
    ['the app region\'s height but another screen\'s bars', ready(1080, 2211), api34],
    ['half the width', ready(540, 2400), api34],
  ])('%s: refused, naming both sizes it may be', (_label, r, region) => {
    expect(stageProblem(r, screenRect, region)).toMatch(/is not the app window 0,0 1080x2400 nor the app region 0,0 1080x22\d\d within 1 px/);
  });
});

describe('#352: the F10 batch stages (B2 and B3) are held to their top inset as the F10 stage is (RA-2, UI-522)', () => {
  it.each([
    ['f10.abyss.dark.c02.latin', true], ['f10b2.abyss.light.m01.hebrew', true], ['f10b3.abyss.dark.k06.latin', true],
    ['field.abyss.dark', false], ['witness.abyss.dark', false], ['f10b4.abyss.dark.k01.latin', false], ['xf10.abyss.dark', false],
  ])('%s: checked %p', (scene, want) => {
    expect(insetChecked(scene)).toBe(want);
  });
});

// RA-10 (#352's delta audit at 74d42ec, PR352_resilience_delta_74d42ec), a mutation guard: the run itself, not only the
// insetChecked predicate, refuses a B2 or B3 READY that carries no stage top inset, so removing the call site goes red.
describe('#352 RA-10: the run itself refuses a B2 or B3 READY that carries no stage top inset', () => {
  it.each(['f10b2.abyss.dark.m01.latin', 'f10b3.abyss.dark.k06.latin'])('%s', async (scene) => {
    const w = world();
    readyAs(w, { tier: 'full' }); // READY without stageTopPx
    await refusedRun(
      w,
      planOf(fieldShot('b23', scene, { expect: { direction: 'abyss', face: 'dark', hero: null, tier: 'full' } })),
      /no stage top inset \(stageTopPx\)/,
    );
  });

  it('a scene outside F10 with the same READY is not held to it', async () => {
    const w = world();
    const { manifest } = await w.run();
    expect(manifest.rows[0].stageTopPx).toBeNull();
  });
});

// #345 round 2 (A7 at 02cdc5b): 25 frames showed "System UI isn't responding" over the scene and their run passed. The
// window manager's focus is read after the settle pair, before the frame is accepted: a frame is the lab's only while the
// lab activity is the focused app and the focused window is the lab's.
describe('the focused window (A7 false green)', () => {
  it('a system dialog focused over the scene refuses the shot: no row, no frame, and the device restored', async () => {
    const w = world();
    w.device.focusOverlay = 'Application Not Responding: com.android.systemui';
    await expect(w.run()).rejects.toThrow(/focused window is Application Not Responding: com\.android\.systemui, not the lab/);
    const manifest = JSON.parse(fs.readFileSync(path.join(w.outDir, 'manifest.json'), 'utf8'));
    expect(manifest.outcome).toBe('failed');
    expect(manifest.rows).toEqual([]);
    expect(fs.readdirSync(w.outDir).filter((f) => /^smoke-[a-z]+\.\d\.png$/.test(f))).toEqual([]);
    expect(w.device.state()).toEqual(w.before);
  });

  it('reads the focus after the settle pair: a dialog that appears between the grabs is caught', async () => {
    const w = world();
    let grabbed = 0;
    const grab = w.device.execOut.bind(w.device);
    w.device.execOut = async (args: string[]) => {
      const frame = await grab(args);
      if ((grabbed += 1) === 2) w.device.focusOverlay = 'Application Not Responding: com.android.systemui';
      return frame;
    };
    await expect(w.run()).rejects.toThrow(/focused window is Application Not Responding/);
  });

  it('the lab activity focused (the fake focuses what am start launched) passes as before', async () => {
    const w = world();
    const { manifest } = await w.run();
    expect(manifest.outcome).toBe('passed');
    expect(w.device.commands.filter((c) => c === 'dumpsys window').length).toBeGreaterThanOrEqual(manifest.rows.length);
  });
});
