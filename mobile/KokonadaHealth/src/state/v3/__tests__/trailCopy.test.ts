// The sentence of one row of what changed along a set (D-03, H-06): the prototype's words for a change, and nothing said of the
// songs that the server did not say.
import { trailKey } from '../trailCopy';
import { t } from '../../../i18n/v3/t';
import type { MomentRowView } from '../../../net/wire';

const row = (over: Partial<MomentRowView>): MomentRowView => ({ src: 'user', kind: 'steer', d: -1, bodyState: null, at: '2026-12-17T10:05:00.000Z', atTrack: 2, ...over });

it('a press that changed the songs, and an accepted offer, say it in the prototype\'s words', () => {
  expect([trailKey(row({ changed: true })), trailKey(row({ changed: true, d: 1 }))]).toEqual(['trail.steer.softer', 'trail.steer.livelier']);
  expect(trailKey(row({ src: 'hr', kind: 'offer_accepted' }))).toBe('trail.offer_accepted.softer');
  expect(trailKey(row({ src: 'hr', kind: 'offer_accepted', d: 1 }))).toBe('trail.offer_accepted.livelier');
  expect(t('trail.steer.softer', 'he')).toBe('ביקשת רך יותר: מהשיר הבא כל המשך הסט רך יותר מעט.');
  expect(t('trail.offer_accepted.livelier', 'he')).toBe('הוצע כוונון לפי הדופק, ואישרת: מהשיר הבא כל המשך הסט חי יותר מעט.');
});

it('a press that changed no song says that they stayed; a row that does not say claims nothing of them', () => {
  expect([trailKey(row({ changed: false })), trailKey(row({ d: 1, changed: false }))]).toEqual(['trail.steer.softer.kept', 'trail.steer.livelier.kept']);
  expect([trailKey(row({})), trailKey(row({ d: 1 }))]).toEqual(['trail.steer.softer.asked', 'trail.steer.livelier.asked']);
});

it('the other rows keep their sentence; a kind with none, or a change with no direction, draws nothing', () => {
  expect(trailKey(row({ src: 'hr', kind: 'offer_declined', d: null }))).toBe('trail.offer_declined');
  expect(trailKey(row({ d: null }))).toBeNull();
  expect(trailKey(row({ src: 'hr', kind: 'body_state', d: null }))).toBeNull();
});
