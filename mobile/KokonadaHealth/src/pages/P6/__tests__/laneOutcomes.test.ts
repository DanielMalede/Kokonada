import type { ConsentStatus } from '../../../app/ports/consent.ts';
import type { HeartRateDeviceView } from '../../../app/ports/integrations.ts';
import { hcRow, spotifyRow, strapOutcomeFromCode, strapRow, youtubeRow, type HcFacts, type StrapFacts } from '../laneOutcomes.ts';

const CURRENT: ConsentStatus = { grant: 'current', owed: false, currentVersion: 1 };
const hc = (over: Partial<HcFacts> = {}): HcFacts => ({
  availability: 'available', grant: 'none', readSwitch: true, consent: CURRENT, outcome: null, revoked: false, busy: false, ...over,
});
const NO_DEVICE: HeartRateDeviceView = { state: 'none', label: null, lastSignalAt: null };
const strap = (over: Partial<StrapFacts> = {}): StrapFacts => ({ view: NO_DEVICE, outcome: null, consent: CURRENT, busy: false, available: true, ...over });

// QA-143: every Health Connect outcome has a designed state and a wired way forward (spec §5).
describe('hcRow', () => {
  it.each<[string, Partial<HcFacts>, string | null, readonly string[]]>([
    ['not installed', { availability: 'notInstalled' }, 'connect.hc.notInstalled', ['getHealthConnect']],
    ['needs an update (distinct from install)', { availability: 'needsUpdate' }, 'connect.hc.needsUpdate', ['updateHealthConnect']],
    ['unsupported', { availability: 'unsupported' }, 'connect.status.notYetAvailable', []],
    ['available, not granted', {}, 'connect.status.notConnected', ['setUp']],
    ['an empty answer: both ways forward (RA-107)', { outcome: 'notGiven' }, 'connect.hc.notGiven', ['setUp', 'openHealthConnect']],
    ['partial', { grant: 'partial' }, 'connect.status.partial', ['chooseData']],
    ['granted all', { grant: 'all' }, 'connect.status.connected', []],
    ['read switch off', { grant: 'all', readSwitch: false }, 'connect.status.notReading', []],
    ['read failed: never "no data"', { grant: 'all', outcome: 'readFailed' }, 'connect.hc.readFailed', ['retry']],
    ['revoked at the OS', { revoked: true }, 'connect.hc.revoked', ['chooseData']],
    ['consent stale', { grant: 'all', consent: { ...CURRENT, grant: 'stale' } }, 'connect.health.stale', ['review']],
    ['owed withdrawal: no action, no read', { grant: 'all', consent: { ...CURRENT, owed: true } }, 'connect.health.withdrawing', []],
    ['loading', { availability: null }, null, []],
  ])('%s', (_name, over, key, actions) => {
    const row = hcRow(hc(over));
    expect(row.status?.key ?? null).toBe(key);
    expect(row.actions).toEqual(actions);
  });

  it('connected only on a full grant; the read Toggle and Manage access show then', () => {
    const all = hcRow(hc({ grant: 'all' }));
    expect(all.connected).toBe(true);
    expect(all.readToggle).toBe(true);
    expect(all.manageAccess).toBe(true);
    expect(all.mark).toBe('done');
    expect(hcRow(hc({ grant: 'partial' })).connected).toBe(false);
    expect(hcRow(hc({ grant: 'partial' })).manageAccess).toBe(true);
    expect(hcRow(hc()).manageAccess).toBe(false);
  });

  it('the R keys are held, never text', () => {
    expect(hcRow(hc({ grant: 'all', consent: { ...CURRENT, grant: 'stale' } })).status?.kind).toBe('held');
    expect(hcRow(hc()).status?.kind).toBe('text');
  });

  it('busy shows Connecting…', () => {
    expect(hcRow(hc({ busy: true })).status).toEqual({ kind: 'progress', key: 'connect.status.connecting' });
  });
});

describe('strapRow (C-P6-2 rows)', () => {
  it('no device: Not connected · Pair', () => {
    const row = strapRow(strap());
    expect(row.status?.key).toBe('connect.status.notConnected');
    expect(row.actions).toEqual(['pair']);
  });

  it('receiving (Live on or off): Connected, the device name, the last signal, Disconnect', () => {
    const row = strapRow(strap({ view: { state: 'receiving', label: 'Polar H10', lastSignalAt: 5_000 } }));
    expect(row.status?.key).toBe('connect.status.connected');
    expect(row.connected).toBe(true);
    expect(row.label).toBe('Polar H10');
    expect(row.lastAt).toBe(5_000);
    expect(row.actions).toEqual(['disconnect']);
  });

  it('lost: strap.lost · Try again, never Connected', () => {
    const row = strapRow(strap({ view: { state: 'lost', label: 'Polar', lastSignalAt: 1 } }));
    expect(row.status?.key).toBe('connect.strap.lost');
    expect(row.connected).toBe(false);
    expect(row.actions).toEqual(['retry', 'disconnect']);
  });

  it('refused after a push: strap.lost; with health off: health.off · Turn on', () => {
    expect(strapRow(strap({ view: { state: 'refused', label: 'P', lastSignalAt: 1 } })).status?.key).toBe('connect.strap.lost');
    const off = strapRow(strap({ view: { state: 'refused', label: 'P', lastSignalAt: 1 }, consent: { ...CURRENT, grant: 'none' } }));
    expect(off.status).toEqual({ kind: 'held', key: 'connect.health.off' });
    expect(off.actions).toEqual(['turnOn']);
  });

  it.each<[string, string, readonly string[]]>([
    ['btOff', 'connect.strap.btOff', ['openSettings']],
    ['locationOff', 'connect.strap.locationOff', ['openSettings']],
    ['btUnsupported', 'connect.strap.btUnsupported', []],
    ['noneFound', 'connect.strap.noneFound', ['retry']],
    ['permissionDenied', 'connect.strap.permissionDenied', ['retry']],
    ['permissionBlocked', 'connect.strap.permissionDenied', ['openSettings']],
  ])('chooser outcome %s', (code, key, actions) => {
    const row = strapRow(strap({ outcome: strapOutcomeFromCode(code) }));
    expect(row.status?.key).toBe(key);
    expect(row.actions).toEqual(actions);
  });

  it('an unknown chooser code reads as none found, never the raw code (CMP-133)', () => {
    expect(strapOutcomeFromCode('GATT_133')).toBe('noneFound');
  });

  it('owed withdrawal: withdrawing, no action', () => {
    const row = strapRow(strap({ consent: { ...CURRENT, owed: true } }));
    expect(row.status?.key).toBe('connect.health.withdrawing');
    expect(row.actions).toEqual([]);
  });

  it('no pairing path in this build (no chooser, C-P6-3): Not yet available, no action, never a false cause', () => {
    const row = strapRow(strap({ available: false }));
    expect(row.status?.key).toBe('connect.status.notYetAvailable');
    expect(row.mark).toBe('unavailable');
    expect(row.actions).toEqual([]);
  });

  it('connecting shows progress', () => {
    expect(strapRow(strap({ view: { ...NO_DEVICE, state: 'connecting' } })).status?.kind).toBe('progress');
  });
});

describe('spotifyRow', () => {
  const base = { status: { garmin: { linked: false }, spotifyConnected: false, youtubeConnected: false }, loadFailed: false, reachable: true, connectEnabled: false, busy: false };

  it('linked: Connected · Disconnect', () => {
    const row = spotifyRow({ ...base, status: { ...base.status, spotifyConnected: true } });
    expect(row.status?.key).toBe('connect.status.connected');
    expect(row.actions).toEqual(['disconnect']);
  });

  it('not linked, connect off: the held unavailable line, no action (OD-18)', () => {
    const row = spotifyRow(base);
    expect(row.status).toEqual({ kind: 'held', key: 'connect.spotify.unavailable' });
    expect(row.actions).toEqual([]);
  });

  it('the test build switch on: Connect when not linked, and only Disconnect when linked', () => {
    expect(spotifyRow({ ...base, connectEnabled: true }).actions).toEqual(['connect']);
    // Connected is the real state: Disconnect only. Connect is offered only while not connected (E2E #89).
    expect(spotifyRow({ ...base, connectEnabled: true, status: { ...base.status, spotifyConnected: true } }).actions).toEqual(['disconnect']);
  });

  it('unreachable: Status unavailable and the needs-reach line, network actions hidden', () => {
    const row = spotifyRow({ ...base, reachable: false, connectEnabled: true, status: { ...base.status, spotifyConnected: true } });
    expect(row.status?.key).toBe('connect.status.unavailable');
    expect(row.note).toEqual({ kind: 'text', key: 'connect.needsReach' });
    expect(row.actions).toEqual([]);
  });

  it('a failed load: Status unavailable, never empty (QA-003)', () => {
    expect(spotifyRow({ ...base, status: null, loadFailed: true }).status?.key).toBe('connect.status.unavailable');
  });
});

describe('youtubeRow', () => {
  it('status only: Not yet available, the held line, no action', () => {
    const row = youtubeRow();
    expect(row.status?.key).toBe('connect.status.notYetAvailable');
    expect(row.mark).toBe('unavailable');
    expect(row.note).toEqual({ kind: 'held', key: 'connect.youtube.unavailable' });
    expect(row.actions).toEqual([]);
  });
});
