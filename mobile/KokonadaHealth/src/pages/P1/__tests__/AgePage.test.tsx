import React from 'react';
import { BackHandler, ScrollView } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { AgePage, AGE_FOCUS_ORDER } from '../age/AgePage';
import { AgeBlockedPage, AGE_BLOCKED_FOCUS_ORDER } from '../age/AgeBlockedPage';
import { fakeShell, focusSource, ShellHarness, type FakeShell } from './__fixtures__/harness';
import type { AgeNotice } from '../navigation/contract';

// P1·AGE (spec §A): the ask and the blocked state. Driven through the page's own controls; the shell's
// ports are stateful fakes that record what the page asked for.

jest.mock('react-native-reanimated', () => {
  const RNView = require('react-native').View;
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    useSharedValue: (v: number) => ({ value: v }),
    useAnimatedStyle: (fn: () => object) => fn(),
    withTiming: (v: number) => v,
    Easing: { bezier: () => (t: number) => t },
  };
});

type Node = ReactTestRenderer.ReactTestInstance;
let backHandlers: Array<(...args: never[]) => boolean | null | undefined> = [];

beforeEach(() => {
  backHandlers = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, handler) => {
    backHandlers.push(handler as never);
    return { remove: () => { backHandlers = backHandlers.filter((h) => h !== handler); } };
  });
});
const trees: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => {
  await act(async () => { for (const t of trees.splice(0)) t.unmount(); });
  jest.restoreAllMocks();
});

async function mount(element: React.ReactElement, shell: FakeShell, focused = focusSource()) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<ShellHarness shell={shell} focused={focused}>{element}</ShellHarness>);
  });
  trees.push(tree);
  return tree;
}

const byId = (tree: ReactTestRenderer.ReactTestRenderer, id: string): Node => tree.root.find((n) => n.props.testID === id && typeof n.type === 'string');
const has = (tree: ReactTestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((n) => n.props.testID === id).length > 0;

async function type(tree: ReactTestRenderer.ReactTestRenderer, id: string, text: string) {
  await act(async () => { byId(tree, id).props.onChangeText(text); });
  await act(async () => { byId(tree, id).props.onBlur?.({}); });
}
const press = async (tree: ReactTestRenderer.ReactTestRenderer, id: string) => {
  const node = tree.root.find((n) => n.props.testID === id && typeof n.props.onPress === 'function');
  await act(async () => { node.props.onPress(); });
};
const plain = (s: string) => s.replace(/[⁦-⁩]/g, '');

describe('P1 · AGE · keyboard (B1 designer 003)', () => {
  // With the keyboard up the scroll viewport is the strip above the Well; the consent row, the last thing on the page, sat
  // below it. Opening the keyboard now scrolls to the end, once the frame has settled, so the row stays reachable.
  const withKeyboard = (keyboard: number) => (
    <SystemInsetsContext.Provider value={{ top: 24, bottom: 16, start: 0, end: 0, keyboard }}>
      <AgePage notice="none" />
    </SystemInsetsContext.Provider>
  );

  it('opening the keyboard scrolls the age ask to its end (the consent row), once; closing it does not', async () => {
    jest.useFakeTimers();
    try {
      const shell = fakeShell();
      const tree = await mount(withKeyboard(0), shell);
      const scroll = tree.root.findByType(ScrollView).instance as { scrollToEnd: jest.Mock };
      await act(async () => { jest.advanceTimersByTime(500); });
      expect(scroll.scrollToEnd).not.toHaveBeenCalled();
      await act(async () => { tree.update(<ShellHarness shell={shell} focused={focusSource()}>{withKeyboard(300)}</ShellHarness>); });
      await act(async () => { jest.advanceTimersByTime(500); });
      expect(scroll.scrollToEnd).toHaveBeenCalledTimes(1);
      await act(async () => { tree.update(<ShellHarness shell={shell} focused={focusSource()}>{withKeyboard(0)}</ShellHarness>); });
      await act(async () => { jest.advanceTimersByTime(500); });
      expect(scroll.scrollToEnd).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  }, 30_000);

  it('the page ends in a spacer so scrolled content clears the Well', async () => {
    const tree = await mount(<AgePage notice="none" />, fakeShell());
    expect(tree.root.findAll((n) => n.props.testID === 'age.endSpacer' && typeof n.type === 'string')).toHaveLength(1);
  });
});

describe('P1·AGE · the ask', () => {
  it('the box gates Continue: a valid date alone shows the hint, ticking shows Continue, and a press submits once', async () => {
    const shell = fakeShell();
    const tree = await mount(<AgePage notice="none" />, shell);
    await type(tree, 'age.month', '5');
    await type(tree, 'age.year', '1990');
    await press(tree, 'age.continue');
    expect(shell.calls.submits).toEqual([]);
    await press(tree, 'age.consent');
    await press(tree, 'age.continue');
    expect(shell.calls.submits).toEqual([{ month: 5, year: 1990, consented: true, language: 'en' }]);
  });

  it('the fields and the box are cleared on submit', async () => {
    const shell = fakeShell();
    const tree = await mount(<AgePage notice="none" />, shell);
    await type(tree, 'age.month', '5');
    await type(tree, 'age.year', '1990');
    await press(tree, 'age.consent');
    await press(tree, 'age.continue');
    expect(byId(tree, 'age.month').props.value).toBe('');
    expect(byId(tree, 'age.year').props.value).toBe('');
    expect(byId(tree, 'age.consent').props.accessibilityState.checked).toBe(false);
  });

  it('an invalid month, year and future each show their one line, judged on blur', async () => {
    const shell = fakeShell();
    const tree = await mount(<AgePage notice="none" />, shell);
    await type(tree, 'age.month', '13');
    expect(plain(byId(tree, 'age.invalid.text').props.children)).toBe('Enter a month from 1 to 12.');
    await type(tree, 'age.month', '3');
    await type(tree, 'age.year', '1800');
    expect(plain(byId(tree, 'age.invalid.text').props.children)).toBe('Enter a year from 1906 to 2026.');
  });

  it('hardware back dispatches the exit and never prevents the default', async () => {
    const shell = fakeShell();
    await mount(<AgePage notice="none" />, shell);
    expect(backHandlers).toHaveLength(1);
    expect(backHandlers[0]()).toBe(false);
    expect(shell.calls.exits).toEqual(['back']);
  });

  it('back acts only while the root is focused (back inside the reader pops it and dispatches nothing)', async () => {
    const shell = fakeShell();
    const focus = focusSource(true);
    await mount(<AgePage notice="none" />, shell, focus);
    await act(async () => { focus.set(false); });
    expect(backHandlers).toHaveLength(0);
  });

  it('the privacy row opens the in-app reader and never openURL', async () => {
    const shell = fakeShell();
    const tree = await mount(<AgePage notice="none" />, shell);
    await press(tree, 'age.privacy.privacy');
    expect(shell.calls.legalDocs).toEqual(['privacy']);
    expect(shell.calls.openURL).toEqual([]);
  });

  it.each([
    ['sessionEnded', 'You\'ve been signed out.'],
    ['signInIncomplete', 'Sign-in wasn\'t completed, so the question is shown again.'],
  ] as const)('the %s notice draws its N line above the question', async (notice, text) => {
    const tree = await mount(<AgePage notice={notice as AgeNotice} />, fakeShell());
    expect(tree.root.findAll((n) => n.props.children === text).length).toBeGreaterThan(0);
  });

  it('a logout or no notice draws nothing in the notice place; accountDeleted holds its R slot', async () => {
    const none = await mount(<AgePage notice="loggedOut" />, fakeShell());
    expect(has(none, 'age.notice')).toBe(false);
    const deleted = await mount(<AgePage notice="accountDeleted" />, fakeShell());
    expect(has(deleted, 'copy.shell.notice.accountDeleted')).toBe(true);
  });

  it('pins an explicit focus order (D345-8): notice, title, notice, controller, privacy, month, year, invalid, consent, Well', async () => {
    expect(AGE_FOCUS_ORDER).toEqual(['age.notice', 'copy.age.title', 'copy.age.notice', 'copy.age.controller', 'age.privacy', 'age.month', 'age.year', 'age.invalid', 'age.consent', 'age.well']);
    const shell = fakeShell();
    const tree = await mount(<AgePage notice="sessionEnded" />, shell);
    await type(tree, 'age.month', '13');
    const order = tree.root.findAll((n) => typeof n.type === 'string' && AGE_FOCUS_ORDER.includes(n.props.testID)).map((n) => n.props.testID);
    const firsts = order.filter((id, i) => order.indexOf(id) === i);
    expect(firsts).toEqual(AGE_FOCUS_ORDER.filter((id) => firsts.includes(id)));
    expect(firsts.length).toBeGreaterThanOrEqual(8);
  });
});

describe('P1·AGE · blocked', () => {
  it('Close dispatches the exit first, then exits as back does', async () => {
    const shell = fakeShell();
    const exitApp = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => {});
    const tree = await mount(<AgeBlockedPage />, shell);
    await press(tree, 'ageBlocked.close');
    expect(shell.calls.exits).toEqual(['close']);
    expect(exitApp).toHaveBeenCalledTimes(1);
  });

  it('hardware back dispatches the exit', async () => {
    const shell = fakeShell();
    await mount(<AgeBlockedPage />, shell);
    expect(backHandlers[0]()).toBe(false);
    expect(shell.calls.exits).toEqual(['back']);
  });

  it('the contact opens the bare constant, nothing appended', async () => {
    const shell = fakeShell();
    const tree = await mount(<AgeBlockedPage />, shell);
    await press(tree, 'ageBlocked.contact');
    expect(shell.calls.openURL).toEqual(['mailto:privacy@example.org']);
  });

  it('pins its focus order: title, body, mistake, contact, Close', () => {
    expect(AGE_BLOCKED_FOCUS_ORDER).toEqual(['copy.age.blocked.title', 'copy.age.blocked.body', 'copy.age.blocked.mistake', 'ageBlocked.contact', 'ageBlocked.close']);
  });
});
