// #329's delta audit at 819fe5c, RA-11 to RA-14: the Sheet's focus and close signals now that it lives in a Modal
// (UI-435 to UI-438). The fade is a stateful fake on the fake clock: it lands after its duration and reports finished,
// and stop() reports unfinished, as Animated does. The Modal's onShow is fired by hand where Android fires it: the jest
// mock never does, and RA-12 is exactly that the focus waits for it. The TalkBack capture on an emulator stays owed.

import React, { useEffect } from 'react';
import { AccessibilityInfo, Animated, Modal } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Heading } from '../design/v2/components/Heading/Heading.tsx';
import { Sheet, type SheetProps } from '../design/v2/components/Sheet/Sheet.tsx';
import { DirectionProvider } from '../design/v2/tokens/DirectionProvider.tsx';
import { BASE } from '../design/v2/tokens/tokens.generated.ts';

const send = AccessibilityInfo.sendAccessibilityEvent as unknown as jest.Mock;
const focuses = () => send.mock.calls.filter((c) => c[1] === 'focus').length;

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

let mounts = 0;
function Counter() {
  useEffect(() => {
    mounts += 1;
  }, []);
  return null;
}

function sheet(visible: boolean, extra: Partial<SheetProps> = {}) {
  return React.createElement(
    DirectionProvider,
    { direction: 'abyss', face: 'dark' },
    React.createElement(
      Sheet,
      { visible, onClose: () => undefined, tier: 'full', ...extra },
      React.createElement(Heading, { script: 'latin', focusOnMount: true, testID: 'title', children: 'T' }),
      React.createElement(Counter),
    ),
  );
}
const show = (r: ReactTestRenderer.ReactTestRenderer) => act(() => r.root.findByType(Modal).props.onShow?.());

beforeEach(() => {
  mounts = 0;
  send.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('RA-11 (UI-435): a cold open mounts the content once and moves TalkBack focus exactly once', () => {
  it('closed at mount, then opened: one mount of the content, one focus', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(sheet(false));
    });
    act(() => r.update(sheet(true)));
    expect(mounts).toBe(1);
    show(r);
    expect([mounts, focuses()]).toEqual([1, 1]);
    act(() => r.unmount());
  });
});

describe('RA-12 (UI-436): the focus waits for the Modal’s window to be shown', () => {
  it('no focus before onShow; one after it; a repeated onShow does not move it again', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(sheet(true));
    });
    expect(focuses()).toBe(0);
    show(r);
    expect(focuses()).toBe(1);
    show(r);
    expect(focuses()).toBe(1);
    act(() => r.unmount());
  });

  it('reopened during its fade-out (the window never left), the remounted title takes focus once without a new onShow (RA-8 holds)', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(sheet(true));
    });
    show(r);
    act(() => r.update(sheet(false))); // still mounted: the native-driver fade never ends under jest
    send.mockClear();
    act(() => r.update(sheet(true)));
    expect(focuses()).toBe(1);
    act(() => r.unmount());
  });

  it('a Heading outside any Sheet still takes focus at mount', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        React.createElement(DirectionProvider, { direction: 'abyss', face: 'dark' }, React.createElement(Heading, { script: 'latin', focusOnMount: true, children: 'T' })),
      );
    });
    expect(focuses()).toBe(1);
    act(() => r.unmount());
  });
});

describe('RA-14 (UI-438): back during the fade-out does not ask to close again', () => {
  it('the Modal’s back request is a no-op once visible is false', () => {
    const onClose = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(sheet(true, { onClose }));
    });
    act(() => r.root.findByType(Modal).props.onRequestClose());
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => r.update(sheet(false, { onClose })));
    act(() => r.root.findByType(Modal).props.onRequestClose());
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });
});

describe('RA-13 (UI-437): the page learns when the sheet’s window is gone, to return focus to the plate node', () => {
  it('onClosed fires once, after the fade-out ends and the Modal is unmounted, never on an interrupted fade', () => {
    jest.useFakeTimers();
    installTiming();
    const seen: boolean[] = [];
    let r!: ReactTestRenderer.ReactTestRenderer;
    const onClosed = jest.fn(() => {
      seen.push(r.root.findAllByType(Modal).length === 0);
    });
    act(() => {
      r = ReactTestRenderer.create(sheet(true, { onClosed }));
    });
    act(() => jest.advanceTimersByTime(BASE.motion.respond.duration + 1));
    act(() => r.update(sheet(false, { onClosed })));
    act(() => jest.advanceTimersByTime(BASE.motion.respond.duration / 2));
    act(() => r.update(sheet(true, { onClosed }))); // interrupted: no onClosed
    act(() => r.update(sheet(false, { onClosed })));
    expect(onClosed).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(BASE.motion.respond.duration + 1));
    expect(r.root.findAllByType(Modal)).toEqual([]);
    expect([onClosed.mock.calls.length, seen]).toEqual([1, [true]]);
    act(() => jest.advanceTimersByTime(BASE.motion.respond.duration * 4));
    expect(onClosed).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });

  it('a sheet that was never open never reports closed', () => {
    const onClosed = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(sheet(false, { onClosed }));
    });
    act(() => r.update(sheet(false, { onClosed })));
    expect(onClosed).not.toHaveBeenCalled();
    act(() => r.unmount());
  });
});
