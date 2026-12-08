// The deep-link source (B1 P1 charter §5 "no automatic linking"): the shell reads the initial URL and
// each later one itself and hands them to the machine as LINK (never a route). The activity clears a
// launch-from-history intent natively (MainActivity.kt), so Recents never replays an old link.

import { Linking } from 'react-native';
import { acceptLink } from './linkHold.ts';

export function subscribeLinks(onLink: (url: string) => void): () => void {
  let live = true;
  void Linking.getInitialURL().then((url) => { if (live && url && acceptLink(url)) onLink(url); }).catch(() => {});
  const sub = Linking.addEventListener('url', ({ url }) => { if (acceptLink(url)) onLink(url); });
  return () => { live = false; sub.remove(); };
}
