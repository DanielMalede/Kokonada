// The shell's notice slot (B1 P1 spec §2 "Notice slot", §3, §3.1, §6): one notice at a time, in the
// layout flow, on connect and main only (never over a legal line, never over the reader). Precedence:
// the connection banner, the link notice, the policy notice, the readings notice (ingestNotice.ts).
//   · The banner follows connectionDisplay.ts (grace, hold, backOnline only after a visible banner,
//     retryFailed), and the Announcer speaks each transition politely, at most once per 5 s.
//   · The policy notice shows on a tab root only, with its link to the bound address (openURL receives
//     exactly PRIVACY_POLICY_URL, nothing appended, T2) and Dismiss; never the in-app reader.
//   · Ink only; no alert role; nothing blocks use.

import React, { useEffect, useMemo, useReducer, useRef } from 'react';
import { View } from 'react-native';
import { Announcer } from '../../../design/v2/components/Announcer/Announcer.tsx';
import { ConnectionBanner } from '../../../design/v2/components/ConnectionBanner/ConnectionBanner.tsx';
import { InlineNotice } from '../../../design/v2/components/InlineNotice/index.ts';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';
import { useShell } from '../navigation/shellContext.ts';
import { useHeldText } from '../copy/RegulatedText.tsx';
import { BANNER_GRACE_MS, BANNER_HOLD_MS, createConnectionDisplay, type BannerState } from './connectionDisplay.ts';
import { slotNotice } from './ingestNotice.ts';

const ANNOUNCE_GAP_MS = 5000;

export interface SystemStateHostProps {
  /** The active screen is a tab root of main (the policy notice waits elsewhere). */
  readonly onTabRoot: boolean;
  /** A held link's error is waiting to be told (shell.link.notConnected). */
  readonly linkNotice: boolean;
  readonly onLinkDismiss: () => void;
  /** A monotonic clock; performance.now in the app. */
  readonly now?: () => number;
  /** Reports the slot's laid-out height (ChromeHost's notice rect). */
  readonly onHeight?: (height: number) => void;
}

const monotonic = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

export function SystemStateHost({ onTabRoot, linkNotice, onLinkDismiss, now = monotonic, onHeight }: SystemStateHostProps) {
  const { ports, tier, script, privacy, openURL } = useShell();
  const copy = useCopy();
  const held = useHeldText();
  const tokens = useTokens();
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const display = useMemo(() => createConnectionDisplay({ now }), [now]);
  const banner = useRef<BannerState>('hidden');
  const announced = useRef<{ text: string | null; at: number }>({ text: null, at: Number.NEGATIVE_INFINITY });

  useEffect(() => {
    const subs = [ports.connection.subscribe(rerender), ports.ingest.subscribe(rerender), ports.auth.subscribe(rerender)];
    return () => { for (const off of subs) off(); };
  }, [ports]);

  const step = display.next(ports.connection.view());
  banner.current = step.banner;

  // The display may change with no new view (the grace ends, the hold ends): look again then.
  useEffect(() => {
    if (step.banner === 'hidden' && ports.connection.view().status === 'up') return undefined;
    const timer = setTimeout(rerender, step.banner === 'hidden' ? BANNER_GRACE_MS : BANNER_HOLD_MS);
    return () => clearTimeout(timer);
  });

  const policy = onTabRoot && ports.policy.view().show;
  const which = slotNotice({ banner: step.banner, link: linkNotice, policy, readings: ports.ingest.pending() });

  let say: string | null = null;
  if (step.announce !== null) {
    const words = step.announce === 'down' ? copy.text('shell.unreachable.title' as never)
      : step.announce === 'retryFailed' ? copy.text('shell.unreachable.still' as never)
        : step.announce === 'reconnecting' ? copy.text('shell.reconnecting' as never)
          : copy.text('shell.backOnline' as never);
    const t = now();
    if (t - announced.current.at >= ANNOUNCE_GAP_MS || step.announce === 'retryFailed') {
      announced.current = { text: words, at: t };
      say = words;
    }
  }

  const retry = () => {
    display.retried();
    ports.connection.reconnect();
    rerender();
  };

  let content: React.ReactNode = null;
  if (which === 'banner') {
    const b = step.banner;
    content = b === 'down' || b === 'retryFailed'
      ? (
        <ConnectionBanner
          state="down"
          title={copy.text((b === 'down' ? 'shell.unreachable.title' : 'shell.unreachable.still') as never)}
          body={copy.text('shell.offline.body' as never)}
          retry={{ label: copy.text('shell.offline.retry' as never), onPress: retry }}
          script={script}
          tier={tier}
          testID="systemState.banner"
        />
      )
      : <ConnectionBanner state={b === 'reconnecting' ? 'reconnecting' : 'backOnline'} label={copy.text((b === 'reconnecting' ? 'shell.reconnecting' : 'shell.backOnline') as never)} script={script} tier={tier} testID="systemState.banner" />;
  } else if (which === 'link') {
    content = <InlineNotice body={copy.text('shell.link.notConnected' as never)} script={script} actions={[{ kind: 'button', label: copy.text('shell.notice.dismiss' as never), onPress: onLinkDismiss }]} testID="systemState.link" />;
  } else if (which === 'policy') {
    const body = held('shell.notice.policyChanged');
    content = (
      <View testID="systemState.policy">
        <InlineNotice
          body={body === '' ? privacy.url : body}
          script={script}
          selectable
          actions={[
            { kind: 'link', label: privacy.label, onPress: () => { void openURL(privacy.url).catch(() => {}); } },
            { kind: 'button', label: copy.text('shell.notice.dismiss' as never), onPress: () => { ports.policy.dismiss(); rerender(); } },
          ]}
          testID="systemState.policy.notice"
        />
      </View>
    );
  } else if (which === 'readings') {
    content = (
      <InlineNotice
        body={copy.text('shell.notice.readingsRejected' as never)}
        script={script}
        actions={[{ kind: 'button', label: copy.text('shell.notice.dismiss' as never), onPress: () => { ports.ingest.dismiss(); rerender(); } }]}
        testID="systemState.readings"
      />
    );
  }

  return (
    <View testID="systemState" onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)} style={content === null ? null : { paddingVertical: tokens.base.spacing['3'] }}>
      <Announcer message={say} />
      {content}
    </View>
  );
}
