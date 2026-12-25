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
  getPlayerState(): Promise<{ isPaused: boolean; trackUri: string | null; positionMs: number; durationMs: number }>;
  // Spotify's shuffle and repeat now (repeat: 0 off, 1 one song, 2 all).
  getPlayOrder(): Promise<{ shuffle: boolean; repeat: number }>;
  // Spotify's own word on the account: whether a chosen song plays in full (Premium).
  getCapabilities(): Promise<{ canPlayOnDemand: boolean }>;
  // Moves the playback from another Spotify Connect device to this phone.
  switchToLocalDevice(): Promise<void>;
  // Resolve the current track's album art (from the App Remote imagesApi, client-side —
  // no Web API) to a local file:// cache path. Rejects when not connected / fetch fails.
  getTrackImage(imageUri: string): Promise<string>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export default TurboModuleRegistry.getEnforcing<Spec>('SpotifyRemote');
