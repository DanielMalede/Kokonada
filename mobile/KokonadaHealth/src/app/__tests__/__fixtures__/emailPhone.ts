// This phone for the e-mail account tests: its keychain, its installation key and its outbox as stateful stand-ins, and `fetch`
// answered by the fake account server. The port, the REST client and the session over them are the app's own. Not a test file.
import * as Keychain from 'react-native-keychain';
import { NativeModules, Platform } from 'react-native';
import { fakeOutbox } from '../../../native/__tests__/__fixtures__/fakes';
import { authSession } from '../../../auth/session';
import { currentUserStore } from '../../../auth/currentUser';
import { FakeAuthServer } from './fakeAuthServer';

export type EmailPhone = {
  srv: FakeAuthServer; box: ReturnType<typeof fakeOutbox>;
  /** What the keychain holds now. */ disk: { value: string | null; full: boolean };
  /** Everything written to the console and to the keychain, as text. */ wrote: string[];
  off(): Promise<void>;
};

export async function emailPhone(): Promise<EmailPhone> {
  const srv = new FakeAuthServer();
  const box = fakeOutbox();
  const disk = { value: null as string | null, full: false };
  const wrote: string[] = [];
  const os = Platform.OS;
  const realFetch = globalThis.fetch;
  const modules = NativeModules as Record<string, unknown>;
  (Keychain.setGenericPassword as jest.Mock).mockImplementation(async (_u: string, v: string) => { if (disk.full) throw new Error('keychain'); disk.value = v; wrote.push(v); return true; });
  (Keychain.getGenericPassword as jest.Mock).mockImplementation(async () => (disk.value === null ? false : { username: 'session', password: disk.value }));
  (Keychain.resetGenericPassword as jest.Mock).mockImplementation(async () => { disk.value = null; return true; });
  const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => {
    const real = console[k].bind(console);
    return jest.spyOn(console, k).mockImplementation((...a: unknown[]) => { wrote.push(a.map(String).join(' ')); real(...a); });
  });
  (Platform as { OS: string }).OS = 'android';
  modules.KokonadaOutbox = box.mod;
  modules.KokonadaInstallation = {
    sign: async (purpose: string, account: string, nonce: string) => ({ installationId: 'i-1', publicKey: 'k', model: 'Pixel 8', sig: `sig(${purpose} ${account} ${nonce})` }),
    installationId: async () => 'i-1',
  };
  globalThis.fetch = srv.fetch as unknown as typeof fetch;
  await authSession.clear();
  currentUserStore.getState().clear();
  return {
    srv, box, disk, wrote,
    async off() {
      disk.full = false;
      await authSession.clear();
      currentUserStore.getState().clear();
      globalThis.fetch = realFetch;
      delete modules.KokonadaOutbox;
      delete modules.KokonadaInstallation;
      (Platform as { OS: string }).OS = os;
      spies.forEach((s) => s.mockRestore());
      (Keychain.setGenericPassword as jest.Mock).mockResolvedValue(true);
      (Keychain.getGenericPassword as jest.Mock).mockResolvedValue(false);
      (Keychain.resetGenericPassword as jest.Mock).mockResolvedValue(true);
    },
  };
}
