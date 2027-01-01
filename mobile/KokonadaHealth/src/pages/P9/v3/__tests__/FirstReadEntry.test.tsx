// The first read on the pages of "אישי" (T-4): what takes the skeleton's place plays the prototype's entrance (L87 .enter)
// and a held list comes in with the page. An account with nothing learned is not shown the skeleton again once a read has
// answered "empty", and the reset button stays through a re-read. The vault and the music settings stay one page while
// their tiles give way: the page does not enter a second time.
import React from 'react';
import { act, byTestId, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { accountMount, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { drawn, entranceOf, nativeView } from '../../../../app/ui/__tests__/__fixtures__/entrance';
import { t } from '../../../../i18n/v3/t';
import { LearnedScreen } from '../LearnedScreen';
import { VaultScreen } from '../VaultScreen';
import { MusicScreen } from '../MusicScreen';

const FACETS = [{ facetKey: 'mood:calm', copyKey: 'calm.softer', fromMoments: 3, fromAnswers: 1, fromHeart: false }];
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };

/** The learned read waits here until it is let through: the fake server otherwise answers within the mount. */
function gated(h: Awaited<ReturnType<typeof harness>>) {
  let answer!: () => void;
  const gate = new Promise<void>((resolve) => { answer = resolve; });
  const real = h.srv.http.request;
  h.srv.http.request = (async (...args: Parameters<typeof real>) => {
    if (args[1] === '/api/learned') await gate;
    return real(...args);
  }) as typeof real;
  return () => act(() => answer());
}

describe('learned: a first read and a second visit', () => {
  it('the skeleton comes with the page, and the rows that take its place play the entrance', async () => {
    const h = await harness();
    h.srv.learned = { facets: FACETS, resetAt: null };
    const answer = gated(h);
    const r = await h.mount(<LearnedScreen />);
    const page = entranceOf(drawn(r.root, 'learned-loading')[0]);
    expect(page.parent === null).toBe(false);
    await answer();
    await flush();
    expect(drawn(r.root, 'learned-loading')).toHaveLength(0);
    const rows = entranceOf(drawn(r.root, 'learned-rows')[0]);
    expect(rows === page).toBe(false);
    expect(rows.props.joins).toBe(false);
  });

  it('nothing learned: the next visit says so at once, with no skeleton while it reads again', async () => {
    const h = await harness();
    const first = await h.mount(<LearnedScreen />);
    await flush();
    await act(async () => { first.unmount(); });
    gated(h);
    const second = await h.mount(<LearnedScreen />);
    expect(drawn(second.root, 'learned-loading')).toHaveLength(0);
    expect(texts(second.root)).toContain(t('learned.empty', 'he'));
  });

  it('a held list comes in with the page, and its reset button stays while it is read again', async () => {
    const h = await harness();
    h.srv.learned = { facets: FACETS, resetAt: null };
    const first = await h.mount(<LearnedScreen />);
    await flush();
    await act(async () => { first.unmount(); });
    gated(h);
    const second = await h.mount(<LearnedScreen />);
    expect(entranceOf(drawn(second.root, 'learned-rows')[0]).props.joins).toBe(true);
    expect(byTestId(second.root, 'learned-reset').length + drawn(second.root, 'learned-reset').length).toBeGreaterThan(0);
  });
});

describe.each([
  ['vault', <VaultScreen key="v" />, 'vault-consent'],
  ['music', <MusicScreen key="m" />, 'group-set'],
] as const)('%s at start-up', (id, el, part) => {
  it('is one page from the tiles to its content: the page enters once, the content that takes the tiles\' place plays the entrance', async () => {
    const h = await accountMount({ signedIn: true, boot: false });
    h.signIn(GOOGLE);
    const r = await h.mount(el);
    const page = nativeView(drawn(r.root, id)[0]);
    expect(drawn(r.root, `${id}-loading`)).toHaveLength(1);
    await act(() => h.s().boot());
    await flushAll();
    expect(drawn(r.root, `${id}-loading`)).toHaveLength(0);
    expect(nativeView(drawn(r.root, id)[0]) === page).toBe(true);
    const content = entranceOf(drawn(r.root, part)[0]);
    expect(nativeView(content.findAll((n) => typeof n.type === 'string')[0]) === page).toBe(false);
    expect(content.props.joins).toBe(false);
  });
});
