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

  it('the source logo is the Aurora Seed with its bloom baked at the breath REST opacity', () => {
    const svg = read('assets/bootsplash/logo.svg');
    expect(svg).toContain('radialGradient'); // it is the bloom mark, not the old "K" glyph
    expect(svg).toContain(`stop-opacity="${BREATH_OPACITY.rest}"`); // baked at rest (the seam)
    expect(svg).not.toContain('>K<'); // the old placeholder text glyph is gone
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
