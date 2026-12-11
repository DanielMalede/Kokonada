import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  configure(clientId: string, redirectUri: string): void;
  isSpotifyInstalled(): Promise<boolean>;
  authorize(): Promise<string>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): Promise<boolean>;
  playUri(uri: string): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  // D-1 context playback: operate on Spotify's own context/queue so RN and Spotify
  // can never diverge (skips act on the SAME queue the auto-advance uses).
  skipNext(): Promise<void>;
  skipPrevious(): Promise<void>;
  skipToIndex(contextUri: string, index: number): Promise<void>;
  setShuffle(enabled: boolean): Promise<void>;
  setRepeat(mode: number): Promise<void>;
  getPlayerState(): Promise<{ isPaused: boolean; trackUri: string | null }>;
  // Resolve the current track's album art (from the App Remote imagesApi, client-side —
  // no Web API) to a local file:// cache path. Rejects when not connected / fetch fails.
  getTrackImage(imageUri: string): Promise<string>;
  // (CMP-033, Spotify Developer Policy IV.1) App Remote's UserApi capabilities. `canPlayOnDemand` is false
  // for a Spotify Free account; since February 2026 the Web API's /me no longer says which product a user has.
  getCapabilities(): Promise<{ canPlayOnDemand: boolean }>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export default TurboModuleRegistry.getEnforcing<Spec>('SpotifyRemote');
