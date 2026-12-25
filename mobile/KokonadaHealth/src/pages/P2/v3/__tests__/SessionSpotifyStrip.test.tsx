// The board's Spotify strip (prototype WELL :337, :520, :530): what the store knows (expired, none, not installed), its button, and
// the main button falling back to saving the moment while Spotify cannot play. No Premium and the other device only when Spotify and the phone proved it.
import React from 'react';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { SessionScreen } from '../SessionScreen';
import { wellOf, spotifyReady } from '../boardSpotify';

const dev = (o: Partial<{ loaded: boolean; spotify: any; spotifyInstalled: boolean | null; spotifyPremium: boolean | null; spotifyElsewhere: boolean }>) =>
  ({ loaded: true, spotify: 'connected' as const, spotifyInstalled: true as boolean | null, spotifyPremium: null as boolean | null, spotifyElsewhere: false, ...o });

async function board(device: Parameters<typeof dev>[0], withTap = false) {
  const h = await harness();
  const r = await h.mount(<SessionScreen />);
  await act(() => h.store.setState((s) => ({ device: { ...s.device, ...device }, nextPlan: s.nextPlan ?? ({ persistent: { setLenMin: 30 } } as any) })));
  if (withTap) await act(() => h.store.setState({ taps: [{ x: 0.5, y: 0.5, at: 1 } as any] }));
  return { h, r };
}

describe('the model', () => {
  it('names only what the store knows', () => {
    expect(wellOf(dev({ spotify: 'expired' }))?.kind).toBe('expired');
    expect(wellOf(dev({ spotify: 'not_connected' }))?.kind).toBe('none');
    expect(wellOf(dev({ spotify: 'revoked' }))?.kind).toBe('none');
    expect(wellOf(dev({ spotifyInstalled: false }))?.kind).toBe('missing');
    expect(wellOf(dev({}))).toBeNull();
    expect(wellOf(dev({ loaded: false, spotify: 'unknown' }))).toBeNull();
    expect(wellOf(dev({ spotify: 'unknown' }))).toBeNull();
  });
  it('no Premium and another device: only what was told, and only while Spotify is linked', () => {
    expect(wellOf(dev({ spotifyPremium: false }))?.kind).toBe('nopremium');
    expect(wellOf(dev({ spotifyPremium: true }))).toBeNull();
    expect(wellOf(dev({ spotifyElsewhere: true }))?.kind).toBe('otherdevice');
    expect(wellOf(dev({ spotify: 'expired', spotifyPremium: false, spotifyElsewhere: true }))?.kind).toBe('expired');
    expect(wellOf(dev({ spotify: 'unknown', spotifyPremium: false, spotifyElsewhere: true }))).toBeNull();
  });
  it('unknown counts as ready so the button does not flicker', () => {
    expect(spotifyReady(dev({ loaded: false, spotify: 'unknown' }))).toBe(true);
    expect(spotifyReady(dev({ spotify: 'expired' }))).toBe(false);
  });
});

describe('the strip on the board', () => {
  it('expired: the prototype words and the reconnect button', async () => {
    const { h, r } = await board({ spotify: 'expired' });
    expect(texts(r.root)).toContain('החיבור ל-Spotify פג. צריך לאשר שוב.');
    expect(byTestId(r.root, 'spotify-well-btn')).toHaveLength(1);
    await press(r.root, 'לחבר מחדש');
    expect(h.s().sheet).toMatchObject({ kind: 'spotify' });
  });
  it('none: connect', async () => {
    const { r } = await board({ spotify: 'not_connected' });
    expect(texts(r.root)).toContain('כדי לנגן צריך לחבר את Spotify.');
    expect(texts(r.root)).toContain('חיבור');
  });
  it('not installed: GET SPOTIFY FREE goes to the app\'s store listing', async () => {
    const { h, r } = await board({ spotifyInstalled: false });
    expect(texts(r.root)).toContain('Spotify לא מותקנת במכשיר הזה.');
    h.device.sp.installed = false; // the phone says what the store was told
    await press(r.root, 'GET SPOTIFY FREE');
    expect(h.device.sp.opened).toContain('app');
  });
  it('no Premium: the options sheet', async () => {
    const { h, r } = await board({ spotifyPremium: false });
    expect(texts(r.root)).toContain('כדי לנגן שיר מלא צריך Spotify Premium.');
    await press(r.root, 'מה האפשרויות');
    expect(h.s().sheet).toEqual({ kind: 'nopremium' });
  });
  it('another device: the music moves here', async () => {
    const { h, r } = await board({ spotifyElsewhere: true });
    expect(texts(r.root)).toContain('Spotify מנגנת עכשיו במכשיר אחר.');
    await press(r.root, 'להעביר לכאן');
    expect(h.player.playing).toBe(true);
  });
  it('fine or not read yet: no strip', async () => {
    const { r } = await board({});
    expect(byTestId(r.root, 'spotify-well-btn')).toHaveLength(0);
    expect(texts(r.root)).not.toContain('לא מותקנת');
  });
});

describe('the main button', () => {
  it('Spotify fine: ליצור סט', async () => {
    const { r } = await board({}, true);
    expect(texts(r.root)).toContain('ליצור סט');
  });
  it('Spotify not ok: לשמור את הרגע, and no "set will be made" line even offline', async () => {
    const { h, r } = await board({ spotify: 'expired' }, true);
    await act(() => h.store.setState({ online: false }));
    expect(texts(r.root)).toContain('לשמור את הרגע');
    expect(texts(r.root)).not.toContain('ליצור סט');
    expect(texts(r.root)).not.toContain('הסט ייבנה כשהחיבור יחזור.');
  });
  it('Spotify fine but offline: the line stays', async () => {
    const { h, r } = await board({}, true);
    await act(() => h.store.setState({ online: false }));
    expect(texts(r.root)).toContain('הסט ייבנה כשהחיבור יחזור.');
  });
});

describe('the avatar on the board (L443)', () => {
  it('wears the account letter, "ד" before an email', async () => {
    const { r } = await board({});
    expect(texts(r.root)).toContain('ד');
    const av = byTestId(r.root, 'avatar')[0];
    expect(av.props.accessibilityLabel).toBe('האזור האישי');
  });
});

describe('a disconnect still waiting for the server (spotifyOwed)', () => {
  it('says "connect Spotify", which is true here, and its button opens the reconnect dialog; connecting from there settles the owed disconnect first (the store\'s spotifyGo)', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    await act(() => h.store.setState((s: any) => ({ spotifyOwed: 'op-1', device: { ...s.device, loaded: true, spotify: 'not_connected', spotifyRecent: true }, nextPlan: s.nextPlan ?? ({ persistent: { setLenMin: 30 } } as any) }) as never));
    expect(texts(r.root.findAll((n: any) => n.props.testID === 'spotify-well')[0])).toContain(t('well.none', 'he'));
    await press(r.root, t('well.none.btn', 'he'));
    expect((h.s() as any).sheet).toEqual({ kind: 'spreconn' });
    expect((h.s() as any).spotifyOwed).toBe('op-1');
  });
});
