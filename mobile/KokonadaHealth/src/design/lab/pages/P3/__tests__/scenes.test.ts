import { PAGES_SCENES } from '../../../sceneGroups/pages';
import { P3_SCENES, P3_STATES, p3Scene } from '../scenes';

jest.mock('../../../f10batch/spotifyLogos', () => jest.requireActual('../../../__tests__/__fixtures__/spotifyLogos').spotifyLogosFixture());

// P3's lab scenes: one per face and state, registered in the pages group under `pages.abyss.<face>.P3.<state>`.

describe('P3 lab scenes', () => {
  it('registers one scene per face and state in the pages group', () => {
    const ids = Object.keys(P3_SCENES);
    expect(ids.length).toBe(2 * Object.keys(P3_STATES).length);
    for (const id of ids) {
      expect(PAGES_SCENES[id]).toBe(P3_SCENES[id]);
      expect(id).toMatch(/^pages\.abyss\.(dark|light)\.P3\.[A-Za-z]+$/);
    }
    expect(p3Scene('pages.abyss.light.P3.paused')).toEqual({ face: 'light', state: 'paused' });
  });
});
