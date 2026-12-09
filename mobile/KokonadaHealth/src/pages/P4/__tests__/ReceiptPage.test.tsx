import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { SPOTIFY_LOGO } from '../../../design/v2/components/AttributionSlot/manifest.ts';
import type { HealthGrant, HealthStatePort, HealthStateView } from '../../../app/ports/healthState.ts';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { ReceiptPage } from '../ReceiptPage.tsx';
import { createFakeReceiptSource, type ReceiptSourceView } from '../model/receiptSource.ts';
import type { ReceiptNKey } from '../copy/keys.ts';

// P4 · Receipt (B2 P4 spec §2–§4): the page over fake ports with real behavior (a view that changes and notifies).

type Node = ReactTestRenderer.ReactTestInstance;
const isHost = (n: Node) => typeof n.type === 'string';

const LOGOS = {
  dark: { uri: SPOTIFY_LOGO.files.dark.file, width: SPOTIFY_LOGO.files.dark.size.width, height: SPOTIFY_LOGO.files.dark.size.height },
  light: { uri: SPOTIFY_LOGO.files.light.file, width: SPOTIFY_LOGO.files.light.size.width, height: SPOTIFY_LOGO.files.light.size.height },
};

const WHY = new Map([['calm_lift', 'receipt.why.calm_lift']]);
const TRACK = { id: 't1', title: 'Song', artist: 'Artist', uri: 'spotify:track:abc', codes: { kind: 'discovery', basis: 'mood', targetBpm: 96, whyKey: 'calm_lift', activitySource: 'chip' } };
const MUSIC = { shapedByReadings: false, confidenceWord: null, energyCeiling: 0.7, energyFloor: 0.2, acousticnessBias: 0.3, instrumentalBias: 0.1 };

function fakeHealth(grant: HealthGrant) {
  let view: HealthStateView = { verdict: 'unknown', closedReason: null, reading: 'absent', grant, owedWithdrawal: false };
  const listeners = new Set<() => void>();
  const opened: number[] = [];
  const port: HealthStatePort = {
    view: () => view,
    subscribe: (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    openHcPermissions: async () => { opened.push(1); return true; },
  };
  return { port, opened, setGrant: (g: HealthGrant) => { view = { ...view, grant: g }; listeners.forEach((l) => l()); } };
}

function mount(view: Partial<ReceiptSourceView> = {}, grant: HealthGrant = 'current') {
  const source = createFakeReceiptSource({ set: { tracks: [TRACK], aims: MUSIC }, playingTrackId: null, cover: 'none', spotifyInstalled: true, ...view });
  const health = fakeHealth(grant);
  const onClose = jest.fn();
  const copy = (key: ReceiptNKey) => CATALOG_EN[key];
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <ReceiptPage trackId="t1" ports={{ source, healthState: health.port, spotifyLogos: LOGOS }} copy={copy} script="latin" onClose={onClose} whyKeys={WHY} />
      </DirectionProvider>,
    );
  });
  const has = (id: string) => r.root.findAll((n) => isHost(n) && n.props.testID === id).length > 0;
  const byId = (id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);
  const pressable = (id: string) => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  const words = () => r.root.findAll((n) => (n.type as unknown) === 'Text').flatMap((n) => [].concat(n.props.children)).filter((c) => typeof c === 'string') as string[];
  return { r, source, health, onClose, has, byId, pressable, words };
}

describe('ReceiptPage', () => {
  it('full, music-only: title, AI line, item, why, basis, aims with bars, the legal foot', () => {
    const v = mount({}, 'current');
    for (const id of ['receipt.topBar.title', 'receipt.ai', 'receipt.item', 'receipt.basis', 'receipt.aims', 'receipt.foot', 'receipt.energy', 'receipt.acoustic', 'receipt.instrumental']) {
      expect([id, v.has(id)]).toEqual([id, true]);
    }
    // music-only (confidenceWord null): no Why block
    expect(v.has('receipt.why')).toBe(false);
    expect(v.words()).toEqual(expect.arrayContaining(['Why this music', 'Where it came from', 'What the set aimed for', 'New to you', 'Shaped by the activity you chose.', 'Shaded: left out of this set.']));
  });

  it('never draws a number or a % anywhere', () => {
    const v = mount();
    for (const w of v.words().filter((s) => !s.includes('Song') && !s.includes('Artist'))) expect(w).not.toMatch(/[0-9%]/);
  });

  it('every R line is a held slot, never text', () => {
    const v = mount({ set: { tracks: [TRACK], aims: { ...MUSIC, confidenceWord: 'high' } } });
    for (const key of ['receipt.basis.mood', 'receipt.why.calm_lift', 'receipt.confidence.high', 'receipt.aim.tempo', 'receipt.trust']) {
      expect([key, v.has(`reservedSlot.${key}`)]).toEqual([key, true]);
    }
    expect(v.has('receipt.ai.held')).toBe(true);
  });

  it('a grant withdrawn mid-view removes Why and the readings without a remount', () => {
    const aims = { ...MUSIC, confidenceWord: 'medium', shapedByReadings: true, liveSource: 'healthConnect' };
    const v = mount({ set: { tracks: [TRACK], aims } }, 'current');
    const page = v.byId('receipt');
    expect([v.has('receipt.why'), v.has('reservedSlot.receipt.readings.healthConnect'), v.has('receipt.manageHc')]).toEqual([true, true, true]);
    act(() => v.health.setGrant('none'));
    expect(v.byId('receipt')).toBe(page);
    expect([v.has('receipt.why'), v.has('reservedSlot.receipt.readings.healthConnect'), v.has('receipt.manageHc')]).toEqual([false, false, false]);
  });

  it('readings-shaped: the coarse band only, no bar', () => {
    const v = mount({ set: { tracks: [TRACK], aims: { shapedByReadings: true, tempoBand: 'peak', energyCeiling: 0.5 } } });
    expect(v.has('reservedSlot.receipt.aim.tempoBand.brisk')).toBe(true);
    expect([v.has('receipt.energy'), v.has('receipt.acoustic')]).toEqual([false, false]);
  });

  it('no aims: the partial line', () => {
    const v = mount({ set: { tracks: [TRACK], aims: null } });
    expect(v.words()).toContain(CATALOG_EN['receipt.partial.aims']);
  });

  it('stale: the notice and nothing of the receipt', () => {
    const v = mount({ set: null });
    expect(v.words()).toContain(CATALOG_EN['receipt.stale']);
    expect([v.has('receipt.item'), v.has('receipt.aims'), v.has('receipt.why')]).toEqual([false, false, false]);
  });

  it('a stale page turns into a receipt when the set arrives, and back', () => {
    const v = mount({ set: null });
    act(() => v.source.update({ set: { tracks: [TRACK], aims: MUSIC } }));
    expect(v.has('receipt.item')).toBe(true);
    act(() => v.source.update({ set: null }));
    expect(v.has('receipt.item')).toBe(false);
  });

  it('close dismisses', () => {
    const v = mount();
    act(() => v.pressable('receipt.topBar.close').props.onPress());
    expect(v.onClose).toHaveBeenCalledTimes(1);
  });

  it('the link-back opens the exact item when Spotify is installed, the store listing when not, and nothing before the probe', () => {
    const v = mount();
    act(() => v.pressable('receipt.linkBack').props.onPress());
    expect(v.source.calls).toContainEqual(['openItem', 'spotify:track:abc']);
    const w = mount({ spotifyInstalled: false });
    act(() => w.pressable('receipt.linkBack').props.onPress());
    expect(w.source.calls).toContainEqual(['openStoreListing', 'spotify:track:abc']);
    const u = mount({ spotifyInstalled: null });
    expect(u.has('receipt.linkBack')).toBe(false);
  });

  it('the title opens the item page', () => {
    const v = mount();
    act(() => v.pressable('receipt.trackMeta.titleLink').props.onPress());
    expect(v.source.calls).toContainEqual(['openItemWeb', 'spotify:track:abc']);
  });

  it('the cover shows only for the playing track with its art', () => {
    expect(mount({ playingTrackId: 't1', cover: { uri: 'file:///c.jpg' } }).has('receipt.cover')).toBe(true);
    expect(mount({ playingTrackId: 't2', cover: { uri: 'file:///c.jpg' } }).has('receipt.cover')).toBe(false);
  });

  it('Manage in Health Connect calls the port action', () => {
    const v = mount({ set: { tracks: [TRACK], aims: { shapedByReadings: true, liveSource: 'healthConnect' } } });
    act(() => v.pressable('receipt.manageHc').props.onPress());
    expect(v.health.opened).toEqual([1]);
  });
});
