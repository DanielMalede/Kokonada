package com.kokonadahealth.background

import android.app.PendingIntent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-01 actions: com.kokonadahealth.action.OFFER_ACCEPT, .OFFER_KEEP, .STOP_OFFERS (and .MATCH_BODY, BE-414),
 * immutable PendingIntents carrying only setId and offerId, never setAuthenticationRequired (answerable from
 * the lock screen, owner ruling 17.12).
 */
class OfferActionsTest {
  @Test fun actionNamesAreTheContracts() {
    assertEquals("com.kokonadahealth.action.OFFER_ACCEPT", OfferActions.OFFER_ACCEPT)
    assertEquals("com.kokonadahealth.action.OFFER_KEEP", OfferActions.OFFER_KEEP)
    assertEquals("com.kokonadahealth.action.STOP_OFFERS", OfferActions.STOP_OFFERS)
    assertEquals("com.kokonadahealth.action.MATCH_BODY", OfferActions.MATCH_BODY)
    assertEquals("com.kokonadahealth.action.OPEN", OfferActions.OPEN)
    assertEquals("com.kokonadahealth.action.REMINDER_OFF", OfferActions.REMINDER_OFF)
  }

  @Test fun pendingIntentsAreImmutable_andNeverMutable() {
    val flags = OfferActions.pendingIntentFlags()
    assertTrue(flags and PendingIntent.FLAG_IMMUTABLE != 0)
    assertEquals(0, flags and PendingIntent.FLAG_MUTABLE)
  }

  @Test fun extrasAreOnlySetIdAndOfferId() {
    assertEquals(mapOf("setId" to "s1", "offerId" to "o1"), OfferActions.extras("s1", "o1"))
    assertEquals(mapOf("setId" to "s1"), OfferActions.extras("s1", null))
  }

  @Test fun eachActionAndOfferGetsItsOwnRequestCode_soOneNeverReplacesAnother() {
    val codes = listOf(OfferActions.OFFER_ACCEPT, OfferActions.OFFER_KEEP, OfferActions.STOP_OFFERS, OfferActions.MATCH_BODY, OfferActions.OPEN, OfferActions.REMINDER_OFF)
      .map { OfferActions.requestCode(it, "o1") }
    assertEquals(codes.size, codes.toSet().size)
  }

  @Test fun answerAcceptsOnlyTheTwoOfferActions() {
    assertEquals(true, OfferActions.acceptOf(OfferActions.OFFER_ACCEPT))
    assertEquals(false, OfferActions.acceptOf(OfferActions.OFFER_KEEP))
    assertEquals(null, OfferActions.acceptOf(OfferActions.STOP_OFFERS))
    assertEquals(null, OfferActions.acceptOf(OfferActions.OPEN))
    assertEquals(null, OfferActions.acceptOf(OfferActions.REMINDER_OFF))
    assertEquals(null, OfferActions.acceptOf("com.example.SPOOF"))
  }
}
