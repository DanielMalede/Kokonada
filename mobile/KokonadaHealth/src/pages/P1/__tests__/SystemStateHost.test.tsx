import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { slotNotice } from '../system/ingestNotice';
import { SystemStateHost } from '../system/SystemStateHost';
import { fakeShell, ShellHarness } from './__fixtures__/harness';
import type { ConnectionView } from '../navigation/contract';

// The shell's notice slot (spec §2, §3, §3.1): precedence banner > link > policy > readings; the policy
// notice's link opens exactly the bound address; Dismiss writes through the port.

jest.mock('react-native-reanimated', () => {
  const RNView = require('react-native').View;
  return { __esModule: true, default: { View: RNView }, View: RNView, useSharedValue: (v: number) => ({ value: v }), useAnimatedStyle: (fn: () => object) => fn(), withTiming: (v: number) => v, Easing: { bezier: () => (t: number) => t } };
});

describe('P1 · the notice slot precedence', () => {
  it.each([
    [{ banner: 'down', link: true, policy: true, readings: true }, 'banner'],
    [{ banner: 'hidden', link: true, policy: true, readings: true }, 'link'],
    [{ banner: 'hidden', link: false, policy: true, readings: true }, 'policy'],
    [{ banner: 'hidden', link: false, policy: false, readings: true }, 'readings'],
    [{ banner: 'hidden', link: false, policy: false, readings: false }, null],
  ] as const)('%p -> %p', (inputs, out) => {
    expect(slotNotice(inputs)).toBe(out);
  });
});

describe('P1 · SystemStateHost', () => {
  const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
  afterEach(async () => { await act(async () => { for (const t of mounted.splice(0)) t.unmount(); }); });
  const mount = async (shell = fakeShell(), props: Partial<React.ComponentProps<typeof SystemStateHost>> = {}) => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(<ShellHarness shell={shell}><SystemStateHost onTabRoot linkNotice={false} onLinkDismiss={() => {}} now={() => 0} {...props} /></ShellHarness>);
    });
    mounted.push(tree);
    return tree;
  };
  const texts = (tree: ReactTestRenderer.ReactTestRenderer) => tree.root.findAll((n) => typeof n.props.children === 'string').map((n) => n.props.children as string);

  it('the policy notice, shown: its link passes exactly the bound address to openURL; Dismiss goes to the port', async () => {
    const shell = fakeShell({ policy: { view: () => ({ show: true, version: 4 }), dismiss: () => { shell.calls.policyDismissed += 1; } } });
    const tree = await mount(shell);
    const link = tree.root.find((n) => n.props.testID === 'systemState.policy.notice.action.0' && typeof n.props.onPress === 'function');
    await act(async () => { link.props.onPress(); });
    expect(shell.calls.openURL).toEqual(['https://example.org/privacy/']);
    expect(shell.calls.legalDocs).toEqual([]);
    const dismiss = tree.root.find((n) => n.props.testID === 'systemState.policy.notice.action.1' && typeof n.props.onPress === 'function');
    await act(async () => { dismiss.props.onPress(); });
    expect(shell.calls.policyDismissed).toBe(1);
  });

  it('the policy notice waits off a tab root (pushed, modal, the reader)', async () => {
    const shell = fakeShell({ policy: { view: () => ({ show: true, version: 4 }), dismiss: () => {} } });
    const tree = await mount(shell, { onTabRoot: false });
    expect(tree.root.findAll((n) => n.props.testID === 'systemState.policy').length).toBe(0);
  });

  it('the readings notice shows its N line and dismisses through the ingest port', async () => {
    let pending = true;
    const dismissed: number[] = [];
    const shell = fakeShell({ ingest: { pending: () => pending, subscribe: () => () => {}, dismiss: () => { pending = false; dismissed.push(1); } } });
    const tree = await mount(shell);
    expect(texts(tree)).toContain('Some readings couldn\'t be used just now.');
    const dismiss = tree.root.find((n) => n.props.testID === 'systemState.readings.action.0' && typeof n.props.onPress === 'function');
    await act(async () => { dismiss.props.onPress(); });
    expect(dismissed).toEqual([1]);
  });

  it('a down connection past the grace shows the banner with Try again, which reconnects', async () => {
    let t = 0;
    const view: ConnectionView = { status: 'down', cause: 'network', retryAfterMs: null };
    const listeners = new Set<() => void>();
    const shell = fakeShell({ connection: { view: () => view, subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }, reconnect: () => { shell.calls.reconnects += 1; } } });
    const tree = await mount(shell, { now: () => t });
    // E2E #92: past the grace (1.4 s) but inside the first-connect window, a cold start shows nothing.
    t = 2000;
    await act(async () => { for (const fn of listeners) fn(); });
    expect(texts(tree)).not.toContain("Kokonada can't be reached right now.");
    t = 9000;
    await act(async () => { for (const fn of listeners) fn(); });
    expect(texts(tree)).toContain('Kokonada can\'t be reached right now.');
    const retry = tree.root.find((n) => typeof n.props.onPress === 'function' && n.props.label === 'Try again');
    await act(async () => { retry.props.onPress(); });
    expect(shell.calls.reconnects).toBe(1);
  });
});
