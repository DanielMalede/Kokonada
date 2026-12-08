import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { CopyProvider } from '../../../design/v2/copy/useCopy.ts';
import { createCopyPort, type CopySpec } from '../../../design/v2/copy/CopyPort.ts';
import { SPOTIFY_LOGO } from '../../../design/v2/components/AttributionSlot/manifest.ts';
import { ChromeRectsContext } from '../../P1/navigation/useChromeRects.ts';
import type { ChromeRects } from '../../P1/navigation/contract.ts';
import type { HealthStatePort } from '../../../app/ports/healthState.ts';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { ROUTES } from '../route.ts';
import { ReceiptPortsContext } from '../ReceiptPage.tsx';
import { REGULATED_KEYS } from '../copy/keys.ts';
import { createFakeReceiptSource } from '../model/receiptSource.ts';

// P4's route (charter §1): `P4.receipt {trackId}` in the modal group, its regulatedKeys derived from copy/keys.ts,
// its component reading the params, the ports from the root's provider and the strip's clearance.

const LOGOS = {
  dark: { uri: SPOTIFY_LOGO.files.dark.file, width: SPOTIFY_LOGO.files.dark.size.width, height: SPOTIFY_LOGO.files.dark.size.height },
  light: { uri: SPOTIFY_LOGO.files.light.file, width: SPOTIFY_LOGO.files.light.size.width, height: SPOTIFY_LOGO.files.light.size.height },
};

const SPEC: CopySpec = Object.fromEntries(Object.keys(CATALOG_EN).map((k) => [k, { class: 'N' as const }]));
const PORT = createCopyPort({ spec: SPEC, catalogs: { en: CATALOG_EN }, mode: 'release' });

const HEALTH: HealthStatePort = {
  view: () => ({ verdict: 'unknown', closedReason: null, reading: 'absent', grant: 'none', owedWithdrawal: false }),
  subscribe: () => () => undefined,
  openHcPermissions: async () => true,
};

const RECTS: ChromeRects = { avatar: null, navAndStrip: null, notice: null, strip: { x: 0, y: 700, width: 360, height: 64 } };

describe('P4 route', () => {
  it('declares P4.receipt in the modal group with the derived regulatedKeys', () => {
    expect(ROUTES.map((r) => [r.name, r.group])).toEqual([['P4.receipt', 'modal']]);
    expect(ROUTES[0].regulatedKeys).toEqual(REGULATED_KEYS);
  });

  it('the component reads trackId from the params, closes through goBack and clears the strip', () => {
    const source = createFakeReceiptSource({
      set: { tracks: [{ id: 't1', title: 'Song', artist: 'A', uri: 'spotify:track:x', codes: null }], aims: null },
      playingTrackId: null, cover: 'none', spotifyInstalled: true,
    });
    const goBack = jest.fn();
    const Route = ROUTES[0].component as React.ComponentType<object>;
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <CopyProvider port={PORT}>
            <ChromeRectsContext.Provider value={{ get: () => RECTS, subscribe: () => () => undefined }}>
              <ReceiptPortsContext.Provider value={{ source, healthState: HEALTH, spotifyLogos: LOGOS }}>
                <Route {...{ route: { params: { trackId: 't1' } }, navigation: { goBack } }} />
              </ReceiptPortsContext.Provider>
            </ChromeRectsContext.Provider>
          </CopyProvider>
        </DirectionProvider>,
      );
    });
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'receipt.item')).toHaveLength(1);
    const scroll = r.root.find((n) => n.props.testID === 'receipt.scroll' && n.props.contentContainerStyle !== undefined);
    expect(scroll.props.contentContainerStyle.paddingBottom).toBeGreaterThanOrEqual(64);
    act(() => r.root.find((n) => typeof n.type !== 'string' && n.props.testID === 'receipt.topBar.close' && typeof n.props.onPress === 'function').props.onPress());
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it('a missing or malformed trackId reads as stale, never a crash', () => {
    const source = createFakeReceiptSource({ set: null, playingTrackId: null, cover: 'none', spotifyInstalled: null });
    const Route = ROUTES[0].component as React.ComponentType<object>;
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <CopyProvider port={PORT}>
            <ChromeRectsContext.Provider value={{ get: () => null, subscribe: () => () => undefined }}>
              <ReceiptPortsContext.Provider value={{ source, healthState: HEALTH, spotifyLogos: LOGOS }}>
                <Route {...{ route: { params: { trackId: 42 } }, navigation: { goBack: jest.fn() } }} />
              </ReceiptPortsContext.Provider>
            </ChromeRectsContext.Provider>
          </CopyProvider>
        </DirectionProvider>,
      );
    });
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'receipt.stale').length).toBeGreaterThan(0);
  });
});
