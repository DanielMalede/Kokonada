// P9 "אישי", the part this round builds: "מה Kokonada למדה", the health-data consent and its withdrawal, and the
// language. The account rows, connections, export and deletion are not built here (track 6 / pending; see the
// progress file).
import React from 'react';
import { Pressable, View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, QuietButton, ScreenFrame, Txt, useUi } from '../../../app/ui/primitives';
import { layout, rgba, space, spacing, stroke } from '../../../app/theme/pebble';
import type { Lang } from '../../../net/wire';

/** Each language by its own name, whatever the app's language (endonyms; not translated). */
const LANG_NAMES: Record<Lang, string> = { he: 'עברית', en: 'English' };

function Row({ title, sub, onPress }: { title: string; sub?: string; onPress: () => void }) {
  const { c } = useUi();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}
      style={{ minHeight: spacing.row.minHeight, minWidth: layout.touchTargetMin, paddingHorizontal: spacing.row.padX, paddingVertical: spacing.row.padY, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline), justifyContent: 'center' }}>
      <Txt v="body" bold>{title}</Txt>
      {sub ? <Txt v="caption" tone={2}>{sub}</Txt> : null}
    </Pressable>
  );
}

export function YouScreen() {
  const tr = useT();
  const a = useActions();
  const lang = useApp((s) => s.lang);
  const grantId = useApp((s) => s.grantId);
  return (
    <ScreenFrame testID="you">
      <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View>
      <Txt v="voiceM">{tr('nav.you')}</Txt>
      <Row title={tr('learned.title')} sub={tr('you.learnedSub')} onPress={() => a.go('learned')} />
      <Row title={tr('you.connect')} onPress={() => a.go('connect')} />
      <Row title={tr('you.music')} onPress={() => a.go('music')} />
      <Row title={tr('you.notif')} onPress={() => a.go('notif')} />
      <Row title={tr(grantId ? 'you.withdraw' : 'you.vault')} onPress={() => a.go('vault')} />
      <Row title={tr('about.title')} onPress={() => a.go('about')} />
      <Txt v="label" tone={2}>{tr('you.lang')}</Txt>
      <View style={{ flexDirection: 'row', gap: space.s8 }}>
        {(['he', 'en'] as const).map((l) => (
          <GlassButton key={l} label={LANG_NAMES[l]} selected={lang === l} onPress={() => a.setLang(l)} />
        ))}
      </View>
    </ScreenFrame>
  );
}
