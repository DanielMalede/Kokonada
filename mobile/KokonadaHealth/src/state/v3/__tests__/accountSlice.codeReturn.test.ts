// MB-804 (prototype L490): coming back to the app onto a code step that still waits says so, with the time the code has left.
// The real store over the stateful fake server; the app leaves and returns through the foreground port.
import { accountHarness } from './__fixtures__/accountHarness';

const MIN = 60_000;
const MAIL = 'dana@example.com';
const PW = 'a long sentence to recall';

async function waiting() {
  const h = await accountHarness({ emailAccounts: true });
  h.s().openEmail({ mode: 'signup' });
  expect(await h.s().emailSignup(MAIL, PW)).toEqual({ ok: true });
  const away = (ms: number) => { h.fg.leave(); h.account.clock += ms; h.fg.back(); };
  return { h, away, note: () => h.s().emailEntry.restored };
}

it('two minutes in the mail app: the code has eight more', async () => {
  const { h, away, note } = await waiting();
  expect(note()).toBeNull(); // the app was never left
  away(2 * MIN);
  expect(note()).toEqual({ minutesLeft: 8 });
  expect(JSON.stringify(h.s().emailEntry)).not.toContain(h.account.lastCode(MAIL));
});

it('never more than the code has: part of a minute is not counted, and a code that ended says nothing', async () => {
  const { away, note } = await waiting();
  away(2 * MIN + 1);
  expect(note()).toEqual({ minutesLeft: 7 });
  away(8 * MIN);
  expect(note()).toBeNull();
});

it('a clock that was set back promises nothing', async () => {
  const { away, note } = await waiting();
  away(-5 * MIN);
  expect(note()).toBeNull();
});

it('goes when a code is entered; a wrong one still waits at the next return, a blocked one does not', async () => {
  const { h, away, note } = await waiting();
  away(MIN);
  await h.s().emailVerify(MAIL, '000000');
  expect(note()).toBeNull();
  away(MIN);
  expect(note()).toEqual({ minutesLeft: 8 });
  for (let i = 0; i < 4; i += 1) await h.s().emailVerify(MAIL, '000000');
  away(MIN);
  expect(note()).toBeNull();
});

it('a new code starts the time again', async () => {
  const { h, away, note } = await waiting();
  away(5 * MIN);
  await h.s().emailResend(MAIL, 'signup');
  expect(note()).toBeNull();
  away(MIN);
  expect(note()).toEqual({ minutesLeft: 9 });
});

it.each(['the step was left', 'the code was right'])('%s: nothing waits any more', async (how) => {
  const { h, away, note } = await waiting();
  away(MIN);
  if (how === 'the step was left') h.s().emailForget(); else await h.s().emailVerify(MAIL, h.account.lastCode(MAIL));
  expect(note()).toBeNull();
  away(MIN);
  expect(note()).toBeNull();
});

it('a reset code too; and a form with no code sent has nothing to say', async () => {
  const h = await accountHarness({ emailAccounts: true });
  h.s().openEmail({ mode: 'reset' });
  h.fg.leave(); h.fg.back();
  expect(h.s().emailEntry.restored).toBeNull();
  await h.s().resetRequest(MAIL);
  h.fg.leave(); h.account.clock += 3 * MIN; h.fg.back();
  expect(h.s().emailEntry.restored).toEqual({ minutesLeft: 7 });
});
