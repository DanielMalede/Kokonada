// UI-1108: the board's banners in the prototype's order (BNR :929): no room on the phone, [music out for everyone: no server
// signal yet], Health Connect gone, the server down; then the app's own Android-stopped note. Only online (the offline bar is the
// root's). Health Connect gone carries "לאשר שוב" (BNRB :930) only when it is the banner.
import { boardBanner } from '../boardStatus';

const none = { online: true, saveBlocked: false, musicOut: false, hcGone: false, serverDown: false, bgKilled: null } as const;

describe('boardBanner', () => {
  it('nothing on: none', () => expect(boardBanner(none)).toBeNull());
  it('offline: none, whatever is on', () => expect(boardBanner({ ...none, online: false, saveBlocked: true, hcGone: true, serverDown: true })).toBeNull());
  it('no room comes first, with its retry', () => {
    expect(boardBanner({ ...none, saveBlocked: true, hcGone: true, serverDown: true })).toEqual({ key: 'save.noSpace', action: 'retrySave' });
  });
  it('UI-1130: music out for everyone after no room and before Health Connect, with no button', () => {
    expect(boardBanner({ ...none, saveBlocked: true, musicOut: true })?.key).toBe('save.noSpace');
    expect(boardBanner({ ...none, musicOut: true, hcGone: true, serverDown: true })).toEqual({ key: 'banner.musicOut', action: null });
  });
  it('Health Connect gone before the server down, with "לאשר שוב"', () => {
    expect(boardBanner({ ...none, hcGone: true, serverDown: true })).toEqual({ key: 'banner.hcGone', action: 'hcAgain' });
  });
  it('the server down', () => expect(boardBanner({ ...none, serverDown: true })).toEqual({ key: 'banner.serverDownSession', action: null }));
  it('Android stopped the app, last', () => {
    expect(boardBanner({ ...none, bgKilled: 'system' })).toEqual({ key: 'banner.cut.system', action: 'battery' });
    expect(boardBanner({ ...none, bgKilled: 'crash' })).toEqual({ key: 'banner.cut.crash', action: null });
  });
});
