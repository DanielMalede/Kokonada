// #342 delta re-audit: RA-11 (a busy Dialog's actions come back with no guard) and RA-12 (ConsentChoicePair's release
// keyed on a copy string). Stateful fakes only; no network, no environment reads.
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

describe('RA-11: the actions a cleared busy line brings back are guarded as an open is', () => {
  it('a tap landing as the actions return never sends the destructive confirm again; after DIALOG_GUARD_MS the way out runs', () => {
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
    act(() => r.update(wrap(React.createElement(Dialog, props('Deleting…')))));
    act(() => r.update(wrap(React.createElement(Dialog, props(undefined)))));
    pressButton(r, 'dialog.confirm'); // the frustrated tap, as the actions return
    expect(confirm).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(DIALOG_GUARD_MS + 1));
    pressButton(r, 'dialog.dismiss');
    expect([confirm.mock.calls.length, dismiss.mock.calls.length]).toEqual([1, 1]);
    act(() => r.unmount());
  });
});

describe('RA-12: a label change that is not a new offer never frees a spent pair', () => {
  it('a page that never latches: Agree, then the language changes, and a second Agree sends nothing', () => {
    const agree = jest.fn();
    let setLocale!: (l: 'en' | 'he') => void;
    function Page() {
      const [locale, set] = useState<'en' | 'he'>('en');
      setLocale = set;
      return React.createElement(ConsentChoicePair, {
        decline: { label: locale === 'en' ? 'Decline' : 'DECLINE-HE', onPress: () => undefined },
        agree: { label: locale === 'en' ? 'Agree' : 'AGREE-HE', onPress: agree },
        columnWidth: 312,
        script: 'latin',
        tier: 'full',
        latched: false,
        offer: 0,
      });
    }
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(wrap(React.createElement(Page)));
    });
    pressButton(r, 'consentPair.agree');
    act(() => setLocale('he'));
    pressButton(r, 'consentPair.agree');
    pressButton(r, 'consentPair.decline');
    expect(agree).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });
});
