import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { createCopyPort, type CopySpec } from '../../../design/v2/copy/CopyPort';
import { CopyProvider } from '../../../design/v2/copy/useCopy';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider';
import { CATALOG_EN } from '../../../i18n/catalog.en';
import { createFakePlaybackPort, SYNTHETIC_VIEW, type FakePlaybackState } from '../../../design/lab/pages/P3/fakePlaybackPort';
import { PlayingView, type PlayingNav } from '../PlayingPage';

jest.mock('../spotifyLogos', () => ({
  SPOTIFY_LOGOS: {
    dark: { uri: 'Spotify_Full_Logo_RGB_White.png', width: 3432, height: 940 },
    light: { uri: 'Spotify_Full_Logo_RGB_Black.png', width: 3432, height: 940 },
  },
}));

// P3 · Playing (spec §2, §3): each state the page draws over a stateful fake port, and the one command each control
// sends (P3-23: nothing is sent unless pressed).

type Node = ReactTestRenderer.ReactTestInstance;
const spec: CopySpec = Object.fromEntries(Object.keys(CATALOG_EN).map((k) => [k, { class: 'N' as const }]));
const copy = createCopyPort({ spec, catalogs: { en: CATALOG_EN }, mode: 'strict' });
const INSETS = { top: 0, bottom: 0, start: 0, end: 0, keyboard: 0 };

function mount(initial: Partial<FakePlaybackState> = {}, opts: { focused?: boolean; active?: boolean; now?: () => number } = {}) {
  const port = createFakePlaybackPort(initial);
  const navLog: string[] = [];
  const nav: PlayingNav = {
    back: () => navLog.push('back'),
    toSession: () => navLog.push('session'),
    toIntegrations: () => navLog.push('integrations'),
    toReceipt: (id) => navLog.push(`receipt ${id}`),
  };
  let r!: ReactTestRenderer.ReactTestRenderer;
  const el = (focused: boolean) => (
    <DirectionProvider direction="abyss" face="dark">
      <CopyProvider port={copy}>
        <SystemInsetsContext.Provider value={INSETS}>
          <PlayingView port={port} nav={nav} tier="still" focused={focused} active={opts.active ?? true} now={opts.now ?? (() => 0)} />
        </SystemInsetsContext.Provider>
      </CopyProvider>
    </DirectionProvider>
  );
  act(() => { r = ReactTestRenderer.create(el(opts.focused ?? true)); });
  mounted.push(r);
  const all = (id: string) => r.root.findAll((n: Node) => n.props.testID === id);
  const has = (id: string) => all(id).length > 0;
  const press = (id: string) => {
    const n = r.root.find((x: Node) => x.props.testID === id && typeof x.props.onPress === 'function');
    act(() => { n.props.onPress(); });
  };
  const text = (id: string) => {
    const n = r.root.find((x: Node) => typeof x.type === 'string' && x.props.testID === id);
    const flat = (c: unknown): string => (Array.isArray(c) ? c.map(flat).join('') : typeof c === 'string' ? c : '');
    return flat(n.props.children);
  };
  return { r, port, navLog, has, press, text, refocus: (f: boolean) => act(() => { r.update(el(f)); }) };
}

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  for (const r of mounted.splice(0)) act(() => r.unmount());
  jest.useRealTimers();
});

describe('P3 · playing', () => {
  it('draws the item, the attribution, OPEN SPOTIFY, the beta tag and the transport; sends nothing unpressed', () => {
    const m = mount();
    for (const id of ['p3.cover', 'p3.meta', 'p3.attribution', 'linkBack', 'p3.sourceTag', 'transport', 'p3.progress', 'p3.why', 'p3.upNext']) {
      expect({ id, shown: m.has(id) }).toEqual({ id, shown: true });
    }
    expect(m.text('linkBack.label')).toContain('OPEN SPOTIFY');
    expect(m.port.log).toEqual([]);
  });

  it('each control sends its one command', () => {
    const m = mount();
    m.press('p3.cover');
    m.press('p3.meta.titleLink');
    m.press('linkBack');
    m.press('transport.toggle');
    m.press('transport.next');
    m.press('transport.previous');
    expect(m.port.log).toEqual(['openItemPage', 'openItemPage', 'openInProvider', 'toggle', 'next', 'previous']);
    m.press('p3.why');
    m.press('p3.topBar.back');
    expect(m.navLog).toEqual(['receipt lab-1', 'back']);
  });

  it('the LinkBack waits for the install probe; GET SPOTIFY FREE when not installed', () => {
    expect(mount({ installed: null }).has('linkBack')).toBe(false);
    const m = mount({ installed: false });
    expect(m.text('linkBack.label')).toContain('GET SPOTIFY FREE');
  });

  it('the beta tag renders only on the Spotify view', () => {
    expect(mount({ view: { ...SYNTHETIC_VIEW, provider: 'none' } }).has('p3.sourceTag')).toBe(false);
  });

  it('a restricted control brings the one line', () => {
    const m = mount({ view: { ...SYNTHETIC_VIEW, restrictions: { next: true, previous: false, toggle: false } } });
    expect(m.has('transport.restricted')).toBe(true);
  });
});

describe('P3 · states', () => {
  it('nothing playing: the EmptyState routes to P2 and sends nothing', () => {
    const m = mount({ view: null });
    expect(m.has('transport')).toBe(false);
    m.press('p3.empty.button');
    expect(m.navLog).toEqual(['session']);
    expect(m.port.log).toEqual([]);
  });

  it('foreign: no transport and no metadata', () => {
    const m = mount({ view: { ...SYNTHETIC_VIEW, foreign: true, title: null, artist: null } });
    expect(m.has('transport')).toBe(false);
    expect(m.has('p3.meta')).toBe(false);
    expect(m.has('p3.empty')).toBe(true);
  });

  it('needsSignIn, noProvider and notInstalled without a set each have their one action', () => {
    const a = mount({ availability: 'needsSignIn' });
    a.press('p3.empty.button');
    expect(a.port.log).toEqual(['signIn']);
    const b = mount({ availability: 'noProvider', view: null });
    b.press('p3.empty.button');
    expect(b.navLog).toEqual(['integrations']);
    const c = mount({ availability: 'notInstalled', view: null, installed: false });
    c.press('p3.empty.button');
    expect(c.port.log).toEqual(['openStoreListing']);
  });

  it('disconnected keeps the item; the notice offers Reconnect in the transport slot', () => {
    const m = mount({ availability: 'disconnected' });
    expect(m.has('p3.meta')).toBe(true);
    expect(m.has('transport')).toBe(false);
    m.press('p3.notice.action.0');
    expect(m.port.log).toEqual(['reconnect']);
  });

  it('cover failed: the reason and Retry, which never resumes', () => {
    const m = mount({ view: { ...SYNTHETIC_VIEW, isPlaying: false, coverFailed: { uri: 'x', reason: 'fetchFailed' } } });
    expect(m.text('p3.notice.body')).toBe('The cover didn\'t load, so playback is paused.');
    m.press('p3.notice.action.0');
    expect(m.port.log).toEqual(['retryCover']);
  });

  it('connecting: the ProgressText only after the progress delay', () => {
    jest.useFakeTimers();
    const m = mount({ availability: 'connecting' });
    expect(m.has('p3.connecting')).toBe(false);
    act(() => { jest.advanceTimersByTime(400); });
    expect(m.has('p3.connecting')).toBe(true);
  });

  it('end of set: More only while offered, otherwise back to the session', async () => {
    const a = mount({ view: { ...SYNTHETIC_VIEW, endOfSet: true }, moreAvailable: true });
    expect(a.has('p3.endOfSet')).toBe(true);
    await act(async () => { a.press('p3.more'); });
    expect(a.port.log).toEqual(['more']);
    const b = mount({ view: { ...SYNTHETIC_VIEW, endOfSet: true }, moreAvailable: false });
    expect(b.has('p3.more')).toBe(false);
    b.press('p3.endOfSet.session');
    expect(b.navLog).toEqual(['session']);
  });
});

describe('P3 · the position clock (RA-118)', () => {
  it('steps at 1 Hz while focused and playing, and stops on blur', () => {
    jest.useFakeTimers();
    let t = 0;
    const m = mount({}, { now: () => t });
    expect(m.text('p3.progress.elapsed')).toContain('0:42');
    t = 2000;
    act(() => { jest.advanceTimersByTime(2000); });
    expect(m.text('p3.progress.elapsed')).toContain('0:44');
    m.refocus(false);
    t = 10_000;
    act(() => { jest.advanceTimersByTime(8000); });
    expect(m.text('p3.progress.elapsed')).toContain('0:44');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('makes no callbacks while the app is in the background', () => {
    jest.useFakeTimers();
    let t = 0;
    const m = mount({}, { active: false, now: () => t });
    t = 5000;
    act(() => { jest.advanceTimersByTime(5000); });
    expect(m.text('p3.progress.elapsed')).toContain('0:42');
  });
});

describe('P3 · Up Next', () => {
  it('opens the sheet with the pinned now-playing row and per-row links; a row jumps', () => {
    const m = mount();
    m.press('p3.upNext');
    expect(m.has('upNext.current')).toBe(true);
    expect(m.has('upNext.current.attribution')).toBe(true);
    m.press('upNext.row.lab-2.text');
    m.press('upNext.row.lab-3.link');
    expect(m.port.log).toEqual(['jumpTo lab-2', 'openUpNextItem lab-3']);
  });
});
