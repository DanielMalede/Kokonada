// (C-P3-3, R2 RA-98; fork P3-G A) The one pause decision after a cover failure. The pure rule is
// coverFailureCommand (coverArtResolver.ts, on main): pause only when the failure is for the URI now playing, that URI
// is in Kokonada's queue, it is playing, and no pause was sent for this failure. This latch holds the last clause's
// state, so only the Spotify adapter decides, once, and the strip and P3 never pause on their own.

import { coverFailureCommand, type CoverFailureInput } from '../../experience/playback/coverArtResolver.ts';

export { coverFailureCommand };

export type CoverPauseInput = Omit<CoverFailureInput, 'alreadyPausedFor'>;

export interface CoverPauseLatch {
  /** The pause to send for this state, at most once per failure; a cleared failure re-arms it. */
  decide(input: CoverPauseInput): { kind: 'pause'; uri: string } | null;
}

export function createCoverPauseLatch(): CoverPauseLatch {
  let pausedFor: string | null = null;
  return {
    decide(input) {
      if (input.failedFor === null) pausedFor = null;
      const command = coverFailureCommand({ ...input, alreadyPausedFor: pausedFor });
      if (command) pausedFor = command.uri;
      return command;
    },
  };
}
