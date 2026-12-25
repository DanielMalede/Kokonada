package com.kokonadahealth.power

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.PowerManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * "KokonadaPower" (src/native/power.ts, UI-773 / UI-705): whether the phone is in battery saver, so the app can
 * quiet its own motion. `isPowerSave()` and the event `powerSaveChanged { on }`, from PowerManager. No permission,
 * no other power data (no level, no charging state), nothing logged.
 */
class PowerModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val pm = ctx.getSystemService(PowerManager::class.java)
  private var last: Boolean? = null

  private val receiver = object : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { tell(saving()) }
  }

  override fun getName() = NAME

  override fun initialize() {
    super.initialize()
    runCatching { ctx.registerReceiver(receiver, IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED)) }
  }

  override fun invalidate() {
    runCatching { ctx.unregisterReceiver(receiver) }
    super.invalidate()
  }

  @ReactMethod
  fun isPowerSave(promise: Promise) {
    if (pm == null) return promise.reject("unsupported", "no power service") // JS then tells nothing: counts as not saving
    promise.resolve(saving())
  }

  // NativeEventEmitter's bookkeeping on Android; the facade listens through DeviceEventEmitter.
  @ReactMethod fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {}
  @ReactMethod fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Double) {}

  private fun saving(): Boolean = pm?.isPowerSaveMode == true

  @Synchronized private fun tell(on: Boolean) {
    if (last == on || !ctx.hasActiveReactInstance()) return
    last = on
    runCatching {
      ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("powerSaveChanged", Arguments.createMap().apply { putBoolean("on", on) })
    }
  }

  companion object { const val NAME = "KokonadaPower" }
}
