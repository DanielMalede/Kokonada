package com.kokonadahealth.background

/**
 * Whether the associated strap's link is down for good (compliance review of #381, C2; Play's foreground-service
 * policy). The connectedDevice service is justified by the strap's heart-rate stream only: when the strap's link
 * drops and is still down after [GRACE_MS] (read from the real GATT state at that moment), the service stops. A
 * reconnect inside the grace keeps it. Other devices' links never count.
 *
 * RA-18: a strap that never connected after the service started has its own, longer window ([START_GRACE_MS]: the
 * phone may still be finding it) and its own stop reason ([SetLifetime.STRAP_NEVER_CONNECTED]); neither is in
 * contract N-01 (TASKS row to amend it). A strap that connected and then dropped has [GRACE_MS] and 'system'.
 */
class StrapLink {
  private var lostSince: Long? = null
  private var neverConnected = false
  private var check = 0L

  /** The link of [address] dropped; a check token when it is the strap, to pass to [shouldStop] after the grace. */
  @Synchronized fun disconnected(address: String?, associated: Collection<String>, now: Long): Long? {
    if (!isStrap(address, associated)) return null
    if (lostSince == null) { lostSince = now; neverConnected = false }
    return ++check
  }

  /**
   * The service came up (RA-6): the grace starts now, because a strap that never connected sends no
   * ACL_DISCONNECTED, and nothing else would ever end the service. A check token to pass to [shouldStop] after
   * the grace; null when there is no association or the strap is already connected (read from its GATT state).
   */
  @Synchronized fun armed(now: Long, hasAssociation: Boolean, gattConnected: Boolean): Long? {
    if (!hasAssociation) return null
    if (gattConnected) { lostSince = null; return null }
    if (lostSince == null) { lostSince = now; neverConnected = true }
    return ++check
  }

  @Synchronized fun connected(address: String?, associated: Collection<String>) {
    if (isStrap(address, associated)) lostSince = null
  }

  /** How long the current window is: the start window until the strap connected once, the drop grace after. */
  private fun window() = if (neverConnected) START_GRACE_MS else GRACE_MS

  /** The delay for the timer of the check just issued: the window left (it never ends before [window] is up). */
  @Synchronized fun delayMs(now: Long): Long {
    val since = lostSince ?: return window()
    return if (neverConnected) maxOf(0L, since + window() - now) else GRACE_MS
  }

  /** The reason to report when [shouldStop] said stop. */
  @Synchronized fun stopReason(): String = if (neverConnected) SetLifetime.STRAP_NEVER_CONNECTED else SetLifetime.STRAP_LOST

  @Synchronized fun shouldStop(token: Long, now: Long, gattConnected: Boolean): Boolean {
    val since = lostSince ?: return false
    if (token != check) return false
    if (gattConnected) { lostSince = null; return false }
    return now - since >= window()
  }

  companion object {
    /** The grace after a drop of a link that was up. */
    const val GRACE_MS = 30_000L

    /** RA-18: the window after the service started with the strap not yet connected. */
    const val START_GRACE_MS = 60_000L
    fun isStrap(address: String?, associated: Collection<String>): Boolean =
      address != null && associated.any { it.equals(address, ignoreCase = true) }
  }
}

/** C2: the set's pause stops the service as the user's ('user'); the strap lost stops it as the system's. */
object SetLifetime {
  const val PAUSED = "user"
  const val STRAP_LOST = "system"

  /** RA-18: the strap never connected after the service started (not in contract N-01 yet). */
  const val STRAP_NEVER_CONNECTED = "strap_never_connected"

  /** The stop reason when `playing` changes, or null when the service keeps running (or is not running). */
  fun onPlaying(playing: Boolean, running: Boolean): String? = if (!playing && running) PAUSED else null

  /**
   * RA-14: the service was destroyed while it still counted as running (a crash, a kill, a background limit):
   * JS hears a system stop, once. A service that already stopped through [onPlaying] or a stop said it itself.
   */
  fun onDestroyed(running: Boolean): String? = if (running) STRAP_LOST else null
}
