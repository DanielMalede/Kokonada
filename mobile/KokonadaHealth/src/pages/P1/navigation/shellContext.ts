// What ShellRoot hands its own screens (P1's routes, chrome and system hosts): the shell's ports, the
// motion tier, the rendered catalog language and its script. P1-internal: no other page imports it;
// other pages receive their ports from the composition root (src/app/composition.ts).

import { createContext, useContext } from 'react';
import type { CatalogLanguage } from '../../../app/ports/common.ts';
import type { ShellPorts } from './contract.ts';
import type { MotionTier } from '../../../design/v2/motion/useMotionPolicy.ts';
import type { TextScript } from '../../../design/v2/components/Text/Text.tsx';

export interface ShellContextValue {
  readonly ports: ShellPorts;
  readonly tier: MotionTier;
  readonly language: CatalogLanguage;
  readonly script: TextScript;
  /** The bound privacy-policy address and label (legalLinks.ts), passed in so the shell reads one source. */
  readonly privacy: { readonly url: string; readonly label: string };
  /** The bound privacy contact, or null until the held branch adds it. */
  readonly privacyContact: string | null;
  /** Opens an external address: `Linking.openURL` in the app, a recording fake in tests. */
  readonly openURL: (url: string) => Promise<void>;
}

export const ShellContext = createContext<ShellContextValue | null>(null);

export function useShell(): ShellContextValue {
  const value = useContext(ShellContext);
  if (value === null) throw new Error('a P1 screen was rendered with no ShellRoot above it');
  return value;
}
