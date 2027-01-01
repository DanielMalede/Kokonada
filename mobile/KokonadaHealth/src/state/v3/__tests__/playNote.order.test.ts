// Two signals at once: which one the note tells. The order is what the person can act on now, then what is proved, then what goes on
// meanwhile: the set's own end, a song on its way, a song that did not start, Spotify closed, another device, the pause's cause, the strap.
import { playNoteOf } from '../playNote';

type In = Parameters<typeof playNoteOf>[0];
const quiet: In = { phase: 'playing', sound: 'ok', paused: false, cause: null, longEnd: false, strapGone: false };
const all: In = { ...quiet, paused: true, cause: 'call', strapGone: true };

it.each([
  ['a song on its way', 'loading', ['buffer', null]],
  ['a song that did not start', 'stopped', ['fail', null]],
  ['Spotify closed', 'closed', ['spclosed', null]],
  ['another device', 'elsewhere', ['device', null]],
  ['nothing of Spotify\'s: the cause of the pause', 'ok', ['ext', 'call']],
] as const)('%s comes before a call and a lost strap', (_n, sound, want) => {
  const n = playNoteOf({ ...all, sound });
  expect([n.playIssue, n.extKind]).toEqual(want);
});

it('a lost strap is told only when the music is fine', () => {
  expect(playNoteOf({ ...quiet, strapGone: true }).playIssue).toBe('source');
  expect(playNoteOf({ ...quiet, strapGone: true, paused: true })).toEqual({ playIssue: 'ext', extKind: 'out' });
});

it('out of a playing set only the long pause is told, whatever else is known', () => {
  for (const sound of ['ok', 'loading', 'stopped', 'closed', 'elsewhere'] as const) {
    expect(playNoteOf({ ...all, sound, phase: 'ended', longEnd: true })).toEqual({ playIssue: 'ext', extKind: 'long' });
    for (const phase of ['idle', 'building', 'failed', 'ready', 'ended'] as const) expect(playNoteOf({ ...all, sound, phase })).toEqual({ playIssue: null, extKind: null });
  }
});
