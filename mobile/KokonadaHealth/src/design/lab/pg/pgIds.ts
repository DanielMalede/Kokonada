// The Pebble & Glass gallery scenes' ids, `pg.<direction>.<face>.gallery.<lang>`: shared by the scene group (sceneGroups/pg.ts) and
// the scene, which reads its face and language from the launch's id. A module of its own so the two never import each other.
import type { Face } from '../../v2/tokens/tokens.generated';
import { FIELD_DIRECTION, FIELD_FACES } from '../fieldScenes';

export const PG_GALLERY_FACES = FIELD_FACES;
export const PG_GALLERY_LANGS = ['he', 'en'] as const;
export type PGGalleryLang = (typeof PG_GALLERY_LANGS)[number];

export const pgGallerySceneId = (face: Face, lang: PGGalleryLang) => `pg.${FIELD_DIRECTION}.${face}.gallery.${lang}`;

/** The face and language a gallery scene's id names; any other id is a programming error. */
export function pgGallery(id: string): { face: Face; lang: PGGalleryLang } {
  for (const face of PG_GALLERY_FACES) for (const lang of PG_GALLERY_LANGS) if (pgGallerySceneId(face, lang) === id) return { face, lang };
  throw new Error(`"${id}" is not a lab pg gallery scene`);
}
