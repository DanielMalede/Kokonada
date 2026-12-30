// P9 account deletion in progress (V.delpend, prototype.html line 940): step 1 on the server, then the device. Waiting for
// a connection, waiting on the server, not confirmed (the account stays locked on this device), or cancelled while it is
// still only queued. A legal surface: neutral pebble. Moments that were never uploaded are deleted too and are counted
// here. Layout only: the title in the voice face under the pebble, the status text, the buttons pinned at the bottom
// (one primary, the rest glass), the cancel as a text link.
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PrimaryButton } from '../../../app/ui/primitives';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { PGText } from '../../../design/pg/components/PGText';
import { space } from '../../../app/theme/pebble';
import { Card, GlassCta, LinkButton, PageScroll, Para } from './kit';
import { useOnce } from './useOnce';
import { CENTRED_PEBBLE_TAIL } from './metrics';
import { dayText } from '../../../i18n/v3/format';
import type { DeleteOutcome } from '../../../state/v3/accountSlice';

/** The page is one centred column (prototype L627: `.ab.c`); only the warning tile reads from the start (`text-align:start`). */
const CENTRED = { textAlign: 'center' } as const;

/** The answers after which the screen itself shows what happened (or the person chose to stop): any other says that the try went nowhere. */
const WENT: ReadonlySet<DeleteOutcome> = new Set<DeleteOutcome>(['done', 'sent', 'queued', 'stepup', 'cancelled']);

export function DelPendScreen() {
  const tr = useT();
  const a = useActions();
  const { del, unsent, lang } = useApp(useShallow((s) => ({ del: s.deletion, unsent: s.pendingMoments.length, lang: s.lang })));
  const since = del.since ? dayText(del.since, lang) : '';
  const queued = del.phase === 'queued';
  const lostLine = unsent === 0 ? '' : unsent === 1 ? tr('delpend.moments1') : tr('delpend.momentsN', { n: unsent });
  const unknown = del.check === 'unknown';
  // L627: the title is by state: waiting for a connection while nothing has been tried, "not done yet" once a try went nowhere (or the answer is not confirmed).
  const waiting = queued && del.tries === 0;
  // "Delete now" and "cancel" share one guard (UI-985): a second press, or the other one, while a request is out does nothing.
  const once = useOnce();
  // A try that went nowhere says so (D-6); the deletion stays queued and the store counts the tries.
  const tryNow = async () => {
    const r = await once.run(() => a.retryDeletion().catch(() => 'failed' as const));
    if (r !== undefined && !WENT.has(r)) a.showToast('delpend.tryFailed');
  };
  const check = del.receipt ? (
    queued
      ? <GlassCta label={tr('delpend.check')} disabled={del.check === 'checking'} onPress={() => { void a.checkDeletion(); }} />
      : <PrimaryButton label={tr('delpend.check')} busy={del.check === 'checking'} onPress={() => { void a.checkDeletion(); }} />
  ) : null;
  return (
    <PageScroll testID="delpend" top={0} footer={(
      <View style={{ gap: space.s12 - space.s2 }}>
        {queued ? <PrimaryButton label={tr('delpend.now')} busy={once.busy} onPress={() => { void tryNow(); }} /> : null}
        {check}
        <GlassCta label={tr('delpend.support')} onPress={() => a.openSheet({ kind: 'support' })} />
        {queued ? <LinkButton centered label={tr('delpend.cancel')} onPress={() => { void once.run(() => a.cancelDeletion().catch(() => 'unavailable' as const)); }} /> : null}
      </View>
    )}>
      <PebbleSpace tail={CENTRED_PEBBLE_TAIL} />
      <PGText step="voice.m" style={{ textAlign: 'center' }} accessibilityRole="header">{tr(del.phase === 'busy' ? 'delpend.busy' : waiting ? 'delpend.waiting' : 'delpend.title')}</PGText>
      {queued ? null : <Para size={16} line={1.55} style={CENTRED}>{tr('delpend.step1')}</Para>}
      {unknown ? <Para size={16} line={1.55} live testID="delpend-unknown" style={CENTRED}>{tr('delpend.unknown')}</Para> : null}
      {del.check === 'checking' ? <Para size={16} line={1.55} live style={CENTRED}>{tr('delpend.checking')}</Para> : null}
      {queued && del.tries > 0 ? <Para size={16} line={1.55} style={CENTRED}>{tr(since ? 'delpend.tries' : 'delpend.triesNoSince', { n: del.tries, since })}</Para> : null}
      <Para size={16} line={1.55} style={CENTRED}>{tr('delpend.locked')}</Para>
      {/* One tile (prototype L629): the moments that never went up come first, then the warning about uninstalling; shown while the request is only queued. */}
      {queued ? (
        <Card testID="delpend-uninstall">
          <Para>{lostLine ? `${lostLine} ${tr('delpend.uninstall')}` : tr('delpend.uninstall')}</Para>
        </Card>
      ) : null}
    </PageScroll>
  );
}
