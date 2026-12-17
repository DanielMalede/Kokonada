// The Android layer as JavaScript sees it (seam SM-6; docs/contracts/native.md). Track 2 imports only from here.
// Each facade is its JS fallback until track 5 wires the native module: isSupported() is false and every call
// resolves to a "not available" result, never a throw.

import * as Background from './background';
import * as Outbox from './outbox';
import * as Secure from './secure';
import * as AppLock from './appLock';
import * as Strap from './strap';

export { Background, Outbox, Secure, AppLock, Strap };

export type { NotifTexts, SetServiceConfig, SetServiceUpdate, StartResult, NativeSurface, BackgroundEvents } from './background';
export type { OutboxItem, OutboxState, EnqueueResult, OutboxEvents } from './outbox';
export type { CanAuthenticate, AuthenticateResult, AppLockEvents } from './appLock';
export type { StrapAssociation } from './strap';
export type { Subscription } from './subscription';
