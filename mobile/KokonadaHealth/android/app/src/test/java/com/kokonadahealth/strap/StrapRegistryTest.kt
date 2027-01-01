package com.kokonadahealth.strap

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * N-05: below API 33 CompanionDeviceManager names an association by its MAC address only, so the module hands
 * JS a stable number per address and keeps the map. Numbers are never reused, and the map round-trips through
 * its stored form. The picker filters on the Heart Rate Service, 0x180D (DEC-211: any heart-rate device).
 */
class StrapRegistryTest {
  @Test fun theHeartRateService() {
    assertEquals("0000180d-0000-1000-8000-00805f9b34fb", StrapRegistry.HR_SERVICE_UUID)
  }

  @Test fun stableIds_perAddress_caseInsensitive_neverReused() {
    val r = StrapRegistry()
    val a = r.idFor("AA:BB:CC:DD:EE:01")
    assertEquals(a, r.idFor("aa:bb:cc:dd:ee:01"))
    val b = r.idFor("AA:BB:CC:DD:EE:02")
    r.forget(a)
    val c = r.idFor("AA:BB:CC:DD:EE:03")
    assertEquals(listOf(1, 2, 3), listOf(a, b, c))
    assertNull(r.addressOf(a))
    assertEquals("AA:BB:CC:DD:EE:02", r.addressOf(b))
  }

  @Test fun roundTripsThroughItsStoredForm() {
    val r = StrapRegistry()
    r.idFor("AA:BB:CC:DD:EE:01"); r.idFor("AA:BB:CC:DD:EE:02")
    val again = StrapRegistry.parse(r.serialize())
    assertEquals("AA:BB:CC:DD:EE:02", again.addressOf(2))
    assertEquals(3, again.idFor("AA:BB:CC:DD:EE:09"))
    assertEquals(0, StrapRegistry.parse("garbage").ids().size)
  }

  @Test fun retain_dropsAddressesTheSystemNoLongerHolds() {
    val r = StrapRegistry()
    r.idFor("AA:BB:CC:DD:EE:01"); r.idFor("AA:BB:CC:DD:EE:02")
    r.retain(listOf("aa:bb:cc:dd:ee:02"))
    assertEquals(listOf(2), r.ids())
  }
}
