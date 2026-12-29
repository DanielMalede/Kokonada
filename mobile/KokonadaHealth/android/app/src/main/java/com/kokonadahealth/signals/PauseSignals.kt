package com.kokonadahealth.signals

enum class PauseCause(val wire: String) { CALL("call"), EAR("ear"), APP("app") }

/**
 * Why the music stopped, from three things Android tells every app without a permission: the audio mode (a call), the
 * "becoming noisy" broadcast (headphones out) and how many media players are active on the phone, with no word on whose.
 * A cause is told only when its own signal came around the pause; otherwise the answer is null and the screen says
 * "stopped outside Kokonada". The question can come long after the pause (a JS timer stands still while the app is away), so
 * the last few signals of each kind are kept, and one that came long after the pause is never its cause (MB-745).
 * Held in memory for the set being watched, and nowhere else. Times are elapsedRealtime ms.
 */
class PauseSignals {
  private var inCall = false
  private val calls = ArrayDeque<Long>()
  private val noisy = ArrayDeque<Long>()
  private var players = 0
  private var heard = false
  private val rises = ArrayDeque<Long>()

  /** A new watch: what is already going on (a call, another app's sound) began before it and is no cause. */
  @Synchronized fun begin(mode: Int, active: Int) {
    inCall = isCall(mode)
    players = active
    heard = active > 0
    calls.clear()
    noisy.clear()
    rises.clear()
  }

  @Synchronized fun onMode(mode: Int, at: Long) {
    val now = isCall(mode)
    if (now && !inCall) keep(calls, at)
    inCall = now
  }

  @Synchronized fun onNoisy(at: Long) { keep(noisy, at) }

  /** The active media players now; answers whether the phone went from silent to sounding or back. */
  @Synchronized fun onPlayers(active: Int, at: Long): Boolean {
    val was = players
    players = active
    if (active > was) keep(rises, at)
    if (active > 0) heard = true
    return (was > 0) != (active > 0)
  }

  @Synchronized fun sounding(): Boolean = players > 0

  /**
   * MB-857: a link to Spotify ended with `before` players active and SETTLE_MS later there are `now`: does music still sound? The
   * later reading decides. Null, not known: one of several players went, or none was heard in this set (it may not be listed).
   */
  @Synchronized fun soundAfter(before: Int, now: Int): Boolean? = when {
    now > 0 -> if (now < before) null else true
    heard -> false
    else -> null
  }

  @Synchronized fun cause(pausedAt: Long, now: Long): PauseCause? {
    val until = minOf(now, pausedAt + AFTER_MS)
    return when {
      around(calls, pausedAt - BEFORE_MS, until) -> PauseCause.CALL
      around(noisy, pausedAt - BEFORE_MS, until) -> PauseCause.EAR
      // A player that started just before or after the pause and still plays: another app's, since the music is paused.
      players > 0 && around(rises, pausedAt - APP_BEFORE_MS, until) -> PauseCause.APP
      else -> null
    }
  }

  private fun around(times: Collection<Long>, from: Long, to: Long) = times.any { it in from..to }

  private fun keep(times: ArrayDeque<Long>, at: Long) {
    if (times.size == KEPT) times.removeFirst()
    times.addLast(at)
  }

  companion object {
    /** A player that is gone may be counted a moment longer, and between two songs there is none. */
    const val SETTLE_MS = 2_000L
    /** The pause is reported after its cause, by this much at most. */
    const val BEFORE_MS = 3_000L
    /** Shorter for a player: the music's own next song starts one too. */
    const val APP_BEFORE_MS = 1_000L

    /** How late after the pause its cause may still be heard: the usual question comes 1.5 s after it and, before API 31, reads the mode itself. */
    const val AFTER_MS = 2_000L
    /** Signals kept of each kind: a phone that rings again and again must not push the pause's own one out. */
    private const val KEPT = 32

    /** AudioManager MODE_RINGTONE (1), IN_CALL (2), IN_COMMUNICATION (3), CALL_SCREENING (4) and the two redirects (5, 6). */
    fun isCall(mode: Int) = mode in 1..6
  }
}
