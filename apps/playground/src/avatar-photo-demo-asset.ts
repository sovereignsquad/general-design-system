// Kept outside the phrase-extraction targets: asset data, not copy.
import { gdsBadgeAccentShades } from '@sovereignsquad/gds-core';

const { base: GROUND, deepest: FIGURE } = gdsBadgeAccentShades.ocean;

const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">'
  + `<rect width="48" height="48" fill="${GROUND}"/>`
  + `<circle cx="24" cy="19" r="9" fill="${FIGURE}"/>`
  + `<path d="M7 48c0-11 7-17 17-17s17 6 17 17z" fill="${FIGURE}"/>`
  + '</svg>';

/** A drawn silhouette standing in for a person's photo. */
export const GDS_AVATAR_SAMPLE_PHOTO = `data:image/svg+xml;utf8,${encodeURIComponent(PICTURE)}`;

/** Not a decodable image, so the avatar shows its fallback. */
export const GDS_AVATAR_BROKEN_PHOTO = 'data:image/png;base64,AAAA';

/** A dashed ring, as artwork for the avatar frame slot. */
export const GDS_AVATAR_FRAME_ART = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="6" stroke-dasharray="10 5"/></svg>',
)}`;
