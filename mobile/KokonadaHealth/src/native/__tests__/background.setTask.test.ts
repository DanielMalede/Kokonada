// MB-720 (RA-B2): Android's service starts the headless task that keeps this app's JS timers running with the screen
// off (SetJsTask.kt). React Native ends a task whose key JS never registered, or whose promise settles, at once; so
// the key is registered before the service is asked to start, and the task never settles. The real AppRegistry runs
// it here; the native half (notifyTaskFinished) records what React Native reports back.
import { AppRegistry, NativeModules, Platform } from 'react-native';
import * as Background from '../background';
import { fakeBackground, install, uninstallAll } from './__fixtures__/fakes';

const finished = jest.fn();
(NativeModules as any).HeadlessJsTaskSupport = { notifyTaskFinished: finished, notifyTaskRetry: jest.fn(async () => false) };

const CFG = { setId: 'set-1', offerToken: 'tok', apiBase: 'https://api.example', texts: {} as Background.NotifTexts, appLockOn: false };
const flush = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };

beforeEach(() => { (Platform as any).OS = 'android'; finished.mockClear(); });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; jest.restoreAllMocks(); });

it('the task is registered when native starts it, and never ends by itself', async () => {
  const { mod } = fakeBackground();
  install('KokonadaBackground', mod);
  const start = mod.startSetService.getMockImplementation()!;
  mod.startSetService.mockImplementation((cfg: any) => {
    AppRegistry.startHeadlessTask(1, 'KokonadaSet', {}); // what the service does as it comes up
    return start(cfg);
  });
  await expect(Background.startSetService(CFG)).resolves.toBe('started');
  await flush();
  expect(finished).not.toHaveBeenCalled();
});

it('a second set registers nothing twice', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  install('KokonadaBackground', fakeBackground().mod);
  await Background.startSetService(CFG);
  await Background.startSetService({ ...CFG, setId: 'set-2' });
  expect(warn).not.toHaveBeenCalled();
});

it('control: a key nobody registered is ended at once', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  AppRegistry.startHeadlessTask(2, 'nobody', {});
  await flush();
  expect(finished).toHaveBeenCalledWith(2);
});
