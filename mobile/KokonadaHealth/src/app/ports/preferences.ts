// The preferences port (B3 P5 charter §0.10 B3X-2 B′; P9 §3 "Living background"; P9-G: device-local per
// account). P9 writes the switch; the field pages (P2, P10) read it and pass `enabled` to FieldView.
// src/app/adapters/preferencesAdapter.ts implements it over the boot's encrypted store, keyed
// `koko.prefs.<uid>.livingBackground`. Types only.

import type { OnChange, Unsubscribe, WriteResult } from './common.ts';

export interface PreferencesPort {
  /** Synchronous per-uid read; on by default. A failed write's value is kept in memory and read here. */
  livingBackground(): boolean;
  /** Writes it; a failed write (SecureStore false) stays in memory and is retried at the next foreground. */
  setLivingBackground(on: boolean): Promise<WriteResult>;
  subscribe(onChange: OnChange): Unsubscribe;
}
