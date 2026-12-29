// What SpotifyRemoteModule.kt does with a link nobody waits for any more (MB-897). Its source is read: the module has no JVM test of
// its own, and Spotify's library does not run in one.
import * as fs from 'fs';
import * as path from 'path';

const KT = path.join(__dirname, '../../../modules/spotify-remote/android/src/main/java/com/kokonada/spotifyremote/SpotifyRemoteModule.kt');
const src = fs.readFileSync(KT, 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
/** From `head` to the closing brace at its own depth. */
const body = (head: string) => {
  const at = src.indexOf(head);
  expect(at).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = src.indexOf('{', at); i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    if (src[i] === '}') { depth -= 1; if (depth === 0) return src.slice(at, i + 1).replace(/\s+/g, ' '); }
  }
  throw new Error(`no end of ${head}`);
};

it('a link that opens after the caller was told it did not is closed, and never becomes the app\'s link', () => {
  const opened = body('override fun onConnected');
  const late = /if \(!settled\.compareAndSet\(false, true\)\) \{ SpotifyAppRemote\.disconnect\(remote\) return \}/.exec(opened);
  expect(late).not.toBeNull();
  expect(late!.index).toBeLessThan(opened.indexOf('appRemote = remote'));
  expect(late!.index).toBeLessThan(opened.indexOf('subscribeToPlayerState'));
  expect(opened.indexOf('promise.resolve(null)')).toBeGreaterThan(opened.indexOf('appRemote = remote'));
});

it('no further try once the caller was told', () => {
  const tryOne = body('private fun attemptConnect');
  const over = tryOne.indexOf('if (settled.get()) return');
  expect(over).toBeGreaterThan(-1);
  expect(over).toBeLessThan(tryOne.indexOf('SpotifyAppRemote.connect('));
});

it('the app has no link any more before Spotify is told to close it, wherever that is', () => {
  const off = body('override fun disconnect');
  expect(off.indexOf('appRemote = null')).toBeGreaterThan(-1);
  expect(off.indexOf('appRemote = null')).toBeLessThan(off.indexOf('SpotifyAppRemote.disconnect('));
  const lost = body('.setErrorCallback');
  expect(lost.indexOf('appRemote = null')).toBeLessThan(lost.indexOf('SpotifyAppRemote.disconnect('));
});
