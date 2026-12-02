// The Design Lab's launch arguments (MB-085). The lab activity passes its intent extras through
// unchanged (`adb shell am start ... --es key value`); this parser is the one place they are
// checked. It is strict on purpose: a capture is only as trustworthy as the arguments it ran with,
// so an unknown key, an unknown id, a missing value or a value that is not a finite number is an
// error, never a default, and every problem is reported at once (the lab then sends an ERROR line
// and draws nothing).

export type ClockMode = 'fixed' | 'stepped' | 'realtime';
export const CLOCK_MODES: readonly ClockMode[] = ['fixed', 'stepped', 'realtime'];

/**
 * The lab's layout direction (RA-48, X-LTR A): DesignLabActivity reads the same `dir` extra before React starts and lays
 * the lab out that way; LabRoot refuses a READY whose observed isRTL differs. Absent, the activity's right-to-left
 * default holds (F-13).
 */
export type LabDirection = 'rtl' | 'ltr';
export const LAB_DIRECTIONS: readonly LabDirection[] = ['rtl', 'ltr'];

export type LabParams = {
  /** The harness's id for this launch, echoed on every protocol line. */
  run: string;
  scene: string;
  clock: ClockMode;
  /** ms within the scene's period: the fixed instant, or the stepped clock's start. 0 for realtime. */
  t: number;
  /** ms per step of the stepped clock. 0 for the other clocks. */
  stepMs: number;
  /** Frames drawn on a settled layout before READY. */
  frames: number;
  /** A hero dial (lab only): ms the JS thread is held at each change of the taps. Absent unless the launch gives it. */
  stall?: number;
  /** A hero dial (lab only): how many times longer the beads' motion, and a timed scene's schedule, run. Absent unless given. */
  beadTimeScale?: number;
  /** The direction the launch asked for (RA-48). Absent unless the launch gives it. */
  dir?: LabDirection;
};

/** What the parser needs to know of each scene. */
export type SceneTiming = { periodMs: number };

export type ParseResult =
  | { ok: true; params: LabParams }
  | { ok: false; run: string | null; errors: string[] };

const KEYS: readonly string[] = ['run', 'scene', 'clock', 't', 'stepMs', 'frames', 'stall', 'beadTimeScale', 'dir'];
/** The hero dials' ranges: a stall of at most two seconds; a time scale that only stretches (under 1 it would hide a frame of skew). */
const STALL_MAX = 2000;
const TIME_SCALE_MAX = 16;
const RUN = /^[A-Za-z0-9._-]{1,64}$/;
// Plain decimal only: no exponent, no hex, no Infinity, no empty string.
const DECIMAL = /^-?\d+(\.\d+)?$/;
const FRAMES = /^\d{1,3}$/;
const DEFAULT_FRAMES = 3;
const MAX_FRAMES = 600;

// The unknown-scene message names the scene, how many are known and their families (`field.*`, or the id itself when it
// has no dot), never every id: with the B8 groups the catalogue alone would pass the 4000 bytes a protocol line may take
// (protocol.ts), and formatLine would throw instead of sending the ERROR. Both parts are cut to a budget in characters
// (each at most 6 bytes once escaped in JSON), so the message stays near 3000 bytes at worst, whatever the launch or the
// catalogue holds.
const MAX_FAMILIES_CHARS = 360;

/**
 * The most characters of a launch value an ERROR echoes (UI-241): every echo (an unknown key, a value that is not a
 * number, an unknown scene) is cut to this many code points, the last an ellipsis, so one long extra cannot pass the
 * 4000 bytes of a protocol line. Cut by code points, a surrogate pair is never split. Many echoes together can still
 * pass it (60 unknown keys of 100 characters): LabRoot then sends a short ERROR instead (launchErrorBound.test.tsx).
 */
export const MAX_ECHO = 120;

function echo(value: string): string {
  const points = [...value];
  return points.length <= MAX_ECHO ? value : `${points.slice(0, MAX_ECHO - 1).join('')}…`;
}

function unknownScene(scene: string, known: readonly string[]): string {
  const families = [...new Set(known.map((id) => (id.includes('.') ? `${id.slice(0, id.indexOf('.'))}.*` : id)))];
  let listed = '';
  let shown = 0;
  for (const family of families) {
    const next = shown === 0 ? family : `${listed}, ${family}`;
    if (next.length > MAX_FAMILIES_CHARS) break;
    listed = next;
    shown += 1;
  }
  if (shown < families.length) listed = `${listed}${shown === 0 ? '' : ', '}+${families.length - shown} more`;
  return `scene "${echo(scene)}" is not a lab scene (${known.length} known: ${listed})`;
}

/**
 * @param raw          the string extras the activity passed (`labArgs`)
 * @param nonStringKeys extras the activity dropped because they were not strings (`--ei`, `--ez`, ...)
 * @param scenes       the lab's scenes, by id
 */
export function parseLabArgs(
  raw: Record<string, unknown> | null | undefined,
  nonStringKeys: readonly string[],
  scenes: Readonly<Record<string, SceneTiming>>,
): ParseResult {
  const errors: string[] = [];
  const values: Record<string, string> = {};
  const wrongType = new Set<string>();
  const typeError = (key: string) => {
    wrongType.add(key);
    errors.push(`${key} must be a string extra (--es), not another type`);
  };

  for (const key of nonStringKeys) {
    if (KEYS.includes(key)) typeError(key);
    else errors.push(`unknown key "${echo(key)}"`);
  }
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (!KEYS.includes(key)) errors.push(`unknown key "${echo(key)}"`);
    else if (typeof value !== 'string') typeError(key);
    else values[key] = value;
  }
  const missing = (key: string) => values[key] === undefined && !wrongType.has(key);

  const run = values.run;
  if (missing('run')) errors.push('run is required');
  else if (run !== undefined && !RUN.test(run)) errors.push('run must be 1-64 characters of A-Z a-z 0-9 . _ -');

  const scene = values.scene;
  let timing: SceneTiming | undefined;
  if (missing('scene')) errors.push('scene is required');
  else if (scene !== undefined) {
    if (Object.prototype.hasOwnProperty.call(scenes, scene)) timing = scenes[scene];
    else errors.push(unknownScene(scene, Object.keys(scenes)));
  }

  const clockRaw = values.clock;
  let clock: ClockMode | undefined;
  if (missing('clock')) errors.push('clock is required');
  else if (clockRaw !== undefined) {
    if ((CLOCK_MODES as readonly string[]).includes(clockRaw)) clock = clockRaw as ClockMode;
    else errors.push(`clock must be one of ${CLOCK_MODES.join(', ')}`);
  }

  // undefined: absent · null: present but not a number · number: a finite decimal
  const decimal = (key: string): number | null | undefined => {
    const v = values[key];
    if (v === undefined) return wrongType.has(key) ? null : undefined;
    // A long enough digit string passes the pattern and still becomes Infinity.
    if (!DECIMAL.test(v) || !Number.isFinite(Number(v))) {
      errors.push(`${key} must be a finite decimal number (got "${echo(v)}")`);
      return null;
    }
    return Number(v);
  };
  const t = decimal('t');
  const stepMs = decimal('stepMs');

  if (clock === 'fixed') {
    if (t === undefined) errors.push('t is required for the fixed clock');
    if (stepMs !== undefined) errors.push('stepMs is only for the stepped clock');
  } else if (clock === 'stepped') {
    if (stepMs === undefined) errors.push('stepMs is required for the stepped clock');
    else if (typeof stepMs === 'number' && !(stepMs > 0)) errors.push('stepMs must be > 0');
    // A step of a whole period or more lands on the same instant every time: a sweep would prove nothing.
    else if (typeof stepMs === 'number' && timing && !(stepMs < timing.periodMs)) errors.push(`stepMs must be < ${timing.periodMs}`);
  } else if (clock === 'realtime') {
    if (t !== undefined) errors.push('t is not taken by the realtime clock');
    if (stepMs !== undefined) errors.push('stepMs is only for the stepped clock');
  }
  if (typeof t === 'number' && timing && clock !== 'realtime' && !(t >= 0 && t < timing.periodMs)) {
    errors.push(`t must be in [0, ${timing.periodMs})`);
  }

  let frames = DEFAULT_FRAMES;
  const framesRaw = values.frames;
  if (framesRaw !== undefined) {
    const n = Number(framesRaw);
    if (!FRAMES.test(framesRaw) || n < 1 || n > MAX_FRAMES) errors.push(`frames must be an integer from 1 to ${MAX_FRAMES}`);
    else frames = n;
  }

  const stall = decimal('stall');
  if (typeof stall === 'number' && !(stall >= 0 && stall <= STALL_MAX)) errors.push(`stall must be in [0, ${STALL_MAX}]`);
  const beadTimeScale = decimal('beadTimeScale');
  if (typeof beadTimeScale === 'number' && !(beadTimeScale >= 1 && beadTimeScale <= TIME_SCALE_MAX)) errors.push(`beadTimeScale must be in [1, ${TIME_SCALE_MAX}]`);

  const dirRaw = values.dir;
  let dir: LabDirection | undefined;
  if (dirRaw !== undefined) {
    if ((LAB_DIRECTIONS as readonly string[]).includes(dirRaw)) dir = dirRaw as LabDirection;
    else errors.push(`dir must be ${LAB_DIRECTIONS.join(' or ')} (got "${echo(dirRaw)}")`);
  }

  if (errors.length > 0 || run === undefined || scene === undefined || clock === undefined) {
    return { ok: false, run: run !== undefined && RUN.test(run) ? run : null, errors };
  }
  return {
    ok: true,
    params: {
      run, scene, clock, t: typeof t === 'number' ? t : 0, stepMs: typeof stepMs === 'number' ? stepMs : 0, frames,
      ...(typeof stall === 'number' ? { stall } : {}),
      ...(typeof beadTimeScale === 'number' ? { beadTimeScale } : {}),
      ...(dir !== undefined ? { dir } : {}),
    },
  };
}
