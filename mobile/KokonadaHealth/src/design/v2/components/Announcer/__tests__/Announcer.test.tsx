import React from 'react';
import { AccessibilityInfo } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Announcer, type AnnouncerProps } from '../Announcer.tsx';

// Announcer (F10 group A; LEDGER §10; P1 §6, WCAG 4.1.3): the one voice a page has for a status message. It speaks the
// caller's message politely, once per change, without moving focus, and draws nothing: never the alert role, never an
// assertive region, and the notices and banners it speaks for stay plain text. A page's rate limits (the banner's one
// per 5 s) are the page's; the Announcer only never repeats itself.

const announce = AccessibilityInfo.announceForAccessibility as unknown as jest.Mock;
const withOptions = AccessibilityInfo.announceForAccessibilityWithOptions as unknown as jest.Mock;

function mount(props: AnnouncerProps) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<Announcer {...props} />);
  });
  return { r, update: (p: AnnouncerProps) => act(() => r.update(<Announcer {...p} />)), unmount: () => act(() => r.unmount()) };
}

beforeEach(() => {
  announce.mockClear();
  withOptions.mockClear();
});

describe('Announcer', () => {
  it('draws nothing: no node, so no live region, role or focus', () => {
    const view = mount({ message: 'Signing in…' });
    expect(view.r.toJSON()).toBeNull();
    view.unmount();
  });

  it('speaks a message at mount, once', () => {
    const view = mount({ message: 'Signing in…' });
    expect(announce.mock.calls).toEqual([['Signing in…']]);
    view.update({ message: 'Signing in…' });
    expect(announce).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('speaks each change once; nothing while there is none', () => {
    const view = mount({ message: null });
    expect(announce).not.toHaveBeenCalled();
    view.update({ message: 'Too many tries. Try again in 2 minutes.' });
    view.update({ message: 'Too many tries. Try again in 2 minutes.' });
    view.update({ message: 'You can try again.' });
    expect(announce.mock.calls).toEqual([['Too many tries. Try again in 2 minutes.'], ['You can try again.']]);
    view.unmount();
  });

  it('the same words again only after a silence: a cleared message re-arms it', () => {
    const view = mount({ message: 'Connected again.' });
    view.update({ message: null });
    view.update({ message: 'Connected again.' });
    expect(announce.mock.calls).toEqual([['Connected again.'], ['Connected again.']]);
    view.unmount();
  });

  it('an empty string is no message', () => {
    const view = mount({ message: '' });
    expect(announce).not.toHaveBeenCalled();
    view.unmount();
  });

  it('never speaks after it unmounts', () => {
    const view = mount({ message: 'One' });
    view.unmount();
    expect(announce).toHaveBeenCalledTimes(1);
    expect(withOptions).not.toHaveBeenCalled();
  });
});
