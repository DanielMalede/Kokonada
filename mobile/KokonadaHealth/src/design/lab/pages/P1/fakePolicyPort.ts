// The lab's policy port (manifest `policy: fake`): shown until dismissed, in memory only.
import type { PolicyPort } from '../../../../app/ports/shell.ts';

export function createFakePolicyPort(show = true): PolicyPort {
  let shown = show;
  return { view: () => ({ show: shown, version: shown ? 2 : null }), dismiss: () => { shown = false; } };
}
