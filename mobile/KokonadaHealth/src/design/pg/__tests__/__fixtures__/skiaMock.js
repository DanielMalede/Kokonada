// A headless stand-in for @shopify/react-native-skia in the unit project: every element the Pebble & Glass canvas draws is
// a host element named for it, carrying its props, so a test can read what the canvas was told to draw. The real drawing
// is checked by the Skia project (CanvasKit) and on the emulator.
const React = require('react');

const element = (name) => {
  const Component = ({ children, ...props }) => React.createElement(name, props, children);
  Component.displayName = name;
  return Component;
};

const names = ['Canvas', 'Group', 'Circle', 'Blur', 'RadialGradient', 'LinearGradient', 'Fill', 'Rect', 'RoundedRect', 'BackdropFilter', 'ColorMatrix', 'Path'];

function skiaMock() {
  const mock = { vec: (x, y) => ({ x, y }), rect: (x, y, width, height) => ({ x, y, width, height }), rrect: (r, rx, ry) => ({ rect: r, rx, ry }), useClock: () => ({ value: 0 }) };
  for (const name of names) mock[name] = element(name);
  return mock;
}

module.exports = { skiaMock };
