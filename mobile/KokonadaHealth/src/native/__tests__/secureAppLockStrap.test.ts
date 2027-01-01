// N-03, N-04, N-05 facades. Each answers its "not available" result without the module and never throws;
// with it, calls pass through. AppLock never unlocks by default: a missing or failing module answers 'error'.
import { Platform } from 'react-native';
import * as Secure from '../secure';
import * as AppLock from '../appLock';
import * as Strap from '../strap';
import { emit, fakeAppLock, fakeSecure, fakeStrap, install, uninstallAll } from './__fixtures__/fakes';

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });

describe('Secure (N-03)', () => {
  it('does nothing without the module', () => {
    expect(Secure.isSupported()).toBe(false);
    expect(() => { Secure.setSecure(true); Secure.setRecentsHidden(true); }).not.toThrow();
  });

  it('switches the window flag and the recents screenshot through the module', () => {
    const { mod, s } = fakeSecure();
    install('KokonadaSecure', mod);
    expect(Secure.isSupported()).toBe(true);
    Secure.setSecure(true);
    Secure.setRecentsHidden(true);
    expect(s).toEqual({ secure: true, recentsHidden: true });
    Secure.setSecure(false);
    expect(s.secure).toBe(false);
  });

  it('a throwing module never throws to the caller', () => {
    install('KokonadaSecure', { setSecure: () => { throw new Error('x'); }, setRecentsHidden: () => { throw new Error('x'); } });
    expect(() => { Secure.setSecure(true); Secure.setRecentsHidden(false); }).not.toThrow();
  });
});

describe('AppLock (N-04)', () => {
  it('without the module: unsupported, and authenticate never answers ok', async () => {
    expect(AppLock.isSupported()).toBe(false);
    await expect(AppLock.canAuthenticate()).resolves.toBe('unsupported');
    await expect(AppLock.authenticate({ title: 't', cancel: 'c' })).resolves.toBe('error');
    expect(typeof AppLock.elapsedRealtime()).toBe('number');
  });

  it('with the module: its answers, and its clock', async () => {
    const { mod, s } = fakeAppLock();
    install('KokonadaAppLock', mod);
    await expect(AppLock.canAuthenticate()).resolves.toBe('ok');
    s.nextAnswer = 'cancel';
    await expect(AppLock.authenticate({ title: 'Kokonada', cancel: 'ביטול' })).resolves.toBe('cancel');
    expect(mod.authenticate).toHaveBeenCalledWith({ title: 'Kokonada', cancel: 'ביטול' });
    s.clock = 987654;
    expect(AppLock.elapsedRealtime()).toBe(987654);
  });

  it('a rejecting module answers error, never ok', async () => {
    const { mod, broken } = fakeAppLock();
    broken.on = true;
    install('KokonadaAppLock', mod);
    await expect(AppLock.authenticate({ title: 't', cancel: 'c' })).resolves.toBe('error');
    await expect(AppLock.canAuthenticate()).resolves.toBe('unsupported');
  });

  it('an answer outside the contract is error, never ok', async () => {
    const { mod } = fakeAppLock();
    mod.authenticate.mockImplementation(() => Promise.resolve('OK' as any));
    install('KokonadaAppLock', mod);
    await expect(AppLock.authenticate({ title: 't', cancel: 'c' })).resolves.toBe('error');
  });

  it('deviceLockRemoved reaches listeners', () => {
    install('KokonadaAppLock', fakeAppLock().mod);
    const fn = jest.fn();
    const sub = AppLock.addListener('deviceLockRemoved', fn);
    emit('deviceLockRemoved', {});
    sub.remove();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('AppLock flag (SP-1): "the lock is on" outside the encrypted store', () => {
  it('without the module it was never written (null), and writing it never throws', async () => {
    expect(AppLock.flagAtStart()).toBeNull();
    await expect(AppLock.setFlag(true)).resolves.toBeUndefined();
  });

  it('is the native constant of the first frame: null, true or false, and nothing else', () => {
    const { mod } = fakeAppLock();
    install('KokonadaAppLock', mod);
    expect(AppLock.flagAtStart()).toBeNull();
    (mod as any).flagAtStart = true;
    expect(AppLock.flagAtStart()).toBe(true);
    (mod as any).flagAtStart = false;
    expect(AppLock.flagAtStart()).toBe(false);
    (mod as any).flagAtStart = 'yes';
    expect(AppLock.flagAtStart()).toBeNull();
    (mod as any).flagAtStart = 1;
    expect(AppLock.flagAtStart()).toBeNull();
  });

  it('setFlag writes the one boolean through the module, and a rejecting module never throws', async () => {
    const { mod, s, broken } = fakeAppLock();
    install('KokonadaAppLock', mod);
    await AppLock.setFlag(true);
    expect(s.flag).toBe(true);
    expect(mod.setFlag).toHaveBeenCalledWith(true);
    await AppLock.setFlag(false);
    expect(s.flag).toBe(false);
    broken.on = true;
    await expect(AppLock.setFlag(true)).resolves.toBeUndefined();
  });

  it('writes a boolean only: anything else is not sent', async () => {
    const { mod, s } = fakeAppLock();
    install('KokonadaAppLock', mod);
    await AppLock.setFlag('on' as any);
    expect(mod.setFlag).not.toHaveBeenCalled();
    expect(s.flag).toBeNull();
  });
});

describe('Strap (N-05)', () => {
  it('without the module: the picker reads as cancelled, no associations', async () => {
    await expect(Strap.associate()).resolves.toEqual({ cancelled: true });
    await expect(Strap.associations()).resolves.toEqual([]);
  });

  it('with the module: associate, list, disassociate', async () => {
    const { mod } = fakeStrap();
    install('KokonadaStrap', mod);
    const a = await Strap.associate();
    expect(a).toMatchObject({ name: 'HRM-Pro' });
    const list = await Strap.associations();
    expect(list).toHaveLength(1);
    await expect(Strap.disassociate((a as Strap.StrapAssociation).associationId)).resolves.toBe(true);
    await expect(Strap.associations()).resolves.toEqual([]);
  });

  it('a rejecting module: cancelled and empty', async () => {
    const { mod, broken } = fakeStrap();
    broken.on = true;
    install('KokonadaStrap', mod);
    await expect(Strap.associate()).resolves.toEqual({ cancelled: true });
    await expect(Strap.associations()).resolves.toEqual([]);
    await expect(Strap.disassociate(1)).resolves.toBe(false); // a failure is never "forgotten" (RA-B11)
  });
});
