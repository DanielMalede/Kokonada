'use strict';

// BE-717: the cover's URL on the wire. Taken only from answers already fetched (album.images), kept as one
// URL string, never bytes; only https://i.scdn.co/... is ever passed on.
const { pickArtUrl, safeArtUrl, artOf } = require('../app/utils/trackArt');

const img = (width, name = `w${width}`) => ({ url: `https://i.scdn.co/image/${name}`, width, height: width });

describe('pickArtUrl: the smallest image of at least 300 px wide, else the largest', () => {
  it('Spotify\'s usual three sizes give the 300 one', () => {
    expect(pickArtUrl([img(640), img(300), img(64)])).toBe('https://i.scdn.co/image/w300');
  });
  it('the order of the list does not matter', () => {
    expect(pickArtUrl([img(64), img(640), img(300)])).toBe('https://i.scdn.co/image/w300');
  });
  it('with several at least 300 wide the smallest of them wins', () => {
    expect(pickArtUrl([img(1000), img(640), img(400)])).toBe('https://i.scdn.co/image/w400');
  });
  it('with none at least 300 wide the largest wins', () => {
    expect(pickArtUrl([img(64), img(200), img(160)])).toBe('https://i.scdn.co/image/w200');
  });
  it('exactly 300 counts as at least 300', () => {
    expect(pickArtUrl([img(299), img(300)])).toBe('https://i.scdn.co/image/w300');
  });
  it('an entry with no width is ignored when another has one; with none known the first valid one is taken', () => {
    expect(pickArtUrl([{ url: 'https://i.scdn.co/image/nowidth', width: null }, img(64)])).toBe('https://i.scdn.co/image/w64');
    expect(pickArtUrl([{ url: 'https://i.scdn.co/image/a', width: null }, { url: 'https://i.scdn.co/image/b' }])).toBe('https://i.scdn.co/image/a');
  });
  it.each([undefined, null, [], 'x', {}, [null], [{}], [{ url: 5, width: 300 }]])('no usable list (%j) gives null', (v) => {
    expect(pickArtUrl(v)).toBeNull();
  });
  it('an image of a foreign host is skipped, not chosen, even when it is the best size', () => {
    const evil = { url: 'https://evil.example/cover.jpg', width: 300, height: 300 };
    expect(pickArtUrl([evil, img(640)])).toBe('https://i.scdn.co/image/w640');
    expect(pickArtUrl([evil])).toBeNull();
  });
});

describe('safeArtUrl: exact host, https, one URL string', () => {
  it('accepts an i.scdn.co https URL', () => {
    expect(safeArtUrl('https://i.scdn.co/image/ab67616d00001e02abcdef')).toBe('https://i.scdn.co/image/ab67616d00001e02abcdef');
  });
  it.each([
    ['http, not https', 'http://i.scdn.co/image/a'],
    ['another host', 'https://example.com/image/a'],
    ['a longer host that starts with it', 'https://i.scdn.co.evil.com/image/a'],
    ['a subdomain', 'https://x.i.scdn.co/image/a'],
    ['the host in the user part', 'https://i.scdn.co@evil.com/image/a'],
    ['a user part', 'https://user:pw@i.scdn.co/image/a'],
    ['another port', 'https://i.scdn.co:8443/image/a'],
    ['a data URL (image bytes)', 'data:image/png;base64,AAAA'],
    ['a javascript URL', 'javascript:alert(1)'],
    ['a protocol-relative URL', '//i.scdn.co/image/a'],
    ['a space inside', 'https://i.scdn.co/image/a b'],
    ['a newline inside', 'https://i.scdn.co/image/a\nb'],
    ['a leading space', ' https://i.scdn.co/image/a'],
    ['a backslash that another reader takes for the end of the host (S3-2)', 'https://i.scdn.co\\@evil.example/x'],
    ['https with no slashes, which a URL parser repairs to the Spotify host (S3-2)', 'https:i.scdn.co/x'],
    ['https with one slash', 'https:/i.scdn.co/x'],
    ['a host with no path', 'https://i.scdn.co'],
    ['an upper-case host a parser would rewrite', 'https://I.SCDN.CO/image/a'],
    ['a dot segment a parser would resolve', 'https://i.scdn.co/image/../x'],
    ['an empty string', ''],
    ['a very long string', `https://i.scdn.co/${'a'.repeat(400)}`],
    ['a number', 5],
    ['null', null],
    ['an object', { url: 'https://i.scdn.co/image/a' }],
  ])('refuses %s', (_n, v) => { expect(safeArtUrl(v)).toBeNull(); });
});

describe('safeArtUrl returns exactly what a parser would read: the input is its own canonical href', () => {
  it.each(['https://i.scdn.co/image/ab67616d00001e02abcdef', 'https://i.scdn.co/image/ab67616d00004851%2Fx', 'https://i.scdn.co/image/a-b_c.d~e'])('%s', (u) => {
    expect(safeArtUrl(u)).toBe(u);
    expect(new URL(safeArtUrl(u)).href).toBe(u);
  });
});

describe('artOf: a track\'s cover from what it already carries', () => {
  it('reads album.images of a raw Spotify track', () => {
    expect(artOf({ id: 'x', album: { images: [img(640), img(300)] } })).toBe('https://i.scdn.co/image/w300');
  });
  it('keeps a stored `art` string that passes the allow-list', () => {
    expect(artOf({ art: 'https://i.scdn.co/image/stored' })).toBe('https://i.scdn.co/image/stored');
  });
  it('a stored `art` of a foreign host is dropped, and the album is read instead', () => {
    expect(artOf({ art: 'https://evil.example/a.jpg', album: { images: [img(300)] } })).toBe('https://i.scdn.co/image/w300');
    expect(artOf({ art: 'https://evil.example/a.jpg' })).toBeNull();
  });
  it('a track with none carries null (a row stored before this field stays valid)', () => {
    expect(artOf({ id: 'x', name: 'n' })).toBeNull();
    expect(artOf(null)).toBeNull();
    expect(artOf(undefined)).toBeNull();
  });
});
