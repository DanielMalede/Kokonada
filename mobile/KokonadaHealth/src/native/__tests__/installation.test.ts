// N-10 facade over the Kotlin InstallationModule: the phone's proof for the server's nonce. Without the module, or when the
// key store fails, the answer is null and nothing throws; an answer that is not whole is no proof.
import { NativeModules, Platform } from 'react-native';
import * as Installation from '../installation';

const PROOF = { installationId: '4b0f6f0e-6a53-4a0e-9d2e-0c9a5b1f2d3c', publicKey: 'MFk=', model: 'Pixel 8', sig: 'MEU=' };
const install = (mod: object) => { (NativeModules as Record<string, unknown>).KokonadaInstallation = mod; };

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { delete (NativeModules as Record<string, unknown>).KokonadaInstallation; (Platform as any).OS = 'ios'; });

describe('Installation', () => {
  it('without the module there is no proof and no id', async () => {
    expect(Installation.isSupported()).toBe(false);
    await expect(Installation.sign('sign_in', 'google:1', 'n')).resolves.toBeNull();
    await expect(Installation.installationId()).resolves.toBeNull();
  });

  it('signs the nonce it was given and answers the record the server checks', async () => {
    const sign = jest.fn(async () => ({ ...PROOF, extra: 'dropped' }));
    install({ sign, installationId: async () => PROOF.installationId });
    await expect(Installation.sign('erase_token', 'user:1', 'nonce-1')).resolves.toEqual({ ...PROOF, nonce: 'nonce-1' });
    expect(sign).toHaveBeenCalledWith('erase_token', 'user:1', 'nonce-1');
    await expect(Installation.installationId()).resolves.toBe(PROOF.installationId);
  });

  it.each([
    ['a key store that failed', async () => null],
    ['a rejection', async () => { throw new Error('keystore'); }],
    ['no signature', async () => ({ ...PROOF, sig: '' })],
    ['no key', async () => ({ ...PROOF, publicKey: undefined })],
  ])('%s is no proof', async (_l, sign) => {
    install({ sign, installationId: async () => { throw new Error('x'); } });
    await expect(Installation.sign('sign_in', 'google:1', 'n')).resolves.toBeNull();
    await expect(Installation.installationId()).resolves.toBeNull();
  });
});
