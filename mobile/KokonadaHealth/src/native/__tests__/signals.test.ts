// N-12: the phone's own signals about the music. With no Kotlin module nothing is known; with one, only known answers pass.
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import * as Signals from '../signals';

const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { delete NM.KokonadaSignals; (Platform as { OS: string }).OS = os; });

/** A phone: it watches only when asked, and says what it holds. */
class FakeSignals {
  watching = false;
  playing: unknown = true;
  cause: unknown = null;
  exit: unknown = null;
  asked: number[] = [];
  watch(on: boolean) { this.watching = on; if (on) DeviceEventEmitter.emit('phoneSoundChanged', { on: this.playing }); }
  async isSounding() { return this.playing; }
  async soundAfter() { return this.playing; }
  async pauseCause(ago: number) { this.asked.push(ago); return this.cause; }
  async lastExit() { return this.exit; }
}

it('no module: nothing is known and nothing throws', async () => {
  Signals.watch(true);
  const seen: boolean[] = [];
  Signals.onSound((v) => seen.push(v))();
  expect([await Signals.sounding(), await Signals.soundAfter(), await Signals.pauseCause(1500), await Signals.lastExit(), seen]).toEqual([null, null, null, null, []]);
});

it('a phone that answers is believed; the time of the pause goes with the question', async () => {
  const m = NM.KokonadaSignals = new FakeSignals();
  const seen: boolean[] = [];
  const off = Signals.onSound((v) => seen.push(v));
  Signals.watch(true);
  DeviceEventEmitter.emit('phoneSoundChanged', { on: false });
  off();
  DeviceEventEmitter.emit('phoneSoundChanged', { on: true });
  expect([seen, m.watching, await Signals.sounding(), await Signals.soundAfter()]).toEqual([[true, false], true, true, true]);
  for (const c of ['call', 'ear', 'app']) { m.cause = c; expect(await Signals.pauseCause(1500)).toBe(c); }
  expect(m.asked).toEqual([1500, 1500, 1500]);
  for (const e of ['system', 'user', 'crash']) { m.exit = e; expect(await Signals.lastExit()).toBe(e); }
  Signals.watch(false);
  expect(m.watching).toBe(false);
});

it('the count of players a debug build tells after a link ended: two whole numbers pass, anything else does not', () => {
  NM.KokonadaSignals = new FakeSignals();
  const seen: number[][] = [];
  const off = Signals.onPlayers((ms, n) => seen.push([ms, n]));
  const tell = (p: unknown) => DeviceEventEmitter.emit('phonePlayers', p);
  tell({ ms: 0, players: 2 }); tell({ ms: 100, players: 0 });
  tell({ ms: 200, players: 'com.other' }); tell({ ms: 'x', players: 1 }); tell({ ms: 300, players: -1 }); tell({ ms: 300 }); tell(null);
  off();
  tell({ ms: 400, players: 1 });
  expect(seen).toEqual([[0, 2], [100, 0]]);
});

it('an answer that is not one of the known ones, or a failure, is "not known"', async () => {
  const m = NM.KokonadaSignals = new FakeSignals();
  m.cause = 'neighbour'; m.exit = 7; m.playing = 'yes';
  const seen: unknown[] = [];
  const off = Signals.onSound((v) => seen.push(v));
  Signals.watch(true); off();
  expect([await Signals.sounding(), await Signals.soundAfter(), await Signals.pauseCause(0), await Signals.lastExit(), seen]).toEqual([null, null, null, null, []]);
  const boom = () => { throw new Error('x'); };
  NM.KokonadaSignals = { watch: boom, isSounding: boom, soundAfter: boom, pauseCause: boom, lastExit: boom };
  expect(() => Signals.watch(true)).not.toThrow();
  expect([await Signals.sounding(), await Signals.soundAfter(), await Signals.pauseCause(0), await Signals.lastExit()]).toEqual([null, null, null, null]);
});
