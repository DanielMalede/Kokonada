package com.kokonadahealth.background

/** Where an offer was seen (H-20 `surface`): the notification shade, or the lock screen. */
enum class Surface(val wire: String) { NOTIF("notif"), LOCK("lock") }

data class VisibilityInput(
  val notificationsEnabled: Boolean,
  val channelBlocked: Boolean,
  val interactive: Boolean,
  val keyguardLocked: Boolean,
  val serviceRunning: Boolean,
  val offersStopped: Boolean,
  val appLockOn: Boolean,
)

sealed interface Visibility {
  data class Shown(val surface: Surface) : Visibility
  /** Every condition holds but the screen is off: report it when the screen turns on, if still posted. */
  data object WaitForScreen : Visibility
  data object Never : Visibility
}

/**
 * ADR-0022 §3, N-01: the native layer is the only reporter of an offer shown on the notification or the lock
 * screen. Shown = posted on an enabled, unblocked channel while the screen is interactive, the service running,
 * offers not stopped and Kokonada lock off. `lock` when the keyguard is locked, else `notif`.
 */
object OfferVisibility {
  fun decide(i: VisibilityInput): Visibility = when {
    !i.serviceRunning || i.offersStopped || i.appLockOn || !i.notificationsEnabled || i.channelBlocked -> Visibility.Never
    !i.interactive -> Visibility.WaitForScreen
    else -> Visibility.Shown(if (i.keyguardLocked) Surface.LOCK else Surface.NOTIF)
  }
}
