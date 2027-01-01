// Source guards for the native lifecycle (resilience review of #381). The Kotlin unit tests run on the JVM
// without Robolectric, so the shapes that crash or lose work on a device are pinned here as source rules.
import * as fs from 'fs';
import * as path from 'path';

const JAVA = path.resolve(__dirname, '../../android/app/src/main/java/com/kokonadahealth');
const read = (rel: string) => fs.readFileSync(path.join(JAVA, rel), 'utf8');
const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

describe('RA-1: stop then start must not crash the app', () => {
  it('no bare stopSelf() in SetService: every stop names a startId', () => {
    // A bare stopSelf() after a STOP brings the service down although a START is already queued; that START
    // then never reaches startForeground and Android kills the app (ForegroundServiceDidNotStartInTimeException).
    expect(strip(read('background/SetService.kt')).match(/\bstopSelf\s*\(\s*\)/g) ?? []).toEqual([]);
  });
  it('SetService stops through stopSelfResult(startId)', () => {
    expect(strip(read('background/SetService.kt'))).toMatch(/stopSelfResult\s*\(/);
  });
});

describe('RA-7: the outbox worker never fails the work on an exception', () => {
  it('doWork catches and retries', () => {
    expect(strip(read('outbox/OutboxWorker.kt'))).toMatch(
      /catch\s*\(\s*\w+\s*:\s*(Exception|Throwable)\s*\)\s*\{?[^}]*Result\.retry\(\)/,
    );
  });
});

describe('RA-8: a store failure never rejects a promise the facade ignores', () => {
  it('each store-touching @ReactMethod is wrapped', () => {
    const src = strip(read('outbox/OutboxModule.kt'));
    const methods = [...src.matchAll(/@ReactMethod\s+fun\s+(\w+)\([^)]*\)\s*\{([\s\S]*?)\n  \}/g)].filter((m) =>
      /Outbox\.store\(/.test(m[2]),
    );
    expect(methods.length).toBeGreaterThanOrEqual(5);
    expect(methods.filter((m) => !/\btry\s*\{|runCatching\s*\{/.test(m[2])).map((m) => m[1])).toEqual([]);
  });
});

describe('RA-22: a removed device lock is never discarded', () => {
  it('every watch.observe(...) in AppLockModule has its answer used (an if or an assignment)', () => {
    const lines = strip(read('security/AppLockModule.kt')).split('\n').filter((l) => /watch\.observe\(/.test(l));
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines.filter((l) => !/(\bif\s*\(|=)[^\n]*watch\.observe\(/.test(l))).toEqual([]);
  });
  it('the resume and the pause both observe through the one reporting function', () => {
    const src = strip(read('security/AppLockModule.kt'));
    expect(src).toMatch(/override\s+fun\s+onHostResume\s*\(\s*\)\s*\{\s*observeDeviceLock\(\)\s*\}/);
    expect(src).toMatch(/override\s+fun\s+onHostPause\s*\(\s*\)\s*\{\s*observeDeviceLock\(\)\s*\}/);
  });
});

describe('MB-860: a queue that could not be read is not an empty one', () => {
  it('list rejects when the store throws; the facade answers it (Outbox.read is null, Outbox.list is [])', () => {
    const body = /fun list\([\s\S]*?\n  \}/.exec(strip(read('outbox/OutboxModule.kt')))![0];
    expect(body).toMatch(/catch \(e: Exception\) \{\s*return promise\.reject\(/);
  });
});
