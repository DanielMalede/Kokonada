// mobile/KokonadaHealth/src/__tests__/shadow.nativeLifecycleWiring.test.ts
import * as fs from 'fs';
import * as path from 'path';
const JAVA = path.resolve(__dirname, '../../android/app/src/main/java/com/kokonadahealth');
const read = (rel: string) => fs.readFileSync(path.join(JAVA, rel), 'utf8');
const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
function body(src: string, header: RegExp): string {
  const m = header.exec(src); if (!m) return '';
  const open = src.indexOf('{', m.index + m[0].length - 1); if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) return src.slice(open + 1, i); }
  return '';
}
const SET = strip(read('background/SetService.kt'));
const START = body(SET, /override\s+fun\s+onStartCommand\s*\([^)]*\)\s*:\s*Int\s*\{/);
const FINISH = body(SET, /private\s+fun\s+finish\s*\([^)]*\)\s*\{/);
const DESTROY = body(SET, /override\s+fun\s+onDestroy\s*\(\s*\)\s*\{/);
describe('RA-21: SetService wiring', () => {
  it('finds the bodies it guards', () => { expect(START.length).toBeGreaterThan(0); expect(FINISH.length).toBeGreaterThan(0); expect(DESTROY.length).toBeGreaterThan(0); });
  it('onStartCommand notes its start id before anything else', () => { expect(START.trim()).toMatch(/^stopper\.noteStart\(\s*startId\s*\)/); });
  it('the stopper is bound to stopSelfResult with the id it is given', () => { expect(SET).toMatch(/ServiceStopper\s*\{\s*(\w+)\s*->\s*stopSelfResult\(\s*\1\s*\)\s*\}/); });
  it('never stops itself through stopService', () => { expect(SET.match(/\bstopService\s*\(/g) ?? []).toEqual([]); });
  it('the START branch arms the strap grace after the late-settle check', () => { const late = START.indexOf('Settle.LATE'); const arm = START.indexOf('armStrapGrace()'); expect(late).toBeGreaterThan(-1); expect(arm).toBeGreaterThan(late); });
  it('onDestroy reports a running service through SetLifetime.onDestroyed before clearing running', () => { const report = DESTROY.indexOf('SetLifetime.onDestroyed(SetState.running)'); const clear = DESTROY.indexOf('SetState.running = false'); expect(report).toBeGreaterThan(-1); expect(clear).toBeGreaterThan(report); });
});
describe('RA-21: AppLock keeps the device-lock state across process deaths', () => {
  it('AppLockModule observes through DeviceLockWatch backed by SharedPreferences', () => { const src = strip(read('security/AppLockModule.kt')); expect(src).toMatch(/DeviceLockWatch\s*\(/); expect(src).toMatch(/getSharedPreferences\s*\(/); });
});
describe('RA-19: a stopped service never lingers, and reports its stop once', () => {
  it('REFRESH and OFFER_POSTED reaching a stopped service stop it by their start id', () => { expect(START).toMatch(/ACTION_REFRESH\s*->[^\n]*stopper\.stop\(\s*startId\s*\)/); expect(START).toMatch(/ACTION_OFFER_POSTED\s*->[^\n]*stopper\.stop\(\s*startId\s*\)/); });
  it('finish emits serviceStopped only when the service was running', () => { const emit = FINISH.indexOf('"serviceStopped"'); const gate = FINISH.search(/(val\s+\w+\s*=\s*SetState\.running|if\s*\(\s*!?\s*(SetState\.running|\w+)\s*\))/); expect(emit).toBeGreaterThan(-1); expect(gate).toBeGreaterThan(-1); expect(gate).toBeLessThan(emit); });
});
describe('RA-17: an unreadable report survives a process with no React instance', () => {
  it('OutboxModule hands JS the pending unreadable reports', () => { expect(strip(read('outbox/OutboxModule.kt'))).toMatch(/@ReactMethod\s+fun\s+takeUnreadable\s*\(/); });
});
