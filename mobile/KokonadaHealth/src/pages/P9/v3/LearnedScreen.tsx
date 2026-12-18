// P9 "מה Kokonada למדה" (DEC-213, ADR-0019): the server sends facets with a copy key and counts; the sentence is
// the app's. Until the copy-key grammar is approved, each row reads learned.row.unknown with its counts (see the
// progress file). "לשכוח" per row (H-10) and the reset (H-11) through an erasure dialog; offline, nothing changes.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog, QuietButton, ScreenFrame, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, spacing, stroke } from '../../../app/theme/pebble';

export function LearnedScreen() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const { learned, online, serverDown } = useApp(useShallow((s) => ({ learned: s.learned, online: s.online, serverDown: s.serverDown })));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const reachable = online && !serverDown;
  useEffect(() => { void a.loadLearned(); }, [a]);

  const reset = async () => {
    setBusy(true);
    await a.resetLearned();
    setBusy(false);
    setConfirm(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenFrame testID="learned" covered={confirm}>
        <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View>
        <Txt v="voiceM">{tr('learned.title')}</Txt>
        <Txt v="body" tone={2}>{tr('learned.intro')}</Txt>
        <Txt v="caption" tone={3}>{tr('learned.keep')}</Txt>
        {!reachable ? <Txt v="label" live>{tr('learned.offline')}</Txt> : null}
        {learned.state === 'empty' ? <Txt v="body">{tr('learned.empty')}</Txt> : null}
        {learned.state === 'list' ? (
          <View>
            <Txt v="caption" tone={2}>{tr('learned.rowsNote')}</Txt>
            {learned.facets.map((f) => (
              <View key={f.facetKey} style={{ flexDirection: 'row', alignItems: 'center', minHeight: spacing.row.minHeight, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline), gap: spacing.row.gap }}>
                <View style={{ flex: 1 }}>
                  <Txt v="body">{tr('learned.row.unknown')}</Txt>
                  <Txt v="caption" tone={2}>
                    {[f.fromMoments ? tr('learned.fromMoments', { n: f.fromMoments }) : '', f.fromAnswers ? tr('learned.fromAnswers', { n: f.fromAnswers }) : ''].filter(Boolean).join(' · ')}
                  </Txt>
                </View>
                <QuietButton testID="learned-forget" label={tr('learned.forget')} onPress={() => { void a.forgetFacet(f.facetKey); }} />
              </View>
            ))}
            <QuietButton label={tr('learned.resetAll')} onPress={() => setConfirm(true)} />
          </View>
        ) : null}
      </ScreenFrame>
      {confirm ? (
        <ErasureDialog
          title={tr('lrnreset.title')}
          lines={[]}
          cannotRestore={tr('lrnreset.body')}
          confirm={tr('lrnreset.go')}
          cancel={tr('common.cancel')}
          busy={busy}
          onConfirm={() => { void reset(); }}
          onCancel={() => setConfirm(false)}
        />
      ) : null}
    </View>
  );
}
