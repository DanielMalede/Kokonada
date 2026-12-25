// The one rule for the ink of the words on the pebble (prototype :552, :700), used by the board, the body reading and You.
import { SW } from '../../__tests__/__fixtures__/swatches';
import { INK, WHITE } from '../paint';
import { pebbleInk, rgbOf } from '../pebbleInk';

const LIGHT = { p: SW.WHITE, a: SW.WHITE };
const DEEP = { p: SW.NAVY, a: SW.SLATE };

describe('the ink of the words on the pebble', () => {
  it('a clear pebble leaves the screen its own text colour', () => {
    expect(pebbleInk(LIGHT, true, false)).toBeUndefined();
    expect(pebbleInk(DEEP, false, false)).toBeUndefined();
  });
  it('is dark on a light pebble and white on a deep one at night', () => {
    expect(pebbleInk(LIGHT, false, true)).toBe(INK);
    expect(pebbleInk(DEEP, false, true)).toBe(WHITE);
  });
  it('by day the pebble is mixed towards white, so a deep mood takes dark ink there', () => {
    expect(pebbleInk(DEEP, true, true)).toBe(INK);
  });
  it('a value that is no colour never throws', () => {
    expect(rgbOf('not a colour')).toEqual([225, 238, 242]);
  });
});
