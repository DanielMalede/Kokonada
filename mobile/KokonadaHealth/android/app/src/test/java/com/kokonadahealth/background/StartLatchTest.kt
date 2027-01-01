package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * C1 (compliance review of #381): startSetService answers "started" only after the service really entered the
 * foreground; startForeground can still throw inside the service, which is "not_allowed". One answer per start,
 * exactly once; a start that the timeout or a teardown already answered and that then comes up is LATE, and the
 * service must stop itself, since JS was told it did not start.
 */
class StartLatchTest {
  private val answers = mutableListOf<String>()

  @Test fun theServiceComingUp_answersStarted_once() {
    val l = StartLatch()
    val id = l.begin { answers += it }
    assertEquals(Settle.SETTLED, l.settle(id, "started"))
    assertEquals(Settle.LATE, l.settle(id, "started"))
    assertEquals(listOf("started"), answers)
  }

  @Test fun startForegroundThrowing_answersNotAllowed() {
    val l = StartLatch()
    val id = l.begin { answers += it }
    assertEquals(Settle.SETTLED, l.settle(id, "not_allowed"))
    assertEquals(listOf("not_allowed"), answers)
  }

  @Test fun theTimeoutFirst_answersNotAllowed_andALaterComingUpIsLate() {
    val l = StartLatch()
    val id = l.begin { answers += it }
    assertEquals(Settle.SETTLED, l.settle(id, "not_allowed")) // the timeout
    assertEquals(Settle.LATE, l.settle(id, "started"))        // the service came up after all: it must stop
    assertEquals(listOf("not_allowed"), answers)
  }

  @Test fun aTeardownWhilePending_answersNotAllowed_andTheStartIsLate() {
    val l = StartLatch()
    val id = l.begin { answers += it }
    l.cancel()
    assertEquals(listOf("not_allowed"), answers)
    assertEquals(Settle.LATE, l.settle(id, "started"))
    l.cancel() // nothing pending: no second answer
    assertEquals(listOf("not_allowed"), answers)
  }

  @Test fun aSecondStart_answersTheFirstNotAllowed_andTheFirstsServiceIsStale() {
    val l = StartLatch()
    val first = mutableListOf<String>()
    val a = l.begin { first += it }
    val b = l.begin { answers += it }
    assertEquals(listOf("not_allowed"), first)
    assertEquals(Settle.STALE, l.settle(a, "started"))
    assertEquals(Settle.SETTLED, l.settle(b, "started"))
    assertEquals(listOf("started"), answers)
  }

  @Test fun anUnknownAttempt_isStale() {
    val l = StartLatch()
    assertEquals(Settle.STALE, l.settle(99L, "started"))
  }
}
