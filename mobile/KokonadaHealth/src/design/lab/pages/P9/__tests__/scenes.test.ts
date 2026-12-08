// SCENES reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load: the setup stub lacks it.
jest.mock('@shopify/react-native-skia', () => require('../../../__tests__/__fixtures__/skiaHeadless').skiaHeadless());

import { P9_LAB_STATES, P9_SCENES } from '../scenes';
import { PAGES_SCENES } from '../../../sceneGroups/pages';
import { SCENES } from '../../../scenes';

// P9's lab scenes (§8 G11e, minimal): one per fake-world state and face, registered in the page group under
// `pages.abyss.<face>.P9.<state>`, and composed into the lab's catalogue.

describe('P9 · lab scenes', () => {
  it('one scene per state and face, each in the page group and the catalogue', () => {
    const ids = Object.keys(P9_SCENES);
    expect(ids).toHaveLength(Object.keys(P9_LAB_STATES).length * 2);
    for (const id of ids) {
      expect(id).toMatch(/^pages\.abyss\.(dark|light)\.P9\.[A-Za-z]+$/);
      expect(PAGES_SCENES[id]).toBe(P9_SCENES[id]);
      expect(SCENES[id]).toBe(P9_SCENES[id]);
    }
  });
});
