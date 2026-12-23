// The component gallery (track 1): every Pebble & Glass component on one screen, in the theme and direction the provider
// carries. Night and day, Hebrew and English are four mounts of this one component; the design lab draws each of the four.
// It is a specimen, not a product screen: the words are synthetic (galleryCopy.ts), and nothing it does leaves the screen.
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { PrimaryButton, QuietButton, SecondaryButton } from '../components/Buttons';
import { ErasureDialog } from '../components/ErasureDialog';
import { ProgressBar, RangeText } from '../components/Numbers';
import { PGText } from '../components/PGText';
import { Plate, type PlateDot } from '../components/Plate';
import { Chip, Segmented, StepBar } from '../components/Selection';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';
import { Toggle } from '../components/Toggle';
import { GlassPanel } from '../glass/GlassPanel';
import { useGlassScroll } from '../glass/GlassPanel';
import { ScreenSurface, type SurfaceMood } from '../surface/ScreenSurface';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { STEPS } from '../type/typeScale';
import { GALLERY_COPY, type Lang } from './galleryCopy';

/** The groups, in the order the gallery shows them; each is a `gallery.<id>` block. */
export const GALLERY_SECTIONS = ['buttons', 'selection', 'toggle', 'glass', 'plate', 'tabs', 'progress', 'type', 'sheet', 'erasure'] as const;

const PAD = PEBBLE.layout.screenPadding;
const STEP_COUNT = 5;

function Section({ id, title, children }: { id: (typeof GALLERY_SECTIONS)[number]; title: string; children?: React.ReactNode }) {
  const { t } = usePG();
  return (
    <View testID={`gallery.${id}`} style={styles.section}>
      <PGText step="label" tone={3} style={{ color: rgbaString(t.text[3]) }}>{title}</PGText>
      {children}
    </View>
  );
}

export function ComponentGallery({ lang, topInset = 0, mood }: { lang: Lang; topInset?: number; /** The mood the ink wears behind the specimens; none is the neutral ground. */ mood?: SurfaceMood }) {
  const c = GALLERY_COPY[lang];
  const { direction } = usePG();
  const [chip, setChip] = useState(0);
  const [segment, setSegment] = useState('0');
  const [step, setStep] = useState(2);
  const [on, setOn] = useState(true);
  const [tab, setTab] = useState('home');
  const [dots, setDots] = useState<PlateDot[]>([]);
  const [sheet, setSheet] = useState(false);
  const [erasure, setErasure] = useState(false);

  return (
    <ScreenSurface
      screen="body"
      mood={mood}
      testID="gallery.surface"
      overlays={(
        <>
                <Sheet
                  testID="gallery.sheetView"
                  visible={sheet}
                  onClose={() => setSheet(false)}
                  title={c.sheetTitle}
                  actionBar={<SecondaryButton testID="gallery.sheetAction" label={c.sheetAction} onPress={() => setSheet(false)} />}
                >
                  <PGText step="body">{c.sheetBody}</PGText>
                </Sheet>

                {erasure ? (
                  <ErasureDialog
                    kind={PEBBLE.components.erasureDialog.appliesTo[0]}
                    title={c.erasureTitle}
                    lines={[{ kind: 'deleted', text: c.erasureDeleted }, { kind: 'stays', text: c.erasureStays }]}
                    cancelLabel={c.cancel}
                    confirmLabel={c.confirm}
                    onCancel={() => setErasure(false)}
                    onConfirm={() => setErasure(false)}
                  />
                ) : null}
        </>
      )}
    >
      <SurfaceScroll testID="gallery.scroll" contentContainerStyle={[styles.content, { direction, paddingTop: topInset + PAD.gap }]} showsVerticalScrollIndicator={false}>
        <PGText step="title" accessibilityRole="header">{c.title}</PGText>

        <Section id="buttons" title={c.buttons}>
          <PrimaryButton testID="gallery.primary" label={c.primary} onPress={() => undefined} />
          <SecondaryButton testID="gallery.secondary" label={c.secondary} onPress={() => undefined} />
          <SecondaryButton testID="gallery.secondaryOff" label={c.secondaryOff} onPress={() => undefined} disabled />
          <QuietButton testID="gallery.quiet" label={c.quiet} onPress={() => undefined} />
        </Section>

        <Section id="selection" title={c.selection}>
          <View style={styles.row}>
            {c.chips.map((label, i) => (
              <Chip key={label} testID={`gallery.chip.${i}`} label={label} selected={chip === i} onPress={() => setChip(i)} />
            ))}
          </View>
          <Segmented
            testID="gallery.segmented"
            items={c.segments.map((label, i) => ({ id: String(i), label }))}
            value={segment}
            onChange={setSegment}
          />
          <StepBar testID="gallery.stepBar" steps={STEP_COUNT} value={step} onChange={setStep} accessibilityLabel={c.stepBar} />
        </Section>

        <Section id="toggle" title={c.toggle}>
          <Toggle testID="gallery.toggle" value={on} onChange={setOn} label={c.toggleLabel} description={c.toggleHint} />
        </Section>

        <Section id="glass" title={c.glass}>
          <GlassPanel usage="tiles" radius={PEBBLE.radius.tile} testID="gallery.glassPanel" style={styles.glass}>
            <PGText step="body">{c.glassBody}</PGText>
          </GlassPanel>
        </Section>

        <Section id="plate" title={c.plate}>
          <Plate testID="gallery.plateView" dots={dots} onChange={setDots} listAlternative={{ label: c.plateList, onPress: () => undefined }} />
        </Section>

        <Section id="tabs" title={c.tabs}>
          <TabBar
            testID="gallery.tabBar"
            items={[
              { id: 'home', label: c.tabItems[0], icon: 'tabNow' },
              { id: 'archive', label: c.tabItems[1], icon: 'tabArchive' },
              { id: 'you', label: c.tabItems[2], icon: 'tabBody' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </Section>

        <Section id="progress" title={c.progress}>
          <ProgressBar testID="gallery.progressBar" fraction={0.6} label={c.progressLabel} />
          <RangeText range={c.range} />
        </Section>

        <Section id="type" title={c.type}>
          {STEPS.map((s) => (
            <PGText key={s} step={s} testID={`gallery.type.${s}`}>{c.steps[s]}</PGText>
          ))}
        </Section>

        <Section id="sheet" title={c.sheet}>
          <SecondaryButton testID="gallery.openSheet" label={c.openSheet} onPress={() => setSheet(true)} />
        </Section>

        <Section id="erasure" title={c.erasure}>
          <SecondaryButton testID="gallery.openErasure" label={c.openErasure} onPress={() => setErasure(true)} />
        </Section>
      </SurfaceScroll>

    </ScreenSurface>
  );
}

/** The gallery's list: a ScrollView that tells the glass tiles in it when it scrolls. */
function SurfaceScroll(props: React.ComponentProps<typeof ScrollView>) {
  return <ScrollView {...props} {...useGlassScroll()} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: PAD.x, paddingVertical: PAD.gap, gap: PAD.gap },
  section: { gap: PAD.gap },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: PAD.gap },
  glass: { padding: PAD.gap },
});
