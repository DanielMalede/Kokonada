// backend/tests/withVectorBudget.test.js
const { withVectorBudget } = require('../app/services/discovery/withVectorBudget');

const slow = (ms, val) => new Promise(r => setTimeout(() => r(val), ms));

describe('withVectorBudget', () => {
  it('returns the value when it settles in time', async () => {
    expect(await withVectorBudget(slow(5, ['a']), 100, [])).toEqual(['a']);
  });
  it('returns the fallback when the promise is too slow', async () => {
    expect(await withVectorBudget(slow(100, ['a']), 10, [])).toEqual([]);
  });
  it('returns the fallback when the promise rejects', async () => {
    expect(await withVectorBudget(Promise.reject(new Error('boom')), 100, [])).toEqual([]);
  });
});

// BE-381 RA-4: after a timeout the still-pending first query races the retry.
describe('firstNonEmpty', () => {
  const { firstNonEmpty } = require('../app/services/discovery/withVectorBudget');
  const later = (ms, val) => new Promise(r => setTimeout(() => r(val), ms));
  const laterReject = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('x')), ms));

  it('resolves with the first non-empty result, even when an empty one settled earlier', async () => {
    expect(await firstNonEmpty([later(1, []), later(30, ['a'])], [])).toEqual(['a']);
  });
  it('resolves with the earlier of two non-empty results', async () => {
    expect(await firstNonEmpty([later(40, ['slow']), later(1, ['fast'])], [])).toEqual(['fast']);
  });
  it('a rejection is ignored while another racer can still answer', async () => {
    expect(await firstNonEmpty([laterReject(1), later(20, ['a'])], [])).toEqual(['a']);
  });
  it('resolves the fallback once every racer is empty or rejected', async () => {
    expect(await firstNonEmpty([later(1, []), laterReject(5)], ['fb'])).toEqual(['fb']);
    expect(await firstNonEmpty([], ['fb'])).toEqual(['fb']);
  });
  it('treats a non-array result as empty', async () => {
    expect(await firstNonEmpty([later(1, undefined), later(5, ['a'])], [])).toEqual(['a']);
  });
});
