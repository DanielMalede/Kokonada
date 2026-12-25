// "כמה גיוון" (prototype line 593, dev-spec line 211; docs/contracts H-01, H-02, A-09): how far the NEXT set may stray from
// what the listener marked. Five steps in one stepped bar, the chosen step's word at the end of the title line and the two
// ends under the bar. It is the draft's `persistent.variety`, saved through the same plan edit as the set length.
//  - Hidden when the server sends no `variety` (an older server refuses the key), and the key is then never sent.
//  - Shown but off when there is no connection or no draft; nothing is queued (A-05).
//  - The press shows at once; the save runs behind it. A second press while one is in flight is kept and sent after the
//    first with the fresh version (sent at once it would meet a 409 and be lost). A failed save returns to the saved
//    step and says so.
//  - Above 130% text the bar is five radio rows, one under the other (dev-spec: "בטקסט גדול מ־130%").
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PGText } from '../../../design/pg/components/PGText';
import { StepBar } from '../../../design/pg/components/Selection';
import { RadioMark } from '../../../design/pg/components/Rows';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { withVariety } from '../../../state/v3/planDraft';
import { space, spacing } from '../../../app/theme/pebble';
import { ROW_TITLE, Row } from './kit';
import type { Variety } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';

export const VARIETY_STEPS: readonly Variety[] = ['very_close', 'close', 'middle', 'varied', 'very_varied'];
const WORD = ['music.variety.0', 'music.variety.1', 'music.variety.2', 'music.variety.3', 'music.variety.4'] as const satisfies readonly StrKey[];
/** Dev-spec: above 130% text the steps become a list. */
const LIST_FROM_SCALE = 1.3;
const START = { textAlign: 'left' } as const;
const ID = 'music-variety';

export function VarietyRow({ testID = 'music-variety-row' }: { testID?: string }) {
  const tr = useT();
  const a = useActions();
  const { plan, online } = useApp(useShallow((s) => ({ plan: s.nextPlan, online: s.online })));
  const { fontScale } = usePG();
  const [wanted, setWanted] = useState<Variety | null>(null); // the press, while its save is out
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const queued = useRef<Variety | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const saved = plan?.persistent.variety;
  if (saved === undefined) return null; // an older server, or no draft yet: no control, no key

  const off = !online || !plan;
  const shown = wanted ?? saved;
  const index = VARIETY_STEPS.indexOf(shown);

  const choose = (step: number) => {
    const v = VARIETY_STEPS[step];
    if (off || !v) return;
    setFailed(false);
    setWanted(v);
    queued.current = v;
    if (busy.current) return;
    busy.current = true;
    void (async () => {
      let ok = true;
      while (queued.current !== null) {
        const next = queued.current;
        queued.current = null;
        const r = await a.editPlan((p) => withVariety(p, next));
        if (r !== 'ok') { ok = false; queued.current = null; }
      }
      busy.current = false;
      if (!alive.current) return;
      setWanted(null);
      if (!ok) setFailed(true);
    })();
  };

  const word = tr(WORD[index] ?? WORD[2]);
  return (
    <View testID={testID} style={{ minHeight: spacing.row.minHeight, paddingHorizontal: spacing.row.padX, paddingVertical: spacing.row.padY, gap: space.s8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 }}>
        {/* The title is the group's row title, 16/500 like its neighbours; the chosen word is 14 (prototype L593). */}
        <PGText step="label" weight={ROW_TITLE.weight} accessibilityRole="header" style={[START, { fontSize: ROW_TITLE.size, lineHeight: ROW_TITLE.size * 1.45 }]}>{tr('music.variety')}</PGText>
        <PGText step="label" tone={2} testID={`${ID}-word`} accessibilityLiveRegion="polite">{word}</PGText>
      </View>
      {fontScale >= LIST_FROM_SCALE ? (
        <View>
          {VARIETY_STEPS.map((_, i) => (
            <Row key={i} testID={`${ID}-row.${i}`} role="radio" title={tr(WORD[i])} state={{ selected: i === index, disabled: off }}
              trailing={<RadioMark on={i === index} />} onPress={() => choose(i)} />
          ))}
        </View>
      ) : (
        <>
          <StepBar testID={ID} steps={VARIETY_STEPS.length} value={index} disabled={off} onChange={choose} accessibilityLabel={tr('music.variety')}
            stepLabels={WORD.map((k) => tr(k))} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <PGText step="caption" tone={3}>{tr('music.varietyFrom')}</PGText>
            <PGText step="caption" tone={3}>{tr('music.varietyTo')}</PGText>
          </View>
        </>
      )}
      {failed ? <PGText step="caption" tone={2} testID={`${ID}-failed`} accessibilityLiveRegion="polite" style={START}>{tr('music.varietyFailed')}</PGText> : null}
    </View>
  );
}
