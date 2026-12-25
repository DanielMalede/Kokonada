package com.kokonadahealth.signals

/** The mark the app leaves with Android while a set plays (ActivityManager.setProcessStateSummary); it comes back with the exit. */
val SET_PLAYS = byteArrayOf(1)

/** One of Android's records of how a run of the app ended, newest first. */
class LastExit(val process: String?, val reason: Int, val status: Int, val importance: Int, val state: ByteArray?)

/**
 * Why the last run ended: "system" (Android stopped it in the background), "user" (the person closed it), "crash", or null
 * when the reason says neither. Told only when that run ended with a set playing, so an older cut is never told again.
 * The numbers are ApplicationExitInfo's REASON_* and ActivityManager's IMPORTANCE_* (API 30).
 */
object ExitCause {
  private const val SIGNALED = 2
  private const val SIGKILL = 9
  private const val IMPORTANCE_FOREGROUND = 100

  fun of(exits: List<LastExit>, mainProcess: String): String? {
    val e = exits.firstOrNull { it.process == mainProcess } ?: return null
    if (e.state == null || !e.state.contentEquals(SET_PLAYS)) return null
    return when (e.reason) {
      3, 9, 13, 14 -> background(e) // LOW_MEMORY, EXCESSIVE_RESOURCE_USAGE, OTHER, FREEZER
      SIGNALED -> if (e.status == SIGKILL) background(e) else null // how a phone that does not report low memory says it
      10, 11 -> "user" // USER_REQUESTED (swiped away, force stopped), USER_STOPPED
      4, 5, 6, 7 -> "crash" // CRASH, CRASH_NATIVE, ANR, INITIALIZATION_FAILURE
      else -> null // unknown, its own exit, a permission change, an update
    }
  }

  private fun background(e: LastExit): String? = if (e.importance > IMPORTANCE_FOREGROUND) "system" else null
}
