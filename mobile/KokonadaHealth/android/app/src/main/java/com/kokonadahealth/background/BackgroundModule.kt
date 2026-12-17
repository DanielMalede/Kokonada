package com.kokonadahealth.background

import android.content.Intent
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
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
 * visible (Android 12+ forbids a background start) and only with a strap: a CompanionDeviceManager association
 * (N-05), which is also Android 14's runtime prerequisite for type connectedDevice. The BLE feed connects only
 * to an associated strap (R-08), so without one there is nothing for the service to keep alive: 'no_strap'.
 * Health Connect never starts it (ADR-0022 §1). Every visible string comes in `texts`.
 */
class BackgroundModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx), LifecycleEventListener {
  init {
    NativeEvents.attach(ctx)
    ctx.addLifecycleEventListener(this)
  }

  override fun getName() = NAME

  @ReactMethod
  fun startSetService(cfg: ReadableMap, promise: Promise) {
    val texts = NotifTexts.from(cfg.getMap("texts")?.toHashMap() ?: emptyMap())
    val setId = cfg.getString("setId")
    val apiBase = cfg.getString("apiBase")
    if (texts == null || setId.isNullOrEmpty() || apiBase.isNullOrEmpty()) return promise.resolve("not_allowed")
    if (!StrapModule.hasAssociation(ctx)) return promise.resolve("no_strap")
    if (ctx.lifecycleState != LifecycleState.RESUMED) return promise.resolve("not_allowed")
    SetState.reset()
    SetState.setId = setId
    SetState.offerToken = if (cfg.hasKey("offerToken") && !cfg.isNull("offerToken")) cfg.getString("offerToken") else null
    SetState.apiBase = apiBase
    SetState.texts = texts
    SetState.appLockOn = cfg.hasKey("appLockOn") && cfg.getBoolean("appLockOn")
    try {
      ContextCompat.startForegroundService(ctx, Intent(ctx, SetService::class.java).setAction(SetService.ACTION_START))
      promise.resolve("started")
    } catch (e: RuntimeException) {
      SetState.reset()
      promise.resolve("not_allowed")
    }
  }

  @ReactMethod
  fun updateSetService(p: ReadableMap, promise: Promise) {
    if (p.hasKey("appLockOn") && !p.isNull("appLockOn")) SetState.appLockOn = p.getBoolean("appLockOn")
    if (p.hasKey("playing") && !p.isNull("playing")) {
      SetState.playing = p.getBoolean("playing")
      if (!SetState.playing) SetState.notif = NotifState.Idle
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
    if (SetState.running) SetService.command(ctx, SetService.ACTION_STOP, "user")
    SetState.reset()
    NotificationManagerCompat.from(ctx).cancelAll()
    promise.resolve(null)
  }

  @ReactMethod
  fun notificationsState(promise: Promise) {
    NotificationChannels.ensure(ctx)
    val (enabled, blocked) = NotificationChannels.state(ctx)
    promise.resolve(Arguments.createMap().apply { putBoolean("enabled", enabled); putBoolean("channelBlocked", blocked) })
  }

  // NativeEventEmitter's bookkeeping on Android; the facades listen through DeviceEventEmitter.
  @ReactMethod fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {}
  @ReactMethod fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Double) {}

  override fun onHostResume() { NativeEvents.attach(ctx) }
  override fun onHostPause() {}
  override fun onHostDestroy() {}

  override fun invalidate() {
    ctx.removeLifecycleEventListener(this)
    NativeEvents.detach(ctx)
    super.invalidate()
  }

  private fun posted(v: Boolean) = Arguments.createMap().apply { putBoolean("posted", v) }

  companion object { const val NAME = "KokonadaBackground" }
}
