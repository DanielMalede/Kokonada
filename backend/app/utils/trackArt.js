'use strict';

// BE-717: a track's cover, as one URL string, taken only from answers the server already fetched
// (`album.images` on /search, on playlist items and on saved tracks). Nothing here makes a request, and
// nothing carries image bytes. A value reaches the wire or a cache only when it passes the allow-list:
// https, the exact host i.scdn.co, the default port, no user part, no whitespace or control characters.
// Anything else is null and the app draws its placeholder.

const ART_HOST = 'i.scdn.co';
const MAX_URL_LENGTH = 300; // Spotify's cover URLs are about 70 characters
const MIN_WIDTH = 300;

function safeArtUrl(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f\\]/.test(value)) return null; // a backslash is read as a slash by some parsers and not by others (S3-2)
  let u;
  try { u = new URL(value); } catch { return null; }
  if (u.protocol !== 'https:' || u.hostname !== ART_HOST) return null;
  if (u.username || u.password || u.port) return null;
  // S3-2: the value is its own parsed form. A URL parser repairs `https:i.scdn.co/x` and `https://i.scdn.co\@evil/x` into the
  // Spotify host while another reader (the phone, an image loader) sees something else; what passes here is read the same
  // way by every reader. Spotify's cover URLs are already canonical.
  if (u.href !== value) return null;
  return value;
}

/**
 * The smallest image at least 300 px wide, else the largest. An image of another host is skipped. Images with
 * no known width are ignored while any has one; with none known the first valid one is taken.
 * @param {Array<{url?: string, width?: number|null}>} images
 * @returns {string|null}
 */
function pickArtUrl(images) {
  if (!Array.isArray(images)) return null;
  const valid = [];
  for (const im of images) {
    if (!im || typeof im !== 'object') continue;
    const url = safeArtUrl(im.url);
    if (url) valid.push({ url, width: Number.isFinite(im.width) && im.width > 0 ? im.width : null });
  }
  if (valid.length === 0) return null;
  const known = valid.filter((v) => v.width !== null);
  if (known.length === 0) return valid[0].url;
  const big = known.filter((v) => v.width >= MIN_WIDTH);
  if (big.length > 0) return big.reduce((a, b) => (b.width < a.width ? b : a)).url;
  return known.reduce((a, b) => (b.width > a.width ? b : a)).url;
}

/** A track's cover: its own validated `art` string, else its album's images; null when it has none. */
function artOf(track) {
  if (!track || typeof track !== 'object') return null;
  return safeArtUrl(track.art) ?? pickArtUrl(track.album?.images);
}

module.exports = { pickArtUrl, safeArtUrl, artOf, ART_HOST };
