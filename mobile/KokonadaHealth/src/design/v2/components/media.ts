// The F10 media group (PR-F10-B2): the strip, the cover, the Spotify attribution, the link-back, the track meta and row,
// the transport and its progress track. index.ts re-exports it beside core.ts; a page that draws media imports it.

export { AttributionSlot, type AttributionLogos, type AttributionSize, type AttributionSlotProps } from './AttributionSlot/AttributionSlot.tsx';
export { CoverArt, type CoverArtProps, type CoverSource } from './CoverArt/CoverArt.tsx';
export { LinkBack, type LinkBackProps } from './LinkBack/LinkBack.tsx';
export { NowPlayingStrip, type NowPlayingStripProps } from './NowPlayingStrip/NowPlayingStrip.tsx';
export { ProgressTrack, type ProgressTrackProps } from './ProgressTrack/ProgressTrack.tsx';
export { TrackMeta, type TrackMetaProps, type TrackMetaVariant } from './TrackMeta/TrackMeta.tsx';
export { TrackRow, type TrackRowProps } from './TrackRow/TrackRow.tsx';
export { Transport, type TransportLabels, type TransportProps, type TransportRestrictions } from './Transport/Transport.tsx';
