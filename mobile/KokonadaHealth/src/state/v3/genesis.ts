// Why a build did not become a set, in the prototype's words for it (L979): the line dropped, the server is busy, it took
// too long. `other`: the reasons the prototype has no card for (Spotify did not play, a set on another phone, the rest);
// the screen reads s.set.failure for those.
import type { AppState } from './appStore';

export type GenFail = { why: 'off' | 'busy' | 'timeout' | 'other' };

const WHY = { offline: 'off', busy: 'busy', timeout: 'timeout' } as const;

export function genFailOf(s: Pick<AppState, 'set'>): GenFail | null {
  if (s.set.phase !== 'failed') return null;
  return { why: WHY[s.set.failure as keyof typeof WHY] ?? 'other' };
}
