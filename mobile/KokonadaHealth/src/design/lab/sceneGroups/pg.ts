// The lab's Pebble & Glass scene group (build-plan track 1): the component gallery, ids `pg.abyss.<face>.gallery.<lang>`
// (the group prefix is scenes.ts's; the face is the lab's: dark is night, light is day). NOT YET REGISTERED in scenes.ts:
// the lab's import-closure allow-list (scripts/lab/importGraph.mjs) does not admit src/design/pg yet. The language is the gallery's copy,
// Hebrew or English; the layout direction is the launch's dir extra, which the lab activity applies (RA-48), so the four
// looks of the gallery are two faces by two languages, each launched in the direction its language is read in.
import { BASE } from '../../v2/tokens/tokens.generated';
import { PG_GALLERY_FACES, PG_GALLERY_LANGS, pgGallerySceneId } from '../pg/pgIds';
import type { Scene } from '../scenes';
import { PG_GALLERY_SCENE_FONTS, PGGalleryScene } from '../scenes/PGGalleryScene';

export { PG_GALLERY_FACES, PG_GALLERY_LANGS, pgGallery, pgGallerySceneId } from '../pg/pgIds';

export const PG_SCENE_PROBES: readonly string[] = ['stage'];

export const PG_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  PG_GALLERY_FACES.flatMap((face) => PG_GALLERY_LANGS.map((lang) => [
    pgGallerySceneId(face, lang),
    { periodMs: BASE.field.clock.T, probes: PG_SCENE_PROBES, fonts: PG_GALLERY_SCENE_FONTS, Component: PGGalleryScene } satisfies Scene,
  ])),
);
