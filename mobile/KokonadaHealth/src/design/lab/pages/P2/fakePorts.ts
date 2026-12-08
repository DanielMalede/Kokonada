// P2's lab ports (X1-B, DEC-195): every grant and lane state comes from a fake port (ruling 114, RA-103), never a
// tapped Agree. Synthetic only; nothing here reaches the network or a device API.

import { createFakeHealthState } from '../../../../app/adapters/healthStateAdapter.ts';
import { createFakeSessionPort } from '../../../../app/adapters/sessionAdapter.ts';
import type { HealthStateView } from '../../../../app/ports/healthState.ts';
import type { PlaybackAvailability, PlaybackPort } from '../../../../app/ports/playback.ts';
import type { GenerationView } from '../../../../app/ports/session.ts';
import type { PlatePoint } from '../../../v2/components/Plate/geometry.ts';
import type { MotionPorts } from '../../../v2/motion/ports.ts';
import type { SessionPagePorts } from '../../../../pages/P2/SessionPage.tsx';

export const P2_LAB_STATES = ['idle', 'three', 'genesis', 'failed', 'noProvider', 'heart'] as const;
export type P2LabState = (typeof P2_LAB_STATES)[number];

const THREE: readonly PlatePoint[] = [{ x: 0.55, y: 0.45 }, { x: -0.4, y: 0.5 }, { x: 0.2, y: -0.6 }];

export function fakePlayback(availability: PlaybackAvailability): PlaybackPort {
  return {
    availability: () => availability,
    nowPlaying: () => null,
    subscribe: () => () => undefined,
    toggle: () => undefined,
    next: () => undefined,
    previous: () => undefined,
    retryCover: () => undefined,
    reconnect: () => undefined,
    signIn: () => undefined,
    openStoreListing: () => undefined,
    openInProvider: () => undefined,
    moreLikeThis: { available: false, request: async () => ({ kind: 'failed', reason: 'generic' }) },
  };
}

const NO_LANE: Partial<HealthStateView> = { verdict: 'closed', closedReason: 'noOptIn', reading: 'absent', grant: 'none' };
const GRANTED: Partial<HealthStateView> = { verdict: 'open', closedReason: null, reading: 'present', grant: 'current' };

/** The fake ports for one lab state. */
export function p2LabPorts(state: P2LabState, motion: MotionPorts): SessionPagePorts {
  const taps = state === 'idle' || state === 'heart' ? [] : THREE;
  const generation: GenerationView = state === 'genesis'
    ? { phase: 'pending', progress: null }
    : state === 'failed' ? { phase: 'failed', failure: { source: 'client', kind: 'abandoned' } } : { phase: 'idle' };
  return {
    session: createFakeSessionPort({ taps, generation }),
    healthState: createFakeHealthState(state === 'heart' ? GRANTED : NO_LANE),
    playback: fakePlayback(state === 'noProvider' ? 'noProvider' : 'ready'),
    motion,
    lifecycle: { active: () => true, subscribe: () => () => undefined },
    online: () => true,
  };
}
