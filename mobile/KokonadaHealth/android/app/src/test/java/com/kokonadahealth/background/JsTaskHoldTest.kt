package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * MB-720 (RA-B2): React Native runs JS timers only while the activity is resumed or a headless task is active, so
 * the set's service holds one task for as long as it runs. The fake host has HeadlessJsTaskContext's rules: ids
 * grow, finishing an unknown id does nothing, and a host's tasks are its own.
 */
class JsTaskHoldTest {
  private class Host {
    var last = 0
    val active = mutableSetOf<Int>()
    var refuses = false
    fun start(): Int { check(!refuses) { "context destroyed" }; last++; active.add(last); return last }
  }

  private val hold = JsTaskHold<Host>(
    start = { it.start() },
    finish = { h, id -> h.active.remove(id) },
    running = { h, id -> id in h.active },
  )

  @Test fun aStart_holdsOneTask_untilTheRelease() {
    val host = Host()
    hold.hold(host)
    assertEquals(1, host.active.size)
    hold.release()
    assertTrue(host.active.isEmpty())
  }

  @Test fun aSecondSet_keepsTheSameTask_andOneReleaseEndsIt() {
    val host = Host()
    hold.hold(host)
    hold.hold(host)
    assertEquals(1, host.last)
    hold.release()
    assertTrue(host.active.isEmpty())
  }

  @Test fun aTaskThatEndedByItself_isStartedAgain() {
    val host = Host()
    hold.hold(host)
    host.active.clear()
    hold.hold(host)
    assertEquals(setOf(2), host.active)
  }

  @Test fun aReloadedJs_getsItsOwnTask_andTheOldOneEnds() {
    val old = Host()
    val now = Host()
    hold.hold(old)
    hold.hold(now)
    assertTrue(old.active.isEmpty())
    assertEquals(1, now.active.size)
    hold.release()
    assertTrue(now.active.isEmpty())
  }

  @Test fun noJs_orAHostThatRefuses_holdsNothing_andNeverThrows() {
    hold.hold(null)
    hold.release()
    val host = Host().apply { refuses = true }
    hold.hold(host)
    hold.release()
    host.refuses = false
    hold.hold(host)
    assertEquals(1, host.active.size)
  }

  @Test fun releasedTwice_finishesOnce() {
    val host = Host()
    hold.hold(host)
    hold.release()
    val other = host.start()
    hold.release()
    assertEquals(setOf(other), host.active)
  }
}
