'use strict';

// The 15 style keys as the genre words the model reads and Spotify is searched with (wire.js styleKey; spec r16). One list,
// read by the generation prompt (geminiEngine) and by the variety step that widens or narrows the genres (varietyPlan).
const STYLE_GENRES = Object.freeze({
  pop: 'pop', rock: 'rock', indie: 'indie', elec: 'electronic', hiphop: 'hip hop', rnb: 'r&b', jazz: 'jazz',
  class: 'classical', amb: 'ambient', folk: 'folk', isr: 'israeli', mizr: 'mizrahi', latin: 'latin',
  metal: 'metal', world: 'world music',
});

module.exports = { STYLE_GENRES };
