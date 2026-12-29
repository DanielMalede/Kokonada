// MB-661: the two entries of the developer menu that switch how the next sets are played.
import { PLAYLIST_ENTRIES } from '../playlistProbe';
import { labSetAsPlaylist, setAsPlaylist } from '../flags';

afterEach(() => { labSetAsPlaylist(null); jest.restoreAllMocks(); });

it('"playlist on" and "playlist off" switch the next sets, and each says so in one line', () => {
  const said: string[] = [];
  jest.spyOn(console, 'log').mockImplementation((l: string) => { said.push(l); });
  const menu = new Map(PLAYLIST_ENTRIES);
  expect([[...menu.keys()], setAsPlaylist(), said]).toEqual([['Kokonada: playlist on', 'Kokonada: playlist off'], false, []]);
  menu.get('Kokonada: playlist on')!();
  expect(setAsPlaylist()).toBe(true);
  menu.get('Kokonada: playlist off')!();
  expect(setAsPlaylist()).toBe(false);
  expect(said).toEqual(['[koko-set] playlist=on (from the next set)', '[koko-set] playlist=off (from the next set)']);
});
