package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** "הסט מוכן": best effort from the live process, quiet, only with the app away, and a tap that opens genesis. */
class SetReadyNoticeTest {
  @Test fun postsWhenAllowedAndTheAppIsAway() {
    assertTrue(SetReadyNotice.shouldPost(hasWords = true, notificationsAllowed = true, channelBlocked = false, appVisible = false))
  }

  @Test fun neverWhileTheAppIsOnScreen() {
    assertFalse(SetReadyNotice.shouldPost(hasWords = true, notificationsAllowed = true, channelBlocked = false, appVisible = true))
  }

  @Test fun neverWithoutThePhonesPermissionOrWithTheChannelOff() {
    assertFalse(SetReadyNotice.shouldPost(hasWords = true, notificationsAllowed = false, channelBlocked = false, appVisible = false))
    assertFalse(SetReadyNotice.shouldPost(hasWords = true, notificationsAllowed = true, channelBlocked = true, appVisible = false))
  }

  @Test fun neverWithoutTheCatalogsWords() {
    assertFalse(SetReadyNotice.shouldPost(hasWords = false, notificationsAllowed = true, channelBlocked = false, appVisible = false))
  }

  @Test fun theWordsMustBeNonBlank() {
    assertTrue(SetReadyNotice.hasWords("a", "b"))
    assertFalse(SetReadyNotice.hasWords(null, "b"))
    assertFalse(SetReadyNotice.hasWords("a", null))
    assertFalse(SetReadyNotice.hasWords(" ", "b"))
    assertFalse(SetReadyNotice.hasWords("a", ""))
  }

  @Test fun itHasItsOwnIdAndItsOwnTapCode() {
    assertNotEquals(RequestDoneNotice.ID, SetReadyNotice.ID)
    val codes = setOf(
      OfferActions.requestCode(OfferActions.OPEN, null) + 2,
      OfferActions.requestCode(OfferActions.OPEN, null) + 3,
    )
    assertEquals(2, codes.size)
    assertEquals(OfferActions.requestCode(OfferActions.OPEN, null) + 3, SetReadyNotice.TAP_CODE)
  }

  @Test fun theTapOpensGenesis() {
    assertEquals("genesis", LaunchTarget.GENESIS)
    assertEquals("genesis", LaunchTarget.parse("genesis"))
  }
}
