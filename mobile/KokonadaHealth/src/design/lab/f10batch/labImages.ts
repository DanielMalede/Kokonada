// The lab's own images for the B2 and B3 scenes, drawn by the lab and owned by nobody else: never an artist's cover, never
// a provider's mark. Each is a small PNG inlined as a data URI with its own width and height, so the source carries its
// intrinsic size on the device and under Jest alike (f10BatchScenes.test.tsx reads each header back).
//
//   · square (64 × 64): CoverArt's art. Four flat neutral quadrants in a light frame, so a crop, a tint, a fade or a
//     mirrored layout shows in a capture.
//   · wide (96 × 48, 2:1): art that is not square. CoverArt letterboxes it on surface2 (CA333-1), never crops it.
//   · mark (48 × 48): a neutral ring on transparent, MarkChip's placeholder mark (P6 §G8-6's placeholder). The Health
//     Connect mark is not in the repo's assets; its capture is owed when the asset lands.

export type LabImage = { readonly uri: string; readonly width: number; readonly height: number };

export const LAB_ART: Readonly<Record<'square' | 'wide' | 'mark', LabImage>> = {
  square: {
    width: 64,
    height: 64,
    uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAfElEQVR42u3bIREAQQwEwVMXOScncoLj6o+8h4A0mKrFzfd097e5A+AfETHSvXckAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANgJkJkjVdVIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALATwHt8aQ8UwulIXaI4kwAAAABJRU5ErkJggg==',
  },
  wide: {
    width: 96,
    height: 48,
    uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAAAwCAYAAADuFn/PAAAAhUlEQVR42u3cMRHAMAwEQaMTHMMRHNViFbNwoskWR+C3/9Xdj95rGeEjABExsr33yAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtwAyc2RVNTIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwC0AeUv5ZQc49igiUuaL/QAAAABJRU5ErkJggg==',
  },
  mark: {
    width: 48,
    height: 48,
    uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAAn0lEQVR42u2ZyQ3AMBACXer230TcQR4JsBdI/gZGiryHz7EsC6qIeN5Ou8Blgf4GTwVBh5dBsIJLQFThKRBIYzkEy0wGwTagfl/1n1J81DcF3C/jvoZ5ZhYbiPdYgOxWZQdAlbb3cw4DGMAABjBA+1rgVsLd6NaZQDaRtRgp2w/1I9YqIxZb7VeLI5a7I9brIx44mBAnS22DV6nglrVdF8UUXsTICJ5VAAAAAElFTkSuQmCC',
  },
};
