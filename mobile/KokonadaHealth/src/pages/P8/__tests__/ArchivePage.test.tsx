import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import type { ArchivePorts } from '../../../app/ports/archive.ts';
import type { ConnectionView } from '../../../app/ports/shell.ts';
import { createFakeArchivePort, fakeRow, type FakeArchivePort, type FakeWireRow } from '../../../design/lab/pages/P8/fakeArchivePort.ts';
import { createCopyPort, type Catalog } from '../../../design/v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../design/v2/copy/useCopy.ts';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { ScreenFocusContext } from '../../P1/navigation/useScreenFocus.ts';
import { ArchivePage, ArchivePortsContext, ArchiveScreen } from '../ArchivePage.tsx';
import { ARCHIVE_COPY } from '../copy/keys.ts';

// MomentMark wrapped with a render counter (QA-151: one row change re-mockRenders 2 rows or fewer).
const mockRenders = new Map<string, number>();
jest.mock('../../../design/v2/components/MomentMark/MomentMark.tsx', () => {
  const actual = jest.requireActual('../../../design/v2/components/MomentMark/MomentMark.tsx');
  return {
    MomentMark: (props: { testID?: string }) => {
      const id = props.testID ?? '';
      mockRenders.set(id, (mockRenders.get(id) ?? 0) + 1);
      return actual.MomentMark(props);
    },
  };
});

// ArchivePage (P8 spec §2, §3, §5; charter §4, §8): every list state on the stateful fake server, begin again
// handing P2 exactly the row's taps (single-flight, nothing else emitted), the refresh line under P1's banner, and
// the route screen failing closed without its ports.

type Node = ReactTestRenderer.ReactTestInstance;
const isHost = (n: Node) => typeof n.type === 'string';
const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);
const flush = async () => { await act(async () => { await new Promise<void>(r => setImmediate(r)); }); };

const en: Catalog = Object.fromEntries(Object.keys(ARCHIVE_COPY).map(k => [k, CATALOG_EN[k]]));
const copy = createCopyPort({ spec: ARCHIVE_COPY, catalogs: { en }, mode: 'strict' });
const still = { read: async () => false, subscribe: () => () => {} };

function fakeConnection() {
  let view: ConnectionView = { status: 'up' };
  const listeners = new Set<() => void>();
  return {
    view: () => view,
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
    reconnect: () => {},
    set(next: ConnectionView) { view = next; for (const l of [...listeners]) l(); },
  };
}

function mount(server: FakeWireRow[], opts: { port?: FakeArchivePort } = {}) {
  const port = opts.port ?? createFakeArchivePort(server);
  const connection = fakeConnection();
  const navigation = { beginAgain: jest.fn(), openSession: jest.fn() };
  const ports: ArchivePorts = { archive: port, navigation, connection, motion: { reduceMotion: still, powerSave: still }, now: () => NOW };
  let focused = true;
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = () => (
    <CopyProvider port={copy}>
      <DirectionProvider direction="abyss" face="dark">
        <ArchivePage ports={ports} focused={focused} />
      </DirectionProvider>
    </CopyProvider>
  );
  act(() => { r = ReactTestRenderer.create(tree()); });
  const setFocused = (f: boolean) => { focused = f; act(() => r.update(tree())); };
  const all = (id: string) => r.root.findAll(n => isHost(n) && n.props.testID === id);
  const has = (id: string) => all(id).length > 0;
  const texts = () => r.root.findAll(n => isHost(n) && typeof n.props.children === 'string').map(n => n.props.children as string);
  const press = (id: string) => {
    const n = r.root.find(x => !isHost(x) && x.props.testID === id && typeof x.props.onPress === 'function');
    act(() => n.props.onPress());
  };
  return { r, port, connection, navigation, setFocused, all, has, texts, press };
}

const rows = (n: number, over: Partial<FakeWireRow> = {}) =>
  Array.from({ length: n }, (_, i) => fakeRow(`r${String(i).padStart(3, '0')}`, NOW - (i + 1) * 3_600_000, over));

describe('ArchivePage', () => {
  beforeEach(() => mockRenders.clear());

  it('populated: the heading, the hint (some row can begin again), a day header and the rows', async () => {
    const v = mount(rows(3));
    await flush();
    const t = v.texts();
    expect(t).toEqual(expect.arrayContaining(['Archive', 'Tap a moment to begin again from the points you placed.', 'Today']));
    expect(v.all('archive.row.r000')).toHaveLength(1);
    expect(v.has('archive.error')).toBe(false);
  });

  it('heart rows only: no hint, plain rows saying "From heart rate"', async () => {
    const v = mount(rows(2, { source: 'live', taps: [] }));
    await flush();
    expect(v.texts()).not.toContain('Tap a moment to begin again from the points you placed.');
    expect(v.texts()).toContain('From heart rate');
    expect(v.all('archive.row.r000')[0].props.accessibilityRole).toBeUndefined();
  });

  it('empty: the voice title, the body and an action that opens the Session tab (QA-002)', async () => {
    const v = mount([]);
    await flush();
    expect(v.texts()).toEqual(expect.arrayContaining(['Your moments will gather here.', 'Every session you begin shows up here, newest first.']));
    v.press('archive.empty.action');
    expect(v.navigation.openSession).toHaveBeenCalledTimes(1);
  });

  it('first-load error: ErrorState with Try again, never the empty state (QA-003); retry loads', async () => {
    const port = createFakeArchivePort(rows(2));
    port.failing = true;
    const v = mount([], { port });
    await flush();
    expect(v.has('archive.error')).toBe(true);
    expect(v.texts()).not.toContain('Your moments will gather here.');
    port.failing = false;
    v.press('archive.errorState.retry');
    await flush();
    expect(v.has('archive.error')).toBe(false);
    expect(v.has('archive.row.r000')).toBe(true);
  });

  it('a refresh that fails while rows exist: the rows stay, a quiet line, no ErrorState (RA-113); P1\'s down banner suppresses it', async () => {
    const v = mount(rows(2));
    await flush();
    v.port.failing = true;
    v.setFocused(false);
    v.setFocused(true);
    await flush();
    expect(v.has('archive.error')).toBe(false);
    expect(v.has('archive.row.r000')).toBe(true);
    expect(v.texts()).toContain('Newer moments didn\'t load.');
    act(() => v.connection.set({ status: 'down', cause: 'network', retryAfterMs: null }));
    expect(v.texts()).not.toContain('Newer moments didn\'t load.');
  });

  it('begin again hands P2 exactly the row\'s taps, once, and emits nothing else (single-flight)', async () => {
    const taps = [{ x: 0.25, y: -0.5 }, { x: -0.75, y: 0.1 }];
    const v = mount([fakeRow('only', NOW - 1000, { taps })]);
    await flush();
    v.press('archive.row.only');
    v.press('archive.row.only');
    expect(v.navigation.beginAgain).toHaveBeenCalledTimes(1);
    expect(v.navigation.beginAgain.mock.calls[0][0]).toEqual(taps);
    expect(v.navigation.openSession).not.toHaveBeenCalled();
    v.setFocused(false);
    v.setFocused(true);
    await flush();
    v.press('archive.row.only');
    expect(v.navigation.beginAgain).toHaveBeenCalledTimes(2);
  });

  it('QA-151: a refocus that changes one row re-mockRenders 2 rows or fewer', async () => {
    const v = mount(rows(6));
    await flush();
    mockRenders.clear();
    v.port.rows = v.port.rows.map(r => (r.id === 'r002' ? { ...r, taps: [{ x: 0.9, y: 0 }] } : r));
    v.setFocused(false);
    v.setFocused(true);
    await flush();
    const rerendered = [...mockRenders.entries()].filter(([, n]) => n > 0).map(([id]) => id);
    expect(rerendered.length).toBeLessThanOrEqual(2);
    expect(rerendered).toContain('archive.row.r002.mark');
  });

  it('load more at the end of the list appends, and the end draws nothing', async () => {
    const v = mount(rows(25));
    await flush();
    const list = v.r.root.find(n => !isHost(n) && n.props.testID === 'archive.list' && typeof n.props.onEndReached === 'function');
    act(() => list.props.onEndReached());
    await flush();
    expect(v.port.calls).toHaveLength(2);
    expect(v.has('archive.more.error')).toBe(false);
  });

  it('the route screen fails closed with no ports above it, and reads focus from P1\'s seam', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => act(() => { ReactTestRenderer.create(<ArchiveScreen />); })).toThrow(/ArchivePortsContext/);
    (console.error as jest.Mock).mockRestore();
    const port = createFakeArchivePort(rows(1));
    const ports: ArchivePorts = { archive: port, navigation: { beginAgain: jest.fn(), openSession: jest.fn() }, connection: fakeConnection(), motion: { reduceMotion: still, powerSave: still }, now: () => NOW };
    const focus = { get: () => true, subscribe: () => () => {} };
    act(() => {
      ReactTestRenderer.create(
        <CopyProvider port={copy}>
          <DirectionProvider direction="abyss" face="dark">
            <ScreenFocusContext.Provider value={focus}>
              <ArchivePortsContext.Provider value={ports}>
                <ArchiveScreen />
              </ArchivePortsContext.Provider>
            </ScreenFocusContext.Provider>
          </DirectionProvider>
        </CopyProvider>,
      );
    });
    await flush();
    expect(port.calls).toEqual([null]);
  });
});
