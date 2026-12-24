// The next set's draft as the server keeps it (NextPlan, H-01/H-02; OPEN-24: server side). The phone renders it
// and sends whole-document edits with If-Match; it never keeps a plan of its own (A-05). Pure helpers: every edit
// returns a new document. Prototype: A.setlen, A.dir, A.glike, A.gno, A.gset, A.gsetclr, A.nolearn (L1298-L1306).
import type { NextPlan, PlanDir, PlanSnapshot, PutNextPlanBody, SetLenMin, StyleKey, Variety } from '../../net/wire';

export const MAX_STYLES = 3;

export function applyConsumed(
  p: NextPlan,
  ack: { planVersion: number; consumed: { styles: boolean; noLearn: boolean } },
): NextPlan {
  return {
    ...p,
    planVersion: ack.planVersion,
    oneShot: {
      styles: ack.consumed.styles ? null : p.oneShot.styles,
      noLearn: ack.consumed.noLearn ? false : p.oneShot.noLearn,
    },
  };
}

export const withSetLen = (p: NextPlan, setLenMin: SetLenMin): NextPlan => ({ ...p, persistent: { ...p.persistent, setLenMin } });
/** "כמה גיוון": the one field of the draft that is the listener's closed choice of how far the set may stray (A-09). */
export const withVariety = (p: NextPlan, variety: Variety): NextPlan => ({ ...p, persistent: { ...p.persistent, variety } });
export const withDir = (p: NextPlan, dir: PlanDir): NextPlan => ({ ...p, persistent: { ...p.persistent, dir } });
export const toggleNoLearn = (p: NextPlan): NextPlan => ({ ...p, oneShot: { ...p.oneShot, noLearn: !p.oneShot.noLearn } });

function toggleIn(list: readonly StyleKey[], k: StyleKey): StyleKey[] {
  if (list.includes(k)) return list.filter((x) => x !== k);
  return list.length < MAX_STYLES ? list.concat(k) : list.slice();
}

export function toggleOneShotStyle(p: NextPlan, k: StyleKey): NextPlan {
  if (p.persistent.excludeStyles.includes(k)) return p;
  const next = toggleIn(p.oneShot.styles ?? [], k);
  return { ...p, oneShot: { ...p.oneShot, styles: next.length ? next : null } };
}

export function toggleLike(p: NextPlan, k: StyleKey): NextPlan {
  const styles = toggleIn(p.persistent.styles, k);
  const excludeStyles = styles.includes(k) ? p.persistent.excludeStyles.filter((x) => x !== k) : p.persistent.excludeStyles;
  return { ...p, persistent: { ...p.persistent, styles, excludeStyles } };
}

export function toggleNo(p: NextPlan, k: StyleKey): NextPlan {
  const excludeStyles = toggleIn(p.persistent.excludeStyles, k);
  if (!excludeStyles.includes(k)) return { ...p, persistent: { ...p.persistent, excludeStyles } };
  const styles = p.persistent.styles.filter((x) => x !== k);
  const one = (p.oneShot.styles ?? []).filter((x) => x !== k);
  return { ...p, persistent: { ...p.persistent, styles, excludeStyles }, oneShot: { ...p.oneShot, styles: one.length ? one : null } };
}

/** The styles in the order the wire lists them (src/net/wire.ts StyleKey). */
export const STYLE_KEYS: readonly StyleKey[] = [
  'pop', 'rock', 'indie', 'elec', 'hiphop', 'rnb', 'jazz', 'class', 'amb', 'folk', 'isr', 'mizr', 'latin', 'metal', 'world',
];
export type StyleRow = { key: StyleKey; liked: boolean; excluded: boolean; likeDisabled: boolean; excludeDisabled: boolean };
/** The styles sheet's rows (prototype L1277-L1283): each list holds three, and a style in one is closed in the other. */
export function stylesView(p: NextPlan | null): StyleRow[] {
  const like = p?.persistent.styles ?? [];
  const no = p?.persistent.excludeStyles ?? [];
  return STYLE_KEYS.map((key) => {
    const liked = like.includes(key);
    const excluded = no.includes(key);
    return {
      key, liked, excluded,
      likeDisabled: !p || excluded || (!liked && like.length >= MAX_STYLES),
      excludeDisabled: !p || liked || (!excluded && no.length >= MAX_STYLES),
    };
  });
}

export function toPutBody(p: NextPlan): PutNextPlanBody {
  return { persistent: p.persistent, oneShot: p.oneShot };
}

export type EndAgainChoice =
  | { kind: 'same'; minutes: SetLenMin }
  | { kind: 'dir'; minutes: SetLenMin; dir: PlanDir }
  | { kind: 'next'; minutes: SetLenMin };

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** The end-of-set button "עוד N דק׳ …" (prototype ENDC L1268): the next plan against the frozen one. */
export function endAgainChoice(next: NextPlan, frozen: PlanSnapshot): EndAgainChoice {
  const minutes = next.persistent.setLenMin;
  if (next.persistent.dir !== frozen.dir) return { kind: 'dir', minutes, dir: next.persistent.dir };
  // A draft or a plan from before the field has none: that reads middle on both sides (A-09).
  const same =
    next.persistent.setLenMin === frozen.setLenMin &&
    (next.persistent.variety ?? 'middle') === (frozen.variety ?? 'middle') &&
    next.oneShot.styles === null &&
    sameList(next.persistent.styles, frozen.styles) &&
    next.oneShot.noLearn === frozen.noLearn;
  return same ? { kind: 'same', minutes } : { kind: 'next', minutes };
}
