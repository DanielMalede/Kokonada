'use strict';

// BE-053 (CMP-139) S1 — the token-refresh error classifier. Only a 400 `invalid_grant` is a grant the
// user revoked (or that Spotify expired); every other failure is ours (`client`), Spotify's or the
// network's (`transient`), or unreadable (`unknown`) — and none of those may ever lead to a purge.

process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn(), findById: jest.fn() }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));

const axios = require('axios');
const spotify = require('../app/services/spotify');
const errorHandler = require('../app/middleware/errorHandler');

const httpErr = (status, data) => Object.assign(new Error(`Request failed with status code ${status}`), {
  isAxiosError: true,
  response: { status, data },
});

const TABLE = [
  ['400 invalid_grant', httpErr(400, { error: 'invalid_grant', error_description: 'Refresh token revoked' }), 'revoked'],
  ['400 invalid_client', httpErr(400, { error: 'invalid_client' }), 'client'],
  ['401 invalid_client', httpErr(401, { error: 'invalid_client' }), 'client'],
  ['400 unauthorized_client', httpErr(400, { error: 'unauthorized_client' }), 'client'],
  ['400 invalid_request', httpErr(400, { error: 'invalid_request' }), 'client'],
  ['500', httpErr(500, { error: 'server_error' }), 'transient'],
  ['503 no body', httpErr(503, undefined), 'transient'],
  ['429', httpErr(429, { error: 'rate_limited' }), 'transient'],
  ['network error (no response)', Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }), 'transient'],
  ['timeout (no response)', Object.assign(new Error('timeout of 8000ms exceeded'), { code: 'ECONNABORTED' }), 'transient'],
  ['400 no body', httpErr(400, undefined), 'unknown'],
  ['400 empty string body', httpErr(400, ''), 'unknown'],
  ['401 no body', httpErr(401, undefined), 'unknown'],
  ['401 invalid_grant (not the 400 Spotify sends)', httpErr(401, { error: 'invalid_grant' }), 'unknown'],
];

describe('classifyRefreshError', () => {
  it.each(TABLE)('%s → %s', (_name, err, expected) => {
    expect(spotify.classifyRefreshError(err)).toBe(expected);
  });
});

describe('getValidToken carries the class on the thrown error', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const expiredUser = () => ({
    _id: 'u1',
    spotifyToken: { blob: 'blob-0' },
    getToken: () => ({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() - 1000 }),
    setToken: jest.fn(),
    unmarkModified: jest.fn(),
  });

  it.each([
    ['client', httpErr(401, { error: 'invalid_client' })],
    ['unknown', httpErr(400, undefined)],
  ])('a %s failure is reconnect_required with reason %s', async (reason, err) => {
    axios.post.mockRejectedValueOnce(err);
    await expect(spotify.getValidToken(expiredUser())).rejects.toMatchObject({
      code: 'reconnect_required', statusCode: 401, reason,
    });
  });

  it('a transient failure is rethrown as it came (a server error, not a reconnect prompt)', async () => {
    const err = httpErr(503, undefined);
    axios.post.mockRejectedValueOnce(err);
    await expect(spotify.getValidToken(expiredUser())).rejects.toBe(err);
  });
});

describe('the HTTP wire payload is unchanged by the reason', () => {
  it('errorHandler sends only error and code for a reconnect_required carrying a reason', () => {
    const err = Object.assign(new Error('Spotify session expired — reconnect Spotify'), {
      statusCode: 401, code: 'reconnect_required', reason: 'revoked',
    });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    errorHandler(err, { method: 'GET', originalUrl: '/x' }, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(401);
    expect(Object.keys(res.json.mock.calls[0][0]).sort()).toEqual(['code', 'error']);
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toMatch(/revoked/);
  });
});
