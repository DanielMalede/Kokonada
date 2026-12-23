// P2 the next set's plan sheet (designer must-fix 4): "לשמור לסט הבא" never fails silently. A refused save keeps the
// sheet open with a "not saved" line; a draft that changed elsewhere (409 PLAN_VERSION_CONFLICT) says so, and a
// second save then goes through. Over the stateful fake server's If-Match rule.
import React from 'react';
import { press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SetPlanSheet } from '../BoardSheets';

const NOT_SAVED = 'השינויים לא נשמרו. אפשר לנסות שוב.';
const CONFLICT = 'הסט הבא השתנה בינתיים במקום אחר. שמירה נוספת תחליף אותו בשינויים שלך.';

describe('P2 set plan sheet — the save', () => {
  it('a refused save: the sheet stays open and says it was not saved', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'setplan' });
    const r = await h.mount(<SetPlanSheet />);
    h.srv.online = false;
    await press(r.root, 'לשמור לסט הבא');
    await flush();
    expect(h.s().sheet).toEqual({ kind: 'setplan' });
    expect(texts(r.root)).toContain(NOT_SAVED);
  });

  it('a conflict: the line says the plan changed elsewhere; saving again replaces it and closes the sheet', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'setplan' });
    const r = await h.mount(<SetPlanSheet />);
    await press(r.root, '60 דק׳');
    h.srv.nextPlan = { ...h.srv.nextPlan, planVersion: 2 }; // another phone saved meanwhile
    await press(r.root, 'לשמור לסט הבא');
    await flush();
    expect(texts(r.root)).toContain(CONFLICT);
    expect(h.s().sheet).toEqual({ kind: 'setplan' });
    await press(r.root, 'לשמור לסט הבא');
    await flush();
    expect(h.s().sheet).toBeNull();
    expect(h.srv.nextPlan.persistent.setLenMin).toBe(60);
  });
});
