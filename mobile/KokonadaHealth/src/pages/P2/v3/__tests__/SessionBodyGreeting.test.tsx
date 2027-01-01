// UI-1005 on the board: a returning person with a body reading is greeted, the body in the sentence (:522 rt); the first run keeps
// the body's own title. Real store over the fake server's body_state push.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { greetingKey } from '../../../../state/v3/boardHeader';
import { isolated } from '../../../../i18n/v3/format';
import { SessionScreen } from '../SessionScreen';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);

describe('the greeting with a body reading', () => {
  it('returning: the greeting stays and the body is in its sentence', async () => {
    const h = await harness({ granted: true });
    await act(() => h.store.setState({ firstRun: false } as never));
    const r = await h.mount(<SessionScreen />);
    await act(() => h.srv.push('body_state', { v: 3, bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null }));
    const part = greetingKey(new Date());
    const tx = texts(r.root);
    expect(tx).toContain(`${he(`greet.${part}` as StrKey)}.`);
    expect(tx).toContain(he('session.hint.bodyGreet', { body: he('body.quiet'), ask: he(`greet.ask.${part}` as StrKey) }));
    expect(tx).not.toContain('הגוף שלך עכשיו.');
  });
});

// UI-1144 (:522 ho): a returning Google account is greeted by its name; an e-mail account by the time of day alone.
describe('the greeting with the name', () => {
  const session = (kind: 'google' | 'email', name: string | null) => ({ id: 'u1', kind, email: 'a@b.c', newPhoneUntil: null, name });
  it.each([
    ['google', 'דניאל', (g: string) => `${g}, ${isolated('דניאל')}.`],
    ['email', 'דניאל', (g: string) => `${g}.`],
    ['google', null, (g: string) => `${g}.`],
  ] as const)('%s, name %s', async (kind, name, want) => {
    const h = await harness();
    await act(() => h.store.setState({ firstRun: false, session: session(kind, name) } as never));
    const r = await h.mount(<SessionScreen />);
    const part = greetingKey(new Date());
    expect(texts(r.root)).toContain(want(he(`greet.${part}` as StrKey)));
  });
});

