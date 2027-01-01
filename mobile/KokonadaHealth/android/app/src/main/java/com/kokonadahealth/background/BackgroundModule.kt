package com.kokonadahealth.background

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.common.LifecycleState
import com.kokonadahealth.strap.StrapModule

/**
 * N-01 for JS ("KokonadaBackground", src/native/background.ts). startSetService runs only while the app is
 * visible (Android 12+ forbids a background start), with BLUETOOTH_CONNECT granted at runtime on API 31+ (type
 * connectedDevice's runtime prerequisite, enforced on Android 14) and with a strap: a CompanionDeviceManager
 * association (N-05), which grants no runtime permission and is not that prerequisite (compliance review of #381,
 * C1). The BLE feed connects only to an associated strap (R-08), so without one there is nothing for the service
 * to keep alive: 'no_strap'. The answer is 'started' only once the service really entered the foreground
 * ([StartLatch]). A pause stops the service (C2); JS starts it again on resume, from the visible app. Health
 * Connect never starts it (ADR-0022 §1). Every visible string comes in `texts`.
 */
class BackgroundModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx), LifecycleEventListener {
  /** A tap that reached the running app (singleTask: onNewIntent): kept until JS takes it, and told to JS at once. */
  @Volatile private var launchTarget: String? = null

  private val intents = object : BaseActivityEventListener() {
    override fun onNewIntent(intent: Intent) {
      val target = LaunchTarget.of(intent) ?: return
      launchTarget = target
      NativeEvents.emit("launchTarget", mapOf("target" to target))
    }
  }

  init {
    NativeEvents.attach(ctx)
    ctx.addLifecycleEventListener(this)
    ctx.addActivityEventListener(intents)
  }

  override fun getName() = NAME

  @ReactMethod
  fun startSetService(cfg: ReadableMap, promise: Promise) {
    val texts = NotifTexts.from(cfg.getMap("texts")?.toHashMap() ?: emptyMap())
    val setId = cfg.getString("setId")
    val apiBase = cfg.getString("apiBase")
    val decision = SetStartGate.decide(StartInput(
      configValid = SetStartGate.configValid(texts != null, setId, apiBase, com.kokonadahealth.BuildConfig.DEBUG),
      hasAssociation = StrapModule.hasAssociation(ctx),
      sdkInt = Build.VERSION.SDK_INT,
      bluetoothConnectGranted = Build.VERSION.SDK_INT < 31 ||
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED,
      appVisible = ctx.lifecycleState == LifecycleState.RESUMED,
    ))
    if (decision != StartDecision.START) return promise.resolve(decision.wire)
    SetState.reset()
    SetState.setId = setId
    SetState.offerToken = if (cfg.hasKey("offerToken") && !cfg.isNull("offerToken")) cfg.getString("offerToken") else null
    SetState.apiBase = apiBase
    SetState.texts = texts
    SetState.appLockOn = cfg.hasKey("appLockOn") && cfg.getBoolean("appLockOn")
    // Answered by the service once startForeground succeeded or threw, or not_allowed if it never came up.
    val attempt = SetState.start.begin { promise.resolve(it) }
    try {
      ContextCompat.startForegroundService(ctx, Intent(ctx, SetService::class.java)
        .setAction(SetService.ACTION_START).putExtra(SetService.EXTRA_ATTEMPT, attempt))
      main.postDelayed({
        if (SetState.start.settle(attempt, StartDecision.NOT_ALLOWED.wire) == Settle.SETTLED) SetState.reset()
      }, START_TIMEOUT_MS)
    } catch (e: RuntimeException) {
      SetState.reset()
      SetState.start.settle(attempt, StartDecision.NOT_ALLOWED.wire)
    }
  }

  @ReactMethod
  fun updateSetService(p: ReadableMap, promise: Promise) {
    if (p.hasKey("appLockOn") && !p.isNull("appLockOn")) SetState.appLockOn = p.getBoolean("appLockOn")
    if (p.hasKey("playing") && !p.isNull("playing")) {
      SetState.playing = p.getBoolean("playing")
      if (!SetState.playing) {
        SetState.notif = NotifState.Idle
        SetState.waitingForScreen = null
        SetState.start.cancel() // a start still pending does not come up paused
        // C2: the service runs only while the set plays with the strap; a pause stops it.
        SetLifetime.onPlaying(playing = false, running = SetState.running)?.let { reason ->
          SetService.command(ctx, SetService.ACTION_STOP, reason)
          return promise.resolve(null)
        }
      }
    }
    if (p.hasKey("offerToken") && !p.isNull("offerToken")) SetState.offerToken = p.getString("offerToken")
    if (p.hasKey("texts") && !p.isNull("texts")) NotifTexts.from(p.getMap("texts")!!.toHashMap())?.let { SetState.texts = it }
    if (SetState.appLockOn && SetState.notif is NotifState.Offer) SetState.notif = NotifState.Idle
    if (SetState.running) SetService.command(ctx, SetService.ACTION_REFRESH)
    promise.resolve(null)
  }

  @ReactMethod
  fun postOffer(o: ReadableMap, promise: Promise) {
    val offerId = o.getString("offerId")
    val dir = o.getString("dir")
    val isLast = o.hasKey("isLast") && o.getBoolean("isLast")
    val texts = SetState.texts
    // Under Kokonada lock, with offers stopped, the set paused or the service down: never posted, never counted.
    if (offerId == null || dir == null || texts == null || !SetState.running || !SetState.playing ||
      SetState.appLockOn || SetState.offersStopped) return promise.resolve(posted(false))
    val state = NotifState.Offer(offerId, dir, isLast)
    if (NotificationPlanner.planOrNull(texts, state, false) == null) return promise.resolve(posted(false))
    if (OfferVisibility.decide(SetService.visibilityNow(ctx)) == Visibility.Never) return promise.resolve(posted(false))
    SetState.notif = state
    SetState.waitingForScreen = null
    SetService.command(ctx, SetService.ACTION_OFFER_POSTED)
    promise.resolve(posted(true))
  }

  @ReactMethod
  fun clearOffer(offerId: String, promise: Promise) {
    if (SetState.currentOfferId() == offerId) {
      SetState.notif = NotifState.Idle
      SetState.waitingForScreen = null
      if (SetState.running) SetService.command(ctx, SetService.ACTION_REFRESH)
    }
    promise.resolve(null)
  }

  /** Teardown (consent withdrawn, sign-out, deletion, another phone, a 401, set_ended): stop and cancel every Kokonada notification. */
  @ReactMethod
  fun stopSetService(promise: Promise) {
    SetState.start.cancel()
    if (SetState.running) SetService.command(ctx, SetService.ACTION_STOP, "user")
    SetState.reset()
    NotificationManagerCompat.from(ctx).cancelAll()
    promise.resolve(null)
  }

  @ReactMethod
  fun notificationsState(promise: Promise) {
    NotificationChannels.ensure(ctx)
    val (enabled, blocked) = NotificationChannels.state(ctx)
    promise.resolve(Arguments.createMap().apply {
      putBoolean("enabled", enabled)
      putBoolean("channelBlocked", blocked)
      putMap("channels", Arguments.createMap().apply { for ((k, v) in NotificationChannels.blocked(ctx)) putBoolean(k, v) })
    })
  }

  /** The channel names the phone's settings show, from the JS catalog (prototype :1040): the four channels, one name each. */
  @ReactMethod
  fun ensureChannels(names: ReadableMap, promise: Promise) {
    NotificationChannels.ensure(ctx, NotificationChannels.namesFrom(names.toHashMap()))
    promise.resolve(null)
  }

  /**
   * The reminder "רגע לעצור?" (WorkManager, inexact, no alarm permission): `enabled` with a slot (morning, midday,
   * evening), the catalog's words, and whether Kokonada lock is on. Re-planned from the phone's current time zone at
   * every call; disabled, it cancels the job and forgets the words.
   */
  @ReactMethod
  fun configureReminder(cfg: ReadableMap, promise: Promise) {
    val enabled = cfg.hasKey("enabled") && cfg.getBoolean("enabled")
    val slot = if (cfg.hasKey("slot") && !cfg.isNull("slot")) cfg.getString("slot") else null
    val t = cfg.getMap("texts")
    val words = if (t != null) {
      val title = t.getString("title"); val body = t.getString("body"); val off = t.getString("off")
      if (title != null && body != null && off != null) ReminderStore.Words(title, body, off) else null
    } else null
    if (!enabled || words == null) {
      if (cfg.hasKey("forget") && cfg.getBoolean("forget")) ReminderStore.forgetAll(ctx) else ReminderStore.disable(ctx)
      ReminderScheduler.cancel(ctx)
      NotificationManagerCompat.from(ctx).cancel(ReminderNotification.ID)
    } else {
      ReminderStore.configure(ctx, true, slot, cfg.hasKey("appLockOn") && cfg.getBoolean("appLockOn"), words)
      ReminderScheduler.schedule(ctx)
    }
    promise.resolve(null)
  }

  /** A set started or ended on this phone: the reminder skips a set in progress and the whole day that had one. */
  @ReactMethod
  fun noteSet(active: Boolean, promise: Promise) {
    val now = System.currentTimeMillis()
    ReminderStore.noteSet(ctx, active, ReminderPlan.dayKey(now, java.time.ZoneId.systemDefault()), now)
    promise.resolve(null)
  }

  /** "A request that waited for a connection is complete": on or off, with the catalog's words; kept past a sign-out. */
  @ReactMethod
  fun configureRequestDone(cfg: ReadableMap, promise: Promise) {
    val t = cfg.getMap("texts")
    RequestDoneNotice.configure(
      ctx, cfg.hasKey("enabled") && cfg.getBoolean("enabled"), cfg.hasKey("appLockOn") && cfg.getBoolean("appLockOn"),
      t?.getString("title"), t?.getString("body"),
    )
    promise.resolve(null)
  }

  /** "הסט מוכן": posted from the live process while the app is away (best effort, no service); a tap opens genesis. */
  @ReactMethod
  fun postSetReady(cfg: ReadableMap, promise: Promise) {
    val t = cfg.getMap("texts")
    val ok = SetReadyNotice.post(
      ctx, t?.getString("title"), t?.getString("body"), cfg.hasKey("appLockOn") && cfg.getBoolean("appLockOn"),
    )
    promise.resolve(posted(ok))
  }

  @ReactMethod
  fun clearSetReady(promise: Promise) {
    SetReadyNotice.clear(ctx)
    promise.resolve(null)
  }

  /** True once after "לכבות את התזכורת" on the notification turned the reminder off while the app was not listening. */
  @ReactMethod
  fun takeReminderOff(promise: Promise) { promise.resolve(ReminderStore.takeTurnedOff(ctx)) }

  /** Where the last notification tap wanted to land: 'session', 'playing', 'genesis' or null. Handed over once. */
  @ReactMethod
  fun takeLaunchTarget(promise: Promise) {
    val activity = ctx.currentActivity
    val fromIntent = LaunchTarget.of(activity?.intent)
    if (fromIntent != null) activity?.intent?.removeExtra(LaunchTarget.EXTRA)
    val target = launchTarget ?: fromIntent
    launchTarget = null
    promise.resolve(target)
  }

  // NativeEventEmitter's bookkeeping on Android; the facades listen through DeviceEventEmitter.
  @ReactMethod fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {}
  @ReactMethod fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Double) {}

  override fun onHostResume() { AppForeground.visible = true; NativeEvents.attach(ctx) }
  override fun onHostPause() { AppForeground.visible = false }
  override fun onHostDestroy() {}

  override fun invalidate() {
    ctx.removeLifecycleEventListener(this)
    ctx.removeActivityEventListener(intents)
    // MB-720: the strap's feed lives in this JS instance; without it the service has nothing to keep alive.
    SetState.start.cancel()
    if (SetState.running) SetService.command(ctx, SetService.ACTION_STOP, SetLifetime.STRAP_LOST)
    NativeEvents.detach(ctx)
    super.invalidate()
  }

  private fun posted(v: Boolean) = Arguments.createMap().apply { putBoolean("posted", v) }

  private val main = Handler(Looper.getMainLooper())

  companion object {
    const val NAME = "KokonadaBackground"
    /** Android requires startForeground within seconds of startForegroundService; past this, it did not start. */
    const val START_TIMEOUT_MS = 5_000L
  }
}
