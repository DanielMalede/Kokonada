// The lab's ShellPorts: stateful in memory, no network, no store, no native module.
import type { ShellPorts } from '../../../../app/ports/shell.ts';
import { fakeAgePort } from './fakeAgePort.ts';
import { createFakePolicyPort } from './fakePolicyPort.ts';
import { SAMPLE_LEGAL_DOC } from './sampleLegalDoc.ts';
import { FakeStrip } from './FakeStrip.tsx';

const quiet = () => () => {};

export function createLabShellPorts(): ShellPorts {
  return {
    auth: { profile: () => ({ displayName: 'Sample' }), subscribe: quiet },
    connection: { view: () => ({ status: 'up' }), subscribe: quiet, reconnect: () => {} },
    ingest: { pending: () => false, subscribe: quiet, dismiss: () => {} },
    lifecycle: { active: () => true, subscribe: quiet },
    links: { openLegalDoc: () => {}, resolveLegalDoc: () => SAMPLE_LEGAL_DOC },
    splash: { hide: () => {} },
    flags: { connectResolved: () => true, moodOnly: () => false, subscribe: quiet, markOnboardingSeen: async () => ({ ok: true }) },
    motion: { reduceMotion: { read: async () => false, subscribe: quiet }, powerSave: { read: async () => false, subscribe: quiet } },
    nowPlaying: { Strip: FakeStrip },
    age: fakeAgePort,
    policy: createFakePolicyPort(false),
  };
}
