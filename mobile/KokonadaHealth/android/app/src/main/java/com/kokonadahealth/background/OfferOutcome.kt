package com.kokonadahealth.background

import java.util.UUID
import org.json.JSONObject

/** What the notification shows after the server's word on an offer, or after no word at all (MB-722, MB-723). */
object OfferOutcome {
  private const val GONE = 410
  private const val CONFLICT = 409

  /** Worth sending again: no answer at all, a timeout, a limit, or a server that failed. */
  private fun mayRetry(status: Int) = status < 200 || status == 408 || status == 429 || status >= 500

  /**
   * After an H-21 answer. An answer that did not reach the server leaves the offer up, so it can be tapped again; it
   * must not look like a "yes" (RA-B6). A refusal that will not change takes the offer down.
   */
  fun afterAnswer(now: NotifState, offerId: String, status: Int, accepted: Boolean, appliesFrom: String?): NotifState {
    if (now !is NotifState.Offer || now.offerId != offerId) return now
    return when {
      status in 200..299 -> NotifState.Answered(if (accepted) appliesFrom else null)
      mayRetry(status) -> now
      status == CONFLICT -> NotifState.Idle
      else -> NotifState.Expired
    }
  }

  /** The state after an H-20 report, or null for no change: a stopped service posts nothing again (RA-B12). */
  fun afterShown(status: Int, running: Boolean, now: NotifState, offerId: String): NotifState? =
    if (status == GONE && running && now is NotifState.Offer && now.offerId == offerId) NotifState.Expired else null

  /** One key for one answer to one offer, so a second tap is the same request (H-21). */
  fun idemKey(setId: String, offerId: String, accept: Boolean): String =
    UUID.nameUUIDFromBytes("$setId|$offerId|$accept".toByteArray(Charsets.UTF_8)).toString()

  /** The `offerAnswered` event for the app; `applied` is there only as false, `changed` only when the server said it (contract N-01). */
  fun answeredEvent(offerId: String, held: Boolean, surface: Surface, outcome: AnswerOutcome): Map<String, Any> {
    val event = mapOf<String, Any>("offerId" to offerId, "accept" to held, "surface" to surface.wire, "result" to outcome.result)
    if (!outcome.applied) return event + ("applied" to false)
    return outcome.changed?.let { event + ("changed" to it) } ?: event
  }

  /** The answer the server holds: its first one, which after a lost reply may not be the one tapped now. */
  fun held(body: String?, asked: Boolean): Boolean {
    val json = body?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return asked
    return json.optBoolean("accept", asked)
  }
}
