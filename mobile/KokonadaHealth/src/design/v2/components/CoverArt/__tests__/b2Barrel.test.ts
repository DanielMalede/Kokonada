import * as barrel from '../../index.ts';
import { AttributionSlot } from '../../AttributionSlot/AttributionSlot.tsx';
import { CoverArt } from '../CoverArt.tsx';
import { EmptyState } from '../../EmptyState/EmptyState.tsx';
import { LinkBack } from '../../LinkBack/LinkBack.tsx';
import { ListRow } from '../../ListRow/ListRow.tsx';
import { MEDICAL_CONSULT_KEY, MEDICAL_DISCLAIMER_KEY, MedicalDisclaimer } from '../../MedicalDisclaimer/MedicalDisclaimer.tsx';
import { NowPlayingStrip } from '../../NowPlayingStrip/NowPlayingStrip.tsx';
import { NumberText } from '../../NumberText/NumberText.tsx';
import { ProgressTrack } from '../../ProgressTrack/ProgressTrack.tsx';
import { RadioGroup } from '../../RadioGroup/RadioGroup.tsx';
import { SourceTag } from '../../SourceTag/SourceTag.tsx';
import { Toggle } from '../../Toggle/Toggle.tsx';
import { TrackMeta } from '../../TrackMeta/TrackMeta.tsx';
import { TrackRow } from '../../TrackRow/TrackRow.tsx';
import { Transport } from '../../Transport/Transport.tsx';

// The components barrel (index.ts) is where pages import the F10 lanes from. The B2 lane (PR-F10-B2) adds its fifteen
// components there, each the very function its own file exports, and the two medical keys with them, so a page binds
// the shared constants by name instead of typing them. Nothing lab-only, and none of the lane's internals (the logo
// manifest, the geometry and clock helpers) are exported: a page draws the logo only through AttributionSlot.

const LANE = [
  ['CoverArt', CoverArt], ['AttributionSlot', AttributionSlot], ['LinkBack', LinkBack], ['TrackMeta', TrackMeta], ['TrackRow', TrackRow], ['Transport', Transport],
  ['ProgressTrack', ProgressTrack], ['SourceTag', SourceTag], ['NowPlayingStrip', NowPlayingStrip], ['MedicalDisclaimer', MedicalDisclaimer], ['NumberText', NumberText],
  ['EmptyState', EmptyState], ['Toggle', Toggle], ['RadioGroup', RadioGroup], ['ListRow', ListRow],
] as const;

describe('the components barrel exports the B2 lane', () => {
  it.each(LANE)('%s', (name, component) => {
    expect((barrel as Record<string, unknown>)[name]).toBe(component);
  });

  it('the two medical keys', () => {
    expect([barrel.MEDICAL_DISCLAIMER_KEY, barrel.MEDICAL_CONSULT_KEY]).toEqual([MEDICAL_DISCLAIMER_KEY, MEDICAL_CONSULT_KEY]);
  });

  it('none of the lane’s internals: no manifest, geometry, travel, clock or bidi helper', () => {
    for (const name of ['SPOTIFY_LOGO', 'attributionGeometry', 'toggleTravel', 'formatClock', 'progressFraction', 'FSI', 'PDI', 'MEDICAL_LINES']) {
      expect([name, name in barrel]).toEqual([name, false]);
    }
  });
});
