package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-01, DEC-210: what the ongoing notification says and which buttons it carries (prototype :1020, :1035-1040,
 * :1258). Every string comes from the JS catalog (NotifTexts); the planner adds none. Under Kokonada lock: the
 * title, only texts.locked and the stop action.
 */
class NotificationPlannerTest {
  private val texts = NotifTexts(
    title = "Kokonada פעילה",
    idle = "סט פעיל · אפשר לעצור את ההצעות מכאן.", locked = "סט פעיל.", stop = "לעצור את ההצעות",
    accept = "לעבור", keep = "להשאיר כך",
    offer = mapOf("softer" to "לפי הדופק: לעבור לשירים רכים יותר מהשיר הבא?", "livelier" to "L", "slower_rise" to "S"),
    lastOffer = "זו ההצעה האחרונה בסט הזה.",
    afterAccept = mapOf("next" to "מהשיר הבא.", "after_next" to "מהשיר שאחריו."),
    expired = "הסט ממשיך כמו שנבנה.",
    continues = "הסט ממשיך כמו שנבנה.",
    open = "לפתוח",
    acceptStart = "לאט יותר", keepStart = "כמו שבחרתי",
    matchBody = null,
  )

  private val states = listOf(
    NotifState.Idle, NotifState.Offer("o1", "softer", false), NotifState.Offer("o2", "slower_rise", true),
    NotifState.Answered("next"), NotifState.Answered(null), NotifState.Expired, NotifState.Continues,
  )

  private fun actions(p: NotificationPlan) = p.actions.map { it.action }

  @Test fun idle_saysIdle_withStopAndOpen() {
    val p = NotificationPlanner.plan(texts, NotifState.Idle, appLockOn = false)
    assertEquals("Kokonada פעילה", p.title)
    assertEquals(texts.idle, p.text)
    assertEquals(listOf(OfferActions.STOP_OFFERS, OfferActions.OPEN), actions(p))
    assertEquals(listOf("לעצור את ההצעות", "לפתוח"), p.actions.map { it.label })
  }

  @Test fun offer_saysTheOffer_withAcceptKeepAndOpen_inThatOrder() {
    val p = NotificationPlanner.plan(texts, NotifState.Offer("o1", "softer", isLast = false), appLockOn = false)
    assertEquals(texts.offer["softer"], p.text)
    assertEquals(listOf(OfferActions.OFFER_ACCEPT, OfferActions.OFFER_KEEP, OfferActions.OPEN), actions(p))
    assertEquals(listOf("לעבור", "להשאיר כך", "לפתוח"), p.actions.map { it.label })
    assertEquals("o1", p.offerId)
  }

  @Test fun theStartOffer_hasItsOwnButtonWords() {
    val p = NotificationPlanner.plan(texts, NotifState.Offer("o2", "slower_rise", isLast = false), appLockOn = false)
    assertEquals(listOf("לאט יותר", "כמו שבחרתי", "לפתוח"), p.actions.map { it.label })
  }

  @Test fun theStartOffer_fallsBackToThePlainWordsWhenJsSentNone() {
    val plain = texts.copy(acceptStart = null, keepStart = null)
    val p = NotificationPlanner.plan(plain, NotifState.Offer("o2", "slower_rise", isLast = false), appLockOn = false)
    assertEquals(listOf("לעבור", "להשאיר כך", "לפתוח"), p.actions.map { it.label })
  }

  @Test fun lastOffer_goesOnTheSameLine_afterOneSpace() {
    val p = NotificationPlanner.plan(texts, NotifState.Offer("o2", "livelier", isLast = true), appLockOn = false)
    assertEquals("L " + texts.lastOffer, p.text)
    assertFalse(p.text.contains("\n"))
  }

  @Test fun unknownDirection_isNotPosted() {
    assertNull(NotificationPlanner.planOrNull(texts, NotifState.Offer("o3", "sideways", isLast = false), appLockOn = false))
  }

  @Test fun underKokonadaLock_theTitle_onlyTheLockedText_andOnlyStop_whateverTheState() {
    for (state in states) {
      val p = NotificationPlanner.plan(texts, state, appLockOn = true)
      assertEquals("Kokonada פעילה", p.title)
      assertEquals("סט פעיל.", p.text)
      assertEquals(listOf(OfferActions.STOP_OFFERS), actions(p))
      assertNull(p.offerId)
    }
  }

  @Test fun afterAccept_andExpired_sayTheirLine_withStopAndOpen() {
    assertEquals("מהשיר שאחריו.", NotificationPlanner.plan(texts, NotifState.Answered("after_next"), false).text)
    assertEquals(texts.idle, NotificationPlanner.plan(texts, NotifState.Answered(null), false).text)
    val e = NotificationPlanner.plan(texts, NotifState.Expired, false)
    assertEquals(texts.expired, e.text)
    assertEquals(listOf(OfferActions.STOP_OFFERS, OfferActions.OPEN), actions(e))
  }

  @Test fun theStrapLostGrace_saysTheSetGoesOnAsBuilt() {
    val p = NotificationPlanner.plan(texts, NotificationPlanner.afterStrapLost(), false)
    assertEquals("הסט ממשיך כמו שנבנה.", p.text)
    assertEquals(listOf(OfferActions.STOP_OFFERS, OfferActions.OPEN), actions(p))
  }

  @Test fun theStrapBack_clearsOnlyTheContinuesLine() {
    assertEquals(NotifState.Idle, NotificationPlanner.afterStrapBack(NotifState.Continues))
    val offer = NotifState.Offer("o", "softer", false)
    assertEquals(offer, NotificationPlanner.afterStrapBack(offer))
    assertEquals(NotifState.Expired, NotificationPlanner.afterStrapBack(NotifState.Expired))
  }

  @Test fun matchBody_onlyWhenJsSentItsLabel_onlyWhenIdle_andNeverUnderLock() {
    assertFalse(actions(NotificationPlanner.plan(texts, NotifState.Idle, false)).contains(OfferActions.MATCH_BODY))
    val withLabel = texts.copy(matchBody = "להתאים לגוף עכשיו")
    val idle = NotificationPlanner.plan(withLabel, NotifState.Idle, false)
    assertEquals(listOf(OfferActions.MATCH_BODY, OfferActions.STOP_OFFERS, OfferActions.OPEN), actions(idle))
    assertEquals("להתאים לגוף עכשיו", idle.actions.first().label)
    assertFalse(actions(NotificationPlanner.plan(withLabel, NotifState.Offer("o", "softer", false), false)).contains(OfferActions.MATCH_BODY))
    assertFalse(actions(NotificationPlanner.plan(withLabel, NotifState.Idle, true)).contains(OfferActions.MATCH_BODY))
  }

  @Test fun neverMoreThanThreeActions() {
    val withLabel = texts.copy(matchBody = "m")
    for (state in states) {
      for (lock in listOf(true, false)) assertTrue(NotificationPlanner.plan(withLabel, state, lock).actions.size <= 3)
    }
  }

  /**
   * No heart-rate value, track name or state word can come from here: every word on the notification is a
   * string JS sent in NotifTexts (the catalog's), joined by one space. A planner that wrote a word of its own
   * would put a string in this set that is not one of the sent ones.
   */
  @Test fun everyWordOnTheNotificationIsOneJsSent() {
    val sent = setOf(
      texts.title, texts.idle, texts.locked, texts.stop, texts.accept, texts.keep, texts.lastOffer, texts.expired,
      texts.continues, texts.open, texts.acceptStart!!, texts.keepStart!!,
    ) + texts.offer.values + texts.afterAccept.values
    for (state in states) for (lock in listOf(true, false)) {
      val p = NotificationPlanner.plan(texts, state, lock)
      val lines = listOf(p.title) + p.text.split(" " + texts.lastOffer).map { it } + p.actions.map { it.label }
      for (line in lines.filter { it.isNotEmpty() }) assertTrue("'$line' is not a string JS sent", line in sent)
    }
  }
}
