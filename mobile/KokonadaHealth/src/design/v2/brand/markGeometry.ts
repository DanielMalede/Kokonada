// The interim brand mark (P12 spec §1, DEC-024): the one source for BrandMark, the splash vectors and the launcher layers.
// In units of the lens radius R, y down: a lens of radius R and a bead of 0.22R centred at (+0.354R, +0.354R), in the calm
// lower-right quadrant (L16, DSN-031). Nothing else. Never mirrored, never scaled by font scale, never an emotion hue.
//
// Erasable TypeScript only (consts, `as const`, types), so Node's type stripping imports it straight into
// scripts/brand/renderBrandV2.mjs and the resources can never drift from the in-app mark.

/** The mark is interim until the plate-derived mark lands (P12-D′). */
export const MARK_INTERIM = true;

export const MARK = {
  lens: { cx: 0, cy: 0, r: 1 },
  bead: { cx: 0.354, cy: 0.354, r: 0.22 },
} as const;

/** The colour role of each disc per face, as token paths under the face's colours. */
export const MARK_COLOR_ROLES = {
  dark: { lens: 'field.restGlow', bead: 'text.primary' },
  light: { lens: 'plate.rim.base', bead: 'bead.setting' },
} as const;

/** The splash ground's role per face (owed by LB at C0: dark #030C15, light #EFF7F8). */
export const SPLASH_GROUND_ROLE = 'brand.mark.splashCanvas';

/** Android 12's splash icon without an icon background: a 288 dp box, the mark inside its 192 dp circle (CMP-116). */
export const SPLASH_VIEWPORT_DP = 288;
/** An adaptive icon layer is 108 dp; its logo stays inside the 66 dp safe circle. */
export const ADAPTIVE_VIEWPORT_DP = 108;
export const ADAPTIVE_LENS_DP = 60;

export type MarkRole = 'lens' | 'bead';
export type MarkFace = keyof typeof MARK_COLOR_ROLES;
export interface MarkDisc {
  readonly role: MarkRole;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

/** A role's hex from a face's colour tokens; a role the tokens do not hold is a programming error, never a guess. */
export function tokenHex(colors: object, role: string): string {
  let node: unknown = colors;
  for (const key of role.split('.')) {
    node = node !== null && typeof node === 'object' && Object.prototype.hasOwnProperty.call(node, key)
      ? (node as Record<string, unknown>)[key]
      : undefined;
  }
  const hex = node !== null && typeof node === 'object' ? (node as { hex?: unknown }).hex : undefined;
  if (typeof hex !== 'string') {
    throw new Error(`no colour token at ${role}`);
  }
  return hex;
}

/** The lens and bead hex for a face, from that face's colour tokens, by the face's roles. */
export function markColors(colors: object, face: MarkFace): { lens: string; bead: string } {
  const roles = MARK_COLOR_ROLES[face];
  return { lens: tokenHex(colors, roles.lens), bead: tokenHex(colors, roles.bead) };
}

/** Both discs, y down, for a lens of `lensDiameter`, centred in a square `viewport` (the lens box by default). */
export function markDiscs(lensDiameter: number, viewport: number = lensDiameter): readonly [MarkDisc, MarkDisc] {
  const R = lensDiameter / 2;
  const c = viewport / 2;
  const disc = (role: MarkRole): MarkDisc => {
    const d = MARK[role];
    return { role, cx: c + d.cx * R, cy: c + d.cy * R, r: d.r * R };
  };
  return [disc('lens'), disc('bead')];
}
