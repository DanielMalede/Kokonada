package com.kokonadahealth.background

/** What the ongoing notification is showing. */
sealed interface NotifState {
  data object Idle : NotifState
  data class Offer(val offerId: String, val dir: String, val isLast: Boolean) : NotifState
  /** After an accepted or kept answer; `appliesFrom` null for a keep. */
  data class Answered(val appliesFrom: String?) : NotifState
  data object Expired : NotifState
}

data class ActionPlan(val action: String, val label: String)

data class NotificationPlan(val text: String, val actions: List<ActionPlan>, val offerId: String?)

/**
 * N-01, DEC-210: the notification's text and buttons. Under Kokonada lock only `texts.locked` with the stop
 * action, whatever the state (security F1). An offer carries "לעבור", "להשאיר כך" and the stop action; the
 * "match my body now" action (BE-414) appears only when JS sent its label, only with no offer showing, and
 * never under the lock. Android shows three actions at most.
 */
object NotificationPlanner {
  fun plan(texts: NotifTexts, state: NotifState, appLockOn: Boolean): NotificationPlan =
    planOrNull(texts, state, appLockOn) ?: plan(texts, NotifState.Idle, appLockOn)

  /** Null when the state cannot be shown (an offer direction the catalog has no line for). */
  fun planOrNull(texts: NotifTexts, state: NotifState, appLockOn: Boolean): NotificationPlan? {
    val stop = ActionPlan(OfferActions.STOP_OFFERS, texts.stop)
    if (appLockOn) return NotificationPlan(texts.locked, listOf(stop), null)
    return when (state) {
      NotifState.Idle -> {
        val match = texts.matchBody?.let { ActionPlan(OfferActions.MATCH_BODY, it) }
        NotificationPlan(texts.idle, listOfNotNull(match, stop), null)
      }
      is NotifState.Offer -> {
        val line = texts.offer[state.dir] ?: return null
        val text = if (state.isLast) line + "\n" + texts.lastOffer else line
        NotificationPlan(
          text,
          listOf(ActionPlan(OfferActions.OFFER_ACCEPT, texts.accept), ActionPlan(OfferActions.OFFER_KEEP, texts.keep), stop),
          state.offerId,
        )
      }
      is NotifState.Answered -> NotificationPlan(state.appliesFrom?.let { texts.afterAccept[it] } ?: texts.idle, listOf(stop), null)
      NotifState.Expired -> NotificationPlan(texts.expired, listOf(stop), null)
    }
  }
}
