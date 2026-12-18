// P11 the age check (V.age): a birth month and year, a consent to keep the result, the privacy-policy link. The pickers
// are drawn here and the choice stays in this screen's memory: the birth date is never stored or sent (the age
// contract), the store only learns "16-17" or "under 16" from checkAge. Under 16 goes to the dead end.
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Pebble } from '../../../app/ui/Pebble';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { CheckRow } from '../../../app/ui/forms';
import { layout, rgba, space, spacing, stroke } from '../../../app/theme/pebble';
import type { StrKey } from '../../../i18n/v3/t';

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function AgeScreen() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const online = useApp((s) => s.online);
  const note = useApp((s) => s.toast);
  const [month, setMonth] = useState<number | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [consented, setConsented] = useState(false);
  const [picker, setPicker] = useState<'m' | 'y' | null>(null);
  const [invalid, setInvalid] = useState(false);

  const band = month && year ? a.ageBand(month, year) : null;
  const minor = band === 'minor';
  const bounds = a.ageBounds();
  const years: number[] = [];
  for (let y = bounds.max; y >= bounds.min; y--) years.push(y);

  const go = () => {
    if (!month || !year) return;
    const r = a.checkAge(month, year, consented);
    setInvalid(r === 'invalid');
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenFrame testID="age">
        {!online ? <Txt v="label" live testID="entry-offline">{tr('banner.entryOffline')}</Txt> : null}
        <Pebble face={{ kind: 'empty' }} size={84} legal />
        <Txt v="voiceM">{tr('age.title')}</Txt>
        <Txt v="body" tone={2}>{tr('age.sub')}</Txt>
        <View style={{ flexDirection: 'row', gap: space.s12 }}>
          <GlassButton testID="age-month" label={month ? tr(`month.${month}` as StrKey) : tr('age.month')} accessibilityLabel={tr('age.monthLabel')}
            selected={month !== null} onPress={() => setPicker('m')} style={{ flex: 1 }} />
          <GlassButton testID="age-year" label={year ? String(year) : tr('age.year')} accessibilityLabel={tr('age.yearLabel')}
            selected={year !== null} onPress={() => setPicker('y')} style={{ flex: 1 }} />
        </View>
        <CheckRow label={tr(minor ? 'age.consent18' : 'age.consent')} checked={consented} onChange={setConsented} disabled={!month || !year} />
        {invalid || band === 'invalid' ? <Txt v="label" live testID="age-invalid">{tr('age.invalid')}</Txt> : null}
        <PrimaryButton label={tr('common.continue')} disabled={!month || !year || !consented || band === 'invalid'} onPress={go} />
        <QuietButton label={tr('age.privacy')} onPress={() => a.openDoc('privacy')} />
      </ScreenFrame>
      {picker ? (
        <Sheet onClose={() => setPicker(null)} testID="age-picker">
          <Txt v="voiceS">{tr(picker === 'm' ? 'age.monthLabel' : 'age.yearLabel')}</Txt>
          <ScrollView style={{ maxHeight: 360 }}>
            {(picker === 'm' ? MONTHS : years).map((v) => (
              <Pressable key={v} accessibilityRole="button" accessibilityLabel={picker === 'm' ? tr(`month.${v}` as StrKey) : String(v)}
                onPress={() => { if (picker === 'm') setMonth(v); else setYear(v); setPicker(null); setInvalid(false); }}
                style={{ minHeight: layout.touchTargetMin, justifyContent: 'center', paddingHorizontal: spacing.row.padX, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
                <Txt v="body">{picker === 'm' ? tr(`month.${v}` as StrKey) : String(v)}</Txt>
              </Pressable>
            ))}
          </ScrollView>
          <QuietButton label={tr('common.close')} onPress={() => setPicker(null)} />
        </Sheet>
      ) : null}
    </View>
  );
}
