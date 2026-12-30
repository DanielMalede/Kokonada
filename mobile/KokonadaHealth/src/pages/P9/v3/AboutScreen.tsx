// P9 about (V.about, prototype.html line 631): the version, licences (the fonts are named in their line and kept in the licences page, as the prototype L632 filters its "fonts" row out), who is responsible for the data, complaints,
// the accessibility statement, support, the medical-device statement and the trademarks. A legal surface: neutral pebble. Drawn
// as the prototype draws it: a back bar to "אישי", the pebble small at the top (the surface's, SCN.about at y 196, radius
// 46), the name and version centred under it and one wide glass group of rows 58dp high, a chevron at the end of each that
// opens something.
import React from 'react';
import { View } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { PGText } from '../../../design/pg/components/PGText';
import { APP_VERSION } from '../../../appVersion';
import { space } from '../../../app/theme/pebble';
import { Group, PageScroll, Row } from './kit';
import { ABOUT_PEBBLE_TAIL } from './metrics';
import { BackBar } from '../../../app/ui/primitives';

const ROW_MIN = 58;

export function AboutScreen() {
  const tr = useT();
  const a = useActions();
  return (
    <PageScroll testID="about" top={46}>
      <BackBar label={tr('nav.you')} onPress={() => a.back()} />
      <PebbleSpace tail={ABOUT_PEBBLE_TAIL} />
      <View style={{ alignItems: 'center', gap: space.s2 }}>
        <PGText step="voice.m" style={{ textAlign: 'center' }} accessibilityRole="header">Kokonada</PGText>
        <PGText step="caption" tone={3} testID="about-version" style={{ textAlign: 'center' }}>{tr('about.version', { v: APP_VERSION })}</PGText>
      </View>
      <Group testID="group-about">
        <Row minHeight={ROW_MIN} title={tr('about.licenses')} sub={tr('about.licenses.sub')} chevron onPress={() => a.openDoc('licenses')} />
        <Row minHeight={ROW_MIN} title={tr('about.controller')} sub={tr('about.controller.sub')} />
        <Row minHeight={ROW_MIN} title={tr('about.complaints')} sub={tr('about.complaints.sub')} chevron onPress={() => a.openSheet({ kind: 'rights' })} />
        <Row minHeight={ROW_MIN} title={tr('about.a11y')} sub={tr('about.a11y.sub')} chevron onPress={() => a.openDoc('a11y')} />
        <Row minHeight={ROW_MIN} title={tr('about.support')} sub={tr('about.support.sub')} chevron onPress={() => a.openSheet({ kind: 'support' })} />
        <Row minHeight={ROW_MIN} title={tr('about.medical')} sub={tr('about.medical.sub')} />
        <Row minHeight={ROW_MIN} title={tr('about.trademarks')} sub={tr('about.trademarks.sub')} />
      </Group>
    </PageScroll>
  );
}
