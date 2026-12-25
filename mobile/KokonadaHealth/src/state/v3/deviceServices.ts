// What the device screens need from the phone: the Spotify link, Health Connect, the heart-rate strap, the
// notification permission and the on-phone settings. A port, so the store runs against a stateful fake in tests
// and against the native facades (src/native) and the existing health lane in production (src/app/deviceServices).
//
// `systemDialogs`: 'native' means the Android system asks (Health Connect, the strap chooser, the notification
// permission) and the store only reads the answer; 'illustrated' means the build has no native layer yet (the JS
// fallback of src/native), so the app draws the prototype's illustration sheets (SH.os, SH.blepick, SH.ntfsys)
// and passes the person's choice as the `decision`.
// Health Connect reads heart rate and resting heart rate only, 30 days back (DEC-212). Garmin Connect is display
// only (DEC-211): nothing here reads it.

/** The door at the end of a list of Spotify's items (UI-1036): Spotify itself. open() takes it as an address: Spotify installed (or not known) gets a
 *  link to open, Spotify missing gets its Play listing. */
export const SPOTIFY_HOME = 'https://open.spotify.com';

export type SystemDialogs = 'native' | 'illustrated';
export type Decision = 'allow' | 'deny';

export type SpotifyStatus = 'connected' | 'not_connected' | 'expired' | 'revoked';
export type SpotifyConnectResult = 'connected' | 'denied' | 'no_answer' | 'not_listed' | 'no_premium' | 'offline' | 'error';
/** `superseded` (MB-811): the request is complete and nothing was disconnected: a link made after the press stands. */
export type SpotifyDisconnectResult = 'done' | 'queued' | 'failed' | 'superseded';

/** C2: `unknown` is a status that could not be read (asked again), never taken for `unsupported`. */
export type HcAvailability = 'unsupported' | 'notInstalled' | 'needsUpdate' | 'available' | 'unknown';
/**
 * Granted against the requested set; `none` covers denied, dismissed and throttled alike. C3: `error` only from a
 * request that failed itself (Android showed nothing): never a refusal.
 */
export type HcGrant = 'all' | 'partial' | 'none' | 'error';

export type StrapResult = { name: string } | 'cancelled' | 'unsupported';

export type ReminderTime = 'morning' | 'midday' | 'evening';
export type Prefs = {
  /** Offers while the screen is off (a foreground service with the strap; DEC-210). */
  bgOffers: boolean;
  /** Turn off shuffle and repeat in Spotify during a set (prototype `guard`). */
  keepOrder: boolean;
  reminder: boolean;
  reminderTime: ReminderTime;
  /** "A request waiting for a connection is complete". */
  notifyRequestDone: boolean;
  /** "Your set is ready". */
  notifySetReady: boolean;
  /** The living background (prototype `field`, line 585): off, the ink's field and breath stand still, as under reduced motion. */
  liveField: boolean;
};

export const defaultPrefs = (): Prefs => ({
  bgOffers: false, keepOrder: true, reminder: false, reminderTime: 'evening', notifyRequestDone: false, notifySetReady: false, liveField: true,
});

export interface DeviceServices {
  readonly systemDialogs: SystemDialogs;
  spotify: {
    status(): Promise<{ status: SpotifyStatus; recentlyDisconnected: boolean }>;
    /** Opens Spotify's approval and waits for the way back (at most 5 min: 'no_answer'; its sheet says there is no answer after 30 s and goes on waiting). */
    connect(): Promise<SpotifyConnectResult>;
    /** The person left the wait: a late answer is dropped. */
    cancel(): void;
    /** BE-865, BE-888: `agoMs` is how long ago an owed request was pressed; the server keeps a link another phone made after it. */
    disconnect(agoMs?: number): Promise<SpotifyDisconnectResult>;
    /** Opens Spotify: a track, album or playlist when `uri` is one, Spotify itself for SPOTIFY_HOME, else the app's store page (only when it is missing). */
    open(uri?: string): Promise<void>;
    /** B1: whether the Spotify app is on the phone; null when that cannot be told. */
    installed(): Promise<boolean | null>;
  };
  healthConnect: {
    availability(): Promise<HcAvailability>;
    granted(): Promise<HcGrant>;
    request(decision?: Decision): Promise<HcGrant>;
    openSettings(): Promise<boolean>;
    /** Stops reading and asks Health Connect to close the permissions. */
    disconnect(): Promise<boolean>;
  };
  strap: {
    current(): Promise<{ name: string } | null>;
    /** Android 8 to 11: a strap search needs the location permission. */
    needsLocation(): Promise<boolean>;
    requestLocation(): Promise<boolean>;
    associate(decision?: 'pick' | 'cancel'): Promise<StrapResult>;
    /** False when Android kept the pairing: the strap is still this phone's. */
    forget(): Promise<boolean>;
    /** Paired, but Android's "nearby devices" permission is off, so no reading can come. Absent: not known. */
    blocked?(): Promise<boolean>;
  };
  notifications: {
    state(): Promise<{ enabled: boolean; channelBlocked: boolean }>;
    request(decision?: Decision): Promise<boolean>;
    openSettings(): Promise<void>;
  };
  prefs: {
    load(): Promise<Prefs>;
    save(p: Prefs): Promise<void>;
  };
  /** Forgets what this layer keeps on the phone for the account (the settings, the Spotify disconnect time): a
   *  sign-out, a remote end or a deletion (SEC-378-5). */
  clearLocal(): Promise<void>;
}
