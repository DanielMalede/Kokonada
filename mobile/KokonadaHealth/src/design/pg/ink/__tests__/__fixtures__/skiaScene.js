// Draws a tree of Skia elements in CanvasKit, outside any view: Skia's own reconciler over its static container. The two native
// parts it would load (the JSI install and the on-screen container) are replaced here, once, for every test that needs them.
jest.mock('@shopify/react-native-skia/lib/module/skia/NativeSetup', () => ({}));
jest.mock('@shopify/react-native-skia/lib/module/sksg/Container', () => {
  const { StaticContainer } = jest.requireActual('@shopify/react-native-skia/lib/module/sksg/StaticContainer');
  return { createContainer: (skia, id) => new StaticContainer(skia, id) };
});
const { SkiaSGRoot } = require('@shopify/react-native-skia/lib/module/sksg/Reconciler');
module.exports = { SkiaSGRoot };
