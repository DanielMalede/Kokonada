/* global jest */
// Global mocks for native modules so headless jest runs (App smoke test, screens)
// never touch real BLE / Health Connect / Keychain / Google native code. Per-file
// jest.mock() calls still override these with test-specific behavior.

jest.mock('react-native-ble-plx', () => ({
  BleManager: jest.fn().mockImplementation(() => ({
    startDeviceScan: jest.fn(),
    stopDeviceScan: jest.fn(),
    destroy: jest.fn(),
    connectToDevice: jest.fn(),
  })),
  BleErrorCode: {},
}));

jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn().mockResolvedValue(true),
  readRecords: jest.fn().mockResolvedValue({ records: [] }),
  requestPermission: jest.fn().mockResolvedValue([]),
  getSdkStatus: jest.fn().mockResolvedValue(3),
  getGrantedPermissions: jest.fn().mockResolvedValue([]),
}));

jest.mock('react-native-keychain', () => ({
  setGenericPassword: jest.fn().mockResolvedValue(true),
  getGenericPassword: jest.fn().mockResolvedValue(false),
  resetGenericPassword: jest.fn().mockResolvedValue(true),
}));

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    signIn: jest.fn(),
    signOut: jest.fn().mockResolvedValue(undefined),
  },
}));

// ── Native visual libraries (Skia / Reanimated / gesture-handler) ────────────
// The A8 wheel/aura are verified on-device; headless renders (App smoke test) use
// lightweight stubs. The math they call (wheelGeometry/auraUniforms/laneCommit) is
// unit-tested directly, so these stubs never hide behavior.
jest.mock('react-native-reanimated', () => ({
  runOnJS: (fn) => fn,
  useSharedValue: (v) => ({ value: v }),
  useAnimatedStyle: (fn) => fn(),
  useDerivedValue: (fn) => ({ value: fn() }),
  withTiming: (v) => v,
  withSpring: (v) => v,
  // Animated.View (the default export's View) renders as a plain View headless; its animated style is
  // computed once by useAnimatedStyle above, from the shared values it reads.
  View: require('react-native').View,
  // A frame callback that never fires: a headless render draws no frames. It returns one stable
  // handle per call site, as Reanimated does, so setActive() works. The field-clock laws it drives are
  // tested on a stateful fake that runs frames (src/design/v2/clock/__tests__/fieldClock.test.tsx).
  useFrameCallback: (_callback, autostart = true) => {
    const ref = require('react').useRef(null);
    if (ref.current === null) {
      const handle = { isActive: autostart, callbackId: -1, setActive: (active) => { handle.isActive = active; } };
      ref.current = handle;
    }
    return ref.current;
  },
}));

const StubView = ({ children }) => children ?? null;
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: StubView, Group: StubView, Circle: StubView, Blur: StubView, Path: StubView,
  RadialGradient: StubView, LinearGradient: StubView, Fill: StubView, Rect: StubView, RoundedRect: StubView,
  // fieldImage.tsx reads these enums at module load (FIELD_SAMPLING); a page with a field reaches it (test build).
  FilterMode: { Nearest: 0, Linear: 1 }, MipmapMode: { None: 0, Nearest: 1, Linear: 2 },
  vec: (x, y) => ({ x, y }),
  useClock: () => ({ value: 0 }),
  Skia: { Path: { Make: () => ({ moveTo() {}, lineTo() {}, addCircle() {}, close() {} }) } },
}));

jest.mock('react-native-gesture-handler', () => {
  const chain = () => new Proxy(() => chain(), { get: () => chain() });
  return {
    Gesture: { Tap: chain, Pan: chain },
    GestureDetector: ({ children }) => children,
    GestureHandlerRootView: ({ children }) => children,
  };
});

// MMKV (encrypted store) + Spotify App Remote are native; the playback bootstrap
// imports their adapters, so stub them for headless renders. The logic that drives
// them (secureStore, SpotifyPlayerController, orchestrator) is unit-tested directly.
jest.mock('react-native-mmkv', () => ({
  MMKV: class {
    _m = new Map();
    getString(k) { return this._m.get(k); }
    set(k, v) { this._m.set(k, v); }
    delete(k) { this._m.delete(k); }
    getAllKeys() { return [...this._m.keys()]; }
    clearAll() { this._m.clear(); }
  },
}));
jest.mock('@kokonada/spotify-remote', () => ({
  SpotifyRemote: {
    configure: jest.fn(),
    isSpotifyInstalled: jest.fn().mockResolvedValue(false),
    authorize: jest.fn().mockResolvedValue('token'),
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn().mockResolvedValue(undefined),
    isConnected: jest.fn().mockResolvedValue(false),
    playUri: jest.fn().mockResolvedValue(undefined),
    pause: jest.fn().mockResolvedValue(undefined),
    resume: jest.fn().mockResolvedValue(undefined),
    skipNext: jest.fn().mockResolvedValue(undefined),
    skipPrevious: jest.fn().mockResolvedValue(undefined),
    skipToIndex: jest.fn().mockResolvedValue(undefined),
    setShuffle: jest.fn().mockResolvedValue(undefined),
    setRepeat: jest.fn().mockResolvedValue(undefined),
    getPlayerState: jest.fn().mockResolvedValue({ isPaused: true, trackUri: null }),
    onRemoteDisconnected: jest.fn(() => () => {}),
    onPlayerStateChanged: jest.fn(() => () => {}),
  },
}));

// Haptics are fired through src/design/haptics.ts, which requires this package LAZILY inside a
// catch-everything. That shape means a module which cannot load turns every haptic in the app
// into a silent no-op and no test notices. Headless, the real package resolves through its
// `react-native` export condition to untranspiled TS, and then reaches TurboModuleRegistry —
// neither works here, so before this stub existed `fireHaptic` threw and was swallowed in EVERY
// test, at all 10 call sites. Stubbing the module (rather than mocking src/design/haptics) keeps
// fireHaptic's real code path under test and makes the call observable.
jest.mock('react-native-haptic-feedback', () => ({ trigger: jest.fn() }));

jest.mock('react-native-bootsplash', () => ({
  hide: jest.fn().mockResolvedValue(undefined),
  // v7: isVisible() is synchronous (react-native-bootsplash 7), not a promise.
  isVisible: jest.fn(() => false),
}));

// Sign in with Apple is a native module (iOS ASAuthorization). Stub it so headless renders
// of SignInScreen never touch native code; the official AppleButton becomes a host element
// that forwards its props (onPress/testID/accessibilityLabel) so tests can drive it.
jest.mock('@invertase/react-native-apple-authentication', () => {
  const React = require('react');
  const appleAuth = {
    isSupported: true,
    performRequest: jest.fn(),
    Operation: { LOGIN: 1, REFRESH: 2, LOGOUT: 3, IMPLICIT: 0 },
    Scope: { EMAIL: 0, FULL_NAME: 1 },
    // ASAuthorizationError codes (string values, mirrors the real AppleError enum).
    Error: { UNKNOWN: '1000', CANCELED: '1001', INVALID_RESPONSE: '1002', NOT_HANDLED: '1003', FAILED: '1004' },
  };
  const AppleButton = (props) => React.createElement('AppleButton', props, props.children ?? null);
  AppleButton.Type = { SIGN_IN: 'SignIn', CONTINUE: 'Continue', SIGN_UP: 'SignUp', DEFAULT: 'SignIn' };
  AppleButton.Style = { WHITE: 'White', WHITE_OUTLINE: 'WhiteOutline', BLACK: 'Black', DEFAULT: 'White' };
  return { appleAuth, AppleButton };
});
