import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { sanitizePrompt, sanitizeActivity } from '../../experience/generate/promptSanitizer';
import { isRetiredActivity } from '../../experience/generate/activities';

// COLD LANE — committed user intent. The only lane that survives an app restart.
// What it persists and sends is taps ({x,y} circumplex) and the activity key. `textPrompt` is a
// local-only field: nothing sends it (`emotion_update` is taps and activity, MB-489) and nothing
// persists or loads it (MB-493); UI-739 deletes it with the text box.

export interface Tap {
  x: number;
  y: number;
}

export interface EmotionState {
  taps: Tap[];
  activity: string | null;
  textPrompt: string;
}

const MAX_TAPS = 3;

const initialState: EmotionState = { taps: [], activity: null, textPrompt: '' };

const emotionSlice = createSlice({
  name: 'emotion',
  initialState,
  reducers: {
    addTap(state, action: PayloadAction<Tap>) {
      state.taps.push(action.payload);
      if (state.taps.length > MAX_TAPS) state.taps = state.taps.slice(-MAX_TAPS);
    },
    // §5 quiet remove: pop the most-recent tap (undo). No-op on an empty buffer so it can
    // only ever SHRINK the ≤3-tap ring — never a setTaps that could exceed the contract cap.
    undoTap(state) {
      if (state.taps.length > 0) state.taps.pop();
    },
    // §5 forgiving clear: empty the taps ONLY. Deliberately NOT resetEmotion — the activity is
    // committed intent that a "clear the dots" gesture must preserve (resetEmotion wipes the
    // state and is reserved for logout / rehydrate).
    clearTaps(state) {
      state.taps = [];
    },
    setActivity(state, action: PayloadAction<string | null>) {
      // A retired chip (DEC-062) is never committed: it would persist and reach the wire.
      state.activity = isRetiredActivity(action.payload) ? null : action.payload;
    },
    setTextPrompt(state, action: PayloadAction<string>) {
      // Sanitize in the reducer so a 50k paste or a null byte can never bloat the state. The text is
      // never persisted (MB-493) and never sent (MB-489); nothing in the app offers a box to type it (MB-491).
      state.textPrompt = sanitizePrompt(action.payload);
    },
    // RA-4: a load REPLACES the state, it never merges into it: whatever the blob does not carry is the default, so
    // the previous user's taps and activity cannot ride through a corrupt, partial or non-object blob into the next
    // user's state (and, by the rewrite in ColdPersistence.rehydrate, into the next user's stored key).
    // MB-493: a load never brings typed words back, whatever the payload names.
    hydrate(_state, action: PayloadAction<Partial<EmotionState>>) {
      return { taps: action.payload.taps ?? [], activity: action.payload.activity ?? null, textPrompt: '' };
    },
    resetEmotion() {
      return { taps: [], activity: null, textPrompt: '' };
    },
  },
});

export const { addTap, undoTap, clearTaps, setActivity, setTextPrompt, hydrate, resetEmotion } = emotionSlice.actions;
export default emotionSlice.reducer;

// ── Persist transform: a HARD allowlist ──────────────────────────────────────
// Serialization and (critically) deserialization both project onto exactly these
// keys, coercing types. A tampered or stale persisted blob cannot inject a
// biometric field, a privilege flag, or a prototype-pollution payload, and cannot
// grow the tap buffer past the contract cap.

// MB-493 (owner ruling 2026-12-22, round 4): typed words are never persisted. An older build wrote `textPrompt`; it is
// dropped on load (it is not an allowlisted key) and ColdPersistence.rehydrate rewrites the stored blob without it.
const PERSIST_KEYS = ['taps', 'activity'] as const;

function sanitizeTaps(value: unknown): Tap[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t): t is Tap => !!t && typeof t === 'object'
      && typeof (t as any).x === 'number' && Number.isFinite((t as any).x)
      && typeof (t as any).y === 'number' && Number.isFinite((t as any).y))
    .slice(-MAX_TAPS)
    .map((t) => ({ x: t.x, y: t.y }));
}

export function serializeForPersist(state: EmotionState): string {
  return JSON.stringify({
    taps: state.taps,
    activity: state.activity,
  });
}

export function deserializeForPersist(raw: string): Partial<EmotionState> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  // Reject non-plain-object roots (arrays, null, primitives) — nothing to trust.
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};

  const src = parsed as Record<string, unknown>;
  const out: Partial<EmotionState> = {};
  for (const key of PERSIST_KEYS) {
    // Only own enumerable allowlisted keys — never __proto__ or inherited props.
    if (!Object.prototype.hasOwnProperty.call(src, key)) continue;
    if (key === 'taps') out.taps = sanitizeTaps(src.taps);
    else if (key === 'activity') out.activity = sanitizeActivity(src.activity);
  }
  return out;
}
