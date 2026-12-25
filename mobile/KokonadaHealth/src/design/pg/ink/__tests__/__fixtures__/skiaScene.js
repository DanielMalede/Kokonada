/* global globalThis */
// Draws a tree of Skia elements in CanvasKit, outside any view: Skia's own reconciler over its static container. The two native
// parts it would load (the JSI install and the on-screen container) are replaced here, once, for every test that needs them.
jest.mock('@shopify/react-native-skia/lib/module/skia/NativeSetup', () => ({}));
jest.mock('@shopify/react-native-skia/lib/module/sksg/Container', () => {
  const { StaticContainer } = jest.requireActual('@shopify/react-native-skia/lib/module/sksg/StaticContainer');
  return { createContainer: (skia, id) => new StaticContainer(skia, id) };
});
const { SkiaSGRoot } = require('@shopify/react-native-skia/lib/module/sksg/Reconciler');

// CanvasKit lives in its own realm here and reads a gradient's colours with instanceof, which arrays of the test's realm fail
// (on a device JSI takes them as they are). At its own door only, they are re-homed into its realm; no value changes.
const ck = globalThis.CanvasKit;
const Home = ck.HEAPF32.constructor;
const COLOURS_AT = { MakeLinearGradient: 2, MakeRadialGradient: 2, MakeTwoPointConicalGradient: 4 };
for (const [name, at] of Object.entries(COLOURS_AT)) {
  const make = ck.Shader[name].bind(ck.Shader);
  ck.Shader[name] = (...args) => make(...args.map((a, i) => (i === at && Array.isArray(a) ? Home.from(a.flatMap((c) => Array.from(c))) : a)));
}

module.exports = { SkiaSGRoot };
