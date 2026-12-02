// #334 resilience audit: RA-1 (the PagerDots crossfade direction), RA-3 (StatusMark fails quiet in a release build),
// RA-5 (ProgressText turning inline mid-delay). Stateful fakes only; loopback-free, no environment reads.
import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../design/v2/tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../design/v2/tokens/tokens.generated.ts';
import { PagerDots, type PagerDotsProps } from '../design/v2/components/PagerDots/PagerDots.tsx';
import { ProgressText, type ProgressTextProps } from '../design/v2/components/ProgressText/ProgressText.tsx';
import { StatusMark } from '../design/v2/components/StatusMark/StatusMark.tsx';

jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const RNView = require('react-native').View;
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    useSharedValue: (initial: number) => {
      const ref = useRef(null as null | { value: number });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useAnimatedStyle: (updater: () => Record<string, unknown>) => {
      const live = {};
      for (const key of Object.keys(updater())) Object.defineProperty(live, key, { enumerable: true, get: () => updater()[key] });
      return live;
    },
    withTiming: (toValue: number) => toValue,
    Easing: { bezier: () => (t: number) => t },
  };
});

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const wrap = (el: React.ReactElement) => React.createElement(DirectionProvider, { direction: 'abyss', face: 'dark' }, el);

// A fade that lands on its value after its duration on the fake clock, then reports finished; stop() cancels it.
function installTiming() {
  jest.spyOn(Animated, 'timing').mockImplementation((value, config) => {
    let handle: ReturnType<typeof setTimeout> | null = null;
    return {
      start: (cb?: (r: { finished: boolean }) => void) => {
        handle = setTimeout(() => {
          handle = null;
          (value as Animated.Value).setValue(config.toValue as number);
          cb?.({ finished: true });
        }, config.duration);
      },
      stop: () => {
        if (handle !== null) {
          clearTimeout(handle);
          handle = null;
        }
      },
      reset: () => undefined,
    } as unknown as Animated.CompositeAnimation;
  });
}

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('RA-1: the new step fades in and the old step fades out, never the reverse', () => {
  it('just after a step change the new row is at 0 and the old at 1; after motion.respond, the new at 1 and the old at 0', () => {
    jest.useFakeTimers();
    installTiming();
    const props = (index: number, label: string): PagerDotsProps => ({ count: 3, index, label, tier: 'full' });
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(wrap(React.createElement(PagerDots, props(0, 'a'))));
    });
    act(() => r.update(wrap(React.createElement(PagerDots, props(1, 'b')))));
    const op = (id: string) => flat(r.root.find((n) => isHost(n) && n.props.testID === id)).opacity;
    // A label change re-renders without a new step, so the host reads the values' current state.
    act(() => r.update(wrap(React.createElement(PagerDots, props(1, 'b2')))));
    expect([op('pagerDots.row'), op('pagerDots.row.out')]).toEqual([0, 1]);
    act(() => jest.advanceTimersByTime(BASE.motion.respond.duration + 1));
    act(() => r.update(wrap(React.createElement(PagerDots, props(1, 'b3')))));
    expect([op('pagerDots.row'), op('pagerDots.row.out')]).toEqual([1, 0]);
    expect(flat(r.root.find((n) => isHost(n) && n.props.testID === 'pagerDots.dot.1')).width).toBe(DIRECTIONS.abyss.pager.activeWidth);
    act(() => r.unmount());
  });
});

describe('RA-3: a StatusMark kind no glyph maps draws nothing in a release build (R8: the words carry the state)', () => {
  it('no throw and no node when __DEV__ is false', () => {
    const g = global as unknown as { __DEV__: boolean };
    const was = g.__DEV__;
    g.__DEV__ = false;
    try {
      let r!: ReactTestRenderer.ReactTestRenderer;
      expect(() =>
        act(() => {
          r = ReactTestRenderer.create(wrap(React.createElement(StatusMark, { kind: 'success', size: 's' } as never)));
        }),
      ).not.toThrow();
      expect(r.toJSON()).toBeNull();
      act(() => r.unmount());
    } finally {
      g.__DEV__ = was;
    }
  });
});

describe('RA-5: ProgressText that turns inline mid-delay shows its words at once', () => {
  it('inline from false to true before feedback.progressDelay: opacity 1, visible to TalkBack', () => {
    jest.useFakeTimers();
    const props = (inline: boolean): ProgressTextProps => ({ label: 'Reconnecting…', script: 'latin', tier: 'full', align: 'start', inline });
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(wrap(React.createElement(ProgressText, props(false))));
    });
    act(() => jest.advanceTimersByTime(BASE.feedback.progressDelay / 4));
    act(() => r.update(wrap(React.createElement(ProgressText, props(true)))));
    act(() => jest.advanceTimersByTime(BASE.feedback.progressDelay * 4));
    const fade = r.root.find((n) => isHost(n) && n.props.testID === 'progressText.fade');
    expect([flat(fade).opacity, fade.props.importantForAccessibility]).toEqual([1, 'auto']);
    act(() => r.unmount());
  });
});
