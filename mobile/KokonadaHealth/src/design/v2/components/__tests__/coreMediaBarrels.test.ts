/// <reference types="node" />
import * as path from 'path';
import * as core from '../core.ts';
import * as barrel from '../index.ts';
import * as media from '../media.ts';
import { closure } from './__fixtures__/importClosure.ts';

// The barrel split (the test build's shared lane): index.ts re-exports every F10 component, so a page that imports it
// pulls the media group (the strip, the cover, the Spotify attribution, the transport) into its graph whether it draws
// them or not. core.ts is every component but the media group; media.ts is the media group alone; index.ts is exactly
// the two together, so every existing import keeps working. A page that draws no media imports core.ts.

const COMPONENTS = path.resolve(__dirname, '..');
const MEDIA = ['AttributionSlot', 'CoverArt', 'LinkBack', 'NowPlayingStrip', 'ProgressTrack', 'TrackMeta', 'TrackRow', 'Transport'];

describe('core.ts and media.ts', () => {
  it('media.ts exports the media group and nothing else', () => {
    expect(Object.keys(media).sort()).toEqual(MEDIA);
  });

  it('core.ts and media.ts share no name, and together they are exactly index.ts, value for value', () => {
    const c = core as Record<string, unknown>;
    const m = media as Record<string, unknown>;
    const all = barrel as Record<string, unknown>;
    expect(Object.keys(c).filter((k) => k in m)).toEqual([]);
    expect([...Object.keys(c), ...Object.keys(m)].sort()).toEqual(Object.keys(all).sort());
    for (const k of Object.keys(all)) expect([k, (c[k] ?? m[k]) === all[k]]).toEqual([k, true]);
  });

  it('core.ts’s import closure reaches no file of the media group', () => {
    const reached = [...closure(COMPONENTS, path.join(COMPONENTS, 'core.ts')).keys()].map((f) => path.relative(COMPONENTS, f).split(path.sep)[0]);
    expect(reached.filter((dir) => MEDIA.includes(dir))).toEqual([]);
    // the walk is real: it reaches the controls core.ts names
    expect(reached).toEqual(expect.arrayContaining(['Button', 'ListRow', 'TopBar', 'ScreenFrame']));
  });
});
