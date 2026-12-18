'use strict';

process.env.GARMIN_CONSUMER_KEY    = 'test_key';
process.env.GARMIN_CONSUMER_SECRET = 'test_secret';

jest.mock('axios');
const axios  = require('axios');
const garmin = require('../app/services/wearable/garmin');

// R-10 (DEC-211): the six-month, six-type backfill is gone; Garmin is asked for its dailies (the resting heart
// rate) over GARMIN_BACKFILL_DAYS only. garminScope.restingOnly.test.js pins the scope; these keep the window
// and the 409 handling the old suite pinned.
describe('garmin.requestRestingHrBackfill', () => {
  beforeEach(() => { jest.clearAllMocks(); axios.get.mockResolvedValue({ status: 202, data: '' }); });

  it('requests dailies only, in one window of GARMIN_BACKFILL_DAYS', async () => {
    await garmin.requestRestingHrBackfill('access', 'secret');

    const urls = axios.get.mock.calls.map(c => c[0]);
    expect(urls.every(u => u.includes('/backfill/dailies?'))).toBe(true);
    for (const t of ['sleeps', 'hrv', 'stressDetails', 'respiration', 'pulseox']) {
      expect(urls.some(u => u.includes(`/backfill/${t}?`))).toBe(false);
    }
    expect(urls.every(u => /summaryStartTimeInSeconds=\d+&summaryEndTimeInSeconds=\d+/.test(u))).toBe(true);
    expect(axios.get).toHaveBeenCalledTimes(Math.ceil(garmin.GARMIN_BACKFILL_DAYS / 90));
  });

  it('swallows a 409 (backfill already requested) without throwing', async () => {
    axios.get.mockRejectedValue({ response: { status: 409 }, message: 'conflict' });
    await expect(garmin.requestRestingHrBackfill('access', 'secret')).resolves.toBeUndefined();
  });
});
