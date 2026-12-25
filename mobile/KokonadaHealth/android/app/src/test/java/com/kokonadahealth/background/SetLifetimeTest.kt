package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * C2 (compliance review of #381): the service runs only while the set plays with the strap. A pause stops it (a
 * resume starts it again from the visible app); the set's end goes through stopSetService. serviceStopped keeps
 * the contract's reasons: the user's pause is 'user', the strap lost is 'system'.
 */
class SetLifetimeTest {
  @Test fun pausingARunningSet_stopsTheService_asTheUsers() {
    assertEquals("user", SetLifetime.onPlaying(playing = false, running = true))
  }

  @Test fun pausingWhenNotRunning_hasNothingToStop() {
    assertNull(SetLifetime.onPlaying(playing = false, running = false))
  }

  @Test fun playing_neverStopsIt() {
    assertNull(SetLifetime.onPlaying(playing = true, running = true))
  }

  @Test fun theStrapLost_isTheSystems() {
    assertEquals("system", SetLifetime.STRAP_LOST)
  }

  // RA-18: a strap that never connected after the start is told apart from one whose link dropped.
  @Test fun aStrapThatNeverConnected_hasItsOwnReason() {
    assertEquals("strap_never_connected", SetLifetime.STRAP_NEVER_CONNECTED)
  }

  // RA-14: the system destroying a running service (a crash, a kill, the background limits) is a stop JS must
  // hear about, or its set keeps believing the feed is held. A service that already stopped says nothing twice.
  @Test fun theSystemDestroyingARunningService_isReportedAsTheSystems() {
    assertEquals("system", SetLifetime.onDestroyed(running = true))
  }

  @Test fun destroyedAfterAStop_saysNothingTwice() {
    assertNull(SetLifetime.onDestroyed(running = false))
  }
}
