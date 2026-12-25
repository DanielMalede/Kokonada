package com.kokonadahealth.background

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.lang.ref.WeakReference

/**
 * Events to JS through RCTDeviceEventEmitter (the facades listen with DeviceEventEmitter, src/native). The
 * service, the receiver and the outbox worker run with the JS host paused or gone; they emit only while a
 * React instance is active and drop the event otherwise (the server holds the truth: H-03, the outbox list).
 */
object NativeEvents {
  @Volatile private var context: WeakReference<ReactApplicationContext>? = null

  fun attach(ctx: ReactApplicationContext) { context = WeakReference(ctx) }

  fun detach(ctx: ReactApplicationContext) { if (context?.get() === ctx) context = null }

  /** The React context while its instance runs JS; null when there is none. */
  fun activeContext(): ReactApplicationContext? = context?.get()?.takeIf { it.hasActiveReactInstance() }

  fun emit(name: String, payload: Map<String, Any?>) {
    val ctx = activeContext() ?: return
    val map = Arguments.createMap()
    for ((k, v) in payload) when (v) {
      null -> map.putNull(k)
      is Boolean -> map.putBoolean(k, v)
      is Int -> map.putInt(k, v)
      is Number -> map.putDouble(k, v.toDouble())
      else -> map.putString(k, v.toString())
    }
    runCatching { ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(name, map) }
  }
}
