// P13 the server-down screen (V.down, prototype:889; actions downretry :916 and downgo :917): the server does not answer at
// the start. A view: what to say and two callbacks in, nothing out but a press. "Try again" is the one primary; "continue
// without the server" is drawn only when there is something to continue with (a signed-in account or a connected Spotify,
// as the prototype's `acct || spotOk`), and keeps working while a retry is under way. The prototype's other three "no
// answer" cases (the network without internet, a wrong phone clock, maintenance) share the layout with their own words.
import React from 'react';
import { View } from 'react-native';
import { GlassButton, PrimaryButton, Txt, useUi } from '../../../app/ui/primitives';
import { glassLook } from '../../../design/pg/components/glassStyle';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { t } from '../../../i18n/v3/t';
import { PLAIN } from './plainMetrics';
import { PLAIN_LINE, PlainLayout, type PlainFrame } from './PlainLayout';

type Common = {
  /** There is something to carry on with: the "continue without the server" button is drawn. */
  canContinue: boolean;
  /** A retry is under way: the button becomes the status "בודקים…". */
  busy?: boolean;
  onRetry: () => void;
  onContinue: () => void;
  frame?: PlainFrame;
};
export type DownScreenProps = Common & ({ kind?: 'server' | 'captive' | 'clock' } | { kind: 'maint'; /** "14:30": until when the server is down. */ until: string });

export function DownScreen(props: DownScreenProps) {
  const { canContinue, busy, onRetry, onContinue, frame } = props;
  const { lang } = useUi();
  const env = usePG();
  const tr = (k: Parameters<typeof t>[0], vars?: Record<string, string | number>) => t(k, lang, vars);
  const kind = props.kind ?? 'server';
  const title = kind === 'captive' ? tr('down.captive.title') : kind === 'clock' ? tr('down.clock.title') : kind === 'maint' ? tr('down.maint.title') : tr('down.title');
  const body = kind === 'captive' ? tr('down.captive.body') : kind === 'clock' ? tr('down.clock.body')
    : props.kind === 'maint' ? tr('down.maint.body', { time: props.until }) : canContinue ? tr('down.bodyContinue') : tr('down.body');
  return (
    <PlainLayout id="down" frame={frame} title={title}
      actions={<>
        {busy ? (
          <View testID="down-busy" accessibilityRole="progressbar" accessibilityState={{ busy: true }} accessibilityLiveRegion="polite"
            style={[glassLook(env, PEBBLE.radius.pill, 'button'), { minHeight: PLAIN.ctaHeight, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' }]}>
            <Txt v="body" tone={2}>{tr('down.checking')}</Txt>
          </View>
        ) : <PrimaryButton label={tr('down.retry')} onPress={onRetry} />}
        {canContinue ? <GlassButton size="cta" testID="down-continue" label={tr('down.continue')} onPress={onContinue} style={{ alignSelf: 'stretch' }} /> : null}
      </>}>
      <Txt v="body" tone={2} style={PLAIN_LINE.body}>{body}</Txt>
    </PlainLayout>
  );
}
