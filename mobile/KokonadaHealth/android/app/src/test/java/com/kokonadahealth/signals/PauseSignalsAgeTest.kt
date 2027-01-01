package com.kokonadahealth.signals

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** RA-B16 (MB-745): the question can come long after the pause; only what happened around the pause is its cause. */
class PauseSignalsAgeTest {
  private val pausedAt = 10_000L
  private fun watching() = PauseSignals().apply { begin(0, 1) }

  @Test fun aCallThatStoppedTheMusic_isToldFortySecondsLater() {
    val s = watching()
    s.onMode(1, pausedAt - 200)
    s.onMode(0, pausedAt + 20_000)
    assertEquals(PauseCause.CALL, s.cause(pausedAt, pausedAt + 40_000))
  }

  @Test fun whatCameLongAfterThePause_isNotItsCause() {
    val s = watching()
    s.onPlayers(0, pausedAt)
    s.onMode(2, pausedAt + 600_000)
    s.onNoisy(pausedAt + 600_000)
    s.onPlayers(1, pausedAt + 600_000)
    assertNull(s.cause(pausedAt, pausedAt + 601_000))
  }

  @Test fun aLaterSignalOfTheSameKind_doesNotHideTheRealCause() {
    val s = watching()
    s.onMode(1, pausedAt - 200)
    s.onMode(0, pausedAt + 5_000)
    s.onMode(1, pausedAt + 60_000)
    assertEquals(PauseCause.CALL, s.cause(pausedAt, pausedAt + 61_000))
    val ear = watching()
    ear.onNoisy(pausedAt - 100)
    ear.onNoisy(pausedAt + 60_000)
    assertEquals(PauseCause.EAR, ear.cause(pausedAt, pausedAt + 61_000))
  }

  @Test fun aSignalReadAtTheUsualQuestion_stillCounts() {
    // Before API 31 the audio mode is read when the question is asked, a little over 1.5 s after the pause.
    val s = watching()
    s.onMode(2, pausedAt + 1_560)
    assertEquals(PauseCause.CALL, s.cause(pausedAt, pausedAt + 1_560))
  }
}
