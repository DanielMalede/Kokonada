// Pebble & Glass: the one import path for the design layer (build-plan track 1). Tokens come from the contract through the
// generated module; nothing here reads the Abyss direction or the Aurora palette.
export { PEBBLE, PEBBLE_EXTRAS } from './tokens/pebble.generated';
export { PGProvider, PaletteScope, usePG, type PGEnv, type PGProviderProps } from './theme/PGProvider';
export { bodyPalette, moodPalette, neutralPalette, readMood, nearestAnchor, BODY_WORDS, MOOD_ANCHORS, type BodyWord, type MoodPoint, type MoodReading, type Palette, type Theme } from './color/mood';
export { rgbaString, contrastOn, type Colour } from './color/colour';
export { PALETTE_TRANSITIONS, stepToward, type TransitionKind } from './color/transitions';
export { STEPS, sizeSp, lineHeightFor, textProps, bidiIsolate, tabularNumbers, type Step } from './type/typeScale';
export { motionPlan, type MotionPlan } from './motion/motion';
export { breathScale } from './ink/pebbleModel';
export { createSplashController, splashHideAfterMs, type SplashController, type SplashScheduler } from './motion/splash';
export { PGText, type PGTextProps } from './components/PGText';
export { Pressable48, type Pressable48Props } from './components/Pressable48';
export { PrimaryScope, PrimaryButton, SecondaryButton, QuietButton } from './components/Buttons';
export { Chip, Segmented, StepBar, selectionLook } from './components/Selection';
export { Toggle } from './components/Toggle';
export { Sheet } from './components/Sheet';
export { ErasureDialog, ERASURE_COPY, ERASURE_KINDS, type ErasureKind, type ErasureLine } from './components/ErasureDialog';
export { Plate, addDot, plateLabel, plateToMood, type PlateDot } from './components/Plate';
export { TabBar, type TabItem } from './components/TabBar';
export { ProgressBar, RangeText } from './components/Numbers';
export { GlassPanel, GlassSinkContext, useGlassScroll } from './glass/GlassPanel';
export { GLASS_USAGES, GlassRegistry, glassSpec, type GlassUsage } from './glass/glassModel';
export { InkCanvas } from './ink/InkCanvas';
export { useInkClock, usePebbleGlide, type Placement } from './ink/useInkClock';
export { ScreenSurface, type ScreenSurfaceProps, type SurfaceMood } from './surface/ScreenSurface';
export { SCREENS, LEGAL_SURFACE_SCREENS, ALWAYS_NEUTRAL_SCREENS, isLegalScreen, isNeutralScreen, type ScreenId } from './surface/screens';
export { ComponentGallery, GALLERY_SECTIONS } from './gallery/ComponentGallery';
export type { Lang as GalleryLang } from './gallery/galleryCopy';
