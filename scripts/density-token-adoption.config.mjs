// Spacing literals not governed by the density axis.
//
// Keyed by `file:line` so an entry stops matching when the line moves.
export const DENSITY_ALLOWLIST = {
  'packages/gds-core/src/GdsGeneratedThumbnail.tsx:261': {
    reason:
      'Pixel geometry inside a GENERATED image, not page layout. The thumbnail composes a '
      + 'fixed-dimension raster whose internal padding is part of the image design; scaling it '
      + 'with the page density would change the picture, not the layout around it. Imagery '
      + 'geometry belongs to #563/#564.',
    reviewBy: '2027-02-01',
  },
};
