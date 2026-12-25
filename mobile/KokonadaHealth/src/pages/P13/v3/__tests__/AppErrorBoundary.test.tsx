// P13 AppErrorBoundary: an error in the app's own tree shows the crash screen instead of a white screen; "reopen" mounts the
// app again from scratch; the screen never shows or logs an error message, a stack or user data.
import React from 'react';
import { Text } from 'react-native';
import { act, pressables, render, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { AppErrorBoundary } from '../AppErrorBoundary';
import { crashCode } from '../crashCode';

let mounts = 0;
let failing = false;
let lastError: unknown;
const SECRET = 'dana@example.com asked for moment 664f1a';

function Flaky() {
  React.useEffect(() => { mounts += 1; }, []);
  if (failing) {
    lastError = new Error(`could not draw ${SECRET}`);
    throw lastError;
  }
  return <Text>the app is up</Text>;
}

let errorSpy: jest.SpyInstance;
let logSpies: jest.SpyInstance[];
beforeEach(() => {
  mounts = 0;
  failing = false;
  // React itself reports a caught render error on console.error; that is React's, not ours, and the tests below watch the others.
  errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  logSpies = (['log', 'info', 'warn', 'debug'] as const).map((m) => jest.spyOn(console, m).mockImplementation(() => undefined));
});
afterEach(() => { errorSpy.mockRestore(); logSpies.forEach((s) => s.mockRestore()); });

describe('AppErrorBoundary', () => {
  it('draws its children while nothing fails', async () => {
    const r = await render(<AppErrorBoundary lang="he" theme="night"><Flaky /></AppErrorBoundary>);
    expect(texts(r.root)).toContain('the app is up');
    expect(texts(r.root)).not.toContain('משהו נשבר');
  });

  it('a failing child shows the crash screen with a code taken from the fault, and no message', async () => {
    failing = true;
    const r = await render(<AppErrorBoundary lang="he" theme="night"><Flaky /></AppErrorBoundary>);
    const all = texts(r.root);
    expect(all).toContain('משהו נשבר באפליקציה.');
    expect(all).toMatch(/K-[0-9A-F]{4}/);
    expect(all).not.toContain('dana@example.com');
    expect(all).not.toContain('could not draw');
    expect(JSON.stringify(r.toJSON())).not.toContain('dana@example.com');
  });

  it('the code is the one crashCode makes of the error that was thrown', async () => {
    failing = true;
    const r = await render(<AppErrorBoundary lang="en" theme="night"><Flaky /></AppErrorBoundary>);
    expect(lastError).toBeInstanceOf(Error);
    expect(texts(r.root)).toContain(crashCode(lastError));
  });

  it('writes nothing to the console itself: no log, no info, no warn, no debug', async () => {
    failing = true;
    await render(<AppErrorBoundary lang="he" theme="night"><Flaky /></AppErrorBoundary>);
    for (const s of logSpies) expect(s).not.toHaveBeenCalled();
  });

  it('"reopen" mounts the app again from scratch (a new mount, not a repaint)', async () => {
    failing = true;
    const r = await render(<AppErrorBoundary lang="he" theme="night"><Flaky /></AppErrorBoundary>);
    expect(texts(r.root)).toContain('משהו נשבר');
    const mountsBefore = mounts;
    failing = false; // the cause is gone (a transient fault): the reopen mounts the app fresh
    await act(() => pressables(r.root).find((p) => p.props.testID === 'crash-reopen')!.props.onPress());
    expect(texts(r.root)).toContain('the app is up');
    expect(mounts).toBe(mountsBefore + 1);
  });

  it('when the app fails again after a reopen, the crash screen comes back (no loop, no white screen)', async () => {
    failing = true;
    const r = await render(<AppErrorBoundary lang="he" theme="night"><Flaky /></AppErrorBoundary>);
    await act(() => pressables(r.root).find((p) => p.props.testID === 'crash-reopen')!.props.onPress());
    expect(texts(r.root)).toContain('משהו נשבר');
    expect(pressables(r.root).some((p) => p.props.testID === 'crash-reopen')).toBe(true);
  });

  it('without a support address there is no report button at all', async () => {
    failing = true;
    const r = await render(<AppErrorBoundary lang="he" theme="night"><Flaky /></AppErrorBoundary>);
    expect(pressables(r.root).map((p) => p.props.testID)).toEqual(['crash-reopen']);
  });

  it('with a support address the report opens a mail with the code, the version and the model and nothing from the error', async () => {
    failing = true;
    const openMail = jest.fn();
    const r = await render(
      <AppErrorBoundary lang="en" theme="night" reportTo="support@example.org" appVersion="1.0.3" phoneModel="Pixel 7" openMail={openMail}><Flaky /></AppErrorBoundary>,
    );
    await act(() => pressables(r.root).find((p) => p.props.testID === 'crash-report')!.props.onPress());
    expect(openMail).toHaveBeenCalledTimes(1);
    const url = decodeURIComponent(openMail.mock.calls[0][0] as string);
    expect(url.startsWith('mailto:support@example.org?')).toBe(true);
    expect(url).toMatch(/K-[0-9A-F]{4}/);
    expect(url).toContain('1.0.3');
    expect(url).toContain('Pixel 7');
    expect(url).not.toContain('dana@example.com');
    expect(url).not.toContain('could not draw');
  });

  it('a mail app that cannot open the link does not break the crash screen', async () => {
    failing = true;
    const openMail = jest.fn().mockRejectedValue(new Error('no mail app'));
    const r = await render(<AppErrorBoundary lang="en" theme="night" reportTo="support@example.org" openMail={openMail}><Flaky /></AppErrorBoundary>);
    await act(() => pressables(r.root).find((p) => p.props.testID === 'crash-report')!.props.onPress());
    expect(texts(r.root)).toContain('Something broke in the app.');
  });
});
