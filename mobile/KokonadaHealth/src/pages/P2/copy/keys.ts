// P2's copy keys (B2 P2 spec §7; charter §7), each classed. N keys carry their text in the catalogs; R keys have
// none in this tree and render as held slots (F3-B). P2_REGULATED_KEYS is derived from the spec, never hand-listed
// (R2b, RA-158), and is what the route table's regulatedKeys gate reads.
//
// Budgets are the spec's EN chars and lines at 1.0. The placement.* and plate.rim.* families are R and not yet
// enumerated in the catalogs (UI-361); the names below are this page's provisional members of them.

import type { CopySpec } from '../../../design/v2/copy/CopyPort.ts';
import { VOICE_LINE_KEYS } from '../model/voiceLine.ts';

const N = { class: 'N' } as const;
const R = (chars: number, lines: number) => ({ class: 'R', budget: { chars, lines } }) as const;

const PLACEMENT = Object.fromEntries(VOICE_LINE_KEYS.map((k) => [k, R(22, 1)])) as Record<(typeof VOICE_LINE_KEYS)[number], ReturnType<typeof R>>;

export const P2_COPY_SPEC = {
  // N
  'session.commit': N,
  'session.options.open': N,
  'session.options.title': N,
  'session.options.contextAdded.a11y': N,
  'session.activity.title': N,
  'activity.none': N,
  'activity.running': N,
  'activity.walking': N,
  'activity.commuting': N,
  'activity.workout': N,
  'activity.resting': N,
  'activity.windingDown': N,
  'session.note.label': N,
  'session.note.helper': N,
  'session.options.done': N,
  'session.genesis.finding': N,
  'session.genesis.building': N,
  'session.ready.a11y': N,
  'session.failure.timeout': N,
  'session.failure.offline': N,
  'session.failure.empty': N,
  'session.failure.noPlayableProvider': N,
  'session.failure.noHeartRate': N,
  'session.failure.noProvider': N,
  'session.failure.generic': N,
  'provider.none.body': N,
  'provider.none.action': N,
  'provider.notInstalled.body': N,
  'provider.needsSignIn.body': N,
  'provider.needsSignIn.action': N,
  'provider.cannotPlayHere.body': N,
  'session.live.off': N,
  'list.title': N,
  'list.removeLatest': N,
  'list.clear': N,
  'list.close': N,
  // R
  'legal.aiDisclosure.short': R(140, 4),
  'session.heart.action': R(26, 1),
  'session.heart.explain': R(60, 2),
  'session.live.toggle': R(28, 1),
  'session.live.explain': R(100, 3),
  'session.live.sentence': R(32, 1),
  'session.live.off.a11y': R(32, 1),
  'session.genesis.assembling': R(28, 1),
  'plate.a11y.label': R(24, 1),
  'plate.a11y.hint': R(120, 3),
  'plate.rim.top': R(14, 1),
  'plate.rim.right': R(14, 1),
  'plate.rim.bottom': R(14, 1),
  'plate.rim.left': R(14, 1),
  'plate.rim.a11y.top': R(28, 1),
  'plate.rim.a11y.right': R(28, 1),
  'plate.rim.a11y.bottom': R(28, 1),
  'plate.rim.a11y.left': R(28, 1),
  ...PLACEMENT,
} as const satisfies CopySpec;

export type P2CopySpec = typeof P2_COPY_SPEC;
export type P2Key = keyof P2CopySpec;

/** The R keys, derived from the spec. */
export const P2_REGULATED_KEYS: readonly P2Key[] = (Object.keys(P2_COPY_SPEC) as P2Key[]).filter((k) => P2_COPY_SPEC[k].class === 'R');

/** The N keys, derived from the spec. */
export const P2_NEUTRAL_KEYS: readonly P2Key[] = (Object.keys(P2_COPY_SPEC) as P2Key[]).filter((k) => P2_COPY_SPEC[k].class === 'N');

/** Locked English (DEC-053): the store action's label and the provider's name never go through a catalog. */
export const LOCKED_GET_SPOTIFY_FREE = 'GET SPOTIFY FREE';
