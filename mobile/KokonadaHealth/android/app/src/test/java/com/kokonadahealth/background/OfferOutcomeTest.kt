package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** MB-722 (RA-B6) and MB-723 (RA-B12): what the notification shows after an answer and after a refused "shown". */
class OfferOutcomeTest {
  private val offer = NotifState.Offer("o1", "softer", false)

  private fun after(status: Int, accepted: Boolean = true, appliesFrom: String? = null, now: NotifState = offer) =
    OfferOutcome.afterAnswer(now, "o1", status, accepted, appliesFrom)

  @Test fun anAnswerThatNeverReachedTheServer_keepsTheOffer_soItCanBeTappedAgain() {
    for (status in listOf(-1, 408, 429, 500, 502, 503)) assertEquals("status $status", offer, after(status))
  }

  @Test fun theServersOwnWord_takesTheOfferDown() {
    assertEquals(NotifState.Answered("next"), after(200, appliesFrom = "next"))
    assertEquals(NotifState.Answered(null), after(200, accepted = false, appliesFrom = "next"))
    assertEquals(NotifState.Expired, after(410))
    assertEquals(NotifState.Idle, after(409))
  }

  @Test fun aRefusalThatCannotChange_doesNotLeaveADeadButton() {
    for (status in listOf(400, 401, 403, 404)) assertEquals("status $status", NotifState.Expired, after(status))
  }

  @Test fun aLateAnswer_neverTouchesAnotherOfferOrTheStrapsLine() {
    val next = NotifState.Offer("o2", "livelier", true)
    assertEquals(next, after(200, now = next))
    assertEquals(NotifState.Continues, after(-1, now = NotifState.Continues))
  }

  @Test fun theSameAnswer_carriesTheSameKey_andTheOtherAnswerAnother() {
    val key = OfferOutcome.idemKey("s1", "o1", true)
    assertEquals(key, OfferOutcome.idemKey("s1", "o1", true))
    assertNotEquals(key, OfferOutcome.idemKey("s1", "o1", false))
    assertNotEquals(key, OfferOutcome.idemKey("s1", "o2", true))
    assertTrue(key.length in 1..100) // H-21's limit
  }

  @Test fun theAnswerTheServerHolds_winsOverTheTap() {
    // A lost reply to "yes", then "no": the server answers the first one again (duplicate), and that is what holds.
    assertTrue(OfferOutcome.held("""{"accept":true,"appliesFrom":"next","duplicate":true}""", asked = false))
    assertFalse(OfferOutcome.held("""{"accept":false,"appliesFrom":null}""", asked = true))
    assertTrue(OfferOutcome.held("not json", asked = true))
    assertFalse(OfferOutcome.held(null, asked = false))
  }

  @Test fun shownRefusedAsExpired_changesTheOffer_onlyWhileTheServiceRuns() {
    assertEquals(NotifState.Expired, OfferOutcome.afterShown(410, running = true, now = offer, offerId = "o1"))
    assertNull(OfferOutcome.afterShown(410, running = false, now = offer, offerId = "o1"))
    assertNull(OfferOutcome.afterShown(410, running = true, now = NotifState.Offer("o2", "softer", false), offerId = "o1"))
    assertNull(OfferOutcome.afterShown(-1, running = true, now = offer, offerId = "o1"))
  }
}
