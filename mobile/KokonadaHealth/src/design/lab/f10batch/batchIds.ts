// The F10 batch scenes' ids (G8 for B2, UI-451, and B3, UI-516): `<group>.abyss.<face>.<item>.<script>`, in the groups
// f10b2 (PR-F10-B2, #333: m01 to m11 the media group, o01 to o07 the legal and Options components) and f10b3 (PR-F10-B3,
// #342: k01 to k15). A component whose states do not fit one still frame at font 2.0 takes more than one item (the
// stage does not scroll): m04b, o04b and k01b are the states that fell below the fold at 2.0 (D352-9, UI-661), and k11b
// opens the Dialog not busy, then busy (D352-3). Shared by
// the scene groups (sceneGroups/f10b2.ts, f10b3.ts), the stage, which reads the group, face, item and script from the
// launch's id, and the capture plans. B1's ids (f10/f10Ids.ts) are untouched: they stay `f10.abyss.…`.

import type { Face } from '../../v2/tokens/tokens.generated';
import { F10_SCRIPTS, type F10Script } from '../f10/f10Ids';
import { FIELD_DIRECTION, FIELD_FACES } from '../fieldScenes';

export const F10B2_ITEMS = [
  { id: 'm01', component: 'CoverArt' },
  { id: 'm02', component: 'AttributionSlot' },
  { id: 'm03', component: 'LinkBack' },
  { id: 'm04', component: 'TrackMeta' },
  { id: 'm04b', component: 'TrackMeta' },
  { id: 'm05', component: 'TrackMeta' },
  { id: 'm06', component: 'TrackRow' },
  { id: 'm07', component: 'Transport' },
  { id: 'm08', component: 'ProgressTrack' },
  { id: 'm09', component: 'SourceTag' },
  { id: 'm10', component: 'NowPlayingStrip' },
  { id: 'm11', component: 'NowPlayingStrip' },
  { id: 'o01', component: 'MedicalDisclaimer' },
  { id: 'o02', component: 'MedicalDisclaimer' },
  { id: 'o03', component: 'NumberText' },
  { id: 'o04', component: 'EmptyState' },
  { id: 'o04b', component: 'EmptyState' },
  { id: 'o05', component: 'Toggle' },
  { id: 'o06', component: 'RadioGroup' },
  { id: 'o07', component: 'ListRow' },
] as const;

export const F10B3_ITEMS = [
  { id: 'k01', component: 'ConsentChoicePair' },
  { id: 'k01b', component: 'ConsentChoicePair' },
  { id: 'k02', component: 'ConsentChoicePair' },
  { id: 'k03', component: 'ConsentChoicePair' },
  { id: 'k04', component: 'ConsentDocument' },
  { id: 'k05', component: 'ConsentDocument' },
  { id: 'k06', component: 'Dialog' },
  { id: 'k07', component: 'Dialog' },
  { id: 'k08', component: 'Dialog' },
  { id: 'k09', component: 'Dialog' },
  { id: 'k10', component: 'Dialog' },
  { id: 'k11', component: 'Dialog' },
  { id: 'k11b', component: 'Dialog' },
  { id: 'k12', component: 'MarkChip' },
  { id: 'k13', component: 'Skeleton' },
  { id: 'k14', component: 'MomentMark' },
  { id: 'k15', component: 'StatusMark' },
] as const;

export type F10B2Item = (typeof F10B2_ITEMS)[number]['id'];
export type F10B3Item = (typeof F10B3_ITEMS)[number]['id'];

export const BATCH_GROUPS = { f10b2: F10B2_ITEMS, f10b3: F10B3_ITEMS } as const;
export type BatchGroup = keyof typeof BATCH_GROUPS;
export type BatchItem = F10B2Item | F10B3Item;

/** The scripts each is drawn in, as B1's. */
export const BATCH_SCRIPTS = F10_SCRIPTS;
export type BatchScript = F10Script;

export const batchSceneId = (group: BatchGroup, face: Face, item: string, script: BatchScript) =>
  `${group}.${FIELD_DIRECTION}.${face}.${item}.${script}`;

export type BatchScene = { group: BatchGroup; face: Face; item: BatchItem; script: BatchScript };

/** The group, face, item and script a batch scene's id names: any other id is a programming error. */
export function batchScene(id: string): BatchScene {
  for (const group of Object.keys(BATCH_GROUPS) as BatchGroup[]) {
    for (const face of FIELD_FACES) {
      for (const { id: item } of BATCH_GROUPS[group]) {
        for (const script of BATCH_SCRIPTS) if (batchSceneId(group, face, item, script) === id) return { group, face, item, script };
      }
    }
  }
  throw new Error(`"${id}" is not a lab F10 batch scene`);
}

/** The component an item draws. */
export function batchComponent(group: BatchGroup, item: string): string {
  return (BATCH_GROUPS[group] as ReadonlyArray<{ id: string; component: string }>).find((i) => i.id === item)?.component ?? item;
}
