// The sentence of one row of what changed along a set (D-03, H-06): the prototype's words for a change, and nothing said of the
// songs that the server did not say.
import { trailKey } from '../trailCopy';
import { t } from '../../../i18n/v3/t';
import { STRINGS } from '../../../i18n/v3/strings';
import type { MomentRowView } from '../../../net/wire';

const row = (over: Partial<MomentRowView>): MomentRowView => ({ src: 'user', kind: 'steer', d: -1, bodyState: null, at: '2026-12-17T10:05:00.000Z', atTrack: 2, ...over });

it('a press that changed the songs, and an accepted offer, say it in the prototype\'s words', () => {
  expect([trailKey(row({ changed: true })), trailKey(row({ changed: true, d: 1 }))]).toEqual(['trail.steer.softer', 'trail.steer.livelier']);
  expect(trailKey(row({ src: 'hr', kind: 'offer_accepted', changed: true }))).toBe('trail.offer_accepted.softer');
  expect(trailKey(row({ src: 'hr', kind: 'offer_accepted', d: 1, changed: true }))).toBe('trail.offer_accepted.livelier');
  expect(t('trail.steer.softer', 'he')).toBe('ביקשת רך יותר: מהשיר הבא כל המשך הסט רך יותר מעט.');
  expect(t('trail.offer_accepted.livelier', 'he')).toBe('הוצע כוונון לפי הדופק, ואישרת: מהשיר הבא כל המשך הסט חי יותר מעט.');
});

// BE-869, BE-889: the server stores `changed` only as true, so a row either says the songs changed or says nothing of them. The sentence that said "the songs
// stayed the same" (`.kept`) can no longer come for a new moment; a row without `true` claims nothing, for a press and for an accepted offer alike.
it('a press, or an accepted offer, whose row does not say true claims nothing of the songs: it says only what was asked or confirmed', () => {
  expect([trailKey(row({})), trailKey(row({ d: 1 })), trailKey(row({ changed: false }))]).toEqual(['trail.steer.softer.asked', 'trail.steer.livelier.asked', 'trail.steer.softer.asked']);
  expect([trailKey(row({ src: 'hr', kind: 'offer_accepted' })), trailKey(row({ src: 'hr', kind: 'offer_accepted', d: 1 })), trailKey(row({ src: 'hr', kind: 'offer_accepted', changed: false }))])
    .toEqual(['trail.offer_accepted.asked', 'trail.offer_accepted.asked', 'trail.offer_accepted.asked']);
  expect(t('trail.offer_accepted.asked', 'he')).toBe('הוצע כוונון לפי הדופק, ואישרת.');
  expect(t('trail.offer_accepted.asked', 'he')).not.toMatch(/מהשיר הבא|רך יותר|חי יותר/);
});

it('no sentence of the trail speaks of songs that stayed the same', () => {
  expect(Object.keys(STRINGS).filter((k) => k.startsWith('trail.') && k.endsWith('.kept'))).toEqual([]);
});

it('the other rows keep their sentence; a kind with none, or a change with no direction, draws nothing', () => {
  expect(trailKey(row({ src: 'hr', kind: 'offer_declined', d: null }))).toBe('trail.offer_declined');
  expect(trailKey(row({ d: null }))).toBeNull();
  expect(trailKey(row({ src: 'hr', kind: 'body_state', d: null }))).toBeNull();
});
