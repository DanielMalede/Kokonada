// The short code on the crash screen ("K-7F3A", prototype:887) and in the report mail. It is a hash of the error's kind and of
// its stack frames (function names and bundle positions), 16 bits of it: enough to tell two faults apart when a person writes
// to us, never enough to carry anything. The message is never read (it can hold an email address, a title or a number), no
// value is read, and nothing is logged. Pure: it imports nothing, so the crash screen needs no part of the app to draw it.

/* eslint-disable no-bitwise -- a hash is bit arithmetic */
const FRAME = /^\s*at\s.+$/;
const MAX_FRAMES = 20;
const FALLBACK = 'unknown';

/** 32-bit FNV-1a of a string, as an unsigned integer. */
function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The kind of the error ("TypeError"), only when it is a plain identifier: a made-up name is not trusted into the hash. */
function kindOf(error: unknown): string {
  try {
    const name = (error as { name?: unknown } | null | undefined)?.name;
    return typeof name === 'string' && /^[A-Za-z]{1,40}$/.test(name) ? name : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

/** The frame lines of the stack ("at fn (address at bundle:1:2)"), never its first line, which is the message. */
function framesOf(error: unknown): string[] {
  try {
    const stack = (error as { stack?: unknown } | null | undefined)?.stack;
    if (typeof stack !== 'string') return [];
    return stack.split('\n').filter((line) => FRAME.test(line)).slice(0, MAX_FRAMES).map((line) => line.trim());
  } catch {
    return [];
  }
}

export function crashCode(error: unknown): string {
  const digest = fnv1a(`${kindOf(error)}\n${framesOf(error).join('\n')}`) & 0xffff;
  return `K-${digest.toString(16).toUpperCase().padStart(4, '0')}`;
}
