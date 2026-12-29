package com.kokonadahealth.signals

import android.app.ActivityManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.AudioPlaybackConfiguration
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.annotation.RequiresApi
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.kokonadahealth.BuildConfig
import java.util.concurrent.Executor
import java.util.concurrent.atomic.AtomicBoolean

/**
 * "KokonadaSignals" (src/native/signals.ts, docs/contracts/native.md N-12): what the phone knows about the music's
 * silence. Listens only between watch(true) and watch(false), which the player calls while a set is on. No permission: the
 * audio mode, the headphones-out broadcast and Android's anonymous list of active players (a count here, never whose).
 * Kept in memory, never logged here and never sent to a server. A debug build alone also hands JS the bare count of players for
 * 3 s after a link to Spotify ended.
 */
class SignalsModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val audio = ctx.getSystemService(AudioManager::class.java)
  private val main = Handler(Looper.getMainLooper())
  private val signals = PauseSignals()
  private var watching = false
  private var modeListener: Any? = null

  private val noisy = object : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { signals.onNoisy(SystemClock.elapsedRealtime()) }
  }

  private val players = object : AudioManager.AudioPlaybackCallback() {
    override fun onPlaybackConfigChanged(configs: MutableList<AudioPlaybackConfiguration>) {
      readMode() // before API 31 no one tells a mode change; a ringtone is a player, so it is read here
      if (signals.onPlayers(media(configs), SystemClock.elapsedRealtime())) tell(signals.sounding())
    }
  }

  override fun getName() = NAME

  override fun invalidate() {
    stop()
    super.invalidate()
  }

  @ReactMethod
  fun watch(on: Boolean) { if (on) start() else stop() }

  @ReactMethod
  fun isSounding(promise: Promise) {
    val am = audio ?: return promise.reject("unsupported", "no audio service")
    promise.resolve(runCatching { media(am.activePlaybackConfigurations) > 0 }.getOrNull())
  }

  /** Whether music still sounds SETTLE_MS from now (PauseSignals.soundAfter). Timed here: JS timers stand still with the screen off. */
  @ReactMethod
  fun soundAfter(promise: Promise) {
    val am = audio ?: return promise.reject("unsupported", "no audio service")
    val count = { runCatching { media(am.activePlaybackConfigurations) }.getOrNull() }
    val before = count() ?: return promise.resolve(null)
    if (BuildConfig.DEBUG) for (ms in 0..3_000 step 100) main.postDelayed({ count()?.let { n -> send("phonePlayers") { putInt("ms", ms); putInt("players", n) } } }, ms.toLong())
    main.postDelayed({ promise.resolve(count()?.let { signals.soundAfter(before, it) }) }, PauseSignals.SETTLE_MS)
  }

  /** The cause of a pause reported `agoMs` ago, or null. */
  @ReactMethod
  fun pauseCause(agoMs: Double, promise: Promise) {
    if (!isWatching()) return promise.resolve(null)
    readMode()
    val now = SystemClock.elapsedRealtime()
    promise.resolve(signals.cause(now - agoMs.toLong(), now)?.wire)
  }

  /** Why the last run ended with a set playing; told once in each run of the app. */
  @ReactMethod
  fun lastExit(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || !exitTold.compareAndSet(false, true)) return promise.resolve(null)
    promise.resolve(runCatching { readExit() }.getOrNull())
  }

  // NativeEventEmitter's bookkeeping on Android; the facade listens through DeviceEventEmitter.
  @ReactMethod fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {}
  @ReactMethod fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Double) {}

  @Synchronized private fun isWatching() = watching

  @Synchronized private fun start() {
    val am = audio ?: return
    if (watching) return
    watching = true
    signals.begin(am.mode, runCatching { media(am.activePlaybackConfigurations) }.getOrDefault(0))
    runCatching { am.registerAudioPlaybackCallback(players, main) }
    runCatching { ctx.registerReceiver(noisy, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)) }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) runCatching { listenToMode(am) }
    markSet(true)
    tell(signals.sounding())
  }

  @Synchronized private fun stop() {
    if (!watching) return
    watching = false
    runCatching { audio?.unregisterAudioPlaybackCallback(players) }
    runCatching { ctx.unregisterReceiver(noisy) }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) runCatching { forgetMode() }
    markSet(false)
  }

  private fun readMode() { audio?.let { signals.onMode(it.mode, SystemClock.elapsedRealtime()) } }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun listenToMode(am: AudioManager) {
    val l = AudioManager.OnModeChangedListener { signals.onMode(it, SystemClock.elapsedRealtime()) }
    am.addOnModeChangedListener(Executor { main.post(it) }, l)
    modeListener = l
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun forgetMode() {
    (modeListener as? AudioManager.OnModeChangedListener)?.let { audio?.removeOnModeChangedListener(it) }
    modeListener = null
  }

  /** Players of music, a video or a game; a ringtone, a notification, navigation and a call's voice are not counted. */
  private fun media(configs: List<AudioPlaybackConfiguration>): Int = configs.count {
    when (it.audioAttributes.usage) {
      AudioAttributes.USAGE_MEDIA, AudioAttributes.USAGE_GAME, AudioAttributes.USAGE_UNKNOWN -> true
      else -> false
    }
  }

  /** One byte Android keeps with the process, so that its record of the exit says a set was playing. */
  private fun markSet(on: Boolean) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
    runCatching { ctx.getSystemService(ActivityManager::class.java)?.setProcessStateSummary(if (on) SET_PLAYS else null) }
  }

  @RequiresApi(Build.VERSION_CODES.R)
  private fun readExit(): String? {
    val exits = ctx.getSystemService(ActivityManager::class.java)?.getHistoricalProcessExitReasons(null, 0, EXITS_READ).orEmpty()
    return ExitCause.of(
      exits.map { LastExit(it.processName, it.reason, it.status, it.importance, it.processStateSummary) },
      ctx.applicationInfo.processName,
    )
  }

  private fun tell(on: Boolean) = send("phoneSoundChanged") { putBoolean("on", on) }

  private fun send(event: String, fill: WritableMap.() -> Unit) {
    if (!ctx.hasActiveReactInstance()) return
    runCatching { ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(event, Arguments.createMap().apply(fill)) }
  }

  companion object {
    const val NAME = "KokonadaSignals"
    private const val EXITS_READ = 8
    private val exitTold = AtomicBoolean(false)
  }
}
