import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BREATH_OPACITY } from '../../../src/experience/aura/breath';
import { PEBBLE } from '../../../src/design/pg/tokens/pebble.generated';

// The bootsplash is the FIRST frame of the brand — the OS draws it before React mounts. These
// read the REAL on-disk native files (not a mock): the splash must fill with the abyss (#060B11)
// and the source logo must be the Aurora Seed with its bloom baked at the breath's REST opacity,
// so the OS still-frame hands off to the RN Splash's breath with no jump.

const ROOT = path.resolve(__dirname, '../../..'); // mobile/KokonadaHealth
const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8');

describe('bootsplash — the abyss still-frame', () => {
  it('fills the OS splash with the abyss background #060B11 (not the old placeholder)', () => {
    const colors = read('android/app/src/main/res/values/colors.xml');
    expect(colors).toMatch(/<color name="bootsplash_background">#060B11<\/color>/i);
  });

  // Design round 3 (UI-703): the system splash image is the app's pebble at rest, as the prototype's splash scene draws it
  // (prototype.html L388 SCN splash [195, 422, 80]; dev-spec "אייקון ומסך הפתיחה של המערכת"), no longer the Aurora Seed's bloom.
  it('the source logo is the pebble (160 dp in a 240 dp canvas), the day one and the night one, not the old Aurora Seed bloom', () => {
    const svg = read('assets/bootsplash/logo.svg');
    expect(svg).not.toContain('>K<');
    expect(svg).not.toContain(`stop-opacity="${BREATH_OPACITY.rest}"`);
    const dims = (p: string) => { const b = readFileSync(path.join(ROOT, p)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
    expect(dims('assets/bootsplash/logo.png')).toEqual([240, 240]);
    expect(dims('assets/bootsplash/dark-logo.png')).toEqual([240, 240]);
    expect(dims('assets/bootsplash/logo@4x.png')).toEqual([960, 960]);
    expect(JSON.parse(read('assets/bootsplash/manifest.json')).logo).toEqual({ width: 240, height: 240 });
  });

  it('every density of the splash image exists for day and for night, at 240 dp', () => {
    for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
      for (const dir of [`drawable-${d}`, `drawable-night-${d}`]) {
        const b = readFileSync(path.join(ROOT, `android/app/src/main/res/${dir}/bootsplash_logo.png`));
        expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([240 * k, 240 * k]);
      }
    }
  });

  // Android 12 and later show the icon inside a circle of 160 dp when the icon has a background colour (dev-spec): the ground's own.
  it('from Android 12 the icon background is the ground colour, so the system shows the 160 dp pebble and no disc', () => {
    expect(read('android/app/src/main/res/values-v31/styles.xml')).toMatch(/windowSplashScreenIconBackgroundColor">@color\/bootsplash_background</);
  });
});

// OPEN-7: the system splash is drawn in the face the phone is in, before React mounts: the night ground in a dark phone and
// the day ground in a light one, the same two colours the app's own grounds are (the contract's themes.night.ground and
// themes.day.ground). The abyss colour in values/colors.xml above is the pinned v1 fallback (QA-118 pin bootsplash-one-face,
// which can only be retired by a RETIRE entry citing a decided DEC that is not on this branch yet): no phone reaches it,
// because every phone is either night or notnight.
describe('bootsplash, the Pebble & Glass face of the phone (OPEN-7)', () => {
  const ground = (theme: 'night' | 'day') => PEBBLE.themes[theme].ground.hex;
  const colourOf = (p: string) => /<color name="bootsplash_background">(#[0-9a-fA-F]{6})<\/color>/.exec(read(p))?.[1].toLowerCase();

  it('a dark phone gets #030C15, the night ground', () => {
    expect(ground('night').toLowerCase()).toBe('#030c15');
    expect(colourOf('android/app/src/main/res/values-night/colors.xml')).toBe('#030c15');
  });

  it('a light phone gets #F3F6FA, the day ground', () => {
    expect(ground('day').toLowerCase()).toBe('#f3f6fa');
    expect(colourOf('android/app/src/main/res/values-notnight/colors.xml')).toBe('#f3f6fa');
  });

  it('the boot theme reads the one colour name, so the qualifier chooses', () => {
    expect(read('android/app/src/main/res/values/styles.xml')).toMatch(/bootSplashBackground">@color\/bootsplash_background</);
  });
});
