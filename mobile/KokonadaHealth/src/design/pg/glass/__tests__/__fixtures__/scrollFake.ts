// Reanimated for the tests that scroll a list of glass. Not a test file. React Native's jest ScrollView drops innerViewRef; the real one
// puts it on the view around the content (ScrollView.js:1738), which is named here `<the list's testID>.content`.
export function reanimatedWithScroll() {
  const R = require('react');
  const RN = require('react-native');
  const ScrollView = R.forwardRef(({ innerViewRef, children, ...props }: Record<string, unknown>, ref: unknown) =>
    R.createElement(RN.ScrollView, { ...props, ref }, R.createElement(RN.View, { ref: innerViewRef, testID: `${String(props.testID)}.content` }, children)));
  return {
    ...require('../../../ink/__tests__/__fixtures__/reanimatedFake'),
    __esModule: true,
    default: { View: RN.View, ScrollView },
    View: RN.View,
    ScrollView,
    Easing: { bezier: () => (t: number) => t },
    useAnimatedStyle: (fn: () => unknown) => fn(),
    useAnimatedScrollHandler: (fn: (e: unknown) => void) => (e: { nativeEvent: unknown }) => fn(e.nativeEvent),
    // An entrance is over at once.
    withTiming: (to: number, _how: unknown, finish?: (done: boolean) => void) => { finish?.(true); return to; },
  };
}
