// The system lane's screens (prototype SCN.crash / update / down = [195, 300, 84, 1], :900) and the remote end and the terms
// refusal (:941) stand on their own placements and are entry screens (ENTRY_SCR :901, :941): neutral, without quiet bands.
import { isEntryScreen, isLegalScreen, isNeutralScreen, placementFor } from '../../../design/pg/surface/screens';
import { surfaceScreenOf } from '../surface';

describe('the system screens on the surface', () => {
  // MG-157: crash, update and down are entry screens (ENTRY_SCR :901), so they draw no quiet bands; so are the remote end and
  // the terms refusal (:941, SCN [195, 300, 84, 1], ENTRY_SCR). None of them borrows the lock's or the deletion's surface.
  it.each([['down', 'down'], ['update', 'update'], ['crash', 'crash'], ['remote', 'remote'], ['termsno', 'termsNo']] as const)('%s: its own [195, 300, 84, 1], an entry screen, neutral', (s, id) => {
    expect(surfaceScreenOf(s)).toBe(id);
    expect(placementFor(surfaceScreenOf(s), 390, 844)).toEqual({ cx: 195, cy: 300, r: 84, opacity: 1 });
    expect(isEntryScreen(surfaceScreenOf(s))).toBe(true);
    expect(isNeutralScreen(surfaceScreenOf(s))).toBe(true);
  });
});

// Their own placements (prototype SCN :388, :900): notif is a legal surface at [195, 440, 0, .7] (LEGAL :382), not the
// documents' .6; the Health Connect entry is an entry screen at [195, 170, 84, 1] (ENTRY_SCR :901), not the age check's y 250.
describe('the screens with their own placement', () => {
  it('notif: [195, 440, 0, .7], a legal surface', () => {
    expect(placementFor(surfaceScreenOf('notif'), 390, 844)).toEqual({ cx: 195, cy: 440, r: 0, opacity: 0.7 });
    expect(isLegalScreen(surfaceScreenOf('notif'))).toBe(true);
  });
  it('hcentry: [195, 170, 84, 1], an entry screen', () => {
    expect(placementFor(surfaceScreenOf('hcentry'), 390, 844)).toEqual({ cx: 195, cy: 170, r: 84, opacity: 1 });
    expect(isEntryScreen(surfaceScreenOf('hcentry'))).toBe(true);
    expect(isNeutralScreen(surfaceScreenOf('hcentry'))).toBe(true);
  });
});
