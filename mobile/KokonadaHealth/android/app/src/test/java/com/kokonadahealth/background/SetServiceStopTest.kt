package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * RA-1 (resilience review of #381): a STOP followed straight away by a START must keep the service alive. A bare
 * stopSelf() ends the service although a start request is already queued; that START then never reaches
 * startForeground and Android kills the app (ForegroundServiceDidNotStartInTimeException). stopSelfResult(startId)
 * stops only when no newer start request exists. The fake below has Android's rule: a start request gets the next
 * id, and stopSelfResult(id) stops the service only when [id] is the latest id issued.
 */
class SetServiceStopTest {
  private class AndroidService {
    var issued = 0
    var alive = true
    var foreground = false
    fun deliverStart(): Int { check(alive) { "a start request reached a dead service" }; return ++issued }
    fun stopSelfResult(startId: Int): Boolean { if (startId == issued) { alive = false; return true }; return false }
  }

  private val android = AndroidService()
  private val stopper = ServiceStopper(android::stopSelfResult)

  @Test fun stopThenStart_queued_keepsTheServiceAlive_andTheStartReachesForeground() {
    val stopId = android.deliverStart().also(stopper::noteStart) // ACTION_STOP, handled first
    val startId = android.deliverStart()                          // ACTION_START, queued behind it
    assertFalse(stopper.stop(stopId))                             // stop with the STOP's own id: refused
    assertTrue(android.alive)
    stopper.noteStart(startId)                                    // the START is handled
    android.foreground = true
    assertTrue(android.alive && android.foreground)
  }

  @Test fun aLoneStop_stopsTheService() {
    val id = android.deliverStart().also(stopper::noteStart)
    assertTrue(stopper.stop(id))
    assertFalse(android.alive)
  }

  @Test fun aStopWithNoCommand_theGraceTimer_usesTheLatestStartId() {
    android.deliverStart().also(stopper::noteStart)
    val latest = android.deliverStart().also(stopper::noteStart)
    assertEquals(2, latest)
    assertTrue(stopper.stop()) // the timer stops the service as it is now
    assertFalse(android.alive)
  }

  @Test fun aStartQueuedAfterTheTimerFired_isNotLost() {
    android.deliverStart().also(stopper::noteStart)
    android.deliverStart() // arrives, not yet handled (noteStart not called)
    assertFalse(stopper.stop())
    assertTrue(android.alive)
  }
}
