// The regulated-slot gate (B1 P1 charter §0.3, RA-121, RA-158; pin shadow.regulatedSlots). A route
// enters navigation only when every regulated key it renders is approved. The tabs routes also carry
// the shell's own R key, the policy notice drawn in their notice slot (item 92).
//
// mode 'enforce' is the production rule: a route with any key that is not approved stays out.
// mode 'preview' is the owner's full test build only (never merged to main): every route enters, its R
// slots render held (ReservedSlot), and the refused list still names each one, so the cutover flips the
// mode and nothing else.

import type { PageRoute } from './contract.ts';
import { SHELL_MAIN_R_KEYS } from '../copy/keys.ts';

export type KeyStatus = (key: string) => 'approved' | 'proposed' | 'unknown';
export type GateMode = 'enforce' | 'preview';

export interface GateResult {
  readonly admitted: readonly PageRoute[];
  readonly refused: ReadonlyArray<{ readonly name: string; readonly keys: readonly string[] }>;
}

export function gateRoutes(routes: readonly PageRoute[], status: KeyStatus, { mode }: { readonly mode: GateMode }): GateResult {
  const admitted: PageRoute[] = [];
  const refused: Array<{ name: string; keys: string[] }> = [];
  for (const route of routes) {
    const keys = route.group === 'tabs' ? [...route.regulatedKeys, ...SHELL_MAIN_R_KEYS] : [...route.regulatedKeys];
    const open = keys.filter((k) => status(k) !== 'approved');
    if (open.length > 0) refused.push({ name: route.name, keys: open });
    if (open.length === 0 || mode === 'preview') admitted.push(route);
  }
  return { admitted, refused };
}
