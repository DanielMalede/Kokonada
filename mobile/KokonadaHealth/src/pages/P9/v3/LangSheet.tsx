// The language sheet (prototype SH.lang, line 1048): a choice of one (a radio group with a drawn tick): "like the phone",
// עברית, English, and the note under the list. The store opens it ({kind:'lang'}), applies the choice, closes the sheet and
// raises the toast of a choice that waits for the end of a set (chooseLang), so this sheet only draws and presses.
import React from 'react';
import { View } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { Glyph, Sheet, SheetHead } from '../../../app/ui/primitives';
import { PGText } from '../../../design/pg/components/PGText';
import type { Lang } from '../../../net/wire';
import { Group, Row } from './kit';
import { useSystemLang } from './stateBridge';

/** Each language by its own name, whatever the app's language (endonyms; not translated). */
export const LANG_NAMES: Record<Lang, string> = { he: 'עברית', en: 'English' };

export function LangSheet() {
  const tr = useT();
  const a = useActions();
  const sys = useSystemLang();
  const close = () => a.closeSheet();
  const options: { id: 'sys' | 'he' | 'en'; name: string; sub?: string }[] = [
    { id: 'sys', name: tr('lang.sys'), sub: tr('lang.sysSub') },
    { id: 'he', name: LANG_NAMES.he }, { id: 'en', name: LANG_NAMES.en },
  ];
  return (
    <Sheet onClose={close} testID="lang-sheet">
      <SheetHead title={tr('you.langSheet.title')} closeLabel={tr('common.close')} onClose={close} />
      <View accessibilityRole="radiogroup" accessibilityLabel={tr('you.langSheet.title')}><Group testID="lang-options">
        {options.map((o) => (
          <Row key={o.id} testID={`lang-${o.id}`} role="radio" state={{ checked: sys.value === o.id, selected: sys.value === o.id }} title={o.name} sub={o.sub}
            trailing={sys.value === o.id ? <Glyph name="check" sizeDp={16} testID="lang-check" /> : <View style={{ width: 16 }} />} onPress={() => sys.set(o.id)} />
        ))}
      </Group></View>
      <PGText step="caption" tone={3} testID="lang-note" style={{ textAlign: 'left', lineHeight: 12 * 1.5 }}>{tr(sys.blocked ? 'lang.noteSet' : 'lang.note')}</PGText>
    </Sheet>
  );
}
