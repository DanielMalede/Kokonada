// C-P3-4 (B2 P3 charter §2, R2): the v2 `playlist_ready` parser, read against the committed fixture (RA-75:
// compare only; this test never writes the fixture). The wire shape is C-P4-1's: per track
// `receipt.codes = {kind, basis, targetBpm|null, whyKey|null, activitySource}`, per set `aims` (null on the
// fallback paths). One payload per ready path: main, the deterministic fallback, the no-playback
// familiar-only build and the warm buffer.
//
// The fixture lives in the app until PR-BE-GEN commits backend/tests/fixtures/playlistReady.v2.json; that file
// must equal this one byte for byte, pinned by a parity test (TASKS row MB-320).

import * as fs from 'fs';
import * as path from 'path';
import { parsePlaylistReady, PLAYLIST_READY_MAX_TRACKS, type PlaylistReady } from '../playlistReady';

// At the app root, as consentSheetMain.json is: the design-system lint admits no .json under src/.
const FIXTURE = path.resolve(__dirname, '../../../__tests__/fixtures/playlistReady.v2.json');
type Json = Record<string, any>;
const load = (): { contract: string; version: number; payloads: Record<string, Json> } => JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

const EXPECTED: Record<string, PlaylistReady> = {
  main: {
    trigger: 'emotion', mode: 'live', reqId: 7, fallback: false, buffered: false,
    contextUri: 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M',
    aims: {
      tempoBand: 'active', cadenceLocked: false, activityDriven: true, confidenceWord: null, shapedByReadings: false, liveSource: null,
      energyCeiling: 0.7, energyFloor: 0.3, valenceTarget: 0.6,
    },
    tracks: [
      {
        id: '4uLU6hMCjMI75M1A2tKUQC', uri: 'spotify:track:4uLU6hMCjMI75M1A2tKUQC', recordingKey: 'spotify:4uLU6hMCjMI75M1A2tKUQC',
        title: 'First Track', artist: 'First Artist', art: null,
        codes: { kind: 'discovery', basis: 'mood', targetBpm: 118, whyKey: 'steady_lift', activitySource: 'chip' },
      },
      {
        id: '7ouMYWpwJ422jRcDASZB7P', uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7P', recordingKey: null,
        title: 'Second Track', artist: 'Second Artist', art: null,
        codes: { kind: 'discovery', basis: 'mood', targetBpm: null, whyKey: null, activitySource: null },
      },
    ],
  },
  fallback: {
    trigger: 'emotion', mode: 'live', reqId: 8, fallback: true, buffered: false, contextUri: null, aims: null,
    tracks: [{
      id: '1301WleyT98MSxVHPZCA6M', uri: 'spotify:track:1301WleyT98MSxVHPZCA6M', recordingKey: null, title: 'Third Track', artist: 'Third Artist', art: null,
      codes: { kind: null, basis: null, targetBpm: null, whyKey: null, activitySource: null },
    }],
  },
  noPlayback: {
    trigger: 'emotion', mode: 'live', reqId: 9, fallback: true, buffered: false, contextUri: null, aims: null,
    tracks: [{
      id: '0VjIjW4GlUZAMYd2vXMi3b', uri: 'spotify:track:0VjIjW4GlUZAMYd2vXMi3b', recordingKey: null, title: 'Fourth Track', artist: 'Fourth Artist', art: null,
      codes: { kind: null, basis: null, targetBpm: null, whyKey: null, activitySource: null },
    }],
  },
  buffered: {
    trigger: 'biometric', mode: 'live', reqId: 7, fallback: false, buffered: true,
    contextUri: 'spotify:playlist:37i9dQZF1DX4sWSpwq3LiO',
    aims: {
      tempoBand: 'peak', cadenceLocked: true, activityDriven: false, confidenceWord: 'medium', shapedByReadings: true, liveSource: 'sensor',
      energyCeiling: null, energyFloor: null, valenceTarget: null,
    },
    tracks: [
      {
        id: '3n3Ppam7vgaVa1iaRUc9Lp', uri: 'spotify:track:3n3Ppam7vgaVa1iaRUc9Lp', recordingKey: 'spotify:3n3Ppam7vgaVa1iaRUc9Lp',
        title: 'Fifth Track', artist: 'Fifth Artist', art: null,
        codes: { kind: 'discovery', basis: 'heart', targetBpm: null, whyKey: 'steady_lift', activitySource: 'watch' },
      },
      {
        id: '6rqhFgbbKwnb9MLmUQDhG6', uri: 'spotify:track:6rqhFgbbKwnb9MLmUQDhG6', recordingKey: null,
        title: 'Sixth Track', artist: 'Sixth Artist', art: null,
        codes: { kind: 'discovery', basis: 'heart', targetBpm: null, whyKey: null, activitySource: null },
      },
    ],
  },
};

// Every key the fixture's wire may carry: read by the parser, or deliberately not carried (the v1 text,
// the counts, the generation params, the fallback tier). A key outside both fails here, so a field the
// producer adds or renames is seen on this side (RA-75).
const KNOWN = {
  set: { read: ['trigger', 'mode', 'reqId', 'tracks', 'fallback', 'buffered', 'contextUri', 'aims'], notCarried: ['params', 'familiar', 'discovery', 'fallbackTier'] },
  track: { read: ['id', 'uri', 'recordingKey', 'title', 'artist', 'art', 'receipt'], notCarried: [] as string[] },
  receipt: { read: ['codes'], notCarried: ['label', 'detail', 'caption', 'why'] },
  codes: { read: ['kind', 'basis', 'targetBpm', 'whyKey', 'activitySource'], notCarried: [] as string[] },
  aims: { read: ['tempoBand', 'cadenceLocked', 'activityDriven', 'confidenceWord', 'shapedByReadings', 'liveSource', 'energyCeiling', 'energyFloor', 'valenceTarget'], notCarried: [] as string[] },
};

describe('playlistReady — the committed fixture (RA-75, compare only)', () => {
  it('holds one payload per ready path, version 2', () => {
    const f = load();
    expect(f.contract).toBe('playlist_ready');
    expect(f.version).toBe(2);
    expect(Object.keys(f.payloads).sort()).toEqual(['buffered', 'fallback', 'main', 'noPlayback']);
  });

  it.each(['main', 'fallback', 'noPlayback', 'buffered'])('the %s payload parses to exactly the expected typed set', (name) => {
    expect(parsePlaylistReady(load().payloads[name])).toStrictEqual(EXPECTED[name]);
  });

  it('every key the fixture carries is known: read, or deliberately not carried', () => {
    const unknown: string[] = [];
    const check = (where: keyof typeof KNOWN, o: Json | null) => {
      if (!o) return;
      for (const k of Object.keys(o)) if (![...KNOWN[where].read, ...KNOWN[where].notCarried].includes(k)) unknown.push(`${where}.${k}`);
    };
    for (const p of Object.values(load().payloads)) {
      check('set', p);
      check('aims', p.aims);
      for (const t of p.tracks) { check('track', t); check('receipt', t.receipt); check('codes', t.receipt?.codes); }
    }
    expect(unknown).toEqual([]);
  });

  it('a planted renamed field changes the parse, so a rename on either side fails the comparison', () => {
    const p = clone(load().payloads.main);
    p.tracks[0].receipt.codes.basisCode = p.tracks[0].receipt.codes.basis;
    delete p.tracks[0].receipt.codes.basis;
    p.aims.ceiling = p.aims.energyCeiling;
    delete p.aims.energyCeiling;
    const out = parsePlaylistReady(p);
    expect(out).not.toStrictEqual(EXPECTED.main);
    expect(out?.tracks[0].codes?.basis).toBeNull();
    expect(out?.aims?.energyCeiling).toBeNull();
  });

  it('the v1 receipt text, the counts and the generation params never reach the parsed set', () => {
    const out = JSON.stringify(parsePlaylistReady(load().payloads.main));
    for (const banned of ['New discovery', 'Matched to your mood', 'target_bpm', 'familiar', 'label', 'detail', 'params']) expect(out).not.toContain(banned);
  });
});

describe('playlistReady — item 143: the favorites basis and the familiar kind are never drawable', () => {
  const planted = () => {
    const p = clone(load().payloads.main);
    for (const t of p.tracks) { t.receipt.codes.kind = 'familiar'; t.receipt.codes.basis = 'favorites'; }
    return p;
  };

  it('a server that still sends them (the gap until OPS-587) yields neither, and the rest is kept', () => {
    const out = parsePlaylistReady(planted());
    for (const t of out!.tracks) {
      expect(t.codes?.kind).toBeNull();
      expect(t.codes?.basis).toBeNull();
    }
    expect(out!.tracks[0].codes?.whyKey).toBe('steady_lift');
    expect(out!.tracks[0].uri).toBe('spotify:track:4uLU6hMCjMI75M1A2tKUQC');
  });

  it('for every ready path, the owner\'s set and a non-owner\'s alike: the parser takes no account input', () => {
    expect(parsePlaylistReady.length).toBe(1);
    for (const name of ['main', 'fallback', 'noPlayback', 'buffered']) {
      const p = clone(load().payloads[name]);
      for (const t of p.tracks) t.receipt.codes = { ...t.receipt.codes, kind: 'familiar', basis: 'favorites' };
      expect(JSON.stringify(parsePlaylistReady(p))).not.toMatch(/familiar|favorites/);
    }
  });

  it.each([['Familiar'], ['familiar '], ['FAVORITES'], ['favorite'], ['__proto__'], ['toString']])('an off-list code %p is dropped too', (code) => {
    const p = clone(load().payloads.main);
    p.tracks[0].receipt.codes.kind = code;
    p.tracks[0].receipt.codes.basis = code;
    const out = parsePlaylistReady(p);
    expect(out?.tracks[0].codes?.kind).toBeNull();
    expect(out?.tracks[0].codes?.basis).toBeNull();
  });
});

describe('playlistReady — the cover (BE-717)', () => {
  const COVER = 'https://i.scdn.co/image/ab67616d00001e02abcdef0123456789';
  const withArt = (art: unknown) => {
    const p = clone(load().payloads.main);
    p.tracks[0].art = art;
    return parsePlaylistReady(p)!.tracks[0].art;
  };

  it('a Spotify image URL is carried as the track\'s art', () => {
    expect(withArt(COVER)).toBe(COVER);
  });

  it('a payload from before the field (no art) parses to null, and the rest of the track is unchanged', () => {
    const out = parsePlaylistReady(load().payloads.main)!;
    expect(out.tracks.every((t) => t.art === null)).toBe(true);
    expect(out.tracks[0].title).toBe('First Track');
  });

  it.each([
    ['another host', 'https://example.com/image/a'],
    ['a look-alike host', 'https://i.scdn.co.evil.com/image/a'],
    ['http', 'http://i.scdn.co/image/a'],
    ['a user part', 'https://i.scdn.co@evil.com/image/a'],
    ['a backslash before an at sign (S3-2)', 'https://i.scdn.co\\@evil.example/x'],
    ['https with no slashes (S3-2)', 'https:i.scdn.co/x'],
    ['a port', 'https://i.scdn.co:8443/image/a'],
    ['a data URL', 'data:image/png;base64,AAAA'],
    ['a space', 'https://i.scdn.co/image/a b'],
    ['a query', 'https://i.scdn.co/image/a?x=1'],
    ['an empty string', ''],
    ['a number', 5],
    ['an object', { url: COVER }],
    ['null', null],
    ['a very long path', `https://i.scdn.co/${'a'.repeat(400)}`],
  ])('%s is null', (_n, v) => {
    expect(withArt(v)).toBeNull();
  });

  it('an inherited art is never read', () => {
    const p = clone(load().payloads.main);
    p.tracks[0] = Object.assign(Object.create({ art: COVER }), p.tracks[0]);
    delete p.tracks[0].art;
    expect(parsePlaylistReady(p)!.tracks[0].art).toBeNull();
  });
});

describe('playlistReady — fails closed (QA-146, QA-147, RA-80, RA-81)', () => {
  it.each([['null', null], ['a string', 'ready'], ['an array', []], ['no tracks', { trigger: 'emotion' }], ['tracks an object', { tracks: {} }]])('%s is malformed (null)', (_n, raw) => {
    expect(parsePlaylistReady(raw)).toBeNull();
  });

  // AR338-1: shapedByReadings fails closed. Only a literal false means no reading shaped the set.
  it('aims without shapedByReadings are readings-shaped: no scalar aims, and no targetBpm even on an emotion trigger', () => {
    const p = clone(load().payloads.main);
    delete p.aims.shapedByReadings;
    const out = parsePlaylistReady(p);
    expect(out?.trigger).toBe('emotion');
    expect(out?.aims).toMatchObject({ shapedByReadings: true, energyCeiling: null, energyFloor: null, valenceTarget: null });
    expect(out?.tracks[0].codes?.targetBpm).toBeNull();
  });

  it.each([['yes', 'yes'], ['1', 1], ['null', null], ['the string "false"', 'false'], ['0', 0], ['an object', {}]])('shapedByReadings %s is shaped', (_n, v) => {
    const p = clone(load().payloads.main);
    p.aims.shapedByReadings = v;
    const out = parsePlaylistReady(p);
    expect(out?.aims).toMatchObject({ shapedByReadings: true, energyCeiling: null, energyFloor: null, valenceTarget: null });
    expect(out?.tracks[0].codes?.targetBpm).toBeNull();
  });

  it('only a literal false keeps the scalar aims and the targetBpm', () => {
    const out = parsePlaylistReady(load().payloads.main);
    expect(out?.aims).toMatchObject({ shapedByReadings: false, energyCeiling: 0.7, energyFloor: 0.3, valenceTarget: 0.6 });
    expect(out?.tracks[0].codes?.targetBpm).toBe(118);
  });

  it('an inherited shapedByReadings false is never read: the set stays shaped', () => {
    const p = clone(load().payloads.main);
    const aims = Object.assign(Object.create({ shapedByReadings: false }), p.aims);
    delete aims.shapedByReadings;
    p.aims = aims;
    expect(parsePlaylistReady(p)?.aims?.shapedByReadings).toBe(true);
  });

  // SA338-3: the walk is bounded, so a huge list of invalid rows is never read in full.
  it('the track walk stops after PLAYLIST_READY_MAX_TRACKS * 4 entries, valid or not', () => {
    const p = clone(load().payloads.main);
    const valid = p.tracks[1];
    let reads = 0;
    const list = new Proxy(Array.from({ length: 100_000 }, (_v, i) => (i < 100_000 - 1 ? null : valid)), {
      get(target, key, recv) { if (typeof key === 'string' && /^[0-9]+$/.test(key)) reads += 1; return Reflect.get(target, key, recv); },
    });
    p.tracks = list;
    const out = parsePlaylistReady(p);
    expect(out?.tracks).toEqual([]);
    expect(reads).toBeLessThanOrEqual(PLAYLIST_READY_MAX_TRACKS * 4);
  });

  it('a 500-row payload is capped at PLAYLIST_READY_MAX_TRACKS', () => {
    const p = clone(load().payloads.main);
    p.tracks = Array.from({ length: 500 }, (_v, i) => ({ ...p.tracks[0], id: `t${i}`, uri: `spotify:track:t${i}` }));
    const out = parsePlaylistReady(p);
    expect(PLAYLIST_READY_MAX_TRACKS).toBeLessThan(500);
    expect(out?.tracks).toHaveLength(PLAYLIST_READY_MAX_TRACKS);
    expect(out?.tracks[0].id).toBe('t0');
  });

  it('a track with no string uri is dropped; a non-object track is dropped', () => {
    const p = clone(load().payloads.main);
    p.tracks = [null, 'x', { ...p.tracks[0], uri: 5 }, { ...p.tracks[0], uri: '' }, p.tracks[1]];
    expect(parsePlaylistReady(p)?.tracks.map((t) => t.id)).toEqual(['7ouMYWpwJ422jRcDASZB7P']);
  });

  it('a track with no receipt or malformed codes keeps the track with codes null', () => {
    const p = clone(load().payloads.main);
    delete p.tracks[0].receipt;
    p.tracks[1].receipt.codes = ['discovery'];
    const out = parsePlaylistReady(p);
    expect(out?.tracks[0].codes).toBeNull();
    expect(out?.tracks[1].codes).toBeNull();
  });

  it.each([
    ['NaN', Number.NaN], ['below 40', 39], ['above 220', 221], ['a string', '118'], ['Infinity', Number.POSITIVE_INFINITY],
  ])('targetBpm %s is null', (_n, bpm) => {
    const p = clone(load().payloads.main);
    p.tracks[0].receipt.codes.targetBpm = bpm;
    expect(parsePlaylistReady(p)?.tracks[0].codes?.targetBpm).toBeNull();
  });

  it('(RA-56) targetBpm is null on a heart basis, a readings-shaped set or a Live push, whatever the server sent', () => {
    const heart = clone(load().payloads.main);
    heart.tracks[0].receipt.codes.basis = 'heart';
    expect(parsePlaylistReady(heart)?.tracks[0].codes?.targetBpm).toBeNull();
    const readings = clone(load().payloads.main);
    readings.aims.shapedByReadings = true;
    expect(parsePlaylistReady(readings)?.tracks[0].codes?.targetBpm).toBeNull();
    const live = clone(load().payloads.buffered);
    live.tracks[0].receipt.codes.targetBpm = 120;
    live.tracks[0].receipt.codes.basis = 'mood'; // RA-404: the biometric trigger alone must null it
    live.aims.shapedByReadings = false;
    expect(parsePlaylistReady(live)?.tracks[0].codes?.targetBpm).toBeNull();
    const heartRequest = clone(load().payloads.main);
    heartRequest.trigger = 'heart';
    expect(parsePlaylistReady(heartRequest)?.tracks[0].codes?.targetBpm).toBeNull();
  });

  it.each([40, 220])('(RA-405) targetBpm on the inclusive edge %p is kept', (bpm) => {
    const p = clone(load().payloads.main);
    p.tracks[0].receipt.codes.targetBpm = bpm;
    expect(parsePlaylistReady(p)?.tracks[0].codes?.targetBpm).toBe(bpm);
  });

  it.each([0, 1])('(RA-405) an aim on the inclusive edge %p is kept', (v) => {
    const p = clone(load().payloads.main);
    Object.assign(p.aims, { energyFloor: 0, energyCeiling: 1, valenceTarget: v });
    expect(parsePlaylistReady(p)?.aims).toMatchObject({ energyFloor: 0, energyCeiling: 1, valenceTarget: v });
  });

  it('(RA-56) a readings-shaped set never carries scalar aims, whatever the server sent', () => {
    const p = clone(load().payloads.buffered);
    Object.assign(p.aims, { energyCeiling: 0.8, energyFloor: 0.2, valenceTarget: 0.5 });
    expect(parsePlaylistReady(p)?.aims).toMatchObject({ energyCeiling: null, energyFloor: null, valenceTarget: null });
  });

  it.each([
    ['NaN', Number.NaN], ['negative', -0.1], ['above 1', 1.1], ['a string', '0.5'],
  ])('an aim that is %s is dropped (RA-81)', (_n, v) => {
    const p = clone(load().payloads.main);
    p.aims.valenceTarget = v;
    expect(parsePlaylistReady(p)?.aims?.valenceTarget).toBeNull();
  });

  it('floor above ceiling drops both (RA-81)', () => {
    const p = clone(load().payloads.main);
    p.aims.energyFloor = 0.9;
    expect(parsePlaylistReady(p)?.aims).toMatchObject({ energyCeiling: null, energyFloor: null, valenceTarget: 0.6 });
  });

  it('a boolean code is true only for the literal true (shapedByReadings fails closed: AR338-1); a token that is not a short lowercase word is null', () => {
    const p = clone(load().payloads.main);
    Object.assign(p.aims, { cadenceLocked: 'true', activityDriven: 1, shapedByReadings: 'yes', tempoBand: 'Brisk Pace', confidenceWord: 7, liveSource: '<b>' });
    p.tracks[0].receipt.codes.whyKey = 'x'.repeat(80);
    p.tracks[0].receipt.codes.activitySource = 'phone';
    const out = parsePlaylistReady(p);
    expect(out?.aims).toMatchObject({ cadenceLocked: false, activityDriven: false, shapedByReadings: true, tempoBand: null, confidenceWord: null, liveSource: null });
    expect(out?.tracks[0].codes?.whyKey).toBeNull();
    expect(out?.tracks[0].codes?.activitySource).toBeNull();
  });

  it('aims that are not an object are null; fallback and buffered are true only for the literal true', () => {
    const p = clone(load().payloads.main);
    Object.assign(p, { aims: [0.5], fallback: 'true', buffered: 1, reqId: '7', contextUri: 5, trigger: 3 });
    const out = parsePlaylistReady(p);
    expect(out).toMatchObject({ aims: null, fallback: false, buffered: false, reqId: null, contextUri: null, trigger: null });
  });

  it('prototype keys are never read or carried (RA-80)', () => {
    const json = JSON.stringify(load().payloads.main).replace('"aims":', '"__proto__":{"buffered":true},"aims":');
    const out = parsePlaylistReady(JSON.parse(json));
    expect(out?.buffered).toBe(false);
    const inherited = Object.assign(Object.create({ fallback: true }), clone(load().payloads.main));
    expect(parsePlaylistReady(inherited)?.fallback).toBe(false);
    const codes = Object.create({ kind: 'discovery' });
    const p = clone(load().payloads.main);
    p.tracks[1].receipt.codes = codes;
    expect(parsePlaylistReady(p)?.tracks[1].codes?.kind).toBeNull();
  });
});
