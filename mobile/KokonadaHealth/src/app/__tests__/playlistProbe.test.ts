// MB-661, MB-857: the entries of the developer menu that switch how the next sets are played, and that lose Spotify's link.
const mockDisconnect = jest.fn(async () => undefined);
jest.mock('../../../modules/spotify-remote/src', () => ({ SpotifyRemote: { disconnect: () => mockDisconnect() } }));
import { DeviceEventEmitter } from 'react-native';
import { PROBE_ENTRIES } from '../playlistProbe';
import { labSetAsPlaylist, setAsPlaylist } from '../flags';

afterEach(() => { labSetAsPlaylist(null); jest.restoreAllMocks(); });

const menu = new Map(PROBE_ENTRIES);

it('"playlist on" and "playlist off" switch the next sets, and each says so in one line', () => {
  const said: string[] = [];
  jest.spyOn(console, 'log').mockImplementation((l: string) => { said.push(l); });
  expect([[...menu.keys()], setAsPlaylist()]).toEqual([['Kokonada: playlist on', 'Kokonada: playlist off', 'Kokonada: lose the Spotify link'], false]);
  menu.get('Kokonada: playlist on')!();
  expect(setAsPlaylist()).toBe(true);
  menu.get('Kokonada: playlist off')!();
  expect(setAsPlaylist()).toBe(false);
  expect(said).toEqual(['[koko-set] playlist=on (from the next set)', '[koko-set] playlist=off (from the next set)']);
});

it('"lose the Spotify link" ends the link, and then tells it as the module does', async () => {
  const told: string[] = [];
  const sub = DeviceEventEmitter.addListener('remoteDisconnected', () => { told.push(`after ${mockDisconnect.mock.calls.length}`); });
  menu.get('Kokonada: lose the Spotify link')!();
  expect(told).toEqual([]);
  await new Promise((r) => setTimeout(r, 0));
  expect(told).toEqual(['after 1']);
  sub.remove();
});
