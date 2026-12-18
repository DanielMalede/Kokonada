package com.kokonadahealth.background

/** What BackgroundModule.startSetService knows when JS asks for the set's foreground service. */
data class StartInput(
  val configValid: Boolean,
  val hasAssociation: Boolean,
  val sdkInt: Int,
  val bluetoothConnectGranted: Boolean,
  val appVisible: Boolean,
)

enum class StartDecision(val wire: String) { START("started"), NOT_ALLOWED("not_allowed"), NO_STRAP("no_strap") }

/**
 * N-01's start rule. Type connectedDevice needs BLUETOOTH_CONNECT granted at runtime on API 31+ (Android 14
 * enforces it; the permission does not exist below 31). A CompanionDeviceManager association grants no runtime
 * permission and is not the prerequisite (compliance review of #381, C1); it is required because the BLE feed
 * connects only to the associated strap (R-08), so without one there is nothing to keep alive. Android 12+
 * refuses a background start, so the app must be visible.
 */
object SetStartGate {
  private const val API_BLUETOOTH_CONNECT = 31

  /**
   * The start config is usable: texts, a set id, and an API base that follows the outbox's rule (security review
   * of #381, F4: the service sends the offer token there), https, or http in a debug build only.
   */
  fun configValid(textsOk: Boolean, setId: String?, apiBase: String?, debug: Boolean): Boolean =
    textsOk && !setId.isNullOrEmpty() && com.kokonadahealth.outbox.ApiBasePolicy.allowed(apiBase, debug)

  fun decide(i: StartInput): StartDecision = when {
    !i.configValid -> StartDecision.NOT_ALLOWED
    !i.hasAssociation -> StartDecision.NO_STRAP
    i.sdkInt >= API_BLUETOOTH_CONNECT && !i.bluetoothConnectGranted -> StartDecision.NOT_ALLOWED
    !i.appVisible -> StartDecision.NOT_ALLOWED
    else -> StartDecision.START
  }
}
