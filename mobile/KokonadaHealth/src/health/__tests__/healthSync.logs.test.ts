// MB-634 (SP-12): the health sync's log. A release build writes nothing: not how many readings the person has, not how
// many the server took, not a library's error text. A debug build never writes the error text either.
import { syncMedicalProfile } from '../healthSync';
import { createPlaybackFailureReporter } from '../../experience/playback/playbackFailureReporter';

const MARKER = 'marker-7f3a';
const HISTORY = {
  heartRate: [{ samples: [{ time: 't1', beatsPerMinute: 70 }] }],
  hrv: [], sleep: [],
  restingHeartRate: [{ time: 't3', beatsPerMinute: 52 }],
};
const g = globalThis as unknown as { __DEV__: boolean };
const dev = g.__DEV__;
const METHODS = ['log', 'warn', 'error', 'info', 'debug'] as const;
let written: string[] = [];

beforeEach(() => {
  written = [];
  METHODS.forEach((k) => jest.spyOn(console, k).mockImplementation((...a: unknown[]) => { written.push(a.map(String).join(' ')); }));
});
afterEach(() => { g.__DEV__ = dev; jest.restoreAllMocks(); });

const sync = (upload: () => Promise<{ accepted: number; inserted: number }>) => syncMedicalProfile({
  getUserId: () => 'a'.repeat(24), allowed: () => true, granted: async () => [{ recordType: 'HeartRate' }],
  fetch: async () => HISTORY, upload, minIntervalMs: 0,
});
const fails = async () => { throw new Error(MARKER); };

it('a release build: a sync that works and one that fails write nothing at all', async () => {
  g.__DEV__ = false;
  expect((await sync(async () => ({ accepted: 2, inserted: 2 }))).synced).toBe(true);
  expect((await sync(fails)).reason).toBe('error');
  expect(written).toEqual([]);
});

it('a debug build says which half failed, never the error text', async () => {
  g.__DEV__ = true;
  await sync(fails);
  expect(written.join('\n')).toContain('upload_failed');
  expect(written.join('\n')).not.toContain(MARKER);
});

it('a song that failed to play is reported to the server and not to the log', () => {
  const post = jest.fn(async () => ({ ok: true }));
  for (const on of [false, true]) {
    g.__DEV__ = on;
    createPlaybackFailureReporter({ post: post as never })(MARKER);
  }
  expect(post).toHaveBeenCalledTimes(2);
  expect(written.join('\n')).not.toContain(MARKER);
});
