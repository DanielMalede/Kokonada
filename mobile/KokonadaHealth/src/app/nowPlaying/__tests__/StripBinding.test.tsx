import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { createCopyPort, type CopySpec } from '../../../design/v2/copy/CopyPort';
import { CopyProvider } from '../../../design/v2/copy/useCopy';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider';
import { CATALOG_EN } from '../../../i18n/catalog.en';
import { createFakePlaybackPort, SYNTHETIC_VIEW, type FakePlaybackState } from '../../../design/lab/pages/P3/fakePlaybackPort';
import { createStripBinding } from '../StripBinding';

jest.mock('../../../pages/P3/spotifyLogos', () => ({
  SPOTIFY_LOGOS: {
    dark: { uri: 'Spotify_Full_Logo_RGB_White.png', width: 3432, height: 940 },
    light: { uri: 'Spotify_Full_Logo_RGB_Black.png', width: 3432, height: 940 },
  },
}));

// The strip's binding (P1-L B: B2 owns its content, tap and link-back; bound to ShellPorts.nowPlaying.Strip): the cover,
// title and artist, the attribution and its own LinkBack; the tap opens P3, single-flight (RA-92). Absent while
// nothing of ours plays.

type Node = ReactTestRenderer.ReactTestInstance;
const spec: CopySpec = Object.fromEntries(Object.keys(CATALOG_EN).map((k) => [k, { class: 'N' as const }]));
const copy = createCopyPort({ spec, catalogs: { en: CATALOG_EN }, mode: 'strict' });

function mount(initial: Partial<FakePlaybackState> = {}) {
  const port = createFakePlaybackPort(initial);
  const opened: number[] = [];
  let resolveOpen: () => void = () => undefined;
  const Strip = createStripBinding({ port, openPlaying: () => { opened.push(1); return new Promise<void>((r) => { resolveOpen = r; }); } });
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <CopyProvider port={copy}>
          <Strip placement="tabs" />
        </CopyProvider>
      </DirectionProvider>,
    );
  });
  const has = (id: string) => r.root.findAll((n: Node) => n.props.testID === id).length > 0;
  const press = (id: string) => {
    const n = r.root.find((x: Node) => x.props.testID === id && typeof x.props.onPress === 'function');
    act(() => { n.props.onPress(); });
  };
  const text = (id: string) => {
    const n = r.root.find((x: Node) => typeof x.type === 'string' && x.props.testID === id);
    const flat = (c: unknown): string => (Array.isArray(c) ? c.map(flat).join('') : typeof c === 'string' ? c : '');
    return flat(n.props.children);
  };
  return { r, port, opened, has, press, text, settle: () => act(() => resolveOpen()), set: (p: Partial<FakePlaybackState>) => act(() => port.set(p)) };
}

describe('StripBinding', () => {
  it('is absent while nothing plays, on a foreign track and with no provider', () => {
    expect(mount({ view: null }).has('strip')).toBe(false);
    expect(mount({ view: { ...SYNTHETIC_VIEW, foreign: true } }).has('strip')).toBe(false);
    expect(mount({ availability: 'noProvider' }).has('strip')).toBe(false);
  });

  it('draws the item with its attribution and OPEN SPOTIFY; the tap opens P3 once while in flight', async () => {
    const m = mount();
    expect(m.has('strip')).toBe(true);
    expect(m.has('strip.attribution')).toBe(true);
    expect(m.text('linkBack.label')).toContain('OPEN SPOTIFY');
    m.press('strip.open');
    m.press('strip.open');
    expect(m.opened.length).toBe(1);
    m.settle();
    await act(async () => {});
    m.press('strip.open');
    expect(m.opened.length).toBe(2);
    m.press('linkBack');
    expect(m.port.log).toEqual(['openInProvider']);
  });

  it('shows the cover failure on the second line and follows port changes', () => {
    const m = mount();
    m.set({ view: { ...SYNTHETIC_VIEW, coverFailed: { uri: 'x', reason: 'fetchFailed' } } });
    expect(m.text('strip.trackMeta.artist')).toContain('Paused · cover didn\'t load');
    m.set({ view: null });
    expect(m.has('strip')).toBe(false);
  });
});
