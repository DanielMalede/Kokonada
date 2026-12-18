package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * C2 (compliance review of #381; Play's foreground-service policy: only as long as necessary): the connectedDevice
 * service is justified by the strap's heart-rate stream only, so it stops when the associated strap's link drops
 * and does not come back within a short grace (a BLE hiccup is not the end of a set). The verdict reads the real
 * GATT state at the end of the grace. Links of other devices (earbuds, a watch that is not the strap) never count.
 */
class StrapLinkTest {
  private val strap = "AA:BB:CC:DD:EE:01"
  private val associated = listOf(strap)
  private val g = StrapLink.GRACE_MS

  @Test fun theGraceIsShort_andPositive() {
    assertTrue(g in 1_000L..60_000L)
  }

  @Test fun ourStrapDropping_andStillDownAfterTheGrace_stops() {
    val s = StrapLink()
    val token = s.disconnected(strap, associated, now = 1_000)
    assertNotNull(token)
    assertTrue(s.shouldStop(token!!, now = 1_000 + g, gattConnected = false))
  }

  @Test fun theAddressMatchIgnoresCase() {
    val s = StrapLink()
    assertNotNull(s.disconnected(strap.lowercase(), associated, now = 0))
  }

  @Test fun beforeTheGraceEnds_itDoesNotStop() {
    val s = StrapLink()
    val token = s.disconnected(strap, associated, now = 0)!!
    assertFalse(s.shouldStop(token, now = g - 1, gattConnected = false))
  }

  @Test fun ourStrapComingBackWithinTheGrace_keepsTheService() {
    val s = StrapLink()
    val token = s.disconnected(strap, associated, now = 0)!!
    s.connected(strap, associated)
    assertFalse(s.shouldStop(token, now = g, gattConnected = false))
  }

  @Test fun gattConnectedAtTheCheck_keepsTheService_evenWithoutAConnectedBroadcast() {
    val s = StrapLink()
    val token = s.disconnected(strap, associated, now = 0)!!
    assertFalse(s.shouldStop(token, now = g, gattConnected = true))
    // and that check re-armed nothing: a later stale check stays quiet
    assertFalse(s.shouldStop(token, now = 10 * g, gattConnected = false))
  }

  @Test fun anotherDevice_neverCounts() {
    val s = StrapLink()
    assertNull(s.disconnected("11:22:33:44:55:66", associated, now = 0))
    assertNull(s.disconnected(null, associated, now = 0))
  }

  @Test fun aSecondDrop_replacesTheFirstCheck_andKeepsTheFirstDropTime() {
    val s = StrapLink()
    val first = s.disconnected(strap, associated, now = 0)!!
    val second = s.disconnected(strap, associated, now = 5_000)!!
    assertFalse(s.shouldStop(first, now = g, gattConnected = false)) // superseded
    assertTrue(s.shouldStop(second, now = g, gattConnected = false))  // measured from the first drop
  }

  @Test fun noAssociationLeft_noDropCounts() {
    assertNull(StrapLink().disconnected(strap, emptyList(), now = 0))
  }

  // RA-6: a strap that never connected after the service started must not hold the service for ever: the grace
  // is armed at start, since no ACL_DISCONNECTED will ever come for a link that never was.
  @Test fun neverConnectedAfterStart_stopsAfterTheGrace() {
    val s = StrapLink()
    val token = s.armed(now = 5_000, hasAssociation = true, gattConnected = false)
    assertNotNull(token)
    assertFalse(s.shouldStop(token!!, now = 5_000 + g - 1, gattConnected = false))
    assertTrue(s.shouldStop(token, now = 5_000 + g, gattConnected = false))
  }

  @Test fun connectedInsideTheGraceAfterStart_keepsRunning() {
    val s = StrapLink()
    val token = s.armed(now = 0, hasAssociation = true, gattConnected = false)!!
    s.connected(strap, associated) // ACL_CONNECTED clears it
    assertFalse(s.shouldStop(token, now = g, gattConnected = false))
  }

  @Test fun alreadyConnectedAtStart_armsNothing() {
    assertNull(StrapLink().armed(now = 0, hasAssociation = true, gattConnected = true))
  }

  @Test fun noAssociation_armsNothing() {
    assertNull(StrapLink().armed(now = 0, hasAssociation = false, gattConnected = false))
  }

  @Test fun gattConnectedAtTheCheckAfterStart_keepsRunning() {
    val s = StrapLink()
    val token = s.armed(now = 0, hasAssociation = true, gattConnected = false)!!
    assertFalse(s.shouldStop(token, now = g, gattConnected = true))
  }
}
