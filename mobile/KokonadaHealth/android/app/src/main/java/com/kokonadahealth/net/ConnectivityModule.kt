package com.kokonadahealth.net

import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * "KokonadaConnectivity" (src/native/connectivity.ts, MB-548): `isOnline()`, `isCaptivePortal()` (UI-1159) and the event `connectivityChanged
 * { online }`. JavaScript cannot tell "no connection" from "the server does not answer"; Android can. Uses the
 * default network's capabilities only (ACCESS_NETWORK_STATE, a normal permission); no network name, address or
 * type leaves this class, and nothing is logged.
 */
class ConnectivityModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val cm = ctx.getSystemService(ConnectivityManager::class.java)
  private var last: Boolean? = null

  private val callback = object : ConnectivityManager.NetworkCallback() {
    override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) = tell(offers(caps))
    override fun onLost(network: Network) {
      val active = cm?.activeNetwork
      tell(ConnectivityPolicy.afterLost(active == null || active == network, currentOnline()))
    }
  }

  override fun getName() = NAME

  override fun initialize() {
    super.initialize()
    runCatching { cm?.registerDefaultNetworkCallback(callback) }
  }

  override fun invalidate() {
    runCatching { cm?.unregisterNetworkCallback(callback) }
    super.invalidate()
  }

  @ReactMethod
  fun isOnline(promise: Promise) {
    if (cm == null) return promise.reject("unsupported", "no connectivity service") // JS then tells nothing: counts as connected
    promise.resolve(currentOnline())
  }

  /** UI-1159: whether the default network has a sign-in page, by Android's own flag (the down screen's captive-portal variant). */
  @ReactMethod
  fun isCaptivePortal(promise: Promise) {
    val m = cm ?: return promise.reject("unsupported", "no connectivity service") // JS then cannot tell: no captive screen
    val caps = m.activeNetwork?.let { m.getNetworkCapabilities(it) }
    promise.resolve(ConnectivityPolicy.captive(
      caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_CAPTIVE_PORTAL) == true,
      caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true,
    ))
  }

  // NativeEventEmitter's bookkeeping on Android; the facade listens through DeviceEventEmitter.
  @ReactMethod fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {}
  @ReactMethod fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Double) {}

  private fun currentOnline(): Boolean {
    val m = cm ?: return false
    val n = m.activeNetwork ?: return false
    return offers(m.getNetworkCapabilities(n))
  }

  private fun offers(caps: NetworkCapabilities?): Boolean = ConnectivityPolicy.online(
    caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true,
    caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true,
  )

  @Synchronized private fun tell(online: Boolean) {
    if (last == online || !ctx.hasActiveReactInstance()) return
    last = online
    runCatching {
      ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("connectivityChanged", Arguments.createMap().apply { putBoolean("online", online) })
    }
  }

  companion object { const val NAME = "KokonadaConnectivity" }
}
