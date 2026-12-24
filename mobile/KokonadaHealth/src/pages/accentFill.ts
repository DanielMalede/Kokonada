// The fill of a bar in the mood's colours (prototype `data-accbg`, L700: `linear-gradient(270deg, p, a)`), the one the playing progress bar and
// the receipt's bars use. `backgroundColor` stays as the colour a renderer without gradients draws.
import type { ViewStyle } from 'react-native';

export const ACCENT_ANGLE = '270deg';

export function accentFill(tri: { p: string; a: string }): ViewStyle {
  return {
    backgroundColor: tri.a,
    experimental_backgroundImage: [{ type: 'linear-gradient', direction: ACCENT_ANGLE, colorStops: [{ color: tri.p }, { color: tri.a }] }],
  } as ViewStyle;
}
