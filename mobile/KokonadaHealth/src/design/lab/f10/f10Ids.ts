// The F10 scenes' ids (G8, the designer's capture plan of 2026-12-01 §7): `f10.abyss.<face>.<item>.<script>`, one scene per
// F10 B1 component, C01 to C12 the controls and H01 to H15 the chrome and legal parts. Shared by the scene group
// (sceneGroups/f10.ts), the scenes, which read their face, item and script from the launch's id, and the capture plan.

import type { Face } from '../../v2/tokens/tokens.generated';
import { FIELD_DIRECTION, FIELD_FACES } from '../fieldScenes';

export const F10_ITEMS = [
  { id: 'c01', component: 'Icon' },
  { id: 'c02', component: 'Button' },
  { id: 'c03', component: 'IconButton' },
  { id: 'c04', component: 'Text' },
  { id: 'c05', component: 'Heading' },
  { id: 'c06', component: 'Link' },
  { id: 'c07', component: 'TextField' },
  { id: 'c08', component: 'Checkbox' },
  { id: 'c09', component: 'ReservedSlot' },
  { id: 'c10', component: 'ProgressText' },
  { id: 'c11', component: 'Announcer' },
  { id: 'c12', component: 'ScreenFrame' },
  { id: 'h01', component: 'NavBar' },
  { id: 'h02', component: 'NavItem' },
  { id: 'h03', component: 'TopBar' },
  { id: 'h04', component: 'Avatar' },
  { id: 'h05', component: 'ConnectionBanner' },
  { id: 'h06', component: 'StatusMark' },
  { id: 'h07', component: 'ErrorState' },
  { id: 'h08', component: 'LegalLinks' },
  { id: 'h09', component: 'VoiceText' },
  { id: 'h10', component: 'AiDisclosure' },
  { id: 'h11', component: 'PagerDots' },
  { id: 'h12', component: 'Sheet' },
  { id: 'h13', component: 'EmotionListSheet' },
  { id: 'h14', component: 'GoogleSignInButton' },
  { id: 'h15', component: 'AppleSignInSlot' },
  // D335-2 (the designer's G8 round 1 of #345): H13's four-item state, its own scene because two sheets cannot both be up.
  { id: 'h16', component: 'EmotionListSheet', title: 'H13 · EmotionListSheet · 4 items (D335-2)' },
] as const;
export type F10Item = (typeof F10_ITEMS)[number]['id'];

/** The scripts each is drawn in: the keys of ui.body. */
export const F10_SCRIPTS = ['latin', 'hebrew'] as const;
export type F10Script = (typeof F10_SCRIPTS)[number];

/**
 * The items still drawn before #334 (the designer's rulings of 2026-12-01). #334 landed (21a2a39) and the scenes draw its
 * states (UI-482): the text Button at 48 and 56, ProgressText's reserved line and inline mode, ReservedSlot's lines2x,
 * every StatusMark kind and the banner's action row. None is left, so every capture from this lab is current.
 */
export const F10_PRE_334: readonly F10Item[] = [];

export const f10SceneId = (face: Face, item: F10Item, script: F10Script) => `f10.${FIELD_DIRECTION}.${face}.${item}.${script}`;

/** The face, item and script an F10 scene's id names: any other id is a programming error. */
export function f10Scene(id: string): { face: Face; item: F10Item; script: F10Script } {
  for (const face of FIELD_FACES) {
    for (const { id: item } of F10_ITEMS) for (const script of F10_SCRIPTS) if (f10SceneId(face, item, script) === id) return { face, item, script };
  }
  throw new Error(`"${id}" is not a lab F10 scene`);
}
