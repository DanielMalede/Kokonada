import * as barrel from '../../index.ts';
import { ConsentChoicePair } from '../../ConsentChoicePair/ConsentChoicePair.tsx';
import { ConsentDocument, moreBelow, PreviewMarker, ScrollCue } from '../../ConsentDocument/ConsentDocument.tsx';
import { Dialog, DIALOG_GUARD_MS } from '../Dialog.tsx';
import { MarkChip } from '../../MarkChip/MarkChip.tsx';
import { MomentMark } from '../../MomentMark/MomentMark.tsx';
import { Skeleton } from '../../Skeleton/Skeleton.tsx';

// The components barrel (index.ts) is where pages import the F10 lanes from. The B3 lane (PR-F10-B3) adds its six
// components there, each the very function its own file exports: ConsentChoicePair, ConsentDocument with its two parts
// (PreviewMarker, ScrollCue) and the scroll rule that drives the cue (moreBelow), Dialog with its guard constant (a page
// that guards its own rows reads the same one), MarkChip, MomentMark and Skeleton. Nothing lab-only, and none of the
// lane's internals: no Dialog action, no ConsentChoicePair choice cell, no bead geometry.

const LANE = [
  ['ConsentChoicePair', ConsentChoicePair], ['ConsentDocument', ConsentDocument], ['PreviewMarker', PreviewMarker], ['ScrollCue', ScrollCue], ['moreBelow', moreBelow],
  ['Dialog', Dialog], ['MarkChip', MarkChip], ['MomentMark', MomentMark], ['Skeleton', Skeleton],
] as const;

describe('the components barrel exports the B3 lane', () => {
  it.each(LANE)('%s', (name, value) => {
    expect((barrel as Record<string, unknown>)[name]).toBe(value);
  });

  it('the Dialog’s guard constant', () => {
    expect((barrel as Record<string, unknown>).DIALOG_GUARD_MS).toBe(DIALOG_GUARD_MS);
  });

  it('none of the lane’s internals and nothing lab-only', () => {
    for (const name of ['Action', 'Choice', 'MAX_BEADS', 'beadPaint', 'circumplexToScreen', 'readerSpace', 'LabScene', 'labOnly']) {
      expect([name, name in barrel]).toEqual([name, false]);
    }
  });
});
