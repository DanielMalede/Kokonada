package com.kokonada.spotifyremote

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.ServiceConnection
import android.graphics.Bitmap
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.spotify.android.appremote.api.ConnectionParams
import com.spotify.android.appremote.api.Connector
import com.spotify.android.appremote.api.SpotifyAppRemote
import com.spotify.android.appremote.api.error.CouldNotFindSpotifyApp
import com.spotify.android.appremote.api.error.NotLoggedInException
import com.spotify.android.appremote.api.error.SpotifyConnectionTerminatedException
import com.spotify.android.appremote.api.error.UserNotAuthorizedException
import com.spotify.protocol.types.Image
import com.spotify.protocol.types.ImageUri
import com.spotify.sdk.android.auth.AuthorizationClient
import com.spotify.sdk.android.auth.AuthorizationRequest
import com.spotify.sdk.android.auth.AuthorizationResponse
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

// Extends the codegen-generated abstract spec NativeSpotifyRemoteSpec (produced from
// src/NativeSpotifyRemote.ts). If the generated method signatures differ (they are
// deterministic from the JS spec), align the overrides to the generated class.
@ReactModule(name = SpotifyRemoteModule.NAME)
class SpotifyRemoteModule(private val reactContext: ReactApplicationContext) :
  NativeSpotifyRemoteSpec(reactContext), ActivityEventListener {

  companion object {
    const val NAME = "SpotifyRemote"
    // Unique request code for the Auth-SDK login Activity (openLoginActivity → onActivityResult).
    private const val AUTH_REQUEST_CODE = 0x63A7
    // The App Remote binds to a possibly-cold Spotify service; the first handshake often
    // misses the SDK's internal deadline ("Result was not delivered on time"). Retry a few
    // times with linear backoff to let the service wake, before surfacing the failure.
    private const val MAX_CONNECT_RETRIES = 3
    private const val CONNECT_BACKOFF_BASE_MS = 700L
    // Absolute safety net: SpotifyAppRemote.connect() can hang WITHOUT ever invoking the
    // listener (asleep service / lost bindService) — the JS promise would then never settle
    // and the player controller wedges in 'connecting' forever. Force-reject past this bound.
    private const val CONNECT_WATCHDOG_MS = 20_000L
    // imagesApi.getImage() can hang the same way — no result AND no error callback — leaking
    // a pending JS promise per fetch. Bound it like connect(), then reject. (M2)
    private const val IMAGE_WATCHDOG_MS = 8_000L
    // MB-857: the service App Remote itself binds (SpotifyServiceBinder in the SDK).
    private const val SPOTIFY_PACKAGE = "com.spotify.music"
    private const val SPOTIFY_SERVICE = "com.spotify.mobile.appprotocol.action.BIND_PROTOCOL_SERVICE"
    private const val BINDER_WAIT_MS = 5_000L
  }

  private var clientId: String = ""
  private var redirectUri: String = ""
  private var appRemote: SpotifyAppRemote? = null
  /** A handle on Spotify's process, taken while it was linked. It lives and dies with that process. */
  @Volatile private var spotifyBinder: IBinder? = null
  private var listenerCount = 0
  private val mainHandler = Handler(Looper.getMainLooper())
  private var authPromise: Promise? = null
  // Single background thread for cover-art JPEG encode + file write, keeping that work OFF
  // the App Remote callback thread (the main/UI thread that also delivers playerStateChanged
  // the D-7/D-8 auto-advance keys on). (H1)
  private val imageIoExecutor: ExecutorService = Executors.newSingleThreadExecutor()

  init {
    // Receive the Auth-SDK login Activity result (openLoginActivity → onActivityResult).
    reactContext.addActivityEventListener(this)
  }

  override fun getName(): String = NAME

  override fun configure(clientId: String, redirectUri: String) {
    this.clientId = clientId
    this.redirectUri = redirectUri
  }

  // Establish an explicit app-remote-control grant via the Auth SDK's login Activity, which
  // returns a REAL result (token / error / cancel) through onActivityResult — unlike App
  // Remote's showAuthView inline consent, whose result was never delivered on-device (the
  // connect handshake stalled: "Result was not delivered on time"). Once the grant exists,
  // connect() completes against it. Resolves the granted access token.
  override fun authorize(promise: Promise) {
    if (clientId.isBlank() || redirectUri.isBlank()) {
      return promise.reject("AUTH_ERROR", "configure() not called")
    }
    val activity = reactContext.currentActivity
      ?: return promise.reject("AUTH_ERROR", "no current activity to launch the Spotify login")
    authPromise?.reject("AUTH_ERROR", "superseded by a new authorize() call")
    authPromise = promise
    val request = AuthorizationRequest.Builder(clientId, AuthorizationResponse.Type.TOKEN, redirectUri)
      .setScopes(arrayOf("app-remote-control", "streaming"))
      .build()
    if (BuildConfig.DEBUG) Log.d(NAME, "authorize → openLoginActivity")
    AuthorizationClient.openLoginActivity(activity, AUTH_REQUEST_CODE, request)
  }

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != AUTH_REQUEST_CODE) return
    val response = AuthorizationClient.getResponse(resultCode, data)
    val promise = authPromise
    authPromise = null
    when (response.type) {
      AuthorizationResponse.Type.TOKEN -> {
        if (BuildConfig.DEBUG) Log.d(NAME, "authorize TOKEN received")
        promise?.resolve(response.accessToken)
      }
      AuthorizationResponse.Type.ERROR -> {
        if (BuildConfig.DEBUG) Log.w(NAME, "authorize ERROR")
        promise?.reject("AUTH_ERROR", response.error ?: "authorization failed")
      }
      else -> {
        if (BuildConfig.DEBUG) Log.w(NAME, "authorize CANCELLED/EMPTY type=${response.type}")
        promise?.reject("AUTH_CANCELLED", "authorization cancelled")
      }
    }
  }

  override fun onNewIntent(intent: Intent) { /* auth returns via onActivityResult, not a redirect */ }

  override fun isSpotifyInstalled(promise: Promise) {
    promise.resolve(SpotifyAppRemote.isSpotifyInstalled(reactContext))
  }

  override fun connect(promise: Promise) {
    if (clientId.isBlank()) return promise.reject("CONNECTION_FAILED", "configure() not called")
    // settled guarantees the JS promise resolves/rejects EXACTLY once across the callback,
    // the retries, and the watchdog (which race on separate main-thread posts).
    val settled = AtomicBoolean(false)
    val watchdog = Runnable {
      if (settled.compareAndSet(false, true)) {
        if (BuildConfig.DEBUG) Log.w(NAME, "connect watchdog fired — no App Remote callback within ${CONNECT_WATCHDOG_MS}ms")
        promise.reject("CONNECTION_FAILED", "connect timed out (no App Remote callback)")
      }
    }
    mainHandler.postDelayed(watchdog, CONNECT_WATCHDOG_MS)
    // SpotifyAppRemote.connect() MUST run on the main/UI thread — it binds the Spotify service
    // and registers receivers against the activity. A TurboModule async method runs on a
    // background thread, where connect() can hang and NEVER invoke the listener (no
    // onConnected/onFailure) → the promise never settles and the player wedges in 'connecting'.
    // Dispatch every attempt (including the first) to main.
    mainHandler.post { attemptConnect(promise, 0, settled, watchdog) }
  }

  /**
   * MB-857: the SDK ends a link the same way when Spotify says goodbye and plays on, and when Spotify's process is gone. So the
   * binder of its service is kept from the time of the link. Flag 0: only a service that already runs answers and none is started;
   * the binding is let go at once, the handle stays good.
   */
  private fun keepSpotifyBinder() {
    val app = reactContext.applicationContext
    val connection = object : ServiceConnection {
      private var over = false
      fun release() {
        if (over) return
        over = true
        try { app.unbindService(this) } catch (_: IllegalArgumentException) { /* it was never bound */ }
      }
      override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
        if (!over) spotifyBinder = service
        if (BuildConfig.DEBUG) Log.d(NAME, "spotify process handle kept=${service != null}")
        release()
      }
      override fun onServiceDisconnected(name: ComponentName?) = release()
      override fun onBindingDied(name: ComponentName?) = release()
      override fun onNullBinding(name: ComponentName?) = release()
    }
    try {
      app.bindService(Intent(SPOTIFY_SERVICE).setPackage(SPOTIFY_PACKAGE), connection, 0)
    } catch (_: SecurityException) { /* not known then: told as closed, and the phone's silence decides */ }
    mainHandler.postDelayed({ connection.release() }, BINDER_WAIT_MS)
  }

  /** Whether the Spotify that was linked still runs; false when no handle was taken. */
  private fun spotifyRuns(): Boolean = spotifyBinder?.let { it.isBinderAlive && it.pingBinder() } == true

  private fun attemptConnect(promise: Promise, attempt: Int, settled: AtomicBoolean, watchdog: Runnable) {
    // App Remote's consent view (showAuthView) is launched as an Activity and returns its
    // result via onActivityResult — so connect() MUST be given the CURRENT ACTIVITY, not the
    // application context. With the app context the consent popup still appears, but its result
    // has no Activity to deliver back to, so neither onConnected nor onFailure ever fires and
    // the handshake hangs (observed: popup shown → user agrees → 20s watchdog, no callback).
    val activity = reactContext.currentActivity
    val ctx = activity ?: reactContext
    if (BuildConfig.DEBUG) Log.d(NAME, "attemptConnect #$attempt ctx=${if (activity != null) "activity" else "APP(no activity!)"} installed=${SpotifyAppRemote.isSpotifyInstalled(reactContext)}")
    // showAuthView(false): the grant is established explicitly by authorize() beforehand, so the
    // handshake authenticates against a real grant instead of relying on the inline consent view
    // (whose result never returned on-device). If no grant exists, onFailure fires NOT_LOGGED_IN
    // — an explicit error — rather than the silent stall we saw with showAuthView(true).
    val params = ConnectionParams.Builder(clientId)
      .setRedirectUri(redirectUri)
      .showAuthView(false)
      .build()
    SpotifyAppRemote.connect(ctx, params, object : Connector.ConnectionListener {
      /** The link this attempt opened. */
      private var mine: SpotifyAppRemote? = null

      override fun onConnected(remote: SpotifyAppRemote) {
        if (BuildConfig.DEBUG) Log.d(NAME, "onConnected")
        // The SDK calls this again for one link, on each change of the Spotify login.
        if (appRemote !== remote) { spotifyBinder = null; keepSpotifyBinder() }
        appRemote = remote
        mine = remote
        // D-1: the event callback is the ONLY signal for a native auto-advance (track end →
        // next). Without it RN's queue/now-playing desynced from the actual player (the
        // "phantom track"). Fires on every PlayerState change: track change, pause/resume.
        remote.playerApi.subscribeToPlayerState()
          .setEventCallback { state ->
            val map = Arguments.createMap()
            map.putString("trackUri", state.track?.uri)
            map.putBoolean("isPaused", state.isPaused)
            // D-7/D-8: forward playback position + track duration so RN can detect a
            // finished track in the no-context fallback and auto-advance the queue.
            map.putDouble("positionMs", state.playbackPosition.toDouble())
            map.putDouble("durationMs", (state.track?.duration ?: 0L).toDouble())
            // The CURRENT track's album-art URI. RN resolves it to a local file via
            // getTrackImage() (imagesApi) and renders it on Now Playing — client-side, no
            // Web API (the backend /v1/tracks art path 403s in Dev Mode). Same source the
            // web read cover art from off the Playback SDK's player state.
            map.putString("imageUri", state.track?.imageUri?.raw)
            // Diagnostic (defect A): proves this callback keeps firing (not a fire-once
            // zombie subscription). Never the song or the place in it (MB-775). Filter logcat for tag SpotifyRemote.
            if (BuildConfig.DEBUG) Log.d(NAME, "playerState paused=${state.isPaused}")
            emit("playerStateChanged", map)
          }
          .setErrorCallback {
            // Only a subscription Spotify refused: the SDK tells nothing here when a link ends later (onFailure does). A link
            // without reports is no link, so it is closed and told as lost.
            if (appRemote === remote) {
              appRemote = null
              SpotifyAppRemote.disconnect(remote)
              emit("remoteDisconnected")
            }
          }
        if (settled.compareAndSet(false, true)) {
          mainHandler.removeCallbacks(watchdog)
          promise.resolve(null)
        }
      }
      override fun onFailure(error: Throwable) {
        if (BuildConfig.DEBUG) Log.w(NAME, "onFailure attempt=$attempt ${error.javaClass.simpleName}")
        // MB-857: a link that was up has ended. The SDK says so both when Spotify's process is gone (onServiceDisconnected) and
        // when Spotify ended the link and runs on (onGoodbye). JS opens a lost link again while a song plays, and never starts a
        // closed Spotify; so the retry below, which would do both unasked, is only for a link that was not up yet.
        if (error is SpotifyConnectionTerminatedException && mine != null) {
          if (appRemote !== mine) return // closed by us, or a newer link is up: nothing was lost
          appRemote = null
          val runs = spotifyRuns()
          if (BuildConfig.DEBUG) Log.w(NAME, "the link ended, spotify runs=$runs")
          emit(if (runs) "remoteDisconnected" else "spotifyClosed")
          return
        }
        val code = when (error) {
          is CouldNotFindSpotifyApp -> "SPOTIFY_NOT_INSTALLED"
          // Both mean the on-device grant is missing/insufficient → the JS adapter must run the
          // one-time authorize() Activity. NotLoggedIn = the Spotify app has no logged-in user;
          // UserNotAuthorized = logged in but THIS app was never authorized ("Explicit user
          // authorization is required…"). connect() uses showAuthView(false), so it never
          // prompts on its own — it surfaces one of these and the adapter drives authorize().
          is NotLoggedInException -> "NOT_LOGGED_IN"
          is UserNotAuthorizedException -> "NOT_LOGGED_IN"
          else -> "CONNECTION_FAILED"
        }
        // A generic CONNECTION_FAILED ("Result was not delivered on time") is a transient
        // IPC/bindService timeout against a cold Spotify service — retry with backoff. Never
        // retry a deterministic failure (Spotify not installed / not logged in / not authorized).
        if (code == "CONNECTION_FAILED" && attempt < MAX_CONNECT_RETRIES) {
          mainHandler.postDelayed(
            { attemptConnect(promise, attempt + 1, settled, watchdog) },
            CONNECT_BACKOFF_BASE_MS * (attempt + 1)
          )
        } else if (settled.compareAndSet(false, true)) {
          mainHandler.removeCallbacks(watchdog)
          promise.reject(code, error.message ?: error.javaClass.simpleName, error)
        }
      }
    })
  }

  override fun isConnected(promise: Promise) {
    promise.resolve(appRemote?.isConnected == true)
  }

  override fun playUri(uri: String, promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.play(uri)
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  override fun pause(promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.pause()
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  override fun resume(promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.resume()
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  // D-1 context playback: skips act on Spotify's OWN context/queue — the same one its
  // auto-advance uses — so the RN queue and the player can never diverge.
  override fun skipNext(promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.skipNext()
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  override fun skipPrevious(promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.skipPrevious()
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  override fun skipToIndex(contextUri: String, index: Double, promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.skipToIndex(contextUri, index.toInt())
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  override fun setShuffle(enabled: Boolean, promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.setShuffle(enabled)
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  override fun setRepeat(mode: Double, promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.setRepeat(mode.toInt())
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  override fun getPlayerState(promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.playerState
      .setResultCallback { state ->
        val map = Arguments.createMap()
        map.putBoolean("isPaused", state.isPaused)
        map.putString("trackUri", state.track?.uri)
        map.putDouble("positionMs", state.playbackPosition.toDouble())
        map.putDouble("durationMs", (state.track?.duration ?: 0L).toDouble())
        promise.resolve(map)
      }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  /** Spotify's shuffle and repeat now (com.spotify.protocol.types.Repeat: 0 off, 1 one song, 2 all). */
  override fun getPlayOrder(promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.playerApi.playerState
      .setResultCallback { state ->
        val options = state.playbackOptions
        if (options == null) {
          promise.reject("NOT_KNOWN", "no playback options")
        } else {
          val map = Arguments.createMap()
          map.putBoolean("shuffle", options.isShuffling)
          map.putInt("repeat", options.repeatMode)
          promise.resolve(map)
        }
      }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  /** Whether this Spotify account can play a chosen song in full (Premium), as Spotify itself says. */
  override fun getCapabilities(promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.userApi.capabilities
      .setResultCallback { c ->
        val map = Arguments.createMap()
        map.putBoolean("canPlayOnDemand", c.canPlayOnDemand)
        promise.resolve(map)
      }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  /** Moves Spotify's playback from another device to this phone. */
  override fun switchToLocalDevice(promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    remote.connectApi.connectSwitchToLocalDevice()
      .setResultCallback { promise.resolve(null) }
      .setErrorCallback { promise.reject("CONNECTION_FAILED", it.message, it) }
  }

  // Resolve the current track's album art CLIENT-SIDE via App Remote's imagesApi (the same
  // channel the web read cover art from off the Playback SDK) and hand RN a local file path —
  // never base64 over the bridge (image bloat). The backend /v1/tracks art call 403s in Dev
  // Mode; this path makes NO Web API call at all.
  override fun getTrackImage(imageUri: String, promise: Promise) {
    val remote = appRemote?.takeIf { it.isConnected }
      ?: return promise.reject("CONNECTION_FAILED", "not connected")
    if (imageUri.isBlank()) return promise.reject("IMAGE_FETCH_FAILED", "empty imageUri")
    // Cache HIT (self-healing): a fully-written file for this imageUri already exists — return
    // it immediately (no re-decode, no re-fetch). Filename keys on a stable hash of the URI.
    val cacheFile = File(reactContext.cacheDir, "spotify-cover-${Integer.toHexString(imageUri.hashCode())}.jpg")
    if (cacheFile.exists() && cacheFile.length() > 0L) {
      return promise.resolve("file://${cacheFile.absolutePath}")
    }
    // getImage() can hang without EVER firing result OR error → leaked JS promise. Guard with
    // a watchdog and settle the promise EXACTLY ONCE across {result, error, watchdog}. (M2)
    val settled = AtomicBoolean(false)
    val watchdog = Runnable {
      if (settled.compareAndSet(false, true)) {
        if (BuildConfig.DEBUG) Log.w(NAME, "getTrackImage watchdog fired — no imagesApi callback within ${IMAGE_WATCHDOG_MS}ms")
        promise.reject("IMAGE_FETCH_FAILED", "getTrackImage timed out")
      }
    }
    mainHandler.postDelayed(watchdog, IMAGE_WATCHDOG_MS)
    remote.imagesApi.getImage(ImageUri(imageUri), Image.Dimension.LARGE)
      .setResultCallback { bitmap ->
        // Offload the JPEG encode + file write OFF the App Remote callback (main/UI) thread —
        // a LARGE-bitmap compress there janks the UI and delays the playerStateChanged
        // callbacks the D-7/D-8 auto-advance keys on. A Promise may be settled from any
        // thread; the watchdog + AtomicBoolean still guarantee a single settle. (H1)
        imageIoExecutor.execute {
          try {
            // Write to a temp file then atomically rename, so a process-kill / disk-full
            // mid-encode never leaves a truncated (length>0) JPEG that the cache-hit check
            // would then serve corrupt forever. (M3)
            val tmp = File("${cacheFile.absolutePath}.tmp")
            FileOutputStream(tmp).use { out -> bitmap.compress(Bitmap.CompressFormat.JPEG, 90, out) }
            if (!tmp.renameTo(cacheFile)) { tmp.delete(); throw java.io.IOException("cover rename failed") }
            if (settled.compareAndSet(false, true)) {
              mainHandler.removeCallbacks(watchdog)
              promise.resolve("file://${cacheFile.absolutePath}")
            }
          } catch (e: Exception) {
            if (BuildConfig.DEBUG) Log.w(NAME, "getTrackImage write failed: ${e.javaClass.simpleName}")
            if (settled.compareAndSet(false, true)) {
              mainHandler.removeCallbacks(watchdog)
              promise.reject("IMAGE_WRITE_FAILED", e.message, e)
            }
          }
        }
      }
      .setErrorCallback {
        if (BuildConfig.DEBUG) Log.w(NAME, "getTrackImage fetch failed: ${it.javaClass.simpleName}")
        if (settled.compareAndSet(false, true)) {
          mainHandler.removeCallbacks(watchdog)
          promise.reject("IMAGE_FETCH_FAILED", it.message, it)
        }
      }
  }

  override fun disconnect(promise: Promise) {
    appRemote?.let { SpotifyAppRemote.disconnect(it) }
    appRemote = null
    promise.resolve(null)
  }

  override fun addListener(eventName: String) { listenerCount += 1 }

  override fun removeListeners(count: Double) { listenerCount -= count.toInt() }

  private fun emit(event: String, params: Any? = null) {
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(event, params)
  }
}
