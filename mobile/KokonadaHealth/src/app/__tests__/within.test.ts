// A wait with a limit (RA-A6, RA-A10).
import { within } from '../within';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

it('an answer in time is the answer, a refusal in time is the refusal, and no timer is left', async () => {
  await expect(within(Promise.resolve(3), 100, () => 0)).resolves.toBe(3);
  await expect(within(Promise.reject(new Error('no')), 100, () => 0)).rejects.toThrow('no');
  expect(jest.getTimerCount()).toBe(0);
});

it('no answer: it goes on at the limit, and the late answer changes nothing', async () => {
  let answer!: (n: number) => void;
  const got: number[] = [];
  void within(new Promise<number>((r) => { answer = r; }), 100, () => 0).then((n) => got.push(n));
  await jest.advanceTimersByTimeAsync(99);
  expect(got).toEqual([]);
  await jest.advanceTimersByTimeAsync(1);
  answer(3);
  await jest.advanceTimersByTimeAsync(0);
  expect(got).toEqual([0]);
});
