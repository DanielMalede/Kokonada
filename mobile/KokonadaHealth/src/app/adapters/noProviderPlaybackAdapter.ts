// The no-provider playback adapter (B2 P3 charter §2; CMP-001; policy v1 item 34, the tester path): no music
// service is bound, so the port says noProvider, holds an empty set and sends nothing. Its view, were it ever asked
// for one, would carry `provider: 'none'`; SourceTag `provider.beta` never renders from it.

import type { PlaybackPort } from '../ports/playback.ts';

export function createNoProviderPlaybackAdapter(): PlaybackPort {
  const inert = (): void => undefined;
  return {
    availability: () => 'noProvider',
    nowPlaying: () => null,
    subscribe: () => inert,
    toggle: inert,
    next: inert,
    previous: inert,
    retryCover: inert,
    reconnect: inert,
    signIn: inert,
    openStoreListing: inert,
    openInProvider: inert,
    installed: () => null,
    openItemPage: inert,
    upNext: () => [],
    jumpTo: inert,
    openUpNextItem: inert,
    moreLikeThis: { available: false, request: async () => ({ kind: 'failed', reason: 'generic' }) },
  };
}
