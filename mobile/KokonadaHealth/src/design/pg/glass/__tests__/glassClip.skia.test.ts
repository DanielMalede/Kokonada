// The one clip every blurred tile shares, in real Skia: inside each tile and nowhere else, corners and scroll included.
import { Skia } from '@shopify/react-native-skia';
import { glassClip, type ClipSkia } from '../glassModel';

const skia = Skia as unknown as ClipSkia;
const link = { value: 40 };
const tiles = [
  { x: 20, y: 100, width: 200, height: 60, radius: 20, offset: null },
  { x: 20, y: 300, width: 200, height: 60, radius: 20, clipTop: 250, clipBottom: 600, offset: link },
];
describe('glassClip', () => {
  it('holds each tile where it is now', () => {
    const p = glassClip(skia, tiles);
    expect(p.contains(120, 130)).toBe(true);
    expect(p.contains(120, 262)).toBe(true); // 300 - 40
    expect(p.contains(120, 325)).toBe(false); // where it was before the scroll
    expect(p.contains(120, 200)).toBe(false); // between the tiles
  });
  it('is rounded: the corner of the box is outside', () => {
    expect(glassClip(skia, tiles).contains(22, 102)).toBe(false);
    expect(glassClip(skia, tiles).contains(22, 130)).toBe(true);
  });
  it('is empty when every tile scrolled away, so nothing is blurred', () => {
    expect(glassClip(skia, [{ ...tiles[1], offset: { value: 500 } }]).contains(120, 262)).toBe(false);
  });
});
