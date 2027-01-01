package com.kokonadahealth.signals

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** MB-600: why the last run of the app ended, told only when a set was playing in it. */
class ExitCauseTest {
  private val app = "com.kokonadahealth"
  private val foreground = 100
  private val service = 125
  private val cached = 400
  private fun exit(reason: Int, importance: Int = cached, status: Int = 0, playing: Boolean = true, process: String = app) =
    LastExit(process, reason, status, importance, if (playing) SET_PLAYS else null)

  @Test fun androidStoppedItInTheBackground() {
    for (reason in listOf(3 /* low memory */, 9 /* too much use */, 13 /* other */, 14 /* freezer */)) {
      assertEquals("system", ExitCause.of(listOf(exit(reason)), app))
      assertEquals("system", ExitCause.of(listOf(exit(reason, importance = service)), app))
    }
    assertEquals("system", ExitCause.of(listOf(exit(2, status = 9)), app)) // SIGKILL: phones that do not report low memory
  }

  @Test fun inTheForegroundItIsNotABackgroundStop() = assertNull(ExitCause.of(listOf(exit(3, importance = foreground)), app))

  @Test fun thePersonStoppedIt() {
    for (reason in listOf(10, 11)) assertEquals("user", ExitCause.of(listOf(exit(reason)), app))
  }

  @Test fun itCrashedOrHung_whereverItWas() {
    for (reason in listOf(4, 5, 6, 7)) assertEquals("crash", ExitCause.of(listOf(exit(reason, importance = foreground)), app))
  }

  @Test fun anUnknownReasonSaysNothing() {
    for (reason in listOf(0, 1, 8 /* a permission changed */, 12, 15, 16 /* an update */, 99)) assertNull(ExitCause.of(listOf(exit(reason)), app))
    assertNull(ExitCause.of(listOf(exit(2, status = 11)), app))
    assertNull(ExitCause.of(emptyList(), app))
  }

  @Test fun onlyTheNewestExitOfTheAppItself_andOnlyWithASetPlaying() {
    assertNull(ExitCause.of(listOf(exit(3, playing = false)), app))
    assertNull(ExitCause.of(listOf(exit(10, playing = false), exit(3)), app)) // the set was cut a run earlier
    assertEquals("system", ExitCause.of(listOf(exit(4, process = "$app:other"), exit(3)), app))
  }
}
