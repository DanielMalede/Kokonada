// H-08, H-10 and H-11 answer a done deletion with an empty 204 (backend: status(204).end()). Its json() rejects, as a real
// empty body's does; the call is still a success. RA-401 stays: a 200 that is not JSON is malformed, never a success.
import { ApiClient } from '../apiClient';
import { MomentsApi } from '../momentsApi';
import { LearnedApi } from '../learnedApi';
import { restHttpPort } from '../../app/services';

function over(status: number, text: string, refresh: () => Promise<string | null> = async () => null, first?: number) {
  const calls: string[] = [];
  const fetchImpl = (async (url: string, init: { method: string }) => {
    calls.push(`${init.method} ${url.replace('http://test', '')}`);
    const st = first !== undefined && calls.length === 1 ? first : status;
    return { status: st, ok: st >= 200 && st < 300, json: async () => JSON.parse(st === status ? text : '{}') };
  }) as unknown as typeof fetch;
  const api = new ApiClient({ baseUrl: 'http://test', getAccessToken: () => 'tok', refresh, fetchImpl });
  return { api, http: restHttpPort(api), calls };
}

describe('an empty 204', () => {
  it('MomentsApi.remove, LearnedApi.forget and LearnedApi.reset are done', async () => {
    const { http, calls } = over(204, '');
    expect(await new MomentsApi(http).remove('m1')).toEqual({ ok: true, data: null });
    expect(await new LearnedApi(http).forget('ctx.walking.tempo')).toEqual({ ok: true, data: null });
    expect(await new LearnedApi(http).reset()).toEqual({ ok: true, data: null });
    expect(calls).toEqual(['DELETE /api/moments/m1?forget=true', 'DELETE /api/learned/facets/ctx.walking.tempo', 'POST /api/learned/reset']);
  });

  it('is a success for the plain calls too, and after a 401 that a refresh cured', async () => {
    expect(await over(204, '').api.delete('/api/x')).toEqual({ ok: true, data: null });
    const again = over(204, '', async () => 'tok-2', 401);
    expect(await again.api.delete('/api/x')).toEqual({ ok: true, data: null });
    expect(again.calls).toHaveLength(2);
  });

  it.each([[200, ''], [200, '<html>'], [201, '']])('RA-401: a %i whose body is %j stays malformed', async (status, text) => {
    expect(await over(status, text).api.delete('/api/x')).toMatchObject({ ok: false, malformed: true });
  });
});
