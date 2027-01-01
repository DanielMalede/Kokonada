// N-12: what the phone itself knows about the music's silence: a call, headphones out, another app that started to play,
// whether any sound comes from this phone at all, and why the last run of the app ended with a set playing. The Kotlin
// module ("KokonadaSignals") needs no permission, listens only between watch(true) and watch(false), and keeps what it hears
// in memory. Nothing of it is sent to a server, and only the bare count of `onPlayers` is ever logged, in development. Without the module (jest, iOS, a build without it), or for an answer that is
// not one of the known ones, everything here is null: not known, so the screen says nothing.
import { call, listen, nativeModule } from './nativeModule';

export type PauseCause = 'call' | 'ear' | 'app';
export type ExitCause = 'system' | 'user' | 'crash';

type Native = {
  watch(on: boolean): void;
  isSounding(): Promise<unknown>;
  soundAfter(): Promise<unknown>;
  pauseCause(agoMs: number): Promise<unknown>;
  lastExit(): Promise<unknown>;
};
const NAME = 'KokonadaSignals';
const CAUSES: readonly unknown[] = ['call', 'ear', 'app'] satisfies readonly PauseCause[];
const EXITS: readonly unknown[] = ['system', 'user', 'crash'] satisfies readonly ExitCause[];

const module = () => nativeModule<Native>(NAME);
const ask = (run: (m: Native) => Promise<unknown>): Promise<unknown> => {
  const m = module();
  return m ? call<unknown>(() => run(m), null) : Promise.resolve(null);
};

/** A set is on (or over): the phone listens only in between. */
export function watch(on: boolean): void {
  try { module()?.watch(on); } catch { /* nothing is known then, as without the module */ }
}

/** Whether a media player is active on this phone now, whoever's it is; null: not known. */
export async function sounding(): Promise<boolean | null> {
  const v = await ask((m) => m.isSounding());
  return typeof v === 'boolean' ? v : null;
}

/** `sounding` 2 s from now, timed by the phone; null: not known, also when one of several players went or none was heard in this set. */
export async function soundAfter(): Promise<boolean | null> {
  const v = await ask((m) => m.soundAfter());
  return typeof v === 'boolean' ? v : null;
}

/** Tells the phone's sound at the start of the watch, then each change. Returns the unsubscribe. */
export function onSound(cb: (on: boolean) => void): () => void {
  const sub = listen<{ on: unknown }>(NAME, 'phoneSoundChanged', (p) => { if (typeof p?.on === 'boolean') cb(p.on); });
  return () => sub.remove();
}

/** How many media players were active `ms` after a link to Spotify ended, never whose. A debug build of the app tells it, for 3 s. */
export function onPlayers(cb: (ms: number, players: number) => void): () => void {
  const whole = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
  const sub = listen<{ ms: unknown; players: unknown }>(NAME, 'phonePlayers', (p) => { if (whole(p?.ms) && whole(p?.players)) cb(p.ms, p.players); });
  return () => sub.remove();
}

/** What stopped the music `agoMs` ago; null: nothing the phone can tell. */
export async function pauseCause(agoMs: number): Promise<PauseCause | null> {
  const v = await ask((m) => m.pauseCause(agoMs));
  return CAUSES.includes(v) ? (v as PauseCause) : null;
}

/** Why the last run ended while a set was playing; answered once in each run of the app. */
export async function lastExit(): Promise<ExitCause | null> {
  const v = await ask((m) => m.lastExit());
  return EXITS.includes(v) ? (v as ExitCause) : null;
}
