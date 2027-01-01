// The look reviews' findings on "אישי" and its pages (LOOK-3: 2, 4, 8, 9, 14, 15, 19, 20, 21, 22, 29, 30, 31, 32, 34, 37, 38, 39), each against the real
// store over the stateful fakes. What a phone alone can show (the blur, the fade over glass) stays on the list for the phone.
import React from 'react';
import fs from 'fs';
import path from 'path';
import { act, byTestId, flat, press, pressables, texts, type Node, fallen } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { accountMount, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PaletteScope } from '../../../../design/pg/theme/PGProvider';
import { neutralPalette } from '../../../../design/pg/color/mood';
import { INK, WHITE } from '../../../../design/pg/components/paint';
import { rgbaString } from '../../../../design/pg/color/colour';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { EqualPair, UiProvider } from '../../../../app/ui/primitives';
import { layout } from '../../../../app/theme/pebble';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { YouScreen } from '../YouScreen';
import { VaultScreen } from '../VaultScreen';
import { LearnedScreen } from '../LearnedScreen';
import { DelPendScreen } from '../DelPendScreen';
import { AppLockScreen } from '../LockScreens';
import { RemoteScreen } from '../RemoteScreens';
import { LinkButton } from '../kit';
import { KEPT_VALUE_WIDTH, PLAIN_BOTTOM, PLAIN_SIDE, REMINDER_CLOCK, SCROLL_TOP_CLEAR, SCROLL_TOP_FADE } from '../metrics';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };
const hosts = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const minHeights = (n: Node) => n.findAll((x) => x.props.style !== undefined && typeof x.type === 'string').map((x) => flat(x).minHeight).filter((v) => v !== undefined);

describe('2: the letter on the pebble takes the pebble\'s ink', () => {
  const letterIn = async (theme: 'night' | 'day', mk: number) => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    const palette = neutralPalette(theme);
    const r = await h.mount(<UiProvider theme={theme} lang="he"><PaletteScope palette={palette} mk={mk}><YouScreen /></PaletteScope></UiProvider>);
    await flushAll();
    return flat(hosts(r.root, 'you-letter')[0]).color;
  };
  it('white on a deep pebble by night, dark on a light one by day', async () => {
    expect(await letterIn('night', 1)).toBe(WHITE);
    expect(await letterIn('day', 1)).toBe(INK);
  });
  it('on the clear pebble (no mood yet) it is the screen\'s own text colour, never the day ink at night', async () => {
    expect(await letterIn('night', 0)).toBe(rgbaString(PEBBLE.themes.night.text[1]));
  });
});

describe('4 and 22: no fade at the bottom of these pages, a 34-then-50 mask at the top', () => {
  it.each(['you', 'music', 'notif'] as const)('%s', async (screen) => {
    const h = await harness();
    h.s().go(screen);
    const r = await h.mount(<PebbleRoot />);
    await flush();
    const scroll = r.root.findAll((n) => n.props.fadeTop !== undefined && n.props.fadeBottom !== undefined)[0];
    expect(scroll.props.fadeBottom).toBe(0);
    expect(scroll.props.fadeTop).toBe(SCROLL_TOP_FADE);
    if (screen !== 'you') expect(flat(scroll).marginTop).toBe(SCROLL_TOP_CLEAR);
  });
});

describe('8 and 9: the vault', () => {
  it('the Health Connect row is a pressable row with a chevron; without a consent it asks for it first', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(byTestId(r.root, 'vault-hc-row')).toHaveLength(1);
    expect(byTestId(r.root, 'vault-hc-row')[0].findAll((n) => n.props.testID === 'chev').length).toBeGreaterThan(0);
    await act(() => byTestId(r.root, 'vault-hc-row')[0].props.onPress());
    await flushAll();
    expect(h.s().screen).toBe('consent');
  });

  it('withdrawing takes two presses and no trip through the consent text: the button, then the dialog\'s confirm', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.srv.consent.grantId = 'g0';
    await act(() => h.store.setState({ grantId: 'g0' }));
    const r = await h.mount(<VaultScreen />);
    await press(r.root, he('vault.c.withdraw'));
    expect(h.s().screen).not.toBe('consent');
    expect(texts(r.root)).toContain(he('wd.title'));
    expect(texts(r.root)).toContain(he('wd.cannotRestore'));
    expect(byTestId(r.root, 'erasure-action')).toHaveLength(2);
    await press(r.root, he('wd.keep'));
    await fallen();
    expect(h.s().grantId).toBe('g0');
    expect(texts(r.root)).not.toContain(he('wd.title'));
    await press(r.root, he('vault.c.withdraw'));
    const go = byTestId(r.root, 'erasure-action').find((b) => b.props.accessibilityLabel === he('wd.go'))!;
    await act(() => go.props.onPress());
    await flushAll();
    expect(h.srv.consent.grantId).toBeNull();
    expect(h.s().grantId).toBeNull();
    expect(texts(r.root)).not.toContain(he('wd.title'));
  });

  it('the card buttons are 48 high (prototype L604, L608), not the page buttons\' 50', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(minHeights(byTestId(r.root, 'vault-consent-cta')[0])).toContain(layout.touchTargetMin);
    expect(minHeights(byTestId(r.root, 'vault-consent-cta')[0])).not.toContain(layout.ctaMinHeight);
    expect(minHeights(byTestId(r.root, 'vault-age-withdraw')[0])).toContain(layout.touchTargetMin);
  });

  it('"what is kept": every value stands in one column, so they share a start edge', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    const kept = hosts(r.root, 'vault-kept')[0];
    const columns = kept.findAll((n) => typeof n.type === 'string' && flat(n).width === KEPT_VALUE_WIDTH);
    expect(columns.length).toBeGreaterThanOrEqual(7);
  });

  it('the new-phone warning is a note of its own on glass', async () => {
    const h = await accountMount({ emailAccounts: true }); // the note speaks of a code sent by email: drawn only where mail is sent (W-02)
    h.signIn({ ...GOOGLE, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    const r = await h.mount(<VaultScreen />);
    const note = hosts(r.root, 'vault-newphone');
    expect(note).toHaveLength(1);
    expect(texts(note[0])).not.toBe('');
  });
});

describe('20 and 32: rows and the vault row of "אישי"', () => {
  it('a row names itself by its title and its sub line for TalkBack', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<YouScreen />);
    await flushAll();
    const lang = pressables(r.root).find((p) => String(p.props.accessibilityLabel).startsWith(`${he('you.lang')}, `));
    expect(lang).toBeDefined();
    expect(String(lang!.props.accessibilityLabel)).toContain(he('lang.sys'));
  });

  it('the vault row is always "נתוני בריאות וחשבון"; with a consent its sub line says it can be withdrawn there', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<YouScreen />);
    await flushAll();
    const row = () => pressables(r.root).filter((p) => String(p.props.accessibilityLabel).startsWith(he('you.vault')));
    expect(row()).toHaveLength(1);
    expect(row()[0].props.accessibilityLabel).toBe(he('you.vault'));
    await act(() => h.store.setState({ grantId: 'g0' }));
    expect(row()[0].props.accessibilityLabel).toBe(`${he('you.vault')}, ${he('you.withdraw')}`);
  });
});

describe('14: the reminder\'s hours and its preview', () => {
  const kotlin = fs.readFileSync(path.resolve(__dirname, '../../../../../android/app/src/main/java/com/kokonadahealth/background/ReminderPlan.kt'), 'utf8');
  it('the hours on the screen are the ones the native plan really uses', () => {
    const hours = Object.fromEntries([...kotlin.matchAll(/"(morning|midday|evening)"\s*->\s*(\d+)/g)].map((m) => [m[1], `${m[2].padStart(2, '0')}:00`]));
    expect(hours).toEqual(REMINDER_CLOCK);
  });

  async function remindOn() {
    const h = await harness();
    h.device.ntf.enabled = true;
    h.s().go('notif');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    return { h, r };
  }
  it('each of the three choices carries its clock time, and the preview card shows the reminder\'s own two lines once it is on', async () => {
    const { h, r } = await remindOn();
    expect(hosts(r.root, 'notif-preview')).toHaveLength(0);
    await act(() => byTestId(r.root, 'notif-remind')[0].props.onPress());
    await flush();
    for (const [k, clock] of Object.entries(REMINDER_CLOCK)) expect(byTestId(r.root, `notif-times.${k}`)[0].props.accessibilityLabel).toContain(clock);
    expect(hosts(r.root, 'notif-preview')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('notif.preview'));
    expect(texts(r.root)).toContain(he('lock.remind'));
    expect(texts(r.root)).toContain(he('lock.remindTap'));
    // Under the Kokonada lock the real notification shows the name alone, and so does its picture.
    await act(() => h.store.setState({ appLock: { on: true, after: 'now', gone: false } }));
    expect(texts(hosts(r.root, 'notif-preview')[0])).not.toContain(he('lock.remindTap'));
    expect(texts(hosts(r.root, 'notif-preview')[0])).toContain('Kokonada');
  });
});

describe('15: the learned page when the load fails', () => {
  it('a skeleton while loading, and on a failed load a line and a retry that loads again', async () => {
    const h = await harness();
    const r = await h.mount(<LearnedScreen />);
    await flush();
    await act(() => h.store.setState({ learned: { state: 'loading', facets: [], resetAt: null } }));
    expect(hosts(r.root, 'learned-loading')).toHaveLength(1);
    expect(texts(r.root)).not.toContain(he('learned.empty'));
    await act(() => h.store.setState({ learned: { state: 'error', facets: [], resetAt: null } }));
    expect(hosts(r.root, 'learned-loading')).toHaveLength(0);
    expect(texts(r.root)).toContain(he('learned.error'));
    await press(r.root, he('common.tryAgain'));
    await flush();
    expect(hosts(r.root, 'learned-error')).toHaveLength(0);
    expect(texts(r.root)).toContain(he('learned.empty'));
  });
});

describe('19 and 21: the rights row and the variety title', () => {
  it('"correct my details" is a row that opens something', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'rights' });
    const r = await h.mount(<VaultScreen />);
    const row = pressables(r.root).filter((p) => String(p.props.accessibilityLabel).startsWith(he('rights.fix')));
    expect(row).toHaveLength(1);
    expect(typeof row[0].props.onPress).toBe('function');
  });

  it('the variety title is 16 at 500 like its neighbours, the chosen word 14', async () => {
    const h = await harness({ variety: 'middle' });
    h.s().go('music');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    const title = r.root.findAll((n) => typeof n.type === 'string' && n.props.children === he('music.variety'))[0];
    const word = hosts(r.root, 'music-variety-word')[0];
    expect(flat(title).fontSize).toBeGreaterThan(flat(word).fontSize as number);
  });
});

describe('34: the app lock row with no phone lock', () => {
  it('only the switch dims; the row still answers with what to do first', async () => {
    const h = await accountMount({ signedIn: true });
    h.lock.can = 'no_device_lock';
    h.s().go('you');
    const r = await h.mount(<YouScreen />);
    await flushAll();
    expect(hosts(r.root, 'lock-row.dim')).toHaveLength(1);
    expect(byTestId(r.root, 'lock-row')[0].props.accessibilityState.disabled).not.toBe(true);
    await act(() => byTestId(r.root, 'lock-row')[0].props.onPress());
    await flushAll();
    expect(h.s().toast?.key).toBe('applock.toast.needPhoneLock');
    expect(h.s().appLock.on).toBe(false);
  });
});

describe('37 and 39: the deletion wait and the pinned buttons', () => {
  it('the wait is one centred column: its paragraphs and the cancel link; only the warning tile reads from the start', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ deletion: { phase: 'queued', receipt: null, since: null, tries: 0, check: 'idle' } as never, screen: 'delpend' }));
    const r = await h.mount(<DelPendScreen />);
    const locked = r.root.findAll((n) => typeof n.type === 'string' && n.props.children === he('delpend.locked'))[0];
    expect(flat(locked).textAlign).toBe('center');
    expect(r.root.findAllByType(LinkButton)[0].props.centered).toBe(true);
  });

  it('the app lock and the plain message screens pin their button 48 from the bottom and 30 from the sides', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const lock = await h.mount(<AppLockScreen />);
    expect(flat(hosts(lock.root, 'screen-footer')[0])).toMatchObject({ paddingBottom: PLAIN_BOTTOM, paddingHorizontal: PLAIN_SIDE });
    h.s().endedRemotely('other_phone');
    const remote = await h.mount(<RemoteScreen />);
    expect(flat(hosts(remote.root, 'screen-footer')[0])).toMatchObject({ paddingBottom: PLAIN_BOTTOM, paddingHorizontal: PLAIN_SIDE });
  });
});

describe('38: the age dialog\'s deleting button on a new phone with no connection', () => {
  it('is disabled (state and accessibility), a press does nothing, and the dialog says where else to ask', async () => {
    const h = await accountMount();
    h.signIn({ ...GOOGLE, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    h.s().setOnline(false);
    const r = await h.mount(<VaultScreen />);
    await press(r.root, he('vault.age.withdraw'));
    const pair = r.root.findAllByType(EqualPair).find((p) => p.props.testID === 'agewd-actions')!;
    expect(pair.props.buttons[1]).toMatchObject({ testID: 'agewd-go', disabled: true });
    expect(pair.props.buttons[0].disabled).toBeUndefined();
    // The button is drawn disabled (state and accessibility); a call on the raw node does nothing; the dialog says where else to ask.
    const go = byTestId(r.root, 'agewd-go')[0];
    expect(go.props.disabled).toBe(true);
    expect(go.props.accessibilityState).toMatchObject({ disabled: true });
    expect(byTestId(r.root, 'agewd-keep')[0].props.disabled).toBeFalsy();
    await expect(press(r.root, he('agewd.go'))).rejects.toThrow('is disabled');
    await act(() => go.props.onPress?.());
    expect(h.s().sheet).toBeNull();
    expect(texts(r.root)).toContain(he('agewd.bodyNewOffline'));
  });
});
