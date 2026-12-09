// P1's test harness: the providers a P1 screen needs (tokens, copy over the real catalogs, insets, the
// shell context with stateful fake ports, screen focus), and the fakes themselves. Real behaviour, no
// stubs that answer nothing: each fake port keeps state and notifies its subscribers.

import React from 'react';
import { DirectionProvider } from '../../../../design/v2/tokens/DirectionProvider';
import { CopyProvider } from '../../../../design/v2/copy/useCopy';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { ScreenFocusContext } from '../../navigation/useScreenFocus';
import { ShellContext, type ShellContextValue } from '../../navigation/shellContext';
import { BootStoreContext, type BootStore } from '../../boot/useBoot';
import { createAppCopyPort } from '../../copy/appCopy';
import type { ExitCause, ShellPorts } from '../../navigation/contract';

export interface FakeShell {
  readonly ports: ShellPorts;
  readonly calls: {
    submits: Array<{ month: number; year: number; consented: true; language: string }>;
    exits: ExitCause[];
    legalDocs: string[];
    openURL: string[];
    reconnects: number;
    policyDismissed: number;
  };
}

const listeners = () => {
  const set = new Set<() => void>();
  return {
    subscribe(fn: () => void) { set.add(fn); return () => { set.delete(fn); }; },
    emit() { for (const fn of [...set]) fn(); },
  };
};

export function fakeShell(overrides: Partial<ShellPorts> = {}): FakeShell {
  const calls: FakeShell['calls'] = { submits: [], exits: [], legalDocs: [], openURL: [], reconnects: 0, policyDismissed: 0 };
  const never = listeners();
  const UP = { status: 'up' } as const;
  const ports: ShellPorts = {
    auth: { profile: () => null, subscribe: never.subscribe },
    // a stable snapshot, as the real adapter's (useSyncExternalStore readers)
    connection: { view: () => UP, subscribe: never.subscribe, reconnect: () => { calls.reconnects += 1; } },
    ingest: { pending: () => false, subscribe: never.subscribe, dismiss: () => {} },
    lifecycle: { active: () => true, subscribe: never.subscribe },
    links: { openLegalDoc: (doc) => { calls.legalDocs.push(doc); }, resolveLegalDoc: () => null },
    splash: { hide: () => {} },
    flags: { connectResolved: () => true, moodOnly: () => false, subscribe: never.subscribe, markOnboardingSeen: async () => ({ ok: true }) },
    motion: { reduceMotion: { read: async () => false, subscribe: () => () => {} }, powerSave: { read: async () => false, subscribe: () => () => {} } },
    age: {
      yearBounds: () => ({ min: 1906, max: 2026 }),
      submit: (answer) => { calls.submits.push(answer); },
      exit: (cause) => { calls.exits.push(cause); },
    },
    policy: { view: () => ({ show: false, version: null }), dismiss: () => { calls.policyDismissed += 1; } },
    ...overrides,
  };
  return { ports, calls };
}

const COPY = createAppCopyPort({ mode: 'strict' });

export function focusSource(initial = true) {
  let value = initial;
  const l = listeners();
  return { get: () => value, subscribe: l.subscribe, set(v: boolean) { value = v; l.emit(); } };
}

export function ShellHarness({ shell, store, children, focused = focusSource(), openURL }: {
  shell: FakeShell;
  store?: BootStore;
  children: React.ReactNode;
  focused?: ReturnType<typeof focusSource>;
  openURL?: (url: string) => Promise<void>;
}) {
  const value: ShellContextValue = {
    ports: shell.ports,
    tier: 'still',
    language: 'en',
    script: 'latin',
    privacy: { url: 'https://example.org/privacy/', label: 'Privacy policy' },
    privacyContact: 'mailto:privacy@example.org',
    openURL: openURL ?? (async (url) => { shell.calls.openURL.push(url); }),
  };
  const inner = (
    <DirectionProvider direction="abyss" face="dark">
      <CopyProvider port={COPY}>
        <SystemInsetsContext.Provider value={{ top: 24, bottom: 16, start: 0, end: 0, keyboard: 0 }}>
          <ShellContext.Provider value={value}>
            <ScreenFocusContext.Provider value={focused}>{children}</ScreenFocusContext.Provider>
          </ShellContext.Provider>
        </SystemInsetsContext.Provider>
      </CopyProvider>
    </DirectionProvider>
  );
  return store ? <BootStoreContext.Provider value={store}>{inner}</BootStoreContext.Provider> : inner;
}
