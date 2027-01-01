import fs from 'fs';
import path from 'path';

// KokonadaConnectivity reads which network is the default and whether the system validated it. That is a
// normal permission (no prompt). It is declared in the app's own manifest, and the app asks for nothing
// louder than it had: no vibration, no exact alarm, no wake lock, no network-change or Wi-Fi-state reads.
const read = (rel: string) =>
  fs.readFileSync(path.join(__dirname, rel), 'utf8').replace(/\r\n/g, '\n');
const manifest = read('../../../android/app/src/main/AndroidManifest.xml');
const declared = Array.from(manifest.matchAll(/<uses-permission\s+android:name="([^"]+)"/g)).map((m) => m[1]);

describe('the app manifest and the network-state permission', () => {
  it('declares ACCESS_NETWORK_STATE itself, not only through a library', () => {
    expect(declared).toContain('android.permission.ACCESS_NETWORK_STATE');
  });

  it('asks for no louder permission with it: no vibration, exact alarm, wake lock, Wi-Fi or network-change', () => {
    for (const p of ['VIBRATE', 'SCHEDULE_EXACT_ALARM', 'USE_EXACT_ALARM', 'WAKE_LOCK', 'ACCESS_WIFI_STATE',
      'CHANGE_NETWORK_STATE', 'CHANGE_WIFI_STATE', 'READ_PHONE_STATE', 'ACCESS_COARSE_LOCATION']) {
      expect(declared).not.toContain(`android.permission.${p}`);
    }
  });

  it('is on the release allow-list of the merged manifest', () => {
    const allow = read('../../../scripts/lab/uploadPermissions.mjs');
    expect(allow).toContain("P('ACCESS_NETWORK_STATE')");
  });
});
