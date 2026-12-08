import { createNoProviderPlaybackAdapter } from '../noProviderPlaybackAdapter';

// (CMP-001; item 34) The no-provider adapter: the tester path in policy v1. noProvider, an empty set, nothing sent.

describe('noProviderPlaybackAdapter', () => {
  it('is noProvider with nothing playing, nothing offered and every command inert', async () => {
    const port = createNoProviderPlaybackAdapter();
    expect(port.availability()).toBe('noProvider');
    expect(port.nowPlaying()).toBeNull();
    expect(port.upNext!()).toEqual([]);
    expect(port.installed!()).toBeNull();
    expect(port.moreLikeThis.available).toBe(false);
    await expect(port.moreLikeThis.request()).resolves.toEqual({ kind: 'failed', reason: 'generic' });
    for (const f of [port.toggle, port.next, port.previous, port.retryCover, port.reconnect, port.signIn, port.openStoreListing, port.openInProvider]) expect(f()).toBeUndefined();
    const off = port.subscribe(() => {});
    expect(typeof off).toBe('function');
    off();
  });
});
