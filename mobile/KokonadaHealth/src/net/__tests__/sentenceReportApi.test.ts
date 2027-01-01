// BE-843 · H-13 as the phone sends it: POST /api/moments/:id/report with the sentence's key, a closed reason and the
// language, and nothing else: never the sentence's text, never words of the person.
import { MomentsApi } from '../momentsApi';

type Sent = { method: string; path: string; body: unknown };
const sent: Sent[] = [];
const api = (answer: { ok: true; status: number; data: unknown } | { ok: false; status?: number; code?: string; error: string }) => new MomentsApi({
  request: async (method: string, path: string, body?: unknown) => { sent.push({ method, path, body }); return answer; },
} as never);

beforeEach(() => { sent.length = 0; });

describe('MomentsApi.report', () => {
  it('posts the key, the reason and the language to the moment\'s own report route, the id encoded', async () => {
    const r = await api({ ok: true, status: 201, data: {} }).report('a/b', { sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' });
    expect(r.ok).toBe(true);
    expect(sent).toEqual([{ method: 'POST', path: '/api/moments/a%2Fb/report', body: { sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' } }]);
  });

  it('a repeat (200) is a success too; a refusal comes back as it is', async () => {
    expect((await api({ ok: true, status: 200, data: {} }).report('m', { sentenceKey: 'rcpt.head.auto', reason: 'other', lang: 'en' })).ok).toBe(true);
    const no = await api({ ok: false, status: 429, code: 'RATE_LIMITED', error: 'RATE_LIMITED' }).report('m', { sentenceKey: 'rcpt.head.auto', reason: 'other', lang: 'en' });
    expect(no).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
  });

  it('sends only the three fields, whatever else an object carries', async () => {
    const extra = { sentenceKey: 'rcpt.head.up', reason: 'offensive', lang: 'he', sentence: 'the text I saw', note: 'mine' } as never;
    await api({ ok: true, status: 201, data: {} }).report('m', extra);
    expect(sent[0].body).toEqual({ sentenceKey: 'rcpt.head.up', reason: 'offensive', lang: 'he' });
  });
});
