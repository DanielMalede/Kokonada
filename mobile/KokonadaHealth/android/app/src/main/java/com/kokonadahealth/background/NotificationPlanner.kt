package com.kokonadahealth.background

/** What the ongoing notification is showing. */
sealed interface NotifState {
  data object Idle : NotifState
  data class Offer(val offerId: String, val dir: String, val isLast: Boolean) : NotifState
  /** After an accepted or kept answer; `appliesFrom` null for a keep. */
  data class Answered(val appliesFrom: String?) : NotifState
  data object Expired : NotifState
  /** The strap's link dropped and is inside its grace: the set goes on as it was built (prototype :1020). */
  data object Continues : NotifState
}

data class ActionPlan(val action: String, val label: String)

data class NotificationPlan(val title: String, val text: String, val actions: List<ActionPlan>, val offerId: String?)

/**
 * N-01, DEC-210: the notification's title, text and buttons (prototype :1020, :1035-1040, :1258). Every string
 * is one of NotifTexts', joined with a single space where two lines share a line; the planner adds none. Under
 * Kokonada lock: the title, only texts.locked and only the stop action, whatever the state (security F1). An
 * offer carries "לעבור", "להשאיר כך" and "לפתוח" (a swipe stops the offers: its delete intent); every other state
 * carries "לעצור את ההצעות" and "לפתוח". The "match my body now" action (BE-414) appears only when JS sent its
 * label, only while idle, and never under the lock. Android shows three actions at most.
 */
object NotificationPlanner {
  fun plan(texts: NotifTexts, state: NotifState, appLockOn: Boolean): NotificationPlan =
    planOrNull(texts, state, appLockOn) ?: plan(texts, NotifState.Idle, appLockOn)

  /** Null when the state cannot be shown (an offer direction the catalog has no line for). */
  fun planOrNull(texts: NotifTexts, state: NotifState, appLockOn: Boolean): NotificationPlan? {
    val stop = ActionPlan(OfferActions.STOP_OFFERS, texts.stop)
    val open = ActionPlan(OfferActions.OPEN, texts.open)
    if (appLockOn) return NotificationPlan(texts.title, texts.locked, listOf(stop), null)
    return when (state) {
      NotifState.Idle -> {
        val match = texts.matchBody?.let { ActionPlan(OfferActions.MATCH_BODY, it) }
        NotificationPlan(texts.title, texts.idle, listOfNotNull(match, stop, open), null)
      }
      is NotifState.Offer -> {
        val line = texts.offer[state.dir] ?: return null
        val text = if (state.isLast) line + " " + texts.lastOffer else line
        val start = state.dir == "slower_rise"
        NotificationPlan(
          texts.title,
          text,
          listOf(
            ActionPlan(OfferActions.OFFER_ACCEPT, (if (start) texts.acceptStart else null) ?: texts.accept),
            ActionPlan(OfferActions.OFFER_KEEP, (if (start) texts.keepStart else null) ?: texts.keep),
            open,
          ),
          state.offerId,
        )
      }
      is NotifState.Answered -> NotificationPlan(texts.title, state.appliesFrom?.let { texts.afterAccept[it] } ?: texts.idle, listOf(stop, open), null)
      NotifState.Expired -> NotificationPlan(texts.title, texts.expired, listOf(stop, open), null)
      NotifState.Continues -> NotificationPlan(texts.title, texts.continues, listOf(stop, open), null)
    }
  }

  /** The strap's link dropped: an offer cannot be answered on it any more, and the line says the set goes on. */
  fun afterStrapLost(): NotifState = NotifState.Continues

  /** The strap's link is back: only the "continues" line goes; an offer or an answer on show stays. */
  fun afterStrapBack(now: NotifState): NotifState = if (now == NotifState.Continues) NotifState.Idle else now
}
