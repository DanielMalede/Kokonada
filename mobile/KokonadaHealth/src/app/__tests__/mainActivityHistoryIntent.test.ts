/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../../testing/guards/productionImports';

// LA (B1 P1 charter §2 Native): MainActivity clears the intent's data on a launch from history, before
// React Native reads it (super.onCreate, Linking.getInitialURL), so Recents never replays an old deep link
// (an OAuth return). A source pin: the device proof (a link, then am kill, then Recents) is owed at the
// cutover's G11e on the real activity (RA-14).

const SOURCE = fs.readFileSync(path.join(APP_ROOT, 'android/app/src/main/java/com/kokonadahealth/MainActivity.kt'), 'utf8');
const onCreate = SOURCE.slice(SOURCE.indexOf('override fun onCreate'), SOURCE.indexOf('override fun onConfigurationChanged'));

describe('LA · MainActivity history-intent clear', () => {
  it('tests FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY and drops the data', () => {
    expect(SOURCE).toMatch(/Intent\.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY/);
    expect(SOURCE).toMatch(/fun isHistoryLaunch\(flags: Int\): Boolean/);
    expect(SOURCE).toMatch(/\.data\s*=\s*null/);
  });

  it('runs before super.onCreate, so React Native never sees the stale data', () => {
    const clear = onCreate.indexOf('clearHistoryLaunchData(');
    const sup = onCreate.indexOf('super.onCreate(');
    expect(clear).toBeGreaterThan(-1);
    expect(clear).toBeLessThan(sup);
  });
});
