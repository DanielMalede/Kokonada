// The one import path other tracks use: every component, the provider, the surface and the helpers a screen needs.
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaMock').skiaMock());
import * as pg from '../index';

describe('the Pebble & Glass barrel', () => {
  it.each([
    'PGProvider', 'usePG', 'PaletteScope', 'PGText', 'Pressable48', 'PrimaryScope', 'PrimaryButton', 'SecondaryButton', 'QuietButton',
    'Chip', 'Segmented', 'StepBar', 'Toggle', 'Sheet', 'ErasureDialog', 'Plate', 'TabBar', 'ProgressBar', 'RangeText',
    'GlassPanel', 'InkCanvas', 'ScreenSurface', 'ComponentGallery', 'PEBBLE', 'readMood', 'neutralPalette', 'motionPlan',
    'createSplashController',
  ])('exports %s', (name) => {
    expect((pg as Record<string, unknown>)[name]).toBeDefined();
  });

  it('exports no haptic that vibrates: the shim is the only one, and it is a no-op', () => {
    expect(Object.keys(pg).filter((k) => /vibrat/i.test(k))).toEqual([]);
  });
});
