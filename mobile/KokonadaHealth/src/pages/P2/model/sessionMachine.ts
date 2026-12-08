// P2's session view (B2 P2 charter §4; spec §2-§3): pure and total. From the ports' reads it gives what the page
// draws: the Well's mode, the voice box (Genesis line, failure line, voice line, nothing, in that priority), the
// field's Genesis, the CTA's latch, and which Options rows exist. The machine's transitions (latest reqId, settle,
// the owed-withdrawal gate) are SessionPort's; this is the page's read of them.

import type { PlatePoint } from '../../../design/v2/components/Plate/geometry.ts';
import type { HealthStateView } from '../../../app/ports/healthState.ts';
import type { PlaybackAvailability } from '../../../app/ports/playback.ts';
import type { GenerationView } from '../../../app/ports/session.ts';
import { failureKey, type FailureKey } from './failureKeys.ts';
import { voiceLine, type VoiceLineKey } from './voiceLine.ts';
import { liveAvailable, resolveWellMode, type WellMode } from './wellMode.ts';

export type GenesisKey = 'session.genesis.finding' | 'session.genesis.building' | 'session.genesis.assembling';

export type VoiceBox =
  | { readonly kind: 'genesis'; readonly key: GenesisKey }
  | { readonly kind: 'failure'; readonly key: FailureKey }
  | { readonly kind: 'voice'; readonly key: VoiceLineKey }
  | { readonly kind: 'none' };

export interface SessionViewInput {
  readonly taps: readonly PlatePoint[];
  readonly generation: GenerationView;
  readonly availability: PlaybackAvailability;
  readonly live: boolean;
  readonly health: HealthStateView;
  /** The phone has a connection (P1's connection port, or the socket's). */
  readonly online: boolean;
  /** feedback.progressDelay (400 ms) has passed since the generation began. */
  readonly progressShown: boolean;
  /** The failure line yielded (the next taps change, commit or blur). */
  readonly failureDismissed: boolean;
}

export interface SessionView {
  readonly well: WellMode;
  readonly voiceBox: VoiceBox;
  readonly genesis: boolean;
  /** CommitCTA.busy: latched until the set is served or failed. */
  readonly busy: boolean;
  /** Options arrive with the first point (DEC-032), and sit in the heart row. */
  readonly optionsShown: boolean;
  /** OD-10: the note only with a current grant and no owed withdrawal. */
  readonly noteRow: boolean;
  readonly liveRow: boolean;
}

function genesisKey(generation: GenerationView): GenesisKey {
  if (generation.phase !== 'pending') return 'session.genesis.finding';
  if (generation.progress === 'LIBRARY_BUILDING') return 'session.genesis.building';
  if (generation.progress === 'ASSEMBLING') return 'session.genesis.assembling';
  return 'session.genesis.finding';
}

export function sessionView(i: SessionViewInput): SessionView {
  const well = resolveWellMode({ taps: i.taps.length, availability: i.availability, live: i.live, health: i.health });
  const pending = i.generation.phase === 'pending';
  const voice = voiceLine(i.taps);
  let voiceBox: VoiceBox = voice === null ? { kind: 'none' } : { kind: 'voice', key: voice };
  if (pending && i.progressShown) voiceBox = { kind: 'genesis', key: genesisKey(i.generation) };
  else if (i.generation.phase === 'failed' && !i.failureDismissed) voiceBox = { kind: 'failure', key: failureKey(i.generation.failure, i.online) };
  return {
    well,
    voiceBox,
    genesis: pending,
    busy: pending,
    optionsShown: well === 'commit' || well === 'heart',
    noteRow: i.health.grant === 'current' && !i.health.owedWithdrawal,
    liveRow: liveAvailable(i.health, i.availability),
  };
}
