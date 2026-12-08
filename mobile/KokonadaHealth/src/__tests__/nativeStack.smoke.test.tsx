import React from 'react';
import { View } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

// B1 P1 charter §5 D0 (S1): @react-navigation/native-stack on the 7.x line that matches @react-navigation/native,
// with one copy each of native and elements, renders a screen over react-native-screens 4.x.

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const Stack = createNativeStackNavigator();
const First = () => React.createElement(View, { testID: 'stack-first' });

describe('S1 · the native stack', () => {
  it('one copy each of native and elements, shared with bottom-tabs', () => {
    const from = (pkg: string) => require.resolve(`${pkg}/package.json`, { paths: [require.resolve('@react-navigation/native-stack')] });
    const fromTabs = (pkg: string) => require.resolve(`${pkg}/package.json`, { paths: [require.resolve('@react-navigation/bottom-tabs')] });
    expect(from('@react-navigation/native')).toBe(fromTabs('@react-navigation/native'));
    expect(from('@react-navigation/elements')).toBe(fromTabs('@react-navigation/elements'));
    expect(require('@react-navigation/native-stack/package.json').version.split('.')[0]).toBe(require('@react-navigation/native/package.json').version.split('.')[0]);
    expect(require('react-native-screens/package.json').version.split('.')[0]).toBe('4');
  });

  it('renders its first screen', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <NavigationContainer>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name="first" component={First} />
            </Stack.Navigator>
          </NavigationContainer>
        </SafeAreaProvider>,
      );
    });
    await ReactTestRenderer.act(async () => {});
    expect(tree.root.findAllByProps({ testID: 'stack-first' }).length).toBeGreaterThan(0);
    await ReactTestRenderer.act(async () => { tree.unmount(); });
  });
});
