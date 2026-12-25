package com.kokonadahealth.signals

enum class PauseCause(val wire: String) { CALL("call"), EAR("ear"), APP("app") }

/**
 * Why the music stopped, from three things Android tells every app without a permission: the audio mode (a call), the
 * "becoming noisy" broadcast (headphones out) and how many media players are active on the phone, with no word on whose.
 * A cause is told only when its own signal came around the pause; otherwise the answer is null and the screen says
 * "stopped outside Kokonada". Held in memory for the set being watched, and nowhere else. Times are elapsedRealtime ms.
 */
class PauseSignals {
  private var inCall = false
  private var callAt: Long? = null
  private var noisyAt: Long? = null
  private var players = 0
  private var roseAt: Long? = null

  /** A new watch: what is already going on (a call, another app's sound) began before it and is no cause. */
  @Synchronized fun begin(mode: Int, active: Int) {
    inCall = isCall(mode)
    players = active
    callAt = null
    noisyAt = null
    roseAt = null
  }

  @Synchronized fun onMode(mode: Int, at: Long) {
    val now = isCall(mode)
    if (now && !inCall) callAt = at
    inCall = now
  }

  @Synchronized fun onNoisy(at: Long) { noisyAt = at }

  /** The active media players now; answers whether the phone went from silent to sounding or back. */
  @Synchronized fun onPlayers(active: Int, at: Long): Boolean {
    val was = players
    players = active
    if (active > was) roseAt = at
    return (was > 0) != (active > 0)
  }

  @Synchronized fun sounding(): Boolean = players > 0

  @Synchronized fun cause(pausedAt: Long, now: Long): PauseCause? = when {
    around(callAt, pausedAt - BEFORE_MS, now) -> PauseCause.CALL
    around(noisyAt, pausedAt - BEFORE_MS, now) -> PauseCause.EAR
    // A player that started just before or after the pause and still plays: another app's, since the music is paused.
    players > 0 && around(roseAt, pausedAt - APP_BEFORE_MS, now) -> PauseCause.APP
    else -> null
  }

  private fun around(t: Long?, from: Long, to: Long) = t != null && t in from..to

  companion object {
    /** The pause is reported after its cause, by this much at most. */
    const val BEFORE_MS = 3_000L
    /** Shorter for a player: the music's own next song starts one too. */
    const val APP_BEFORE_MS = 1_000L

    /** AudioManager MODE_RINGTONE (1), IN_CALL (2), IN_COMMUNICATION (3), CALL_SCREENING (4) and the two redirects (5, 6). */
    fun isCall(mode: Int) = mode in 1..6
  }
}
