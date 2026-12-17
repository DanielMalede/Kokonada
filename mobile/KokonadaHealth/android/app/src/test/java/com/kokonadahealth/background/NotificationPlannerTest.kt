package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-01, DEC-210: what the ongoing notification says and which buttons it carries. Every string comes from the
 * JS catalog (NotifTexts); the planner adds none. Under Kokonada lock: only texts.locked and the stop action.
 */
class NotificationPlannerTest {
  private val texts = NotifTexts(
    idle = "סט פעיל · אפשר לעצור את ההצעות מכאן.", locked = "סט פעיל.", stop = "לעצור את ההצעות",
    accept = "לעבור", keep = "להשאיר כך",
    offer = mapOf("softer" to "לפי הדופק: לעבור לשירים רכים יותר מהשיר הבא?", "livelier" to "L", "slower_rise" to "S"),
    lastOffer = "זו ההצעה האחרונה בסט הזה.",
    afterAccept = mapOf("next" to "מהשיר הבא.", "after_next" to "מהשיר שאחריו."),
    expired = "הסט ממשיך כמו שנבנה.",
    matchBody = null,
  )

  private fun actions(p: NotificationPlan) = p.actions.map { it.action }

  @Test fun idle_saysIdle_withOnlyTheStopAction() {
    val p = NotificationPlanner.plan(texts, NotifState.Idle, appLockOn = false)
    assertEquals(texts.idle, p.text)
    assertEquals(listOf(OfferActions.STOP_OFFERS), actions(p))
    assertEquals(texts.stop, p.actions.single().label)
  }

  @Test fun offer_saysTheOffer_withAcceptKeepAndStop_inThatOrder() {
    val p = NotificationPlanner.plan(texts, NotifState.Offer("o1", "softer", isLast = false), appLockOn = false)
    assertEquals(texts.offer["softer"], p.text)
    assertEquals(listOf(OfferActions.OFFER_ACCEPT, OfferActions.OFFER_KEEP, OfferActions.STOP_OFFERS), actions(p))
    assertEquals(listOf("לעבור", "להשאיר כך", "לעצור את ההצעות"), p.actions.map { it.label })
    assertEquals("o1", p.offerId)
  }

  @Test fun lastOffer_addsTheLastOfferLine() {
    val p = NotificationPlanner.plan(texts, NotifState.Offer("o2", "livelier", isLast = true), appLockOn = false)
    assertEquals("L\n" + texts.lastOffer, p.text)
  }

  @Test fun unknownDirection_isNotPosted() {
    assertNull(NotificationPlanner.planOrNull(texts, NotifState.Offer("o3", "sideways", isLast = false), appLockOn = false))
  }

  @Test fun underKokonadaLock_onlyTheLockedText_andOnlyStop_whateverTheState() {
    for (state in listOf(NotifState.Idle, NotifState.Offer("o1", "softer", false), NotifState.Answered("next"), NotifState.Expired)) {
      val p = NotificationPlanner.plan(texts, state, appLockOn = true)
      assertEquals("סט פעיל.", p.text)
      assertEquals(listOf(OfferActions.STOP_OFFERS), actions(p))
      assertNull(p.offerId)
    }
  }

  @Test fun afterAccept_andExpired_sayTheirLine_withOnlyStop() {
    assertEquals("מהשיר שאחריו.", NotificationPlanner.plan(texts, NotifState.Answered("after_next"), false).text)
    assertEquals(texts.idle, NotificationPlanner.plan(texts, NotifState.Answered(null), false).text)
    val e = NotificationPlanner.plan(texts, NotifState.Expired, false)
    assertEquals(texts.expired, e.text)
    assertEquals(listOf(OfferActions.STOP_OFFERS), actions(e))
  }

  @Test fun matchBody_onlyWhenJsSentItsLabel_onlyWhenIdle_andNeverUnderLock() {
    assertFalse(actions(NotificationPlanner.plan(texts, NotifState.Idle, false)).contains(OfferActions.MATCH_BODY))
    val withLabel = texts.copy(matchBody = "להתאים לגוף עכשיו")
    val idle = NotificationPlanner.plan(withLabel, NotifState.Idle, false)
    assertEquals(listOf(OfferActions.MATCH_BODY, OfferActions.STOP_OFFERS), actions(idle))
    assertEquals("להתאים לגוף עכשיו", idle.actions.first().label)
    assertFalse(actions(NotificationPlanner.plan(withLabel, NotifState.Offer("o", "softer", false), false)).contains(OfferActions.MATCH_BODY))
    assertFalse(actions(NotificationPlanner.plan(withLabel, NotifState.Idle, true)).contains(OfferActions.MATCH_BODY))
  }

  @Test fun neverMoreThanThreeActions() {
    val withLabel = texts.copy(matchBody = "m")
    for (state in listOf(NotifState.Idle, NotifState.Offer("o", "softer", true), NotifState.Answered("next"), NotifState.Expired)) {
      for (lock in listOf(true, false)) assertTrue(NotificationPlanner.plan(withLabel, state, lock).actions.size <= 3)
    }
  }
}
