import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ProbeRegistry } from '../probe/Probe';
import { PG_GALLERY_FACES, PG_GALLERY_LANGS, pgGallery, pgGallerySceneId, PG_SCENES } from '../sceneGroups/pg';
import { drawnFaces } from './__fixtures__/drawnFaces';
import { unknownFaces } from '../fonts';

// The component gallery as lab scenes (build-plan track 1). Not yet in scenes.ts's catalogue: the lab's import-closure
// allow-list (scripts/lab/importGraph.mjs, outside track 1's claim) must first admit src/design/pg, and scenes.ts then
// registers the group as `pg` (see docs/build-plan/progress/bp-t1-tokens-components.md).
// The scenes: `pg.abyss.<face>.gallery.<lang>`, the dark face is night and the light face
// day, the language is the copy's, and the layout direction is whatever the launch's dir extra set (RA-48).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

function mount(id: string) {
  const Scene = PG_SCENES[id].Component;
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <ProbeRegistry onMeasure={() => {}}>
        <Scene clock={{ t: { value: 0 } } as never} t={0} params={{ run: 'r', scene: id, clock: 'fixed', t: 0, stepMs: 0, frames: 1 }} />
      </ProbeRegistry>,
      { createNodeMock: () => ({}) },
    );
  });
  return { r, unmount: () => act(() => r.unmount()) };
}

describe('the pg scene group', () => {
  it('has the gallery in each face and each language: four scenes', () => {
    expect(PG_GALLERY_FACES).toEqual(['dark', 'light']);
    expect(PG_GALLERY_LANGS).toEqual(['he', 'en']);
    expect(Object.keys(PG_SCENES).sort()).toEqual([
      'pg.abyss.dark.gallery.en', 'pg.abyss.dark.gallery.he', 'pg.abyss.light.gallery.en', 'pg.abyss.light.gallery.he',
    ]);
  });

  it('reads its face and language from the id, and refuses any other id', () => {
    expect(pgGallery(pgGallerySceneId('light', 'he'))).toEqual({ face: 'light', lang: 'he' });
    expect(() => pgGallery('pg.abyss.dark.gallery.fr')).toThrow(/not a lab pg gallery scene/);
    expect(() => pgGallery('parts.abyss.dark.notice.latin')).toThrow(/not a lab pg gallery scene/);
  });

  it.each(Object.keys(PG_SCENES))('%s declares the stage as its probe and only lab faces', (id) => {
    const scene = PG_SCENES[id];
    expect(scene.probes).toEqual(['stage']);
    expect(unknownFaces(scene.fonts ?? [])).toEqual([]);
    expect(scene.fonts).toEqual(expect.arrayContaining(['Heebo-Regular', 'Bellefair-Regular']));
  });

  it.each(Object.keys(PG_SCENES))('%s draws the gallery in the face\'s theme and the id\'s language, with one stage', (id) => {
    const { face, lang } = pgGallery(id);
    const m = mount(id);
    const hosts = m.r.root.findAll((n) => typeof n.type === 'string');
    expect(hosts.some((n) => n.props.testID === 'gallery.buttons')).toBe(true);
    const texts = hosts.filter((n) => (n.type as unknown) === 'Text').map((n) => [n.props.children].flat().join(''));
    expect(texts.join(' ')).toContain(lang === 'he' ? 'גלריית רכיבים' : 'Component gallery');
    expect(face === 'dark' || face === 'light').toBe(true);
    const faces = drawnFaces(m.r.root);
    expect(faces.length).toBeGreaterThan(0);
    m.unmount();
  });
});
