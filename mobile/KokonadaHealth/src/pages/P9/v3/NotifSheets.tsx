// P9 sheets: our own question before Android's (N-08, prototype ntfask L1045), the illustration of Android's notification
// dialog (SYS L1043, the shared system sheet; drawn only where the native layer is absent) and the explanation of offers with
// the screen off (DEC-210, bgintro L1047). Design round 3: the sheets' words are 14 on 1.55, the two answers are the equal
// pair on the sheet's action bar (a grid of 1fr 1fr), and Android's window is Android's, not a card of ours.
import React from 'react';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { EqualPair, Sheet, SystemSheet, Txt } from '../../../app/ui/primitives';
import { useOnce } from './useOnce';

/** The prototype's sheet text: 14 on 1.55 at text.2 (L1045, L1047). */
const BODY_LINE = 1.55;
function SheetBody({ children }: { children: React.ReactNode }) {
  return <Txt v="label" tone={2} line={BODY_LINE}>{children}</Txt>;
}

export function NtfAskSheet() {
  const tr = useT();
  const a = useActions();
  const after = useApp((s) => (s.sheet?.kind === 'ntfask' ? s.sheet.after : 'none'));
  // One question to Android at a time (UI-986): a second "continue" asked again while its dialog was up, and the answer to
  // the second could tell "denied" over the first.
  const once = useOnce();
  return (
    <Sheet onClose={() => a.ntfNo()} testID="ntfask-sheet"
      actions={(
        <EqualPair busy={once.busy} buttons={[
          { testID: 'ntfask-no', label: tr('ntfask.notNow'), onPress: () => a.ntfNo() },
          { testID: 'ntfask-go', label: tr('common.continue'), busy: once.busy, onPress: () => { void once.run(() => a.ntfGo()); } },
        ]} />
      )}>
      <Txt v="voiceS">{tr('ntfask.title')}</Txt>
      <SheetBody>{tr(after === 'bg' ? 'ntfask.bg' : 'ntfask.body')}</SheetBody>
    </Sheet>
  );
}

/** Android's own permission window, as the prototype draws it (SYS): the shared system sheet, "לאפשר" filled and first. */
export function NtfSysSheet() {
  const tr = useT();
  const a = useActions();
  const once = useOnce();
  return (
    <SystemSheet testID="ntfsys-sheet" note={tr('ntfsys.note')} title={tr('ntfsys.title')} onClose={() => a.ntfNo()}
      actions={[
        { label: tr('ntfsys.allow'), filled: true, testID: 'sys-allow', disabled: once.busy, onPress: () => { void once.run(() => a.ntfAnswer('allow')); } },
        { label: tr('ntfsys.deny'), testID: 'sys-deny', disabled: once.busy, onPress: () => { void once.run(() => a.ntfAnswer('deny')); } },
      ]} />
  );
}

export function BgIntroSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => { void a.bgNo(); }} testID="bgintro-sheet" fadeBody
      actions={(
        <>
          <EqualPair buttons={[
            { testID: 'bgintro-no', label: tr('bgi.no'), small: true, onPress: () => { void a.bgNo(); } },
            { testID: 'bgintro-yes', label: tr('bgi.yes'), small: true, onPress: () => { void a.bgYes(); } },
          ]} />
          <Txt v="caption" tone={3}>{tr('bgi.change')}</Txt>
        </>
      )}>
      <Txt v="voiceS">{tr('bgi.title')}</Txt>
      <SheetBody>{tr('bgi.body1')}</SheetBody>
      <SheetBody>{tr('bgi.body2')}</SheetBody>
    </Sheet>
  );
}
