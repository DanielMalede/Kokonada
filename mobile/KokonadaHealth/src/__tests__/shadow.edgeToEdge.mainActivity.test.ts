// RA-4 (PR349_resilience_ship_90a2acb): the exact logic of MainActivity.onConfigurationChanged, not just the
// presence of its tokens. Each assertion fails under one mutation the token guard let through. The device
// proof stays with the emulator captures (RA-1).
import * as fs from 'fs';
import * as path from 'path';

const ANDROID = path.join(__dirname, '..', '..', 'android');
const activity = fs.readFileSync(path.join(ANDROID, 'app', 'src', 'main', 'java', 'com', 'kokonadahealth', 'MainActivity.kt'), 'utf8').replace(/\r\n/g, '\n');
const body = activity.match(/override fun onConfigurationChanged\([\s\S]*?\n  }\n/)?.[0] ?? '';
const windowUtil = fs.readFileSync(path.join(__dirname, '..', '..', 'node_modules', 'react-native', 'ReactAndroid', 'src', 'main', 'java', 'com', 'facebook', 'react', 'views', 'view', 'WindowUtil.kt'), 'utf8');

describe('RA-4: MainActivity.onConfigurationChanged, exact logic', () => {
  it('the light face is "night is not YES", the same rule as RN UiModeUtils and the values/values-night choice', () => {
    expect(body).toMatch(/\(newConfig\.uiMode and Configuration\.UI_MODE_NIGHT_MASK\)\s*!=\s*Configuration\.UI_MODE_NIGHT_YES/);
  });
  it('both icon appearances take lightFace, not its negation', () => {
    expect(body).toMatch(/isAppearanceLightStatusBars\s*=\s*lightFace\b/);
    expect(body).toMatch(/isAppearanceLightNavigationBars\s*=\s*lightFace\b/);
    expect(body).not.toMatch(/=\s*!lightFace/);
  });
  it('the scrim is repainted only below API 29, light scrim on the light face', () => {
    expect(body).toMatch(/Build\.VERSION\.SDK_INT\s*<\s*Build\.VERSION_CODES\.Q\s*\)/);
    expect(body).toMatch(/window\.navigationBarColor\s*=\s*if \(lightFace\) LIGHT_NAV_SCRIM else DARK_NAV_SCRIM/);
  });
  it('the scrims equal React Native\'s own WindowUtil values', () => {
    const rn = (name: string) => windowUtil.match(new RegExp(`${name}\\s*=\\s*Color\\.argb\\(([^)]+)\\)`))?.[1].replace(/\s/g, '').toLowerCase();
    const ours = (name: string) => activity.match(new RegExp(`${name}: Int = Color\\.argb\\(([^)]+)\\)`))?.[1].replace(/\s/g, '').toLowerCase();
    expect(rn('LightNavigationBarColor')).toBeDefined();
    expect(rn('DarkNavigationBarColor')).toBeDefined();
    expect(ours('LIGHT_NAV_SCRIM')).toBe(rn('LightNavigationBarColor'));
    expect(ours('DARK_NAV_SCRIM')).toBe(rn('DarkNavigationBarColor'));
  });
});
