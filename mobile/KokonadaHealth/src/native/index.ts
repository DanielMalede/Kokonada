// The Android layer as JavaScript sees it (seam SM-6; docs/contracts/native.md). Track 2 imports only from here.
// Each facade calls its Kotlin module on Android (track 5) and falls back where it is absent: isSupported() is
// false and every call resolves to a "not available" result, never a throw.

import * as Background from './background';
import * as Outbox from './outbox';
import * as Secure from './secure';
import * as AppLock from './appLock';
import * as Strap from './strap';
import * as Signals from './signals';

export { Background, Outbox, Secure, AppLock, Strap, Signals };

export type { NotifTexts, SetServiceConfig, SetServiceUpdate, StartResult, NativeSurface, BackgroundEvents, ChannelKey, LaunchTarget, NotificationsState, ReminderConfig, ReminderSlot, RequestDoneConfig, SetReadyConfig } from './background';
export type { OutboxItem, OutboxState, EnqueueResult, OutboxEvents } from './outbox';
export type { CanAuthenticate, AuthenticateResult, AppLockEvents } from './appLock';
export type { StrapAssociation } from './strap';
export type { ExitCause, PauseCause } from './signals';
export type { Subscription } from './subscription';
