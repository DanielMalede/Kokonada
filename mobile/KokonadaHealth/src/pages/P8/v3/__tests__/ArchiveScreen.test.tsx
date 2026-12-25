// P8 archive: empty, error and list states; the moment sheet; deleting a moment through the erasure dialog
// (equal buttons, "אי אפשר לשחזר", forget ticked by default; prototype A.mdelgo). The moment sheet and its dialogs are
// drawn in the root's layer above the tab bar (PebbleRoot), so the screen is mounted here with that layer, as the root
// draws it.
import React from 'react';
import { act, press, texts, byTestId, button } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { useApp } from '../../../../app/AppContext';
import { ArchiveScreen, MomentSheet, PendingDialog } from '../ArchiveScreen';

function ArchiveWithLayer() {
  const sheet = useApp((s) => s.sheet);
  return (
    <>
      <ArchiveScreen />
      {sheet?.kind === 'moment' ? <MomentSheet momentId={sheet.momentId} /> : null}
      {sheet?.kind === 'pmoment' ? <PendingDialog clientId={sheet.clientId} /> : null}
    </>
  );
}

describe('P8 archive', () => {
  it('empty: the waiting line and one primary that opens the board', async () => {
    const h = await harness();
    const r = await h.mount(<ArchiveWithLayer />);
    await flush();
    expect(texts(r.root)).toContain('הרגעים שלך יחכו כאן.');
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    await press(r.root, 'ליצור את הסט הראשון');
    expect(h.s().screen).toBe('session');
  });

  it('error: says the moments are safe and offers a retry', async () => {
    const h = await harness();
    h.srv.online = false;
    const r = await h.mount(<ArchiveWithLayer />);
    await flush();
    expect(texts(r.root)).toContain('הארכיון לא נטען.');
    h.srv.online = true;
    await press(r.root, 'לנסות שוב');
    await flush();
    expect(h.s().moments.state).toBe('empty');
  });

  it('a played set is listed with its mood word; it opens in the moment sheet', async () => {
    const h = await harness();
    await h.toPlaying();
    await h.s().endSet('user_stopped');
    await h.s().answerFit('yes');
    const r = await h.mount(<ArchiveWithLayer />);
    await flush();
    const row = byTestId(r.root, 'moment-row');
    expect(row).toHaveLength(1);
    await act(() => row[0].props.onPress());
    await flush();
    expect(h.s().sheet).toMatchObject({ kind: 'moment' });
    expect(byTestId(r.root, 'moment-delete')).toHaveLength(1); // the sheet's head and links (prototype L642)
    expect(texts(r.root)).toContain('מחיקת הרגע');
  });

  it('delete: the dialog has two equal buttons and "אי אפשר לשחזר"; forget is on; the moment goes', async () => {
    const h = await harness();
    h.s().tapPlate({ x: 0.2, y: 0.2 });
    await h.s().saveMoment();
    const r = await h.mount(<ArchiveWithLayer />);
    await flush();
    await act(() => byTestId(r.root, 'moment-row')[0].props.onPress());
    await flush();
    await press(r.root, 'מחיקת הרגע');
    expect(texts(r.root)).toContain('אי אפשר לשחזר את הרגע.');
    expect(byTestId(r.root, 'erasure-action')).toHaveLength(2);
    expect(button(r.root, 'גם לשכוח מה ש-Kokonada למדה מהרגע הזה').props.accessibilityState).toMatchObject({ checked: true });
    // L1317: the forget control is a switch in a glass row, not a tick box.
    expect(button(r.root, 'גם לשכוח מה ש-Kokonada למדה מהרגע הזה').props.accessibilityRole).toBe('switch');
    await press(r.root, 'למחוק');
    await flush();
    expect(h.srv.moments).toHaveLength(0);
    expect(h.srv.log.some((l) => /DELETE \/api\/moments\/.*\?forget=true/.test(l.event))).toBe(true);
    expect(byTestId(r.root, 'moment-row')).toHaveLength(0);
  });

  it('delete without forgetting, after unticking', async () => {
    const h = await harness();
    h.s().tapPlate({ x: 0.2, y: 0.2 });
    await h.s().saveMoment();
    const r = await h.mount(<ArchiveWithLayer />);
    await flush();
    await act(() => byTestId(r.root, 'moment-row')[0].props.onPress());
    await flush();
    await press(r.root, 'מחיקת הרגע');
    await press(r.root, 'גם לשכוח מה ש-Kokonada למדה מהרגע הזה');
    await press(r.root, 'למחוק');
    await flush();
    expect(h.srv.log.some((l) => /\?forget=false/.test(l.event))).toBe(true);
  });
});
