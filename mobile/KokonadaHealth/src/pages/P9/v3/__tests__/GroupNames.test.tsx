// The groups of choices say what they choose, and what failed is told at once (UI-1156; prototype aria-label :594, :1023, :1029, :1048,
// :1400 and role="alert" :534, :677): each on its own screen over the real store.
import React from 'react';
import { act, byTestId, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { GenesisScreen } from '../../../P2/v3/GenesisScreen';
import { MomentSheetView } from '../../../P8/v3/MomentSheet';
import { ExpSheet } from '../ExportSheets';
import { LangSheet } from '../LangSheet';
import { AppLockAfter } from '../LockRows';
import { MusicScreen } from '../MusicScreen';
import { NotifScreen } from '../NotifScreen';

const groups = (root: Node) => root.findAll((n) => n.props.accessibilityRole === 'radiogroup' && typeof n.type === 'string').map((n) => n.props.accessibilityLabel);
const host = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string')[0].props;
const AT_ONCE = { accessibilityLiveRegion: 'assertive', accessibilityRole: 'alert' };

describe('each group of choices has its name', () => {
  it('the set length, when to lock and the language', async () => {
    const h = await harness();
    const music = await h.mount(<MusicScreen />);
    await flush();
    expect(groups(music.root)).toContain('אורך הסט');
    const lock = await h.mount(<AppLockAfter lock={{ on: true, after: 'now', blocked: null, toggle: jest.fn(), setAfter: jest.fn() } as never} />);
    expect(groups(lock.root)).toEqual(['מתי לנעול']);
    const lang = await h.mount(<LangSheet />);
    expect(groups(lang.root)).toEqual(['שפה']);
  });

  it('the reminder time', async () => {
    const h = await harness();
    h.device.ntf.enabled = true;
    h.s().go('notif');
    const r = await h.mount(<NotifScreen />);
    await flush();
    await act(() => byTestId(r.root, 'notif-remind')[0].props.onPress());
    await flush();
    expect(groups(r.root)).toEqual(['שעת התזכורת']);
  });

  it('the answers to "did it fit?" in a moment are the radios of its question', async () => {
    const h = await harness();
    const summary = { momentId: 'a', kind: 'set', createdAt: '2026-07-20T15:05:00.000Z', endedAt: null, taps: [{ x: 0.4, y: -0.4 }], contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null } };
    const view = { summary, view: 'ready', detail: null, playingFromIt: false, now: Date.parse('2026-07-20T18:00:00.000Z'), onWhy: jest.fn(), onDelete: jest.fn(), onFitPick: jest.fn() } as never as React.ComponentProps<typeof MomentSheetView>;
    const r = await h.mount(<MomentSheetView {...view} />);
    for (const f of ['yes', 'partial', 'no']) expect(byTestId(r.root, `fit-${f}`)[0].props).toMatchObject({ accessibilityRole: 'radio', accessibilityState: { checked: false } });
  });
});

describe('a failure is told at once', () => {
  it('a set that was not built', async () => {
    const h = await harness();
    await act(() => h.store.setState({ screen: 'genesis', set: { ...h.s().set, phase: 'failed', failure: 'busy' } } as never));
    const r = await h.mount(<GenesisScreen />);
    const title = r.root.findAll((n) => (n.type as unknown) === 'Text' && n.props.children === t('gen.fail.busy.title', 'he'))[0];
    expect(title.props).toMatchObject(AT_ONCE);
  });

  it('an export that failed, and a file that was not shared; a missing connection waits its turn (:678 role="status")', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'exp' } as never);
    await act(() => h.store.setState({ exportView: { phase: 'failed' } } as never));
    const failed = await h.mount(<ExpSheet />);
    expect(host(failed.root, 'exp-fail.words')).toMatchObject(AT_ONCE);
    await act(() => h.store.setState({ exportView: { phase: 'ready', handle: 'x', sizeLabel: '1 MB' } } as never));
    jest.spyOn(h.s(), 'shareExport').mockResolvedValue('failed' as never);
    const ready = await h.mount(<ExpSheet />);
    await act(() => byTestId(ready.root, 'exp-share')[0].props.onPress());
    await flush();
    expect(host(ready.root, 'exp-note')).toMatchObject(AT_ONCE);
    await act(() => h.store.setState({ exportView: { phase: 'idle' }, online: false } as never));
    const off = await h.mount(<ExpSheet />);
    expect(host(off.root, 'exp-offline.words')).toMatchObject({ accessibilityLiveRegion: 'polite' });
  });
});
