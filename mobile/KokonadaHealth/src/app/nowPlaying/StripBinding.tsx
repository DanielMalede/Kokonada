// The now-playing strip's binding (B2 P3 charter §1; P1-L B: B2 owns the strip's content, tap and link-back). The
// composition root binds it to ShellPorts.nowPlaying.Strip; P1's ChromeHost places it (tabs, pushed, modal) and reads
// only its laid-out height. It owns its own presence: absent while nothing of ours plays, on a foreign track and with
// no provider. Row 1 opens P3, single-flight (RA-92; NowPlayingStrip holds the latch while the push is in flight);
// row 2 carries the attribution and the strip's own LinkBack (CA-B2-04), once the install probe has answered.
// It never pauses on a cover failure: that is the adapter's one decision (RA-98); it only says so.

import React, { useEffect, useReducer, type ComponentType } from 'react';
import type { PlaybackPort } from '../ports/playback.ts';
import type { StripPlacement } from '../ports/shell.ts';
import { NowPlayingStrip } from '../../design/v2/components/index.ts';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import { LOCKED, p3Text } from '../../pages/P3/copy/keys.ts';
import { SPOTIFY_LOGOS } from '../../pages/P3/spotifyLogos.ts';

export interface StripBindingDeps {
  readonly port: PlaybackPort;
  /** Pushes P3.playing; resolves when the push settled (the strip's single-flight latch waits on it). */
  readonly openPlaying: () => Promise<unknown>;
}

export function createStripBinding({ port, openPlaying }: StripBindingDeps): ComponentType<{ readonly placement: StripPlacement }> {
  // The placement is ChromeHost's; the strip draws the same in each (P2 spec §8).
  function StripBinding(_props: { readonly placement: StripPlacement }) {
    const [, bump] = useReducer((n: number) => n + 1, 0);
    useEffect(() => port.subscribe(bump), []); // the port is fixed for this binding's life
    const copy = useCopy();
    const t = (key: string) => p3Text(copy, key);
    const view = port.nowPlaying();
    if (view === null || view.foreign || port.availability() === 'noProvider') return null;
    const installed = port.installed?.() ?? null;
    const notInstalled = installed === false || port.availability() === 'notInstalled';
    const label = installed === null && !notInstalled ? null : notInstalled ? LOCKED.get : LOCKED.open;
    const fallback = { title: t('track.unknownTitle'), artist: t('track.unknownArtist') };
    const title = view.title ?? fallback.title;
    const secondLine = view.coverFailed !== null ? t('strip.coverFailed') : view.artist;
    return (
      <NowPlayingStrip
        cover={view.cover}
        title={view.title}
        secondLine={secondLine}
        fallback={fallback}
        script="latin"
        accessibilityLabel={`${t('strip.a11y')}: ${title}, ${secondLine ?? fallback.artist}`}
        accessibilityHint={t('strip.hint')}
        onOpen={openPlaying}
        attribution={{ logos: SPOTIFY_LOGOS, label: LOCKED.provider }}
        linkBack={{ label, onPress: () => port.openInProvider(), hint: t(notInstalled ? 'linkBack.hint.store' : 'linkBack.hint.app') }}
      />
    );
  }
  return StripBinding;
}
