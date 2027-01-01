// A headless stand-in for @shopify/react-native-skia in the unit project: every element the Pebble & Glass canvas draws is
// a host element named for it, carrying its props, so a test can read what the canvas was told to draw. The real drawing
// is checked by the Skia project (CanvasKit) and on the emulator.
const React = require('react');

const element = (name) => {
  const Component = ({ children, ...props }) => React.createElement(name, props, children);
  Component.displayName = name;
  return Component;
};

const names = ['Canvas', 'Group', 'Circle', 'Blur', 'RadialGradient', 'LinearGradient', 'Fill', 'Rect', 'RoundedRect', 'BackdropFilter', 'ColorMatrix', 'Path', 'Image', 'Oval', 'TwoPointConicalGradient', 'RuntimeShader'];

function skiaMock() {
  const mock = { vec: (x, y) => ({ x, y }), rect: (x, y, width, height) => ({ x, y, width, height }), rrect: (r, rx, ry) => ({ rect: r, rx, ry }), useClock: () => ({ value: 0 }), Skia: { PathBuilder: { Make: () => { const rrects = []; return { addRRect(r) { rrects.push(r); }, build: () => ({ rrects }) }; } }, RuntimeEffect: { Make: () => null }, Surface: { Make: () => null, MakeOffscreen: () => null }, Paint: () => ({ setDither() {}, setShader() {} }) }, FilterMode: { Nearest: 0, Linear: 1 }, MipmapMode: { None: 0, Nearest: 1, Linear: 2 } };
  for (const name of names) mock[name] = element(name);
  return mock;
}

module.exports = { skiaMock };
