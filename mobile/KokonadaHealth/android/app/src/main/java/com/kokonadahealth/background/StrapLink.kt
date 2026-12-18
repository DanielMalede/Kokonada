package com.kokonadahealth.background

/**
 * Whether the associated strap's link is down for good (compliance review of #381, C2; Play's foreground-service
 * policy). The connectedDevice service is justified by the strap's heart-rate stream only: when the strap's link
 * drops and is still down after [GRACE_MS] (read from the real GATT state at that moment), the service stops. A
 * reconnect inside the grace keeps it. Other devices' links never count.
 */
class StrapLink {
  private var lostSince: Long? = null
  private var check = 0L

  /** The link of [address] dropped; a check token when it is the strap, to pass to [shouldStop] after the grace. */
  @Synchronized fun disconnected(address: String?, associated: Collection<String>, now: Long): Long? {
    if (!isStrap(address, associated)) return null
    if (lostSince == null) lostSince = now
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
    if (lostSince == null) lostSince = now
    return ++check
  }

  @Synchronized fun connected(address: String?, associated: Collection<String>) {
    if (isStrap(address, associated)) lostSince = null
  }

  @Synchronized fun shouldStop(token: Long, now: Long, gattConnected: Boolean): Boolean {
    val since = lostSince ?: return false
    if (token != check) return false
    if (gattConnected) { lostSince = null; return false }
    return now - since >= GRACE_MS
  }

  companion object {
    const val GRACE_MS = 30_000L
    fun isStrap(address: String?, associated: Collection<String>): Boolean =
      address != null && associated.any { it.equals(address, ignoreCase = true) }
  }
}

/** C2: the set's pause stops the service as the user's ('user'); the strap lost stops it as the system's. */
object SetLifetime {
  const val PAUSED = "user"
  const val STRAP_LOST = "system"

  /** The stop reason when `playing` changes, or null when the service keeps running (or is not running). */
  fun onPlaying(playing: Boolean, running: Boolean): String? = if (!playing && running) PAUSED else null

  /**
   * RA-14: the service was destroyed while it still counted as running (a crash, a kill, a background limit):
   * JS hears a system stop, once. A service that already stopped through [onPlaying] or a stop said it itself.
   */
  fun onDestroyed(running: Boolean): String? = if (running) STRAP_LOST else null
}
