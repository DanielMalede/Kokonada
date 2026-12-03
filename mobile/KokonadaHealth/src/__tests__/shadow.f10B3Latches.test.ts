// #342 resilience audit: RA-1 (a Dialog whose busy line clears takes no decision) and RA-2 (ConsentChoicePair stays spent
// when the page holds and releases its latch in one batch). Stateful fakes only; no network, no environment reads.
import React, { useState } from 'react';
import { Animated, Modal } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../design/v2/tokens/DirectionProvider.tsx';
import { BASE } from '../design/v2/tokens/tokens.generated.ts';
import { Dialog, DIALOG_GUARD_MS, type DialogProps } from '../design/v2/components/Dialog/Dialog.tsx';
import { ConsentChoicePair } from '../design/v2/components/ConsentChoicePair/ConsentChoicePair.tsx';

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
const isHost = (n: Node) => typeof n.type === 'string';
const wrap = (el: React.ReactElement) => React.createElement(DirectionProvider, { direction: 'abyss', face: 'dark' }, el);

// A fade that lands on its value after its duration on the fake clock and reports finished; stop() reports unfinished.
function installTiming() {
  jest.spyOn(Animated, 'timing').mockImplementation((value, config) => {
    let handle: ReturnType<typeof setTimeout> | null = null;
    let done: ((r: { finished: boolean }) => void) | undefined;
    return {
      start: (cb?: (r: { finished: boolean }) => void) => {
        done = cb;
        handle = setTimeout(() => {
          handle = null;
          (value as Animated.Value).setValue(config.toValue as number);
          done?.({ finished: true });
        }, config.duration);
      },
      stop: () => {
        if (handle !== null) {
          clearTimeout(handle);
          handle = null;
          done?.({ finished: false });
        }
      },
      reset: () => undefined,
    } as unknown as Animated.CompositeAnimation;
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  installTiming();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const pressButton = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  act(() => {
    r.root.find((n) => !isHost(n) && n.props.testID === id && n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function').props.onPress();
  });

describe('RA-1: a Dialog whose busy line clears (the request failed) takes a decision again', () => {
  const setup = () => {
    const confirm = jest.fn();
    const dismiss = jest.fn();
    const props = (busy?: string): DialogProps => ({
      visible: true,
      title: 'T',
      body: ['B'],
      confirm: { label: 'C', onPress: confirm },
      dismiss: { label: 'X', onPress: dismiss },
      destructive: true,
      busy,
      script: 'latin',
      tier: 'full',
    });
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(wrap(React.createElement(Dialog, props())));
    });
    act(() => r.root.findByType(Modal).props.onShow?.());
    act(() => jest.advanceTimersByTime(BASE.motion.respond.duration + DIALOG_GUARD_MS + 1));
    pressButton(r, 'dialog.confirm');
    expect(confirm).toHaveBeenCalledTimes(1);
    act(() => r.update(wrap(React.createElement(Dialog, props('Deleting…')))));
    act(() => r.update(wrap(React.createElement(Dialog, props(undefined)))));
    return { r, confirm, dismiss };
  };

  it('the way out runs once, and nothing after it', () => {
    const { r, confirm, dismiss } = setup();
    // RA-11 (#342's delta re-audit): the returning actions take the open guard's DIALOG_GUARD_MS first.
    act(() => jest.advanceTimersByTime(DIALOG_GUARD_MS + 1));
    pressButton(r, 'dialog.dismiss');
    pressButton(r, 'dialog.confirm');
    expect([confirm.mock.calls.length, dismiss.mock.calls.length]).toEqual([1, 1]);
    act(() => r.unmount());
  });

  it('back is the way out again', () => {
    const { r, dismiss } = setup();
    act(() => r.root.findByType(Modal).props.onRequestClose?.());
    expect(dismiss).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });
});

describe('RA-2: a latch held and released in one batch still frees the pair for Try again', () => {
  it('Agree → the page latches and fails at once (offline short-circuit) → Try again runs, and only once', () => {
    const agree = jest.fn();
    function Page() {
      const [latched, setLatched] = useState(false);
      const [label, setLabel] = useState('AGREE');
      const [offer, setOffer] = useState(0);
      return React.createElement(ConsentChoicePair, {
        decline: { label: 'DECLINE', onPress: () => undefined },
        agree: {
          label,
          onPress: () => {
            agree();
            setLatched(true);
            setLatched(false);
            setLabel('TRY');
            // RA-12: the page bumps its offer counter when it shows Try again (the label changes with it), never per press.
            if (label !== 'TRY') setOffer((n) => n + 1);
          },
        },
        columnWidth: 312,
        script: 'latin',
        tier: 'full',
        latched,
        offer,
      });
    }
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(wrap(React.createElement(Page)));
    });
    pressButton(r, 'consentPair.agree');
    expect(r.root.find((n) => isHost(n) && n.props.testID === 'consentPair.agree.label').props.children).toBe('TRY');
    pressButton(r, 'consentPair.agree');
    pressButton(r, 'consentPair.agree');
    expect(agree).toHaveBeenCalledTimes(2);
    act(() => r.unmount());
  });
});
