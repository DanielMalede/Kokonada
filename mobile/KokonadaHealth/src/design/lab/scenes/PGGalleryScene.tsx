// The Pebble & Glass component gallery as a lab scene: the gallery on its own ink, in the id's face (dark is night, light is
// day) and language. It reads the layout direction from the device, as the app does, so the launch's dir extra decides it.
// Synthetic words only (pg/gallery/galleryCopy.ts); a press changes nothing outside the scene.
import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { ComponentGallery } from '../../pg/gallery/ComponentGallery';
import { PGProvider } from '../../pg/theme/PGProvider';
import type { LabFaceId } from '../fonts';
import type { LabParams } from '../params';
import { pgGallery } from '../pg/pgIds';
import { Probe } from '../probe/Probe';

/** The type scale's steps: Heebo at 400 and 500, the strong 600 of a chosen item, and the voice steps in Bellefair. */
export const PG_GALLERY_SCENE_FONTS: readonly LabFaceId[] = ['Heebo-Regular', 'Heebo-Medium', 'Heebo-SemiBold', 'Bellefair-Regular'];

export function PGGalleryScene({ params }: { readonly params: LabParams }) {
  const { face, lang } = pgGallery(params.scene);
  return (
    <Probe id="stage" style={styles.stage}>
      <PGProvider theme={face === 'dark' ? 'night' : 'day'}>
        <ComponentGallery lang={lang} topInset={StatusBar.currentHeight ?? 0} />
      </PGProvider>
    </Probe>
  );
}

const styles = StyleSheet.create({ stage: { flex: 1 } });
