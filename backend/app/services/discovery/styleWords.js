'use strict';

// The 15 style keys as the genre words the model reads and Spotify is searched with (wire.js styleKey; spec r16). One list,
// read by the generation prompt (geminiEngine) and by the variety step that widens or narrows the genres (varietyPlan).
const STYLE_GENRES = Object.freeze({
  pop: 'pop', rock: 'rock', indie: 'indie', elec: 'electronic', hiphop: 'hip hop', rnb: 'r&b', jazz: 'jazz',
  class: 'classical', amb: 'ambient', folk: 'folk', isr: 'israeli', mizr: 'mizrahi', latin: 'latin',
  metal: 'metal', world: 'world music',
});

// BE-835: how a style is recognised in a genre or in a search phrase. Spotify names an artist's genres in its own words
// ("israeli rock", "heavy metal", "contemporary r&b"), so a style is met by a whole word (or two) inside the text, never by
// equality. The list is closed and short: a word that would also name another style ("pop" inside "pop rock") stays a match for
// both, which is the truth of the genre; a style Spotify has no word for here is not guessed.
const MATCH_WORDS = Object.freeze({
  pop: ['pop'], rock: ['rock'], indie: ['indie'], elec: ['electronic', 'electro', 'edm', 'techno', 'house', 'trance'],
  hiphop: ['hip hop', 'rap'], rnb: ['r&b', 'rnb'], jazz: ['jazz'], class: ['classical'], amb: ['ambient'], folk: ['folk'],
  isr: ['israeli'], mizr: ['mizrahi'], latin: ['latin', 'reggaeton'], metal: ['metal'], world: ['world'],
});

const norm = (text) => ` ${String(text ?? '').toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim()} `;

/** The closed style keys of a list, each once, in order. */
const styleKeys = (list) => (Array.isArray(list) ? [...new Set(list.filter((k) => typeof k === 'string' && Object.hasOwn(STYLE_GENRES, k)))] : []);

/** The genre words of style keys (the words a search or a seed is built from). */
const styleWordsOf = (keys) => styleKeys(keys).map((k) => STYLE_GENRES[k]);

/** True when `text` (a genre, a seed, a search phrase) names one of the styles. */
function textNamesStyle(text, keys) {
  const t = norm(text);
  return styleKeys(keys).some((k) => MATCH_WORDS[k].some((w) => t.includes(` ${w} `)));
}

/** True when any of a song's artist genres names one of the styles: the one place a song's style is known (empty genres: not known). */
const genresNameStyle = (genres, keys) => (Array.isArray(genres) ? genres : []).some((g) => textNamesStyle(g, keys));

/** A search phrase without the words of the given styles ("ambient chill" without ambient is "chill"); '' when nothing is left. */
function stripStyleWords(text, keys) {
  let out = ` ${String(text ?? '').trim()} `;
  for (const k of styleKeys(keys)) for (const w of MATCH_WORDS[k]) out = out.replace(new RegExp(`(?<= )${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?= )`, 'gi'), '');
  return out.replace(/\s+/g, ' ').trim();
}

module.exports = { STYLE_GENRES, styleKeys, styleWordsOf, textNamesStyle, genresNameStyle, stripStyleWords };
